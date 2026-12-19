import { Incident } from "../models/Incident.js";

/**
 * Create or resolve incidents based on a completed service check.
 * @param {import("../models/Service.js").Service} service
 * @param {{status:"up"|"down",error:string|null}} result
 */
export async function applyIncidentRules(service, result) {
  const active = await Incident.findOne({
    service: service._id,
    status: { $in: ["open", "investigating"] },
  });

  if (result.status === "down") {
    if (service.consecutiveFailures >= 2 && !active) {
      await Incident.create({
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
  }
}
