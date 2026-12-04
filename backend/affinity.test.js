const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { rankAssessment, rankProfiles, getPosition } = require('./affinity');
const calibration = require('./calibration.json');
const { questions: statements, domains } = require('./assessment');

const questions = statements.map((text, index) => ({ text, domain: domains[index], order: index + 1 }));
const source = fs.readFileSync(path.join(__dirname, 'seedPhilosophers.js'), 'utf8');
const profiles = Array.from(vm.runInNewContext(source.slice(source.indexOf('const questionDomains'), source.indexOf('async function seed()')) +
  source.slice(source.indexOf('  const documents ='), source.indexOf('  await Philosopher.bulkWrite')) + '\ndocuments'));
const all = (value) => Array(questions.length).fill(value);


test('calibration covers the seeded directory and gives every scored position traceable provenance', () => {
  const names = new Set(profiles.map(({ name }) => name));
  assert.equal(names.size, 32);
  assert.equal(Object.keys(calibration.profiles).length, 11);
  let scored = 0;
  for (const [name, positions] of Object.entries(calibration.profiles)) {
    assert.ok(names.has(name), name);
    let supported = 0;
    for (const [number, entry] of Object.entries(positions)) {
      assert.ok(questions[Number(number) - 1]);
      assert.ok(entry.rationale && entry.locator);
      const source = calibration.sources[entry.source];
      assert.ok(source.title && source.edition && new URL(source.url).protocol === 'https:');
      if (entry.status === 'ambiguous') {
        assert.equal(entry.position, null);
      } else {
        assert.ok(['direct', 'inferred'].includes(entry.status));
        assert.ok([1, 2, 4, 5].includes(entry.position));
        assert.ok(entry.relevance > 0 && entry.relevance <= 1);
        supported++;
      }
    }
    assert.ok(supported >= 2, name);
    scored += supported;
  }
  assert.equal(scored, 32);
  assert.deepEqual(getPosition('Aristotle', 1), { position: null, status: 'missing' });
  assert.equal(getPosition('Aristotle', 18).status, 'ambiguous');
  assert.equal(getPosition('toString', 1).status, 'missing');
  const contrasts = Object.entries(calibration.questions).filter(([, question]) => question.discrimination > 1);
  assert.deepEqual(contrasts.map(([number]) => number), ['22']);
  assert.ok(contrasts[0][1].rationale);
  assert.equal(getPosition('Immanuel Kant', 22).position, 1);
  assert.equal(getPosition('John Stuart Mill', 22).position, 5);
});

const rank = (answers, roster = profiles) => rankProfiles(answers, roster, questions);
const response = (entries) => questions.map((_, index) => entries[index + 1] ?? null);
const getScore = (answers, name) => rank(answers).find((profile) => profile.name === name);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} differs from ${expected}`);

test('shared normalization rewards wider agreement and preserves exact ties', () => {
  const shared = response({ 5: 5, 6: 5 });
  const tied = rank(shared);
  assert.deepEqual(tied.slice(0, 2).map(({ name, rank }) => [name, rank]), [['Epictetus', 1], ['Marcus Aurelius', 1]]);
  assert.equal(tied[0].agreementPercent, 100);
  assert.equal(tied[0].confidence, 'low');

  const broad = response({ 5: 5, 6: 5, 18: 5, 25: 5, 26: 5 });
  const epic = getScore(broad, 'Epictetus');
  const marcus = getScore(broad, 'Marcus Aurelius');
  assert.equal(epic.agreementPercent, 100);
  assert.equal(marcus.agreementPercent, 100);
  assert.ok(epic.rankingScore > marcus.rankingScore);
  assert.equal(epic.confidence, 'moderate');
  close((epic.rankingScore - 50) / epic.evidenceWeight, (marcus.rankingScore - 50) / marcus.evidenceWeight);
});

test('missing positions, neutral answers, skips and legacy vectors contribute no signal', () => {
  for (const value of [null, 3]) assert.deepEqual(rank(all(value)), []);
  assert.deepEqual(rank(response({ 5: 5 })), []);
  assert.deepEqual(rank(all(5), [{ name: 'Unknown', weights: all(5), supportedQuestions: [1, 2] }]), []);
  const original = getScore(response({ 5: 4, 25: 5 }), 'Aristotle');
  const withUnsupported = getScore(response({ 5: 4, 18: 5, 25: 5 }), 'Aristotle');
  assert.deepEqual(original.questionBreakdown, withUnsupported.questionBreakdown);
  assert.ok(withUnsupported.rankingScore < original.rankingScore);
  assert.deepEqual(getScore(response({ 5: 4, 14: 5, 25: 5 }), 'Aristotle'), original);
});

test('calibration cannot be applied to modified statement text at the same question number', () => {
  const edited = questions.map((question, index) => index === 4 ? { ...question, text: 'A different proposition.' } : question);
  assert.deepEqual(rankProfiles(all(5), profiles, edited), []);
});

test('full assessment balances domains and applies significance, relevance and textual confidence', () => {
  const scores = rank(all(5));
  const items = new Map(scores.flatMap((score) => score.questionBreakdown.map((item) => [item.question, item])));
  assert.ok(items.size > 0);
  const totals = {};
  for (const { questionWeight, topic } of items.values()) totals[topic] = (totals[topic] || 0) + questionWeight;
  assert.equal(Object.keys(totals).length, 3);
  Object.values(totals).forEach((weight) => close(weight, items.size / 3));
  close(items.get(22).questionWeight / items.get(10).questionWeight, 1.15 * 1.1);
  const epic = scores.find(({ name }) => name === 'Epictetus');
  const inferred = epic.questionBreakdown.find(({ question }) => question === 5);
  const direct = epic.questionBreakdown.find(({ question }) => question === 26);
  close(inferred.effectiveWeight / inferred.questionWeight, 0.75 * 0.6);
  close(direct.effectiveWeight, direct.questionWeight);
  close(epic.rankingScore, 50 + 50 * epic.evidenceWeight / (4 + items.size));
});

test('contradictory answers can cancel a positive signal and lower confidence', () => {
  const aligned = response({ 5: 5, 6: 5, 18: 5, 25: 5, 26: 5 });
  const mixed = response({ 5: 5, 6: 5, 18: 4, 25: 5, 26: 1 });
  const before = getScore(aligned, 'Epictetus');
  const after = getScore(mixed, 'Epictetus');
  assert.ok(after.rankingScore < before.rankingScore);
  assert.equal(after.confidence, 'low');
  assert.ok(after.disagreementShare >= 0.25);
  assert.ok(after.sensitivityRange[0] < 50);
  assert.ok(after.sensitivityRange[1] > 50);
  const reverse = getScore(response({ 5: 1, 6: 1, 18: 1, 25: 1, 26: 1 }), 'Epictetus');
  close(before.rankingScore + reverse.rankingScore, 100);
});

test('leave-one-out bounds match rescoring and reversing directory order preserves ranking', () => {
  const answers = response({ 1: 1, 5: 5, 6: 5, 18: 5, 25: 5, 26: 4 });
  const score = getScore(answers, 'Epictetus');
  const scores = answers.flatMap((answer, index) =>
    answer === null ? [] : [getScore(answers.map((value, i) => i === index ? null : value), 'Epictetus').rankingScore]);
  close(score.sensitivityRange[0], Math.min(score.rankingScore, ...scores));
  close(score.sensitivityRange[1], Math.max(score.rankingScore, ...scores));
  assert.deepEqual(rank(answers), rank(answers, [...profiles].reverse()));
});

test('extreme, alternating and mixed responses produce bounded, reproducible scores', () => {
  const cases = [
    all(1), all(5), questions.map((_, i) => i % 2 ? 1 : 5), questions.map((_, i) => i % 2 ? 5 : 1),
    questions.map((_, i) => [5, 2, null, 4, 3, 1][i % 6]),
  ];
  for (const answers of cases) {
    const scores = rank(answers);
    assert.ok(scores.length > 0);
    assert.deepEqual(scores, rank(answers));
    for (const [index, score] of scores.entries()) {
      assert.ok(score.rankingScore >= 0 && score.rankingScore <= 100);
      assert.ok(score.evidenceCoverage > 0 && score.evidenceCoverage <= 1);
      assert.ok(score.agreementPercent >= 0 && score.agreementPercent <= 100);
      assert.ok(score.sensitivityRange.every((value) => value >= 0 && value <= 100));
      assert.ok(index === 0 || score.rankingScore <= scores[index - 1].rankingScore);
    }
  }
});

test('every calibrated thinker perfectly agrees with their encoded responses', () => {
  for (const [name, entries] of Object.entries(calibration.profiles)) {
    const answers = response(Object.fromEntries(Object.entries(entries).map(([number, entry]) => [number, entry.position])));
    const score = getScore(answers, name);
    close(score.agreementPercent, 100);
    assert.ok(score.rankingScore > 50, name);
  }
});

test('browser and backend rank with the same implementation and questions', (t) => {
  const frontend = process.env.SOCRATIC_FRONTEND_SRC || path.join(__dirname, '../../SocraticSpectrum-frontend/src');
  if (!process.env.SOCRATIC_FRONTEND_SRC && !fs.existsSync(path.join(frontend, 'affinity.js'))) {
    t.skip('Frontend scoring checkout is unavailable');
    return;
  }
  assert.equal(fs.readFileSync(path.join(frontend, 'affinity.js'), 'utf8').replace(/\r\n/g, '\n')
    .replace('export { rankAssessment, rankProfiles, getPosition };', 'module.exports = { rankAssessment, rankProfiles, getPosition };'),
    fs.readFileSync(path.join(__dirname, 'affinity.js'), 'utf8').replace(/\r\n/g, '\n'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(frontend, 'calibration.json'), 'utf8').replace(/^\uFEFF/, '')), calibration);
  const app = fs.readFileSync(path.join(frontend, 'App.js'), 'utf8');
  const browserStatements = vm.runInNewContext(app.match(/const QUESTIONS = \[[\s\S]*?\r?\n\];/)[0] + '\nQUESTIONS');
  assert.equal(JSON.stringify(browserStatements), JSON.stringify(statements));
  const browserDomains = vm.runInNewContext(app.match(/const QUESTION_DOMAINS = \[[\s\S]*?\r?\n\];/)[0] + '\nQUESTION_DOMAINS');
  assert.equal(JSON.stringify(browserDomains), JSON.stringify(domains));
  const browserProfiles = vm.runInNewContext([
    app.slice(app.indexOf('const EXTENSION_WEIGHTS'), app.indexOf('const THINKER_DETAILS')),
    app.slice(app.indexOf('const THINKERS ='), app.indexOf('const getReadingStarters')),
    'ALL_THINKERS',
  ].join('\n'));
  const signature = ({ name, weights, matchable, supportedQuestions }) => ({
    name: name === 'G. W. F. Hegel' ? 'Georg Wilhelm Friedrich Hegel' : name,
    positions: supportedQuestions.map((number) => [number, weights[number - 1]]),
    matchable,
  });
  const signatures = (input) => JSON.stringify(Array.from(input).filter((profile) => profile.matchable)
    .map(signature).sort((left, right) => left.name.localeCompare(right.name)));
  assert.equal(signatures(browserProfiles), signatures(profiles));
});

test('submission validates question order and returns versioned scores from the calibrated roster', async () => {
  const routes = {};
  let activeQuestions = questions;
  let persisted;
  let directoryReads = 0;
  const app = { use() {}, get() {}, post(route, handler) { routes[route] = handler; }, listen() {} };
  const express = Object.assign(() => app, { json() {} });
  const dependencies = {
    express, mongoose: { async connect() {} }, cors() {}, dotenv: { config() {} },
    './models/Question': { find: () => ({ sort: () => ({ lean: async () => activeQuestions }) }) },
    './models/Philosopher': { find: () => {
      directoryReads++;
      return { lean: async () => [{ name: 'Aristotle' }] };
    } },
    './models/Result': class Result {
      constructor(receipt) { persisted = receipt; }
      async save() {}
    },
    './assessment': { questions: statements, domains }, './affinity': { rankAssessment },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8'), {
    require: (name) => dependencies[name], process: { env: { MONGO_URI: 'test' } }, console: { log() {} },
  });

  async function submit(body) {
    const response = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; } };
    await routes['/submit']({ body }, response);
    return response;
  }

  assert.equal((await submit({ answers: all(6) })).statusCode, 400);
  assert.equal((await submit({ answers: all(5), statements: [...statements].reverse() })).statusCode, 409);
  activeQuestions = [...questions].reverse();
  assert.equal((await submit({ answers: all(5) })).statusCode, 409);
  activeQuestions = questions;
  const response = await submit({ answers: all(null), statements });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.data, { calibrationVersion: calibration.version, scores: [] });
  assert.equal(persisted.answers[0], null);
  const answers = statements.map((_, i) => [5, 6, 18, 25, 26].includes(i + 1) ? 5 : null);
  const ranked = await submit({ answers, statements });
  assert.equal(ranked.statusCode, 200);
  assert.equal(ranked.data.calibrationVersion, calibration.version);
  assert.deepEqual(ranked.data.scores, rankProfiles(answers, profiles, questions));
  assert.deepEqual(ranked.data.scores.map(({ name }) => name), ['Epictetus', 'Marcus Aurelius', 'Aristotle']);
  assert.ok(ranked.data.scores[0].questionBreakdown[0].evidence.source.url);
  assert.deepEqual(persisted.scores, ranked.data.scores);
  assert.equal(directoryReads, 0);
});
