// Lightweight load test using Node's built-in fetch + Promise.all.
// Hits a few representative endpoints concurrently and prints a percentile
// summary. No external dependency.
//
// Run:  node tests/loadtest.js
//   or  TEST_BASE_URL=https://staging.example.com node tests/loadtest.js

const BASE = process.env.TEST_BASE_URL || "http://localhost:5005";
const QA_EMAIL = process.env.LOAD_EMAIL || "qa-admin-1@locaitra-test.com";
const QA_PASSWORD = process.env.LOAD_PASSWORD || "QaAdmin!2026";

const CONCURRENCY = parseInt(process.env.LOAD_CONCURRENCY || "20", 10);
const TOTAL = parseInt(process.env.LOAD_TOTAL || "200", 10);

async function login() {
  const r = await fetch(BASE + "/api/users/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: QA_EMAIL, password: QA_PASSWORD }),
  });
  if (r.status !== 200) {
    throw new Error(`login failed: ${r.status}`);
  }
  const setCookie = r.headers.get("set-cookie") || "";
  const m = setCookie.match(/token=[^;]+/);
  if (!m) throw new Error("no token cookie set");
  return m[0];
}

const SCENARIOS = [
  { name: "GET /api/companies/find", method: "GET", path: "/api/companies/find" },
  { name: "GET /api/projects/", method: "GET", path: "/api/projects/" },
  { name: "GET /api/companies/members", method: "GET", path: "/api/companies/members" },
  { name: "GET /api/notifications", method: "GET", path: "/api/notifications" },
];

function pickScenario(i) {
  return SCENARIOS[i % SCENARIOS.length];
}

async function runOne(cookie, scenario) {
  const start = process.hrtime.bigint();
  const r = await fetch(BASE + scenario.path, {
    method: scenario.method,
    headers: { cookie },
  });
  await r.arrayBuffer();
  const ns = Number(process.hrtime.bigint() - start);
  return { ms: ns / 1e6, status: r.status, scenario: scenario.name };
}

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const i = Math.min(arr.length - 1, Math.floor((p / 100) * arr.length));
  return arr.slice().sort((a, b) => a - b)[i];
}

async function worker(cookie, slot) {
  const slice = [];
  while (true) {
    const idx = next();
    if (idx >= TOTAL) return slice;
    slice.push(await runOne(cookie, pickScenario(idx)));
  }
}

let counter = 0;
function next() {
  return counter++;
}

(async () => {
  console.log(`Locaitra load test → ${BASE}`);
  console.log(`Total: ${TOTAL}, Concurrency: ${CONCURRENCY}`);
  const cookie = await login();
  console.log("login OK");

  const t0 = Date.now();
  const slices = await Promise.all(
    Array.from({ length: CONCURRENCY }, (_, i) => worker(cookie, i))
  );
  const all = slices.flat();
  const elapsed = (Date.now() - t0) / 1000;

  const byScenario = {};
  for (const r of all) {
    if (!byScenario[r.scenario])
      byScenario[r.scenario] = { ms: [], statuses: {} };
    byScenario[r.scenario].ms.push(r.ms);
    byScenario[r.scenario].statuses[r.status] =
      (byScenario[r.scenario].statuses[r.status] || 0) + 1;
  }

  console.log("\nResults:");
  console.log(
    `Total: ${all.length}, Wall: ${elapsed.toFixed(2)}s, RPS: ${(
      all.length / elapsed
    ).toFixed(1)}`
  );
  for (const [name, data] of Object.entries(byScenario)) {
    const ms = data.ms;
    const stats = {
      count: ms.length,
      p50: percentile(ms, 50).toFixed(1),
      p95: percentile(ms, 95).toFixed(1),
      p99: percentile(ms, 99).toFixed(1),
      max: Math.max(...ms).toFixed(1),
      statuses: data.statuses,
    };
    console.log(`  ${name}`);
    console.log(`    ${JSON.stringify(stats)}`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
