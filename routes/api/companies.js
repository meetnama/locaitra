const express = require("express");
const router = express.Router();
const passport = require("passport");
const axios = require("axios");

const Company = require("../../models/Company");
const GlobalValue = require("../../models/GlobalValue");
const Project = require("../../models/Project");
const Profile = require("../../models/Profile");
const Invoice = require("../../models/Invoice");
const File = require("../../models/File");

const { sendEmail } = require("../../services/email");
const { isMotherCompany } = require("../../utils/authz");

router.get(
  "/find",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const profile = await Profile.findOne({ user: req.user._id });
    const company = await Company.findOne({ _id: profile.company })
      .populate({
        path: "translationMemories",
        populate: [{ path: "file" }],
      })
      .populate({
        path: "glossaries",
        populate: [{ path: "file" }],
      });

    return res.status(200).send(company);
  }
);

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let { _id: companyId, ...updatedCompany } = req.body;

    try {
      const profile = await Profile.findOne({ user: req.user._id });
      const isMother =
        profile?.company?.toString() === process.env.MOTHER_COMPANY_ID;
      if (
        !profile ||
        (!isMother && profile.company.toString() !== companyId)
      ) {
        return res.status(403).json({ error: "Forbidden" });
      }
      delete updatedCompany.owner;
      delete updatedCompany.members;
      delete updatedCompany.shortID;
      await Company.updateOne({ _id: companyId }, { $set: updatedCompany });

      return res.status(200).send();
    } catch (error) {
      console.error(error);
      return res.status(500).send();
    }
  }
);

router.get(
  "/members",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const profile = await Profile.findOne({ user: req.user._id });
    const company = await Company.findOne({ _id: profile.company })
      .populate("members.profileID")
      .populate("members.permission")
      .populate("members.role");

    const membersList = company?.members.map((member) => ({
      ...member._doc?.profileID?._doc,
      ...member._doc,
      permission: member._doc?.permission?._doc,
    }));

    return res.status(200).send(membersList);
  }
);

router.get(
  "/members_list",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const profile = await Profile.findOne({ user: req.user._id });
    const company = await Company.findOne({ _id: profile.company }).populate(
      "members.profileID"
    );

    const membersList = company?.members.map((member) => ({
      _id: member._doc?.profileID?._doc._id,
      name: member._doc?.profileID?._doc.name,
    }));

    return res.status(200).send(membersList);
  }
);

router.post(
  "/update",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const profile = await Profile.findOne({ user: req.user._id });
      const companyId = req.body.companyID;
      const isMother =
        profile?.company?.toString() === process.env.MOTHER_COMPANY_ID;
      if (
        !profile ||
        (!isMother && profile.company.toString() !== companyId)
      ) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const safeUpdate = { ...(req.body.company || {}) };
      delete safeUpdate.owner;
      delete safeUpdate.members;
      delete safeUpdate.shortID;
      const updatedCompany = await Company.findByIdAndUpdate(
        companyId,
        safeUpdate,
        { new: true }
      );
      res.status(200).send(updatedCompany);
    } catch (error) {
      console.error(error);
      res.status(500).send({ message: "Internal server error" });
    }
  }
);

router.post(
  "/data",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const getTimezoneInfo = async () => {
      try {
        const response = await axios.get("http://worldtimeapi.org/api/ip");
        const { abbreviation, dst, utc_offset, datetime } = response.data;
        const city = response.data.timezone.split("/").pop().replace(/_/g, " ");
        const currentTime = new Date(datetime).toLocaleString("en-US", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: abbreviation,
        });
        return { abbreviation, dst, utc_offset, city, currentTime };
      } catch (error) {
        console.error(error);
      }
    };

    async function getAllCities() {
      const response = await axios.get("https://api.teleport.org/api/cities/");
      const cities = response.data._embedded["city:search-results"].map(
        (result) => ({
          name: result.matching_full_name,
          href: result._links["city:item"].href,
        })
      );

      return cities;
    }

    const cityList = await getTimezoneInfo();

    const companyID = req.body._id;

    const globalValues = await GlobalValue.find({
      company: companyID,
    }).catch((error) => console.error(error));

    const company = await Company.findOne({
      _id: companyID,
    })
      .populate("members.profileID")
      .catch((error) => console.error(error));

    const formattedMembers = company.members.map((member) => {
      if (member.status !== "Invited") {
        const { first, last } = member.profileID.name;
        let fullName = `${first} ${last}`;

        return {
          ...member.toObject(),
          profileID: {
            ...member.profileID.toObject(),
            name: fullName,
          },
        };
      } else {
        return {
          ...member.toObject(),
          profileID: {
            email: member.email,
            name: "",
          },
        };
      }
    });

    const projects = await Project.find({
      company: companyID,
      archived: { $ne: true },
      "status.name": { $ne: "Completed" },
    })
      .populate("tools", "_id name")
      .populate("subject", "_id name")
      .populate("owner", "_id name")
      .catch((error) => console.error(error));

    return res.status(200).send({
      globalValues,
      members: formattedMembers,
      projects,
      cityList,
      company,
    });
  }
);

router.put(
  "/stepper_completed",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      await Company.updateOne(
        { _id: req.body.companyId },
        { $set: { stepperCompleted: true } }
      );

      return res.status(200).send();
    } catch (error) {
      console.error(error);
    }
  }
);

router.put(
  "/role",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    await Company.updateOne(
      { _id: req.body.companyId, "members.email": req.body.email },
      {
        $set: {
          "members.$[member].role": req.body.permissionId,
        },
      },
      {
        arrayFilters: [{ "member.email": req.body.email }],
      }
    ).catch((error) => console.error(error));

    return res.status(200).send();
  }
);

router.get(
  "/finance-stats",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let invoices = await Invoice.find({
      company: req.query.companyId,
      invoiceType: "Invoice",
      amount: { $exists: true },
    });
    let purchaseOrders = await Invoice.find({
      company: req.query.companyId,
      invoiceType: "Purchase Order",
      amount: { $exists: true },
    });

    let revenue = 0;
    let cost = 0;

    if (invoices.length > 0) {
      invoices.map(async (invoice) => {
        revenue += invoice.amount * invoice.exchangeRateToUSD;
      });
    }
    if (purchaseOrders.length > 0) {
      purchaseOrders.map((purchaseOrder) => {
        cost += purchaseOrder.amount * purchaseOrder.exchangeRateToUSD;
      });
    }

    let profit = revenue - cost;

    return res.status(200).send({
      revenue,
      profit,
    });
  }
);

router.get(
  "/clients",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      if (!(await isMotherCompany(req))) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const companies = await Company.find({
        _id: { $ne: process.env.MOTHER_COMPANY_ID },
      }).populate({
        path: "members.profileID",
        populate: [
          { path: "name" },
          { path: "email" },
          { path: "user", select: "joinDate" },
        ],
      });
      return res.status(200).send(companies);
    } catch (err) {
      console.error("/clients error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.get(
  "/client",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const requestedId =
      typeof req.query.companyId === "string" ? req.query.companyId : null;
    if (!requestedId) {
      return res.status(400).json({ error: "Invalid companyId" });
    }
    if (!(await isMotherCompany(req))) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const companies = await Company.findOne({
      _id: requestedId,
    })
      .populate({
        path: "members.profileID",
        populate: [
          { path: "name" },
          { path: "email" },
          { path: "user", select: "joinDate country" },
        ],
      })
      .populate({
        path: "translationMemories",
        populate: [{ path: "file" }],
      })
      .populate({
        path: "glossaries",
        populate: [{ path: "file" }],
      });

    return res.status(200).send(companies);
  }
);

router.put(
  "/add_tmx",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { companyId, fileData } = req.body;

      // Validation
      if (!companyId || !fileData) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const updateResult = await Company.updateOne(
        { _id: companyId },
        {
          $addToSet: {
            translationMemories: fileData,
          },
        }
      );

      if (updateResult.nModified === 0) {
        return res
          .status(404)
          .json({ error: "Company not found or nothing was updated" });
      }

      return res.status(200).json({ message: "Translation memory added" });
    } catch (error) {
      console.error("Error updating company:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);

router.put(
  "/add_glossary",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { companyId, fileData } = req.body;

      // Validation
      if (!companyId || !fileData) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const updateResult = await Company.updateOne(
        { _id: companyId },
        {
          $addToSet: {
            glossaries: fileData,
          },
        }
      );

      if (updateResult.nModified === 0) {
        return res
          .status(404)
          .json({ error: "Company not found or nothing was updated" });
      }

      return res.status(200).json({ message: "Glossary added" });
    } catch (error) {
      console.error("Error updating company:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);

router.delete(
  "/delete_tmx",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { companyId, itemId, fileId } = req.query;

      console.log("req.query", req.query);

      // Validation
      if (!itemId || !fileId) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      await Company.updateOne(
        { _id: companyId },
        {
          $pull: {
            translationMemories: {
              _id: itemId,
            },
          },
        }
      );

      await File.deleteOne({ _id: fileId });

      return res.status(200).json({ message: "TMX deleted" });
    } catch (error) {
      console.error("Error updating company:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);

router.delete(
  "/delete_glossary",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { companyId, itemId, fileId } = req.query;

      // Validation
      if (!itemId || !fileId) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      await Company.updateOne(
        { _id: companyId },
        {
          $pull: {
            glossaries: {
              _id: itemId,
            },
          },
        }
      );

      await File.deleteOne({ _id: fileId });

      return res.status(200).json({ message: "Glossary deleted" });
    } catch (error) {
      console.error("Error updating company:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  }
);

router.post(
  "/notify_email",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      let toUser = req.body.receiver;

      if (!toUser) {
        return res.status(400).send("receipient undefined");
      }

      await sendEmail({
        email: toUser,
        emailSubject: req.body.subject,
        template: req.body.template,
        data: {
          emailBody: req.body.emailBody,
          url: `${process.env.WEB_URL}${req.body.url}`,
        },
      });

      return res.status(200).send();
    } catch (error) {
      console.error("Error sending an email notification:", error);
      return res.status(500).send("Internal Server Error");
    }
  }
);

module.exports = router;
