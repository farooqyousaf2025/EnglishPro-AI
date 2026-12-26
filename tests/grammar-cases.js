'use strict';

/**
 * English grammar test cases for real-model testing.
 * expectedAny: the lower-case fragments that a correct "Corrected Sentence" should contain.
 * (Any one fragment matching is counted as a correct correction.)
 */
module.exports = [
  { id: 'g01', topic: 'subject-verb agreement', input: 'She go to school every day.', expectedAny: ['she goes'] },
  { id: 'g02', topic: 'negation', input: "He don't like tea.", expectedAny: ["he doesn't", 'he does not'] },
  { id: 'g03', topic: 'past tense', input: 'I seen him yesterday.', expectedAny: ['i saw'] },
  { id: 'g04', topic: 'subject-verb agreement', input: 'They is playing football.', expectedAny: ['they are'] },
  { id: 'g05', topic: 'subject-verb agreement', input: 'She have a red car.', expectedAny: ['she has'] },
  { id: 'g06', topic: 'present perfect continuous', input: 'I am living here since 2010.', expectedAny: ['have been living'] },
  { id: 'g07', topic: 'comparatives', input: 'He is more taller than his brother.', expectedAny: ['taller than'] },
  { id: 'g08', topic: 'negation', input: "She don't have any money.", expectedAny: ["doesn't", 'does not'] },
  { id: 'g09', topic: 'irregular plurals', input: 'The childrens are playing in the garden.', expectedAny: ['children are'] },
  { id: 'g10', topic: 'articles', input: 'I have a apple in my bag.', expectedAny: ['an apple'] },
  { id: 'g11', topic: 'past tense of be', input: 'We was late for the class.', expectedAny: ['we were'] },
  { id: 'g12', topic: 'modal verbs', input: 'He can sings very well.', expectedAny: ['can sing'] },
  { id: 'g13', topic: 'passive voice', input: 'The book was wrote by him.', expectedAny: ['written'] },
  { id: 'g14', topic: 'indefinite pronouns', input: 'Everyone have finished the work.', expectedAny: ['everyone has'] },
  { id: 'g15', topic: 'second conditional', input: 'If I was you, I would apologize.', expectedAny: ['if i were'] },
  { id: 'g16', topic: 'prepositions', input: 'She is married with a doctor.', expectedAny: ['married to'] },
  { id: 'g17', topic: 'gerund after preposition', input: 'I look forward to meet you.', expectedAny: ['meeting you', 'seeing you'] },
  { id: 'g18', topic: 'prepositions', input: 'My sister is good in mathematics.', expectedAny: ['good at'] },
  { id: 'g19', topic: 'verb patterns', input: 'He suggested me to take rest.', expectedAny: ['suggested that', 'suggested taking'] },
  { id: 'g20', topic: 'uncountable nouns', input: 'The news are very surprising.', expectedAny: ['news is'] },
];
