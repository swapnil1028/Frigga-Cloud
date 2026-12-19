import mongoose from "mongoose";
import { CheckResult } from "../models/CheckResult.js";

const RANGE_HOURS = { "24h": 24, "7d": 168, "30d": 720 };

function percentile(sortedValues, pct) {
  if (!sortedValues.length) return null;
  const index = Math.ceil((pct / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(sortedValues.length - 1, index));
  return Math.round(sortedValues[clamped]);
}

/**
 * Aggregate uptime and response-time percentiles for a service.
 * @param {import("mongoose").Types.ObjectId|string} serviceId
 * @param {"24h"|"7d"|"30d"} range
 */
export async function getUptime(serviceId, range = "30d") {
  const hours = RANGE_HOURS[range] || RANGE_HOURS["30d"];
  const from = new Date(Date.now() - hours * 60 * 60 * 1000);

  const objectId =
    typeof serviceId === "string" ? new mongoose.Types.ObjectId(serviceId) : serviceId;
  const [summary] = await CheckResult.aggregate([
    { $match: { service: objectId, checkedAt: { $gte: from } } },
    {
      $group: {
        _id: null,
        totalChecks: { $sum: 1 },
        successfulChecks: { $sum: { $cond: [{ $eq: ["$status", "up"] }, 1, 0] } },
        avgResponseTimeMs: {
          $avg: { $cond: [{ $eq: ["$status", "up"] }, "$responseTimeMs", "$$REMOVE"] },
        },
        upLatencies: {
          $push: {
            $cond: [
              { $and: [{ $eq: ["$status", "up"] }, { $ne: ["$responseTimeMs", null] }] },
              "$responseTimeMs",
              "$$REMOVE",
            ],
          },
        },
      },
    },
  ]);

  if (!summary) {
    return {
      range,
      uptimePercent: null,
      totalChecks: 0,
      successfulChecks: 0,
      avgResponseTimeMs: null,
      p50ResponseTimeMs: null,
      p95ResponseTimeMs: null,
      p99ResponseTimeMs: null,
    };
  }

  const sortedLatencies = (summary.upLatencies || []).slice().sort((a, b) => a - b);

  return {
    range,
    uptimePercent: Number(((summary.successfulChecks / summary.totalChecks) * 100).toFixed(2)),
    totalChecks: summary.totalChecks,
    successfulChecks: summary.successfulChecks,
    avgResponseTimeMs:
      summary.avgResponseTimeMs == null ? null : Math.round(summary.avgResponseTimeMs),
    p50ResponseTimeMs: percentile(sortedLatencies, 50),
    p95ResponseTimeMs: percentile(sortedLatencies, 95),
    p99ResponseTimeMs: percentile(sortedLatencies, 99),
  };
}
