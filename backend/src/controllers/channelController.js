import { NotificationChannel } from "../models/NotificationChannel.js";
import { deliverChannelNotification } from "../services/notifierService.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { successResponse } from "../utils/response.js";
import { validateServiceUrl } from "../utils/ssrf.js";

async function findOwnedChannel(id, ownerId, includeSecret = false) {
  const query = NotificationChannel.findOne({ _id: id, owner: ownerId });
  if (includeSecret) query.select("+secret");
  const channel = await query;
  if (!channel) throw new ApiError(404, "Notification channel not found", "NOT_FOUND");
  return channel;
}

export const listChannels = asyncHandler(async (req, res) => {
  const channels = await NotificationChannel.find({ owner: req.user._id }).sort({ createdAt: -1 });
  return successResponse(
    res,
    200,
    channels.map((c) => c.toJSON()),
  );
});

export const createChannel = asyncHandler(async (req, res) => {
  try {
    await validateServiceUrl(req.body.url);
  } catch (error) {
    throw new ApiError(400, error.message, "VALIDATION_ERROR", [
      { field: "url", message: error.message },
    ]);
  }

  const channel = await NotificationChannel.create({
    ...req.body,
    owner: req.user._id,
  });
  return successResponse(res, 201, channel.toJSON());
});

export const updateChannel = asyncHandler(async (req, res) => {
  const channel = await findOwnedChannel(req.params.id, req.user._id);
  Object.assign(channel, req.body);
  await channel.save();
  return successResponse(res, 200, channel.toJSON());
});

export const deleteChannel = asyncHandler(async (req, res) => {
  const channel = await findOwnedChannel(req.params.id, req.user._id);
  await channel.deleteOne();
  return successResponse(res, 200, { id: channel.id });
});

export const testChannel = asyncHandler(async (req, res) => {
  const channel = await findOwnedChannel(req.params.id, req.user._id, true);
  try {
    await deliverChannelNotification(channel, "test", {
      serviceName: "PulseWatch Test Monitor",
      title: "Test notification",
    });
    channel.lastTestedAt = new Date();
    channel.lastError = null;
    await channel.save();
    return successResponse(res, 200, { delivered: true, channel: channel.toJSON() });
  } catch (error) {
    channel.lastTestedAt = new Date();
    channel.lastError = error.message || "Delivery failed";
    await channel.save();
    throw new ApiError(502, `Webhook delivery failed: ${channel.lastError}`, "BAD_GATEWAY");
  }
});
