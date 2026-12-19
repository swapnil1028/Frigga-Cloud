import { jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import jwt from "jsonwebtoken";
import { env } from "../../src/config/env.js";
import {
  authFixtures,
  incidentStatusFixtures,
  noteFixtures,
  serviceFixtures,
  ssrfFixtures,
} from "../../../tests/fixtures/inputs.js";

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
const { createApp } = await import("../../src/app.js");
const { runCheck } = await import("../../src/services/checkRunner.js");
const { User } = await import("../../src/models/User.js");
const { Service } = await import("../../src/models/Service.js");
const { CheckResult } = await import("../../src/models/CheckResult.js");
const { Incident } = await import("../../src/models/Incident.js");

let mongo;
let app;

function assertSuccess(response, status) {
  expect(response.status).toBe(status);
  expect(response.body).toEqual(
    expect.objectContaining({ success: true, data: expect.anything() }),
  );
  expect(response.body).not.toHaveProperty("error");
}

function assertError(response, status, code) {
  expect(response.status).toBe(status);
  expect(response.body.success).toBe(false);
  expect(response.body.error).toEqual(
    expect.objectContaining({
      message: expect.any(String),
      code,
    }),
  );
  expect(response.body).not.toHaveProperty("data");
  expect(response.body.error).not.toHaveProperty("stack");
}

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
  axios.request.mockReset();
  app = createApp();
  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    CheckResult.deleteMany({}),
    Incident.deleteMany({}),
  ]);
});

describe("AUTH sample inputs", () => {
  test("valid register and duplicate register", async () => {
    const valid = authFixtures[0];
    const first = await request(app).post("/api/auth/register").send(valid.body);
    assertSuccess(first, valid.expectedStatus);
    expect(first.body.data.user).toEqual({
      id: expect.any(String),
      name: "Swapnil Koli",
      email: "swapnil@example.com",
    });
    expect(first.body.data.token).toEqual(expect.any(String));

    const duplicate = await request(app).post("/api/auth/register").send(authFixtures[1].body);
    assertError(duplicate, 409, "CONFLICT");
  });

  test.each(authFixtures.slice(2, 6))("$name", async ({ body, expectedStatus, expectedCode }) => {
    const response = await request(app).post("/api/auth/register").send(body);
    assertError(response, expectedStatus, expectedCode);
    expect(Array.isArray(response.body.error.details)).toBe(true);
  });

  test("login success, wrong password, unknown email, and NoSQL injection", async () => {
    await request(app).post("/api/auth/register").send(authFixtures[0].body);

    const success = await request(app).post("/api/auth/login").send({
      email: "swapnil@example.com",
      password: "Test@1234",
    });
    assertSuccess(success, 200);

    const wrong = await request(app).post("/api/auth/login").send({
      email: "swapnil@example.com",
      password: "wrong",
    });
    assertError(wrong, 401, "UNAUTHORIZED");

    const unknown = await request(app).post("/api/auth/login").send({
      email: "unknown@example.com",
      password: "wrong",
    });
    assertError(unknown, 401, "UNAUTHORIZED");
    expect(unknown.body.error.message).toBe(wrong.body.error.message);

    const injection = await request(app).post("/api/auth/login").send(authFixtures[6].body);
    assertError(injection, 400, "VALIDATION_ERROR");
  });

  test("me valid, missing, tampered, and expired tokens", async () => {
    const register = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    const token = register.body.data.token;

    const valid = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    assertSuccess(valid, 200);

    const missing = await request(app).get("/api/auth/me");
    assertError(missing, 401, "UNAUTHORIZED");

    const tampered = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token.slice(0, -1)}x`);
    assertError(tampered, 401, "UNAUTHORIZED");

    const expired = jwt.sign({ sub: register.body.data.user.id }, env.JWT_SECRET, {
      expiresIn: -1,
    });
    const expiredResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expired}`);
    assertError(expiredResponse, 401, "UNAUTHORIZED");
  });
});

describe("SERVICE sample inputs", () => {
  async function registerAndGetToken() {
    const response = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    return response.body.data.token;
  }

  test("valid service creations use mock axios", async () => {
    const token = await registerAndGetToken();
    for (const fixture of serviceFixtures.slice(0, 5)) {
      axios.request.mockImplementation(async () => {
        if (fixture.mockDelayMs) await new Promise((resolve) => setTimeout(resolve, 20));
        return { status: fixture.mockStatus };
      });
      const response = await request(app)
        .post("/api/services")
        .set("Authorization", `Bearer ${token}`)
        .send(fixture.body);
      assertSuccess(response, 201);
      expect(response.body.data).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: fixture.body.name,
          url: fixture.body.url,
        }),
      );
    }
  });

  test.each(serviceFixtures.slice(5))(
    "invalid service: $name",
    async ({ body, expectedStatus, expectedCode }) => {
      const token = await registerAndGetToken();
      const response = await request(app)
        .post("/api/services")
        .set("Authorization", `Bearer ${token}`)
        .send(body);
      assertError(response, expectedStatus, expectedCode);
    },
  );

  test("protected route, invalid id, missing id, and malformed JSON", async () => {
    const unauthorized = await request(app).get("/api/services");
    assertError(unauthorized, 401, "UNAUTHORIZED");

    const token = await registerAndGetToken();
    const invalid = await request(app)
      .get("/api/services/123")
      .set("Authorization", `Bearer ${token}`);
    assertError(invalid, 400, "VALIDATION_ERROR");

    const missing = await request(app)
      .get("/api/services/64b000000000000000000000")
      .set("Authorization", `Bearer ${token}`);
    assertError(missing, 404, "NOT_FOUND");

    const malformed = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${token}`)
      .set("Content-Type", "application/json")
      .send('{"name": }');
    assertError(malformed, 400, "VALIDATION_ERROR");
  });

  test("oversized JSON body is rejected", async () => {
    const token = await registerAndGetToken();
    const response = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${token}`)
      .set("Content-Type", "application/json")
      .send(
        JSON.stringify({ name: "Large", url: "https://example.com", extra: "x".repeat(12000) }),
      );
    expect([400, 413]).toContain(response.status);
    expect(response.body.success).toBe(false);
  });
});

describe("SSRF and ownership sample inputs", () => {
  test.each(ssrfFixtures)("private URL %s returns VALIDATION_ERROR", async (url) => {
    const register = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    const response = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${register.body.data.token}`)
      .send({ name: "Private target", url });
    assertError(response, 400, "VALIDATION_ERROR");
  });

  test("second user cannot fetch, update, or delete first user's service", async () => {
    const first = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    axios.request.mockResolvedValue({ status: 200 });
    const created = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${first.body.data.token}`)
      .send({ name: "Owner service", url: "https://example.com" });

    const second = await request(app).post("/api/auth/register").send({
      name: "Second User",
      email: "second@example.com",
      password: "Test@1234",
    });
    const headers = { Authorization: `Bearer ${second.body.data.token}` };

    for (const method of ["get", "put", "delete"]) {
      const response =
        method === "get"
          ? await request(app).get(`/api/services/${created.body.data.id}`).set(headers)
          : method === "put"
            ? await request(app)
                .put(`/api/services/${created.body.data.id}`)
                .set(headers)
                .send({ name: "Stolen" })
            : await request(app).delete(`/api/services/${created.body.data.id}`).set(headers);
      assertError(response, 404, "NOT_FOUND");
    }
  });

  test("pause removes service from public status", async () => {
    const register = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    axios.request.mockResolvedValue({ status: 200 });
    const created = await request(app)
      .post("/api/services")
      .set("Authorization", `Bearer ${register.body.data.token}`)
      .send({ name: "Public service", url: "https://example.com", isPublic: true });

    const paused = await request(app)
      .put(`/api/services/${created.body.data.id}`)
      .set("Authorization", `Bearer ${register.body.data.token}`)
      .send({ isActive: false });
    assertSuccess(paused, 200);

    const status = await request(app).get("/api/status");
    assertSuccess(status, 200);
    expect(status.body.data.services).toHaveLength(0);
  });
});

describe("CHECK RUNNER sample inputs", () => {
  test.each([
    ["200 expected 200", 200, 200, null, "up"],
    ["500 response", 500, 200, "Unexpected status code 500", "down"],
    ["404 response", 404, 200, "Unexpected status code 404", "down"],
    ["200 expected 204", 200, 204, "Unexpected status code 200", "down"],
    ["ECONNREFUSED", null, 200, "ECONNREFUSED", "down"],
    ["ENOTFOUND", null, 200, "ENOTFOUND", "down"],
  ])("%s", async (_name, statusCode, expectedStatus, errorText, expectedStatusName) => {
    const owner = await User.create({
      name: "Check Owner",
      email: "checks@example.com",
      passwordHash: "unused",
    });
    const service = await Service.create({
      owner: owner._id,
      name: "Check target",
      url: "https://example.com",
      expectedStatus,
    });

    if (statusCode == null) {
      const code = errorText;
      axios.request.mockRejectedValue(Object.assign(new Error(code), { code }));
    } else {
      axios.request.mockResolvedValue({ status: statusCode });
    }

    await runCheck(service);
    const check = await CheckResult.findOne({ service: service._id });
    expect(check.status).toBe(expectedStatusName);
    if (statusCode == null) {
      expect(check.statusCode).toBeNull();
    }
  });

  test("timeout is stored with null statusCode", async () => {
    const owner = await User.create({
      name: "Timeout Owner",
      email: "timeout@example.com",
      passwordHash: "unused",
    });
    const service = await Service.create({
      owner: owner._id,
      name: "Timeout target",
      url: "https://example.com",
    });
    axios.request.mockRejectedValue(Object.assign(new Error("timeout"), { code: "ECONNABORTED" }));
    await runCheck(service);
    const check = await CheckResult.findOne({ service: service._id });
    expect(check.status).toBe("down");
    expect(check.statusCode).toBeNull();
    expect(check.error).toBe("Request timeout");
  });

  test("mocked slow 2000ms response is up", async () => {
    const owner = await User.create({
      name: "Slow Owner",
      email: "slow@example.com",
      passwordHash: "unused",
    });
    const service = await Service.create({
      owner: owner._id,
      name: "Slow target",
      url: "https://example.com",
    });
    axios.request.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return { status: 200 };
    });
    await runCheck(service);
    const check = await CheckResult.findOne({ service: service._id });
    expect(check.status).toBe("up");
  });
});

describe("INCIDENT sample inputs", () => {
  async function createOwnerAndService() {
    const register = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    const owner = await User.findOne({ email: "swapnil@example.com" });
    const service = await Service.create({
      owner: owner._id,
      name: "Incident target",
      url: "https://example.com",
      consecutiveFailures: 0,
    });
    return { token: register.body.data.token, owner, service };
  }

  test("fail sequence creates one incident and duplicate prevention", async () => {
    const { service } = await createOwnerAndService();
    axios.request.mockRejectedValue(
      Object.assign(new Error("Network unavailable"), { code: "ECONNREFUSED" }),
    );

    await runCheck(service);
    await runCheck(service);
    await runCheck(service);
    await runCheck(service);
    const incidents = await Incident.find({ service: service._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].status).toBe("open");
    expect(incidents[0].title).toBe("Incident target is down");
  });

  test("failure then recovery then failure creates and resolves incidents", async () => {
    const { service } = await createOwnerAndService();
    axios.request.mockRejectedValue(
      Object.assign(new Error("Network unavailable"), { code: "ECONNREFUSED" }),
    );
    await runCheck(service);
    await runCheck(service);

    axios.request.mockResolvedValue({ status: 200 });
    await runCheck(service);
    let incidents = await Incident.find({ service: service._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].status).toBe("resolved");
    expect(incidents[0].autoResolved).toBe(true);
    expect(incidents[0].resolvedAt).not.toBeNull();

    axios.request.mockRejectedValue(
      Object.assign(new Error("Network unavailable"), { code: "ECONNREFUSED" }),
    );
    await runCheck(service);
    await runCheck(service);
    incidents = await Incident.find({ service: service._id }).sort({ startedAt: 1 });
    expect(incidents).toHaveLength(2);
  });

  test.each(incidentStatusFixtures)(
    "$name",
    async ({ from, body, expectedStatus, expectedCode }) => {
      const { token, service } = await createOwnerAndService();
      const incident = await Incident.create({
        service: service._id,
        title: "Status test",
        status: from,
      });
      const response = await request(app)
        .patch(`/api/incidents/${incident.id}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send(body);
      if (expectedCode) {
        assertError(response, expectedStatus, expectedCode);
      } else {
        assertSuccess(response, expectedStatus);
      }
    },
  );

  test.each(noteFixtures)("$name", async ({ body, expectedStatus, expectedCode }) => {
    const { token, service } = await createOwnerAndService();
    const incident = await Incident.create({
      service: service._id,
      title: "Note test",
    });
    const response = await request(app)
      .post(`/api/incidents/${incident.id}/notes`)
      .set("Authorization", `Bearer ${token}`)
      .send(body);
    if (expectedCode) {
      assertError(response, expectedStatus, expectedCode);
    } else {
      assertSuccess(response, expectedStatus);
      expect(response.body.data.timeline.at(-1).message).toBe(body.message);
    }
  });

  test("assignment to own user and unassignment", async () => {
    const { token, owner, service } = await createOwnerAndService();
    const incident = await Incident.create({
      service: service._id,
      title: "Assignment test",
    });
    const assigned = await request(app)
      .patch(`/api/incidents/${incident.id}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ assigneeId: owner.id });
    assertSuccess(assigned, 200);
    expect(assigned.body.data.assignee.id).toBe(owner.id);

    const unassigned = await request(app)
      .patch(`/api/incidents/${incident.id}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ assigneeId: null });
    assertSuccess(unassigned, 200);
    expect(unassigned.body.data.assignee).toBeNull();
  });

  test("assignment invalid id and incident filters", async () => {
    const { token, service } = await createOwnerAndService();
    const incident = await Incident.create({
      service: service._id,
      title: "Filter test",
      status: "open",
    });
    const invalid = await request(app)
      .patch(`/api/incidents/${incident.id}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ assigneeId: "abc" });
    assertError(invalid, 400, "VALIDATION_ERROR");

    const validFilter = await request(app)
      .get("/api/incidents")
      .set("Authorization", `Bearer ${token}`)
      .query({ status: "open" });
    assertSuccess(validFilter, 200);

    const invalidFilter = await request(app)
      .get("/api/incidents")
      .set("Authorization", `Bearer ${token}`)
      .query({ status: "foo" });
    assertError(invalidFilter, 400, "VALIDATION_ERROR");

    const serviceFilter = await request(app)
      .get("/api/incidents")
      .set("Authorization", `Bearer ${token}`)
      .query({ serviceId: service.id });
    assertSuccess(serviceFilter, 200);
  });
});

describe("QUERY, RATE LIMIT, and robustness sample inputs", () => {
  async function registerOwner() {
    const register = await request(app).post("/api/auth/register").send(authFixtures[0].body);
    const owner = await User.findOne({ email: "swapnil@example.com" });
    return { token: register.body.data.token, owner };
  }

  test.each(["24h", "7d", "30d"])("check history range %s is ascending", async (range) => {
    const { token, owner } = await registerOwner();
    const service = await Service.create({
      owner: owner._id,
      name: "History",
      url: "https://example.com",
    });
    await CheckResult.insertMany([
      { service: service._id, status: "up", checkedAt: new Date("2026-01-02T00:00:00Z") },
      { service: service._id, status: "down", checkedAt: new Date("2026-01-01T00:00:00Z") },
    ]);
    const response = await request(app)
      .get(`/api/services/${service.id}/checks`)
      .set("Authorization", `Bearer ${token}`)
      .query({ range });
    assertSuccess(response, 200);
    const times = response.body.data.map((check) => new Date(check.checkedAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  test("invalid check range returns 400", async () => {
    const { token, owner } = await registerOwner();
    const service = await Service.create({
      owner: owner._id,
      name: "History",
      url: "https://example.com",
    });
    const response = await request(app)
      .get(`/api/services/${service.id}/checks`)
      .set("Authorization", `Bearer ${token}`)
      .query({ range: "1y" });
    assertError(response, 400, "VALIDATION_ERROR");
  });

  test("uptime is 80 percent for 8 up and 2 down checks", async () => {
    const { token, owner } = await registerOwner();
    const service = await Service.create({
      owner: owner._id,
      name: "Uptime",
      url: "https://example.com",
    });
    await CheckResult.insertMany(
      Array.from({ length: 10 }, (_, index) => ({
        service: service._id,
        status: index < 8 ? "up" : "down",
        responseTimeMs: index < 8 ? 100 : null,
        checkedAt: new Date(),
      })),
    );
    const response = await request(app)
      .get(`/api/services/${service.id}/uptime`)
      .set("Authorization", `Bearer ${token}`)
      .query({ range: "30d" });
    assertSuccess(response, 200);
    expect(response.body.data.uptimePercent).toBe(80);
  });

  test("uptime with no checks is null", async () => {
    const { token, owner } = await registerOwner();
    const service = await Service.create({
      owner: owner._id,
      name: "Empty uptime",
      url: "https://example.com",
    });
    const response = await request(app)
      .get(`/api/services/${service.id}/uptime`)
      .set("Authorization", `Bearer ${token}`)
      .query({ range: "30d" });
    assertSuccess(response, 200);
    expect(response.body.data.uptimePercent).toBeNull();
    expect(response.body.data.totalChecks).toBe(0);
  });

  test("dashboard summary matches seeded records", async () => {
    const { token, owner } = await registerOwner();
    await Service.create([
      { owner: owner._id, name: "Up", url: "https://example.com", currentStatus: "up" },
      { owner: owner._id, name: "Down", url: "https://example.org", currentStatus: "down" },
      { owner: owner._id, name: "Unknown", url: "https://example.net", currentStatus: "unknown" },
    ]);
    const services = await Service.find({ owner: owner._id });
    await Incident.create({
      service: services[1]._id,
      title: "Down is down",
      status: "open",
    });
    const response = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${token}`);
    assertSuccess(response, 200);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        totalServices: 3,
        up: 1,
        down: 1,
        unknown: 1,
        openIncidents: 1,
      }),
    );
  });

  test("public status exact shape and public operational services", async () => {
    const { owner } = await registerOwner();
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
        name: "Private Down",
        url: "https://example.org",
        isPublic: false,
        isActive: true,
        currentStatus: "down",
      },
      {
        owner: owner._id,
        name: "Paused Down",
        url: "https://example.net",
        isPublic: true,
        isActive: false,
        currentStatus: "down",
      },
    ]);
    const response = await request(app).get("/api/status");
    assertSuccess(response, 200);
    expect(response.body.data).toEqual(
      expect.objectContaining({
        overallStatus: "operational",
        services: expect.any(Array),
        activeIncidents: expect.any(Array),
        generatedAt: expect.any(String),
      }),
    );
    expect(response.body.data.services).toHaveLength(1);
  });

  test("health, nonexistent route, and delete cascade", async () => {
    const health = await request(app).get("/api/health");
    assertSuccess(health, 200);

    const missing = await request(app).get("/api/nonexistent");
    assertError(missing, 404, "NOT_FOUND");

    const { token, owner } = await registerOwner();
    const service = await Service.create({
      owner: owner._id,
      name: "Cascade",
      url: "https://example.com",
    });
    await CheckResult.create({
      service: service._id,
      status: "up",
      checkedAt: new Date(),
    });
    await Incident.create({
      service: service._id,
      title: "Cascade incident",
    });
    const deleted = await request(app)
      .delete(`/api/services/${service.id}`)
      .set("Authorization", `Bearer ${token}`);
    assertSuccess(deleted, 200);
    expect(await CheckResult.countDocuments({ service: service._id })).toBe(0);
    expect(await Incident.countDocuments({ service: service._id })).toBe(0);
  });

  test("21 rapid login attempts trigger rate limit", async () => {
    for (let index = 0; index < 21; index += 1) {
      const response = await request(app).post("/api/auth/login").send({
        email: "rate-limit@example.com",
        password: "wrong",
      });
      if (index === 20) {
        expect(response.status).toBe(429);
        expect(response.body.error.code).toBe("RATE_LIMITED");
      }
    }
  });
});
