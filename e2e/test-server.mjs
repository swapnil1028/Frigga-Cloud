import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, "../backend");
process.env.MONGOMS_DOWNLOAD_DIR = path.join(
  backendDir,
  "node_modules/.cache/mongodb-memory-server",
);
const importFromBackend = (relPath) => import(pathToFileURL(path.join(backendDir, relPath)).href);

// Dynamically import MongoMemoryServer from backend/node_modules
const { MongoMemoryServer } = await importFromBackend("node_modules/mongodb-memory-server/index.js");
const mongoose = (await importFromBackend("node_modules/mongoose/index.js")).default;

const mongo = await MongoMemoryServer.create();
process.env.NODE_ENV = "development";
process.env.PORT = "5100";
process.env.MONGODB_URI = mongo.getUri();
process.env.JWT_SECRET = "playwright-e2e-test-secret-at-least-32-characters";
process.env.CLIENT_URL = "http://127.0.0.1:4174";
process.env.ALLOW_PRIVATE_URLS = "true";

const { createApp } = await importFromBackend("src/app.js");
const { connectDatabase } = await importFromBackend("src/config/db.js");

await connectDatabase();
const app = createApp();
const apiServer = app.listen(5100, "127.0.0.1", () => {
  console.log("E2E API listening on http://127.0.0.1:5100");
});

let flakyDown = false;
const receivedWebhooks = [];

const mockServer = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:5101");

  if (url.pathname === "/ok") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ status: "ok" }));
  }

  if (url.pathname === "/graphql" && req.method === "POST") {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.headers["x-api-key"] === "secret123" && raw.includes("ok")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ data: { ok: true } }));
      }
      res.writeHead(401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "unauthorized" }));
    });
    return;
  }

  if (url.pathname === "/toggle-flaky") {
    flakyDown = url.searchParams.get("down") === "1";
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ flakyDown }));
  }

  if (url.pathname === "/flaky") {
    res.writeHead(flakyDown ? 500 : 200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: !flakyDown }));
  }

  if (url.pathname === "/webhook" && req.method === "POST") {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      receivedWebhooks.push({
        event: req.headers["x-pulsewatch-event"],
        signature: req.headers["x-pulsewatch-signature"],
        raw,
        body: JSON.parse(raw || "{}"),
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ received: true }));
    });
    return;
  }

  if (url.pathname === "/webhooks") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(receivedWebhooks));
  }

  if (url.pathname === "/reset-webhooks") {
    receivedWebhooks.length = 0;
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ reset: true }));
  }

  res.writeHead(404);
  res.end("Not found");
});

mockServer.listen(5101, "127.0.0.1", () => {
  console.log("E2E Mock target & webhook server listening on http://127.0.0.1:5101");
});

async function shutdown() {
  mockServer.close();
  apiServer.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
