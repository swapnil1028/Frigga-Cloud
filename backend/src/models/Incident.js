import mongoose from "mongoose";
import { applyIdTransform } from "../utils/modelTransforms.js";

const timelineSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["system", "note", "status_change"], required: true },
    message: { type: String, required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true, index: true },
    title: { type: String, required: true },
    severity: { type: String, enum: ["minor", "major", "critical"], default: "major" },
    status: { type: String, enum: ["open", "investigating", "resolved"], default: "open" },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    startedAt: { type: Date, required: true, default: Date.now },
    resolvedAt: { type: Date, default: null },
    autoResolved: { type: Boolean, default: false },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true },
);

applyIdTransform(incidentSchema);

export const Incident = mongoose.model("Incident", incidentSchema);
