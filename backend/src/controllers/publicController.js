import { CheckResult } from "../models/CheckResult.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export const publicStatus = asyncHandler(async (_req, res) => {
  const services = await Service.find({ isPublic: true, isActive: true }).sort({ name: 1 });
  const serviceIds = services.map((service) => service._id);
  const from = new Date(Date.now() - THIRTY_DAYS_MS);

  const uptimeRows = serviceIds.length
    ? await CheckResult.aggregate([
        { $match: { service: { $in: serviceIds }, checkedAt: { $gte: from } } },
        {
          $group: {
            _id: "$service",
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: [{ $eq: ["$status", "up"] }, 1, 0] } },
          },
        },
      ])
    : [];

  const uptimeMap = new Map(
    uptimeRows.map((row) => [
      row._id.toString(),
      Number(((row.successfulChecks / row.totalChecks) * 100).toFixed(2)),
    ]),
  );

  const publicServices = services.map((service) => ({
    id: service.id,
    name: service.name,
    status: service.currentStatus,
    uptime30d: uptimeMap.get(service._id.toString()) ?? null,
    lastCheckedAt: service.lastCheckedAt ? service.lastCheckedAt.toISOString() : null,
  }));

  const allDown =
    publicServices.length > 0 && publicServices.every((service) => service.status === "down");
  const someDown = publicServices.some((service) => service.status === "down");
  const overallStatus = allDown ? "outage" : someDown ? "degraded" : "operational";

  const incidents = await Incident.find({
    service: { $in: serviceIds },
    status: { $in: ["open", "investigating"] },
  })
    .populate("service", "name")
    .sort({ startedAt: -1 });

  const activeIncidents = incidents.map((incident) => ({
    id: incident.id,
    title: incident.title,
    serviceName: incident.service?.name || "Unknown service",
    status: incident.status,
    severity: incident.severity,
    startedAt: incident.startedAt.toISOString(),
  }));

  return successResponse(res, 200, {
    overallStatus,
    services: publicServices,
    activeIncidents,
    generatedAt: new Date().toISOString(),
  });
});
