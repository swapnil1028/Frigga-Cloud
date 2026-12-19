import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { Incident } from "../src/models/Incident.js";
import { Service } from "../src/models/Service.js";
import { User } from "../src/models/User.js";

let mongo;
let app;
let owner;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Service.deleteMany({}), Incident.deleteMany({})]);
  owner = await User.create({
    name: "Owner",
    email: "owner@example.com",
    passwordHash: "unused",
  });
});

test("public status shape excludes private and inactive services", async () => {
  await Service.create([
    {
      owner: owner._id,
      name: "Public Up",
      url: "https://example.com",
      isPublic: true,
      isActive: true,
      currentStatus: "up",
    },
    {
      owner: owner._id,
      name: "Private",
      url: "https://private.example",
      isPublic: false,
      isActive: true,
      currentStatus: "down",
    },
  ]);

  const response = await request(app).get("/api/status");
  expect(response.status).toBe(200);
  expect(response.body.data.overallStatus).toBe("operational");
  expect(response.body.data.services).toHaveLength(1);
  expect(response.body.data.services[0]).toEqual(
    expect.objectContaining({
      id: expect.any(String),
      name: "Public Up",
      uptime30d: null,
    }),
  );
  expect(response.body.data.generatedAt).toEqual(expect.any(String));
});

test("public status with no public services is operational", async () => {
  const response = await request(app).get("/api/status");
  expect(response.status).toBe(200);
  expect(response.body.data.overallStatus).toBe("operational");
  expect(response.body.data.services).toEqual([]);
  expect(response.body.data.activeIncidents).toEqual([]);
});
