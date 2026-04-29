// Tenant-scoped API key management.
//
// All endpoints require JWT auth + a real Locaitra account. The
// authenticateApiKey() middleware in services/api-keys is the *consumer*
// side — used to authenticate API-key-bearing requests on other routes.
// (No existing routes consume API keys yet; the surface is in place
// for a future v1 API.)

const express = require("express");
const router = express.Router();
const passport = require("passport");

const ApiKey = require("../../models/ApiKey");
const { createApiKey } = require("../../services/api-keys");
const { getRequesterCompanyId, isMotherCompany } = require("../../utils/authz");
const { audit } = require("../../utils/audit-log");
const { logger } = require("../../utils/log");

// Helper: only owners (or Mother) should manage keys. Without a
// per-company "owner" check we use Mother + same-company as the gate.
async function requireSameCompany(req, res, next) {
  const requesterCompanyId = await getRequesterCompanyId(req);
  if (!requesterCompanyId) {
    return res.status(401).json({ error: "no company on requester" });
  }
  req.user.companyId = requesterCompanyId;
  req.isMotherCompany = await isMotherCompany(req);
  next();
}

/**
 * @openapi
 * /api/apikeys:
 *   get:
 *     tags: [ApiKeys]
 *     summary: List tenant API keys
 *     security: [ { sessionCookie: [] } ]
 *     responses:
 *       200:
 *         description: Array of key metadata (no plaintext, no hash).
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/ApiKey' }
 *   post:
 *     tags: [ApiKeys]
 *     summary: Create a tenant API key
 *     description: Returns the plaintext `key` field ONCE. Save it — the server only stores the hash.
 *     security: [ { sessionCookie: [] } ]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               label:  { type: string, nullable: true }
 *               scopes: { type: array, items: { type: string } }
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:     { type: string }
 *                 key:    { type: string, description: "Plaintext key, shown once. Format: loca_<32hex>" }
 *                 label:  { type: string, nullable: true }
 *                 scopes: { type: array, items: { type: string } }
 */
// GET /api/apikeys — list keys for the requester's company.
router.get(
  "/",
  passport.authenticate("jwt", { session: false }),
  requireSameCompany,
  async (req, res) => {
    try {
      const keys = await ApiKey.find(
        { company: req.user.companyId },
        // never return the hash — clients should treat it as opaque storage.
        { hash: 0 }
      )
        .sort({ _id: -1 })
        .lean();
      res.status(200).json(keys);
    } catch (err) {
      logger.error({ err: err.message }, "apikeys list failed");
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/apikeys   body: { label, scopes }
// Returns the plaintext key ONCE. Save it on the client; we don't.
router.post(
  "/",
  passport.authenticate("jwt", { session: false }),
  requireSameCompany,
  async (req, res) => {
    try {
      const { label, scopes } = req.body || {};
      if (Array.isArray(scopes) === false && scopes !== undefined) {
        return res.status(400).json({ error: "scopes must be an array" });
      }
      const result = await createApiKey({
        company: req.user.companyId,
        label,
        scopes: Array.isArray(scopes) ? scopes : [],
        createdBy: req.user.id || req.user._id,
      });
      await audit(req, "apikey.create", {
        target: { id: String(result.id), label: label || null },
      });
      res.status(201).json(result);
    } catch (err) {
      logger.error({ err: err.message }, "apikeys create failed");
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /api/apikeys/:id — revoke (soft delete; sets revokedAt).
router.delete(
  "/:id",
  passport.authenticate("jwt", { session: false }),
  requireSameCompany,
  async (req, res) => {
    try {
      const filter = { _id: req.params.id, revokedAt: null };
      // Tenancy: regular users can only revoke keys in their own company.
      if (!req.isMotherCompany) {
        filter.company = req.user.companyId;
      }
      const result = await ApiKey.updateOne(filter, {
        $set: { revokedAt: new Date() },
      });
      if (result.modifiedCount === 0) {
        return res
          .status(404)
          .json({ error: "key not found or already revoked" });
      }
      await audit(req, "apikey.revoke", {
        target: { id: req.params.id },
      });
      res.status(200).json({ revoked: true });
    } catch (err) {
      logger.error({ err: err.message }, "apikeys revoke failed");
      res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
