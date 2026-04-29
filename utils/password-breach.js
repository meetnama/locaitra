// Password breach check via the haveibeenpwned k-anonymity API.
// SHA-1 the password locally, send only the first 5 hex chars to HIBP,
// search the response for the remaining 35 chars. Plaintext never leaves
// the server.
//
// The check is best-effort: if HIBP is unreachable or slow, we let the
// caller proceed (fail open). Use the returned { breached, count }
// to decide whether to block / warn.

const crypto = require("crypto");
const { logger } = require("./log");

const HIBP_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 2500;

async function checkPasswordBreached(password) {
  if (typeof password !== "string" || password.length === 0) {
    return { breached: false, count: 0, checked: false };
  }
  // Bypass switch for offline/dev/testing.
  if (process.env.PASSWORD_BREACH_CHECK === "off") {
    return { breached: false, count: 0, checked: false };
  }

  const sha1 = crypto
    .createHash("sha1")
    .update(password, "utf8")
    .digest("hex")
    .toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(HIBP_URL + prefix, {
      headers: { "Add-Padding": "true", "User-Agent": "locaitra-breach-check" },
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) {
      logger.warn(
        { status: res.status },
        "password breach: HIBP returned non-200; failing open"
      );
      return { breached: false, count: 0, checked: false };
    }
    const text = await res.text();
    // Lines look like: "<35-hex-suffix>:<count>"
    for (const line of text.split("\n")) {
      const [hashSuffix, countStr] = line.trim().split(":");
      if (hashSuffix === suffix) {
        const count = parseInt(countStr, 10) || 0;
        return { breached: true, count, checked: true };
      }
    }
    return { breached: false, count: 0, checked: true };
  } catch (err) {
    clearTimeout(t);
    logger.warn(
      { err: err.message },
      "password breach: HIBP request failed; failing open"
    );
    return { breached: false, count: 0, checked: false };
  }
}

module.exports = { checkPasswordBreached };
