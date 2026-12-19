import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import authRoutes from "./routes/authRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import channelRoutes from "./routes/channelRoutes.js";
import eventRoutes from "./routes/eventRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === env.CLIENT_URL) return callback(null, true);
        if (
          env.NODE_ENV === "development" &&
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "10kb" }));
  if (env.NODE_ENV !== "test") app.use(morgan("combined"));

  app.use(
    "/api/auth",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      skip: (req) => req.method === "GET" && req.path === "/me",
      handler: (_req, res) => {
        res.status(429).json({
          success: false,
          error: { message: "Too many requests", code: "RATE_LIMITED" },
        });
      },
    }),
  );

  const apiInfo = (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        name: "PulseWatch API",
        status: "ok",
        endpoints: {
          health: "/api/health",
          status: "/api/status",
          auth: "/api/auth",
          services: "/api/services",
          incidents: "/api/incidents",
          dashboard: "/api/dashboard",
          channels: "/api/channels",
          events: "/api/events",
        },
      },
    });
  };

  app.get("/", apiInfo);
  app.get("/api", apiInfo);
  app.use("/api/auth", authRoutes);
  app.use("/api/services", serviceRoutes);
  app.use("/api/incidents", incidentRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/channels", channelRoutes);
  app.use("/api/events", eventRoutes);
  app.use("/api/status", publicRoutes);
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      success: true,
      data: { status: "ok", uptime: process.uptime() },
    });
  });
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
