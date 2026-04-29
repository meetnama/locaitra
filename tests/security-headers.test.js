// Unit tests for utils/security-headers. Pure middleware; no server / DB.
// Run with: `npm test`

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { securityHeaders } = require(
  path.resolve(__dirname, "..", "utils", "security-headers")
);

function fakeRes() {
  const headers = {};
  return {
    setHeader(k, v) {
      headers[k] = v;
    },
    getHeader(k) {
      return headers[k];
    },
    headers,
  };
}

function runMiddleware(reqPath, env = "development") {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = env;
  const req = { path: reqPath };
  const res = fakeRes();
  let nextCalled = false;
  securityHeaders()(req, res, () => {
    nextCalled = true;
  });
  process.env.NODE_ENV = prev;
  return { res, nextCalled };
}

test("calls next() and sets the always-on headers", () => {
  const { res, nextCalled } = runMiddleware("/");
  assert.equal(nextCalled, true);
  assert.equal(res.getHeader("X-Content-Type-Options"), "nosniff");
  assert.equal(res.getHeader("X-Frame-Options"), "DENY");
  assert.equal(
    res.getHeader("Referrer-Policy"),
    "strict-origin-when-cross-origin"
  );
  assert.equal(res.getHeader("X-DNS-Prefetch-Control"), "off");
  assert.equal(res.getHeader("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(res.getHeader("Cross-Origin-Resource-Policy"), "same-site");
});

test("Permissions-Policy disables camera/microphone/geolocation/payment", () => {
  const { res } = runMiddleware("/");
  const policy = res.getHeader("Permissions-Policy");
  assert.match(policy, /camera=\(\)/);
  assert.match(policy, /microphone=\(\)/);
  assert.match(policy, /geolocation=\(\)/);
  assert.match(policy, /payment=\(\)/);
});

test("CSP is set on non-/api paths (where the API renders HTML directly)", () => {
  const { res } = runMiddleware("/");
  const csp = res.getHeader("Content-Security-Policy");
  assert.ok(csp, "CSP header should be set on non-API path");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /img-src .*storage\.googleapis\.com/);
  assert.match(csp, /connect-src .*generativelanguage\.googleapis\.com/);
});

test("CSP is NOT set on /api paths (Vite app has its own CSP)", () => {
  const { res } = runMiddleware("/api/users/login");
  assert.equal(
    res.getHeader("Content-Security-Policy"),
    undefined,
    "CSP should be skipped for the API surface"
  );
});

test("HSTS only set when NODE_ENV=production", () => {
  const dev = runMiddleware("/", "development");
  assert.equal(dev.res.getHeader("Strict-Transport-Security"), undefined);

  const prod = runMiddleware("/", "production");
  const hsts = prod.res.getHeader("Strict-Transport-Security");
  assert.ok(hsts);
  assert.match(hsts, /max-age=\d+/);
  assert.match(hsts, /includeSubDomains/);
});
