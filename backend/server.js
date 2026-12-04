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
const DEFAULT_DOMAINS = [
  'worldview', 'ethics', 'ethics', 'worldview', 'worldview', 'ethics', 'worldview', 'worldview', 'worldview', 'ethics',
  'ethics', 'ethics', 'worldview', 'ethics', 'worldview', 'publicLife', 'worldview', 'ethics', 'ethics', 'ethics',
  'publicLife', 'ethics', 'publicLife', 'publicLife', 'ethics', 'publicLife', 'worldview', 'worldview', 'publicLife', 'publicLife',
];
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json({ limit: '20kb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

app.get('/questions', async (_req, res) => {
  try {
    const questions = await Question.find({ order: { $lte: 30 } }).sort({ order: 1, _id: 1 }).lean();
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
    const { answers } = req.body || {};
    if (!Array.isArray(answers) || answers.length < 1 || answers.some((answer) => !Number.isInteger(answer) || answer < 1 || answer > 5)) {
      scoreDebugLog(attemptId, 'Rejected submission: answers must be integers from 1 to 5.');
      return res.status(400).json({ message: 'Please provide one or more answers, each from 1 to 5.' });
    }
    scoreDebugLog(attemptId, 'Submission received', { answerCount: answers.length, answers });

    const [questions, philosophers] = await Promise.all([
      Question.find({ order: { $lte: 30 } }).sort({ order: 1, _id: 1 }).lean(),
      Philosopher.find().lean(),
    ]);
    if (questions.length !== answers.length) {
      scoreDebugLog(attemptId, 'Rejected submission: answer count does not match the active question count.', { answerCount: answers.length, questionCount: questions.length });
      return res.status(409).json({ message: 'The question set does not match this assessment.' });
    }
    const domains = questions.map((question, index) => question.domain || DEFAULT_DOMAINS[index] || 'worldview');
    scoreDebugLog(attemptId, 'Question domains in this assessment', domains.reduce((counts, domain) => ({ ...counts, [domain]: (counts[domain] || 0) + 1 }), {}));
    const compatible = [];
    philosophers.forEach((philosopher) => {
      let skipReason = null;
      if (philosopher.matchable === false) skipReason = 'profile marked as library-only';
      else if (!Array.isArray(philosopher.weights) || philosopher.weights.length !== answers.length) skipReason = 'profile weight count does not match answers';
      else if (!Array.isArray(philosopher.supportedQuestions) || philosopher.supportedQuestions.length === 0) skipReason = 'no supported profile positions';
      if (skipReason) scoreDebugLog(attemptId, `Skipped ${philosopher.name}`, { reason: skipReason });
      else compatible.push(philosopher);
    });
    if (!compatible.length) {
      scoreDebugLog(attemptId, 'No compatible philosopher profiles were available.');
      return res.status(503).json({ message: 'No compatible philosopher profiles are available.' });
    }

    const calculated = compatible.map((philosopher) => {
      const breakdown = scoreProfileSimilarity(answers, philosopher.weights, philosopher.supportedQuestions, domains);
      scoreDebugLog(attemptId, `Calculation for ${philosopher.name}`, breakdown);
      return {
        name: philosopher.name,
        percent: breakdown.percent,
        supportedQuestionCount: breakdown.supportedQuestionCount,
        domainCount: breakdown.domainCount,
      };
    });
    const scores = calculated.filter((score) => {
      return score.supportedQuestionCount > 0;
    }).sort((a, b) => b.percent - a.percent);

    scoreDebugLog(attemptId, 'Final ranking', scores.map((score, index) => ({ rank: index + 1, ...score })));
    scoreDebugLog(attemptId, 'Top three shown by the website', scores.slice(0, 3).map(({ name, percent, supportedQuestionCount, domainCount }, index) => ({ rank: index + 1, name, percent, supportedQuestionCount, domainCount })));

    await new Result({ answers, scores }).save();
    scoreDebugLog(attemptId, 'Saved result record.');
    return res.json(scores);
  } catch (_error) {
    if (scoreDebugEnabled) console.error(`[score-debug ${attemptId}] Submission calculation failed:`, _error);
    return res.status(503).json({ message: 'Could not process your answers. Please try again.' });
  }
});

function scoreProfileSimilarity(answers, weights, supportedQuestions, domains) {
  const scoresByDomain = new Map();
  const supported = new Set(supportedQuestions);
  const questionBreakdown = [];
  answers.forEach((answer, index) => {
    if (!supported.has(index + 1)) return;
    const domain = domains[index];
    if (!scoresByDomain.has(domain)) scoresByDomain.set(domain, []);
    // A matching endpoint scores 1; the opposite endpoint scores 0.
    const difference = Math.abs(answer - weights[index]);
    const similarity = 1 - difference / 4;
    scoresByDomain.get(domain).push(similarity);
    questionBreakdown.push({
      question: index + 1,
      topic: domain,
      userAnswer: answer,
      profileWeight: weights[index],
      difference,
      similarityPercent: Math.round(similarity * 100),
    });
  });
  const domainBreakdown = [...scoresByDomain.entries()].map(([domain, scores]) => ({
    topic: domain,
    questionCount: scores.length,
    averagePercent: Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100),
  }));
  const totalDifference = questionBreakdown.reduce((sum, item) => sum + item.difference, 0);
  const includedQuestionNumbers = new Set(questionBreakdown.map(({ question }) => question));
  return {
    percent: questionBreakdown.length
      ? Math.round(100 * (1 - totalDifference / (4 * questionBreakdown.length)))
      : 0,
    supportedQuestionCount: includedQuestionNumbers.size,
    domainCount: domainBreakdown.length,
    skippedQuestions: answers.map((_answer, index) => {
      const question = index + 1;
      if (includedQuestionNumbers.has(question)) return null;
      const topic = domains[index];
      return { question, reason: supported.has(question) ? 'profile weight is not available' : 'no supported profile position' };
    }).filter(Boolean),
    domainBreakdown,
    questionBreakdown: questionBreakdown.filter(({ question }) => includedQuestionNumbers.has(question)),
  };
}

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
