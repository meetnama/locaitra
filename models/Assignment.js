const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const AssignmentSchema = new Schema({
  project: {
    type: Schema.Types.ObjectId,
    ref: "projects",
  },
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
  },
  invoice: {
    type: Schema.Types.ObjectId,
    ref: "invoices",
  },
  assignee: {
    type: Schema.Types.ObjectId,
    ref: "profiles",
  },
  assignee2: {
    type: Schema.Types.ObjectId,
    ref: "profiles",
  },
  status: String,
  created: Date,
  shortID: Number,
});

AssignmentSchema.index({ company: 1, status: 1 });
AssignmentSchema.index({ assignee: 1 });
AssignmentSchema.index({ project: 1 });

module.exports = assignment = mongoose.model("assignments", AssignmentSchema);
