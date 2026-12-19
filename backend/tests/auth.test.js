import { jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";

let mongo;
let app;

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
  await User.deleteMany({});
});

test("register and login succeed", async () => {
  const registered = await request(app).post("/api/auth/register").send({
    name: "Test User",
    email: "User@Example.com",
    password: "password123",
  });
  expect(registered.status).toBe(201);
  expect(registered.body.data.user.email).toBe("user@example.com");
  expect(registered.body.data.token).toEqual(expect.any(String));

  const loggedIn = await request(app).post("/api/auth/login").send({
    email: "user@example.com",
    password: "password123",
  });
  expect(loggedIn.status).toBe(200);
});

test("duplicate email returns 409", async () => {
  await request(app).post("/api/auth/register").send({
    name: "Test User",
    email: "duplicate@example.com",
    password: "password123",
  });
  const duplicate = await request(app).post("/api/auth/register").send({
    name: "Another User",
    email: "duplicate@example.com",
    password: "password123",
  });
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe("CONFLICT");
});

test("protected route without token returns 401", async () => {
  const response = await request(app).get("/api/services");
  expect(response.status).toBe(401);
  expect(response.body.error.code).toBe("UNAUTHORIZED");
});
