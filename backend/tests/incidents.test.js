import { jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { Incident } from "../src/models/Incident.js";
import { CheckResult } from "../src/models/CheckResult.js";
import { Service } from "../src/models/Service.js";
import { User } from "../src/models/User.js";
import { applyIncidentRules } from "../src/services/incidentService.js";

let mongo;
let app;
let token;
let owner;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    Incident.deleteMany({}),
    CheckResult.deleteMany({}),
  ]);
  const registered = await request(app).post("/api/auth/register").send({
    name: "Owner",
    email: "owner@example.com",
    password: "password123",
  });
  token = registered.body.data.token;
  owner = await User.findOne({ email: "owner@example.com" });
});

test("incident is created after two failures and not duplicated", async () => {
  const service = await Service.create({
    owner: owner._id,
    name: "Failing API",
    url: "https://example.com",
    consecutiveFailures: 2,
  });

  await applyIncidentRules(service, { status: "down", error: "Network error" });
  await applyIncidentRules(service, { status: "down", error: "Network error" });

  const incidents = await Incident.find({ service: service._id });
  expect(incidents).toHaveLength(1);
  expect(incidents[0].title).toBe("Failing API is down");
});

test("incident auto-resolves on recovery", async () => {
  const service = await Service.create({
    owner: owner._id,
    name: "Recovery API",
    url: "https://example.com",
    consecutiveFailures: 0,
  });
  await Incident.create({
    service: service._id,
    title: "Recovery API is down",
    timeline: [{ type: "system", message: "Network error" }],
  });

  await applyIncidentRules(service, { status: "up", error: null });
  const incident = await Incident.findOne({ service: service._id });
  expect(incident.status).toBe("resolved");
  expect(incident.autoResolved).toBe(true);
  expect(incident.timeline.at(-1).message).toBe("Service recovered");
});

test("invalid status transition returns 409", async () => {
  const service = await Service.create({
    owner: owner._id,
    name: "Transition",
    url: "https://example.com",
  });
  const incident = await Incident.create({
    service: service._id,
    title: "Transition is down",
  });

  await incident.save();
  const response = await request(app)
    .patch(`/api/incidents/${incident.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "open" });

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe("CONFLICT");
});

test("incident notes and assignment populate author names on timeline", async () => {
  const service = await Service.create({
    owner: owner._id,
    name: "Timeline API",
    url: "https://example.com",
  });
  const incident = await Incident.create({
    service: service._id,
    title: "Timeline API is down",
  });

  const noteRes = await request(app)
    .post(`/api/incidents/${incident.id}/notes`)
    .set("Authorization", `Bearer ${token}`)
    .send({ message: "Investigating DNS latency" });
  expect(noteRes.status).toBe(201);
  expect(noteRes.body.data.timeline.at(-1).author).toEqual({
    id: owner.id,
    name: "Owner",
  });

  const assignRes = await request(app)
    .patch(`/api/incidents/${incident.id}/assign`)
    .set("Authorization", `Bearer ${token}`)
    .send({ assigneeId: owner.id });
  expect(assignRes.status).toBe(200);
  expect(assignRes.body.data.timeline.at(-1).message).toBe("Assigned to Owner");
});
