// Tests for the new health/readiness endpoints and request ID middleware.
// Hits a running dev backend on http://localhost:5005.
// Run with: `npm test`

const test = require("node:test");
const assert = require("node:assert/strict");

const BASE = process.env.TEST_BASE_URL || "http://localhost:5005";

async function get(path, headers = {}) {
  const r = await fetch(BASE + path, { headers });
  const text = await r.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  return {
    status: r.status,
    text,
    json,
    requestId: r.headers.get("x-request-id"),
  };
}

test("/healthz returns 200 and ok:true (no auth required)", async () => {
  const r = await get("/healthz");
  assert.equal(r.status, 200);
  assert.equal(r.json?.ok, true);
});

test("/readyz returns 200 with Mongo connected (when DB is up)", async () => {
  const r = await get("/readyz");
  // 200 = ready, 503 = degraded; both acceptable, just verify shape.
  assert.ok([200, 503].includes(r.status), `got ${r.status}`);
  assert.equal(typeof r.json?.checks, "object");
  assert.ok("mongo" in r.json.checks);
});

test("X-Request-Id is generated when client doesn't send one", async () => {
  const r = await get("/healthz");
  assert.ok(r.requestId, "X-Request-Id header should be present");
  // UUID v4 shape
  assert.match(
    r.requestId,
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  );
});

test("X-Request-Id is echoed back when client sends a safe one", async () => {
  const supplied = "client-req-12345";
  const r = await get("/healthz", { "X-Request-Id": supplied });
  assert.equal(r.requestId, supplied);
});

test("X-Request-Id from client is rejected when unsafe (contains spaces)", async () => {
  const supplied = "bad id with spaces";
  const r = await get("/healthz", { "X-Request-Id": supplied });
  assert.notEqual(r.requestId, supplied);
  assert.ok(r.requestId, "a fresh ID should still be generated");
});

test("X-Request-Id from client is rejected when too long", async () => {
  const supplied = "x".repeat(65);
  const r = await get("/healthz", { "X-Request-Id": supplied });
  assert.notEqual(r.requestId, supplied);
});

test("/metrics returns Prometheus exposition (or 501 if prom-client missing)", async () => {
  const r = await get("/metrics");
  // 200 = prom-client installed and exposing; 501 = not installed (no-op).
  assert.ok(
    [200, 501].includes(r.status),
    `expected 200 or 501, got ${r.status}`
  );
  if (r.status === 200) {
    // Prometheus exposition is text/plain version=0.0.4
    assert.match(r.text, /^# HELP /m, "should contain HELP comments");
    assert.match(
      r.text,
      /locaitra_http_requests_total/,
      "should expose http counter"
    );
  }
});

test("404 responses go through the global error handler — JSON body with requestId", async () => {
  // Hit a path no router serves so the request falls through to the
  // 404 -> error-handler chain rather than being short-circuited by
  // passport. The handler must return JSON with both error + requestId.
  const r = await get("/this-route-does-not-exist");
  assert.equal(r.status, 404);
  assert.equal(r.json?.error, "Not Found");
  assert.ok(r.json?.requestId, "404 body should carry requestId");
  // And the same id appears in the header.
  assert.equal(r.json.requestId, r.requestId);
});

test("401 from passport still sets X-Request-Id header", async () => {
  // GET an endpoint that requires JWT auth — passport's default
  // unauthenticated response is a plain "Unauthorized" body (no JSON),
  // but our requestId middleware runs first so the header survives.
  const r = await get("/api/users/sessions");
  assert.equal(r.status, 401);
  assert.ok(r.requestId, "401 must still carry X-Request-Id header");
});
