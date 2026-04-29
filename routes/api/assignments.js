const express = require("express");
const router = express.Router();
const passport = require("passport");
const Assignment = require("../../models/Assignment");
const { getRequesterCompanyId } = require("../../utils/authz");

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const assignmentID = req.body._id;
      if (typeof assignmentID !== "string" || !assignmentID) {
        return res.status(400).json({ error: "Invalid _id" });
      }
      const existing = await Assignment.findById(assignmentID, { company: 1 });
      if (!existing) return res.status(404).json({ error: "Not found" });

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (!isMother && existing.company?.toString() !== requesterCompanyId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const allowed = ["status", "assignee", "instructions", "completed"];
      const updates = {};
      for (const k of allowed) {
        if (req.body[k] !== undefined) updates[k] = req.body[k];
      }

      const results = await Assignment.updateOne(
        { _id: assignmentID },
        updates
      );
      return res.status(200).send(results);
    } catch (error) {
      console.error("PUT /api/assignments error:", error);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.get(
  "/stats",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const baseFilter = isMother ? {} : { company: requesterCompanyId };
      const created = await Assignment.countDocuments({
        ...baseFilter,
        status: "Created",
      });
      const accepted = await Assignment.countDocuments({
        ...baseFilter,
        status: "Accepted",
      });
      const revision = await Assignment.countDocuments({
        ...baseFilter,
        status: "Revision",
      });
      const completed = await Assignment.countDocuments({
        ...baseFilter,
        status: "Completed",
      });

      return res.status(200).send({ created, accepted, revision, completed });
    } catch (err) {
      console.error("/stats error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

module.exports = router;
