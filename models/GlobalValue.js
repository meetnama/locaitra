const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const GlobalValueSchema = new Schema({
  type: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  paymentTerm: Number,
  description: String,
  enabled: {
    type: Boolean,
    default: true,
  },
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
});

module.exports = GlobalValue = mongoose.model(
  "globalvalues",
  GlobalValueSchema
);
