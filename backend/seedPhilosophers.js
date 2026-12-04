require('dotenv').config();
const mongoose = require('mongoose');
const Philosopher = require('./models/Philosopher');
const questionDomains = [
  'worldview', 'ethics', 'ethics', 'worldview', 'worldview', 'ethics', 'worldview', 'worldview', 'worldview', 'ethics',
  'ethics', 'ethics', 'worldview', 'ethics', 'worldview', 'publicLife', 'worldview', 'ethics', 'ethics', 'ethics',
  'publicLife', 'ethics', 'publicLife', 'publicLife', 'ethics', 'publicLife', 'worldview', 'worldview', 'publicLife', 'publicLife',
];

// Hand-authored estimates for questions 21–30 in question order. These are
// interpretive profile data, not claims of scientific or definitive measurement.
const extensionWeights = {
  'Albert Camus': [3,3,4,4,3,4,4,3,3,4], 'Friedrich Nietzsche': [3,3,2,5,5,3,4,2,4,2], 'Søren Kierkegaard': [3,3,4,3,4,4,4,3,3,4],
  'Jean-Paul Sartre': [4,4,4,5,3,2,3,3,3,4], 'Immanuel Kant': [3,3,4,4,5,3,3,3,3,4], Plato: [4,3,4,3,4,3,4,3,4,4],
  'Karl Marx': [5,5,5,4,4,2,3,3,5,4], 'Gautama Buddha': [3,4,5,3,4,5,4,5,3,3], Confucius: [4,4,4,4,5,4,3,4,5,5],
  'Adi Shankaracharya': [3,3,4,3,4,4,3,5,3,2], 'Guru Nanak': [4,5,5,4,4,4,4,4,3,4], 'Fyodor Dostoevsky': [4,3,4,3,3,3,5,3,3,3],
  'Franz Kafka': [4,3,4,4,3,3,4,3,3,2], 'Georg Wilhelm Friedrich Hegel': [5,4,4,4,4,3,4,3,5,4], 'Islamic Philosophy': [4,4,5,4,4,4,4,4,4,4],
  'Ibn Khaldun': [5,4,5,4,4,3,3,4,5,4], 'Mary Wollstonecraft': [4,5,5,5,4,3,4,3,4,4], 'Simone de Beauvoir': [4,5,5,5,3,3,4,3,4,4],
  'Ayn Rand': [2,2,2,5,4,3,2,2,3,1], 'Marcus Aurelius': [4,4,4,3,5,5,3,4,5,4], Epictetus: [3,3,4,3,5,5,2,4,3,3],
  Rumi: [3,4,5,4,3,4,5,4,3,4], 'Lao Tzu': [3,3,4,3,4,5,4,5,3,3], Zhuangzi: [3,3,4,3,3,4,5,5,3,3],
  'Hannah Arendt': [5,4,5,4,4,2,4,3,5,5], 'Jiddu Krishnamurti': [3,3,4,4,3,4,4,5,3,2],
  'John Locke': [4,3,3,5,4,3,3,3,4,4], 'John Stuart Mill': [4,5,5,5,3,3,4,3,4,4],
  'Baruch Spinoza': [3,3,4,4,3,4,3,5,4,2], Aristotle: [3,3,4,4,5,4,4,5,4,4],
  'Arthur Schopenhauer': [3,3,4,3,3,3,5,4,3,2], 'Jean-Jacques Rousseau': [4,1,5,4,4,3,4,4,4,4],
};

// A value of 3 means unknown. The explicit support allowlist below determines
// which non-neutral positions are trusted for scoring.
const focusedQuestionTargets = {
  16: { 'John Locke': 5, 'John Stuart Mill': 5, 'Ayn Rand': 5 },
  22: { 'Immanuel Kant': 1, 'John Stuart Mill': 5 },
  24: { 'Karl Marx': 5, Confucius: 5, 'Georg Wilhelm Friedrich Hegel': 5, 'Ibn Khaldun': 5, 'Guru Nanak': 4, 'Marcus Aurelius': 5, Epictetus: 5, 'John Stuart Mill': 5, Aristotle: 4, 'Jean-Jacques Rousseau': 5, 'Ayn Rand': 1 },
};
// Explicitly curated links only; every other item is unknown and cannot affect a score.
const supportedProfileQuestions = {
  'Albert Camus': [1, 4, 8, 12], 'Friedrich Nietzsche': [1, 2, 4, 12, 13], 'Søren Kierkegaard': [1, 4, 8],
  'Jean-Paul Sartre': [1, 4, 7, 8, 12, 13], 'Immanuel Kant': [2, 5, 10, 12, 22], Plato: [2, 5, 9, 17],
  'Karl Marx': [2, 12, 15, 18, 21, 23, 24, 29], 'Gautama Buddha': [3, 8, 12], Confucius: [21, 24, 25],
  'Adi Shankaracharya': [5, 17], 'Guru Nanak': [8, 21, 23, 24], 'Fyodor Dostoevsky': [4, 8, 17],
  'Franz Kafka': [21], 'Georg Wilhelm Friedrich Hegel': [21, 29, 30], 'Ibn Khaldun': [21, 24, 29],
  'Mary Wollstonecraft': [2, 5, 21, 23], 'Simone de Beauvoir': [1, 4, 12, 13, 21, 23],
  'Ayn Rand': [1, 2, 5, 11, 12, 16, 24], 'Marcus Aurelius': [5, 6, 18, 25, 26], Epictetus: [5, 6, 18, 25, 26],
  Rumi: [4, 8, 9], 'Lao Tzu': [18, 28], Zhuangzi: [9, 18, 28], 'Hannah Arendt': [21, 30],
  'John Locke': [2, 16, 21], 'John Stuart Mill': [11, 12, 16, 22], 'Baruch Spinoza': [5, 6, 7, 12, 28],
  'Jiddu Krishnamurti': [6, 8, 12],
  Aristotle: [5, 11, 25], 'Arthur Schopenhauer': [3, 9, 18], 'Jean-Jacques Rousseau': [14, 18, 21, 24],
};
const profiles = [
  { name: 'Albert Camus', description: 'Absurdist – believed life has no inherent meaning but we must rebel against that meaninglessness.', weights: [4,3,2,1,4,4,4,1,4,4,5,3,4,4,3,3,3,3,3,5] },
  { name: 'Friedrich Nietzsche', description: 'Existentialist – emphasized individual will, power, and the creation of personal values.', weights: [5,1,5,1,3,2,3,1,5,3,4,5,4,2,2,4,3,2,2,4] },
  { name: 'Søren Kierkegaard', description: 'Christian existentialist – emphasized faith, personal responsibility, and subjective truth.', weights: [3,3,3,5,3,3,5,4,2,5,4,5,4,3,4,4,3,2,3,4] },
  { name: 'Jean-Paul Sartre', description: 'Existentialist – championed radical freedom and responsibility for meaning.', weights: [5,2,3,1,3,3,1,1,3,3,3,5,5,3,2,4,3,1,3,3] },
  { name: 'Immanuel Kant', description: 'Deontologist – focused on duty, universal laws, and reason.', weights: [3,5,3,3,5,2,1,3,3,5,3,5,3,2,3,3,3,2,2,1] },
  { name: 'Plato', description: 'Idealist – believed in a world of perfect forms and the role of reason.', weights: [3,4,3,3,4,3,4,4,2,3,3,4,3,4,2,2,3,4,2,4] },
  { name: 'Karl Marx', description: 'Believed history is driven by class struggle and aimed for a classless society.', weights: [3,4,2,2,4,2,4,3,2,3,4,2,2,3,5,2,2,4,4,4] },
  { name: 'Gautama Buddha', description: 'Eastern philosopher – taught detachment, compassion, and transcendence of suffering.', weights: [2,3,3,4,2,3,2,4,3,3,2,3,4,5,3,2,3,2,4,3] },
  { name: 'Confucius', description: 'Stressed harmony, virtue, and order in society based on relationships.', weights: [3,3,4,3,3,4,4,3,3,3,3,3,3,5,2,5,3,5,3,3] },
  { name: 'Adi Shankaracharya', description: 'Indian Vedanta philosopher – emphasized non-duality and the illusory nature of the world.', weights: [3,2,3,4,4,5,4,5,2,4,3,4,4,2,3,3,4,4,3,4] },
  { name: 'Guru Nanak', description: 'Founder of Sikhism – emphasized devotion, equality, and remembrance of God.', weights: [4,3,3,2,4,3,5,4,4,5,3,3,5,4,4,3,2,2,5,3] },
  { name: 'Fyodor Dostoevsky', description: 'Explored themes of suffering, faith, and morality in human psychology.', weights: [4,4,4,5,4,4,3,4,4,5,3,4,4,4,4,4,3,4,4,5] },
  { name: 'Franz Kafka', description: 'Explored alienation, bureaucracy, and the absurdity of life.', weights: [4,4,3,4,4,3,4,3,2,4,4,2,3,3,3,4,3,2,4,5] },
  { name: 'Georg Wilhelm Friedrich Hegel', description: 'Dialectical idealist – focused on the evolution of consciousness and history through conflict.', weights: [5,3,5,3,4,3,4,4,3,4,3,3,2,3,5,3,5,4,3,3] },
  { name: 'Islamic Philosophy', description: 'A diverse intellectual tradition bringing reason, revelation, justice, and questions of existence into conversation.', weights: Array(20).fill(3), matchable: false },
  { name: 'Ibn Khaldun', description: 'A historian and social thinker who studied how solidarity, power, and economic life shape civilizations.', weights: [4,3,3,3,4,3,4,3,3,4,3,3,3,4,2,4,3,3,4,3] },
  { name: 'Mary Wollstonecraft', description: 'An Enlightenment writer who argued that equal education is essential to women’s freedom and moral development.', weights: [5,5,3,3,5,3,2,2,4,5,4,5,5,3,3,5,2,2,4,4] },
  { name: 'Simone de Beauvoir', description: 'An existentialist philosopher who examined freedom, gender, and the social conditions that shape a life.', weights: [5,2,4,1,4,3,1,1,4,4,3,5,5,3,2,4,3,1,3,3] },
  { name: 'Ayn Rand', description: 'The founder of Objectivism, known for defending reason, individual rights, and rational self-interest.', weights: [5,2,2,2,5,2,2,1,2,4,5,3,5,2,2,1,3,5,1,5] },
  { name: 'Marcus Aurelius', description: 'A Roman emperor and Stoic whose private notes reflect on character, duty, and what lies within our control.', weights: [3,4,4,3,5,3,4,3,3,5,3,4,3,3,3,4,4,2,4,3] },
  { name: 'Epictetus', description: 'A Stoic teacher who emphasized freedom through sound judgment and attention to what we can control.', weights: [3,4,4,3,5,3,4,3,2,5,2,4,3,3,2,3,4,1,3,3] },
  { name: 'Rumi', description: 'A Persian poet and Sufi mystic whose work explores love, spiritual longing, and transformation.', weights: [4,3,4,5,2,5,4,5,5,4,4,4,4,5,3,3,4,2,4,5] },
  { name: 'Lao Tzu', description: 'The tradition-linked author of the Dao De Jing, associated with simplicity and acting in accord with the Dao.', weights: [2,3,4,4,3,4,4,4,4,3,2,3,3,4,3,2,3,2,4,2] },
  { name: 'Zhuangzi', description: 'A Daoist writer whose stories question rigid certainty and invite a wider view of change and nature.', weights: [3,3,4,3,3,4,3,3,5,3,2,3,3,4,2,2,3,2,4,2] },
  { name: 'Hannah Arendt', description: 'A political thinker of public life, shared action, freedom, and political responsibility.', weights: [4,4,3,3,4,3,3,2,4,5,3,4,4,3,3,5,3,2,5,3] },
  { name: 'Jiddu Krishnamurti', description: 'An Indian thinker who questioned psychological conditioning and authority, and emphasized self-observation, awareness, and freedom.', weights: [4,3,3,3,4,4,2,2,4,3,3,4,3,3,3,3,3,2,3,3] },
  { name: 'John Locke', description: 'An English philosopher who defended natural rights, government by consent, religious toleration, and limits on political power.', weights: [5,4,3,3,5,3,2,2,3,4,4,5,4,3,3,5,3,2,2,2] },
  { name: 'John Stuart Mill', description: 'A British philosopher who argued for individual liberty and assessed actions by their effects on well-being and harm.', weights: [5,3,4,3,5,4,3,1,4,2,5,5,4,4,3,5,3,2,3,3] },
  { name: 'Baruch Spinoza', description: 'A Dutch philosopher who understood nature as one lawful whole and sought freedom through reason and understanding.', weights: [2,4,3,1,5,2,4,3,3,3,3,4,2,3,3,2,3,2,3,2] },
  { name: 'Aristotle', description: 'An ancient Greek philosopher whose virtue ethics connects good character, practical wisdom, habit, and human flourishing.', weights: [3,4,4,4,5,3,3,3,3,3,4,4,2,3,4,3,3,2,3,2] },
  { name: 'Arthur Schopenhauer', description: 'A German philosopher known for his account of striving and suffering, and for the respite he found in compassion and art.', weights: [3,3,5,3,4,2,3,2,5,4,2,4,3,2,3,2,3,2,3,2] },
  { name: 'Jean-Jacques Rousseau', description: 'A Genevan philosopher who examined natural human goodness, inequality, education, and the foundations of legitimate political life.', weights: [4,2,4,3,4,4,2,2,3,3,4,4,3,5,3,2,3,2,3,4] },
];

const readingStarters = {
  'Albert Camus': [{ title: 'The Myth of Sisyphus', note: 'A direct introduction to Camus on absurdity and revolt.' }],
  'Friedrich Nietzsche': [{ title: 'On the Genealogy of Morality', note: 'A focused entry into his critique of moral values.' }],
  'Søren Kierkegaard': [{ title: 'Fear and Trembling', note: 'A challenging work on faith and individual responsibility.' }],
  'Jean-Paul Sartre': [{ title: 'Existentialism Is a Humanism', note: 'A short introduction to freedom, choice, and responsibility.' }],
  'Immanuel Kant': [{ title: 'Groundwork of the Metaphysics of Morals', note: 'Kant’s concise statement of duty and moral principles.' }],
  Plato: [{ title: 'Apology', note: 'A short dialogue and an accessible first encounter with Socrates.' }, { title: 'Republic', note: 'A longer inquiry into justice, education, and political life.' }],
  'Karl Marx': [{ title: 'The Communist Manifesto', note: 'A brief political text; read alongside a historical introduction.' }],
  'Gautama Buddha': [{ title: 'The Dhammapada', note: 'A collection of verses; translations differ, so an edition with notes helps.' }],
  Confucius: [{ title: 'The Analects', note: 'Conversations and sayings on virtue, learning, and relationships.' }],
  'Adi Shankaracharya': [{ title: 'Upadeśasāhasrī (A Thousand Teachings)', note: 'A primary text introducing Shankara’s Advaita Vedanta.' }],
  'Guru Nanak': [{ title: 'Selections from the Guru Granth Sahib', note: 'Use a Sikh-authored translation or commentary for context.' }],
  'Fyodor Dostoevsky': [{ title: 'The Brothers Karamazov', note: 'A novel exploring freedom, faith, responsibility, and suffering.' }],
  'Franz Kafka': [{ title: 'The Trial', note: 'A novel about guilt, authority, and opaque institutions.' }],
  'Georg Wilhelm Friedrich Hegel': [{ title: 'Phenomenology of Spirit', note: 'A demanding work; a guide or companion is useful.' }],
  'Islamic Philosophy': [{ title: 'A History of Islamic Philosophy — Majid Fakhry', note: 'A broad secondary introduction to a diverse tradition.' }],
  'Ibn Khaldun': [{ title: 'The Muqaddimah', note: 'Begin with its treatment of society, group solidarity, and political power.' }],
  'Mary Wollstonecraft': [{ title: 'A Vindication of the Rights of Woman', note: 'Her argument for women’s education and equal moral agency.' }],
  'Simone de Beauvoir': [{ title: 'The Ethics of Ambiguity', note: 'A philosophical entry point before the longer The Second Sex.' }],
  'Ayn Rand': [{ title: 'The Virtue of Selfishness', note: 'Her essays present Objectivist ethics; read critically alongside responses.' }],
  'Marcus Aurelius': [{ title: 'Meditations', note: 'Personal Stoic reflections on judgment, character, and public duty.' }],
  Epictetus: [{ title: 'Enchiridion (Handbook)', note: 'A brief practical summary; follow it with selected Discourses.' }],
  Rumi: [{ title: 'The Masnavi', note: 'Begin with selected stories in a translation that explains their Sufi context.' }],
  'Lao Tzu': [{ title: 'Dao De Jing (Tao Te Ching)', note: 'Compare translations; its short poetic chapters invite multiple readings.' }],
  Zhuangzi: [{ title: 'Zhuangzi — Inner Chapters', note: 'A good first section for its stories, humor, and shifting perspectives.' }],
  'Hannah Arendt': [{ title: 'The Human Condition', note: 'Her account of labor, work, and political action in public life.' }],
  'Jiddu Krishnamurti': [{ title: 'Freedom from the Known', note: 'An accessible introduction to his questions about conditioning, awareness, and self-understanding.' }],
  'John Locke': [{ title: 'Second Treatise of Government', note: 'His influential account of natural rights, consent, and the limits of government.' }],
  'John Stuart Mill': [{ title: 'On Liberty', note: 'A readable starting point on individual freedom and when society may limit it.' }, { title: 'Utilitarianism', note: 'A concise statement of his moral theory centered on well-being.' }],
  'Baruch Spinoza': [{ title: 'Ethics', note: 'His major work on God, nature, reason, emotion, and human freedom; a guide can help with its geometric style.' }],
  Aristotle: [{ title: 'Nicomachean Ethics', note: 'His account of virtue, practical wisdom, friendship, and human flourishing.' }],
  'Arthur Schopenhauer': [{ title: 'The World as Will and Representation', note: 'His major work on striving, suffering, and aesthetic experience; consider beginning with an introduction.' }],
  'Jean-Jacques Rousseau': [{ title: 'The Social Contract', note: 'His argument about political legitimacy and the general will; read alongside a historical guide.' }],
};

const traditions = {
  'Albert Camus': 'Absurdism', 'Friedrich Nietzsche': 'Value creation', 'Søren Kierkegaard': 'Existential Christianity',
  'Jean-Paul Sartre': 'Existentialism', 'Immanuel Kant': 'Deontological ethics', Plato: 'Idealism',
  'Karl Marx': 'Historical materialism', 'Gautama Buddha': 'Buddhist philosophy', Confucius: 'Confucian ethics',
  'Adi Shankaracharya': 'Advaita Vedanta', 'Guru Nanak': 'Sikh philosophy', 'Fyodor Dostoevsky': 'Moral psychology',
  'Franz Kafka': 'Modernist literature', 'Georg Wilhelm Friedrich Hegel': 'German idealism', 'Islamic Philosophy': 'Islamic philosophy',
  'Ibn Khaldun': 'Philosophy of history', 'Mary Wollstonecraft': 'Enlightenment feminism', 'Simone de Beauvoir': 'Existentialist feminism',
  'Ayn Rand': 'Objectivism', 'Marcus Aurelius': 'Stoicism', Epictetus: 'Stoicism', Rumi: 'Sufi poetry',
  'Lao Tzu': 'Daoism', Zhuangzi: 'Daoism', 'Hannah Arendt': 'Political philosophy', 'Jiddu Krishnamurti': 'Independent philosophical inquiry',
  'John Locke': 'Classical liberalism', 'John Stuart Mill': 'Liberalism and utilitarianism', 'Baruch Spinoza': 'Rationalism',
  Aristotle: 'Virtue ethics', 'Arthur Schopenhauer': 'Philosophical pessimism', 'Jean-Jacques Rousseau': 'Social-contract theory',
};

async function seed() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  await mongoose.connect(process.env.MONGO_URI);
  const documents = profiles.map((profile) => {
    const weights = [...profile.weights, ...extensionWeights[profile.name]];
    Object.entries(focusedQuestionTargets).forEach(([questionNumber, targets]) => {
      weights[Number(questionNumber) - 1] = targets[profile.name] || 3;
    });
    // Apply audited positions and known corrections; uncertain positions stay unmapped.
    if (profile.name === 'Karl Marx') { weights[1] = 1; weights[14] = 5; weights[17] = 1; }
    if (profile.name === 'Ayn Rand') { weights[0] = 5; weights[1] = 5; }
    if (profile.name === 'Adi Shankaracharya') weights[16] = 1;
    if (profile.name === 'Gautama Buddha') { weights[2] = 5; weights[7] = 1; weights[11] = 5; }
    if (profile.name === 'Jiddu Krishnamurti') { weights[5] = 5; weights[7] = 1; weights[11] = 5; }
    if (profile.name === 'Arthur Schopenhauer') { weights[2] = 5; weights[17] = 5; }
    if (profile.name === 'Immanuel Kant') weights[11] = 5;
    if (['Albert Camus', 'Jean-Paul Sartre'].includes(profile.name)) { weights[7] = 1; weights[11] = 5; }
    if (['Søren Kierkegaard', 'Fyodor Dostoevsky', 'Rumi'].includes(profile.name)) weights[7] = 5;
    if (['Plato', 'Fyodor Dostoevsky'].includes(profile.name)) weights[16] = 1;
    if (['Marcus Aurelius', 'Epictetus', 'Lao Tzu', 'Zhuangzi', 'Arthur Schopenhauer', 'Jean-Jacques Rousseau'].includes(profile.name)) weights[17] = 5;
    if (profile.name === 'Aristotle') weights[17] = 1;
    if (['Albert Camus', 'Friedrich Nietzsche', 'Jean-Paul Sartre', 'Immanuel Kant', 'Karl Marx', 'Gautama Buddha', 'Ayn Rand', 'John Stuart Mill', 'Baruch Spinoza'].includes(profile.name)) weights[11] = 5;
    if (['Confucius', 'Aristotle', 'Marcus Aurelius', 'Epictetus'].includes(profile.name)) weights[24] = 5;
    if (['Marcus Aurelius', 'Epictetus', 'Baruch Spinoza'].includes(profile.name)) weights[5] = 5;
    if (profile.name === 'Karl Marx') weights[2] = 3;
    if (profile.name === 'Baruch Spinoza') weights[6] = 5;
    const supportedSet = new Set(supportedProfileQuestions[profile.name] || []);
    const curatedWeights = weights.map((weight, index) => supportedSet.has(index + 1) ? weight : 3);
    const supportedQuestions = [...supportedSet].filter((question) => curatedWeights[question - 1] !== 3);
    const matchable = profile.matchable !== false && supportedQuestions.length >= 2;
    return {
      ...profile,
      // Only explicitly reviewed question links count as supported positions.
      matchable,
      supportedQuestions,
      tradition: traditions[profile.name],
      featuredWorks: readingStarters[profile.name] || [],
      weights: curatedWeights,
    };
  });
  await Philosopher.bulkWrite(documents.map((profile) => ({
    updateOne: { filter: { name: profile.name }, update: { $set: profile }, upsert: true },
  })), { ordered: false });
  console.log(`Upserted ${documents.length} thinker profiles; ${documents.filter((profile) => profile.matchable).length} have at least two reviewed positions for ranking. Other database profiles were preserved.`);
}

seed()
  .catch((error) => {
    console.error(`Could not seed philosopher profiles: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
