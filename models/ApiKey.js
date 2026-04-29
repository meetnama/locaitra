// Tenant-scoped API keys. The server stores only sha256(secret); the
// raw key is shown to the user once at creation. Format: `loca_<32hex>`.
//
// Bearer auth via services/api-keys — alternative to JWT cookies for
// programmatic / integration usage.

const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const ApiKeySchema = new Schema(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "companies",
      required: true,
      index: true,
    },
    hash: { type: String, required: true, unique: true, length: 64 },
    label: String,
    scopes: [String], // e.g. ["projects:read", "translate:write"]
    createdBy: { type: Schema.Types.ObjectId, ref: "users" },
    createdAt: { type: Date, default: Date.now },
    lastUsedAt: Date,
    revokedAt: Date,
  },
  { collection: "api_keys", versionKey: false }
);

ApiKeySchema.index({ company: 1, revokedAt: 1, _id: -1 });

module.exports =
  mongoose.models.ApiKey || mongoose.model("ApiKey", ApiKeySchema);
