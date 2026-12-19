import { CheckResult } from "../models/CheckResult.js";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { getUptime } from "../services/uptimeService.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function buildBadgeSvg(label, value, color) {
  const safeLabel = escapeXml(label);
  const safeValue = escapeXml(value);
  const labelWidth = Math.max(66, safeLabel.length * 6.8 + 16);
  const valueWidth = Math.max(58, safeValue.length * 6.8 + 16);
  const totalWidth = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="22" role="img" aria-label="${safeLabel}: ${safeValue}">
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#fff" stop-opacity=".12"/>
    <stop offset="1" stop-opacity=".12"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="22" rx="4" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="22" fill="#1e293b"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="22" fill="${color}"/>
    <rect width="${totalWidth}" height="22" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" font-weight="600">
    <text x="${labelWidth / 2}" y="15">${safeLabel}</text>
    <text x="${labelWidth + valueWidth / 2}" y="15">${safeValue}</text>
  </g>
</svg>`;
}

export const publicStatus = asyncHandler(async (_req, res) => {
  const services = await Service.find({ isPublic: true, isActive: true }).sort({ name: 1 });
  const serviceIds = services.map((service) => service._id);
  const from = new Date(Date.now() - THIRTY_DAYS_MS);

  const [uptimeRows, segmentRows] = serviceIds.length
    ? await Promise.all([
        CheckResult.aggregate([
          { $match: { service: { $in: serviceIds }, checkedAt: { $gte: from } } },
          {
            $group: {
              _id: "$service",
              totalChecks: { $sum: 1 },
              successfulChecks: { $sum: { $cond: [{ $eq: ["$status", "up"] }, 1, 0] } },
            },
          },
        ]),
        CheckResult.aggregate([
          { $match: { service: { $in: serviceIds } } },
          { $sort: { checkedAt: -1 } },
          {
            $group: {
              _id: "$service",
              checks: {
                $push: {
                  status: "$status",
                  responseTimeMs: "$responseTimeMs",
                  checkedAt: "$checkedAt",
                },
              },
            },
          },
          { $project: { checks: { $slice: ["$checks", 24] } } },
        ]),
      ])
    : [[], []];

  const uptimeMap = new Map(
    uptimeRows.map((row) => [
      row._id.toString(),
      Number(((row.successfulChecks / row.totalChecks) * 100).toFixed(2)),
    ]),
  );

  const segmentMap = new Map(
    segmentRows.map((row) => [
      row._id.toString(),
      row.checks
        .slice()
        .reverse()
        .map((c) => ({
          status: c.status,
          responseTimeMs: c.responseTimeMs,
          checkedAt: c.checkedAt.toISOString(),
        })),
    ]),
  );

  const now = Date.now();
  const publicServices = services.map((service) => ({
    id: service.id,
    name: service.name,
    status: service.currentStatus,
    inMaintenance: Boolean(service.maintenanceUntil && service.maintenanceUntil.getTime() > now),
    uptime30d: uptimeMap.get(service._id.toString()) ?? null,
    lastCheckedAt: service.lastCheckedAt ? service.lastCheckedAt.toISOString() : null,
    recentChecks: segmentMap.get(service._id.toString()) || [],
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

export const statusBadgeSvg = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, isPublic: true });
  if (!service) {
    throw new ApiError(404, "Public service not found", "NOT_FOUND");
  }

  const uptime = await getUptime(service._id, "30d");
  const inMaintenance = service.maintenanceUntil && service.maintenanceUntil.getTime() > Date.now();
  const statusText = inMaintenance ? "maintenance" : service.currentStatus;
  const pctText = uptime.uptimePercent != null ? ` · ${uptime.uptimePercent}%` : "";
  const color = inMaintenance
    ? "#d97706"
    : service.currentStatus === "up"
      ? "#059669"
      : service.currentStatus === "down"
        ? "#dc2626"
        : "#64748b";

  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, max-age=30");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  return res.status(200).send(buildBadgeSvg(service.name, `${statusText}${pctText}`, color));
});
