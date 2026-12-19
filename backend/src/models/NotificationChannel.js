import mongoose from "mongoose";
import { applyIdTransform } from "../utils/modelTransforms.js";

const notificationChannelSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, minlength: 2, maxlength: 60, trim: true },
    type: { type: String, enum: ["webhook", "discord", "slack"], default: "webhook" },
    url: { type: String, required: true, trim: true },
    secret: { type: String, default: null, select: false },
    isActive: { type: Boolean, default: true },
    lastTestedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true },
);

applyIdTransform(notificationChannelSchema);

const channelToJSON = notificationChannelSchema.get("toJSON");
notificationChannelSchema.set("toJSON", {
  ...channelToJSON,
  transform(document, returned) {
    channelToJSON.transform(document, returned);
    delete returned.owner;
    delete returned.secret;
  },
});

export const NotificationChannel = mongoose.model("NotificationChannel", notificationChannelSchema);
