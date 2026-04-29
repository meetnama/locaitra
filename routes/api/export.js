// GDPR-friendly data export.
//
// POST /api/export/company   — streams a .zip with one NDJSON file per
//   collection, scoped to the requester's company. Mother Company can
//   pass ?companyId=... to export any tenant.
//
// Implementation streams to the response with `archiver` + cursor()
// reads — never holds the full payload in memory.

const express = require("express");
const router = express.Router();
const passport = require("passport");
const archiver = require("archiver");

const Company = require("../../models/Company");
const Profile = require("../../models/Profile");
const Project = require("../../models/Project");
const Task = require("../../models/Task");
const Assignment = require("../../models/Assignment");
const Invoice = require("../../models/Invoice");
const Notification = require("../../models/Notification");
const TranslationUnit = require("../../models/TranslationUnit");
const { AuditLog } = require("../../utils/audit-log");
const { audit } = require("../../utils/audit-log");
const {
  getRequesterCompanyId,
  isMotherCompany,
} = require("../../utils/authz");
const { logger } = require("../../utils/log");

// Stream a Mongoose query as NDJSON (one JSON doc per line) into the archive.
async function appendNdjson(archive, fileName, query) {
  const cursor = query.cursor();
  // Build a Readable stream of NDJSON lines.
  const { Readable } = require("stream");
  const stream = new Readable({
    read() {},
  });
  archive.append(stream, { name: fileName });
  for await (const doc of cursor) {
    stream.push(JSON.stringify(doc) + "\n");
  }
  stream.push(null);
}

router.post(
  "/company",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      if (!requesterCompanyId) {
        return res.status(401).json({ error: "no company on requester" });
      }
      const isMother = await isMotherCompany(req);

      // Mother can export any tenant; everyone else only their own.
      const targetCompanyId =
        isMother && req.body?.companyId
          ? String(req.body.companyId)
          : String(requesterCompanyId);

      if (!isMother && targetCompanyId !== String(requesterCompanyId)) {
        return res
          .status(403)
          .json({ error: "Cannot export another tenant" });
      }

      const company = await Company.findById(targetCompanyId).lean();
      if (!company) {
        return res.status(404).json({ error: "company not found" });
      }

      await audit(req, "export.company", {
        target: { companyId: targetCompanyId },
        outcome: "success",
      });

      const filename = `locaitra-export-${targetCompanyId}-${Date.now()}.zip`;
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );

      const archive = archiver("zip", { zlib: { level: 6 } });
      archive.on("warning", (err) =>
        logger.warn({ err: err.message }, "export: archiver warning")
      );
      archive.on("error", (err) => {
        logger.error({ err: err.message }, "export: archiver error");
        // we may have already started streaming — best we can do is end
        try {
          res.end();
        } catch (_) {}
      });
      archive.pipe(res);

      // Header / readme.
      archive.append(
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            companyId: targetCompanyId,
            companyName: company.name || null,
            note: "One NDJSON file per collection. Each line is a JSON document.",
          },
          null,
          2
        ),
        { name: "manifest.json" }
      );

      archive.append(JSON.stringify(company, null, 2), {
        name: "company.json",
      });

      // Stream collections.
      await appendNdjson(
        archive,
        "profiles.ndjson",
        Profile.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "projects.ndjson",
        Project.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "tasks.ndjson",
        Task.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "assignments.ndjson",
        Assignment.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "invoices.ndjson",
        Invoice.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "notifications.ndjson",
        Notification.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "translation_units.ndjson",
        TranslationUnit.find({ company: targetCompanyId }).lean()
      );
      await appendNdjson(
        archive,
        "audit_logs.ndjson",
        AuditLog.find({ "actor.companyId": targetCompanyId }).lean()
      );

      await archive.finalize();
    } catch (err) {
      logger.error(
        { err: err.stack || err.message },
        "export: handler failed"
      );
      // If headers were sent we've already started streaming; res.end is
      // the only sane response.
      if (!res.headersSent) {
        return res.status(500).json({ error: err.message });
      }
      try {
        res.end();
      } catch (_) {}
    }
  }
);

module.exports = router;
