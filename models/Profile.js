const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const ProfileSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "users",
  },
  name: {
    first: {
      type: String,
      required: true,
    },
    last: {
      type: String,
      required: true,
    },
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
  },
  photo: String,
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
  },
  busy: Boolean,
  blocked: {
    status: {
      type: Boolean,
      default: false,
    },
    reason: String,
  },
  lastSeen: Date,
});

ProfileSchema.index({ user: 1 }, { unique: true });
ProfileSchema.index({ company: 1 });
ProfileSchema.index({ email: 1 });

module.exports = Profile = mongoose.model("profiles", ProfileSchema);
