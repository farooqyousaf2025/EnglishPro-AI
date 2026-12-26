'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Local JSON/JSONL storage for EnglishPro AI.
 * All data stays inside the folders configured under the project directory.
 */

function defaultProgress() {
  return {
    createdAt: new Date().toISOString(),
    practice: {
      attempted: 0,
      correct: 0,
      byDate: {},
      lastDate: null,
      streak: 0,
    },
    featuresUsed: {},
  };
}

function initStorage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const files = {
    dir,
    history: path.join(dir, 'corrections.jsonl'),
    vocab: path.join(dir, 'vocabulary.json'),
    progress: path.join(dir, 'progress.json'),
  };
  if (!fs.existsSync(files.history)) fs.writeFileSync(files.history, '', 'utf8');
  if (!fs.existsSync(files.vocab)) {
    fs.writeFileSync(files.vocab, JSON.stringify({ items: [] }, null, 2), 'utf8');
  }
  if (!fs.existsSync(files.progress)) {
    fs.writeFileSync(files.progress, JSON.stringify(defaultProgress(), null, 2), 'utf8');
  }
  files.coach = path.join(dir, 'coach-sessions.json');
  if (!fs.existsSync(files.coach)) {
    fs.writeFileSync(files.coach, JSON.stringify({ sessions: {} }, null, 2), 'utf8');
  }
  return files;
}

// ---------- Speaking coach sessions (coach-sessions.json) ----------

function getCoachData(files) {
  const data = readJsonSafe(files.coach, { sessions: {} });
  if (!data.sessions || typeof data.sessions !== 'object') data.sessions = {};
  return data;
}

function pruneCoachSessions(data, max = 20) {
  const entries = Object.values(data.sessions);
  if (entries.length <= max) return;
  entries.sort((a, b) => String(a.updatedAt || a.createdAt).localeCompare(String(b.updatedAt || b.createdAt)));
  for (const old of entries.slice(0, entries.length - max)) delete data.sessions[old.id];
}

function createCoachSession(files, { scenarioId, title, opening }) {
  const data = getCoachData(files);
  const now = new Date().toISOString();
  const session = {
    id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    scenarioId,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [{ role: 'assistant', content: opening, ts: now }],
  };
  data.sessions[session.id] = session;
  pruneCoachSessions(data);
  writeJsonAtomic(files.coach, data);
  return session;
}

function getCoachSession(files, id) {
  const data = getCoachData(files);
  return data.sessions[id] || null;
}

function saveCoachSession(files, session) {
  const data = getCoachData(files);
  session.updatedAt = new Date().toISOString();
  data.sessions[session.id] = session;
  pruneCoachSessions(data);
  writeJsonAtomic(files.coach, data);
  return session;
}

function deleteCoachSession(files, id) {
  const data = getCoachData(files);
  if (data.sessions[id]) {
    delete data.sessions[id];
    writeJsonAtomic(files.coach, data);
  }
  return data;
}

function readJsonSafe(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

// ---------- History (corrections.jsonl) ----------

function appendHistory(files, entry) {
  fs.appendFileSync(files.history, JSON.stringify(entry) + '\n', 'utf8');
  return entry;
}

function readHistory(files, limit = 25) {
  try {
    const lines = fs
      .readFileSync(files.history, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    const items = [];
    for (let i = lines.length - 1; i >= 0 && items.length < limit; i--) {
      try {
        items.push(JSON.parse(lines[i]));
      } catch {
        /* skip malformed line */
      }
    }
    return items;
  } catch {
    return [];
  }
}

// ---------- Vocabulary (vocabulary.json) ----------

function getVocabulary(files) {
  const data = readJsonSafe(files.vocab, { items: [] });
  return Array.isArray(data.items) ? data : { items: [] };
}

function addVocabulary(files, { word, meaning, example, notes }) {
  const data = getVocabulary(files);
  const cleanWord = String(word || '').trim();
  if (!data.items.some((it) => it.word.toLowerCase() === cleanWord.toLowerCase())) {
    data.items.unshift({
      id: `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      word: cleanWord,
      meaning: String(meaning || '').trim(),
      example: String(example || '').trim(),
      notes: String(notes || '').trim(),
      addedAt: new Date().toISOString(),
    });
    writeJsonAtomic(files.vocab, data);
  }
  return data;
}

function deleteVocabulary(files, id) {
  const data = getVocabulary(files);
  const before = data.items.length;
  data.items = data.items.filter((it) => it.id !== id);
  if (data.items.length !== before) writeJsonAtomic(files.vocab, data);
  return data;
}

// ---------- Progress (progress.json) ----------

function getProgress(files) {
  const data = readJsonSafe(files.progress, defaultProgress());
  return { ...defaultProgress(), ...data, practice: { ...defaultProgress().practice, ...(data.practice || {}) } };
}

function updateProgress(files, mutator) {
  const data = getProgress(files);
  mutator(data);
  writeJsonAtomic(files.progress, data);
  return data;
}

function dateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDateKey(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function recordPractice(files, { date, correct }) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? date : dateKey();
  return updateProgress(files, (data) => {
    const p = data.practice;
    p.attempted += 1;
    if (correct) p.correct += 1;
    const entry = p.byDate[day] || { attempted: 0, correct: 0 };
    entry.attempted += 1;
    if (correct) entry.correct += 1;
    p.byDate[day] = entry;

    const today = dateKey();
    if (p.lastDate !== today) {
      if (p.lastDate === shiftDateKey(today, -1)) p.streak = (p.streak || 0) + 1;
      else p.streak = 1;
      p.lastDate = today;
    }
  });
}

function recordFeatureUse(files, feature) {
  return updateProgress(files, (data) => {
    data.featuresUsed[feature] = (data.featuresUsed[feature] || 0) + 1;
  });
}

module.exports = {
  initStorage,
  appendHistory,
  readHistory,
  getVocabulary,
  addVocabulary,
  deleteVocabulary,
  getProgress,
  updateProgress,
  recordPractice,
  recordFeatureUse,
  dateKey,
  shiftDateKey,
  getCoachData,
  createCoachSession,
  getCoachSession,
  saveCoachSession,
  deleteCoachSession,
};
