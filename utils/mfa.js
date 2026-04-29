// 2FA / TOTP helpers. Lazy-requires speakeasy + qrcode so the app
// boots without them (in which case 2FA endpoints will 503).
//
// Backup codes are bcrypt-hashed; consumed on use.

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { logger } = require("./log");

let speakeasy;
let qrcode;
try {
  speakeasy = require("speakeasy");
} catch (_) {
  speakeasy = null;
}
try {
  qrcode = require("qrcode");
} catch (_) {
  qrcode = null;
}

function isAvailable() {
  return !!(speakeasy && qrcode);
}

// Generate a fresh TOTP secret + the otpauth URL the authenticator app
// scans, plus a QR data URL we can embed in an <img>.
async function createSecret({ accountLabel, issuer = "Locaitra" }) {
  if (!isAvailable()) {
    throw new Error(
      "MFA libraries not installed (speakeasy + qrcode required)"
    );
  }
  const secret = speakeasy.generateSecret({
    length: 20,
    name: `${issuer}:${accountLabel}`,
    issuer,
  });
  const qrDataUrl = await qrcode.toDataURL(secret.otpauth_url);
  return {
    base32: secret.base32,
    otpauthUrl: secret.otpauth_url,
    qrDataUrl,
  };
}

function verifyToken(secretBase32, token) {
  if (!isAvailable() || !secretBase32 || !token) return false;
  return speakeasy.totp.verify({
    secret: secretBase32,
    encoding: "base32",
    token: String(token).replace(/\s+/g, ""),
    // window=1 accepts the current and one previous step (~30s tolerance)
    window: 1,
  });
}

// Generate N one-time backup codes (plain) and their bcrypt hashes.
// Caller stores the hashes; gives the plaintext codes to the user once.
async function generateBackupCodes(count = 10) {
  const plain = [];
  const hashed = [];
  for (let i = 0; i < count; i++) {
    const code = crypto.randomBytes(5).toString("hex"); // 10 hex chars
    const dashed = `${code.slice(0, 5)}-${code.slice(5)}`;
    plain.push(dashed);
    hashed.push(await bcrypt.hash(dashed, 8));
  }
  return { plain, hashed };
}

// Try to consume a backup code: returns the index of the matching hash,
// or -1. Caller is responsible for splicing it from the user's array.
async function findBackupCodeIndex(submitted, hashedList = []) {
  const cleaned = String(submitted || "").trim();
  if (!cleaned) return -1;
  for (let i = 0; i < hashedList.length; i++) {
    try {
      if (await bcrypt.compare(cleaned, hashedList[i])) return i;
    } catch (err) {
      logger.debug({ err: err.message }, "mfa: bcrypt.compare threw");
    }
  }
  return -1;
}

module.exports = {
  isAvailable,
  createSecret,
  verifyToken,
  generateBackupCodes,
  findBackupCodeIndex,
};
