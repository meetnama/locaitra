// Rate limiter with a pluggable store interface.
// - Default: in-memory sliding window (single-process only).
// - Provide a store via `setStore({ hit, decay })` to back it with Redis or
//   another shared cache for multi-instance deployments. See examples below.

let store = makeMemoryStore();

function makeMemoryStore() {
  const buckets = new Map();
  let lastSweep = Date.now();
  const SWEEP_INTERVAL_MS = 60 * 1000;

  return {
    name: "memory",
    async hit(key, windowMs, max) {
      const now = Date.now();
      if (now - lastSweep > SWEEP_INTERVAL_MS) {
        lastSweep = now;
        for (const [k, hits] of buckets) {
          while (hits.length && now - hits[0] > 60 * 60 * 1000) hits.shift();
          if (hits.length === 0) buckets.delete(k);
        }
      }
      let hits = buckets.get(key);
      if (!hits) {
        hits = [];
        buckets.set(key, hits);
      }
      while (hits.length && now - hits[0] > windowMs) hits.shift();
      const exceeded = hits.length >= max;
      if (!exceeded) hits.push(now);
      const retryAfterMs = exceeded ? windowMs - (now - hits[0]) : 0;
      return { exceeded, count: hits.length, retryAfterMs };
    },
    async reset(key) {
      buckets.delete(key);
    },
  };
}

/*
// Example Redis store (run `npm i ioredis` and call setStore() once at startup):
//
// const Redis = require("ioredis");
// const redis = new Redis(process.env.REDIS_URL);
// setStore({
//   name: "redis",
//   async hit(key, windowMs, max) {
//     const now = Date.now();
//     const minScore = now - windowMs;
//     const pipeline = redis.multi();
//     pipeline.zremrangebyscore(key, 0, minScore);
//     pipeline.zadd(key, now, `${now}-${Math.random()}`);
//     pipeline.zcard(key);
//     pipeline.pexpire(key, windowMs);
//     const [, , countRes] = await pipeline.exec();
//     const count = countRes[1];
//     if (count > max) {
//       const oldest = await redis.zrange(key, 0, 0, "WITHSCORES");
//       const oldestTs = parseInt(oldest[1] || now, 10);
//       return { exceeded: true, count, retryAfterMs: windowMs - (now - oldestTs) };
//     }
//     return { exceeded: false, count, retryAfterMs: 0 };
//   },
//   async reset(key) {
//     await redis.del(key);
//   },
// });
*/

function setStore(s) {
  if (
    !s ||
    typeof s.hit !== "function" ||
    typeof s.reset !== "function"
  ) {
    throw new Error("rate-limit store must implement hit(key,window,max) and reset(key)");
  }
  store = s;
}

function getStore() {
  return store;
}

function getClientKey(req) {
  return (
    (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.ip ||
    req.connection?.remoteAddress ||
    "unknown"
  );
}

function rateLimit({ windowMs, max, name = "default", keyFn }) {
  return async function rateLimitMiddleware(req, res, next) {
    try {
      const key = `${name}:${keyFn ? keyFn(req) : getClientKey(req)}`;
      const { exceeded, retryAfterMs } = await store.hit(key, windowMs, max);
      if (exceeded) {
        res.set("Retry-After", Math.ceil(retryAfterMs / 1000));
        return res.status(429).json({
          error: "Too many requests. Please try again shortly.",
        });
      }
      next();
    } catch (err) {
      // If the store fails, fail-open with a log.
      console.error("[rateLimit] store failure:", err.message);
      next();
    }
  };
}

module.exports = { rateLimit, setStore, getStore };
