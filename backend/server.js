const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const Result = require('./models/Result');
const Question = require('./models/Question');
const Philosopher = require('./models/Philosopher');

const app = express();
const port = Number(process.env.PORT) || 5000;
const scoreDebugEnabled = process.env.SCORE_DEBUG === 'true' && process.env.NODE_ENV !== 'production';
const { rankProfiles } = require('./affinity');
const { questions: assessmentStatements, domains: assessmentDomains } = require('./assessment');
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json({ limit: '20kb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

app.get('/questions', async (_req, res) => {
  try {
    const questions = await Question.find({ order: { $lte: assessmentStatements.length } }).sort({ order: 1, _id: 1 }).lean();
    res.json(questions);
  } catch (_error) {
    res.status(503).json({ message: 'Questions are temporarily unavailable.' });
  }
});

app.get('/philosophers', async (_req, res) => {
  try {
    const philosophers = await Philosopher.find().select('name description tradition featuredWorks weights matchable supportedQuestions').sort({ name: 1 }).lean();
    res.json(philosophers);
  } catch (_error) {
    res.status(503).json({ message: 'Philosophers are temporarily unavailable.' });
  }
});

app.post('/submit', async (req, res) => {
  const attemptId = new Date().toISOString();
  try {
    const { answers, statements } = req.body || {};
    if (!Array.isArray(answers) || answers.length < 1 || answers.some((answer) => answer !== null && (!Number.isInteger(answer) || answer < 1 || answer > 5))) {
      scoreDebugLog(attemptId, 'Rejected submission: answers must be integers from 1 to 5 or null.');
      return res.status(400).json({ message: 'Provide answers from 1 to 5, or null for skipped questions.' });
    }
    scoreDebugLog(attemptId, 'Submission received', { answerCount: answers.length, answers });

    const [questions, philosophers] = await Promise.all([
      Question.find({ order: { $lte: assessmentStatements.length } }).sort({ order: 1, _id: 1 }).lean(),
      Philosopher.find().lean(),
    ]);
    if (questions.length !== answers.length || questions.length !== assessmentStatements.length
      || questions.some((question, index) => question.order !== index + 1 || question.text !== assessmentStatements[index])
      || (statements !== undefined && (!Array.isArray(statements) || statements.length !== questions.length
        || statements.some((statement, index) => statement !== questions[index].text)))) {
      scoreDebugLog(attemptId, 'Rejected submission: submitted or stored questions do not match the active assessment.', { answerCount: answers.length, questionCount: questions.length });
      return res.status(409).json({ message: 'The question set does not match this assessment.' });
    }
    const scoringQuestions = questions.map((question, index) => ({
      text: question.text,
      domain: assessmentDomains[index],
    }));
    const scores = rankProfiles(answers, philosophers, scoringQuestions);
    scoreDebugLog(attemptId, 'Final ranking and scoring evidence', scores);

    await new Result({ answers, scores }).save();
    scoreDebugLog(attemptId, 'Saved result record.');
    return res.json(scores);
  } catch (_error) {
    if (scoreDebugEnabled) console.error(`[score-debug ${attemptId}] Submission calculation failed:`, _error);
    return res.status(503).json({ message: 'Could not process your answers. Please try again.' });
  }
});

function scoreDebugLog(attemptId, message, details) {
  if (!scoreDebugEnabled) return;
  if (details === undefined) console.log(`[score-debug ${attemptId}] ${message}`);
  else console.log(`[score-debug ${attemptId}] ${message}\n${JSON.stringify(details, null, 2)}`);
}

async function start() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required. Add it to backend/.env.');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
  app.listen(port, () => console.log(`Socratic Spectrum API listening on port ${port}`));
}

start().catch((error) => {
  console.error(`Could not start API: ${error.message}`);
  process.exit(1);
});
