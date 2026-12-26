'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Daily English practice: a built-in offline exercise bank (data/exercises.json).
 * Works without the AI model; answers are checked deterministically.
 */

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const DAY_MS = 24 * 60 * 60 * 1000;

let cache = null;

function loadBank(dataDir) {
  if (cache) return cache;
  const file = path.join(dataDir, 'exercises.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const exercises = Array.isArray(raw.exercises) ? raw.exercises : [];
  const byId = new Map(exercises.map((e) => [e.id, e]));
  cache = { exercises, byId };
  return cache;
}

function normalizeAnswer(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[.?!,;:"'`\-\u2013\u2014()\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function seededIndex(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  return hash;
}

/** Deterministic daily set: one exercise per level, rotating by date. */
function dailySet(dataDir, dateStr) {
  const { exercises } = loadBank(dataDir);
  const seed = seededIndex(dateStr);
  const picked = [];
  LEVELS.forEach((level, levelIdx) => {
    const pool = exercises.filter((e) => e.level === level);
    if (!pool.length) return;
    const idx = (seed + levelIdx * 3) % pool.length;
    picked.push(pool[idx]);
  });
  // Fallback if a level is empty in a custom bank.
  for (const ex of exercises) {
    if (picked.length >= 3) break;
    if (!picked.includes(ex)) picked.push(ex);
  }
  return picked.map((e) => ({
    id: e.id,
    level: e.level,
    type: e.type,
    question: e.question,
    options: e.options || null,
  }));
}

function checkAnswer(dataDir, exerciseId, answer) {
  const { byId } = loadBank(dataDir);
  const ex = byId.get(exerciseId);
  if (!ex) return null;
  const user = normalizeAnswer(answer);
  const accepted = [ex.answer, ...(ex.altAnswers || [])].map(normalizeAnswer);
  const correct = user.length > 0 && accepted.includes(user);
  return {
    exerciseId,
    correct,
    expected: ex.answer,
    explanation: ex.explanation,
  };
}

function getExercise(dataDir, exerciseId) {
  const { byId } = loadBank(dataDir);
  return byId.get(exerciseId) || null;
}

function daysBetween(fromDate, toDate) {
  const [y1, m1, d1] = fromDate.split('-').map(Number);
  const [y2, m2, d2] = toDate.split('-').map(Number);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS
  );
}

module.exports = { dailySet, checkAnswer, getExercise, normalizeAnswer, daysBetween, LEVELS };
