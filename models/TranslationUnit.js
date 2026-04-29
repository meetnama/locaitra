// Translation Memory unit — one record per (company, sourceLang, targetLang,
// sourceHash). Looked up before the LLM call so repeat content doesn't hit
// the model. Persisted after successful translations so the corpus grows.

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const TranslationUnitSchema = new Schema(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "companies",
      required: true,
    },
    sourceLang: { type: String, required: true },
    targetLang: { type: String, required: true },
    // sha256(source) — fixed length, indexable, faster than indexing the
    // whole source string and avoids index-key-too-long on long segments.
    sourceHash: { type: String, required: true, length: 64 },
    source: { type: String, required: true },
    target: { type: String, required: true },
    // Tokenised source — multi-key indexed for fuzzy candidate lookup.
    // Populated at persist time by services/translation-memory.tokenize.
    sourceTokens: { type: [String], index: true },
    hits: { type: Number, default: 1 },
    createdAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { collection: "translation_units", versionKey: false }
);

// Compound unique key — one TU per company/language/source.
TranslationUnitSchema.index(
  { company: 1, sourceLang: 1, targetLang: 1, sourceHash: 1 },
  { unique: true }
);

// Used by lookup batch and pruning.
TranslationUnitSchema.index({ company: 1, lastUsedAt: -1 });

module.exports =
  mongoose.models.TranslationUnit ||
  mongoose.model("TranslationUnit", TranslationUnitSchema);
