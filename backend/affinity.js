const calibration = require('./calibration.json');

const PRIOR_WEIGHT = 4;
const MIN_COMPARED_QUESTIONS = 2;
const EVIDENCE_CONFIDENCE = { direct: 1, inferred: 0.6 };

function isDirectional(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5 && value !== 3;
}

function getPosition(name, question) {
  const entry = Object.prototype.hasOwnProperty.call(calibration.profiles, name) && calibration.profiles[name][question];
  if (!entry) return { position: null, status: 'missing' };
  return { ...entry, source: calibration.sources[entry.source] };
}

// Give each domain the same total weight across the full calibrated assessment.
function getQuestionWeights(questions) {
  const calibrated = new Set(Object.values(calibration.profiles).flatMap((positions) =>
    Object.entries(positions).filter(([, entry]) => isDirectional(entry.position))
      .map(([number]) => Number(number))));
  const domainTotals = new Map();
  const weights = questions.map(({ domain = 'worldview' }, index) => {
    if (!calibrated.has(index + 1)) return 0;
    const { significance = 1, discrimination = 1 } = calibration.questions[index + 1] || {};
    const weight = significance * discrimination;
    domainTotals.set(domain, (domainTotals.get(domain) || 0) + weight);
    return weight;
  });
  const target = calibrated.size / (domainTotals.size || 1);
  return weights.map((weight, index) => weight ? weight * target / domainTotals.get(questions[index].domain || 'worldview') : 0);
}

function rankProfiles(answers, profiles, questions) {
  if (answers.length !== questions.length || Object.entries(calibration.questions)
    .some(([number, { statement }]) => questions[Number(number) - 1]?.text !== statement)) return [];
  const weights = getQuestionWeights(questions);
  const answered = weights.flatMap((weight, index) => weight && isDirectional(answers[index]) ? [{ index, weight }] : []);
  const answeredWeight = answered.reduce((sum, item) => sum + item.weight, 0);
  const denominator = PRIOR_WEIGHT + answeredWeight;

  return profiles.flatMap(({ name }) => {
    const questionBreakdown = [];
    const scoresByDomain = new Map();
    const contributions = new Map();
    let evidenceWeight = 0;
    let weightedAgreement = 0;
    let disagreementWeight = 0;

    for (const { index, weight } of answered) {
      const evidence = getPosition(name, index + 1);
      const confidence = EVIDENCE_CONFIDENCE[evidence.status];
      if (!isDirectional(evidence.position) || !confidence) continue;
      const { text: statement, domain: topic = 'worldview' } = questions[index];
      const userAnswer = answers[index];
      const difference = Math.abs(userAnswer - evidence.position);
      const similarityPercent = 100 - 25 * difference;
      const effectiveWeight = weight * evidence.relevance * confidence;
      const domain = scoresByDomain.get(topic) || { topic, questionCount: 0, weight: 0, agreement: 0 };
      domain.questionCount += 1;
      domain.weight += effectiveWeight;
      domain.agreement += effectiveWeight * (similarityPercent / 100);
      scoresByDomain.set(topic, domain);
      evidenceWeight += effectiveWeight;
      weightedAgreement += effectiveWeight * (similarityPercent / 100);
      if (difference >= 3) disagreementWeight += effectiveWeight;
      contributions.set(index, effectiveWeight * (similarityPercent / 100 - 0.5));
      questionBreakdown.push({
        question: index + 1, statement, topic, userAnswer, profileWeight: evidence.position,
        difference, similarityPercent, questionWeight: weight, effectiveWeight, evidence,
      });
    }

    const supportedQuestionCount = questionBreakdown.length;
    if (supportedQuestionCount < MIN_COMPARED_QUESTIONS) return [];

    const signal = weightedAgreement - 0.5 * evidenceWeight;
    const rankingScore = 50 + 100 * signal / denominator;
    const domainBreakdown = [...scoresByDomain.values()].map(({ topic, questionCount, weight, agreement }) =>
      ({ topic, questionCount, averagePercent: 100 * (agreement / weight) }));
    const evidenceCoverage = evidenceWeight / answeredWeight;
    const disagreementShare = disagreementWeight / evidenceWeight;
    const sensitivity = answered.map(({ index, weight }) =>
      50 + 100 * (signal - (contributions.get(index) || 0)) / (denominator - weight));
    const sensitivityRange = [Math.min(rankingScore, ...sensitivity), Math.max(rankingScore, ...sensitivity)];
    const stableDirection = sensitivityRange[0] > 50 || sensitivityRange[1] < 50;
    const confidence = supportedQuestionCount >= 3 && domainBreakdown.length >= 2 && evidenceWeight >= 2
      && evidenceCoverage >= 0.5 && disagreementShare < 0.25 && stableDirection ? 'moderate' : 'low';

    return [{
      name, calibrationVersion: calibration.version, percent: Math.round(rankingScore), rankingScore,
      agreementPercent: 100 * (weightedAgreement / evidenceWeight), supportedQuestionCount,
      domainCount: domainBreakdown.length, confidence, evidenceCoverage, evidenceWeight,
      disagreementShare, sensitivityRange, domainBreakdown, questionBreakdown,
    }];
  }).sort((left, right) => right.rankingScore - left.rankingScore || left.name.localeCompare(right.name))
    .map((score, index, sorted) => ({
      ...score,
      rank: index > 0 && score.rankingScore === sorted[index - 1].rankingScore
        ? sorted.findIndex((item) => item.rankingScore === score.rankingScore) + 1
        : index + 1,
    }));
}
function rankAssessment(answers, questions) {
  const profiles = Object.keys(calibration.profiles).map((name) => ({ name }));
  return { calibrationVersion: calibration.version, scores: rankProfiles(answers, profiles, questions) };
}

module.exports = { rankAssessment, rankProfiles, getPosition };
