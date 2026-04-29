// Verifies the OpenAPI spec builds cleanly and exposes the contract we
// committed to in earlier rounds. If a route file is renamed or moved
// the swagger-jsdoc glob will silently miss it; this test fails fast
// when the spec stops including documented endpoints.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const express = require("express");

const { isAvailable, buildSpec } = require(
  path.resolve(__dirname, "..", "utils", "openapi")
);

test("openapi: swagger-jsdoc + swagger-ui-express are installed", () => {
  assert.equal(isAvailable(), true);
});

test("openapi: spec lists all the new endpoints we annotated", () => {
  const spec = buildSpec();
  assert.ok(spec, "spec was built");
  assert.equal(spec.openapi, "3.0.3");
  assert.equal(spec.info.title, "Locaitra API");

  // The paths object must include every endpoint we annotated in round 9.
  const paths = spec.paths || {};
  const expected = [
    "/api/projects/tm/fuzzy_lookup",
    "/api/projects/translate_ai/queue",
    "/api/tasks/{id}/transition",
    "/api/apikeys",
  ];
  for (const p of expected) {
    assert.ok(paths[p], `expected ${p} in OpenAPI paths`);
  }

  // Common security schemes must be present.
  assert.ok(spec.components?.securitySchemes?.sessionCookie);
  assert.ok(spec.components?.securitySchemes?.apiKey);
});
