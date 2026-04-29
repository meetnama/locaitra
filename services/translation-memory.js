// Translation Memory: lookup + persist helpers for the LLM translation flow.
//
// Lookup is exact-match by sha256(source). Fuzzy / leverage matching is a
// real TM feature but bigger; this gets the cost-saver running today.
//
// Wired into translateSourceArray via opts.company. If company is omitted,
// TM is silently skipped — the function still works as before.

const crypto = require("crypto");
const TranslationUnit = require("../models/TranslationUnit");
const { logger } = require("../utils/log");

function hashSource(source) {
  return crypto
    .createHash("sha256")
    .update(typeof source === "string" ? source : "")
    .digest("hex");
}

// Lowercase, strip punctuation, split on whitespace, dedup. Used for
// fuzzy candidate fetch + Jaccard scoring.
function tokenize(source) {
  if (typeof source !== "string" || source.length === 0) return [];
  const words = source
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0);
  return Array.from(new Set(words));
}

function jaccard(aTokens, bTokens) {
  if (!aTokens.length && !bTokens.length) return 1;
  if (!aTokens.length || !bTokens.length) return 0;
  const a = new Set(aTokens);
  const b = new Set(bTokens);
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

// Fuzzy lookup: return up to `limit` TM rows whose source tokens
// overlap with the given source above `threshold` (0..1, default 0.75).
// Score by Jaccard similarity. Candidates are pre-filtered with $in on
// tokens so we don't scan the whole collection.
async function fuzzyLookup(
  company,
  sourceLang,
  targetLang,
  source,
  { threshold = 0.75, limit = 5, candidateLimit = 200 } = {}
) {
  if (!company || typeof source !== "string" || !source) return [];
  const tokens = tokenize(source);
  if (tokens.length === 0) return [];

  let candidates;
  try {
    candidates = await TranslationUnit.find({
      company,
      sourceLang,
      targetLang,
      sourceTokens: { $in: tokens },
    })
      .limit(candidateLimit)
      .lean()
      .exec();
  } catch (err) {
    logger.warn({ err: err.message }, "tm: fuzzy candidate fetch failed");
    return [];
  }

  const scored = [];
  for (const c of candidates) {
    const s = jaccard(tokens, c.sourceTokens || tokenize(c.source));
    if (s >= threshold) {
      scored.push({
        score: s,
        source: c.source,
        target: c.target,
        sourceLang: c.sourceLang,
        targetLang: c.targetLang,
        hits: c.hits,
        lastUsedAt: c.lastUsedAt,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// Returns:
//   { hits:   { [idx]: target },
//     misses: [{ idx, source }] }
async function lookupTM(company, sourceLang, targetLang, sources) {
  const empty = {
    hits: {},
    misses: (sources || []).map((s, i) => ({ idx: i, source: s })),
  };
  if (!company || !Array.isArray(sources) || sources.length === 0) {
    return empty;
  }

  const hashes = sources.map((s) => hashSource(s));
  let found;
  try {
    found = await TranslationUnit.find({
      company,
      sourceLang,
      targetLang,
      sourceHash: { $in: hashes },
    })
      .lean()
      .exec();
  } catch (err) {
    logger.warn({ err: err.message }, "tm: lookup failed; skipping TM");
    return empty;
  }

  const byHash = new Map(found.map((tu) => [tu.sourceHash, tu.target]));
  const hits = {};
  const misses = [];
  const matchedHashes = [];
  for (let i = 0; i < sources.length; i++) {
    const h = hashes[i];
    const target = byHash.get(h);
    if (target !== undefined) {
      hits[i] = target;
      matchedHashes.push(h);
    } else {
      misses.push({ idx: i, source: sources[i] });
    }
  }

  // Bump usage stats fire-and-forget — never block the request.
  if (matchedHashes.length > 0) {
    TranslationUnit.updateMany(
      {
        company,
        sourceLang,
        targetLang,
        sourceHash: { $in: matchedHashes },
      },
      { $set: { lastUsedAt: new Date() }, $inc: { hits: 1 } }
    )
      .exec()
      .catch((err) =>
        logger.warn({ err: err.message }, "tm: lastUsedAt update failed")
      );
  }

  return { hits, misses };
}

// pairs: [{ source, target }]. Upserts (insert-if-new); existing entries
// just get lastUsedAt bumped.
async function persistTM(company, sourceLang, targetLang, pairs) {
  if (!company || !Array.isArray(pairs) || pairs.length === 0) return 0;

  const ops = pairs
    .filter(
      (p) =>
        p &&
        typeof p.source === "string" &&
        p.source.length > 0 &&
        typeof p.target === "string" &&
        p.target.length > 0
    )
    .map((p) => {
      const sourceHash = hashSource(p.source);
      return {
        updateOne: {
          filter: { company, sourceLang, targetLang, sourceHash },
          update: {
            $setOnInsert: {
              company,
              sourceLang,
              targetLang,
              sourceHash,
              source: p.source,
              target: p.target,
              sourceTokens: tokenize(p.source),
              hits: 1,
              createdAt: new Date(),
            },
            $set: { lastUsedAt: new Date() },
          },
          upsert: true,
        },
      };
    });

  if (ops.length === 0) return 0;

  try {
    const res = await TranslationUnit.bulkWrite(ops, { ordered: false });
    return res.upsertedCount || 0;
  } catch (err) {
    logger.warn({ err: err.message }, "tm: persist failed");
    return 0;
  }
}

module.exports = {
  lookupTM,
  persistTM,
  hashSource,
  tokenize,
  jaccard,
  fuzzyLookup,
};
