const express = require("express");
const fs = require("fs");
const path = require("path");
const router = express.Router();
const passport = require("passport");
const Project = require("../../models/Project");
const Task = require("../../models/Task");
const Invoice = require("../../models/Invoice");
const File = require("../../models/File");
const Assignment = require("../../models/Assignment");

const fileUpload = require("express-fileupload");
const multer = require("multer");

const {
  runProjectAITranslation,
} = require("../../services/ai-translation");
const { fuzzyLookup } = require("../../services/translation-memory");
const { sendEmail } = require("../../services/email");

const {
  getRequesterCompanyId,
  pickStringFields,
  attachCompany,
} = require("../../utils/authz");
const { logger } = require("../../utils/log");
const { uploadsDir } = require("../../utils/paths");

const app = express();
app.use(fileUpload());

var storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir("processing"));
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  },
});

const upload = multer({ storage: storage });

router.post(
  "/add",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let projectData = req.body.project;
    function generateNumericId() {
      let newID = Math.floor(100000 + Math.random() * 900000).toString();
      return (projectData.shortID = newID);
    }

    generateNumericId();

    let isIdExists = await Project.findOne({
      company: projectData.company,
      shortID: projectData.shortID,
    });
    if (isIdExists) {
      generateNumericId();
    } else {
      try {
        const newProject = await Project.create(projectData);
        let requestedTasks = [];
        let services = [];
        if (newProject.service === "AITRA") {
          services.push("Translation");
        } else {
          services.push("Translation");
          services.push("Revision");
        }
        if (newProject) {
          for (let targetLang of newProject.targetLanguages) {
            for (let service of services) {
              requestedTasks.push({
                company: projectData.company,
                project: newProject._id,
                sourceLanguage: newProject.sourceLanguage,
                targetLanguage: targetLang,
                service: service,
                supported:
                  projectData.nonSupported.includes(targetLang._id) ||
                  projectData.nonSupported.includes(
                    projectData.sourceLanguage._id
                  )
                    ? false
                    : true,
              });
            }
          }
          const insertedTasks = await Task.insertMany(requestedTasks);
          const updatedProject = await Project.findByIdAndUpdate(
            newProject._id,
            {
              $set: {
                tasks: insertedTasks.map((task) => task._id),
              },
            },
            { new: true }
          );
          res.status(200).send(updatedProject);
        } else {
          res.status(400).send({ error: "Invalid project" });
        }
      } catch (error) {
        console.error(error);
        res.status(500).send({ error: "Server error" });
      }
    }
  }
);

router.put(
  "/",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { _id: projectId, ...updatedProject } = req.body;

    let savedProject = await Project.updateOne(
      { _id: projectId },
      { $set: updatedProject }
    ).catch((err) => console.log(err));

    return res.status(200).send(savedProject);
  }
);

// DELETE /api/projects - Delete a specific project by ID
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
      // Delete project
      const result = await Project.deleteOne({ _id: projectId });
      await File.deleteMany({ project: projectId });
      await Invoice.deleteOne({ project: projectId });

      if (result.deletedCount === 0) {
        return res.status(404).json({ error: "Project not found." });
      }

      res.status(200).json({ message: "Project deleted successfully." });
    } catch (err) {
      // Log the error and return a generic response
      console.error("Error deleting project:", err);
      res.status(500).json({ error: "Internal server error." });
    }
  }
);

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
        "company",
        "_id",
        "projectManager",
        "status.name",
      ]);
      if (req.query.archived === "true" || req.query.archived === "false") {
        safeQuery.archived = req.query.archived === "true";
      } else if (
        req.query.archived &&
        typeof req.query.archived === "object" &&
        req.query.archived["$ne"] === "true"
      ) {
        safeQuery.archived = { $ne: true };
      }

      if (!isMother) {
        if (!requesterCompanyId) {
          return res.status(403).json({ error: "Forbidden" });
        }
        safeQuery.company = requesterCompanyId;
      }

      let projects = await Project.find(safeQuery)
        .sort([["_id", -1]])
        .populate("owner")
        .populate("subject")
        .populate("assignment")
        .populate({ path: "tasks", select: "status" })
        .populate("sourceFiles.file")
        .exec();

      if (projects) {
        projects = await Promise.all(
          projects.map(async (project) => {
            const tasksStatuses = await Promise.all(
              project.tasks.map(async (task) => {
                return task.status.name;
              })
            );

            return { ...project.toJSON(), tasks: tasksStatuses };
          })
        );
      } else {
        projects = [];
      }

      return res.status(200).send(projects);
    } catch (err) {
      console.error(err);
      return res.status(500).send({ error: "Server error" });
    }
  }
);

router.post(
  "/find_project",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const safeQuery = pickStringFields(req.body, ["_id", "assignment"]);
      if (Object.keys(safeQuery).length === 0) {
        return res.status(400).json({ error: "Invalid query" });
      }

      const project = await Project.findOne(safeQuery)
        .populate("owner")
        .populate("sourceFiles.file")
        .populate("sourceFiles.versions")
        .populate("subject")
        .populate({
          path: "tasks",
          populate: [
            { path: "sourceFiles.file" },
            { path: "targetFiles.file" },
            { path: "targetFiles.versions" },
          ],
        })
        .populate("assignment");

      if (!project) {
        return res.status(404).json({ error: "Not found" });
      }

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const projectCompanyId = project.company?.toString();

      if (!isMother && projectCompanyId !== requesterCompanyId) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.status(200).send(project);
    } catch (err) {
      console.error("/find_project error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.post(
  "/assignment",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const safeQuery = pickStringFields(req.body, ["_id", "project"]);
      if (Object.keys(safeQuery).length === 0) {
        return res.status(400).json({ error: "Invalid query" });
      }

      const assignment = await Assignment.findOne(safeQuery)
        .populate("invoice", "_id reference")
        .populate("assignee")
        .populate({
          path: "company",
          populate: [
            { path: "translationMemories.file" },
            { path: "glossaries.file" },
          ],
        });

      if (!assignment) {
        return res.status(404).json({ error: "Not found" });
      }

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother =
        !!requesterCompanyId &&
        requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      const assignmentCompanyId = assignment.company?._id?.toString();

      if (!isMother && assignmentCompanyId !== requesterCompanyId) {
        return res.status(404).json({ error: "Not found" });
      }

      return res.status(200).send(assignment);
    } catch (err) {
      console.error("/assignment error:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
);

router.post(
  "/archive",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    let newStatus = () => {
      if (req.body.archiveStatus) {
        return {
          name: "Deleted",
          _id: "Deleted",
        };
      } else {
        return {
          name: "Created",
          _id: "Created",
        };
      }
    };

    Project.updateOne(
      { _id: req.body.projectID },
      { archived: req.body.archiveStatus, status: newStatus() }
    )
      .then((_) => {
        res.status(200).send();
      })
      .catch((err) => console.log(err));
  }
);

router.put(
  "/add_sourcefile",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { projectId, fileId } = req.body;

    try {
      const updatedTask = await Task.updateMany(
        { project: projectId },
        {
          $addToSet: { sourceFiles: { file: fileId } },
        },
        { new: true }
      );

      await Project.updateOne(
        { _id: projectId },
        { $addToSet: { sourceFiles: { file: fileId } } }
      ).catch((err) => console.log(err));

      return res.status(200).send(updatedTask);
    } catch (error) {
      console.error(error);
      res.status(500).send({ error: "Server error" });
    }
  }
);

// router.post(
//   "/matecat_new_project",
//   passport.authenticate("jwt", { session: false }),
//   upload.array("files"),
//   async (req, res) => {
//     try {
//       const zip = new Archiver("zip");
//       const output = fs.createWriteStream(
//         path.join(__dirname, `/uploads/processed/${req.body.project_id}.zip`)
//       );

//       zip.pipe(output);

//       req.files.forEach((file) => {
//         const filePath = path.join(
//           __dirname,
//           `/uploads/processing`,
//           file.originalname
//         );
//         zip.file(filePath, { name: file.originalname });
//       });

//       zip.finalize();

//       const formData = new FormData();

//       output.on("close", async () => {
//         let zipFilePath = path.join(
//           __dirname,
//           `/uploads/processed/${req.body.project_id}.zip`
//         );
//         const zipBlob = fs.readFileSync(zipFilePath);

//         const zipAsBlob = new Blob([zipBlob.buffer]);

//         formData.append("files", zipAsBlob, `${req.body.project_id}.zip`);

//         formData.append("project_name", req.body.project_name);
//         formData.append("source_lang", req.body.source_lang);
//         formData.append("target_lang", req.body.target_lang);

//         if (req.body.private_tm_key) {
//           formData.append("private_tm_key", req.body.private_tm_key);
//           formData.append("mt_engine", 0);
//           formData.append("tms_engine", 0);
//         }

//         const headers = {
//           "x-matecat-key": process.env.MATECAT_KEY,
//           "Content-Type": "multipart/form-data",
//         };

//         const response = await axios.post(
//           "https://www.matecat.com/api/v1/new",
//           formData,
//           { headers }
//         );

//         // delete processing files
//         req.files.forEach((file) => {
//           let filePath = path.join(
//             __dirname,
//             `/uploads/processing/${file.originalname}`
//           );

//           fs.unlink(filePath, (err) => {
//             if (err) {
//               return console.error(err);
//             }
//           });
//         });
//         // delete processed zip file
//         fs.unlink(zipFilePath, (err) => {
//           if (err) {
//             return console.error(err);
//           }
//         });

//         if (response.status === 200) {
//           let creation_status_endpoint = `http://www.matecat.com/api/v2/projects/${response.data.id_project}/${response.data?.project_pass}/creation_status`;

//           while (true) {
//             try {
//               let project_creation_status = await axios.get(
//                 creation_status_endpoint
//               );

//               const { status, message } = project_creation_status.data;

//               if (status === 200 && message === "Project created") {
//                 // Continue with the rest of your code here

//                 let projectInfo = await axios
//                   .get(
//                     `https://www.matecat.com/api/v2/projects/${response.data.id_project}/${response.data?.project_pass}`,
//                     { headers }
//                   )
//                   .catch((error) => console.log(error));

//                 let wordUnit = await GlobalValue.findOne({
//                   type: "Unit",
//                   name: "Word",
//                 });

//                 projectInfo?.data.project?.jobs.map(async (job) => {
//                   await Task.updateOne(
//                     {
//                       project: req.body.project_id,
//                       "sourceLanguage._id": job.source,
//                       "targetLanguage._id": job.target,
//                     },
//                     {
//                       $set: {
//                         Matecat_job: job,
//                         quantity: job.total_raw_wc,
//                         unit: wordUnit._id,
//                       },
//                     }
//                   );
//                 });

//                 await Project.updateOne(
//                   { _id: req.body.project_id },
//                   {
//                     $set: {
//                       Matecat_project: response?.data,
//                       volume: projectInfo?.data.project?.standard_analysis_wc,
//                       unit: wordUnit._id,
//                       instructions: req.body.instructions,
//                       status: { name: "Ready", _id: "Ready" },
//                     },
//                   }
//                 ).catch((err) => console.log(err));

//                 //////////////////////////////////////////////////
//                 break; // Exit the loop once the project is created
//               } else if (
//                 status === 202 &&
//                 message === "Project in queue. Wait."
//               ) {
//               } else {
//                 console.error(
//                   "Unexpected response:",
//                   project_creation_status.data
//                 );
//                 break; // Exit the loop on unexpected response
//               }

//               // Poll the endpoint every 5 seconds (adjust as needed)
//               await new Promise((resolve) => setTimeout(resolve, 5005));
//             } catch (error) {
//               console.error("Error checking project status:", error);
//               break; // Exit the loop on error
//             }
//           }

//           return res.status(200).send(response.data);
//         }
//       });
//     } catch (error) {
//       console.error(error.response.data);
//       res.status(500).send({ error: error.message });
//     }
//   }
// );

router.post(
  "/request_dtp",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    let { projectId, projectNname, assignmentId, companyName } = req.body;

    try {
      await Project.updateOne(
        { _id: projectId },
        { $set: { requestedDTP: true } }
      );

      // Notify Mother_Company team
      await sendEmail({
        emailSubject: `New DTP Request from ${companyName}`,
        email: process.env.PM_EMAIL_LOCHERE,
        template: "generic",
        data: {
          bodyText: `New DTP request assigned for project: ${projectNname}.`,
          url: `${process.env.WEB_URL}assignments/${assignmentId}`,
        },
      });

      return res.status(200).json({ message: "Requested DTP successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).send({ error: "Server error" });
    }
  }
);

// AI translation logic (getLLMClient, translateSourceArray,
// translateXLIFFwithAI, runProjectAITranslation) lives in
// services/ai-translation.js — imported above. The route handlers
// below are the only callers.


// Per-tenant rate limit on AI translation. Heavy workload + paid LLM
// usage; stricter than per-IP. Keys by company so users in the same
// tenant share the budget. Requires attachCompany() in the chain to
// populate req.user.companyId before this runs.
const { rateLimit } = require("../../utils/rate-limit");
const aiTranslateRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: parseInt(process.env.AI_TRANSLATE_LIMIT_PER_HOUR || "60", 10),
  name: "translate_ai",
  keyFn: (req) =>
    req.user?.companyId || req.user?._id?.toString() || req.ip,
});

// Synchronous variant — preserves the existing API contract.
router.post(
  "/translate_ai",
  passport.authenticate("jwt", { session: false }),
  attachCompany(),
  aiTranslateRateLimit,
  async (req, res) => {
    try {
      const project = await Project.findById(req.body.projectId);
      if (!project) {
        return res.status(404).send({ error: "Project not found" });
      }

      // Tenancy: only the project's company (or Mother) may trigger this.
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother = requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !requesterCompanyId ||
        (!isMother && requesterCompanyId !== project.company?.toString())
      ) {
        return res
          .status(403)
          .send({ error: "Not authorized for this project" });
      }

      const { successCount, errors } = await runProjectAITranslation({
        projectId: project._id,
        company: project.company,
      });

      if (errors.length > 0) {
        return res.status(500).send({
          error: "AI translation failed",
          details: errors,
          successCount,
        });
      }
      return res.status(200).send({ success: true, successCount });
    } catch (error) {
      logger.error(
        { err: error.stack || error.message },
        "translate_ai: handler failed"
      );
      if (error.code === "NOT_FOUND") {
        return res.status(404).send({ error: "Project not found" });
      }
      return res
        .status(500)
        .send({ error: "Translation failed", message: error.message });
    }
  }
);

/**
 * @openapi
 * /api/projects/translate_ai/queue:
 *   post:
 *     tags: [Translation]
 *     summary: Enqueue AI translation for a project
 *     description: Returns immediately with a jobId (BullMQ mode) or runs inline (no Redis). Subscribe to the `project:{projectId}` socket.io room for live progress events.
 *     security: [ { sessionCookie: [] } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [projectId]
 *             properties:
 *               projectId: { type: string }
 *     responses:
 *       202:
 *         description: Accepted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 queued: { type: boolean }
 *                 mode:   { type: string, enum: [bullmq, inline] }
 *                 jobId:  { type: string, nullable: true }
 *       403: { description: Not authorized for this project }
 *       404: { description: Project not found }
 */
router.post(
  "/translate_ai/queue",
  passport.authenticate("jwt", { session: false }),
  attachCompany(),
  aiTranslateRateLimit,
  async (req, res) => {
    try {
      const project = await Project.findById(req.body.projectId);
      if (!project) {
        return res.status(404).send({ error: "Project not found" });
      }
      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother = requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !requesterCompanyId ||
        (!isMother && requesterCompanyId !== project.company?.toString())
      ) {
        return res
          .status(403)
          .send({ error: "Not authorized for this project" });
      }

      const { enqueue, isBullmqMode } = require("../../utils/queue");
      const job = await enqueue("translate.ai", {
        projectId: String(project._id),
        company: String(project.company),
      });

      return res.status(202).send({
        queued: true,
        mode: isBullmqMode() ? "bullmq" : "inline",
        jobId: job ? String(job.id) : null,
      });
    } catch (error) {
      logger.error(
        { err: error.stack || error.message },
        "translate_ai/queue: handler failed"
      );
      return res
        .status(500)
        .send({ error: "Failed to enqueue", message: error.message });
    }
  }
);

/**
 * @openapi
 * /api/projects/tm/fuzzy_lookup:
 *   post:
 *     tags: [TranslationMemory]
 *     summary: Fuzzy TM lookup
 *     description: Returns scored TM matches (Jaccard similarity) for a single source string within the requester's company.
 *     security: [ { sessionCookie: [] } ]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [source, sourceLang, targetLang]
 *             properties:
 *               source:     { type: string }
 *               sourceLang: { type: string, example: en }
 *               targetLang: { type: string, example: fr }
 *               threshold:  { type: number, minimum: 0, maximum: 1, default: 0.75 }
 *               limit:      { type: integer, minimum: 1, maximum: 50, default: 5 }
 *     responses:
 *       200:
 *         description: Matches sorted by score desc.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 matches:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/TmFuzzyMatch' }
 *       400: { description: missing required body fields }
 *       401: { description: unauthenticated }
 */
router.post(
  "/tm/fuzzy_lookup",
  passport.authenticate("jwt", { session: false }),
  attachCompany(),
  async (req, res) => {
    try {
      const { source, sourceLang, targetLang, threshold, limit } =
        req.body || {};
      if (
        typeof source !== "string" ||
        typeof sourceLang !== "string" ||
        typeof targetLang !== "string"
      ) {
        return res
          .status(400)
          .json({ error: "source, sourceLang, targetLang required" });
      }
      const company = req.user?.companyId;
      if (!company) {
        return res
          .status(401)
          .json({ error: "no company on requester" });
      }
      const matches = await fuzzyLookup(
        company,
        sourceLang,
        targetLang,
        source,
        {
          threshold:
            typeof threshold === "number" && threshold >= 0 && threshold <= 1
              ? threshold
              : 0.75,
          limit: typeof limit === "number" && limit > 0 && limit <= 50 ? limit : 5,
        }
      );
      return res.status(200).json({ matches });
    } catch (err) {
      logger.error({ err: err.message }, "tm/fuzzy_lookup failed");
      return res.status(500).json({ error: err.message });
    }
  }
);

// Job-status lookup. Only meaningful in BullMQ mode (inline jobs aren't
// persisted). Tenancy: only the job's company (or Mother) may inspect it.
router.get(
  "/translate_ai/job/:jobId",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { getJob } = require("../../utils/queue");
      const info = await getJob("translate.ai", req.params.jobId);
      if (!info) {
        return res.status(404).send({ error: "Job not found" });
      }

      const requesterCompanyId = await getRequesterCompanyId(req);
      const isMother = requesterCompanyId === process.env.MOTHER_COMPANY_ID;
      if (
        !isMother &&
        requesterCompanyId !== String(info.data?.company || "")
      ) {
        return res.status(403).send({ error: "Not authorized for this job" });
      }
      return res.status(200).send(info);
    } catch (error) {
      logger.error(
        { err: error.message },
        "translate_ai/job: lookup failed"
      );
      return res
        .status(500)
        .send({ error: "Job lookup failed", message: error.message });
    }
  }
);

module.exports = router;
