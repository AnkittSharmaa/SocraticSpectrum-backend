require('dotenv').config();
const mongoose = require('mongoose');
const Question = require('./models/Question');

const questions = [
  'People are free to shape who they become.',
  'Morality should be guided by universal principles.',
  'Craving and attachment are major sources of human suffering.',
  'Life has a meaning waiting to be discovered.',
  'Reason should lead when choices are difficult.',
  'Understanding what causes our emotions can make us less ruled by them.',
  'Our destiny is predetermined.',
  'Belief in a higher power is necessary for a meaningful life.',
  'Art can reveal truths that reason cannot.',
  'Honesty is the right choice even when it causes harm.',
  'Personal happiness is a worthy purpose for a life.',
  'A person can be deeply moral without belief in a creator god.',
  'Existence is more important than essence.',
  'People are inherently good.',
  'Art is shaped by the society and material conditions in which it is made.',
  'People should be free to make their own choices as long as they do not harm others.',
  'Death is the end of our existence.',
  'A person can flourish without wealth or material comfort.',
  'Peace is more valuable than justice.',
  'Life should be driven more by passion than reason.',
  "A society's institutions shape people's opportunities.",
  'When deciding whether an action is right, its results matter more than the rule it follows.',
  'A society should be judged by how it treats its most vulnerable people.',
  'Sometimes, a community’s needs should come before one person’s wishes.',
  'Good character depends more on practiced habits than intentions alone.',
  'We should focus on what is within our control and accept what is not.',
  'Poetry and art can express truths ordinary language misses.',
  'A good life depends on living in harmony with the natural world.',
  'History reveals patterns that help explain how societies rise and fall.',
  'Freedom is most meaningful when people can act together in public life.',
];

// Balanced broad themes keep one cluster of questions from dominating a match.
const domains = [
  'worldview', 'ethics', 'ethics', 'worldview', 'worldview', 'ethics', 'worldview', 'worldview', 'worldview', 'ethics',
  'ethics', 'ethics', 'worldview', 'ethics', 'worldview', 'publicLife', 'worldview', 'ethics', 'ethics', 'ethics',
  'publicLife', 'ethics', 'publicLife', 'publicLife', 'ethics', 'publicLife', 'worldview', 'worldview', 'publicLife', 'publicLife',
];

async function seed() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  await mongoose.connect(process.env.MONGO_URI);
  // Upsert the built-in items without deleting any additional questions.
  await Question.bulkWrite(questions.map((text, index) => ({
    updateOne: { filter: { text }, update: { $set: { order: index + 1, domain: domains[index] }, $setOnInsert: { text } }, upsert: true },
  })));
  // Keep replaced statements in MongoDB but move them out of the active assessment.
  const retiredStatements = [
    'Beauty is objective.',
    'Suffering can help us grow into wiser people.',
    'A person can be deeply moral without religion.',
    'Emotions can be trusted as a guide to what matters.',
    'A person’s health, safety, and financial security strongly affect whether they can flourish.',
    "A person's character grows through practicing self-discipline.",
    'Individual freedom should outweigh the collective good.',
    'Material possessions bring lasting happiness.',
    'Education should be equally available to women and men.',
    'People should be free to pursue goals they have rationally chosen.',
  ];
  const retiredQuestions = await Question.updateMany(
    { text: { $in: retiredStatements }, order: { $lte: questions.length } },
    { $set: { order: questions.length + 1 } },
  );
  const additional = await Question.find({ order: { $exists: false } }).sort({ _id: 1 }).select('_id');
  for (let index = 0; index < additional.length; index += 1) {
    await Question.updateOne({ _id: additional[index]._id }, { $set: { order: questions.length + index + 1 } });
  }
  console.log(`Seeded ${questions.length} active questions; moved ${retiredQuestions.modifiedCount} retired question item(s) outside the assessment and kept ${additional.length} unordered extra question(s).`);
}

seed()
  .catch((error) => {
    console.error(`Could not seed questions: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
