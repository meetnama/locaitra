// /healthz: liveness — process is up and answering.
// /readyz:  readiness — the app's hard dependencies are reachable.
//
// Mount BEFORE auth/session middleware so probes are cheap and don't get
// rejected by CORS or rate limiting. Health probes typically don't send
// an Origin header.
//
// Mongo is the one hard dep; Redis is optional and degrades to in-memory,
// so its absence is reported but does not fail readiness.

const mongoose = require("mongoose");

function mongoCheck() {
  // mongoose readyState: 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
  const state = mongoose.connection?.readyState;
  if (state === 1) return { up: true, status: "connected" };
  return { up: false, status: `readyState=${state}` };
}

async function redisCheck(getRedis) {
  if (typeof getRedis !== "function") return null;
  let client;
  try {
    client = getRedis();
  } catch (err) {
    return { up: false, status: `getter threw: ${err.message}` };
  }
  if (!client) {
    return { up: true, status: "absent (in-memory fallback)", optional: true };
  }
  if (typeof client.ping !== "function") {
    return { up: true, status: "no ping() method", optional: true };
  }
  try {
    const pong = await client.ping();
    if (pong === "PONG") return { up: true, status: "connected" };
    return { up: false, status: `unexpected ping reply: ${pong}` };
  } catch (err) {
    return { up: false, status: `ping failed: ${err.message}` };
  }
}

function mountHealth(app, deps = {}) {
  const { getRedis } = deps;

  app.get("/healthz", (req, res) => {
    res.status(200).json({ ok: true, service: "locaitra" });
  });

  app.get("/readyz", async (req, res) => {
    const checks = { mongo: mongoCheck() };
    const redis = await redisCheck(getRedis);
    if (redis) checks.redis = redis;

    // Required deps: mongo. Optional deps don't fail readiness.
    const requiredOk = checks.mongo.up;

    res.status(requiredOk ? 200 : 503).json({
      ok: requiredOk,
      checks,
    });
  });
}

module.exports = { mountHealth };
