// Unit tests for utils/taskWorkflow. Pure logic — no DB / server.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {
  ALLOWED,
  canTransition,
  statusName,
} = require(path.resolve(__dirname, "..", "services", "task-workflow"));

test("statusName: handles strings, {name}, {_id}, and missing", () => {
  assert.equal(statusName("InReview"), "InReview");
  assert.equal(statusName({ name: "Approved" }), "Approved");
  assert.equal(statusName({ _id: "Created" }), "Created");
  assert.equal(statusName(null), null);
  assert.equal(statusName(undefined), null);
});

test("ALLOWED matrix is consistent — every target is also a key", () => {
  const all = new Set(Object.keys(ALLOWED));
  for (const [from, tos] of Object.entries(ALLOWED)) {
    for (const to of tos) {
      assert.ok(
        all.has(to),
        `${from} can go to ${to}, but ${to} is not declared as a from-state`
      );
    }
  }
});

test("canTransition: legal forward path", () => {
  const r = canTransition({ name: "Created" }, "InTranslation");
  assert.equal(r.ok, true);
  assert.equal(r.from, "Created");
  assert.equal(r.to, "InTranslation");
});

test("canTransition: BackToTranslation rework path is allowed", () => {
  assert.equal(canTransition("InReview", "BackToTranslation").ok, true);
  assert.equal(canTransition("BackToTranslation", "InReview").ok, true);
});

test("canTransition: rejects illegal jumps", () => {
  // can't skip from Created straight to Delivered
  const r = canTransition("Created", "Delivered");
  assert.equal(r.ok, false);
  assert.match(r.reason, /cannot transition/);
});

test("canTransition: rejects unknown 'from' state", () => {
  const r = canTransition("Bogus", "InReview");
  assert.equal(r.ok, false);
  assert.match(r.reason, /unknown status/);
});

test("canTransition: rejects missing 'to'", () => {
  const r = canTransition("Created", undefined);
  assert.equal(r.ok, false);
  assert.match(r.reason, /missing target/);
});

test("Completed is terminal — no further transitions allowed", () => {
  assert.deepEqual(ALLOWED.Completed, []);
});

test("any non-terminal can move to Completed (back-compat with the AI flow)", () => {
  for (const [from, tos] of Object.entries(ALLOWED)) {
    if (from === "Completed") continue;
    assert.ok(
      tos.includes("Completed"),
      `${from} should be able to short-circuit to Completed`
    );
  }
});
