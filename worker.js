// Standalone worker entry point.
//
// In production, run this as a separate Node process (`node worker.js`)
// alongside the API server. It connects to Mongo + Redis and registers
// every BullMQ worker handler. The API server can also register the same
// workers (it does, via utils/workers), but a dedicated worker process
// means an API restart doesn't kill in-flight translations.
//
// Inline mode (no Redis) doesn't apply here — there's nothing to do
// without a queue, so we exit if Redis isn't reachable.

require("dotenv").config();

const { logger } = require("./utils/log");

process.on("uncaughtException", (err) => {
  logger.error(
    { err: err.stack || err.message || String(err) },
    "worker: uncaughtException"
  );
});
process.on("unhandledRejection", (reason) => {
  logger.error(
    { reason: reason?.stack || reason?.message || String(reason) },
    "worker: unhandledRejection"
  );
});

if (!process.env.REDIS_URL) {
  logger.error(
    "worker: REDIS_URL must be set — the worker has nothing to consume in inline mode."
  );
  process.exit(1);
}

const mongoose = require("mongoose");
const db = require("./config/keys").mongoURI;
const { getRedis, disconnect: disconnectRedis } = require("./utils/redis-client");
const { shutdown: shutdownQueue } = require("./utils/queue");

mongoose.set("strictQuery", false);

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "worker: shutdown initiated");
  try {
    await shutdownQueue();
    await disconnectRedis();
    await mongoose.disconnect();
  } catch (err) {
    logger.warn({ err: err.message }, "worker: error during shutdown");
  }
  // give pino flush a tick
  setTimeout(() => process.exit(0), 100).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

(async function boot() {
  try {
    await mongoose.connect(db, {
      useUnifiedTopology: true,
      useNewUrlParser: true,
    });
    logger.info("worker: mongo connected");
  } catch (err) {
    logger.error(
      { err: err.message },
      "worker: mongo connect failed; refusing to start"
    );
    process.exit(1);
  }

  // Kick off Redis connection (auto-installs rate-limit store).
  getRedis();

  // Register all worker handlers. This will also create the BullMQ
  // Workers because Redis is now available.
  require("./utils/workers");

  logger.info("worker: ready, consuming jobs");
})();
