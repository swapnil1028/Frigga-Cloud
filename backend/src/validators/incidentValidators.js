import { z } from "zod";

export const incidentParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId"),
});

export const incidentQuerySchema = z.object({
  status: z.enum(["open", "investigating", "resolved"]).optional(),
  serviceId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")
    .optional(),
});

export const incidentStatusSchema = z.object({
  status: z.enum(["open", "investigating", "resolved"]),
});

export const incidentAssignSchema = z.object({
  assigneeId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")
    .nullable(),
});

export const incidentNoteSchema = z.object({
  message: z.string().trim().min(1).max(500),
});
