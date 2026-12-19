process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/pulsewatch-test";
process.env.JWT_SECRET = "test-secret-at-least-32-characters-long";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.ALLOW_PRIVATE_URLS = "false";
process.env.MONGOMS_STARTUP_TIMEOUT_MS = "60000";
