// Unit tests for utils/apiKey: key generation and hashing.
// Authentication middleware test would need a Mongo-backed fixture; the
// integration tests cover that.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const mongoose = require("mongoose");
mongoose.set("bufferTimeoutMS", 200);

const { hashKey, PREFIX } = require(
  path.resolve(__dirname, "..", "services", "api-keys")
);

test("generated key prefix is recognisable as a Locaitra API key", () => {
  assert.equal(PREFIX, "loca_");
});

test("hashKey is deterministic and 64-char hex (sha256)", () => {
  const h1 = hashKey("loca_abc123");
  const h2 = hashKey("loca_abc123");
  assert.equal(h1, h2);
  assert.match(h1, /^[a-f0-9]{64}$/);
});

test("hashKey differs for different inputs", () => {
  assert.notEqual(hashKey("loca_a"), hashKey("loca_b"));
});
