// Unit tests for utils/mfa. Verifies TOTP roundtrip + backup code
// hashing without leaving the process. No server / DB required.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const mfa = require(path.resolve(__dirname, "..", "utils", "mfa"));

test("isAvailable returns true when speakeasy + qrcode are installed", () => {
  assert.equal(mfa.isAvailable(), true);
});

test("createSecret returns base32 secret + otpauth URL + QR data URL", async () => {
  const s = await mfa.createSecret({ accountLabel: "test@example.com" });
  assert.equal(typeof s.base32, "string");
  assert.ok(s.base32.length > 0);
  // speakeasy URL-encodes the label separator and the email, which is
  // RFC-correct. Just spot-check the prefix + that our label round-trips.
  assert.match(s.otpauthUrl, /^otpauth:\/\/totp\/Locaitra(%3A|:)test/);
  assert.match(s.otpauthUrl, /secret=/);
  assert.match(s.qrDataUrl, /^data:image\/png;base64,/);
});

test("verifyToken accepts a fresh token from the same secret", async () => {
  const speakeasy = require("speakeasy");
  const s = await mfa.createSecret({ accountLabel: "x" });
  const token = speakeasy.totp({ secret: s.base32, encoding: "base32" });
  assert.equal(mfa.verifyToken(s.base32, token), true);
});

test("verifyToken rejects a wrong token", async () => {
  const s = await mfa.createSecret({ accountLabel: "x" });
  assert.equal(mfa.verifyToken(s.base32, "000000"), false);
});

test("verifyToken returns false on missing inputs", () => {
  assert.equal(mfa.verifyToken(null, "123456"), false);
  assert.equal(mfa.verifyToken("KRSXG5BAINUE2", null), false);
  assert.equal(mfa.verifyToken("", ""), false);
});

test("generateBackupCodes: 10 plaintext + 10 bcrypt hashes", async () => {
  const { plain, hashed } = await mfa.generateBackupCodes(10);
  assert.equal(plain.length, 10);
  assert.equal(hashed.length, 10);
  // formatted as XXXXX-XXXXX
  for (const code of plain) assert.match(code, /^[a-f0-9]{5}-[a-f0-9]{5}$/);
  // bcrypt hashes start with $2
  for (const h of hashed) assert.match(h, /^\$2[aby]\$/);
});

test("findBackupCodeIndex: matches an issued code, returns -1 for unknown", async () => {
  const { plain, hashed } = await mfa.generateBackupCodes(5);
  const idx = await mfa.findBackupCodeIndex(plain[2], hashed);
  assert.equal(idx, 2);
  const miss = await mfa.findBackupCodeIndex("00000-00000", hashed);
  assert.equal(miss, -1);
});

test("findBackupCodeIndex returns -1 for empty input", async () => {
  const { hashed } = await mfa.generateBackupCodes(2);
  assert.equal(await mfa.findBackupCodeIndex("", hashed), -1);
  assert.equal(await mfa.findBackupCodeIndex(null, hashed), -1);
  assert.equal(await mfa.findBackupCodeIndex("anything", []), -1);
});
