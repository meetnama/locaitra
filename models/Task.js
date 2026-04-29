const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const TaskSchema = new Schema({
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  name: {
    type: String,
  },
  project: {
    type: Schema.Types.ObjectId,
    ref: "projects",
    required: true,
  },
  status: {
    type: Object,
    default: { name: "Created", _id: "Created" },
  },
  quantity: Number,
  service: String,
  sourceLanguage: {
    type: Object,
    required: true,
  },
  targetLanguage: {
    type: Object,
    required: true,
  },
  sourceFiles: [
    {
      file: {
        type: Schema.Types.ObjectId,
        ref: "files",
      },
      versions: [
        {
          type: Schema.Types.ObjectId,
          ref: "files",
        },
      ],
    },
  ],
  targetFiles: [
    {
      file: {
        type: Schema.Types.ObjectId,
        ref: "files",
      },
      versions: [
        {
          type: Schema.Types.ObjectId,
          ref: "files",
        },
      ],
    },
  ],
  Matecat_job: Object,
  assignee: {
    type: Schema.Types.ObjectId,
    ref: "profiles",
  },
  supported: Boolean,
  wordcount: Number,

  // Reviewer / approver workflow audit trail. Appended by
  // services/task-workflow on every legal transition.
  statusHistory: [
    {
      from: String,
      to: String,
      at: { type: Date, default: Date.now },
      by: { type: Schema.Types.ObjectId, ref: "profiles" },
      note: String,
    },
  ],
});

TaskSchema.index({ project: 1 });
TaskSchema.index({ company: 1 });
TaskSchema.index({ assignee: 1 });

module.exports = task = mongoose.model("tasks", TaskSchema);
