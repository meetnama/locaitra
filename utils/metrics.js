// Prometheus metrics. Lazy-requires `prom-client`; no-ops if it's not
// installed. Wires three histograms / counters: HTTP, LLM, queue.
//
// Usage in server.js:
//   const { metricsMiddleware, mountMetrics } = require("./utils/metrics");
//   app.use(metricsMiddleware());
//   mountMetrics(app);
//
// Optional auth: set METRICS_TOKEN in env to require an X-Metrics-Token
// header on /metrics. By default the endpoint is open — typically the
// Prometheus scraper runs inside the cluster on a private network.

const { logger } = require("./log");

let promClient;
try {
  promClient = require("prom-client");
} catch (_) {
  promClient = null;
}

let register = null;
let httpRequests;
let httpDuration;
let llmDuration;
let llmCalls;
let queueJobs;
let queueDepth;

function init() {
  if (!promClient || register) return;

  register = new promClient.Registry();
  register.setDefaultLabels({ app: "locaitra" });
  promClient.collectDefaultMetrics({ register });

  httpRequests = new promClient.Counter({
    name: "locaitra_http_requests_total",
    help: "HTTP requests by method, route, status",
    labelNames: ["method", "route", "status"],
    registers: [register],
  });
  httpDuration = new promClient.Histogram({
    name: "locaitra_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status"],
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
    registers: [register],
  });
  llmDuration = new promClient.Histogram({
    name: "locaitra_llm_request_duration_seconds",
    help: "LLM API call duration in seconds",
    labelNames: ["provider", "model", "success"],
    buckets: [0.5, 1, 2, 5, 10, 20, 60, 120],
    registers: [register],
  });
  llmCalls = new promClient.Counter({
    name: "locaitra_llm_calls_total",
    help: "LLM API call outcomes",
    labelNames: ["provider", "model", "success"],
    registers: [register],
  });
  queueJobs = new promClient.Counter({
    name: "locaitra_queue_jobs_total",
    help: "Queue job outcomes",
    labelNames: ["queue", "state"],
    registers: [register],
  });
  queueDepth = new promClient.Gauge({
    name: "locaitra_queue_depth",
    help: "Pending jobs per queue (collected on scrape)",
    labelNames: ["queue", "state"],
    registers: [register],
  });
}

init();

function isEnabled() {
  return !!register;
}

// HTTP middleware — observes status + duration on `res.finish`.
function metricsMiddleware() {
  return function metricsMid(req, res, next) {
    if (!isEnabled()) return next();
    // Don't double-measure the scrape endpoint itself.
    if (req.path === "/metrics") return next();
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      const elapsed = Number(process.hrtime.bigint() - start) / 1e9;
      // Use the matched route template when available (low cardinality).
      // Falls back to baseUrl, or "unknown" for 404s.
      const route =
        (req.route && (req.baseUrl || "") + req.route.path) ||
        req.baseUrl ||
        "unknown";
      const labels = {
        method: req.method,
        route,
        status: String(res.statusCode),
      };
      httpRequests.inc(labels);
      httpDuration.observe(labels, elapsed);
    });
    next();
  };
}

function recordLLM({ provider, model, success, durationSec }) {
  if (!isEnabled()) return;
  const labels = {
    provider: provider || "unknown",
    model: model || "unknown",
    success: success ? "true" : "false",
  };
  llmCalls.inc(labels);
  if (typeof durationSec === "number" && durationSec >= 0) {
    llmDuration.observe(labels, durationSec);
  }
}

function recordQueueJob({ queue, state }) {
  if (!isEnabled()) return;
  queueJobs.inc({ queue: queue || "unknown", state: state || "unknown" });
}

// Optional dynamic queue-depth scraping. Pass an async getter that
// returns { active, waiting, delayed, failed } per queue name.
function setQueueDepthCollector(getDepth) {
  if (!isEnabled() || typeof getDepth !== "function") return;
  // Replace the gauge's collect() to fetch live counts at scrape time.
  queueDepth.collect = async () => {
    try {
      const depths = await getDepth();
      for (const [name, counts] of Object.entries(depths || {})) {
        for (const [state, n] of Object.entries(counts || {})) {
          queueDepth.set({ queue: name, state }, Number(n) || 0);
        }
      }
    } catch (err) {
      logger.debug(
        { err: err.message },
        "metrics: queue depth collector failed"
      );
    }
  };
}

function mountMetrics(app) {
  app.get("/metrics", async (req, res) => {
    if (!isEnabled()) {
      return res
        .status(501)
        .type("text/plain")
        .send("# prom-client not installed\n");
    }
    const expected = process.env.METRICS_TOKEN;
    if (expected) {
      const got = req.headers["x-metrics-token"];
      if (got !== expected) {
        return res.status(403).type("text/plain").send("forbidden\n");
      }
    }
    try {
      res.set("Content-Type", register.contentType);
      res.end(await register.metrics());
    } catch (err) {
      logger.warn({ err: err.message }, "metrics: scrape failed");
      res.status(500).type("text/plain").send("# metrics error\n");
    }
  });
}

module.exports = {
  isEnabled,
  metricsMiddleware,
  mountMetrics,
  recordLLM,
  recordQueueJob,
  setQueueDepthCollector,
};
