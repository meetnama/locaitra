const express = require("express");
const router = express.Router();
const passport = require("passport");
const { Storage } = require("@google-cloud/storage");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const sharp = require("sharp");
const File = require("../../models/File");
const ProgressBar = require("progress");
const socket = require("../../socket");
const { uploadsDir } = require("../../utils/paths");

let io;
try {
  io = socket.getIO();
} catch (e) {
  io = null;
}

const isGCPConfigured = () => {
  try {
    return !!(
      process.env.GOOGLE_APPLICATION_CREDENTIALS &&
      JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS)
    );
  } catch {
    return false;
  }
};

// google storage instance (only used when GCP is configured)
let storage;
if (isGCPConfigured()) {
  storage = new Storage({
    credentials: JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS),
    projectId: "lochere-377101",
  });
}

// multer config
var multerStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir("processing"));
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  },
});

var upload = multer({ storage: multerStorage });

router.post("/upload", passport.authenticate("jwt", { session: false }), upload.single("file"), async (req, res) => {
  const { folder, bucket, width, notImage } = req.body;

  const file = req.file;
  const fileName = req.file.originalname;
  const inputPath = path.join(uploadsDir("processing"), `${fileName}`);
  const fileData = req.body.fileData ? JSON.parse(req.body.fileData) : {};

  // Emit progress helper
  const emitProgress = (pct) => { if (io) io.emit("fileUploadProgress", pct); };

  // ── LOCAL STORAGE FALLBACK (used when GCP is not configured) ──────────────
  const saveLocally = async () => {
    const localDir = uploadsDir("local");
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });

    const destPath = path.join(localDir, fileName);
    const readStream = fs.createReadStream(inputPath);
    const writeStream = fs.createWriteStream(destPath);

    const fileSize = fs.statSync(inputPath).size;
    let uploaded = 0;

    readStream.on("data", (chunk) => {
      uploaded += chunk.length;
      emitProgress(Math.round((uploaded / fileSize) * 100));
    });

    await new Promise((resolve, reject) => {
      readStream.pipe(writeStream);
      writeStream.on("finish", resolve);
      writeStream.on("error", reject);
    });

    // Clean up processing copy
    fs.unlink(inputPath, (err) => { if (err) console.error(err); });

    const fileUploadData = {
      name: fileName,
      link: `/api/storage/local/${fileName}`,
    };

    if (req.body.saveFileObject === "true") {
      const newFile = await File.create({ ...fileData, ...fileUploadData });
      return res.status(200).send(newFile._id);
    }
    return res.status(200).send(fileUploadData);
  };

  // ── GCP UPLOAD ────────────────────────────────────────────────────────────
  const uploadToGCP = async () => {
    const fileUploadData = {
      name: fileName,
      link: `https://storage.googleapis.com/${bucket}/${folder}/${fileName}`,
    };

    const fileStream = storage
      .bucket(bucket)
      .file(`${folder}/${fileName}`)
      .createWriteStream({ metadata: { cacheControl: "public, max-age=31536000" } });

    fileStream.on("error", (err) => {
      console.error(err);
      res.status(500).send({ error: "Server error" });
    });

    fileStream.on("finish", async () => {
      try {
        if (req.body.saveFileObject === "true") {
          const newFile = await File.create({ ...fileData, ...fileUploadData });
          res.status(200).send(newFile._id);
        } else {
          res.status(200).send(fileUploadData);
        }
      } catch (error) {
        console.error(error);
        res.status(500).send({ error: "Server error" });
      }
    });

    const readStream = fs.createReadStream(file.path);
    const fileSize = fs.statSync(file.path).size;
    let uploadedBytes = 0;

    readStream.on("data", (chunk) => {
      uploadedBytes += chunk.length;
      emitProgress(Math.round((uploadedBytes / fileSize) * 100));
    });

    readStream.on("end", () => {
      fs.unlink(file.path, (err) => { if (err) console.error(err); });
    });

    readStream.pipe(fileStream);
  };

  try {
    if (!isGCPConfigured()) {
      await saveLocally();
    } else if (notImage) {
      await uploadToGCP();
    } else {
      // Image optimization path
      const outputPath = path.join(uploadsDir("processed"), `${fileName}`);
      await sharp(inputPath).resize(parseInt(width)).toFormat("jpg").jpeg({ quality: 70 }).toFile(outputPath);
      fs.unlink(inputPath, (err) => { if (err) console.error(err); });
      await uploadToGCP();
    }
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).send({ error: "Upload failed" });
  }
});

// Serve locally stored files (used when GCP is not configured)
router.get(
  "/local/:filename",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const filename = req.params.filename;
    if (
      typeof filename !== "string" ||
      filename.includes("/") ||
      filename.includes("\\") ||
      filename.includes("..")
    ) {
      return res.status(400).send("Invalid filename");
    }
    const localDir = uploadsDir("local");
    const filePath = path.resolve(localDir, filename);
    if (!filePath.startsWith(path.resolve(localDir) + path.sep)) {
      return res.status(400).send("Invalid filename");
    }
    if (!fs.existsSync(filePath)) {
      return res.status(404).send("File not found");
    }
    res.sendFile(filePath);
  }
);

// const devBucket = storage.bucket(req.body.bucket);

router.delete(
  "/",
  passport.authenticate("jwt", { session: false }),
  (req, res) => {
    const { bucket, filePath } = req.query;

    async function deleteFile() {
      await storage.bucket(bucket).file(`${filePath}`).delete();

      console.log(`gs://lochere-377101/${`${filePath}`} deleted.`);
      return res.status(200).send();
    }

    async function checkIfExists() {
      await storage
        .bucket(bucket)
        .file(`${filePath}`)
        .exists(function (err, exists) {
          if (exists) {
            console.log(`${filePath} exists`);
            deleteFile().catch(console.error);
          } else {
            console.log(err);
            res.status(200).send();
          }
        });
    }
    checkIfExists().catch(console.error);
  }
);

module.exports = router;
