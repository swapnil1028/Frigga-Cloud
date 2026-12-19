import cron from "node-cron";
import { Service } from "../models/Service.js";
import { runCheck } from "../services/checkRunner.js";
import { logger } from "../utils/logger.js";

let isRunning = false;
let scheduledTask = null;

async function runScheduler() {
  if (isRunning) return;
  isRunning = true;
  try {
    const cutoff = new Date();
    const services = await Service.find({ isActive: true });
    const due = services.filter((service) => {
      if (!service.lastCheckedAt) return true;
      const elapsedMinutes = (cutoff.getTime() - service.lastCheckedAt.getTime()) / 60000;
      return elapsedMinutes >= service.intervalMinutes;
    });

    for (let index = 0; index < due.length; index += 10) {
      const batch = due.slice(index, index + 10);
      await Promise.allSettled(batch.map((service) => runCheck(service)));
    }
  } catch (error) {
    logger.error("Scheduler run failed", { error: error.message });
  } finally {
    isRunning = false;
  }
}

export function startScheduler() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule("* * * * *", runScheduler);
  return scheduledTask;
}

export function stopScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

export { runScheduler };
