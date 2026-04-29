const express = require("express");
const router = express.Router();
const passport = require("passport");
const { sendEmail, queueEmail } = require("../../services/email");
const mongoose = require("mongoose");
const moment = require("moment");
const fs = require("fs");
const path = require("path");
const Task = require("../../models/Task");
const Project = require("../../models/Project");
const Profile = require("../../models/Profile");
const Invoice = require("../../models/Invoice");
const Notification = require("../../models/Notification");
const Assignment = require("../../models/Assignment");
const fileUpload = require("express-fileupload");
const multer = require("multer");
const { uploadsDir } = require("../../utils/paths");
const {
  getRequesterCompanyId,
  pickStringFields,
} = require("../../utils/authz");
const { transitionTask, ALLOWED, statusName } = require(
  "../../services/task-workflow"
);
const { audit } = require("../../utils/audit-log");
const { logger } = require("../../utils/log");

const app = express();
app.use(fileUpload());

// const storage = multer.memoryStorage();

var storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir("processing"));
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  },
});

const upload = multer({ storage: storage });

// let Mother_CompanyCompanyId = mongoose.Types.ObjectId("64a23944bd727d0ca5190c68");

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const updatedTask = req.body;
      const taskID = req.body._id;
      delete updatedTask._id;

      await Task.updateOne({ _id: taskID }, updatedTask);

      return res.status(200).send();
    } catch (error) {
      console.error(error);
      return res.status(500).send({ error: "Server error" });
    }
  }
);

router.delete(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { projectId } = req.query;

    // Validate input
    if (!projectId) {
      return res.status(400).json({ error: "Project ID is required." });
    }

    try {
      // Delete tasks
      await Task.deleteMany({ project: projectId });
      res.status(200).json({ message: "Tasks deleted successfully." });
    } catch (err) {
      // Log error and return generic response
      console.error("Error deleting tasks:", err);
      res.status(500).json({ error: "Internal server error." });
    }
  }
);

router.post(
  "/find",
  passport.authenticate("jwt", { session: false }),
  async (req, res, next) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;

      const safeQuery = pickStringFields(req.body, [
        "_id",
        "project",
        "company",
        "service",
      ]);

      if (!isMother) {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        if (safeQuery.project) {
          const proj = await Project.findOne(
            { _id: safeQuery.project },
            { company: 1 }
          );
          if (!proj || proj.company?.toString() !== requesterCompanyId) {
            return res.send([]);
          }
        } else {
          safeQuery.company = requesterCompanyId;
        }
      }

      const tasks = await Task.find(safeQuery)
        .populate("sourceFiles.file")
        .populate("targetFiles.file")
        .populate("targetFiles.versions");

      return res.send(tasks);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/new_request",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const newReq = req.body;

      const newAssignment = {
        project: newReq.project,
        company: newReq.company,
        created: newReq.created,
        status: newReq.status,
      };

      function generateNumericId() {
        let newID = Math.floor(100000 + Math.random() * 900000).toString();
        return (newAssignment.shortID = newID);
      }

      generateNumericId();

      let isIdExists = await Assignment.findOne({
        company: newAssignment.company,
        shortID: newAssignment.shortID,
      });
      if (isIdExists) {
        generateNumericId();
      }

      const assignment = await Assignment.create(newAssignment);

      await Task.updateMany(
        {
          project: newReq.project,
          service: "Translation",
          supported: true,
        },
        {
          status: { name: "In Progress", _id: "In Progress" },
          assignment: assignment._id,
        }
      ).catch((error) => console.error(error));

      await Task.updateMany(
        {
          project: newReq.project,
          service: "Translation",
          supported: false,
        },
        {
          status: { name: "Requested", _id: "Requested" },
          assignment: assignment._id,
        }
      ).catch((error) => console.error(error));

      await Project.updateOne(
        { _id: newReq.project },
        {
          status: { name: "In Progress", _id: "In Progress" },
          assignment: assignment._id,
          assigned: newReq.created,
        }
      );

      let rate = newReq.service === "AITRA" ? 0.01 : 0.03;

      const getAdjustedRate = (baseRate) => {
        return newReq.fullAIAdaptation ? baseRate + 0.005 : baseRate;
      };

      // creating invoice
      let invoiceAmount = 0;
      let items = [];

      for (let targetLang of newReq.target) {
        items.push({
          quantity: newReq.volume,
          rate: getAdjustedRate(rate),
          service: newReq.service,
          source: newReq.source,
          target: targetLang,
        });
      }

      items.map((item) => {
        invoiceAmount += item.rate * item.quantity;
      });

      let invoiceData = {
        reference: `INV${moment().format("YYMMDDHHmmss")}`,
        project: newReq.project,
        company: newReq.company,
        createdAt: new Date(),
        status: "Draft",
        items: items,
        amount: invoiceAmount,
        assignment: assignment._id,
      };

      await Invoice.create(invoiceData);

      queueEmail({
        emailSubject: `New Project Assigned`,
        email: process.env.PM_EMAIL_LOCAITRA,
        template: "assignment",
        data: {
          bodyText: "New project assigned.",
          source: newReq.source.name,
          targetString: newReq.targetString,
          volume: newReq.volume,
          projectName: newReq.name,
          service: newReq.service,
          clientName: newReq.companyName,
          fullAIAdaptation: newReq.fullAIAdaptation || false,
          url: `${process.env.WEB_URL}assignments/${assignment?._id}`,
        },
      });

      queueEmail({
        emailSubject: `New Project Created`,
        email: newReq.owner.email,
        template: "newProject",
        data: {
          newReq: newReq,
          url: `${process.env.WEB_URL}project/${newReq.project}`,
        },
      });

      // Schedule a task to run after 10 minutes (600,000 milliseconds)
      setTimeout(async () => {
        let newAssignment = await Assignment.findOne({ _id: assignment?._id });

        if (newAssignment?.assignee !== true) {
          queueEmail({
            emailSubject: `Assignment Not Yet Accepted`,
            email: newReq.pmHead,
            template: "assignment",
            data: {
              bodyText:
                "The following project assignment hasn't yet been accepted.",
              source: newReq.source.name,
              targetString: newReq.targetString,
              volume: newReq.volume,
              projectName: newReq.name,
              service: newReq.service,
              url: `${process.env.WEB_URL}assignments/${assignment?._id}`,
            },
          });
        }
        // Your task logic here
      }, 10 * 60 * 1000); // 10 minutes in milliseconds

      res.status(200).send();
    } catch (error) {
      console.error(error);
      res.status(500).send({ error: "Server error" });
    }
  }
);

router.get(
  "/requests",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const safeQuery = pickStringFields(req.query, [
        "company",
        "status",
        "assignee",
      ]);
      if (!isMother) {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        safeQuery.company = requesterCompanyId;
      }
      const requests = await Assignment.find(safeQuery)
        .populate("company", "name")
        .populate(
          "project",
          "name sourceLanguage targetLanguages deliveryTime AITRAcompleted sourceFiles"
        )
        .populate("assignee")
        .sort([["_id", req.query.status === "Completed" ? -1 : 1]])
        .catch((error) => console.error(error));

      res.status(200).send(requests);
    } catch (error) {
      console.error(error);
      res.status(500).send({ error: "Server error" });
    }
  }
);

router.put(
  "/add_sourcefile",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const { taskId, fileId } = req.body;

    Task.updateOne({ _id: taskId }, { $addToSet: { sourceFiles: fileId } })
      .then(() => res.status(200).send())
      .catch((error) => console.error(error));
  }
);

router.delete(
  "/delete_sourcefile",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const { taskId, fileId } = req.query;

    Task.updateOne({ _id: taskId }, { $pull: { sourceFiles: fileId } })
      .then(() => res.status(200).send())
      .catch((error) => console.error(error));
  }
);

router.put("/add_targetfile", upload.array("files"), async (req, res) => {
  const { filesIds, assignmentID, assigneeID, timeNow } = req.body;
  const task = JSON.parse(req.body.task);
  const project = JSON.parse(req.body.project);
  const filesIdsParsed = JSON.parse(filesIds);

  let filePath;
  if (req.files.length > 0) {
    filePath = path.join(
      uploadsDir("processing"),
      req.files[0].originalname
    );
  }
  // const attachments = req.files.map((file) => ({
  //   filename: file.originalname,
  //   path: path.join(__dirname, `/uploads/processing`, file.originalname),
  // }));

  try {
    if (filesIdsParsed.length > 0) {
      // Update the task with new target files
      const updateTaskPromises = filesIdsParsed.map(async (file) => {
        await Task.updateOne(
          { _id: task._id },
          {
            $push: { targetFiles: { file } },
            status: { _id: "Completed", name: "Completed" },
          }
        ).catch((error) => console.log(error));
      });

      await Promise.all(updateTaskPromises);
    } else {
      await Task.updateOne(
        { _id: task._id },
        {
          status: { _id: "Completed", name: "Completed" },
        }
      ).catch((error) => console.log(error));
    }

    // Count non-completed tasks
    const nonCompletedTasks = await Task.countDocuments({
      project: project._id,
      "status.name": { $ne: "Completed" },
    });

    await Task.countDocuments({
      project: project._id,
      service: "Translation",
      supported: true,
      "status.name": { $ne: "Completed" },
    }).then(async (results) => {
      if (results === 0) {
        await Project.updateOne(
          { _id: project._id },
          { AITRAcompleted: timeNow }
        );
      }
    });

    console.log("nonCompletedTasks", nonCompletedTasks);

    const targetLangs = project.targetLanguages?.map((lang) => lang.name);

    // Helper function to remove busy status
    const removeBusy = async () =>
      await Profile.updateOne({ _id: assigneeID }, { busy: false });

    if (nonCompletedTasks === 0) {
      // Mark project and assignment as completed
      await Project.updateOne(
        { _id: project._id },
        { status: { name: "Completed", _id: "Completed" }, completed: timeNow }
      );
      await Assignment.updateOne(
        { _id: assignmentID },
        { status: "Completed" }
      );

      await Invoice.updateOne(
        { project: project._id },
        { status: "Issued", issuedAt: timeNow }
      );

      await Notification.create({
        company: project.company,
        message: `Project completed: ${project.name}`,
        createdAt: timeNow,
        to: mongoose.Types.ObjectId(project.owner._id),
        type: "Projects",
        url: `/project/${project._id}`,
        project: project._id,
      });

      await removeBusy();

      // Notify the project owner about completion
      await sendEmail({
        emailSubject: `Your Project Is Completed`,
        name: project.owner.name,
        email: project.owner.email,
        template: "projectCompleted",
        data: {
          bodyText: "The following project has been completed.",
          projectName: project.name,
          source: project.sourceLanguage.name,
          targetString: targetLangs.join(", "),
          volume: project.volume,
          service: project.service,
          url: `${process.env.WEB_URL}project/${project._id}`,
        },
        // attachments,
      });

      fs.unlink(filePath, (err) => {
        if (err) {
          return console.error(err);
        }
      });
    } else {
      // Check specific task statuses for revision
      const [
        nonCompletedAITRATasks,
        nonCompletedAITRETasks,
        completedAITRETasks,
      ] = await Promise.all([
        Task.countDocuments({
          project: project._id,
          service: "Translation",
          "status.name": { $ne: "Completed" },
        }),
        Task.countDocuments({
          project: project._id,
          service: "Revision",
          "status.name": { $ne: "Completed" },
        }),
        Task.countDocuments({
          project: project._id,
          service: "Revision",
          "status.name": "Completed",
        }),
      ]);

      console.log("nonCompletedAITRATasks", nonCompletedAITRATasks);
      console.log("nonCompletedAITRETasks", nonCompletedAITRETasks);
      console.log("completedAITRETasks", completedAITRETasks);

      // Remove busy status if all AITRA tasks are completed
      if (nonCompletedAITRATasks === 0) {
        await removeBusy();
      }

      // Send email for revision tasks if conditions are met
      if (
        nonCompletedAITRATasks === 0 &&
        nonCompletedAITRETasks > 0 &&
        completedAITRETasks === 0
      ) {
        console.log("sending revision task email");

        await Task.updateMany(
          {
            project: project._id,
            service: "Revision",
          },
          {
            status: { name: "In Progress", _id: "In Progress" },
          }
        );

        await Assignment.updateMany(
          {
            _id: assignmentID,
          },
          {
            status: "Revision",
          }
        );

        await sendEmail({
          emailSubject: `New Revision Assignment`,
          email: process.env.PM_EMAIL_LOCHERE,
          template: "assignment",
          data: {
            bodyText: "New revision assignment is ready.",
            source: project.sourceLanguage.name,
            targetString: targetLangs.join(", "),
            volume: project.volume,
            projectName: project.name,
            service: "Revision",
            url: `${process.env.WEB_URL}assignments/${assignmentID}`,
          },
        });
      }
    }

    res.status(200).send();
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: "Server error" });
  }
});

router.put(
  "/add_updated_targetfile",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { taskId, newFileId, originalFileId } = req.body;

    try {
      const task = await Task.findById(taskId);
      if (!task) return res.status(404).json({ error: "Not found" });

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (!isMother && task.company?.toString() !== requesterCompanyId) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await Task.updateOne(
        { _id: taskId, "targetFiles.file": originalFileId },
        {
          $addToSet: { "targetFiles.$.versions": originalFileId },
          $set: { "targetFiles.$.file": newFileId },
        }
      );

      return res.status(200).send();
    } catch (error) {
      console.error(error);
      res.status(500).send({ error: "Server error" });
    }
  }
);

router.get(
  "/wordcount",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let { companyId } = req.query;

    let countedWordcount = 0;

    try {
      const totalWordCount = await Task.aggregate([
        {
          $match: {
            company: mongoose.Types.ObjectId(companyId),
            supported: true,
            "status.name": "Completed",
          },
        },
        {
          $project: {
            wordcount: 1,
            _id: 0,
          },
        },
        {
          $group: {
            _id: null,
            totalWordcount: { $sum: "$wordcount" },
          },
        },
      ]);

      // Use optional chaining to handle empty results
      countedWordcount = totalWordCount?.[0]?.totalWordcount || 0;

      return res.status(200).send(String(countedWordcount));
    } catch (error) {
      console.error("Error getting word count:", error, companyId);
      res.status(500).send({ error: "Server error" });
    }
  }
);

// ---------- reviewer/approver workflow ------------------------------------

// GET /api/tasks/workflow/transitions — returns the legal transitions map
// so the UI can render valid actions per current status.
router.get(
  "/workflow/transitions",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    res.status(200).json(ALLOWED);
  }
);

/**
 * @openapi
 * /api/tasks/{id}/transition:
 *   post:
 *     tags: [Tasks]
 *     summary: Transition a task between workflow statuses
 *     description: Enforces the legal status flow (Created -> InTranslation -> InReview -> Approved -> Delivered, with BackToTranslation rework path). Notifies the project owner.
 *     security: [ { sessionCookie: [] } ]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [to]
 *             properties:
 *               to:   { type: string, enum: [InTranslation, InReview, Approved, BackToTranslation, Delivered, Completed] }
 *               note: { type: string, nullable: true }
 *     responses:
 *       200: { description: Transitioned }
 *       400: { description: Illegal transition (returns allowedNext) }
 *       403: { description: Not authorized for this task }
 *       404: { description: Task not found }
 */
// POST /api/tasks/:id/transition  body: { to, note? }
// Tenancy: requester must belong to task.company (or Mother).
router.post(
  "/:id/transition",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const task = await Task.findById(req.params.id);
      if (!task) {
        return res.status(404).json({ error: "Task not found" });
      }

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother = requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !requesterCompanyId ||
        (!isMother && requesterCompanyId !== task.company?.toString())
      ) {
        return res
          .status(403)
          .json({ error: "Not authorized for this task" });
      }

      const result = await transitionTask({
        task,
        toStatus: req.body?.to,
        actor: req.user,
        models: { Task, Project, Notification },
      });

      if (!result.ok) {
        return res.status(400).json({
          error: "Illegal transition",
          reason: result.error,
          currentStatus: statusName(task.status),
          allowedNext: ALLOWED[statusName(task.status)] || [],
        });
      }

      await audit(req, "task.transition", {
        target: { taskId: String(task._id) },
        outcome: "success",
        meta: { from: result.from, to: result.to, note: req.body?.note },
      });

      return res
        .status(200)
        .json({ from: result.from, to: result.to, task: result.task });
    } catch (err) {
      logger.error(
        { err: err.stack || err.message, taskId: req.params.id },
        "task transition: failed"
      );
      return res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;
