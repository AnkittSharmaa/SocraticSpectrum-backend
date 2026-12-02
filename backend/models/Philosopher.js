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
  // 1-based assessment question numbers with a defensible connection to this
  // thinker's own work. Weights for all other questions are ignored.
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
