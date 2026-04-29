// Unit tests for the queue's inline fallback (no Redis / no BullMQ).
// Verifies that registerWorker -> enqueue runs the handler in-process
// and that errors are captured rather than crashing the host.
//
// No server / DB required.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// Force inline mode for these tests by clearing REDIS_URL.
delete process.env.REDIS_URL;

const { enqueue, registerWorker, isBullmqMode } = require(
  path.resolve(__dirname, "..", "utils", "queue")
);

test("inline mode: BullMQ disabled when REDIS_URL is unset", () => {
  assert.equal(isBullmqMode(), false);
});

test("inline: registered worker runs when enqueued (awaitInline)", async () => {
  let received = null;
  registerWorker("test.echo", async (data) => {
    received = data;
  });
  await enqueue("test.echo", { hello: "world" }, { awaitInline: true });
  assert.deepEqual(received, { hello: "world" });
});

test("inline: enqueue without awaitInline returns null and runs in background", async () => {
  let count = 0;
  registerWorker("test.bg", async () => {
    count++;
  });
  const result = await enqueue("test.bg", {});
  assert.equal(result, null, "fire-and-forget enqueue resolves with null");
  // give microtask queue a tick to drain
  await new Promise((r) => setImmediate(r));
  assert.equal(count, 1);
});

test("inline: handler errors don't crash the host (fire-and-forget)", async () => {
  registerWorker("test.boom", async () => {
    throw new Error("boom");
  });
  // should not reject — error is captured by the queue
  await enqueue("test.boom", {});
  // give the rejection a tick
  await new Promise((r) => setImmediate(r));
  assert.ok(true, "process did not crash");
});

test("inline: handler errors propagate when awaitInline is true", async () => {
  registerWorker("test.boom2", async () => {
    throw new Error("boom2");
  });
  await assert.rejects(
    () => enqueue("test.boom2", {}, { awaitInline: true }),
    /boom2/
  );
});

test("inline: enqueue with no registered worker is dropped, not thrown", async () => {
  // No worker registered for this name.
  const r = await enqueue("test.unknown", { x: 1 });
  assert.equal(r, null);
});
