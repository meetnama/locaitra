const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// create schema
const InvoiceSchema = new Schema({
  company: {
    type: Schema.Types.ObjectId,
    ref: "companies",
    required: true,
  },
  project: {
    type: Schema.Types.ObjectId,
    ref: "projects",
    required: true,
  },
  assignment: {
    type: Schema.Types.ObjectId,
    ref: "assignments",
    required: true,
  },
  amount: Number,
  status: String,
  reference: String,
  items: [
    {
      service: String,
      quantity: Number,
      rate: Number,
      source: Object,
      target: Object,
    },
  ],
  createdAt: Date,
  issuedAt: Date,
});

InvoiceSchema.index({ company: 1, status: 1 });
InvoiceSchema.index({ project: 1 });
InvoiceSchema.index({ assignment: 1 });

module.exports = Invoice = mongoose.model("invoices", InvoiceSchema);
