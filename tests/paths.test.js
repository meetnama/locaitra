// utils/paths centralises filesystem locations. Verifies the resolved
// paths land where the .gitignore + dir layout expects.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

const { ROOT, STORAGE, UPLOADS, EMAIL_TEMPLATES, uploadsDir } = require(
  path.resolve(__dirname, "..", "utils", "paths")
);

test("ROOT points at the repo root (where package.json lives)", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "package.json")));
});

test("UPLOADS is ROOT/storage/uploads", () => {
  assert.equal(UPLOADS, path.join(ROOT, "storage", "uploads"));
});

test("uploadsDir(sub) joins under UPLOADS", () => {
  assert.equal(uploadsDir("processing"), path.join(UPLOADS, "processing"));
  assert.equal(uploadsDir("local"), path.join(UPLOADS, "local"));
  assert.equal(uploadsDir(), UPLOADS);
});

test("EMAIL_TEMPLATES points at templates/email/", () => {
  assert.equal(EMAIL_TEMPLATES, path.join(ROOT, "templates", "email"));
  // The dir exists post-reorg and contains at least one .handlebars template.
  assert.ok(fs.existsSync(EMAIL_TEMPLATES));
  const files = fs.readdirSync(EMAIL_TEMPLATES).filter((f) => f.endsWith(".handlebars"));
  assert.ok(files.length > 0, "templates/email should contain handlebars files");
});

test("storage/uploads/{local,processed,processing} exist (post-reorg)", () => {
  for (const sub of ["local", "processed", "processing"]) {
    assert.ok(
      fs.existsSync(uploadsDir(sub)),
      `${sub}/ should exist (created during round-10 reorg)`
    );
  }
});
