import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { CheckResult } from "../models/CheckResult.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { User } from "../models/User.js";

async function seed() {
  await connectDatabase();

  await Promise.all([
    CheckResult.deleteMany({}),
    Incident.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash("demo1234", 12);
  const user = await User.create({
    name: "Demo User",
    email: "demo@pulsewatch.local",
    passwordHash,
  });

  const services = await Service.create([
    {
      owner: user._id,
      name: "Website",
      url: "https://example.com",
      currentStatus: "up",
      consecutiveFailures: 0,
      lastCheckedAt: new Date(),
    },
    {
      owner: user._id,
      name: "API",
      url: "https://jsonplaceholder.typicode.com/todos/1",
      currentStatus: "up",
      consecutiveFailures: 0,
      lastCheckedAt: new Date(),
    },
    {
      owner: user._id,
      name: "Intentional Failure",
      url: "https://httpstat.us/500",
      expectedStatus: 200,
      currentStatus: "down",
      consecutiveFailures: 2,
      isPublic: true,
      lastCheckedAt: new Date(),
    },
  ]);

  const now = Date.now();
  await CheckResult.insertMany(
    services.flatMap((service, serviceIndex) =>
      Array.from({ length: 24 }, (_, index) => ({
        service: service._id,
        status: serviceIndex === 2 && index < 8 ? "down" : "up",
        statusCode: serviceIndex === 2 && index < 8 ? 500 : 200,
        responseTimeMs: 80 + serviceIndex * 25 + (index % 5) * 10,
        error: serviceIndex === 2 && index < 8 ? "Unexpected status code 500" : null,
        checkedAt: new Date(now - (23 - index) * 60 * 60 * 1000),
      })),
    ),
  );

  await Incident.create({
    service: services[2]._id,
    title: "Intentional Failure is down",
    severity: "major",
    status: "open",
    startedAt: new Date(now - 60 * 60 * 1000),
    timeline: [
      {
        type: "system",
        message: "Unexpected status code 500",
        createdAt: new Date(now - 60 * 60 * 1000),
      },
    ],
  });

  await mongoose.disconnect();
}

seed().catch(async (error) => {
  await mongoose.disconnect();
  process.stderr.write(`${JSON.stringify({ level: "error", message: error.message })}\n`);
  process.exit(1);
});
