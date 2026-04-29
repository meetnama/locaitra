const express = require("express");
const router = express.Router();
const passport = require("passport");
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
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;

      const safeQuery = pickStringFields(req.query, [
        "user",
        "_id",
        "email",
        "company",
      ]);

      if (isMother) {
        const hasIdentityFilter =
          safeQuery.user || safeQuery._id || safeQuery.email;
        if (!hasIdentityFilter && !safeQuery.company) {
          safeQuery.company = { $ne: process.env.MOTHER_COMPANY_ID };
        }
      } else {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        safeQuery.company = requesterCompanyId;
      }

      const profiles = await Profile.find(safeQuery)
        .populate("user")
        .populate("company");
      return res.status(200).json(profiles);
    } catch (error) {
      console.error("/api/profiles error:", error);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

async function canEditProfile(req, profileId) {
  const requesterCompanyId = await getRequesterCompanyId(req);
  if (!requesterCompanyId) return false;
  const isMother = requesterCompanyId === process.env.MOTHER_COMPANY_ID;
  if (isMother) return true;
  const target = await Profile.findOne({ _id: profileId }, { company: 1, user: 1 });
  if (!target) return false;
  if (target.user?.toString() === req.user._id.toString()) return true;
  return target.company?.toString() === requesterCompanyId;
}

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const profileID = req.body._id;
      if (typeof profileID !== "string" || !profileID) {
        return res.status(400).json({ error: "Invalid _id" });
      }
      if (!(await canEditProfile(req, profileID))) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const allowed = ["name", "email", "phone", "bio", "photo", "permission"];
      const updates = {};
      for (const k of allowed) {
        if (req.body[k] !== undefined) updates[k] = req.body[k];
      }
      const results = await Profile.updateOne({ _id: profileID }, updates);
      return res.status(200).send(results);
    } catch (error) {
      console.error("PUT /api/profiles error:", error);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.post(
  "/photo",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const profileId = req.body.profileId;
      if (typeof profileId !== "string" || !profileId) {
        return res.status(400).json({ error: "Invalid profileId" });
      }
      if (!(await canEditProfile(req, profileId))) {
        return res.status(403).json({ error: "Forbidden" });
      }
      await Profile.updateOne(
        { _id: profileId },
        { $set: { photo: req.body.photo } }
      );
      return res.status(200).send();
    } catch (error) {
      console.error("POST /api/profiles/photo error:", error);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

module.exports = router;
