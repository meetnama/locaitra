const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const PermissionSchema = new Schema({
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  profile: {
    type: Schema.Types.ObjectId,
    ref: "profiles",
  },
  Projects: {
    canView: String,
    canEdit: Boolean,
    canDelete: Boolean,
  },
  Assignments: {
    canView: String,
    canEdit: Boolean,
    canDelete: Boolean,
  },
  Payments: {
    canView: String,
    canEdit: Boolean,
    canDelete: Boolean,
  },
  Members: {
    canView: String,
    canEdit: Boolean,
    canDelete: Boolean,
  },
  isAdmin: Boolean,
  isPMHead: Boolean,
  role: String,
});

PermissionSchema.index({ company: 1 });
PermissionSchema.index({ profile: 1 });

module.exports = permission = mongoose.model("permissions", PermissionSchema);
