// Single source of truth for filesystem paths the app reads/writes.
// Routes used to embed `${__dirname}/uploads/...` everywhere — fragile,
// because moving the route file would break the path. Centralizing
// here decouples on-disk layout from source-tree layout.

const path = require("path");

// Repo root — utils/ sits directly under it.
const ROOT = path.resolve(__dirname, "..");

// `storage/` is a top-level data directory, gitignored. All user uploads
// and intermediate processing files live here.
const STORAGE = path.join(ROOT, "storage");
const UPLOADS = path.join(STORAGE, "uploads");

function uploadsDir(sub) {
  return sub ? path.join(UPLOADS, sub) : UPLOADS;
}

// Email templates — handlebars files used by services/email.js.
const EMAIL_TEMPLATES = path.join(ROOT, "templates", "email");

module.exports = {
  ROOT,
  STORAGE,
  UPLOADS,
  EMAIL_TEMPLATES,
  uploadsDir,
};
