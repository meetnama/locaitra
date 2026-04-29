// Unit tests for utils/placeholders. No running server / DB required.
// Run with: `npm test`

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { mask, restore, maskAll, restoreAll } = require(
  path.resolve(__dirname, "..", "utils", "placeholders")
);

test("mask: empty / non-string passes through with empty token list", () => {
  assert.deepEqual(mask(""), { masked: "", tokens: [] });
  assert.deepEqual(mask(null), { masked: null, tokens: [] });
  assert.deepEqual(mask(undefined), { masked: undefined, tokens: [] });
});

test("mask: no placeholders -> identical string, empty tokens", () => {
  const r = mask("Hello world");
  assert.equal(r.masked, "Hello world");
  assert.deepEqual(r.tokens, []);
});

test("mask: {g}...{/g} markers — content stays visible, markers tokenised", () => {
  const r = mask("Click {g}here{/g} to continue");
  assert.equal(r.masked, "Click __PH_0__here__PH_1__ to continue");
  assert.deepEqual(r.tokens, ["{g}", "{/g}"]);
});

test("mask: HTML / XML tags are tokenised, content remains translatable", () => {
  const r = mask("Press <b>OK</b> to <em>confirm</em>.");
  assert.equal(
    r.masked,
    "Press __PH_0__OK__PH_1__ to __PH_2__confirm__PH_3__."
  );
  assert.deepEqual(r.tokens, ["<b>", "</b>", "<em>", "</em>"]);
});

test("mask: ICU placeholders are atomic", () => {
  const r = mask("Hello, {name}! You have {count} messages.");
  assert.equal(r.masked, "Hello, __PH_0__! You have __PH_1__ messages.");
  assert.deepEqual(r.tokens, ["{name}", "{count}"]);
});

test("mask: printf placeholders", () => {
  const r = mask("Hello %s, you owe $%.2f after %d days.");
  assert.equal(
    r.masked,
    "Hello __PH_0__, you owe $__PH_1__ after __PH_2__ days."
  );
  assert.deepEqual(r.tokens, ["%s", "%.2f", "%d"]);
});

test("mask: mixed placeholders are tokenised in pattern order", () => {
  const r = mask("Hi {name}, click {g}<b>here</b>{/g} for %s.");
  // Order: gOpen, gClose run before tag/icu/printf passes.
  // After gOpen: "Hi {name}, click __PH_0__<b>here</b>{/g} for %s."
  // After gClose: "Hi {name}, click __PH_0__<b>here</b>__PH_1__ for %s."
  // After tag:    "Hi {name}, click __PH_0____PH_2__here__PH_3____PH_1__ for %s."
  // After icu:    "Hi __PH_4__, click __PH_0____PH_2__here__PH_3____PH_1__ for %s."
  // After printf: "Hi __PH_4__, click __PH_0____PH_2__here__PH_3____PH_1__ for __PH_5__."
  assert.equal(
    r.masked,
    "Hi __PH_4__, click __PH_0____PH_2__here__PH_3____PH_1__ for __PH_5__."
  );
  assert.deepEqual(r.tokens, ["{g}", "{/g}", "<b>", "</b>", "{name}", "%s"]);
});

test("restore: roundtrip preserves the original string when LLM returns identical masked output", () => {
  const original = "Click {g}here{/g} to continue";
  const { masked, tokens } = mask(original);
  // simulate a perfect LLM that didn't translate anything
  const r = restore(masked, tokens);
  assert.equal(r.ok, true);
  assert.equal(r.restored, original);
});

test("restore: typical happy path — content translated, tokens preserved", () => {
  const { masked, tokens } = mask("Click {g}here{/g} to continue");
  // simulate a French translation that kept tokens intact
  const fakeTranslated = "Cliquez __PH_0__ici__PH_1__ pour continuer";
  const r = restore(fakeTranslated, tokens);
  assert.equal(r.ok, true);
  assert.equal(r.restored, "Cliquez {g}ici{/g} pour continuer");
});

test("restore: ok=false when LLM dropped a token", () => {
  const { tokens } = mask("Hello {name}, you have {count} new messages.");
  // simulate a translation that lost __PH_1__ entirely
  const broken = "Bonjour __PH_0__, vous avez de nouveaux messages.";
  const r = restore(broken, tokens);
  assert.equal(r.ok, false);
  // __PH_0__ still got restored on a best-effort basis
  assert.match(r.restored, /\{name\}/);
});

test("restore: ok=false when LLM mangled a token by adding spaces", () => {
  const { tokens } = mask("Press <b>OK</b>");
  const broken = "Appuyez sur __ PH _0__OK__PH_1__"; // __PH_0__ split apart
  const r = restore(broken, tokens);
  assert.equal(r.ok, false);
});

test("maskAll/restoreAll: failure index list + source fallback", () => {
  const sources = [
    "Hello {name}",
    "Click {g}here{/g}",
    "Plain text",
  ];
  const { masked, tokenLists } = maskAll(sources);
  assert.equal(masked.length, 3);
  // simulate an LLM that mangled segment 1 only
  const fakeOut = [
    "Bonjour __PH_0__",                  // ok
    "Cliquez ici",                        // dropped both __PH_0__ __PH_1__
    "Texte brut",                         // ok (no tokens)
  ];
  const { translations, failures } = restoreAll(fakeOut, tokenLists, sources);
  assert.deepEqual(failures, [1]);
  assert.equal(translations[0], "Bonjour {name}");
  // segment 1 falls back to source
  assert.equal(translations[1], "Click {g}here{/g}");
  assert.equal(translations[2], "Texte brut");
});

test("mask is order-stable: same input produces same tokens", () => {
  const a = mask("Hi {name}, %s!");
  const b = mask("Hi {name}, %s!");
  assert.deepEqual(a.tokens, b.tokens);
  assert.equal(a.masked, b.masked);
});
