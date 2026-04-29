const express = require("express");
const router = express.Router();
const passport = require("passport");
const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
require("dotenv").config();
const path = require("path");
const short = require("short-uuid");
const { sendEmail } = require("../../services/email");
const jwt = require("jsonwebtoken");

const LinkToken = require("../../models/LinkToken");
const Company = require("../../models/Company");
const Permission = require("../../models/Permission");
const Profile = require("../../models/Profile");
const {
  getRequesterCompanyId,
  pickStringFields,
} = require("../../utils/authz");
const { audit } = require("../../utils/audit-log");
const User = require("../../models/User");

router.get(
  "/find/:_id",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const company = await Company.findOne({ _id: req.params._id })
        .populate("members.profileID")
        .catch((error) => console.log(error));

      return res.status(200).send(company.members);
    } catch (err) {
      return res.status(500).json({ message: err.message });
    }
  }
);

router.post(
  "/invite",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { emails, inviter, company, emailSubject } = req.body;

    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !requesterCompanyId ||
        (!isMother && requesterCompanyId !== company?._id?.toString())
      ) {
        audit(req, "member.invite", {
          outcome: "denied",
          target: { companyId: company?._id?.toString() },
          meta: { reason: "tenant_mismatch" },
        });
        return res.status(403).json({ error: "Forbidden" });
      }
      audit(req, "member.invite", {
        outcome: "success",
        target: {
          companyId: company?._id?.toString(),
          emails: emails.map((e) => e.email),
        },
      });
      await Promise.all(
        emails.map(async (email) => {
          // create permission
          let newPermission = await Permission.create({
            ...email.permission,
            company: company._id,
          });

          await Company.updateOne(
            { _id: company._id, "members.email": { $ne: email.email } },
            {
              $addToSet: {
                members: {
                  email: email.email,
                  accessLevel: "member",
                  status: "Invited",
                  joined: false,
                  permission: newPermission._id,
                  active: true,
                  role: email.role,
                },
              },
            }
          );

          let newToken = await LinkToken.create({
            token: short.generate(),
            company: company._id,
            inviteeEmail: email.email,
          });

          await sendEmail({
            emailSubject,
            email: email.email,
            template: "invite",
            name: inviter,
            data: {
              companyName: company.name,
              inviter: inviter.first + " " + inviter.last,
              url: `${process.env.WEB_URL}signup?joining=true&token=${newToken.token}`,
            },
          });
        })
      );

      res.status(200).send();
    } catch (error) {
      console.log(error);
      res.status(500).send("An error occurred while sending the invites");
    }
  }
);

router.put(
  "/remove_member",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { companyId, memberId, permissionId, email } = req.body;
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !requesterCompanyId ||
        (!isMother && requesterCompanyId !== companyId)
      ) {
        audit(req, "member.remove", {
          outcome: "denied",
          target: { companyId, memberId, email },
          meta: { reason: "tenant_mismatch" },
        });
        return res.status(403).json({ error: "Forbidden" });
      }
      audit(req, "member.remove", {
        outcome: "success",
        target: { companyId, memberId, email },
      });
      if (typeof permissionId === "string") {
        await Permission.deleteOne({ _id: permissionId, company: companyId });
      }
      const profile = await Profile.findOne({ email });
      if (profile && profile.company?.toString() === companyId) {
        await Profile.deleteOne({ _id: profile._id });
        await User.deleteOne({ _id: profile.user });
      }
      const response = await Company.updateOne(
        { _id: companyId },
        { $pull: { members: { _id: memberId } } }
      );
      return res.status(200).send(response);
    } catch (err) {
      console.log(err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.put(
  "/change_role",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { companyId, memberId, active } = req.body;

    if (!companyId || !memberId) {
      return res.status(400).send("Invalid request body");
    }

    const requesterCompanyId = await getRequesterCompanyId(req);
    const isMother =
      !!requesterCompanyId &&
      requesterCompanyId === process.env.MOTHER_COMPANY_ID;
    if (
      !requesterCompanyId ||
      (!isMother && requesterCompanyId !== companyId)
    ) {
      return res.status(403).json({ error: "Forbidden" });
    }

    Company.updateOne(
      { _id: companyId, "members._id": memberId },
      { $set: { "members.$.active": active } }
    )
      .then((response) => {
        if (response.nModified === 0) {
          return res.status(404).send("Member not found in company");
        }
        res.status(200).send(response);
      })
      .catch((err) => {
        console.log(err);
        res.status(500).send("Internal server error");
      });
  }
);

router.post(
  "/permission",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (!requesterCompanyId) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const targetCompany = req.body.company;
      if (
        targetCompany &&
        !isMother &&
        targetCompany.toString() !== requesterCompanyId
      ) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const payload = { ...req.body, company: targetCompany || requesterCompanyId };
      const newPermission = await Permission.create(payload);
      return res.status(200).send(newPermission);
    } catch (err) {
      console.error("/permission POST error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.get(
  "/permissions",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const safeQuery = pickStringFields(req.query, ["company", "_id"]);
      if (!isMother) {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        safeQuery.company = requesterCompanyId;
      }
      const roles = await Permission.find(safeQuery);
      return res.status(200).send(roles);
    } catch (err) {
      console.error("/permissions error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.delete(
  "/permission/:_id",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const filter = isMother
        ? { _id: req.params._id }
        : { _id: req.params._id, company: requesterCompanyId };
      const result = await Permission.deleteOne(filter);
      if (result.deletedCount === 0) {
        return res.status(403).json({ error: "Forbidden" });
      }
      res.status(200).json({ message: "Role deleted" });
    } catch (error) {
      console.log(error);

      res.status(500).json({ error: "Server error, unable to delete rate." });
    }
  }
);

router.put(
  "/permission",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const permissions = { ...req.body };
      const permissionsID = permissions._id;
      delete permissions._id;
      delete permissions.company;
      if (typeof permissionsID !== "string") {
        return res.status(400).json({ error: "Invalid _id" });
      }
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const filter = isMother
        ? { _id: permissionsID }
        : { _id: permissionsID, company: requesterCompanyId };
      const response = await Permission.updateOne(filter, permissions);
      if (response.matchedCount === 0) {
        return res.status(403).json({ error: "Forbidden" });
      }
      return res.status(200).send();
    } catch (err) {
      console.error("PUT /permission error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.get(
  "/member",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let { profileID, companyId } = req.query;

    Company.findOne({ _id: companyId, "members.profileID": profileID })
      .populate("members.permission")
      .then((company) => {
        if (!company) {
          // Handle case where company not found
          res.status(200).send();
        } else {
          const member = company.members.find(
            (m) => m?.profileID?.toString() === profileID
          );
          if (!member) {
            // Handle case where member not found in company
          } else {
            // Handle case where member found
            res.status(200).send(member);
          }
        }
      })
      .catch((err) => {
        // Handle error
        console.log(err);
      });
  }
);

router.post("/find_token", async (req, res) => {
  let tokenData = await LinkToken.findOne({ token: req.body.token })
    .populate("company")
    .catch((error) => console.error(error));

  return res.status(200).send(tokenData);
});

module.exports = router;
