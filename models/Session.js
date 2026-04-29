// User session record. Each successful /login mints a JWT with a jti
// claim and writes one Session row. Logout / revocation flips
// revokedAt; the JWT strategy refuses tokens whose jti is revoked or
// missing from the table.
//
// Legacy JWTs (issued before sessions existed) have no jti and bypass
// the table — the strategy treats them as unrevocable until they expire.

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const SessionSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
      index: true,
    },
    jti: { type: String, required: true, unique: true },
    createdAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    ip: String,
    userAgent: String,
    revokedAt: Date,
    revokedReason: String, // "logout" | "user_revoke" | "admin"
  },
  { collection: "sessions", versionKey: false }
);

SessionSchema.index({ user: 1, revokedAt: 1, _id: -1 });
// TTL: documents auto-deleted ~30 days after expiry to keep the
// collection small. Adjust by re-running ensureIndexes.
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 24 * 3600 });

module.exports =
  mongoose.models.Session || mongoose.model("Session", SessionSchema);
