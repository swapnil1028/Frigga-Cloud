import { CheckResult } from "../models/CheckResult.js";
import { Service } from "../models/Service.js";
import { Incident } from "../models/Incident.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";
import { validateServiceUrl } from "../utils/ssrf.js";
import { runCheck } from "../services/checkRunner.js";
import { getUptime } from "../services/uptimeService.js";

async function findOwnedService(id, ownerId) {
  const service = await Service.findOne({ _id: id, owner: ownerId });
  if (!service) throw new ApiError(404, "Service not found", "NOT_FOUND");
  return service;
}

function publicService(service) {
  return service.toJSON();
}

export const listServices = asyncHandler(async (req, res) => {
  const services = await Service.find({ owner: req.user._id }).sort({ createdAt: -1 });
  return successResponse(res, 200, services.map(publicService));
});

export const createService = asyncHandler(async (req, res) => {
  try {
    await validateServiceUrl(req.body.url);
  } catch (error) {
    throw new ApiError(400, error.message, "VALIDATION_ERROR", [
      { field: "url", message: error.message },
    ]);
  }

  const service = await Service.create({ ...req.body, owner: req.user._id });
  await runCheck(service);
  return successResponse(res, 201, publicService(service));
});

export const getService = asyncHandler(async (req, res) => {
  const service = await findOwnedService(req.params.id, req.user._id);
  return successResponse(res, 200, publicService(service));
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await findOwnedService(req.params.id, req.user._id);
  if (req.body.url) {
    try {
      await validateServiceUrl(req.body.url);
    } catch (error) {
      throw new ApiError(400, error.message, "VALIDATION_ERROR", [
        { field: "url", message: error.message },
      ]);
    }
  }
  Object.assign(service, req.body);
  await service.save();
  return successResponse(res, 200, publicService(service));
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await findOwnedService(req.params.id, req.user._id);
  await CheckResult.deleteMany({ service: service._id });
  await Incident.deleteMany({ service: service._id });
  await service.deleteOne();
  return successResponse(res, 200, { id: service.id });
});

export const triggerCheck = asyncHandler(async (req, res) => {
  const service = await findOwnedService(req.params.id, req.user._id);
  try {
    await validateServiceUrl(service.url);
  } catch (error) {
    throw new ApiError(400, error.message, "VALIDATION_ERROR", [
      { field: "url", message: error.message },
    ]);
  }
  await runCheck(service);
  return successResponse(res, 200, publicService(service));
});

export const getChecks = asyncHandler(async (req, res) => {
  await findOwnedService(req.params.id, req.user._id);
  const durations = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 };
  const hours = durations[req.query.range];
  const from = new Date(Date.now() - hours * 60 * 60 * 1000);
  let checks = await CheckResult.find({
    service: req.params.id,
    checkedAt: { $gte: from },
  })
    .sort({ checkedAt: -1 })
    .limit(5000);

  checks.reverse();

  if (checks.length > 1000) {
    const step = Math.ceil(checks.length / 1000);
    const sampled = checks.filter((_check, index) => index % step === 0);
    const last = checks[checks.length - 1];
    if (sampled[sampled.length - 1]?.id !== last?.id) {
      sampled.push(last);
    }
    checks = sampled;
  }

  const data = checks.map((check) => ({
    id: check.id,
    status: check.status,
    statusCode: check.statusCode,
    responseTimeMs: check.responseTimeMs,
    error: check.error,
    checkedAt: check.checkedAt.toISOString(),
  }));
  return successResponse(res, 200, data);
});

export const getUptimeStats = asyncHandler(async (req, res) => {
  await findOwnedService(req.params.id, req.user._id);
  const uptime = await getUptime(req.params.id, req.query.range);
  return successResponse(res, 200, uptime);
});
