const { Schema, model } = require('mongoose');

const QuestionSchema = new Schema({
  text: {
    type: String,
    required: true,
    trim: true
  },
  order: { type: Number, index: true },
  domain: { type: String, enum: ['worldview', 'ethics', 'publicLife'] }
});

module.exports = model('Question', QuestionSchema);
