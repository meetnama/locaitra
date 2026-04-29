// utils/redis-client should fall through to null whenever REDIS_URL is
// unset, regardless of whether ioredis is installed. The fallback is
// the contract that lets dev / CI run without Redis.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

// Force the no-Redis branch.
delete process.env.REDIS_URL;

// redis-client memoises its `attempted` flag the first time getRedis()
// runs. Bust the require cache so a fresh module instance honours the
// env we just cleared.
const modulePath = require.resolve(
  path.resolve(__dirname, "..", "utils", "redis-client")
);
delete require.cache[modulePath];

const { getRedis, disconnect } = require(modulePath);

test("getRedis returns null when REDIS_URL is unset", () => {
  const client = getRedis();
  assert.equal(client, null);
});

test("getRedis is idempotent: second call also returns null without re-attempting", () => {
  const a = getRedis();
  const b = getRedis();
  assert.equal(a, null);
  assert.equal(b, null);
});

test("disconnect() is safe to call when no client was ever opened", async () => {
  await assert.doesNotReject(() => disconnect());
});
