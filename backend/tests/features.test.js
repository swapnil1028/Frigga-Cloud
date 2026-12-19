import { jest } from "@jest/globals";
import crypto from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

jest.unstable_mockModule("node:dns/promises", () => ({
  default: {
    lookup: jest.fn(async () => [{ address: "93.184.216.34", family: 4 }]),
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
const { CheckResult } = await import("../src/models/CheckResult.js");
const { Incident } = await import("../src/models/Incident.js");
const { NotificationChannel } = await import("../src/models/NotificationChannel.js");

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
  axios.request.mockResolvedValue({ status: 200, data: '{"status":"ok"}' });
  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    CheckResult.deleteMany({}),
    Incident.deleteMany({}),
    NotificationChannel.deleteMany({}),
  ]);

  const registered = await request(app).post("/api/auth/register").send({
    name: "Feature Owner",
    email: "feature@example.com",
    password: "password123",
  });
  token = registered.body.data.token;
});

test("expectedBody assertion passes when text present and fails when absent", async () => {
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Body Assert API",
      url: "https://example.com/health",
      expectedBody: '"status":"ok"',
    });
  expect(created.status).toBe(201);
  expect(created.body.data.currentStatus).toBe("up");

  axios.request.mockResolvedValueOnce({ status: 200, data: '{"status":"error"}' });
  const checked = await request(app)
    .post(`/api/services/${created.body.data.id}/check`)
    .set("Authorization", `Bearer ${token}`);
  expect(checked.status).toBe(200);
  expect(checked.body.data.currentStatus).toBe("down");
});

test("POST monitor sends custom headers and masks header values in JSON", async () => {
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "GraphQL Health",
      url: "https://example.com/graphql",
      method: "POST",
      requestHeaders: [{ key: "X-API-Key", value: "super-secret-value" }],
      requestBody: '{"query":"{ health }"}',
    });

  expect(created.status).toBe(201);
  expect(created.body.data.requestHeaderKeys).toEqual(["X-API-Key"]);
  expect(JSON.stringify(created.body.data)).not.toContain("super-secret-value");
  expect(axios.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: "POST",
      data: '{"query":"{ health }"}',
      headers: expect.objectContaining({
        "X-API-Key": "super-secret-value",
        "Content-Type": "application/json",
      }),
    }),
  );
});

test("maintenance window prevents incident creation on consecutive failures", async () => {
  axios.request.mockResolvedValue({ status: 500, data: "Down" });
  const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Maintenance Service",
      url: "https://example.com",
      maintenanceUntil: future,
    });
  expect(created.status).toBe(201);

  await request(app)
    .post(`/api/services/${created.body.data.id}/check`)
    .set("Authorization", `Bearer ${token}`);
  await request(app)
    .post(`/api/services/${created.body.data.id}/check`)
    .set("Authorization", `Bearer ${token}`);

  const incidents = await Incident.find({ service: created.body.data.id });
  expect(incidents).toHaveLength(0);
});

test("uptime endpoint returns P50, P95, and P99 response time percentiles", async () => {
  const created = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Latency API", url: "https://example.com" });

  await CheckResult.deleteMany({ service: created.body.data.id });
  const samples = [10, 20, 30, 40, 50, 60, 70, 80, 90, 200];
  await CheckResult.insertMany(
    samples.map((ms) => ({
      service: created.body.data.id,
      status: "up",
      statusCode: 200,
      responseTimeMs: ms,
      checkedAt: new Date(),
    })),
  );

  const res = await request(app)
    .get(`/api/services/${created.body.data.id}/uptime?range=24h`)
    .set("Authorization", `Bearer ${token}`);
  expect(res.status).toBe(200);
  expect(res.body.data.p50ResponseTimeMs).toBe(50);
  expect(res.body.data.p95ResponseTimeMs).toBe(200);
  expect(res.body.data.p99ResponseTimeMs).toBe(200);
});

test("public SVG badge renders for public service and returns 404 for private service", async () => {
  const pub = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Public API", url: "https://example.com", isPublic: true });
  const priv = await request(app)
    .post("/api/services")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Private API", url: "https://example.com", isPublic: false });

  const badgeRes = await request(app).get(`/api/status/${pub.body.data.id}/badge.svg`);
  expect(badgeRes.status).toBe(200);
  expect(badgeRes.headers["content-type"]).toContain("image/svg+xml");
  const svgText = badgeRes.text ?? badgeRes.body.toString("utf8");
  expect(svgText).toContain("Public API");
  expect(svgText).toContain("up");

  const privateRes = await request(app).get(`/api/status/${priv.body.data.id}/badge.svg`);
  expect(privateRes.status).toBe(404);
});

test("notification channel CRUD, SSRF guard, and signed test alert delivery", async () => {
  const blocked = await request(app)
    .post("/api/channels")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Local Hook", type: "webhook", url: "http://127.0.0.1:9999/hook" });
  expect(blocked.status).toBe(400);

  const created = await request(app)
    .post("/api/channels")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Ops Webhook",
      type: "webhook",
      url: "https://hooks.example.com/webhook",
      secret: "my-hmac-secret",
    });
  expect(created.status).toBe(201);
  expect(created.body.data).not.toHaveProperty("secret");

  axios.request.mockResolvedValueOnce({ status: 200, data: "ok" });
  const tested = await request(app)
    .post(`/api/channels/${created.body.data.id}/test`)
    .set("Authorization", `Bearer ${token}`);
  expect(tested.status).toBe(200);
  expect(tested.body.data.delivered).toBe(true);

  const callArgs = axios.request.mock.calls.at(-1)[0];
  const expectedSig =
    "sha256=" +
    crypto
      .createHmac("sha256", "my-hmac-secret")
      .update(JSON.stringify(callArgs.data))
      .digest("hex");
  expect(callArgs.headers["X-PulseWatch-Signature"]).toBe(expectedSig);
  expect(callArgs.headers["X-PulseWatch-Event"]).toBe("test");
});

test("SSE events endpoint requires valid JWT", async () => {
  const missing = await request(app).get("/api/events");
  expect(missing.status).toBe(401);

  const invalid = await request(app).get("/api/events?token=not-a-valid-jwt");
  expect(invalid.status).toBe(401);
});
