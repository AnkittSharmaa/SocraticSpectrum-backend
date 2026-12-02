require('dotenv').config();
const mongoose = require('mongoose');
const Question = require('./models/Question');

const { questions, domains } = require('./assessment');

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
