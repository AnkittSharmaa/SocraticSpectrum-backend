const { Schema, model } = require('mongoose');

const PhilosopherSchema = new Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  tradition: { type: String, default: '' },
  matchable: { type: Boolean, default: true },
  // Legacy illustrative profile fields retained for existing API consumers.
  // Phase 1 scores use the versioned calibration catalog.
  supportedQuestions: {
    type: [Number],
    default: [],
    validate: arr => arr.every(question => Number.isInteger(question) && question >= 1 && question <= 30)
  },
  featuredWorks: [{
    title: { type: String, required: true },
    note: { type: String, default: '' }
  }],
  weights: {
    type: [Number],
    required: true,
    validate: arr => arr.length === 30 // one profile value for each assessment question
  }
});

module.exports = model('Philosopher', PhilosopherSchema);
