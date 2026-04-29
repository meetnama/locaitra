// Optional Sentry integration. Activates when SENTRY_DSN is set AND
// `@sentry/node` is installed. Otherwise every export is a no-op.
//
// init() runs once at boot; captureException() can be called from the
// global error handler / worker error handler.

const { logger } = require("./log");

let Sentry;
try {
  Sentry = require("@sentry/node");
} catch (_) {
  Sentry = null;
}

let initialized = false;

function init() {
  if (initialized) return;
  if (!Sentry) {
    logger.info("sentry: @sentry/node not installed; skipping");
    return;
  }
  if (!process.env.SENTRY_DSN) {
    logger.info("sentry: SENTRY_DSN not set; skipping");
    return;
  }
  try {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || "development",
      release: process.env.SENTRY_RELEASE || undefined,
      // Sample everything in dev / staging; tune in prod via env.
      tracesSampleRate: parseFloat(
        process.env.SENTRY_TRACES_SAMPLE_RATE || "0"
      ),
      // Don't send headers/cookies that may contain auth or PII.
      beforeSend(event) {
        if (event.request?.headers) {
          delete event.request.headers.cookie;
          delete event.request.headers.authorization;
          delete event.request.headers["x-metrics-token"];
          delete event.request.headers["x-api-key"];
        }
        if (event.request?.data && typeof event.request.data === "object") {
          for (const k of Object.keys(event.request.data)) {
            if (/password|token|secret|apiKey/i.test(k)) {
              event.request.data[k] = "[REDACTED]";
            }
          }
        }
        return event;
      },
    });
    initialized = true;
    logger.info("sentry: initialized");
  } catch (err) {
    logger.warn({ err: err.message }, "sentry: init failed");
  }
}

function isEnabled() {
  return initialized;
}

function captureException(err, context = {}) {
  if (!initialized) return;
  try {
    Sentry.captureException(err, { extra: context });
  } catch (_) {
    // never let Sentry block the request
  }
}

function captureMessage(msg, level = "info", context = {}) {
  if (!initialized) return;
  try {
    Sentry.captureMessage(msg, { level, extra: context });
  } catch (_) {}
}

// Express middleware that captures req+res context onto Sentry scope.
// Mount AFTER requestId() so reqId tags rides along.
function requestContext() {
  return function sentryReqContext(req, res, next) {
    if (!initialized) return next();
    Sentry.withScope((scope) => {
      scope.setTag("reqId", req.id);
      if (req.user?._id) scope.setUser({ id: String(req.user._id) });
      if (req.user?.companyId) scope.setTag("companyId", req.user.companyId);
      next();
    });
  };
}

module.exports = {
  init,
  isEnabled,
  captureException,
  captureMessage,
  requestContext,
};
