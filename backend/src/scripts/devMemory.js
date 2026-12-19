import { MongoMemoryServer } from "mongodb-memory-server";

const mongo = await MongoMemoryServer.create();

process.env.NODE_ENV = "development";
process.env.PORT = "5000";
process.env.MONGODB_URI = mongo.getUri();
process.env.JWT_SECRET = "local-development-secret-at-least-32-characters-long";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.ALLOW_PRIVATE_URLS = "true";

await import("../server.js");

async function shutdown() {
  await mongo.stop();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
