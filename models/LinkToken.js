const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const LinkTokenSchema = new Schema({
  token: {
    type: String,
    required: true,
  },
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  inviteeEmail: String,
  createdAt: {
    type: Date,
    expires: 86400,
  },
  added: {
    type: Date,
    default: new Date().toISOString(),
  },
});

LinkTokenSchema.index({ lastModifiedDate: 1 }, { expireAfterSeconds: 86400 });
LinkTokenSchema.index({ token: 1 }, { unique: true });
LinkTokenSchema.index({ inviteeEmail: 1 });

module.exports = LinkToken = mongoose.model("linktokens", LinkTokenSchema);
