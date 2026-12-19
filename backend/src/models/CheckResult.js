import mongoose from "mongoose";
import { applyIdTransform } from "../utils/modelTransforms.js";

const checkResultSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true, index: true },
    status: { type: String, enum: ["up", "down"], required: true },
    statusCode: { type: Number, default: null },
    responseTimeMs: { type: Number, default: null },
    error: { type: String, default: null },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: false },
);

checkResultSchema.index({ service: 1, checkedAt: -1 });
checkResultSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });
applyIdTransform(checkResultSchema);

export const CheckResult = mongoose.model("CheckResult", checkResultSchema);
