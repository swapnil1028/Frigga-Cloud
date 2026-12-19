import axios from "axios";
import { CheckResult } from "../models/CheckResult.js";
import { logger } from "../utils/logger.js";
import { validateServiceUrl } from "../utils/ssrf.js";
import { applyIncidentRules } from "./incidentService.js";

const MAX_REDIRECTS = 5;

async function fetchWithSafeRedirects(initialUrl, method, expectedStatus) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await axios.request({
      url: currentUrl,
      method,
      timeout: 8000,
      maxRedirects: 0,
      validateStatus: () => true,
    });

    const isRedirect =
      response.status >= 300 &&
      response.status < 400 &&
      response.status !== expectedStatus &&
      response.headers?.location;

    if (!isRedirect) {
      return response;
    }

    if (hop === MAX_REDIRECTS) {
      throw new Error("Too many redirects");
    }

    const nextUrl = new URL(response.headers.location, currentUrl).toString();
    await validateServiceUrl(nextUrl);
    currentUrl = nextUrl;
  }
}

/**
 * Run one HTTP check, persist its result, and update service health fields.
 * @param {import("mongoose").Document} service
 * @returns {Promise<import("mongoose").Document>}
 */
export async function runCheck(service) {
  const startedAt = Date.now();
  let statusCode = null;
  let isSuccess = false;
  let errorMessage = null;

  try {
    const response = await fetchWithSafeRedirects(
      service.url,
      service.method,
      service.expectedStatus,
    );
    statusCode = response.status;
    isSuccess = statusCode === service.expectedStatus;
    if (!isSuccess) errorMessage = `Unexpected status code ${statusCode}`;
  } catch (error) {
    errorMessage =
      error.code === "ECONNABORTED" ? "Request timeout" : error.message || "Network error";
  }

  const responseTimeMs = Date.now() - startedAt;
  const status = isSuccess ? "up" : "down";

  await CheckResult.create({
    service: service._id,
    status,
    statusCode,
    responseTimeMs,
    error: errorMessage,
    checkedAt: new Date(),
  });

  service.currentStatus = status;
  service.lastCheckedAt = new Date();
  service.consecutiveFailures = isSuccess ? 0 : service.consecutiveFailures + 1;
  await service.save();
  await applyIncidentRules(service, { status, error: errorMessage });

  logger.info("Service check completed", { serviceId: service.id, status });
  return service;
}
