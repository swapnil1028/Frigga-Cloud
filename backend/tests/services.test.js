import { jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

jest.unstable_mockModule("node:dns/promises", () => ({
  default: {
    lookup: jest.fn(async (hostname) => {
      if (hostname === "private.local" || hostname === "internal.example") {
        return [{ address: "127.0.0.1", family: 4 }];
      }
      if (hostname === "ipv6-mapped.example") {
        return [{ address: "::ffff:127.0.0.1", family: 6 }];
      }
      return [{ address: "93.184.216.34", family: 4 }];
    }),
  },
}));

jest.unstable_mockModule("axios", () => ({
  default: {
    request: jest.fn(),
  },
}));

const { default: axios } = await import("axios");
const { createApp } = await import("../src/app.js");
const { User } = await import("../src/models/User.js");
const { Service } = await import("../src/models/Service.js");
const { isPrivateAddress } = await import("../src/utils/ssrf.js");

let mongo;
let app;
let token;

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
  axios.request.mockReset();
  axios.request.mockResolvedValue({ status: 200 });
  await Promise.all([User.deleteMany({}), Service.deleteMany({})]);
  const registered = await request(app).post("/api/auth/register").send({
    name: "Owner",
    email: "owner@example.com",
    password: "password123",
  });
  token = registered.body.data.token;
});

test("service create validation failure includes details", async () => {
  const response = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "x", url: "ftp://example.com" });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe("VALIDATION_ERROR");
  expect(response.body.error.details.length).toBeGreaterThan(0);
});

test("service create succeeds", async () => {
  const response = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Example", url: "https://example.com" });
  expect(response.status).toBe(201);
  expect(response.body.data.name).toBe("Example");
  expect(response.body.data.id).toEqual(expect.any(String));
  expect(response.body.data.currentStatus).toBe("up");
});

test("manual trigger check updates service status", async () => {
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Manual Check", url: "https://example.com" });
  expect(created.status).toBe(201);

  axios.request.mockResolvedValueOnce({ status: 503 });
  const checked = await request(app)
    .post(`/api/services/${created.body.data.id}/check`)
    .set("Authorization", `Bearer ${token}`);
  expect(checked.status).toBe(200);
  expect(checked.body.data.currentStatus).toBe("down");
});

test("ssrf blocks ipv4-mapped ipv6, unspecified ipv6, and private dns results", async () => {
  expect(isPrivateAddress("::ffff:127.0.0.1")).toBe(true);
  expect(isPrivateAddress("::ffff:7f00:1")).toBe(true);
  expect(isPrivateAddress("::")).toBe(true);
  expect(isPrivateAddress("FE80::1")).toBe(true);
  expect(isPrivateAddress("100.64.0.1")).toBe(true);
  expect(isPrivateAddress("93.184.216.34")).toBe(false);

  const response = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Mapped SSRF", url: "https://ipv6-mapped.example" });
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe("VALIDATION_ERROR");
});

test("other user cannot access service", async () => {
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Private", url: "https://example.com" });

  const other = await request(app).post("/api/auth/register").send({
    name: "Other",
    email: "other@example.com",
    password: "password123",
  });

  const response = await request(app)
    .get(`/api/services/${created.body.data.id}`)
    .set("Authorization", `Bearer ${other.body.data.token}`);
  expect(response.status).toBe(404);
});
