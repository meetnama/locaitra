// Session lifecycle helpers.
//
// recordLogin(req, user, jti)  — one row per successful login.
// listSessions(userId)         — for the "where am I logged in" UI.
// revokeSession(userId, id)    — user-initiated revoke from that UI.
// revokeJti(jti, reason)       — used by /logout.
// isJtiRevoked(jti)            — used by the JWT strategy.

const Session = require("../models/Session");
const { logger } = require("./log");

function clientIp(req) {
  return (
    (req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.ip ||
    req.connection?.remoteAddress ||
    null
  );
}

async function recordLogin(req, user, jti, expiresAt) {
  try {
    await Session.create({
      user: user._id || user.id,
      jti,
      createdAt: new Date(),
      lastSeenAt: new Date(),
      expiresAt,
      ip: clientIp(req),
      userAgent: req.headers?.["user-agent"]?.slice(0, 256) || null,
    });
  } catch (err) {
    // Don't block login on session-recording failure.
    logger.warn({ err: err.message }, "sessions: recordLogin failed");
  }
}

async function listSessions(userId) {
  return Session.find(
    { user: userId },
    {
      jti: 0, // never expose the raw token id
    }
  )
    .sort({ _id: -1 })
    .lean();
}

async function revokeSession(userId, sessionId) {
  const res = await Session.updateOne(
    { _id: sessionId, user: userId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: "user_revoke" } }
  );
  return res.modifiedCount > 0;
}

async function revokeJti(jti, reason = "logout") {
  if (!jti) return false;
  const res = await Session.updateOne(
    { jti, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  return res.modifiedCount > 0;
}

async function isJtiRevoked(jti) {
  if (!jti) return false; // legacy tokens have no jti — treat as alive
  const s = await Session.findOne({ jti }, { revokedAt: 1 }).lean();
  if (!s) return true; // jti claim that doesn't exist in our table = revoked
  return !!s.revokedAt;
}

async function touchJti(jti) {
  if (!jti) return;
  Session.updateOne({ jti }, { $set: { lastSeenAt: new Date() } })
    .exec()
    .catch(() => {});
}

module.exports = {
  recordLogin,
  listSessions,
  revokeSession,
  revokeJti,
  isJtiRevoked,
  touchJti,
};
