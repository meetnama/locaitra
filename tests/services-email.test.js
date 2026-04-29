// Surface tests for services/email. Doesn't actually send mail (would
// hit smtp / log via dev jsonTransport). Verifies API shape + that the
// dev fallback is preserved when EMAIL/PASSWORD env vars aren't set.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const { sendEmail, queueEmail } = require(
  path.resolve(__dirname, "..", "services", "email")
);

test("services/email exports sendEmail and queueEmail as functions", () => {
  assert.equal(typeof sendEmail, "function");
  assert.equal(typeof queueEmail, "function");
});

test("queueEmail returns a Promise (enqueue contract)", () => {
  const r = queueEmail({
    email: "x@example.com",
    emailSubject: "test",
    template: "welcome",
    data: { clientName: "Tester" },
  });
  // In inline mode the queue resolves to null after running the handler.
  assert.ok(r && typeof r.then === "function", "queueEmail should be thenable");
  // Don't await — the inline handler will try to actually run sendEmail
  // and hit the dev mailer. We only care that the call shape is valid.
});

test("sendEmail: dev fallback writes to jsonTransport when EMAIL/PASSWORD unset", async () => {
  // Clear env so the function takes the dev branch.
  const prevEmail = process.env.EMAIL;
  const prevPassword = process.env.PASSWORD;
  delete process.env.EMAIL;
  delete process.env.PASSWORD;
  try {
    const r = await sendEmail({
      email: "dev@example.com",
      name: { first: "Dev" },
      emailSubject: "dev test",
      template: "welcome",
      data: { clientName: "Dev", email: "noreply@locaitra.com" },
    });
    // The dev mailer resolves with { status, message }.
    assert.equal(r.status, 200);
    assert.equal(typeof r.message, "string");
  } finally {
    if (prevEmail !== undefined) process.env.EMAIL = prevEmail;
    if (prevPassword !== undefined) process.env.PASSWORD = prevPassword;
  }
});
