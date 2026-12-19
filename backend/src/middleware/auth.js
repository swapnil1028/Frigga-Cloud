import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }

  const token = authorization.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired token", "UNAUTHORIZED");
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }

  req.user = user;
  next();
});
