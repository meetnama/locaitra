const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const ProjectSchema = new Schema({
  name: {
    type: String,
    required: true,
  },
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  subject: {
    type: Schema.Types.ObjectId,
    ref: "globalvalues",
  },
  status: {
    type: Object,
    default: { name: "Created", _id: "Created" },
  },
  instructions: {
    type: String,
    default: "",
  },
  sourceLanguage: {
    type: Object,
    required: true,
  },
  targetLanguages: [
    {
      type: Object,
      required: true,
    },
  ],
  archived: Boolean,
  owner: { type: Schema.Types.ObjectId, ref: "profiles" },
  tasks: [
    {
      type: Schema.Types.ObjectId,
      ref: "tasks",
    },
  ],
  created: Date,
  assigned: Date,
  AITRAcompleted: Date,
  completed: Date,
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
  volume: Number,
  Matecat_project: Object,
  Smartcat_project: Object,
  externalTools: {
    smartcat: Boolean,
    matecat: Boolean,
  },
  service: String,
  translationMemories: [],
  assignment: {
    type: Schema.Types.ObjectId,
    ref: "assignments",
  },
  shortID: Number,
  deliveryTime: Number,
  history: {
    instructions: [{ text: String, added: Date }],
  },
  fullAIAdaptation: Boolean,
  requestedDTP: {
    type: Boolean,
    default: false,
  },
});

ProjectSchema.index({ company: 1, archived: 1, "status.name": 1 });
ProjectSchema.index({ assignment: 1 });
ProjectSchema.index({ owner: 1 });
ProjectSchema.index({ shortID: 1 });

module.exports = project = mongoose.model("projects", ProjectSchema);
