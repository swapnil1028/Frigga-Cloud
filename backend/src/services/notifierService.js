import crypto from "node:crypto";
import axios from "axios";
import { NotificationChannel } from "../models/NotificationChannel.js";
import { logger } from "../utils/logger.js";
import { validateServiceUrl } from "../utils/ssrf.js";

function buildPayload(channel, event, details) {
  const title =
    event === "incident.opened"
      ? `Incident Opened: ${details.serviceName}`
      : event === "incident.resolved"
        ? `Incident Resolved: ${details.serviceName}`
        : `PulseWatch Test Alert: ${channel.name}`;

  const description =
    event === "test"
      ? "Test notification delivered successfully from PulseWatch."
      : `${details.title || details.serviceName}${details.error ? ` — ${details.error}` : ""}`;

  if (channel.type === "discord") {
    const color =
      event === "incident.opened" ? 0xef4444 : event === "incident.resolved" ? 0x10b981 : 0x6366f1;
    return {
      embeds: [
        {
          title,
          description,
          color,
          timestamp: new Date().toISOString(),
          fields: details.url ? [{ name: "Endpoint", value: details.url, inline: false }] : [],
        },
      ],
    };
  }

  if (channel.type === "slack") {
    const prefix =
      event === "incident.opened"
        ? "[ALERT]"
        : event === "incident.resolved"
          ? "[RESOLVED]"
          : "[TEST]";
    return {
      text: `${prefix} *${title}*\n${description}${details.url ? `\nEndpoint: ${details.url}` : ""}`,
    };
  }

  return {
    event,
    timestamp: new Date().toISOString(),
    ...details,
  };
}

export async function deliverChannelNotification(channel, event, details) {
  await validateServiceUrl(channel.url);
  const body = buildPayload(channel, event, details);
  const serialized = JSON.stringify(body);
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "PulseWatch-Notifier/1.0",
    "X-PulseWatch-Event": event,
  };

  if (channel.secret) {
    const signature = crypto.createHmac("sha256", channel.secret).update(serialized).digest("hex");
    headers["X-PulseWatch-Signature"] = `sha256=${signature}`;
  }

  await axios.request({
    url: channel.url,
    method: "POST",
    data: body,
    headers,
    timeout: 5000,
    maxRedirects: 0,
  });
}

export async function dispatchIncidentAlerts(ownerId, event, details) {
  if (!ownerId) return;
  try {
    const channels = await NotificationChannel.find({
      owner: ownerId,
      isActive: true,
    }).select("+secret");

    if (!channels.length) return;

    await Promise.allSettled(
      channels.map(async (channel) => {
        try {
          await deliverChannelNotification(channel, event, details);
          channel.lastError = null;
          await channel.save();
        } catch (error) {
          channel.lastError = error.message || "Delivery failed";
          await channel.save();
          logger.error("Alert delivery failed", {
            channelId: channel.id,
            error: channel.lastError,
          });
        }
      }),
    );
  } catch (error) {
    logger.error("Failed loading notification channels", { error: error.message });
  }
}
