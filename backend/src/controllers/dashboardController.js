import { CheckResult } from "../models/CheckResult.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";

export const dashboardSummary = asyncHandler(async (req, res) => {
  const services = await Service.find({ owner: req.user._id });
  const counts = {
    up: services.filter((service) => service.currentStatus === "up").length,
    down: services.filter((service) => service.currentStatus === "down").length,
    unknown: services.filter((service) => service.currentStatus === "unknown").length,
    paused: services.filter((service) => !service.isActive).length,
  };
  const openIncidents = await Incident.countDocuments({
    service: { $in: services.map((service) => service._id) },
    status: { $in: ["open", "investigating"] },
  });

  const from = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [uptime] = await CheckResult.aggregate([
    {
      $match: {
        service: { $in: services.map((service) => service._id) },
        checkedAt: { $gte: from },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        successful: { $sum: { $cond: [{ $eq: ["$status", "up"] }, 1, 0] } },
        avgResponseTimeMs: {
          $avg: { $cond: [{ $eq: ["$status", "up"] }, "$responseTimeMs", "$$REMOVE"] },
        },
      },
    },
  ]);

  return successResponse(res, 200, {
    totalServices: services.length,
    up: counts.up,
    down: counts.down,
    unknown: counts.unknown,
    paused: counts.paused,
    openIncidents,
    avgUptime24h:
      uptime && uptime.total ? Number(((uptime.successful / uptime.total) * 100).toFixed(2)) : null,
    avgResponseTime24h:
      uptime && uptime.avgResponseTimeMs != null ? Math.round(uptime.avgResponseTimeMs) : null,
  });
});
