const express = require("express");
const router = express.Router();
const passport = require("passport");
const path = require("path");
const multer = require("multer");
require("dotenv").config();

const Invoice = require("../../models/Invoice");
const Company = require("../../models/Company");
const {
  getRequesterCompanyId,
  pickStringFields,
} = require("../../utils/authz");

const { sendEmail } = require("../../services/email");

async function ensureInvoiceOwnership(req, invoiceId) {
  const requesterCompanyId = await getRequesterCompanyId(req);
  if (!requesterCompanyId) return null;
  if (requesterCompanyId === process.env.MOTHER_COMPANY_ID) return "mother";
  const inv = await Invoice.findOne(
    { _id: invoiceId },
    { company: 1, resource: 1 }
  );
  if (!inv) return null;
  if (
    inv.company?.toString() === requesterCompanyId ||
    inv.resource?.toString() === requesterCompanyId
  ) {
    return "owner";
  }
  return null;
}

router.get(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const safeQuery = pickStringFields(req.query, [
        "_id",
        "company",
        "resource",
        "project",
        "status",
      ]);
      if (!isMother) {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        if (
          safeQuery.company &&
          safeQuery.company !== requesterCompanyId &&
          safeQuery.resource !== requesterCompanyId
        ) {
          safeQuery.company = requesterCompanyId;
        } else if (!safeQuery.company && !safeQuery.resource) {
          safeQuery.company = requesterCompanyId;
        }
      }
      if (!safeQuery.status) {
        safeQuery.status = { $ne: null };
      }
      const limit = parseInt(req.query.limit, 10);
      const invoices = await Invoice.find(safeQuery)
        .limit(Number.isFinite(limit) ? limit : 0)
        .populate("company")
        .populate("project")
        .sort([["_id", -1]]);
      return res.status(200).send(invoices);
    } catch (err) {
      console.log(err.message);
      res.status(500).json({ message: err.message });
    }
  }
);

router.delete(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const invoiceId = req.body.invoiceId;
      if (typeof invoiceId !== "string" || !invoiceId) {
        return res.status(400).json({ error: "Invalid invoiceId" });
      }
      const ownership = await ensureInvoiceOwnership(req, invoiceId);
      if (!ownership) return res.status(403).json({ error: "Forbidden" });
      await Invoice.deleteOne({ _id: invoiceId });
      return res.status(200).send();
    } catch (error) {
      console.log(error);
      return res.status(500).send();
    }
  }
);

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { _id: invoiceId, ...updatedInvoice } = req.body;
      if (typeof invoiceId !== "string" || !invoiceId) {
        return res.status(400).json({ error: "Invalid _id" });
      }
      const ownership = await ensureInvoiceOwnership(req, invoiceId);
      if (!ownership) return res.status(403).json({ error: "Forbidden" });
      const allowed = [
        "status",
        "amount",
        "dueDate",
        "items",
        "notes",
        "paid",
        "paidAt",
      ];
      const updates = {};
      for (const k of allowed) {
        if (updatedInvoice[k] !== undefined) updates[k] = updatedInvoice[k];
      }
      await Invoice.updateOne({ _id: invoiceId }, { $set: updates });
      return res.status(200).send();
    } catch (error) {
      console.error("PUT /api/invoices error:", error);
      return res.status(500).send();
    }
  }
);

const { uploadsDir } = require("../../utils/paths");

// multer config
var multerStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir("processing"));
  },
  filename: function (req, file, cb) {
    cb(null, req.cookies.token.slice(6, 15) + ".pdf");
  },
});

var upload = multer({ storage: multerStorage });

router.post(
  "/send_invoice",
  upload.single("pdf"),
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    let invoice = JSON.parse(req.body.invoice);

    const inputPath = path.join(
      uploadsDir("processing"),
      req.cookies.token.slice(6, 15) + ".pdf"
    );

    sendEmail({
      emailSubject: `${invoice.company.name} - Invoice for ${invoice.project.name}`,
      name: invoice.client.name,
      email: invoice.client.invoicingEmail,
      template: "invoice",
      data: {
        invoice,
        websiteURL: process.env.WEB_URL,
      },
      attachments: [
        {
          filename: req.body.pdfName,
          path: inputPath,
        },
      ],
    })
      .then(async (response) => {
        console.log(response.message); // "Email sent successfully"
        await Invoice.updateOne(
          { _id: invoice._id },
          { $set: { status: "Unpaid" } }
        ).catch((error) => console.log(error));

        let updatedInvoice = await Invoice.findOne({ _id: invoice._id })
          .populate("resource")
          .populate("company")
          .populate("project")
          .catch((error) => console.log(error));
        return res.status(response.status).send(updatedInvoice); // Sends a 200 status response
      })
      .catch((error) => {
        console.log(error);
        return res
          .status(500)
          .send("An error occurred while sending the email");
      });
  }
);

module.exports = router;
