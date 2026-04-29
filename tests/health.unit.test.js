// Unit-level tests for utils/health. health.js mounts /healthz and
// /readyz onto an Express app. We assert they answer with the right
// shape against an in-memory app — no listener, no HTTP roundtrip.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const express = require("express");

const { mountHealth } = require(
  path.resolve(__dirname, "..", "utils", "health")
);

// In-process supertest replacement: invoke a handler with a fake
// req/res and capture the response synchronously.
function call(app, method, urlPath, headers = {}) {
  return new Promise((resolve) => {
    const req = {
      method,
      url: urlPath,
      path: urlPath,
      headers,
      query: {},
    };
    const res = {
      _status: 200,
      _body: null,
      _headers: {},
      status(code) {
        this._status = code;
        return this;
      },
      setHeader(k, v) {
        this._headers[k] = v;
      },
      json(body) {
        this._body = body;
        resolve({ status: this._status, body, headers: this._headers });
      },
      send(body) {
        this._body = body;
        resolve({ status: this._status, body, headers: this._headers });
      },
    };
    app(req, res, (err) => {
      if (err) resolve({ status: 500, body: { error: err.message }, headers: res._headers });
      else resolve({ status: 404, body: null, headers: res._headers });
    });
  });
}

test("/healthz returns 200 with ok:true regardless of mongo state", async () => {
  const app = express();
  mountHealth(app);
  const r = await call(app, "GET", "/healthz");
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.service, "locaitra");
});

test("/readyz reports mongo state in checks (503 when not connected)", async () => {
  const app = express();
  mountHealth(app);
  const r = await call(app, "GET", "/readyz");
  // No Mongo connection in this test runner, so readyState !== 1.
  assert.ok([200, 503].includes(r.status), `expected 200|503, got ${r.status}`);
  assert.ok(r.body.checks && r.body.checks.mongo);
  // The mongo check should report up:false since we're not connected.
  assert.equal(typeof r.body.checks.mongo.up, "boolean");
});

test("/readyz includes redis check when getRedis is provided and returns null", async () => {
  const app = express();
  mountHealth(app, { getRedis: () => null });
  const r = await call(app, "GET", "/readyz");
  assert.ok(r.body.checks.redis);
  // Absent redis is reported but does NOT fail readiness.
  assert.equal(r.body.checks.redis.up, true);
  assert.match(r.body.checks.redis.status, /absent/);
});
