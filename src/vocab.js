'use strict';

const fs = require('node:fs');
const path = require('node:path');
const storage = require('./storage');

/**
 * Vocabulary builder helpers: curated daily word bank (with Urdu meanings)
 * and a revision quiz generated from the user's saved vocabulary.
 */

const bankCache = new Map();

function loadBank(dataDir) {
  if (bankCache.has(dataDir)) return bankCache.get(dataDir);
  const raw = JSON.parse(fs.readFileSync(path.join(dataDir, 'vocab-bank.json'), 'utf8'));
  const words = Array.isArray(raw.words) ? raw.words : [];
  bankCache.set(dataDir, words);
  return words;
}

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function dailyWord(dataDir, dateStr) {
  const bank = loadBank(dataDir);
  if (!bank.length) return null;
  const word = bank[hashString(dateStr) % bank.length];
  return { date: dateStr, ...word };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function norm(s) {
  return String(s || '').trim().toLowerCase();
}

/** Build a multiple-choice revision quiz from saved words that have a meaning. */
function buildQuiz(files, dataDir, count = 5) {
  const saved = storage
    .getVocabulary(files)
    .items.filter((it) => it.word && String(it.meaning || '').trim());
  if (!saved.length) return null;

  const bankMeanings = loadBank(dataDir).map((w) => w.meaning);
  const total = Math.min(count, saved.length);
  const questions = [];

  for (let i = 0; i < total; i++) {
    const item = saved[i];
    const correct = item.meaning.trim();
    const pool = [...saved.map((s) => s.meaning.trim()), ...bankMeanings].filter(
      (m) => m && norm(m) !== norm(correct)
    );
    const unique = [...new Set(pool.map((m) => m.trim()))];
    const distractors = shuffle(unique).slice(0, 3);
    const options = shuffle([correct, ...distractors]);
    questions.push({
      wordId: item.id,
      word: item.word,
      prompt: `What does "${item.word}" mean?`,
      options,
    });
  }
  return { questions };
}

function checkQuizAnswer(files, wordId, selected) {
  const item = storage.getVocabulary(files).items.find((it) => it.id === wordId);
  if (!item) return null;
  return {
    wordId,
    word: item.word,
    correct: norm(selected) === norm(item.meaning),
    correctAnswer: item.meaning,
  };
}

module.exports = { loadBank, dailyWord, buildQuiz, checkQuizAnswer };
