const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const FileSchema = new Schema({
  createdAt: Date,
  uploader: {
    name: {
      first: String,
      last: String,
    },
    email: String,
    profile: {
      type: Schema.Types.ObjectId,
      ref: "profiles",
    },
  },
  name: String,
  size: Number,
  link: String,
  task: {
    type: Schema.Types.ObjectId,
    ref: "tasks",
  },
  project: {
    type: Schema.Types.ObjectId,
    ref: "projects",
  },
  comment: {
    type: Schema.Types.ObjectId,
    ref: "comments",
  },
});

module.exports = file = mongoose.model("files", FileSchema);
