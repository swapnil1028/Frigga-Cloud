import mongoose from "mongoose";
import { Incident } from "../models/Incident.js";
import { Service } from "../models/Service.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";

async function findOwnedIncident(id, ownerId) {
  const incident = await Incident.findById(id).populate("service");
  if (!incident || !incident.service) {
    throw new ApiError(404, "Incident not found", "NOT_FOUND");
  }
  if (incident.service.owner.toString() !== ownerId.toString()) {
    throw new ApiError(404, "Incident not found", "NOT_FOUND");
  }
  return incident;
}

function incidentPayload(incident) {
  const result = incident.toJSON();
  if (result.service && result.service.id) {
    result.service = {
      id: result.service.id,
      name: result.service.name,
      url: result.service.url,
    };
  }
  if (result.assignee) {
    result.assignee = {
      id: result.assignee.id || result.assignee._id?.toString(),
      name: result.assignee.name,
    };
  }
  if (Array.isArray(result.timeline)) {
    result.timeline = result.timeline.map((entry) => ({
      ...entry,
      author:
        entry.author && typeof entry.author === "object" && entry.author.name
          ? {
              id: entry.author.id || entry.author._id?.toString(),
              name: entry.author.name,
            }
          : entry.author || null,
    }));
  }
  return result;
}

export const listIncidents = asyncHandler(async (req, res) => {
  const ownedServices = await Service.find({ owner: req.user._id }).select("_id");
  const ownedIds = ownedServices.map((service) => service._id);
  let filterService = { $in: ownedIds };
  if (req.query.serviceId) {
    const isOwned = ownedIds.some((id) => id.toString() === req.query.serviceId);
    if (!isOwned) {
      return successResponse(res, 200, []);
    }
    filterService = req.query.serviceId;
  }
  const filter = { service: filterService };
  if (req.query.status) filter.status = req.query.status;

  const incidents = await Incident.find(filter)
    .populate("service", "name url")
    .populate("assignee", "name")
    .sort({ startedAt: -1 });
  return successResponse(res, 200, incidents.map(incidentPayload));
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await findOwnedIncident(req.params.id, req.user._id);
  await incident.populate([
    { path: "assignee", select: "name" },
    { path: "timeline.author", select: "name" },
  ]);
  return successResponse(res, 200, incidentPayload(incident));
});

export const updateIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await findOwnedIncident(req.params.id, req.user._id);
  const allowed = {
    open: ["investigating", "resolved"],
    investigating: ["resolved"],
  };
  if (!allowed[incident.status]?.includes(req.body.status)) {
    throw new ApiError(409, "Invalid incident status transition", "CONFLICT");
  }

  const previous = incident.status;
  incident.status = req.body.status;
  if (req.body.status === "resolved") incident.resolvedAt = new Date();
  incident.timeline.push({
    type: "status_change",
    message: `${previous} -> ${req.body.status}`,
    author: req.user._id,
    createdAt: new Date(),
  });
  await incident.save();
  await incident.populate([
    { path: "assignee", select: "name" },
    { path: "timeline.author", select: "name" },
  ]);
  return successResponse(res, 200, incidentPayload(incident));
});

export const assignIncident = asyncHandler(async (req, res) => {
  const incident = await findOwnedIncident(req.params.id, req.user._id);
  let assigneeUser = null;
  if (req.body.assigneeId) {
    assigneeUser = await User.findById(req.body.assigneeId);
    if (!assigneeUser) throw new ApiError(404, "Assignee not found", "NOT_FOUND");
  }
  incident.assignee = req.body.assigneeId ? new mongoose.Types.ObjectId(req.body.assigneeId) : null;
  incident.timeline.push({
    type: "system",
    message: assigneeUser ? `Assigned to ${assigneeUser.name}` : "Unassigned",
    author: req.user._id,
    createdAt: new Date(),
  });
  await incident.save();
  await incident.populate([
    { path: "assignee", select: "name" },
    { path: "timeline.author", select: "name" },
  ]);
  return successResponse(res, 200, incidentPayload(incident));
});

export const addIncidentNote = asyncHandler(async (req, res) => {
  const incident = await findOwnedIncident(req.params.id, req.user._id);
  incident.timeline.push({
    type: "note",
    message: req.body.message,
    author: req.user._id,
    createdAt: new Date(),
  });
  await incident.save();
  await incident.populate([
    { path: "assignee", select: "name" },
    { path: "timeline.author", select: "name" },
  ]);
  return successResponse(res, 201, incidentPayload(incident));
});
