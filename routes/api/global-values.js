const express = require("express");
const router = express.Router();
const passport = require("passport");

const GlobalValue = require("../../models/GlobalValue");

router.post(
  "/add",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const globalValue = await GlobalValue.create(req.body);

      res.status(200).json(globalValue);
    } catch (error) {
      res.status(500).json({ message: "Failed to create global value." });
    }
  }
);

router.post(
  "/edit",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let valueObjectID = req.body.valueObject._id;
    let valueObject = req.body.valueObject;
    delete valueObject._id;

    try {
      const updatedGlobalValue = await GlobalValue.findByIdAndUpdate(
        { _id: valueObjectID },
        valueObject,
        { new: true }
      );

      res.status(200).json(updatedGlobalValue);
    } catch (error) {
      res.status(500).json({ message: "Failed to update global value." });
    }
  }
);

router.get(
  "/find",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const safeQuery = {};
    for (const k of ["type", "_id"]) {
      const v = req.query[k];
      if (typeof v === "string" && v.length > 0) safeQuery[k] = v;
    }
    GlobalValue.find(safeQuery)
      .sort([["_id", 1]])
      .then((values) => {
        res.status(200).send(values);
      });
  }
);

router.post(
  "/delete",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    console.log(req.body);
    GlobalValue.deleteOne({ _id: req.body.globalValueID }).then(() => {
      res.status(200).send();
    });
  }
);

module.exports = router;
