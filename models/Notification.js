const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const NotificationSchema = new Schema({
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    required: true,
  },
  to: {
    type: Schema.Types.ObjectId,
    ref: "profiles",
    required: true,
  },
  seen: {
    type: Boolean,
    default: false,
  },
  type: String,
  url: String,
  project: {
    type: Schema.Types.ObjectId,
    ref: "projects",
  },
});

NotificationSchema.index({ to: 1, seen: 1, _id: -1 });
NotificationSchema.index({ company: 1, _id: -1 });

module.exports = Notification = mongoose.model(
  "notifications",
  NotificationSchema
);
