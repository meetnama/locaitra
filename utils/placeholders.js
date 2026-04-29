// Placeholder / tag protection for LLM translation.
//
// The LLM prompt asks the model to preserve markers, but models still
// occasionally drop or mangle them. We do deterministic mask -> translate ->
// restore around the LLM call:
//
//   mask("Click {g}here{/g} to continue")
//     -> { masked: "Click __PH_0__here__PH_1__ to continue",
//          tokens: ["{g}", "{/g}"] }
//
// After translation, restore() puts the original tokens back in their slots.
// If the LLM dropped a token (translated text doesn't contain __PH_n__), we
// flag ok=false so callers can fall back to the source string for that
// segment — it's better to ship un-translated than to ship corrupted markup.
//
// Patterns covered (in order — earlier wins):
//   - Locaitra paired markers: {g} / {/g}        (each marker masked
//     individually so the content between them is still translated)
//   - HTML/XML tags: <tag>, </tag>, <br/>        (content preserved)
//   - ICU placeholders: {name}, {0}, {0,plural,...}
//   - printf-style: %s, %d, %1$s, %.2f

const PATTERNS = [
  // Order matters. Locaitra-specific paired markers first so they don't
  // get swallowed by the more permissive ICU pattern.
  { name: "gOpen", re: /\{g\}/g },
  { name: "gClose", re: /\{\/g\}/g },
  // Self-closing & open/close HTML/XML tags. Conservative regex: must
  // start with a letter, may contain attributes but no nested angle brackets.
  { name: "tag", re: /<\/?[a-zA-Z][^<>]*?>/g },
  // ICU placeholders — atomic units. Matches {name}, {0}, {count, plural, ...}.
  { name: "icu", re: /\{[A-Za-z0-9_][A-Za-z0-9_,\s.\-]*\}/g },
  // printf-style: %s, %d, %1$s, %.2f, %-5s
  { name: "printf", re: /%(?:\d+\$)?[-+#0 ]?\d*(?:\.\d+)?[a-zA-Z]/g },
];

const TOKEN = (i) => `__PH_${i}__`;
const TOKEN_RE_TEMPLATE = (i) => new RegExp(`__PH_${i}__`, "g");

function mask(text) {
  if (typeof text !== "string" || text.length === 0) {
    return { masked: text, tokens: [] };
  }
  const tokens = [];
  let masked = text;
  for (const { re } of PATTERNS) {
    masked = masked.replace(re, (match) => {
      const idx = tokens.length;
      tokens.push(match);
      return TOKEN(idx);
    });
  }
  return { masked, tokens };
}

function restore(translated, tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return { restored: translated, ok: true };
  }
  if (typeof translated !== "string") {
    return { restored: translated, ok: false };
  }
  let restored = translated;
  let ok = true;
  for (let i = 0; i < tokens.length; i++) {
    const re = TOKEN_RE_TEMPLATE(i);
    if (!re.test(restored)) {
      ok = false;
      continue;
    }
    // Reset lastIndex; fresh regex per replacement to avoid global-state pitfalls.
    restored = restored.replace(TOKEN_RE_TEMPLATE(i), () => tokens[i]);
  }
  return { restored, ok };
}

// Bulk helpers for the typical "translate an array of segments" flow.
function maskAll(sources) {
  const masked = [];
  const tokenLists = [];
  for (const s of sources) {
    const m = mask(s);
    masked.push(m.masked);
    tokenLists.push(m.tokens);
  }
  return { masked, tokenLists };
}

function restoreAll(translatedArray, tokenLists, sources) {
  const out = [];
  const failures = []; // indexes where restoration failed
  for (let i = 0; i < translatedArray.length; i++) {
    const { restored, ok } = restore(translatedArray[i], tokenLists[i] || []);
    if (ok) {
      out.push(restored);
    } else {
      // Fall back to source: better untranslated than mangled tags.
      out.push(sources?.[i] ?? translatedArray[i]);
      failures.push(i);
    }
  }
  return { translations: out, failures };
}

module.exports = { mask, restore, maskAll, restoreAll, PATTERNS };
