const express = require("express");
const router = express.Router();
const passport = require("passport");
const axios = require("axios");
const Notification = require("../../models/Notification");
const Profile = require("../../models/Profile");
const {
  getRequesterCompanyId,
  pickStringFields,
} = require("../../utils/authz");

router.get(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const profile = await Profile.findOne(
        { user: req.user._id },
        { _id: 1, company: 1 }
      );
      if (!profile) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const safeQuery = pickStringFields(req.query, ["company", "to", "_id"]);
      safeQuery.to = profile._id.toString();
      safeQuery.company = profile.company.toString();
      const results = await Notification.find(safeQuery)
        .populate("project", "name")
        .sort({ _id: -1 })
        .limit(10);
      return res.status(200).send(results);
    } catch (err) {
      console.error("/api/notifications error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.post(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const profile = await Profile.findOne(
        { user: req.user._id },
        { _id: 1, company: 1 }
      );
      if (!profile) return res.status(403).json({ error: "Forbidden" });
      const allowed = [
        "from",
        "to",
        "type",
        "subject",
        "body",
        "project",
        "task",
      ];
      const payload = {};
      for (const k of allowed) {
        if (req.body[k] !== undefined) payload[k] = req.body[k];
      }
      payload.company = profile.company;
      const results = await Notification.create(payload);
      return res.status(200).send(results);
    } catch (err) {
      console.error("POST /api/notifications error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { _id: notificationID, ...notification } = req.body;
      if (typeof notificationID !== "string") {
        return res.status(400).json({ error: "Invalid _id" });
      }
      const profile = await Profile.findOne(
        { user: req.user._id },
        { _id: 1 }
      );
      if (!profile) return res.status(403).json({ error: "Forbidden" });
      const allowed = ["seen", "read"];
      const updates = {};
      for (const k of allowed) {
        if (notification[k] !== undefined) updates[k] = notification[k];
      }
      const results = await Notification.updateOne(
        { _id: notificationID, to: profile._id },
        { $set: updates }
      );
      if (results.matchedCount === 0) {
        return res.status(403).json({ error: "Forbidden" });
      }
      return res.status(200).send(results);
    } catch (err) {
      console.error("PUT /api/notifications error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

module.exports = router;
