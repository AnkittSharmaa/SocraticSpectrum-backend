// Kept in sync with the browser fallback by the backend scoring tests.
const PRIOR_QUESTIONS = 4;
const BASELINE_PERCENT = 50;
const MIN_COMPARED_QUESTIONS = 2;

function isDirectional(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5 && value !== 3;
}

function rankProfiles(answers, profiles, questions) {
  return profiles.flatMap((profile) => {
    const { name, weights, supportedQuestions, matchable } = profile;
    if (matchable === false || !Array.isArray(weights) || weights.length !== answers.length
      || !Array.isArray(supportedQuestions) || questions.length !== answers.length) return [];

    const supported = new Set(supportedQuestions);
    const questionBreakdown = [];
    const scoresByDomain = new Map();

    answers.forEach((answer, index) => {
      const weight = weights[index];
      if (!supported.has(index + 1) || !isDirectional(answer) || !isDirectional(weight)) return;
      const { text: statement, domain: topic = 'worldview' } = questions[index];
      const difference = Math.abs(answer - weight);
      const similarityPercent = 100 - 25 * difference;
      const domainScores = scoresByDomain.get(topic) || [];
      domainScores.push(similarityPercent);
      scoresByDomain.set(topic, domainScores);
      questionBreakdown.push({
        question: index + 1, statement, topic, userAnswer: answer,
        profileWeight: weight, difference, similarityPercent,
      });
    });

    const supportedQuestionCount = questionBreakdown.length;
    if (supportedQuestionCount < MIN_COMPARED_QUESTIONS) return [];

    const total = questionBreakdown.reduce((sum, item) => sum + item.similarityPercent, 0);
    const agreementPercent = total / supportedQuestionCount;
    const rankingScore = (total + PRIOR_QUESTIONS * BASELINE_PERCENT)
      / (supportedQuestionCount + PRIOR_QUESTIONS);
    const domainBreakdown = [...scoresByDomain].map(([topic, scores]) => ({
      topic,
      questionCount: scores.length,
      averagePercent: scores.reduce((sum, score) => sum + score, 0) / scores.length,
    }));

    return [{
      name, percent: Math.round(rankingScore), rankingScore, agreementPercent,
      supportedQuestionCount, domainCount: domainBreakdown.length, domainBreakdown, questionBreakdown,
    }];
  }).sort((left, right) => right.rankingScore - left.rankingScore || left.name.localeCompare(right.name))
    .map((score, index, sorted) => ({
      ...score,
      rank: index > 0 && score.rankingScore === sorted[index - 1].rankingScore
        ? sorted.findIndex((item) => item.rankingScore === score.rankingScore) + 1
        : index + 1,
    }));
}

module.exports = { rankProfiles };

