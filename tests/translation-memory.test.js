// Unit tests for utils/translationMemory pure helpers (tokenize +
// jaccard + hashSource). Lookup/persist/fuzzy require a Mongo fixture
// and are covered separately.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const mongoose = require("mongoose");
mongoose.set("bufferTimeoutMS", 200);

const {
  hashSource,
  tokenize,
  jaccard,
} = require(path.resolve(__dirname, "..", "services", "translation-memory"));

test("hashSource: deterministic 64-char hex", () => {
  const a = hashSource("Click here to continue");
  const b = hashSource("Click here to continue");
  assert.equal(a, b);
  assert.match(a, /^[a-f0-9]{64}$/);
});

test("hashSource: handles empty / non-string", () => {
  const a = hashSource("");
  const b = hashSource(null);
  const c = hashSource(undefined);
  // empty / non-strings collapse to the sha256 of the empty string.
  assert.equal(a, b);
  assert.equal(b, c);
  assert.equal(
    a,
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  );
});

test("tokenize: lowercases, strips punctuation, splits on whitespace, dedups", () => {
  const tokens = tokenize("Hello, world! Hello again.");
  assert.deepEqual([...tokens].sort(), ["again", "hello", "world"]);
});

test("tokenize: handles empty / non-string", () => {
  assert.deepEqual(tokenize(""), []);
  assert.deepEqual(tokenize(null), []);
  assert.deepEqual(tokenize(undefined), []);
});

test("tokenize: keeps Unicode letters and digits (i18n-friendly)", () => {
  const tokens = tokenize("Café 123 — São Paulo");
  // order may vary because of dedup-via-Set; compare as sets
  const set = new Set(tokens);
  assert.ok(set.has("café"));
  assert.ok(set.has("123"));
  assert.ok(set.has("são"));
  assert.ok(set.has("paulo"));
});

test("jaccard: identical sets = 1, disjoint = 0", () => {
  assert.equal(jaccard(["a", "b"], ["a", "b"]), 1);
  assert.equal(jaccard(["a"], ["b"]), 0);
});

test("jaccard: partial overlap is correctly scored", () => {
  // {a,b,c} ∩ {b,c,d} = {b,c}; union = {a,b,c,d}; 2/4 = 0.5
  assert.equal(jaccard(["a", "b", "c"], ["b", "c", "d"]), 0.5);
});

test("jaccard: empty sets handled gracefully", () => {
  assert.equal(jaccard([], []), 1); // both empty -> identical
  assert.equal(jaccard(["a"], []), 0);
  assert.equal(jaccard([], ["a"]), 0);
});
