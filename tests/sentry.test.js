// utils/sentry has the same "optional dep, env-driven" shape as redis.
// Verify it stays a no-op when SENTRY_DSN is unset, and that its
// public surface is callable in either state.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

delete process.env.SENTRY_DSN;

const sentryPath = require.resolve(
  path.resolve(__dirname, "..", "utils", "sentry")
);
delete require.cache[sentryPath];

const sentry = require(sentryPath);

test("sentry: is disabled when SENTRY_DSN is unset", () => {
  // init() was already called via require — should be a no-op.
  assert.equal(sentry.isEnabled(), false);
});

test("sentry: captureException is a safe no-op when disabled", () => {
  assert.doesNotThrow(() =>
    sentry.captureException(new Error("test"), { extra: "context" })
  );
});

test("sentry: captureMessage is a safe no-op when disabled", () => {
  assert.doesNotThrow(() =>
    sentry.captureMessage("just a probe", "info", { extra: "x" })
  );
});

test("sentry: requestContext middleware passes through when disabled", () => {
  const mw = sentry.requestContext();
  let called = false;
  mw({ id: "req-1", user: null }, {}, () => {
    called = true;
  });
  assert.equal(called, true);
});
