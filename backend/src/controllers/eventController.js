import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { eventBus } from "../services/eventBus.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

function setupSseHeaders(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
}

export const streamUserEvents = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const rawToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : typeof req.query.token === "string"
      ? req.query.token
      : "";

  if (!rawToken) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }

  let payload;
  try {
    payload = jwt.verify(rawToken, env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired token", "UNAUTHORIZED");
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }

  setupSseHeaders(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const listener = (message) => {
    res.write(`event: ${message.event}\ndata: ${JSON.stringify(message)}\n\n`);
  };
  const channelName = `user:${user._id.toString()}`;
  eventBus.on(channelName, listener);

  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    eventBus.off(channelName, listener);
  });
});

export function streamPublicEvents(req, res) {
  setupSseHeaders(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const listener = (message) => {
    res.write(`event: ${message.event}\ndata: ${JSON.stringify(message)}\n\n`);
  };
  eventBus.on("public", listener);

  const heartbeat = setInterval(() => {
    res.write(": heartbeat\n\n");
  }, 25000);

  req.on("close", () => {
    clearInterval(heartbeat);
    eventBus.off("public", listener);
  });
}
