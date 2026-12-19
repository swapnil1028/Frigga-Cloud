import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";

function createToken(user) {
  return jwt.sign({}, env.JWT_SECRET, { subject: user.id, expiresIn: "7d" });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

export const register = asyncHandler(async (req, res) => {
  const existing = await User.findOne({ email: req.body.email });
  if (existing) {
    throw new ApiError(409, "Email already registered", "CONFLICT");
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const user = await User.create({
    name: req.body.name,
    email: req.body.email,
    passwordHash,
  });

  return successResponse(res, 201, {
    user: publicUser(user),
    token: createToken(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password", "UNAUTHORIZED");
  }

  return successResponse(res, 200, {
    user: publicUser(user),
    token: createToken(user),
  });
});

export const me = asyncHandler(async (req, res) => {
  return successResponse(res, 200, { user: publicUser(req.user) });
});
