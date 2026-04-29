// Optional Redis connection.
//
// Activates only when `ioredis` is installed AND REDIS_URL is set.
// Otherwise `getRedis()` returns null and the rest of the app uses its
// in-memory fallbacks (rate limiter, queue). Nothing is required.
//
// On a successful connection we automatically install a Redis-backed
// store into utils/rateLimit so multi-instance deployments share limits.

const { logger } = require("./log");

let Redis;
try {
  Redis = require("ioredis");
} catch (_) {
  Redis = null;
}

let client = null;
let attempted = false;
let storeInstalled = false;

function getRedis() {
  if (attempted) return client;
  attempted = true;

  const url = process.env.REDIS_URL;

  if (!Redis) {
    if (url) {
      logger.warn(
        "redis: REDIS_URL is set but `ioredis` is not installed; falling back to in-memory. Run `npm install ioredis` to enable."
      );
    } else {
      logger.info("redis: ioredis not installed; using in-memory fallbacks");
    }
    return null;
  }
  if (!url) {
    logger.info("redis: REDIS_URL not set; using in-memory fallbacks");
    return null;
  }

  try {
    client = new Redis(url, {
      lazyConnect: false,
      maxRetriesPerRequest: 3,
      enableOfflineQueue: false,
    });

    client.on("connect", () => logger.info("redis: connected"));
    client.on("ready", () => {
      logger.info("redis: ready");
      if (!storeInstalled) {
        installRateLimitStore(client);
        storeInstalled = true;
      }
    });
    client.on("error", (err) =>
      logger.warn({ err: err.message }, "redis: error")
    );
    client.on("end", () => logger.warn("redis: connection ended"));

    return client;
  } catch (err) {
    logger.warn({ err: err.message }, "redis: connection setup failed");
    client = null;
    return null;
  }
}

// Sliding-window-by-sorted-set store. Matches the interface defined in
// utils/rate-limit (hit/reset), so the in-memory store can be swapped out
// transparently.
function installRateLimitStore(redis) {
  const { setStore } = require("./rate-limit");
  setStore({
    name: "redis",
    async hit(key, windowMs, max) {
      const now = Date.now();
      const minScore = now - windowMs;
      const member = `${now}-${Math.random()}`;
      const pipe = redis.multi();
      pipe.zremrangebyscore(key, 0, minScore);
      pipe.zadd(key, now, member);
      pipe.zcard(key);
      pipe.pexpire(key, windowMs);
      const res = await pipe.exec();
      // res entries shape: [err, value]
      const count = (res && res[2] && res[2][1]) || 0;

      if (count > max) {
        // We over-added — pull oldest score for an accurate Retry-After,
        // then remove the member we just inserted so the count is honest.
        const oldest = await redis.zrange(key, 0, 0, "WITHSCORES");
        const oldestTs = parseInt(oldest[1] || now, 10);
        await redis.zrem(key, member);
        return {
          exceeded: true,
          count: count - 1,
          retryAfterMs: Math.max(0, windowMs - (now - oldestTs)),
        };
      }
      return { exceeded: false, count, retryAfterMs: 0 };
    },
    async reset(key) {
      await redis.del(key);
    },
  });
  logger.info("redis: rate-limit store installed");
}

async function disconnect() {
  if (client) {
    try {
      await client.quit();
    } catch (_) {
      // ignore
    }
    client = null;
    attempted = false;
    storeInstalled = false;
  }
}

module.exports = { getRedis, disconnect };
