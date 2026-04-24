const mongoose = require('mongoose');

const conceptGraphSchema = new mongoose.Schema(
  {
    conceptId:     { type: String, required: true, unique: true, trim: true },
    prerequisites: { type: [String], default: [] },
    dependents:    { type: [String], default: [] },
  },
  { timestamps: true }
);

conceptGraphSchema.index({ conceptId: 1 }, { unique: true });

module.exports = mongoose.model('ConceptGraph', conceptGraphSchema, 'conceptgraph');