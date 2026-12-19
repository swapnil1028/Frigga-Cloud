import { jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongo;
let runCheck;
let Service;
let CheckResult;
let Incident;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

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

  ({ runCheck } = await import("../src/services/checkRunner.js"));
  ({ Service } = await import("../src/models/Service.js"));
  ({ CheckResult } = await import("../src/models/CheckResult.js"));
  ({ Incident } = await import("../src/models/Incident.js"));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Service.deleteMany({}), CheckResult.deleteMany({}), Incident.deleteMany({})]);
});

test("mock axios failures create incident on the second consecutive failure", async () => {
  const axios = (await import("axios")).default;
  axios.request.mockRejectedValue(new Error("Network unavailable"));

  const owner = new mongoose.Types.ObjectId();
  const service = await Service.create({
    owner,
    name: "Mock Service",
    url: "https://example.com",
    consecutiveFailures: 1,
  });

  await runCheck(service);
  const incidents = await Incident.find({ service: service._id });

  expect(incidents).toHaveLength(1);
  expect(await CheckResult.countDocuments({ service: service._id, status: "down" })).toBe(1);
  expect(service.consecutiveFailures).toBe(2);
});

test("redirect to private IP is blocked to prevent SSRF", async () => {
  const axios = (await import("axios")).default;
  axios.request.mockResolvedValueOnce({
    status: 302,
    headers: { location: "http://127.0.0.1:5000/api/health" },
  });

  const owner = new mongoose.Types.ObjectId();
  const service = await Service.create({
    owner,
    name: "Redirect Service",
    url: "https://example.com",
  });

  await runCheck(service);
  const check = await CheckResult.findOne({ service: service._id });
  expect(check.status).toBe("down");
  expect(check.error).toBe("Private and local URLs are not allowed");
});
