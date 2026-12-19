import { Incident } from "../models/Incident.js";
import { eventBus } from "./eventBus.js";
import { dispatchIncidentAlerts } from "./notifierService.js";

/**
 * Create or resolve incidents based on a completed service check.
 * Skips creating new incidents during an active maintenance window.
 * @param {import("../models/Service.js").Service} service
 * @param {{status:"up"|"down",error:string|null}} result
 */
export async function applyIncidentRules(service, result) {
  const active = await Incident.findOne({
    service: service._id,
    status: { $in: ["open", "investigating"] },
  });

  const inMaintenance =
    service.maintenanceUntil && new Date(service.maintenanceUntil).getTime() > Date.now();

  if (result.status === "down") {
    if (!inMaintenance && service.consecutiveFailures >= 2 && !active) {
      const created = await Incident.create({
        service: service._id,
        title: `${service.name} is down`,
        severity: "major",
        timeline: [
          {
            type: "system",
            message: result.error || "Service check failed",
            createdAt: new Date(),
          },
        ],
      });

      eventBus.emitUserEvent(service.owner, "incident.updated", {
        incidentId: created.id,
        serviceId: service.id,
        status: created.status,
        title: created.title,
      });
      if (service.isPublic) {
        eventBus.emitPublicEvent("incident.updated", {
          incidentId: created.id,
          status: created.status,
        });
      }
      await dispatchIncidentAlerts(service.owner, "incident.opened", {
        incidentId: created.id,
        serviceId: service.id,
        serviceName: service.name,
        url: service.url,
        title: created.title,
        error: result.error,
      });
    }
    return;
  }

  if (active) {
    active.status = "resolved";
    active.resolvedAt = new Date();
    active.autoResolved = true;
    active.timeline.push({
      type: "system",
      message: "Service recovered",
      createdAt: new Date(),
    });
    await active.save();

    eventBus.emitUserEvent(service.owner, "incident.updated", {
      incidentId: active.id,
      serviceId: service.id,
      status: active.status,
      title: active.title,
    });
    if (service.isPublic) {
      eventBus.emitPublicEvent("incident.updated", {
        incidentId: active.id,
        status: active.status,
      });
    }
    await dispatchIncidentAlerts(service.owner, "incident.resolved", {
      incidentId: active.id,
      serviceId: service.id,
      serviceName: service.name,
      url: service.url,
      title: active.title,
    });
  }
}
