import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId");

const headerEntrySchema = z.object({
  key: z.string().trim().min(1).max(60),
  value: z.string().max(500),
});

export const serviceBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  url: z.string().trim().url(),
  method: z.enum(["GET", "HEAD", "POST"]).optional().default("GET"),
  intervalMinutes: z
    .union([z.literal(1), z.literal(5), z.literal(10), z.literal(30)])
    .optional()
    .default(5),
  expectedStatus: z.number().int().min(100).max(599).optional().default(200),
  expectedBody: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  requestHeaders: z.array(headerEntrySchema).max(10).optional().default([]),
  requestBody: z
    .string()
    .max(2000)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  isPublic: z.boolean().optional().default(true),
  maintenanceUntil: z.string().datetime().nullable().optional(),
});

export const serviceUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  url: z.string().trim().url().optional(),
  method: z.enum(["GET", "HEAD", "POST"]).optional(),
  intervalMinutes: z.union([z.literal(1), z.literal(5), z.literal(10), z.literal(30)]).optional(),
  expectedStatus: z.number().int().min(100).max(599).optional(),
  expectedBody: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
  requestHeaders: z.array(headerEntrySchema).max(10).optional(),
  requestBody: z
    .string()
    .max(2000)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
  isPublic: z.boolean().optional(),
  isActive: z.boolean().optional(),
  maintenanceUntil: z.string().datetime().nullable().optional(),
});

export const serviceParamsSchema = z.object({ id: objectIdSchema });
export const checksQuerySchema = z.object({
  range: z.enum(["24h", "7d", "30d"]).optional().default("24h"),
});
export const uptimeQuerySchema = z.object({
  range: z.enum(["24h", "7d", "30d"]).optional().default("30d"),
});
