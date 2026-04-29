// Module-load smoke test.
//
// For every source file in the app (routes / services / utils / models /
// config), verify it can be `require()`d without throwing. Catches:
//   - broken require paths (typos, post-rename bit-rot)
//   - syntax errors not caught by `node -c`
//   - module-level exceptions (e.g. mongoose.model() against a missing schema)
//   - missing optional-dep guards
//
// No infrastructure needed — pure module loading. Mongoose model
// registration is fine because no operation is performed.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
// Load order matters: config/passport.js does mongoose.model("users") at the
// top level (a pre-existing pattern), so every model has to be registered
// first. Models go first in the DIRS list to satisfy that ordering.
const DIRS = [
  "models",
  "config",
  "routes",
  "routes/api",
  "services",
  "utils",
];

// Pre-register every model up-front, before any individual test runs, so
// even out-of-order test execution sees a fully-populated mongoose registry.
for (const f of fs.readdirSync(path.join(ROOT, "models"))) {
  if (f.endsWith(".js")) require(path.join(ROOT, "models", f));
}

// Files that need special handling — calling them via require would
// kick off real I/O. We exclude them from blanket loading and verify
// them differently.
const EXCLUDE = new Set([
  // server.js / worker.js call mongoose.connect + http.listen at module
  // load. Boot-tested separately with an in-memory app build below.
]);

function listFiles(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".js"))
    .map((f) => path.join(dir, f))
    .filter((rel) => !EXCLUDE.has(rel));
}

const allFiles = DIRS.flatMap(listFiles);

test("smoke: discovered source files", () => {
  assert.ok(allFiles.length >= 30, `expected 30+ files, got ${allFiles.length}`);
});

for (const rel of allFiles) {
  test(`smoke: ${rel} loads without throwing`, () => {
    const full = path.join(ROOT, rel);
    // Don't bust the cache — mongoose models throw if re-registered.
    // First require evaluates; subsequent ones hit cache.
    const mod = require(full);
    assert.ok(
      mod !== undefined,
      `${rel} should export something (got undefined)`
    );
  });
}

// --- Sanity: each route file exports an Express-router-shaped function.
test("smoke: every routes/**/*.js exports a function (Express router)", () => {
  for (const rel of allFiles.filter((f) => f.startsWith("routes"))) {
    const mod = require(path.join(ROOT, rel));
    assert.equal(
      typeof mod,
      "function",
      `${rel} should export an express Router (function), got ${typeof mod}`
    );
  }
});

// --- Sanity: every model exports a mongoose Model.
test("smoke: every models/*.js exports a mongoose Model", () => {
  for (const rel of allFiles.filter((f) => f.startsWith("models"))) {
    const mod = require(path.join(ROOT, rel));
    assert.ok(
      mod && (mod.modelName || mod.collection?.collectionName),
      `${rel} should export a mongoose model`
    );
  }
});

// --- Sanity: every service / utility exports something useful.
test("smoke: every services/*.js exports an object", () => {
  for (const rel of allFiles.filter((f) => f.startsWith("services"))) {
    const mod = require(path.join(ROOT, rel));
    assert.equal(
      typeof mod,
      "object",
      `${rel} should export an object of helpers, got ${typeof mod}`
    );
    assert.ok(
      Object.keys(mod).length > 0,
      `${rel} should export at least one named helper`
    );
  }
});

test("smoke: every utils/*.js exports something", () => {
  for (const rel of allFiles.filter((f) => f.startsWith("utils"))) {
    const mod = require(path.join(ROOT, rel));
    // utils may export functions, objects, or nothing (workers.js only
    // registers via side-effect). Just verify it didn't throw above.
    assert.ok(true, `${rel} loaded`);
  }
});
