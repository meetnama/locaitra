// OpenAPI spec generation + Swagger UI mount.
//
// Lazy-requires swagger-jsdoc + swagger-ui-express so the app boots
// without them. Annotations are JSDoc-style `@openapi` comments above
// the route handlers; this scaffold has a base spec and documents the
// most important new endpoints. The rest can be annotated incrementally.

const path = require("path");
const { logger } = require("./log");

let swaggerJsdoc;
let swaggerUi;
try {
  swaggerJsdoc = require("swagger-jsdoc");
  swaggerUi = require("swagger-ui-express");
} catch (_) {
  swaggerJsdoc = null;
  swaggerUi = null;
}

function isAvailable() {
  return !!(swaggerJsdoc && swaggerUi);
}

function buildSpec() {
  if (!swaggerJsdoc) return null;

  const spec = swaggerJsdoc({
    definition: {
      openapi: "3.0.3",
      info: {
        title: "Locaitra API",
        version: "1.0.0-beta",
        description:
          "Locaitra translation management platform. Most write endpoints require an authenticated session cookie (`token`). Some endpoints accept a tenant API key (`Authorization: Bearer loca_*`). See the next-steps doc for which routes consume which.",
      },
      servers: [
        { url: "http://localhost:5005", description: "local dev" },
        { url: "https://api.locaitra.com", description: "production" },
      ],
      components: {
        securitySchemes: {
          sessionCookie: {
            type: "apiKey",
            in: "cookie",
            name: "token",
            description: "JWT session cookie set by /api/users/login",
          },
          apiKey: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "loca_<32hex>",
            description:
              "Tenant-scoped API key. Created via /api/apikeys. The plaintext is shown once at creation.",
          },
        },
        schemas: {
          Error: {
            type: "object",
            properties: {
              error: { type: "string" },
              requestId: { type: "string" },
            },
          },
          ApiKey: {
            type: "object",
            properties: {
              _id: { type: "string" },
              company: { type: "string" },
              label: { type: "string", nullable: true },
              scopes: { type: "array", items: { type: "string" } },
              createdAt: { type: "string", format: "date-time" },
              lastUsedAt: {
                type: "string",
                format: "date-time",
                nullable: true,
              },
              revokedAt: {
                type: "string",
                format: "date-time",
                nullable: true,
              },
            },
          },
          Session: {
            type: "object",
            properties: {
              _id: { type: "string" },
              user: { type: "string" },
              createdAt: { type: "string", format: "date-time" },
              lastSeenAt: { type: "string", format: "date-time" },
              expiresAt: { type: "string", format: "date-time" },
              ip: { type: "string", nullable: true },
              userAgent: { type: "string", nullable: true },
              revokedAt: {
                type: "string",
                format: "date-time",
                nullable: true,
              },
            },
          },
          TmFuzzyMatch: {
            type: "object",
            properties: {
              score: { type: "number", description: "Jaccard similarity 0..1" },
              source: { type: "string" },
              target: { type: "string" },
              sourceLang: { type: "string" },
              targetLang: { type: "string" },
              hits: { type: "integer" },
              lastUsedAt: { type: "string", format: "date-time" },
            },
          },
        },
      },
      // No global security — most routes are individually annotated.
    },
    apis: [
      // Glob over the route files. swagger-jsdoc's glob layer expects
      // POSIX-style separators even on Windows — using path.resolve()
      // alone produces `C:\...\routes\api\*.js`, which the glob matcher
      // silently misses. Replace backslashes with forward slashes so
      // the @openapi annotations are actually picked up.
      path.resolve(__dirname, "../routes/api/*.js").replace(/\\/g, "/"),
      path.resolve(__dirname, "../routes/auth.js").replace(/\\/g, "/"),
    ],
  });

  return spec;
}

function mountOpenAPI(app, opts = {}) {
  if (!isAvailable()) {
    app.get("/api/docs", (req, res) => {
      res
        .status(501)
        .type("text/plain")
        .send(
          "# swagger-jsdoc + swagger-ui-express not installed — run `npm install swagger-jsdoc swagger-ui-express` to enable /api/docs.\n"
        );
    });
    return;
  }

  let spec;
  try {
    spec = buildSpec();
  } catch (err) {
    logger.warn({ err: err.message }, "openapi: spec build failed");
    app.get("/api/docs", (req, res) =>
      res.status(500).type("text/plain").send("# spec build failed\n")
    );
    return;
  }

  // Raw spec for tools that prefer to fetch JSON.
  app.get("/api/docs.json", (req, res) => {
    res.status(200).json(spec);
  });

  // Interactive UI.
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: "Locaitra API docs",
      explorer: false,
    })
  );

  logger.info("openapi: mounted /api/docs and /api/docs.json");
}

module.exports = { mountOpenAPI, isAvailable, buildSpec };
