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

module.exports = { questions, domains };
