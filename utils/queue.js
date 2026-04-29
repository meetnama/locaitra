// Background job queue with two transparent modes:
//
//   - BullMQ + Redis (when `bullmq` is installed AND REDIS_URL is set):
//     real async, retries, persistence, can be split across worker nodes.
//
//   - Inline fallback (default in dev): runs the registered handler in
//     process when `enqueue()` is called. Callers see the same API.
//
// Public API:
//   enqueue(name, data, { awaitInline })    -> Promise<jobOrNull>
//   registerWorker(name, async handler)
//
// BullMQ requires a dedicated ioredis connection with
// `maxRetriesPerRequest: null`, so we don't share the app's client.

const { logger } = require("./log");
const { recordQueueJob } = require("./metrics");

let BullMQ;
try {
  BullMQ = require("bullmq");
} catch (_) {
  BullMQ = null;
}

const QUEUE_PREFIX = "locaitra:";

let bullmqConnection;
let bullmqConnectionResolved = false;

function getBullmqConnection() {
  if (bullmqConnectionResolved) return bullmqConnection;
  bullmqConnectionResolved = true;

  if (!BullMQ || !process.env.REDIS_URL) {
    bullmqConnection = null;
    return null;
  }
  let IORedis;
  try {
    IORedis = require("ioredis");
  } catch (_) {
    logger.warn(
      "queue: bullmq is installed but ioredis is missing; falling back to inline mode"
    );
    bullmqConnection = null;
    return null;
  }
  try {
    bullmqConnection = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
    bullmqConnection.on("error", (err) =>
      logger.warn({ err: err.message }, "queue redis: error")
    );
    bullmqConnection.on("ready", () => logger.info("queue redis: ready"));
    return bullmqConnection;
  } catch (err) {
    logger.warn({ err: err.message }, "queue redis: setup failed");
    bullmqConnection = null;
    return null;
  }
}

function isBullmqMode() {
  return !!getBullmqConnection();
}

const queues = new Map(); // name -> BullMQ Queue (or null sentinel)
const workers = new Map(); // name -> handler fn (used in both modes)
const bullmqWorkers = new Map(); // name -> BullMQ Worker

function ensureQueue(name) {
  if (queues.has(name)) return queues.get(name);
  if (!isBullmqMode()) {
    queues.set(name, null);
    return null;
  }
  const q = new BullMQ.Queue(name, {
    connection: getBullmqConnection(),
    prefix: QUEUE_PREFIX,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 500 },
    },
  });
  queues.set(name, q);
  return q;
}

async function enqueue(name, data, opts = {}) {
  const q = ensureQueue(name);
  if (q) {
    const job = await q.add(name, data, {
      attempts: opts.attempts,
      delay: opts.delay,
      jobId: opts.jobId,
    });
    logger.debug({ name, jobId: job.id }, "queue: enqueued");
    return job;
  }

  // Inline fallback: run the registered handler in-process.
  const handler = workers.get(name);
  if (!handler) {
    logger.warn(
      { name },
      "queue: enqueued in inline mode but no worker registered; dropping"
    );
    return null;
  }
  const promise = Promise.resolve()
    .then(() => handler(data))
    .then((result) => {
      recordQueueJob({ queue: name, state: "completed" });
      return result;
    })
    .catch((err) => {
      recordQueueJob({ queue: name, state: "failed" });
      logger.error(
        { name, err: err.message || String(err) },
        "queue: inline job failed"
      );
      // re-throw so awaitInline callers see it
      throw err;
    });

  if (opts.awaitInline) {
    await promise;
  } else {
    // ensure unhandled rejections from fire-and-forget don't crash the process
    promise.catch(() => {});
  }
  return null;
}

function registerWorker(name, handler) {
  if (workers.has(name)) {
    logger.warn({ name }, "queue: worker re-registered, replacing");
  }
  workers.set(name, handler);

  if (!isBullmqMode()) return; // inline-only

  if (bullmqWorkers.has(name)) {
    // already running; nothing more to do
    return;
  }

  const worker = new BullMQ.Worker(name, async (job) => handler(job.data), {
    connection: getBullmqConnection(),
    prefix: QUEUE_PREFIX,
    concurrency: parseInt(process.env.WORKER_CONCURRENCY || "5", 10),
  });
  worker.on("failed", (job, err) => {
    recordQueueJob({ queue: name, state: "failed" });
    logger.error(
      { name, jobId: job?.id, err: err?.message },
      "queue: job failed"
    );
  });
  worker.on("completed", (job) => {
    recordQueueJob({ queue: name, state: "completed" });
    logger.debug({ name, jobId: job.id }, "queue: job completed");
  });
  bullmqWorkers.set(name, worker);
}

async function shutdown() {
  for (const w of bullmqWorkers.values()) {
    try {
      await w.close();
    } catch (_) {}
  }
  for (const q of queues.values()) {
    if (q) {
      try {
        await q.close();
      } catch (_) {}
    }
  }
  if (bullmqConnection) {
    try {
      await bullmqConnection.quit();
    } catch (_) {}
  }
}

// Look up a previously-enqueued job. Only meaningful in BullMQ mode —
// inline jobs aren't persisted, so this returns null in that case.
async function getJob(name, jobId) {
  const q = ensureQueue(name);
  if (!q) return null;
  let job;
  try {
    job = await q.getJob(jobId);
  } catch (err) {
    logger.warn(
      { name, jobId, err: err.message },
      "queue: getJob lookup failed"
    );
    return null;
  }
  if (!job) return null;
  let state;
  try {
    state = await job.getState();
  } catch {
    state = "unknown";
  }
  return {
    id: String(job.id),
    name: job.name,
    data: job.data,
    state,
    returnvalue: job.returnvalue,
    failedReason: job.failedReason,
    progress: job.progress,
    finishedOn: job.finishedOn || null,
    processedOn: job.processedOn || null,
    attemptsMade: job.attemptsMade,
  };
}

// Snapshot of waiting/active/delayed/failed/completed counts per queue.
// Used by the Prometheus depth gauge. Inline-mode queues return an
// empty object — there's nothing to count when jobs run synchronously.
async function getQueueDepths() {
  const out = {};
  for (const [name, q] of queues.entries()) {
    if (!q) continue;
    try {
      out[name] = await q.getJobCounts(
        "waiting",
        "active",
        "delayed",
        "failed",
        "completed"
      );
    } catch (err) {
      logger.debug(
        { name, err: err.message },
        "queue: getJobCounts failed"
      );
    }
  }
  return out;
}

module.exports = {
  enqueue,
  registerWorker,
  getJob,
  isBullmqMode,
  getQueueDepths,
  shutdown,
};
