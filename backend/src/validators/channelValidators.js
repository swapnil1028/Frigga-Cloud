import { z } from "zod";
import { objectIdSchema } from "./serviceValidators.js";

export const channelParamsSchema = z.object({ id: objectIdSchema });

export const channelBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  type: z.enum(["webhook", "discord", "slack"]).optional().default("webhook"),
  url: z.string().trim().url(),
  secret: z
    .string()
    .trim()
    .max(128)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
});

export const channelUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  isActive: z.boolean().optional(),
});
