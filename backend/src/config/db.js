import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase() {
  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
  } catch (error) {
    let reason = "MongoDB connection failed";
    if (error?.name === "MongoParseError") {
      reason = "Invalid MongoDB Atlas URI format";
    } else if (error?.name === "MongoServerError" && error?.code === 8000) {
      reason = "MongoDB authentication failed";
    } else if (
      error?.name === "MongoServerSelectionError" ||
      error?.name === "MongoNetworkError" ||
      error?.name === "MongoNetworkTimeoutError"
    ) {
      const message = String(error.message || "");
      if (
        message.includes("Authentication failed") ||
        message.includes("bad auth") ||
        message.includes("authentication")
      ) {
        reason = "MongoDB authentication failed";
      } else if (
        message.includes("ENOTFOUND") ||
        message.includes("querySrv") ||
        message.includes("ECONNREFUSED")
      ) {
        reason = "Unable to resolve or reach MongoDB Atlas";
      } else {
        reason = "Unable to reach MongoDB Atlas; verify network access";
      }
    }
    throw new Error(reason);
  }
}
