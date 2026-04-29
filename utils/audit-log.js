// Append-only audit log for security-sensitive operations.
// Writes one JSON line per event to the audit_logs collection (and stdout in dev).
// Failures are swallowed — auditing must never break the request path.

const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now, index: true },
    type: { type: String, required: true, index: true },
    actor: {
      userId: String,
      profileId: String,
      companyId: String,
      email: String,
      ip: String,
    },
    target: mongoose.Schema.Types.Mixed,
    outcome: { type: String, enum: ["success", "denied", "error"], index: true },
    meta: mongoose.Schema.Types.Mixed,
  },
  { collection: "audit_logs", versionKey: false }
);

const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);

function clientIp(req) {
  return (
    (req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.ip ||
    req.connection?.remoteAddress ||
    null
  );
}

async function audit(req, type, { target, outcome = "success", meta } = {}) {
  try {
    const entry = {
      type,
      outcome,
      target,
      meta,
      actor: {
        userId: req.user?._id?.toString?.() || req.user?.id?.toString?.() || null,
        email: req.user?.email || req.body?.email || null,
        ip: clientIp(req),
      },
    };
    await AuditLog.create(entry);
    if (process.env.NODE_ENV !== "production") {
      console.log("[audit]", type, outcome, JSON.stringify(entry.actor));
    }
  } catch (err) {
    // Audit failures must never propagate
    if (process.env.NODE_ENV !== "production") {
      console.error("[audit] write failed:", err.message);
    }
  }
}

module.exports = { audit, AuditLog };
