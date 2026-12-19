export const logger = {
  info(message, metadata) {
    if (process.env.NODE_ENV !== "test") {
      process.stdout.write(`${JSON.stringify({ level: "info", message, ...metadata })}\n`);
    }
  },
  error(message, metadata) {
    if (process.env.NODE_ENV !== "test") {
      process.stderr.write(`${JSON.stringify({ level: "error", message, ...metadata })}\n`);
    }
  },
};
