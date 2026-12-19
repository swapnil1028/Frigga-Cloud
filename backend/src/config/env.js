import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).optional(),
  MONGO_URI: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32),
  CLIENT_URL: z.string().url(),
  ALLOW_PRIVATE_URLS: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

const mongoUri = parsed.data.MONGODB_URI || parsed.data.MONGO_URI;
if (!mongoUri) {
  throw new Error("Invalid environment configuration: MONGODB_URI or MONGO_URI is required");
}

export const env = { ...parsed.data, MONGODB_URI: mongoUri };
