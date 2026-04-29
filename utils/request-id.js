// Request ID middleware.
// - Reads incoming X-Request-Id and accepts it only if it's a sane,
//   length-bounded token (so a client can't poison the header).
// - Otherwise generates a UUID v4.
// - Sets req.id (for downstream use) and echoes it back as X-Request-Id.

const crypto = require("crypto");

const HEADER = "x-request-id";
const SAFE_RE = /^[A-Za-z0-9._-]+$/;
const MAX_LEN = 64;

function safeIncoming(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_LEN &&
    SAFE_RE.test(value)
  );
}

function requestId() {
  return function requestIdMiddleware(req, res, next) {
    const incoming = req.headers[HEADER];
    const id = safeIncoming(incoming) ? incoming : crypto.randomUUID();
    req.id = id;
    res.setHeader("X-Request-Id", id);
    next();
  };
}

module.exports = { requestId, HEADER };
