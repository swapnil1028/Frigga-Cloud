async function testConnection() {
  let mongoose;
  let connectDatabase;
  try {
    process.env.NODE_ENV ||= "test";
    process.env.JWT_SECRET ||= "connection-test-secret-with-at-least-32-characters";
    process.env.CLIENT_URL ||= "http://localhost:5173";
    process.env.ALLOW_PRIVATE_URLS ||= "false";
    const mongooseModule = await import("mongoose");
    mongoose = mongooseModule.default;
    ({ connectDatabase } = await import("../config/db.js"));
  } catch (error) {
    throw new Error(error.message || "MongoDB configuration is missing");
  }

  await connectDatabase();
  const ping = await mongoose.connection.db.admin().ping();
  if (ping?.ok !== 1) {
    throw new Error("MongoDB ping failed");
  }
  process.stdout.write(
    JSON.stringify({
      success: true,
      database: mongoose.connection.name,
      host: mongoose.connection.host,
    }) + "\n",
  );
  await mongoose.disconnect();
}

testConnection().catch(async (error) => {
  try {
    const mongooseModule = await import("mongoose");
    await mongooseModule.default.disconnect();
  } catch {
    // No active connection to close.
  }
  process.stderr.write(
    JSON.stringify({
      success: false,
      error: error.message || "MongoDB connection failed",
    }) + "\n",
  );
  process.exit(1);
});
