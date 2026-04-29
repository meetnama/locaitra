// Centralized logger. Uses pino when installed; falls back to a console-shaped
// adapter otherwise so the app keeps booting until `npm install pino` runs.
//
// Why centralize: lets us swap in Sentry / OpenTelemetry / pino-pretty later
// without editing every call site.

let pino;
try {
  pino = require("pino");
} catch (_) {
  pino = null;
}

function makeFallbackLogger(bindings = {}) {
  function emit(level, ...args) {
    const t = new Date().toISOString();
    const out =
      level === "error"
        ? console.error
        : level === "warn"
        ? console.warn
        : console.log;

    let payload;
    let msg = "";
    if (args.length === 1) {
      payload = args[0];
    } else if (args.length >= 2) {
      payload = args[0];
      msg = args[1];
    }

    if (payload && typeof payload === "object") {
      out(`${t} ${level.toUpperCase()} ${msg}`, JSON.stringify({ ...bindings, ...payload }));
    } else {
      out(`${t} ${level.toUpperCase()}`, payload ?? "");
    }
  }
  return {
    info: (...a) => emit("info", ...a),
    warn: (...a) => emit("warn", ...a),
    error: (...a) => emit("error", ...a),
    debug: (...a) =>
      (process.env.LOG_LEVEL === "debug" || process.env.LOG_LEVEL === "trace") &&
      emit("debug", ...a),
    child: (extra) => makeFallbackLogger({ ...bindings, ...extra }),
  };
}

const logger = pino
  ? pino({
      level: process.env.LOG_LEVEL || "info",
      base: {
        service: "locaitra",
        env: process.env.NODE_ENV || "development",
      },
      // never log secrets even if they sneak into a log object
      redact: {
        paths: [
          "req.headers.cookie",
          "req.headers.authorization",
          "req.body.password",
          "req.body.newPassword",
          "req.body.oldPassword",
          "*.password",
          "*.token",
          "*.apiKey",
          "*.api_key",
        ],
        censor: "[REDACTED]",
      },
    })
  : makeFallbackLogger();

// HTTP middleware — one structured line per request on `finish`.
// Skips /healthz and /readyz to keep probe noise out of the log.
function httpLogger() {
  return function httpLoggerMiddleware(req, res, next) {
    if (req.url === "/healthz" || req.url === "/readyz") return next();
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      const durationMs = Math.round(
        Number(process.hrtime.bigint() - start) / 1e6
      );
      const fields = {
        reqId: req.id,
        method: req.method,
        url: req.originalUrl || req.url,
        status: res.statusCode,
        durationMs,
      };
      if (res.statusCode >= 500) logger.error(fields, "request");
      else if (res.statusCode >= 400) logger.warn(fields, "request");
      else logger.info(fields, "request");
    });
    next();
  };
}

module.exports = { logger, httpLogger };
