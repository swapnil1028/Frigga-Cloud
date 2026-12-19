import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { startScheduler, stopScheduler } from "./jobs/scheduler.js";

async function start() {
  await connectDatabase();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`PulseWatch server listening on port ${env.PORT}`);
  });
  startScheduler();

  async function shutdown() {
    stopScheduler();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  }

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((error) => {
  logger.error("Failed to start server", {
    error: error.message || "Database connection or startup failed",
  });
  process.exit(1);
});
