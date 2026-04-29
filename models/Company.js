const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const CompanySchema = new Schema({
  name: { type: String },
  logo: String,
  members: [
    {
      profileID: {
        type: Schema.Types.ObjectId,
        ref: "profiles",
      },
      status: String,
      active: Boolean,
      email: String,
      permission: {
        type: Schema.Types.ObjectId,
        ref: "permissions",
      },
      online: Boolean,
      socketId: String,
      role: {
        type: Schema.Types.ObjectId,
        ref: "permissions",
      },
    },
  ],
  email: String,
  website: String,
  address: String,
  city: String,
  country: Object,
  phone: Number,
  currency: String,
  postalCode: String,
  apt: String,
  state: Object,
  wordcount: Number,
  owner: {
    user: {
      type: Schema.Types.ObjectId,
      ref: "users",
    },
    profile: {
      type: Schema.Types.ObjectId,
      ref: "profile",
    },
  },
  stepperCompleted: {
    type: Boolean,
    default: false,
  },
  welcomeGift: {
    type: Boolean,
    default: false,
  },
  translationMemories: [
    {
      file: {
        type: Schema.Types.ObjectId,
        ref: "files",
      },
      data: Object,
    },
  ],
  glossaries: [
    {
      file: {
        type: Schema.Types.ObjectId,
        ref: "files",
      },
      data: Object,
    },
  ],
  shortID: Number,
  createdAt: Date,
  contactSalesForCustomPlan: {
    upgradeRequested: Boolean,
    createdAt: Date,
    requester: String,
    requesterProfile: {
      type: Schema.Types.ObjectId,
      ref: "profile",
    },
  },

  // Per-tenant configuration. Read by getLLMClient (LLM provider/model),
  // /translate_ai (default languages), and the auth flow (allowedDomains
  // for SSO auto-provisioning). Fall through to env-var defaults when a
  // field is unset.
  settings: {
    llmProvider: {
      type: String,
      enum: ["openai", "gemini"],
      // omit `default` so we can detect "tenant didn't pick" vs "tenant
      // picked the env default" — the helper falls through to env.
    },
    llmModel: String,
    defaultSourceLanguage: Object, // {_id, name, code}
    defaultTargetLanguages: [Object],
    branding: {
      logoUrl: String,
      primaryColor: String,
      // accentColor, faviconUrl... extend as needed.
    },
    // For SSO: emails matching these domains can auto-provision into
    // this tenant. Empty = sign-in-only (current behavior). Owners only.
    ssoAllowedDomains: [String],
    aiTranslateLimitPerHour: Number, // overrides global env cap
  },
});

module.exports = company = mongoose.model("companies", CompanySchema);
