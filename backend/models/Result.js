const { Schema, model } = require('mongoose');

const ResultSchema = new Schema({
  answers: {
    type: [Number],
    required: true,
    validate: arr => arr.length > 0 && arr.every(value => value === null || (Number.isInteger(value) && value >= 1 && value <= 5))
  },
  scores: [{
    name: { type: String, required: true },
    percent: { type: Number, required: true },
    rankingScore: Number,
    agreementPercent: Number,
    calibrationVersion: String,
    confidence: { type: String, enum: ['low', 'moderate'] },
    evidenceWeight: Number,
    evidenceCoverage: Number,
    disagreementShare: Number,
    sensitivityRange: { type: [Number], default: undefined },
    rank: Number,
    supportedQuestionCount: Number,
    domainCount: Number
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = model('Result', ResultSchema);
