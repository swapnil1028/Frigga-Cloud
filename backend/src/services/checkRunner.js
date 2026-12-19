import axios from "axios";
import { CheckResult } from "../models/CheckResult.js";
import { logger } from "../utils/logger.js";
import { validateServiceUrl } from "../utils/ssrf.js";
import { eventBus } from "./eventBus.js";
import { applyIncidentRules } from "./incidentService.js";
import { inspectSslCertificate } from "./sslInspector.js";

const MAX_REDIRECTS = 5;

function buildRequestHeaders(service) {
  const headers = {};
  if (Array.isArray(service.requestHeaders)) {
    for (const entry of service.requestHeaders) {
      if (entry?.key) headers[entry.key] = entry.value;
    }
  }
  return headers;
}

async function fetchWithSafeRedirects(service) {
  let currentUrl = service.url;
  const customHeaders = buildRequestHeaders(service);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const config = {
      url: currentUrl,
      method: service.method,
      timeout: 8000,
      maxRedirects: 0,
      validateStatus: () => true,
    };

    if (Object.keys(customHeaders).length > 0) {
      config.headers = customHeaders;
    }
    if (service.method === "POST" && service.requestBody) {
      config.data = service.requestBody;
      if (!config.headers?.["Content-Type"] && !config.headers?.["content-type"]) {
        config.headers = { ...config.headers, "Content-Type": "application/json" };
      }
    }

    const response = await axios.request(config);

    const isRedirect =
      response.status >= 300 &&
      response.status < 400 &&
      response.status !== service.expectedStatus &&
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

function responseBodyMatches(response, expectedBody) {
  if (!expectedBody) return true;
  if (response.data == null) return false;
  const text = typeof response.data === "string" ? response.data : JSON.stringify(response.data);
  return text.includes(expectedBody);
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
    const response = await fetchWithSafeRedirects(service);
    statusCode = response.status;
    isSuccess = statusCode === service.expectedStatus;
    if (!isSuccess) {
      errorMessage = `Unexpected status code ${statusCode}`;
    } else if (
      service.expectedBody &&
      service.method !== "HEAD" &&
      !responseBodyMatches(response, service.expectedBody)
    ) {
      isSuccess = false;
      errorMessage = `Response body missing "${service.expectedBody}"`;
    }
  } catch (error) {
    errorMessage =
      error.code === "ECONNABORTED" ? "Request timeout" : error.message || "Network error";
  }

  const responseTimeMs = Date.now() - startedAt;
  const status = isSuccess ? "up" : "down";
  const checkedAt = new Date();

  await CheckResult.create({
    service: service._id,
    status,
    statusCode,
    responseTimeMs,
    error: errorMessage,
    checkedAt,
  });

  if (process.env.NODE_ENV !== "test" && service.url.startsWith("https://")) {
    const ssl = await inspectSslCertificate(service.url);
    if (ssl) {
      service.sslExpiresAt = ssl.expiresAt;
      service.sslDaysRemaining = ssl.daysRemaining;
      service.sslIssuer = ssl.issuer;
    }
  }

  const inMaintenance =
    service.maintenanceUntil && new Date(service.maintenanceUntil).getTime() > Date.now();

  service.currentStatus = status;
  service.lastCheckedAt = checkedAt;
  service.consecutiveFailures = isSuccess || inMaintenance ? 0 : service.consecutiveFailures + 1;
  await service.save();
  await applyIncidentRules(service, { status, error: errorMessage });

  const eventPayload = {
    serviceId: service.id,
    name: service.name,
    status,
    statusCode,
    responseTimeMs,
    checkedAt: checkedAt.toISOString(),
    sslDaysRemaining: service.sslDaysRemaining,
  };
  eventBus.emitUserEvent(service.owner, "check.completed", eventPayload);
  if (service.isPublic && service.isActive) {
    eventBus.emitPublicEvent("check.completed", {
      serviceId: service.id,
      status,
      checkedAt: checkedAt.toISOString(),
    });
  }

  logger.info("Service check completed", { serviceId: service.id, status });
  return service;
}
