const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { rankProfiles } = require('./affinity');
const { questions: statements, domains } = require('./assessment');

const questions = statements.map((text, index) => ({ text, domain: domains[index], order: index + 1 }));
const source = fs.readFileSync(path.join(__dirname, 'seedPhilosophers.js'), 'utf8');
const profiles = Array.from(vm.runInNewContext(source.slice(source.indexOf('const questionDomains'), source.indexOf('async function seed()')) +
  source.slice(source.indexOf('  const documents ='), source.indexOf('  await Philosopher.bulkWrite')) + '\ndocuments'));
const all = (value) => Array(questions.length).fill(value);

test('agreement, coverage adjustment, ties and ordering', () => {
  const profile = (name, count, weight) => ({
    name, weights: all(weight), supportedQuestions: Array.from({ length: count }, (_, index) => index + 1),
  });
  const answers = all(5);
  answers[7] = 4;
  const results = rankProfiles(answers, [
    profile('Narrow', 2, 5), profile('Broad B', 8, 5), profile('Broad A', 8, 5), profile('Opposite', 8, 1),
  ], questions);
  assert.deepEqual(results.map(({ name, rank, percent }) => [name, rank, percent]), [
    ['Broad A', 1, 81], ['Broad B', 1, 81], ['Narrow', 3, 67], ['Opposite', 4, 19],
  ]);
  assert.equal(results[0].agreementPercent, 96.875);
  assert.equal(results[2].agreementPercent, 100);
});

test('neutral, skipped, single-answer and unusable profile positions', () => {
  for (const value of [null, 3]) assert.deepEqual(rankProfiles(all(value), profiles, questions), []);
  const answers = all(null);
  answers[0] = 5;
  assert.deepEqual(rankProfiles(answers, profiles, questions), []);
  assert.deepEqual(rankProfiles(all(5), [{ name: 'Unknown', weights: all(3), supportedQuestions: [1, 2] }], questions), []);
});

test('seeded extremes, mixed answers and all thinker self-profiles', (t) => {
  const matchable = profiles.filter((profile) => profile.matchable);
  const cases = {
    stronglyDisagree: all(1),
    stronglyAgree: all(5),
    alternating: questions.map((_, i) => i % 2 === 0 ? 1 : 5),
    reversedAlternating: questions.map((_, i) => i % 2 === 0 ? 5 : 1),
    mixed: questions.map((_, i) => [5, 2, null, 4, 3, 1][i % 6]),
  };
  for (const [name, answers] of Object.entries(cases)) {
    const scores = rankProfiles(answers, profiles, questions);
    assert.ok(scores.length > 0);
    assert.ok(scores.every((score, i) => score.percent >= 0 && score.percent <= 100
      && score.supportedQuestionCount >= 2 && (!i || score.rankingScore <= scores[i - 1].rankingScore)));
    if (name !== 'mixed') {
      const marcus = scores.find((score) => score.name === 'Marcus Aurelius');
      const epictetus = scores.find((score) => score.name === 'Epictetus');
      assert.equal(marcus.rank, epictetus.rank);
    }
    t.diagnostic(name + ': ' + scores.slice(0, 3).map((score) => score.name + ' ' + score.percent + '%').join(', '));
  }
  let first = 0;
  for (const profile of matchable) {
    const answers = all(null);
    profile.supportedQuestions.forEach((number) => { answers[number - 1] = profile.weights[number - 1]; });
    const score = rankProfiles(answers, profiles, questions).find(({ name }) => name === profile.name);
    assert.equal(score.agreementPercent, 100, profile.name);
    assert.equal(score.rank, 1, profile.name);
    first++;
  }
  assert.equal(first, 30);
});

test('browser and backend rank with the same implementation and questions', () => {
  const frontend = path.join(__dirname, '../../SocraticSpectrum-frontend/src');
  if (!fs.existsSync(frontend)) return;
  assert.equal(fs.readFileSync(path.join(frontend, 'affinity.js'), 'utf8').replace(/\r\n/g, '\n')
    .replace('export { rankProfiles };', 'module.exports = { rankProfiles };'),
    fs.readFileSync(path.join(__dirname, 'affinity.js'), 'utf8').replace(/\r\n/g, '\n'));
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

test('submission route rejects a reordered assessment and accepts skipped answers', async () => {
  const routes = {};
  let activeQuestions = questions;
  let persisted;
  const app = { use() {}, get() {}, post(route, handler) { routes[route] = handler; }, listen() {} };
  const express = Object.assign(() => app, { json() {} });
  const dependencies = {
    express, mongoose: { async connect() {} }, cors() {}, dotenv: { config() {} },
    './models/Question': { find: () => ({ sort: () => ({ lean: async () => activeQuestions }) }) },
    './models/Philosopher': { find: () => ({ lean: async () => profiles }) },
    './models/Result': class Result {
      constructor(receipt) { persisted = receipt; }
      async save() {}
    },
    './assessment': { questions: statements, domains }, './affinity': { rankProfiles },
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
  assert.deepEqual(response.data, []);
  assert.equal(persisted.answers[0], null);
  const extreme = await submit({ answers: all(5), statements });
  assert.equal(extreme.statusCode, 200);
  assert.equal(extreme.data[0].rank, 1);
  assert.ok(extreme.data[0].questionBreakdown.length >= 2);
});
