// Tenant API key creation, hashing, and bearer-token middleware.
//
// Plaintext format: `loca_<32 hex chars>` — looks distinct in logs/
// configs so it's identifiable. We store sha256(plain) only.
//
// Usage in a route:
//   const { authenticateApiKey } = require("../../services/api-keys");
//   router.get("/some/endpoint", authenticateApiKey({ scope: "projects:read" }), handler);
//
// On success: req.apiKey is set + req.user is shaped { _id, companyId,
// apiKey: true } so downstream tenancy code keeps working.

const crypto = require("crypto");
const ApiKey = require("../models/ApiKey");
const { logger } = require("../utils/log");
// (uses ../utils/log for the structured logger)

const PREFIX = "loca_";

function generatePlainKey() {
  const secret = crypto.randomBytes(16).toString("hex"); // 32 chars
  return `${PREFIX}${secret}`;
}

function hashKey(plain) {
  return crypto.createHash("sha256").update(plain).digest("hex");
}

async function createApiKey({ company, label, scopes = [], createdBy }) {
  const plain = generatePlainKey();
  const hash = hashKey(plain);
  const doc = await ApiKey.create({
    company,
    hash,
    label: label || null,
    scopes,
    createdBy: createdBy || null,
  });
  // Return plain ONCE — we never store it.
  return { id: doc._id, key: plain, label: doc.label, scopes: doc.scopes };
}

function extractBearer(req) {
  const h = req.headers["authorization"] || "";
  if (!h.toLowerCase().startsWith("bearer ")) return null;
  const tok = h.slice(7).trim();
  if (!tok.startsWith(PREFIX)) return null; // not an API key — could be JWT
  return tok;
}

function authenticateApiKey(opts = {}) {
  const requiredScope = opts.scope || null;
  return async function apiKeyMiddleware(req, res, next) {
    try {
      const plain = extractBearer(req);
      if (!plain) {
        return res
          .status(401)
          .json({ error: "API key required (Bearer loca_*)" });
      }
      const hash = hashKey(plain);
      const key = await ApiKey.findOne({ hash, revokedAt: null });
      if (!key) {
        return res.status(401).json({ error: "invalid or revoked API key" });
      }
      if (requiredScope && !key.scopes?.includes(requiredScope)) {
        return res.status(403).json({
          error: "API key missing scope",
          required: requiredScope,
        });
      }

      req.apiKey = key;
      // Shape req.user so existing tenancy helpers keep working —
      // companyId is what attachCompany() / keyFn read.
      req.user = {
        _id: null,
        apiKey: true,
        companyId: String(key.company),
      };

      // bump lastUsedAt fire-and-forget
      ApiKey.updateOne({ _id: key._id }, { $set: { lastUsedAt: new Date() } })
        .exec()
        .catch(() => {});

      next();
    } catch (err) {
      logger.error(
        { err: err.message },
        "apiKey: authentication middleware failed"
      );
      return res.status(500).json({ error: "auth error" });
    }
  };
}

module.exports = {
  createApiKey,
  hashKey,
  authenticateApiKey,
  PREFIX,
};
