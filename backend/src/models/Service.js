import mongoose from "mongoose";
import { applyIdTransform } from "../utils/modelTransforms.js";

const headerSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 60 },
    value: { type: String, required: true, maxlength: 500 },
  },
  { _id: false },
);

const serviceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, minlength: 2, maxlength: 60, trim: true },
    url: { type: String, required: true, trim: true },
    method: { type: String, enum: ["GET", "HEAD", "POST"], default: "GET" },
    intervalMinutes: { type: Number, enum: [1, 5, 10, 30], default: 5 },
    expectedStatus: { type: Number, min: 100, max: 599, default: 200 },
    expectedBody: { type: String, default: null, maxlength: 200 },
    requestHeaders: { type: [headerSchema], default: [] },
    requestBody: { type: String, default: null, maxlength: 2000 },
    isActive: { type: Boolean, default: true },
    isPublic: { type: Boolean, default: true },
    maintenanceUntil: { type: Date, default: null },
    currentStatus: { type: String, enum: ["up", "down", "unknown"], default: "unknown" },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    sslExpiresAt: { type: Date, default: null },
    sslDaysRemaining: { type: Number, default: null },
    sslIssuer: { type: String, default: null },
  },
  { timestamps: true },
);

applyIdTransform(serviceSchema);

const serviceToJSON = serviceSchema.get("toJSON");
serviceSchema.set("toJSON", {
  ...serviceToJSON,
  transform(document, returned) {
    serviceToJSON.transform(document, returned);
    returned.requestHeaderKeys = Array.isArray(returned.requestHeaders)
      ? returned.requestHeaders.map((item) => item.key)
      : [];
    delete returned.requestHeaders;
    delete returned.owner;
    delete returned.consecutiveFailures;
  },
});

export const Service = mongoose.model("Service", serviceSchema);
