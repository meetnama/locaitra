const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const UserSchema = new Schema({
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
    unique: true,
    lowercase: true,
  },
  phone: String,
  password: {
    type: String,
  },
  photo: String,
  joinDate: Date,
  googleId: String,
  emailVerified: {
    type: Boolean,
    default: false,
  },
  token: String,
  country: {
    type: Object,
  },

  // 2FA / TOTP. Until mfaEnabled flips true, mfaSecret is the "pending"
  // secret returned by /2fa/enroll. /2fa/verify confirms it.
  // mfaBackupCodes are bcrypt-hashed; one-time use.
  mfaEnabled: { type: Boolean, default: false },
  mfaSecret: String,
  mfaBackupCodes: [String],
});

module.exports = User = mongoose.model("users", UserSchema);
