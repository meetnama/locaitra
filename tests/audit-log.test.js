// Unit tests for utils/audit-log. The full audit() round-trip requires a
// running Mongo connection, so these tests focus on the boundary
// behaviours that don't need it: API surface and error-swallowing
// guarantees. Mongo-backed integration tests live in security.test.js.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const mongoose = require("mongoose");

// Without a live Mongo, mongoose buffers writes for 10s before erroring,
// which makes these tests glacial. Drop the buffer timeout to a small
// value so audit() resolves (with its swallowed error) quickly.
mongoose.set("bufferTimeoutMS", 200);

const { audit, AuditLog } = require(
  path.resolve(__dirname, "..", "utils", "audit-log")
);

test("module exports audit() function and AuditLog model", () => {
  assert.equal(typeof audit, "function");
  assert.ok(AuditLog, "AuditLog model should be exported");
  assert.equal(typeof AuditLog.create, "function");
});

test("audit() never throws on minimally-shaped req (resilient by design)", async () => {
  // No mongo connection in this test runner — audit() must swallow the
  // resulting connection error rather than break the calling route.
  await assert.doesNotReject(async () => {
    await audit({ headers: {}, body: {}, user: null }, "test.event", {
      target: { id: "abc" },
      outcome: "success",
    });
  });
});

test("audit() swallows missing fields without throwing", async () => {
  await assert.doesNotReject(async () => {
    await audit({}, "no.fields", {});
    await audit(null, "no.req"); // pathological but must not crash
    await audit(undefined, "undef.req", { meta: { x: 1 } });
  });
});

test("audit() accepts a req with x-forwarded-for and doesn't crash", async () => {
  await assert.doesNotReject(async () =>
    audit(
      {
        headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
        user: { _id: "u1", email: "a@b.com" },
        body: { email: "a@b.com" },
      },
      "login.success"
    )
  );
});

test("AuditLog schema has the expected fields", () => {
  const schema = AuditLog.schema;
  assert.ok(schema.path("type"), "type field exists");
  assert.equal(
    schema.path("type").options.required,
    true,
    "type is required"
  );
  assert.ok(schema.path("at"), "at field exists");
  assert.ok(schema.path("outcome"), "outcome field exists");
  // actor is a nested doc — sub-paths are addressable individually.
  assert.ok(schema.path("actor.userId"), "actor.userId field exists");
  assert.ok(schema.path("actor.email"), "actor.email field exists");
  assert.ok(schema.path("actor.ip"), "actor.ip field exists");
});

test("AuditLog uses the audit_logs collection (not pluralised default)", () => {
  // mongoose stores the configured collection on the schema's options.
  assert.equal(
    AuditLog.collection.collectionName,
    "audit_logs",
    "should write to audit_logs"
  );
});
