// Lightweight set of security headers (no helmet dependency).
// Tuned for an Express + Vite React app that talks to GCS and Smartcat.

function securityHeaders() {
  return function securityHeadersMiddleware(req, res, next) {
    // Don't sniff content types
    res.setHeader("X-Content-Type-Options", "nosniff");

    // Disallow embedding our app in iframes
    res.setHeader("X-Frame-Options", "DENY");

    // Don't leak our paths in the Referer
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

    // Disable unwanted features
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()"
    );

    // Cross-origin isolation defaults — relaxed enough for current GCS/Smartcat uses
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-site");
    res.setHeader("X-DNS-Prefetch-Control", "off");

    // HSTS only when served over HTTPS (production)
    if (process.env.NODE_ENV === "production") {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains"
      );
    }

    // CSP — the React/Vite client lives on a different origin in dev (5173 → 5005)
    // so the API's own CSP only matters for direct-rendered pages (404 / error fallbacks).
    // Keep it strict for the API surface; the static client build inherits its own CSP via index.html.
    if (!req.path.startsWith("/api/")) {
      res.setHeader(
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "img-src 'self' data: https://storage.googleapis.com",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "connect-src 'self' https://smartcat.com https://generativelanguage.googleapis.com https://api.openai.com",
          "frame-ancestors 'none'",
        ].join("; ")
      );
    }

    next();
  };
}

module.exports = { securityHeaders };
