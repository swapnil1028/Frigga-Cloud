import { jest } from "@jest/globals";
import mongoose from "mongoose";
import { ZodError, z } from "zod";
import jwt from "jsonwebtoken";
import { env } from "../src/config/env.js";
import { ApiError } from "../src/utils/ApiError.js";
import { validate } from "../src/middleware/validate.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { notFound } from "../src/middleware/notFound.js";

function mockResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("validate middleware accepts valid body and reports Zod details", () => {
  const schema = z.object({ name: z.string().min(2) });
  const validNext = jest.fn();
  validate({ body: schema })({ body: { name: "OK" } }, {}, validNext);
  expect(validNext).toHaveBeenCalled();

  const invalidNext = jest.fn();
  validate({ body: schema })({ body: { name: "A" } }, {}, invalidNext);
  expect(invalidNext.mock.calls[0][0]).toBeInstanceOf(ApiError);
  expect(invalidNext.mock.calls[0][0].details).toEqual(
    expect.arrayContaining([expect.objectContaining({ field: "name" })]),
  );
});

test("error handler maps ApiError and Zod errors", () => {
  const apiResponse = mockResponse();
  errorHandler(new ApiError(403, "Forbidden", "FORBIDDEN"), {}, apiResponse, jest.fn());
  expect(apiResponse.statusCode).toBe(403);
  expect(apiResponse.body.error.code).toBe("FORBIDDEN");

  const zodResponse = mockResponse();
  const zodError = new ZodError([{ code: "custom", path: ["email"], message: "Invalid email" }]);
  errorHandler(zodError, {}, zodResponse, jest.fn());
  expect(zodResponse.statusCode).toBe(400);
  expect(zodResponse.body.error.code).toBe("VALIDATION_ERROR");
});

test("error handler maps malformed JSON, large body, cast, duplicate, and JWT errors", () => {
  const malformed = mockResponse();
  const syntax = new SyntaxError("Unexpected token");
  syntax.status = 400;
  syntax.body = {};
  errorHandler(syntax, {}, malformed, jest.fn());
  expect(malformed.statusCode).toBe(400);
  expect(malformed.body.error.code).toBe("VALIDATION_ERROR");

  const large = mockResponse();
  errorHandler({ type: "entity.too.large" }, {}, large, jest.fn());
  expect(large.statusCode).toBe(400);

  const cast = mockResponse();
  errorHandler(new mongoose.Error.CastError("ObjectId", "abc", "_id"), {}, cast, jest.fn());
  expect(cast.statusCode).toBe(404);
  expect(cast.body.error.code).toBe("NOT_FOUND");

  const duplicate = mockResponse();
  errorHandler({ code: 11000 }, {}, duplicate, jest.fn());
  expect(duplicate.statusCode).toBe(409);
  expect(duplicate.body.error.code).toBe("CONFLICT");

  const jwtError = mockResponse();
  errorHandler(new jwt.JsonWebTokenError("invalid"), {}, jwtError, jest.fn());
  expect(jwtError.statusCode).toBe(401);
  expect(jwtError.body.error.code).toBe("UNAUTHORIZED");
});

test("error handler maps Mongoose validation and generic 500 without stack", () => {
  const validation = new mongoose.Error.ValidationError();
  validation.errors.name = {
    path: "name",
    message: "Name is required",
  };
  const validationResponse = mockResponse();
  errorHandler(validation, {}, validationResponse, jest.fn());
  expect(validationResponse.statusCode).toBe(400);
  expect(validationResponse.body.error.details[0].field).toBe("name");

  const generic = mockResponse();
  errorHandler(new Error("private database details"), {}, generic, jest.fn());
  expect(generic.statusCode).toBe(500);
  expect(generic.body.error.code).toBe("INTERNAL_ERROR");
  expect(JSON.stringify(generic.body)).not.toContain("private database details");
  expect(generic.body.error).not.toHaveProperty("stack");
});

test("notFound creates NOT_FOUND ApiError", () => {
  const next = jest.fn();
  notFound({ method: "GET", originalUrl: "/missing" }, {}, next);
  expect(next.mock.calls[0][0]).toBeInstanceOf(ApiError);
  expect(next.mock.calls[0][0].code).toBe("NOT_FOUND");
  expect(next.mock.calls[0][0].statusCode).toBe(404);
});
