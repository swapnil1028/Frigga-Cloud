import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

export function errorHandler(error, _req, res, _next) {
  let statusCode = 500;
  let code = "INTERNAL_ERROR";
  let message = "Internal server error";
  let details;

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Malformed JSON body";
  } else if (error?.type === "entity.too.large") {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request body exceeds 10kb";
  } else if (error?.status === 413) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request body exceeds 10kb";
  }

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = error.errors.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
  } else if (error?.name === "CastError" || error instanceof mongoose.Error.CastError) {
    statusCode = 404;
    code = "NOT_FOUND";
    message = "Resource not found";
  } else if (error?.name === "ValidationError" && error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (error?.code === 11000) {
    statusCode = 409;
    code = "CONFLICT";
    message = "Resource already exists";
  } else if (["JsonWebTokenError", "TokenExpiredError"].includes(error?.name)) {
    statusCode = 401;
    code = "UNAUTHORIZED";
    message = "Invalid or expired token";
  }

  if (statusCode >= 500) {
    logger.error(error?.message || "Unexpected error");
  }
  if (env.NODE_ENV === "development" && statusCode >= 500) {
    logger.error(error?.stack || "");
  }

  const payload = { message, code };
  if (details) payload.details = details;
  return res.status(statusCode).json({ success: false, error: payload });
}
