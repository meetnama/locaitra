require("dotenv").config();

const { logger, httpLogger } = require("./utils/log");

process.on("uncaughtException", (err) => {
  logger.error(
    { err: err.stack || err.message || String(err) },
    "uncaughtException"
  );
});
process.on("unhandledRejection", (reason) => {
  logger.error(
    { reason: reason?.stack || reason?.message || String(reason) },
    "unhandledRejection"
  );
});

const createError = require("http-errors");
const express = require("express");
const app = express();
const http = require("http").createServer(app);
const path = require("path");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const passport = require("passport");
const bodyParser = require("body-parser");
const cors = require("cors");
const cookieSession = require("cookie-session");

const db = require("./config/keys").mongoURI;
const socket = require("./socket");
const { securityHeaders } = require("./utils/security-headers");
const { requestId } = require("./utils/request-id");
const { mountHealth } = require("./utils/health");
const {
  metricsMiddleware,
  mountMetrics,
  setQueueDepthCollector,
} = require("./utils/metrics");
const sentry = require("./utils/sentry");
sentry.init();
const { mountOpenAPI } = require("./utils/openapi");

// Optional Redis client. Lazy + non-blocking: if REDIS_URL isn't set or
// `ioredis` isn't installed, getRedis() returns null and the app keeps
// using its in-memory rate-limit store.
let getRedis;
try {
  ({ getRedis } = require("./utils/redis-client"));
  // Kick off the (async) connection now so the Redis-backed rate-limit
  // store is installed before login traffic arrives.
  getRedis && getRedis();
} catch (_) {
  getRedis = undefined;
}

// Register background workers (email, etc.). Inline in dev (no Redis),
// real BullMQ workers when Redis + bullmq are available. Side-effect import.
require("./utils/workers");

socket.init(http);

// --- Middleware order ----------------------------------------------------

// 1) Request ID first — every other middleware can reference req.id.
app.use(requestId());

// 1b) Sentry request context (tags reqId / userId / companyId on the scope).
app.use(sentry.requestContext());

// 2) Security headers (apply to every response, including error pages).
app.use(securityHeaders());

// 3) Structured HTTP request log. Skips /healthz and /readyz internally.
app.use(httpLogger());

// 4) Prometheus metrics middleware (no-op if prom-client not installed).
app.use(metricsMiddleware());

// 5) Probe + metrics endpoints — BEFORE auth/session/cors so they're cheap.
mountHealth(app, { getRedis });
mountMetrics(app);

// Wire BullMQ queue depth into the Prometheus gauge.
const { getQueueDepths } = require("./utils/queue");
setQueueDepthCollector(getQueueDepths);

// OpenAPI / Swagger UI at /api/docs (no-op if not installed).
mountOpenAPI(app);

// 5) Session storage. Refuse to boot in production without an explicit secret.
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret && process.env.NODE_ENV === "production") {
  logger.error(
    "FATAL: SESSION_SECRET must be set in production. Refusing to start."
  );
  process.exit(1);
}
app.use(
  cookieSession({
    name: "session-name",
    keys: [sessionSecret || "dev-only-session-secret-change-me"],
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  })
);

// 6) Body size limits (multer routes have their own limits separately).
app.use(bodyParser.urlencoded({ extended: false, limit: "1mb" }));
app.use(bodyParser.json({ limit: "1mb" }));

// 7) CORS for the Vite dev origin.
const corsOptions = {
  origin: "http://localhost:5173",
  methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
  credentials: true,
};
app.use(cors(corsOptions));

// 8) Cookies + static.
app.use(cookieParser());
app.use(express.static("public"));

// 9) Passport.
app.use(passport.initialize());
app.use(passport.session());
require("./config/passport")(passport);

// 10) API routers.
const usersRouter = require("./routes/api/users");
const profileRouter = require("./routes/api/profiles");
const companyRouter = require("./routes/api/companies");
const globalValueRouter = require("./routes/api/global-values");
const projectRouter = require("./routes/api/projects");
const taskRouter = require("./routes/api/tasks");
const storageRouter = require("./routes/api/storage");
const invoicesRouter = require("./routes/api/invoices");
const membersRouter = require("./routes/api/members");
const authRoutes = require("./routes/auth");
const externalRoutes = require("./routes/api/external");
const assignmentsRouter = require("./routes/api/assignments");
const notificationsRouter = require("./routes/api/notifications");
const smartcatRouter = require("./routes/api/smartcat");
const apiKeysRouter = require("./routes/api/api-keys");
const exportRouter = require("./routes/api/export");

app.use("/api/users", usersRouter);
app.use("/api/profiles", profileRouter);
app.use("/api/companies", companyRouter);
app.use("/api/globalvalues", globalValueRouter);
app.use("/api/projects", projectRouter);
app.use("/api/tasks", taskRouter);
app.use("/api/storage", storageRouter);
app.use("/api/invoices", invoicesRouter);
app.use("/api/members", membersRouter);
app.use("/api/assignments", assignmentsRouter);
app.use("/auth", authRoutes);
app.use("/api/external", externalRoutes);
app.use("/api/notifications", notificationsRouter);
app.use("/api/smartcat", smartcatRouter);
app.use("/api/apikeys", apiKeysRouter);
app.use("/api/export", exportRouter);

// 11) SPA fallback in production.
if (process.env.NODE_ENV === "production") {
  app.use(express.static("./client/build"));
  app.get("*", (req, res) => {
    res.sendFile(path.resolve(__dirname, "client", "build", "index.html"));
  });
}

// 12) 404 + error handlers (must be last).
app.use(function (req, res, next) {
  next(createError(404));
});

app.use(function (err, req, res, next) {
  const status = err.status || 500;
  const fields = {
    reqId: req.id,
    method: req.method,
    path: req.path,
    status,
  };

  if (status >= 500) {
    logger.error(
      { ...fields, err: err.stack || err.message || String(err) },
      "request error"
    );
    sentry.captureException(err, fields);
  } else {
    logger.warn({ ...fields, message: err.message }, "request error");
  }

  // Hide internal details on 500s in production.
  const message =
    process.env.NODE_ENV === "production" && status >= 500
      ? "Internal server error"
      : err.message || "error";

  res.status(status).json({ error: message, requestId: req.id });
});

// --- Boot: connect Mongo, then listen -----------------------------------
mongoose.set("strictQuery", false);

const port = process.env.PORT || 5005;

mongoose
  .connect(db, { useUnifiedTopology: true, useNewUrlParser: true })
  .then(() => {
    logger.info("MongoDB connected");
    http.listen(port, () => {
      logger.info({ port }, "express server listening");
    });
  })
  .catch((err) => {
    logger.error(
      { err: err.message },
      "MongoDB connection failed; refusing to start"
    );
    process.exit(1);
  });

module.exports = http;
