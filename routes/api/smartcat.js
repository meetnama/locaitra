const express = require("express");
const router = express.Router();
const passport = require("passport");
const axios = require("axios");
const fileUpload = require("express-fileupload");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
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
  "/create_project",
  passport.authenticate("jwt", { session: false }),
  upload.array("files"),
  async (req, res) => {
    if (!process.env.SMARTCAT_USERNAME || !process.env.SMARTCAT_PASSWORD) {
      return res.status(500).json({ error: "credentials not configured" });
    }

    const formData = new FormData();
    formData.append("value", req.body.value);

    try {
      req.files.forEach((file) => {
        const filePath = path.join(
          uploadsDir("processing"),
          file.originalname
        );
        const fileBlob = fs.readFileSync(filePath);
        formData.append("files", new Blob([fileBlob]), file.originalname);
      });

      const response = await axios.post(
        "https://smartcat.com/api/integration/v1/project/create",
        formData,
        {
          auth: {
            username: process.env.SMARTCAT_USERNAME,
            password: process.env.SMARTCAT_PASSWORD,
          },
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const projectId = await response.data.id;

      return res.status(200).json({ id: projectId });

      // const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      // const MAX_RETRIES = 20;
      // let retryCount = 0;

      // while (retryCount < MAX_RETRIES) {
      //   await delay(3000); // Wait for 3 seconds
      //   retryCount++;

      //   const projectInfo = await axios.get(
      //     `https://smartcat.com/api/integration/v1/project/${projectId}`,
      //     {
      //       auth: {
      //         username: process.env.SMARTCAT_USERNAME,
      //         password: process.env.SMARTCAT_PASSWORD,
      //       },
      //     }
      //   );

      //   const allDocumentsProcessed = projectInfo.data.documents.every(
      //     (document) => document.documentDisassemblingStatus === "success"
      //   );

      //   if (allDocumentsProcessed) {
      //     return res.status(200).json(projectInfo.data);
      //   }
      // }

      // // Timeout if documents are not processed within the retry limit
      // return res.status(408).json({ error: "Document processing timed out" });
    } catch (error) {
      console.error("Error during project creation:", error);
      return res
        .status(500)
        .json({ error: "An error occurred while creating the project" });
    } finally {
      // Cleanup uploaded files
      req.files.forEach((file) => {
        const filePath = path.join(
          uploadsDir("processing"),
          file.filename
        );
        fs.unlink(filePath, (err) => {
          if (err) console.error(`Failed to delete file: ${filePath}`, err);
        });
      });
    }
  }
);

router.post(
  "/export_document",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const { documentIds, type, mode } = req.body;
      let url = `https://smartcat.com/api/integration/v1/document/export?documentIds=${documentIds}&type=${type}`;
      if (mode) url += `&mode=${mode}`;

      const response = await axios.post(url, null, {
        auth: {
          username: process.env.SMARTCAT_USERNAME,
          password: process.env.SMARTCAT_PASSWORD,
        },
      });

      return res.status(200).json(response.data);
    } catch (error) {
      console.error("export_document error:", error.response?.data || error.message);
      return res.status(error.response?.status || 500).json({
        error: "Failed to export document",
        details: error.response?.data || error.message,
      });
    }
  }
);

router.put(
  "/translateWithXliff",
  passport.authenticate("jwt", { session: false }),
  upload.single("file"),
  async (req, res) => {
    let { documentId } = req.body;

    if (!documentId) {
      return res.status(400).json({ error: "Document ID is required" });
    }

    const file = req.file;
    const filePath = path.join(
      uploadsDir("processing"),
      file.originalname
    );

    try {
      const formData = new FormData();
      const fileBlob = fs.readFileSync(filePath);
      formData.append("files", new Blob([fileBlob]), file.originalname);

      const response = await axios.put(
        `https://smartcat.com/api/integration/v1/document/translateWithXliff?documentId=${documentId}&confirmTranslation=true`,
        formData,
        {
          auth: {
            username: process.env.SMARTCAT_USERNAME,
            password: process.env.SMARTCAT_PASSWORD,
          },
        }
      );

      console.log("response", response.status, response.statusText);
      return res.status(200).json(response.data);
    } catch (error) {
      console.error("translateWithXliff error:", error.response?.data || error.message);
      return res.status(error.response?.status || 500).json({
        error: "Failed to upload translation",
        details: error.response?.data || error.message,
      });
    } finally {
      fs.unlink(filePath, (err) => {
        if (err) console.error(`Failed to delete file: ${filePath}`, err);
      });
    }
  }
);

router.get(
  "/download_document",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const { downloadId } = req.query;
    console.log("downloadId", downloadId);
    try {
      const response = await axios({
        method: "get",
        url: `https://smartcat.com/api/integration/v1/document/export/${downloadId}`,
        responseType: "stream",
        auth: {
          username: process.env.SMARTCAT_USERNAME,
          password: process.env.SMARTCAT_PASSWORD,
        },
      });

      const contentDisposition = response.headers["content-disposition"];
      let filename = "downloaded_file"; // Default filename

      if (contentDisposition) {
        const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
        const matches = filenameRegex.exec(contentDisposition);
        if (matches != null && matches[1]) {
          filename = matches[1].replace(/['"]/g, ""); // Remove quotes
        }
      }
      res.setHeader("Content-Type", response.headers["content-type"]);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      response.data.pipe(res);
    } catch (error) {
      console.error("Error downloading file:", error);
      res.status(500).send("Internal Server Error");
    }
  }
);

router.delete(
  "/delete_project",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    try {
      const response = await axios.delete(
        `https://smartcat.com/api/integration/v1/project/${req.query.smartcatProjectId}`,
        {
          auth: {
            username: process.env.SMARTCAT_USERNAME,
            password: process.env.SMARTCAT_PASSWORD,
          },
        }
      );

      return res.status(200).json(response.data);
    } catch (error) {
      console.log(error);
      return res.status(500).send("Internal server error");
    }
  }
);

router.get(
  "/project_details",
  passport.authenticate("jwt", { session: false }),
  async (req, res) => {
    const MAX_RETRIES = 20;
    const DELAY_MS = 3000;

    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    try {
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        const projectInfo = await axios.get(
          `https://smartcat.com/api/integration/v1/project/${req.query.projectId}`,
          {
            auth: {
              username: process.env.SMARTCAT_USERNAME,
              password: process.env.SMARTCAT_PASSWORD,
            },
          }
        );

        const allDocumentsProcessed = projectInfo.data.documents.every(
          (document) => document.documentDisassemblingStatus === "success"
        );

        if (allDocumentsProcessed) {
          return res.status(200).json(projectInfo.data);
        }

        await delay(DELAY_MS);
      }

      return res.status(408).json({ error: "Document processing timed out" });
    } catch (error) {
      console.log(error);
      return res.status(500).send("Internal server error");
    }
  }
);

module.exports = router;
