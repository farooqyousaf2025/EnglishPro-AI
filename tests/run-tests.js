'use strict';

/**
 * EnglishPro AI test suite.
 *
 * Phase A (always): syntax checks, JSON validation, prompt/data validation,
 *   unit tests, and full API integration against a local mock Ollama server.
 * Phase B (when Ollama is reachable and the models are built):
 *   real model tests (grammar x20, sentence, writing, academic modes, translation,
 *   Urdu explanation, vocabulary, word explorer, lesson, speaking coach),
 *   with memory and timing usage.
 *
 * Reports are written to tests/test-results/.
 * Usage: node tests/run-tests.js [--mock-only]
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TMP_DIR = path.join(__dirname, '.tmp');
const RESULTS_DIR = path.join(__dirname, 'test-results');
const MOCK_ONLY = process.argv.includes('--mock-only');

const { createApp } = require('../src/app');
const { loadConfig } = require('../src/config');
const { createMockOllama } = require('./mock-ollama');
const practice = require('../src/practice');
const prompts = require('../src/prompts');
const vocab = require('../src/vocab');
const coach = require('../src/coach');
const grammarCases = require('./grammar-cases');

const results = [];
const realOutputs = [];
const memoryReport = {};
let failCount = 0;

function record(group, name, status, detail = '') {
  results.push({ group, name, status, detail: String(detail).slice(0, 3000), ts: new Date().toISOString() });
  if (status === 'FAIL') failCount += 1;
  const icon = { PASS: 'PASS', FAIL: 'FAIL', SKIP: 'SKIP', INFO: 'INFO' }[status] || status;
  console.log(`[${icon}] ${group} :: ${name}${detail ? ' — ' + String(detail).slice(0, 300) : ''}`);
}

function check(group, name, condition, detail = '') {
  record(group, name, condition ? 'PASS' : 'FAIL', detail);
  return Boolean(condition);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { status: res.status, data };
}

function postJson(url, body) {
  return fetchJson(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function listen(app) {
  return new Promise((resolve) => {
    app.server.listen(0, '127.0.0.1', () => {
      resolve(`http://127.0.0.1:${app.server.address().port}`);
    });
  });
}

function close(app) {
  return new Promise((resolve) => app.server.close(() => resolve()));
}

function rmrf(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// Phase A1: Static validation
// ---------------------------------------------------------------------------

function testStatic() {
  const group = 'static';
  const jsFiles = [
    'server.js',
    'src/config.js',
    'src/storage.js',
    'src/prompts.js',
    'src/ollama.js',
    'src/practice.js',
    'src/vocab.js',
    'src/coach.js',
    'src/app.js',
    'public/app.js',
    'tests/mock-ollama.js',
    'tests/run-tests.js',
    'tests/grammar-cases.js',
    'scripts/download-ollama.js',
  ];
  let syntaxOk = true;
  for (const rel of jsFiles) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) {
      syntaxOk = false;
      record(group, `syntax:${rel}`, 'FAIL', 'file missing');
      continue;
    }
    const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (res.status !== 0) {
      syntaxOk = false;
      record(group, `syntax:${rel}`, 'FAIL', (res.stderr || '').trim().slice(0, 500));
    }
  }
  check(group, 'Node syntax check (all JS files)', syntaxOk, `${jsFiles.length} files checked`);

  const jsonFiles = [
    'config/app.config.json',
    'data/exercises.json',
    'data/scenarios.json',
    'data/vocab-bank.json',
    'package.json',
  ];
  for (const rel of jsonFiles) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
      check(group, `valid JSON: ${rel}`, data && typeof data === 'object');
    } catch (err) {
      check(group, `valid JSON: ${rel}`, false, err.message);
    }
  }

  const cfg = loadConfig();
  check(group, 'config: appName is EnglishPro AI', cfg.appName === 'EnglishPro AI', cfg.appName);
  check(group, 'config: fast model is englishpro-ai', cfg.ollama.model === 'englishpro-ai', cfg.ollama.model);
  check(group, 'config: num_ctx is 1024', cfg.ollama.numCtx === 1024, String(cfg.ollama.numCtx));
  check(group, 'config: host is 127.0.0.1', cfg.host === '127.0.0.1', cfg.host);
  check(group, 'config: ollama url is local', /^http:\/\/(127\.0\.0\.1|localhost):11434$/.test(cfg.ollama.url), cfg.ollama.url);
  const profiles = cfg.ollama.profiles || {};
  check(
    group,
    'config: fast profile (englishpro-ai / qwen2.5:0.5b / 1024)',
    profiles.fast && profiles.fast.model === 'englishpro-ai' && profiles.fast.baseModel === 'qwen2.5:0.5b' && profiles.fast.numCtx === 1024
  );
  check(
    group,
    'config: optional quality profile (englishpro-ai-1.5b / qwen2.5:1.5b / 2048)',
    profiles.quality && profiles.quality.model === 'englishpro-ai-1.5b' && profiles.quality.baseModel === 'qwen2.5:1.5b' && profiles.quality.numCtx === 2048
  );

  const promptFiles = fs.readdirSync(path.join(ROOT, 'prompts')).filter((f) => f.endsWith('.txt'));
  let promptsOk = promptFiles.length >= 14;
  for (const f of promptFiles) {
    const text = fs.readFileSync(path.join(ROOT, 'prompts', f), 'utf8').trim();
    if (text.length < 40) {
      promptsOk = false;
      record(group, `prompt:${f}`, 'FAIL', 'too short');
    }
  }
  check(group, 'prompts: all prompt files exist and are non-empty', promptsOk, `${promptFiles.length} prompt files`);
  check(group, 'prompts: system prompt forbids invented facts', /Never invent facts/i.test(prompts.readPrompt(cfg.promptsDir, 'system-prompt.txt')));
  check(group, 'prompts: academic task prompts exist', prompts.ACADEMIC_TASKS.length === 4);
  for (const t of prompts.ACADEMIC_TASKS) {
    check(group, `prompts: academic task "${t.id}" file exists`, fs.existsSync(path.join(cfg.promptsDir, t.promptFile)), t.promptFile);
    check(group, `prompts: academic task "${t.id}" Urdu file exists`, fs.existsSync(path.join(cfg.promptsDir, t.urduPromptFile)), t.urduPromptFile);
  }
  for (const f of prompts.FEATURES.filter((x) => x.explainOption && x.urduPromptFile)) {
    check(group, `prompts: Urdu explanation variant exists for "${f.id}"`, fs.existsSync(path.join(cfg.promptsDir, f.urduPromptFile)), f.urduPromptFile);
  }

  const modelfile = fs.readFileSync(path.join(ROOT, 'models', 'Modelfile'), 'utf8');
  check(group, 'Modelfile: FROM qwen2.5:0.5b', /FROM qwen2\.5:0\.5b/.test(modelfile));
  check(group, 'Modelfile: num_ctx 1024', /PARAMETER num_ctx 1024/.test(modelfile));
  check(group, 'Modelfile: has SYSTEM prompt', /SYSTEM """/.test(modelfile));

  // Exercise bank
  const bank = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'exercises.json'), 'utf8'));
  const ex = bank.exercises || [];
  check(group, 'exercises: at least 20 exercises', ex.length >= 20, String(ex.length));
  const levels = new Set(ex.map((e) => e.level));
  check(group, 'exercises: has beginner/intermediate/advanced', ['beginner', 'intermediate', 'advanced'].every((l) => levels.has(l)));
  check(group, 'exercises: ids are unique', new Set(ex.map((e) => e.id)).size === ex.length);
  check(
    group,
    'exercises: every exercise has question, answer, explanation',
    ex.every((e) => e.question && e.answer && e.explanation && ['mcq', 'fill-blank', 'correct-error'].includes(e.type))
  );
  check(
    group,
    'exercises: mcq answers exist in options',
    ex.filter((e) => e.type === 'mcq').every((e) => Array.isArray(e.options) && e.options.includes(e.answer))
  );

  // Vocabulary bank
  const vbank = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'vocab-bank.json'), 'utf8'));
  const words = vbank.words || [];
  check(group, 'vocab bank: at least 30 words', words.length >= 30, String(words.length));
  check(group, 'vocab bank: unique words', new Set(words.map((w) => w.word)).size === words.length);
  check(
    group,
    'vocab bank: every word has meaning, Urdu meaning, Urdu script, synonyms, antonyms, example',
    words.every(
      (w) =>
        w.word &&
        w.meaning &&
        w.urduMeaning &&
        /[\u0600-\u06FF]/.test(w.urduMeaning) &&
        Array.isArray(w.synonyms) &&
        w.synonyms.length >= 2 &&
        Array.isArray(w.antonyms) &&
        w.antonyms.length >= 1 &&
        w.example
    )
  );

  // Scenarios
  const sc = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'scenarios.json'), 'utf8'));
  const scenarios = sc.scenarios || [];
  check(group, 'scenarios: at least 5 scenarios', scenarios.length >= 5, String(scenarios.length));
  check(group, 'scenarios: unique ids', new Set(scenarios.map((s) => s.id)).size === scenarios.length);
  check(
    group,
    'scenarios: every scenario has title, level, role, goal, opening',
    scenarios.every((s) => s.id && s.title && s.level && s.role && s.goal && s.opening)
  );

  // Docs & instructions
  const agents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  check(group, 'AGENTS.md: renamed to EnglishPro AI / englishpro-ai', agents.includes('Project Name: EnglishPro AI') && agents.includes('englishpro-ai'));
  check(group, 'AGENTS.md: backup exists in backups/', fs.existsSync(path.join(ROOT, 'backups', 'AGENTS.md.backup-2026-12-25')));
}

// ---------------------------------------------------------------------------
// Phase A2: Unit tests (prompts, practice, vocab, coach)
// ---------------------------------------------------------------------------

function testUnits() {
  const group = 'unit';
  const cfg = loadConfig();

  // Prompt assembly
  const g = prompts.buildMessages(cfg, 'grammar', 'She go to school.');
  check(group, 'buildMessages: grammar includes task and input', g.messages[1].content.includes('Task: Correct the grammar') && g.messages[1].content.includes('Input: She go to school.'));
  check(group, 'buildMessages: Urdu explanation flag adds Urdu instruction', prompts.buildMessages(cfg, 'grammar', 'x', { explainInUrdu: true }).messages[0].content.includes('Urdu script'));
  check(
    group,
    'buildMessages: explainInUrdu selects the Urdu prompt variant',
    prompts.buildMessages(cfg, 'grammar', 'x', { explainInUrdu: true }).messages[1].content.includes('Write the Explanation and Grammar Lesson in simple Urdu script')
  );
  check(
    group,
    'buildMessages: explainInUrdu selects Urdu academic / sentence / writing / lesson prompts',
    ['sentence', 'writing', 'lesson', 'academic'].every((id) => prompts.buildMessages(cfg, id, 'x', { explainInUrdu: true }).messages[1].content.includes('simple Urdu script'))
  );
  check(group, 'hasUrduScript: detects Urdu script but not Roman Urdu / English', prompts.hasUrduScript('مجھے کل اسکول جانا ہے') && !prompts.hasUrduScript('mujhe kal school jana hai') && !prompts.hasUrduScript('Hello world'));
  check(
    group,
    'needsQualityModel: true for Urdu explanation and Urdu script input, false for plain English',
    prompts.needsQualityModel('grammar', 'x', { explainInUrdu: true }) &&
      prompts.needsQualityModel('translate', 'مجھے کل اسکول جانا ہے', {}) &&
      !prompts.needsQualityModel('grammar', 'She go to school.', {})
  );
  check(group, 'buildMessages: explainInUrdu ignored for translate', !prompts.buildMessages(cfg, 'translate', 'x', { explainInUrdu: true }).messages[0].content.includes('Urdu script'));
  check(
    group,
    'buildMessages: translate to-english prompt',
    prompts.buildMessages(cfg, 'translate', 'x', { direction: 'to-english' }).messages[1].content.includes("Translate the user's text into English")
  );
  check(
    group,
    'buildMessages: translate to-urdu prompt',
    prompts.buildMessages(cfg, 'translate', 'x', { direction: 'to-urdu' }).messages[1].content.includes("Translate the user's English text into Urdu")
  );
  check(
    group,
    'buildMessages: academic default is proofreading prompt',
    prompts.buildMessages(cfg, 'academic', 'x').messages[1].content.includes("Improve the user's academic or research text")
  );
  for (const t of prompts.ACADEMIC_TASKS) {
    const msg = prompts.buildMessages(cfg, 'academic', 'x', { academicTask: t.id }).messages[1].content;
    check(group, `buildMessages: academic task "${t.id}" uses ${t.promptFile}`, msg.includes(t.promptFile.replace('.txt', '')) || msg.includes(prompts.readPrompt(cfg.promptsDir, t.promptFile).split('\n')[0].slice(0, 40)));
  }
  check(group, 'buildMessages: unknown academic task falls back to proofread', prompts.resolveAcademicTask({ academicTask: 'zzz' }).id === 'proofread');
  check(group, 'buildMessages: word explorer prompt', prompts.buildMessages(cfg, 'word', 'concise').messages[1].content.includes('Task: Explain the English word'));
  let threw = false;
  try {
    prompts.buildMessages(cfg, 'unknown', 'x');
  } catch {
    threw = true;
  }
  check(group, 'buildMessages: unknown feature throws', threw);

  // Practice logic
  const a = practice.dailySet(cfg.dataDir, '2026-12-25');
  const b = practice.dailySet(cfg.dataDir, '2026-12-25');
  const c = practice.dailySet(cfg.dataDir, '2026-12-26');
  check(group, 'practice.dailySet: returns 3 exercises', a.length === 3, a.map((e) => e.id).join(','));
  check(group, 'practice.dailySet: deterministic for same date', JSON.stringify(a) === JSON.stringify(b));
  check(group, 'practice.dailySet: one per level', new Set(a.map((e) => e.level)).size === 3);
  check(group, 'practice.dailySet: changes across dates', JSON.stringify(a) !== JSON.stringify(c));
  check(group, 'practice.dailySet: hides answers', a.every((e) => !('answer' in e) && !('explanation' in e)));
  const r1 = practice.checkAnswer(cfg.dataDir, 'b3', 'he doesnt like tea');
  check(group, 'practice.checkAnswer: accepts case/punctuation-insensitive answer', r1 && r1.correct === true);
  const r2 = practice.checkAnswer(cfg.dataDir, 'b3', 'He does not like tea.');
  check(group, 'practice.checkAnswer: accepts alternative answer', r2 && r2.correct === true);
  const r3 = practice.checkAnswer(cfg.dataDir, 'b3', 'He do not like tea.');
  check(group, 'practice.checkAnswer: rejects wrong answer', r3 && r3.correct === false && /doesn't/i.test(r3.expected));
  check(group, 'practice.checkAnswer: unknown exercise returns null', practice.checkAnswer(cfg.dataDir, 'nope', 'x') === null);

  // Daily word
  const d1 = vocab.dailyWord(cfg.dataDir, '2026-12-25');
  const d2 = vocab.dailyWord(cfg.dataDir, '2026-12-25');
  check(group, 'vocab.dailyWord: deterministic for date', d1.word === d2.word && d1.word);
  check(group, 'vocab.dailyWord: includes Urdu meaning in script', /[\u0600-\u06FF]/.test(d1.urduMeaning || ''));
  const distinct = new Set();
  for (let day = 1; day <= 10; day++) distinct.add(vocab.dailyWord(cfg.dataDir, `2026-12-${String(day).padStart(2, '0')}`).word);
  check(group, 'vocab.dailyWord: rotates across dates', distinct.size >= 3, `${distinct.size} distinct words in 10 days`);

  // Coach prompt assembly
  const scenario = coach.getScenario(cfg.dataDir, 'interview');
  check(group, 'coach: scenario lookup works', scenario && scenario.title === 'Job Interview');
  const history = [];
  for (let i = 0; i < 12; i++) history.push({ role: i % 2 === 0 ? 'assistant' : 'user', content: `msg-${i}` });
  const cm = coach.buildCoachMessages(cfg, scenario, history, 'My name is Ali.');
  check(group, 'coach.buildCoachMessages: system has role + scenario + rule', cm[0].role === 'system' && cm[0].content.includes('Your role:') && cm[0].content.includes('Job Interview'));
  check(group, 'coach.buildCoachMessages: history trimmed to last 8 + new user message', cm.length === 1 + 8 + 1 && cm[cm.length - 1].content === 'My name is Ali.', `messages=${cm.length}`);
  check(group, 'coach.buildCoachMessages: first trimmed history message is msg-4', cm[1].content === 'msg-4');
}

// ---------------------------------------------------------------------------
// Phase A3: Mock Ollama integration
// ---------------------------------------------------------------------------

async function testMockIntegration() {
  const group = 'mock-api';
  const mock = createMockOllama();
  const mockUrl = await mock.start();
  const storageDir = path.join(TMP_DIR, 'mock-storage');
  rmrf(storageDir);

  const app = createApp({ port: 0, ollamaUrl: mockUrl, storageDir });
  const base = await listen(app);
  let chatCount = 0;
  async function chat(payload) {
    const r = await postJson(base + '/api/chat', payload);
    if (r.status === 200 && r.data.ok) chatCount += 1;
    return r;
  }

  // Health
  let res = await fetchJson(base + '/api/health');
  check(group, 'GET /api/health: ok with mock Ollama', res.status === 200 && res.data.ok && res.data.ollama.reachable && res.data.ollama.modelInstalled);
  const profs = (res.data.ollama.profiles || []).map((p) => `${p.id}:${p.installed}`);
  check(group, 'GET /api/health: lists profiles with install status', profs.includes('fast:true') && profs.includes('quality:true'), profs.join(','));

  // Static files
  res = await fetch(base + '/index.html').then(async (r) => ({ status: r.status, text: await r.text() }));
  check(group, 'GET /: serves frontend with new name', res.status === 200 && res.text.includes('EnglishPro AI'));
  const css = await fetch(base + '/styles.css');
  check(group, 'GET /styles.css: serves css', css.status === 200);
  const trav = await fetch(base + '/%2e%2e%2fconfig%2fapp.config.json');
  check(group, 'static: path traversal is blocked', trav.status === 403 || trav.status === 404, `status ${trav.status}`);

  // Features list
  res = await fetchJson(base + '/api/features');
  const features = res.data.features || [];
  const featureIds = features.map((f) => f.id);
  check(group, 'GET /api/features: 8 features including word explorer', featureIds.length === 8 && featureIds.includes('word'), featureIds.join(','));
  const academicFeature = features.find((f) => f.id === 'academic');
  check(group, 'GET /api/features: academic exposes 4 tasks', academicFeature && Array.isArray(academicFeature.academicTasks) && academicFeature.academicTasks.length === 4);

  // Chat for every feature
  const samples = {
    grammar: 'She go to school every day.',
    sentence: 'I want that you send me the file quickly.',
    writing: 'i am write to apply the job.',
    academic: 'The result shows that our method is very good.',
    translate: 'mujhe kal school jana hai',
    vocabulary: 'The food was very good and I was very happy.',
    word: 'concise',
    lesson: 'When do we use a and an?',
  };
  const expectedLabels = {
    grammar: 'Corrected Sentence:',
    sentence: 'Improved Version:',
    writing: 'Improved Text:',
    academic: 'Improved Text:',
    translate: 'English Translation:',
    vocabulary: 'Vocabulary Upgrades:',
    word: 'Urdu Meaning:',
    lesson: 'Explanation:',
  };

  for (const f of features) {
    mock.requests.length = 0;
    const payload = { feature: f.id, text: samples[f.id], explainInUrdu: f.id === 'grammar', profile: 'fast' };
    if (f.id === 'translate') payload.direction = 'to-english';
    const c = await chat(payload);
    const req = mock.requests[0];
    const labelOk = (c.data.result || '').includes(expectedLabels[f.id]);
    check(group, `POST /api/chat [${f.id}]: returns formatted result`, c.status === 200 && c.data.ok && labelOk, c.data.error || '');
    const opts = req ? req.body.options : {};
    const autoQuality = f.id === 'grammar'; // explainInUrdu → auto quality profile when installed
    const expectModel = autoQuality ? 'englishpro-ai-1.5b' : 'englishpro-ai';
    const expectCtx = autoQuality ? 2048 : 1024;
    const expectCap = autoQuality ? Math.round(f.maxOutput * 1.5) : f.maxOutput;
    check(
      group,
      autoQuality
        ? `POST /api/chat [${f.id}]: Urdu explanation auto-routes fast → quality (1.5B, num_ctx 2048)`
        : `POST /api/chat [${f.id}]: fast profile → englishpro-ai, num_ctx 1024, output cap`,
      req && req.body.model === expectModel && opts.num_ctx === expectCtx && opts.num_predict === expectCap && req.body.stream === false && req.body.keep_alive === '10m',
      JSON.stringify({ model: req && req.body.model, opts })
    );
    if (f.id === 'grammar') {
      check(group, 'mock: grammar explainInUrdu adds Urdu script instruction', req && req.system.includes('Urdu script'));
      check(group, 'mock: grammar explainInUrdu uses the Urdu prompt variant', req && req.task === 'grammar' && req.user.includes('simple Urdu script'));
      check(group, 'mock: grammar explainInUrdu records autoRoutedFrom=fast in meta and history', c.data.meta && c.data.meta.autoRoutedFrom === 'fast');
    }
    if (f.id === 'translate') {
      check(group, 'mock: translate direction=to-english selects Urdu→English prompt', req && req.task === 'translate-to-english', req && req.task);
    }
    if (f.id === 'word') {
      check(group, 'mock: word explorer uses word-details prompt', req && req.task === 'word', req && req.task);
    }
    check(
      group,
      `POST /api/chat [${f.id}]: returns timing metadata`,
      c.data.meta && c.data.meta.durationMs === 1250 && c.data.meta.evalCount === 45 && c.data.meta.profile === (autoQuality ? 'quality' : 'fast')
    );
  }

  // Academic task variants
  for (const task of ['literature', 'proposal', 'presentation']) {
    mock.requests.length = 0;
    const c = await chat({
      feature: 'academic',
      text: 'Many studies has done on online learning. Smith (2020) said it is good.',
      academicTask: task,
      profile: 'fast',
    });
    const req = mock.requests[0];
    check(group, `academic task "${task}": selects right prompt + returns labels`, c.status === 200 && req && req.task === `academic-${task}` && c.data.result.includes('Important Changes:'), req && req.task);
  }
  mock.requests.length = 0;
  let c = await chat({ feature: 'academic', text: 'test text', profile: 'fast' });
  check(group, 'academic default task uses proofreading prompt', mock.requests[0] && mock.requests[0].task === 'academic');

  // Quality profile
  mock.requests.length = 0;
  c = await chat({ feature: 'grammar', text: 'She go to school.', profile: 'quality' });
  const qreq = mock.requests[0];
  check(
    group,
    'quality profile → englishpro-ai-1.5b, num_ctx 2048, 1.5x output cap',
    c.status === 200 && qreq && qreq.body.model === 'englishpro-ai-1.5b' && qreq.body.options.num_ctx === 2048 && qreq.body.options.num_predict === Math.round(256 * 1.5) && c.data.meta.profile === 'quality',
    JSON.stringify(qreq && qreq.body.options)
  );

  // Missing profile model → 409; Urdu auto-routing falls back to fast when quality is not installed
  mock.state.models = ['englishpro-ai:latest', 'qwen2.5:0.5b'];
  c = await chat({ feature: 'grammar', text: 'She go to school.', profile: 'quality' });
  check(group, 'POST /api/chat: profile model not installed → 409 MODEL_NOT_INSTALLED', c.status === 409 && c.data.code === 'MODEL_NOT_INSTALLED', c.data.error);
  res = await fetchJson(base + '/api/health');
  check(group, 'health: quality profile reported not installed', (res.data.ollama.profiles.find((p) => p.id === 'quality') || {}).installed === false);
  mock.requests.length = 0;
  c = await chat({ feature: 'grammar', text: 'She go to school.', explainInUrdu: true, profile: 'fast' });
  check(
    group,
    'Urdu explanation falls back to fast when quality model is not installed',
    c.status === 200 && mock.requests[0] && mock.requests[0].body.model === 'englishpro-ai' && mock.requests[0].body.options.num_ctx === 1024 && c.data.meta.profile === 'fast' && !c.data.meta.autoRoutedFrom
  );
  mock.state.models = ['englishpro-ai:latest', 'englishpro-ai-1.5b:latest', 'qwen2.5:0.5b', 'qwen2.5:1.5b'];

  // Translation: Urdu script auto-routes to quality when installed
  mock.requests.length = 0;
  c = await chat({ feature: 'translate', text: 'مجھے کل اسکول جانا ہے', direction: 'to-english', profile: 'fast' });
  check(
    group,
    'translate (Urdu script): auto-routes fast → quality when installed',
    c.status === 200 && mock.requests[0] && mock.requests[0].body.model === 'englishpro-ai-1.5b' && mock.requests[0].body.options.num_ctx === 2048 && c.data.meta.profile === 'quality' && c.data.meta.autoRoutedFrom === 'fast',
    JSON.stringify({ model: mock.requests[0] && mock.requests[0].body.model, meta: c.data.meta })
  );

  // Translation: to-urdu direction + default
  mock.requests.length = 0;
  c = await chat({ feature: 'translate', text: 'I have to go to school tomorrow.', direction: 'to-urdu' });
  check(
    group,
    'translate to-urdu: Urdu prompt + labels',
    c.status === 200 && mock.requests[0].task === 'translate-to-urdu' && c.data.result.includes('Urdu Translation:') && c.data.result.includes('Roman Urdu Translation:')
  );
  mock.requests.length = 0;
  c = await chat({ feature: 'translate', text: 'mujhe kal school jana hai' });
  check(group, 'translate: default direction is Urdu→English', c.status === 200 && mock.requests[0].task === 'translate-to-english' && c.data.result.includes('English Translation:'));

  // Validation errors
  res = await postJson(base + '/api/chat', { feature: 'grammar', text: '   ' });
  check(group, 'POST /api/chat: empty text → 400 EMPTY_TEXT', res.status === 400 && res.data.code === 'EMPTY_TEXT');
  res = await postJson(base + '/api/chat', { feature: 'nope', text: 'x' });
  check(group, 'POST /api/chat: unknown feature → 400 BAD_FEATURE', res.status === 400 && res.data.code === 'BAD_FEATURE');
  res = await postJson(base + '/api/chat', { feature: 'grammar', text: 'a'.repeat(5000) });
  check(group, 'POST /api/chat: too long text → 400 TEXT_TOO_LONG', res.status === 400 && res.data.code === 'TEXT_TOO_LONG');
  res = await postJson(base + '/api/chat', { feature: 'word', text: 'a'.repeat(200) });
  check(group, 'POST /api/chat: word explorer enforces 120 char limit', res.status === 400 && res.data.code === 'TEXT_TOO_LONG');
  res = await fetch(base + '/api/unknown').then((r) => r.status);
  check(group, 'GET /api/unknown → 404', res === 404);

  // History (8 features + 3 academic variants + 1 academic default + 1 quality + 1 to-urdu + 1 default translate)
  const expectedChats = chatCount;
  res = await fetchJson(base + '/api/history?limit=100');
  check(group, `GET /api/history: stores all ${expectedChats} chats`, res.status === 200 && res.data.items.length === expectedChats, `items=${(res.data.items || []).length}`);
  const lines = fs.readFileSync(path.join(storageDir, 'corrections.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean);
  check(group, `storage: corrections.jsonl has ${expectedChats} JSONL entries`, lines.length === expectedChats);
  const firstHist = (res.data.items || [])[0] || {};
  check(group, 'history: newest first with input/output/profile metadata', firstHist.feature === 'translate' && typeof firstHist.output === 'string' && firstHist.input && firstHist.ts && firstHist.profile === 'fast');
  const qualityHist = (res.data.items || []).find((h) => h.profile === 'quality');
  check(group, 'history: records profile + model for quality request', qualityHist && qualityHist.model === 'englishpro-ai-1.5b');

  // Vocabulary: daily word
  res = await fetchJson(base + '/api/vocabulary/daily?date=2026-12-25');
  check(group, 'GET /api/vocabulary/daily: returns word with Urdu meaning', res.status === 200 && res.data.word && res.data.word.word && /[\u0600-\u06FF]/.test(res.data.word.urduMeaning), res.data.word && res.data.word.word);
  const w1 = res.data.word.word;
  res = await fetchJson(base + '/api/vocabulary/daily?date=2026-12-25');
  check(group, 'GET /api/vocabulary/daily: deterministic for same date', res.data.word.word === w1);

  // Vocabulary: quiz with no saved words
  res = await fetchJson(base + '/api/vocabulary/quiz');
  check(group, 'GET /api/vocabulary/quiz: empty quiz message when no saved words', res.status === 200 && res.data.questions.length === 0 && /Save at least one word/.test(res.data.message || ''));

  // Vocabulary CRUD
  res = await postJson(base + '/api/vocabulary', { word: 'Meticulous', meaning: 'very careful', example: 'She kept meticulous notes.', notes: 'formal' });
  check(group, 'POST /api/vocabulary: adds word', res.status === 200 && res.data.items.length === 1 && res.data.items[0].word === 'Meticulous');
  res = await postJson(base + '/api/vocabulary', { word: 'meticulous', meaning: 'dup' });
  check(group, 'POST /api/vocabulary: duplicate word is ignored', res.status === 200 && res.data.items.length === 1);
  res = await postJson(base + '/api/vocabulary', { word: 'Delighted', meaning: 'very pleased' });
  check(group, 'POST /api/vocabulary: adds second word', res.data.items.length === 2);
  res = await postJson(base + '/api/vocabulary', { word: '' });
  check(group, 'POST /api/vocabulary: empty word → 400', res.status === 400);

  // Vocabulary quiz with saved words
  res = await fetchJson(base + '/api/vocabulary/quiz');
  const quizQs = res.data.questions || [];
  check(group, 'GET /api/vocabulary/quiz: 2 questions for 2 saved words', res.status === 200 && quizQs.length === 2, `questions=${quizQs.length}`);
  check(group, 'quiz: every question has 4 unique options incl. correct meaning', quizQs.length === 2 && quizQs.every((q) => q.options.length === 4 && new Set(q.options).size === 4));
  const qMeticulous = quizQs.find((q) => q.word === 'Meticulous') || quizQs[0];
  check(group, 'quiz: includes correct meaning as an option', qMeticulous && qMeticulous.options.includes('very careful'), qMeticulous && qMeticulous.options.join(' | '));
  res = await postJson(base + '/api/vocabulary/quiz/check', { wordId: qMeticulous.wordId, selected: 'very careful' });
  check(group, 'POST /api/vocabulary/quiz/check: correct answer', res.status === 200 && res.data.correct === true && res.data.correctAnswer === 'very careful');
  res = await postJson(base + '/api/vocabulary/quiz/check', { wordId: qMeticulous.wordId, selected: 'not the meaning' });
  check(group, 'POST /api/vocabulary/quiz/check: wrong answer reveals correct', res.status === 200 && res.data.correct === false && res.data.correctAnswer === 'very careful');
  res = await postJson(base + '/api/vocabulary/quiz/check', { wordId: qMeticulous.wordId, selected: '' });
  check(group, 'POST /api/vocabulary/quiz/check: empty selection → 400', res.status === 400);
  res = await postJson(base + '/api/vocabulary/quiz/check', { wordId: 'zzz', selected: 'x' });
  check(group, 'POST /api/vocabulary/quiz/check: unknown word → 404', res.status === 404);

  // Vocabulary delete
  const vocabBefore = await fetchJson(base + '/api/vocabulary');
  const delightedId = (vocabBefore.data.items.find((i) => i.word === 'Delighted') || {}).id;
  res = await fetchJson(base + '/api/vocabulary/' + encodeURIComponent(delightedId), { method: 'DELETE' });
  check(group, 'DELETE /api/vocabulary/:id: removes one word', res.status === 200 && res.data.items.length === 1 && res.data.items[0].word === 'Meticulous');
  const vocabFile = JSON.parse(fs.readFileSync(path.join(storageDir, 'vocabulary.json'), 'utf8'));
  check(group, 'storage: vocabulary.json persisted', Array.isArray(vocabFile.items) && vocabFile.items.length === 1);
  res = await fetchJson(base + '/api/vocabulary/quiz');
  check(group, 'GET /api/vocabulary/quiz: 1 question after deleting a word', res.status === 200 && res.data.questions.length === 1);

  // Speaking coach: scenarios
  res = await fetchJson(base + '/api/coach/scenarios');
  const scenarios = res.data.scenarios || [];
  check(group, 'GET /api/coach/scenarios: returns scenarios', res.status === 200 && scenarios.length >= 5, `${scenarios.length} scenarios`);
  check(group, 'coach scenarios: contain title, level, role, opening', scenarios.every((s) => s.id && s.title && s.level && s.role && s.opening));

  // Speaking coach: start
  res = await postJson(base + '/api/coach/start', { scenarioId: 'interview' });
  const coachSession = res.data.session;
  check(
    group,
    'POST /api/coach/start: creates session with opening message',
    res.status === 200 && coachSession && coachSession.id && coachSession.messages.length === 1 && coachSession.messages[0].role === 'assistant' && coachSession.messages[0].content.length > 5,
    res.data.error || ''
  );
  res = await postJson(base + '/api/coach/start', { scenarioId: 'nope' });
  check(group, 'POST /api/coach/start: unknown scenario → 404', res.status === 404 && res.data.code === 'SCENARIO_NOT_FOUND');

  // Speaking coach: reply
  mock.requests.length = 0;
  res = await postJson(base + '/api/coach/reply', { sessionId: coachSession.id, message: 'My name is Ali and I am a student.', profile: 'fast' });
  const creq = mock.requests[0];
  check(group, 'POST /api/coach/reply: returns coach reply and updates session', res.status === 200 && res.data.reply && res.data.session.messages.length === 3 && res.data.session.messages[1].role === 'user' && res.data.session.messages[2].role === 'assistant', res.data.error || '');
  check(group, 'coach reply: mock received coach task with scenario + num_ctx 1024 + 180 output cap', creq && creq.task === 'coach' && creq.system.includes('Job Interview') && creq.body.model === 'englishpro-ai' && creq.body.options.num_ctx === 1024 && creq.body.options.num_predict === 180, creq && creq.task);
  check(group, 'coach reply: mock response includes Tip line', (res.data.reply || '').includes('Tip:'));
  res = await postJson(base + '/api/coach/reply', { sessionId: coachSession.id, message: '   ' });
  check(group, 'POST /api/coach/reply: empty message → 400', res.status === 400 && res.data.code === 'EMPTY_MESSAGE');
  res = await postJson(base + '/api/coach/reply', { sessionId: coachSession.id, message: 'x'.repeat(450) });
  check(group, 'POST /api/coach/reply: too long message → 400', res.status === 400 && res.data.code === 'MESSAGE_TOO_LONG');
  res = await postJson(base + '/api/coach/reply', { sessionId: 'nope', message: 'hello' });
  check(group, 'POST /api/coach/reply: unknown session → 404', res.status === 404 && res.data.code === 'SESSION_NOT_FOUND');

  // Coach quality profile
  res = await postJson(base + '/api/coach/start', { scenarioId: 'daily' });
  const coachSession2 = res.data.session;
  mock.requests.length = 0;
  res = await postJson(base + '/api/coach/reply', { sessionId: coachSession2.id, message: 'I am fine, thank you.', profile: 'quality' });
  check(group, 'coach reply (quality profile): uses englishpro-ai-1.5b + num_ctx 2048', res.status === 200 && mock.requests[0] && mock.requests[0].body.model === 'englishpro-ai-1.5b' && mock.requests[0].body.options.num_ctx === 2048);

  // Coach session load/delete + persistence
  res = await fetchJson(base + '/api/coach/sessions/' + encodeURIComponent(coachSession.id));
  check(group, 'GET /api/coach/sessions/:id: returns saved session', res.status === 200 && res.data.session.messages.length === 3 && res.data.scenario && res.data.scenario.id === 'interview');
  const coachFile = JSON.parse(fs.readFileSync(path.join(storageDir, 'coach-sessions.json'), 'utf8'));
  check(group, 'storage: coach-sessions.json persisted 2 sessions', Object.keys(coachFile.sessions).length === 2);
  res = await fetchJson(base + '/api/coach/sessions/' + encodeURIComponent(coachSession.id), { method: 'DELETE' });
  check(group, 'DELETE /api/coach/sessions/:id: removes session', res.status === 200 && res.data.ok === true);
  res = await fetchJson(base + '/api/coach/sessions/' + encodeURIComponent(coachSession.id));
  check(group, 'GET deleted coach session → 404', res.status === 404);

  // Practice
  res = await fetchJson(base + '/api/practice/daily?date=2026-12-25');
  const daily = res.data.exercises || [];
  check(group, 'GET /api/practice/daily: returns 3 exercises', res.status === 200 && daily.length === 3, daily.map((e) => e.id).join(','));
  const cfg = loadConfig();
  const ex1 = practice.getExercise(cfg.dataDir, daily[0].id);
  const ex2 = practice.getExercise(cfg.dataDir, daily[1].id);
  res = await postJson(base + '/api/practice/check', { exerciseId: ex1.id, answer: ex1.answer, date: '2026-12-25' });
  check(
    group,
    'POST /api/practice/check: correct answer recorded',
    res.status === 200 && res.data.correct === true && res.data.progress.practice.attempted === 1 && res.data.progress.practice.correct === 1 && res.data.progress.practice.streak === 1
  );
  res = await postJson(base + '/api/practice/check', { exerciseId: ex2.id, answer: 'definitely wrong answer', date: '2026-12-25' });
  check(
    group,
    'POST /api/practice/check: wrong answer recorded with explanation',
    res.status === 200 && res.data.correct === false && /[a-z]/i.test(res.data.explanation) && res.data.progress.practice.attempted === 2 && res.data.progress.practice.correct === 1
  );
  res = await postJson(base + '/api/practice/check', { exerciseId: 'zzz', answer: 'x' });
  check(group, 'POST /api/practice/check: unknown exercise → 404', res.status === 404);
  res = await postJson(base + '/api/practice/check', { exerciseId: ex1.id, answer: '' });
  check(group, 'POST /api/practice/check: empty answer → 400', res.status === 400);
  res = await fetchJson(base + '/api/progress');
  check(
    group,
    'GET /api/progress: tracks practice + feature usage incl. coach and word',
    res.data.progress.practice.attempted === 2 &&
      res.data.progress.featuresUsed.coach === 2 &&
      res.data.progress.featuresUsed.word === 1 &&
      res.data.progress.featuresUsed.grammar >= 1,
    JSON.stringify(res.data.progress.featuresUsed)
  );

  // Mock failure → 502
  mock.state.failChat = true;
  res = await postJson(base + '/api/chat', { feature: 'grammar', text: 'She go to school.' });
  check(group, 'POST /api/chat: Ollama error → 502 with friendly message', res.status === 502 && res.data.ok === false && /mock failure/.test(res.data.error), res.data.error);
  mock.state.failChat = false;

  // Ollama offline → 503, offline features still work
  await mock.stop();
  await sleep(100);
  res = await fetchJson(base + '/api/health');
  check(group, 'GET /api/health: reports Ollama offline', res.data.ollama.reachable === false && res.data.ollama.profiles.every((p) => p.installed === false));
  res = await postJson(base + '/api/chat', { feature: 'grammar', text: 'She go to school.' });
  check(group, 'POST /api/chat: Ollama offline → 503 OLLAMA_UNREACHABLE', res.status === 503 && res.data.code === 'OLLAMA_UNREACHABLE', res.data.error);
  res = await postJson(base + '/api/coach/reply', { sessionId: coachSession2.id, message: 'hello there' });
  check(group, 'POST /api/coach/reply: Ollama offline → 503', res.status === 503 && res.data.code === 'OLLAMA_UNREACHABLE');
  res = await fetchJson(base + '/api/practice/daily?date=2026-12-25');
  check(group, 'offline: practice still works without Ollama', res.status === 200 && res.data.exercises.length === 3);
  res = await fetchJson(base + '/api/vocabulary/daily');
  check(group, 'offline: word of the day works without Ollama', res.status === 200 && res.data.word && res.data.word.word);
  res = await fetchJson(base + '/api/vocabulary/quiz');
  check(group, 'offline: vocabulary quiz works without Ollama', res.status === 200 && res.data.questions.length === 1);
  res = await fetchJson(base + '/api/coach/scenarios');
  check(group, 'offline: coach scenarios list still loads', res.status === 200 && res.data.scenarios.length >= 5);
  res = await fetchJson(base + '/api/history');
  check(group, 'offline: history still readable', res.status === 200 && res.data.items.length >= 8);

  await close(app);
}

// ---------------------------------------------------------------------------
// Phase B: Real Ollama tests
// ---------------------------------------------------------------------------

function getField(text, label) {
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const inline = text.match(new RegExp(`^\\s*${esc}\\s*:\\s*(.+)$`, 'im'));
  if (inline && inline[1].trim()) return inline[1].trim();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (new RegExp(`^\\s*${esc}\\s*:?\\s*$`, 'i').test(lines[i])) {
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim()) return lines[j].trim();
      }
    }
  }
  return '';
}

function hasAllLabels(text, labels) {
  const lower = text.toLowerCase();
  return labels.every((l) => lower.includes(l.toLowerCase() + ':'));
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function realChat(base, payload) {
  const started = Date.now();
  const res = await postJson(base + '/api/chat', payload);
  return { status: res.status, data: res.data, wallMs: Date.now() - started };
}

function getOllamaProcessMemoryMB() {
  const ps = spawnSync(
    'powershell',
    ['-NoProfile', '-Command', "Get-Process | Where-Object { $_.Name -match 'ollama' } | ForEach-Object { \"$($_.Name)|$([math]::Round($_.WorkingSet64/1MB,1))\" }"],
    { encoding: 'utf8' }
  );
  return (ps.stdout || '').trim();
}

async function runGrammarCases(base, cases, profile, kind) {
  const group = profile === 'fast' ? 'real-ollama' : 'real-ollama-quality';
  const labels = ['Original Sentence', 'Corrected Sentence', 'Explanation', 'Improved Version', 'Grammar Lesson'];
  let functional = 0;
  let accurate = 0;
  let totalMs = 0;
  let totalTokens = 0;
  let truncations = 0;
  for (const cs of cases) {
    const r = await realChat(base, { feature: 'grammar', text: cs.input, profile });
    const ok = r.status === 200 && r.data.ok;
    const out = ok ? r.data.result : '';
    const labelOk = ok && hasAllLabels(out, labels);
    const corrected = getField(out, 'Corrected Sentence');
    const match = cs.expectedAny.some((frag) => norm(corrected).includes(norm(frag)));
    if (labelOk) functional += 1;
    if (labelOk && match) accurate += 1;
    if (r.data.meta && r.data.meta.doneReason === 'length') truncations += 1;
    if (r.data.meta) {
      totalMs += r.data.meta.durationMs || 0;
      totalTokens += r.data.meta.evalCount || 0;
    }
    realOutputs.push({
      kind,
      id: cs.id,
      topic: cs.topic,
      input: cs.input,
      expectedAny: cs.expectedAny,
      status: r.status,
      error: r.data.error || null,
      result: out,
      labelsOk: labelOk,
      corrected,
      accurate: labelOk && match,
      meta: r.data.meta || null,
      wallMs: r.wallMs,
    });
    console.log(`   [${profile}] ${cs.id} ${labelOk && match ? 'OK  ' : 'MISS'} | ${cs.input} -> ${(corrected || '(no corrected line)').slice(0, 90)}`);
  }
  check(group, `grammar (${profile}): all 5 format labels present`, functional === cases.length, `${functional}/${cases.length}`);
  check(group, `grammar (${profile}): corrected sentence non-empty for all cases`, realOutputs.filter((o) => o.kind === kind).every((o) => o.corrected.length > 0));
  record(
    group,
    `grammar accuracy (${profile}, corrected sentence matches expected)`,
    'INFO',
    `${accurate}/${cases.length} (${Math.round((accurate / cases.length) * 100)}%) | avg ${(totalMs / cases.length / 1000).toFixed(1)} s | ${(totalTokens / Math.max(1, totalMs / 1000)).toFixed(1)} tok/s | truncations: ${truncations}`
  );
  return { accurate, total: cases.length, avgMs: totalMs / cases.length };
}

async function testRealOllama() {
  const group = 'real-ollama';
  const cfg = loadConfig();
  const memBefore = { totalMB: Math.round(os.totalmem() / 1048576), freeMB: Math.round(os.freemem() / 1048576), appRssMB: Math.round(process.memoryUsage().rss / 1048576) };
  memoryReport.before = memBefore;
  memoryReport.ollamaProcess = getOllamaProcessMemoryMB();

  let tags = null;
  try {
    const r = await fetch(cfg.ollama.url + '/api/tags', { signal: AbortSignal.timeout(3000) });
    if (r.ok) tags = await r.json();
  } catch {
    /* unreachable */
  }

  if (!tags) {
    record(group, 'Ollama reachable', 'SKIP', `No Ollama server at ${cfg.ollama.url}. Real-model tests were NOT run.`);
    return false;
  }
  check(group, 'Ollama reachable', true, cfg.ollama.url);

  const models = (tags.models || []).map((m) => m.name);
  memoryReport.installedModels = models;
  const profiles = cfg.ollama.profiles || {};
  const installed = (name) => models.some((m) => m === name || m === name + ':latest');
  const fastOk = installed(profiles.fast.model);
  const qualityOk = profiles.quality && installed(profiles.quality.model);
  if (!fastOk) {
    record(group, `model ${profiles.fast.model} installed`, 'SKIP', `Installed models: ${models.join(', ') || 'none'}. Run scripts/setup-ollama.ps1.`);
    return false;
  }
  check(group, `model ${profiles.fast.model} installed`, true, models.join(', '));
  record(group, `optional quality model ${profiles.quality.model}`, qualityOk ? 'PASS' : 'SKIP', qualityOk ? 'installed' : 'not installed (run scripts/setup-ollama.ps1 -Quality)');

  if (MOCK_ONLY) {
    record(group, 'real model tests', 'SKIP', '--mock-only was passed');
    return false;
  }

  const storageDir = path.join(TMP_DIR, 'real-storage');
  rmrf(storageDir);
  const app = createApp({ port: 0, storageDir });
  const base = await listen(app);
  const realStarted = Date.now();

  // --- Grammar: 20 cases (fast profile) ---
  const fastGrammar = await runGrammarCases(base, grammarCases, 'fast', 'grammar');

  // --- Other features (fast profile) ---
  const outLabels = ['Original Text', 'Improved Text', 'Important Changes', 'Writing Recommendations'];
  const featureTests = [
    {
      name: 'sentence',
      feature: 'sentence',
      input: 'I want that you send me the file quickly.',
      labels: ['Original Sentence', 'Corrected Sentence', 'Explanation', 'Improved Version', 'Grammar Lesson'],
    },
    {
      name: 'sentence-restructure',
      feature: 'sentence',
      input: 'The meeting was postponed because of the reason that the manager was ill.',
      labels: ['Original Sentence', 'Corrected Sentence', 'Explanation', 'Improved Version', 'Grammar Lesson'],
    },
    {
      name: 'writing-email',
      feature: 'writing',
      input: 'dear sir i am write to apply for the post of teacher. i have completed my master degree and i have good skill in english. please consider my application.',
      labels: outLabels,
    },
    {
      name: 'writing-paragraph',
      feature: 'writing',
      input: 'Pollution is a big problem in our city. Many people throw garbage on roads and factories release dirty water in river. Government should take strict action and people should also help to clean the city.',
      labels: outLabels,
    },
    {
      name: 'academic-proofread',
      feature: 'academic',
      input: 'This paper is about the study of effects of social media on students and it shows that social media is very bad for study and students waste their time on it.',
      labels: outLabels,
    },
    {
      name: 'academic-literature',
      feature: 'academic',
      academicTask: 'literature',
      input: 'Many studies has done on online learning. Smith (2020) said it is good for students. Ahmad (2021) also said students like online classes.',
      labels: outLabels,
    },
    {
      name: 'academic-proposal',
      feature: 'academic',
      academicTask: 'proposal',
      input: 'The aim of this study is to know that why students use mobile phones in class and what is bad effect on result.',
      labels: outLabels,
    },
    {
      name: 'academic-presentation',
      feature: 'academic',
      academicTask: 'presentation',
      input: 'In my presentation I will tell about my research which is about the effect of sleep on students result. Sleep is very important.',
      labels: outLabels,
    },
    {
      name: 'vocabulary',
      feature: 'vocabulary',
      input: 'The food was very good and I was very happy.',
      labels: ['Original Sentence', 'Improved Sentence', 'Vocabulary Upgrades', 'Practice Words'],
    },
    {
      name: 'word-explorer',
      feature: 'word',
      input: 'concise',
      labels: ['Word', 'Urdu Meaning', 'Meaning', 'Synonyms', 'Antonyms', 'Examples', 'Memory Tip'],
    },
    {
      name: 'lesson',
      feature: 'lesson',
      input: 'What is the difference between much and many?',
      labels: ['Topic', 'Explanation', 'Examples', 'Common Mistake', 'Practice Tip'],
    },
  ];

  for (const t of featureTests) {
    const payload = { feature: t.feature, text: t.input, profile: 'fast' };
    if (t.academicTask) payload.academicTask = t.academicTask;
    const r = await realChat(base, payload);
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const labelOk = hasAllLabels(out, t.labels);
    const entry = { kind: t.name, feature: t.feature, input: t.input, status: r.status, error: r.data.error || null, result: out, labelsOk: labelOk, meta: r.data.meta || null, wallMs: r.wallMs };
    if (t.feature === 'word') entry.urduMeaning = getField(out, 'Urdu Meaning');
    realOutputs.push(entry);
    check(group, `${t.name}: all labels present (${t.labels.join(', ')})`, labelOk, r.data.error || `wall ${(r.wallMs / 1000).toFixed(1)} s`);
    if (t.feature === 'word') {
      check(group, 'word-explorer: Urdu Meaning is in Urdu script', /[\u0600-\u06FF]/.test(entry.urduMeaning || ''), entry.urduMeaning || '(empty)');
    }
  }

  // --- Translation: Roman Urdu → English ---
  {
    const input = 'mujhe kal school jana hai';
    const r = await realChat(base, { feature: 'translate', text: input, direction: 'to-english', profile: 'fast' });
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const trans = getField(out, 'English Translation');
    const labelsOk = hasAllLabels(out, ['Original Text', 'English Translation']) && out.toLowerCase().includes('detected language');
    const contentOk = /school/i.test(trans) && /tomorrow|go/i.test(trans);
    realOutputs.push({ kind: 'translate-roman-urdu', input, status: r.status, result: out, labelsOk, contentOk, translation: trans, meta: r.data.meta || null });
    check(group, 'translate (Roman Urdu → English): labels present', labelsOk, r.data.error || '');
    check(group, 'translate (Roman Urdu → English): meaning preserved ("school", "tomorrow"/"go")', contentOk, trans);
  }

  // --- Translation: Urdu script → English ---
  {
    const input = 'مجھے کل اسکول جانا ہے';
    const r = await realChat(base, { feature: 'translate', text: input, direction: 'to-english', profile: 'fast' });
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const trans = getField(out, 'English Translation');
    const labelsOk = hasAllLabels(out, ['Original Text', 'English Translation']);
    const contentOk = /school/i.test(trans) && /tomorrow|go/i.test(trans);
    realOutputs.push({ kind: 'translate-urdu-script', input, status: r.status, result: out, labelsOk, contentOk, translation: trans, meta: r.data.meta || null });
    check(group, 'translate (Urdu script → English): labels present', labelsOk, r.data.error || '');
    check(group, 'translate (Urdu script → English): meaning preserved ("school", "tomorrow"/"go")', contentOk, trans);
    if (qualityOk) {
      check(
        group,
        'translate (Urdu script → English): auto-routed to quality profile',
        r.data.meta && r.data.meta.profile === 'quality' && r.data.meta.autoRoutedFrom === 'fast',
        JSON.stringify(r.data.meta && { profile: r.data.meta.profile, autoRoutedFrom: r.data.meta.autoRoutedFrom, model: r.data.meta.model })
      );
    }
  }

  // --- Translation: English → Urdu ---
  {
    const input = 'I have to go to school tomorrow.';
    const r = await realChat(base, { feature: 'translate', text: input, direction: 'to-urdu', profile: 'fast' });
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const urdu = getField(out, 'Urdu Translation');
    const labelsOk = hasAllLabels(out, ['Original Text', 'Urdu Translation', 'Roman Urdu Translation']);
    const contentOk = /[\u0600-\u06FF]/.test(urdu);
    realOutputs.push({ kind: 'translate-english-to-urdu', input, status: r.status, result: out, labelsOk, contentOk, translation: urdu, meta: r.data.meta || null });
    check(group, 'translate (English → Urdu): labels present', labelsOk, r.data.error || '');
    check(group, 'translate (English → Urdu): Urdu script output', contentOk, urdu);
  }

  // --- Urdu explanation of grammar ---
  {
    const input = 'He go to school every day.';
    const r = await realChat(base, { feature: 'grammar', text: input, explainInUrdu: true, profile: 'fast' });
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const explanation = getField(out, 'Explanation');
    const lesson = getField(out, 'Grammar Lesson');
    const labelsOk = hasAllLabels(out, ['Original Sentence', 'Corrected Sentence', 'Explanation', 'Improved Version', 'Grammar Lesson']);
    const urduOk = /[\u0600-\u06FF]/.test(explanation) || /[\u0600-\u06FF]/.test(lesson);
    realOutputs.push({ kind: 'grammar-urdu-explanation', input, status: r.status, result: out, labelsOk, urduOk, explanation, meta: r.data.meta || null });
    check(group, 'Urdu explanation: labels present', labelsOk, r.data.error || '');
    check(group, 'Urdu explanation: Explanation/Grammar Lesson in Urdu script', urduOk, explanation);
    if (qualityOk) {
      check(
        group,
        'Urdu explanation: auto-routed to quality profile',
        r.data.meta && r.data.meta.profile === 'quality' && r.data.meta.autoRoutedFrom === 'fast',
        JSON.stringify(r.data.meta && { profile: r.data.meta.profile, autoRoutedFrom: r.data.meta.autoRoutedFrom, model: r.data.meta.model })
      );
    }
  }

  // --- Speaking coach conversation ---
  {
    const startRes = await postJson(base + '/api/coach/start', { scenarioId: 'interview' });
    const session = startRes.data.session;
    check(group, 'coach (real): session starts with opening line', startRes.status === 200 && session && session.messages.length === 1);
    if (session) {
      const m1 = 'Hello, my name is Ali. I am a student of computer science.';
      const reply1 = await (async () => {
        const started = Date.now();
        const res = await postJson(base + '/api/coach/reply', { sessionId: session.id, message: m1, profile: 'fast' });
        return { status: res.status, data: res.data, wallMs: Date.now() - started };
      })();
      const out1 = reply1.data && reply1.data.reply ? reply1.data.reply : '';
      realOutputs.push({ kind: 'coach-turn-1', input: m1, status: reply1.status, result: out1, labelsOk: out1.length > 0, meta: reply1.data && reply1.data.meta, error: reply1.data && reply1.data.error });
      check(group, 'coach (real): turn 1 returns a role-play reply', reply1.status === 200 && out1.length > 10, reply1.data && reply1.data.error ? reply1.data.error : out1.slice(0, 120));
      check(group, 'coach (real): session has 3 messages after turn 1', reply1.data && reply1.data.session && reply1.data.session.messages.length === 3);

      const m2 = 'I know Python and I like building websites.';
      const started2 = Date.now();
      const res2 = await postJson(base + '/api/coach/reply', { sessionId: session.id, message: m2, profile: 'fast' });
      const out2 = res2.data && res2.data.reply ? res2.data.reply : '';
      realOutputs.push({ kind: 'coach-turn-2', input: m2, status: res2.status, result: out2, labelsOk: out2.length > 0, meta: res2.data && res2.data.meta, error: res2.data && res2.data.error, wallMs: Date.now() - started2 });
      check(group, 'coach (real): turn 2 keeps conversation going (5 messages)', res2.status === 200 && out2.length > 10 && res2.data.session.messages.length === 5, (res2.data.error || out2).slice(0, 120));
      const saved = await fetchJson(base + '/api/coach/sessions/' + encodeURIComponent(session.id));
      check(group, 'coach (real): session persisted and reloadable', saved.status === 200 && saved.data.session.messages.length === 5);
    }
  }

  // --- Optional quality profile spot checks ---
  if (qualityOk) {
    record(group, 'quality profile spot checks', 'INFO', 'englishpro-ai-1.5b installed; running 4 spot checks');
    await runGrammarCases(base, grammarCases.filter((c) => ['g01', 'g06', 'g15'].includes(c.id)), 'quality', 'quality-grammar');
    const input = 'I have to go to school tomorrow.';
    const r = await realChat(base, { feature: 'translate', text: input, direction: 'to-urdu', profile: 'quality' });
    const out = r.status === 200 && r.data.ok ? r.data.result : '';
    const urdu = getField(out, 'Urdu Translation');
    const labelsOk = hasAllLabels(out, ['Original Text', 'Urdu Translation', 'Roman Urdu Translation']);
    const contentOk = /[\u0600-\u06FF]/.test(urdu);
    realOutputs.push({ kind: 'quality-translate-english-to-urdu', input, status: r.status, result: out, labelsOk, contentOk, translation: urdu, meta: r.data.meta || null, error: r.data.error || null });
    check('real-ollama-quality', 'quality translation (English → Urdu): labels + Urdu script', r.status === 200 && labelsOk && contentOk, r.data.error || urdu);
  }

  // --- Real app: daily word, quiz, practice, persistence ---
  {
    const daily = await fetchJson(base + '/api/vocabulary/daily');
    check(group, 'real app: word of the day loads offline data', daily.status === 200 && daily.data.word && /[\u0600-\u06FF]/.test(daily.data.word.urduMeaning));

    await postJson(base + '/api/vocabulary', { word: 'Delighted', meaning: 'very pleased', example: 'I was delighted with the result.' });
    await postJson(base + '/api/vocabulary', { word: 'Meticulous', meaning: 'very careful about details', example: 'She kept meticulous notes.' });
    const quiz = await fetchJson(base + '/api/vocabulary/quiz');
    const qs = quiz.data.questions || [];
    check(group, 'real app: vocabulary quiz builds 2 questions from saved words', quiz.status === 200 && qs.length === 2 && qs.every((q) => q.options.length === 4), `questions=${qs.length}`);
    const q1 = qs[0] || { options: [] };
    const correctMeanings = { Delighted: 'very pleased', Meticulous: 'very careful about details' };
    const sel = correctMeanings[q1.word];
    const chk = await postJson(base + '/api/vocabulary/quiz/check', { wordId: q1.wordId, selected: sel });
    check(group, 'real app: vocabulary quiz check works', chk.status === 200 && chk.data.correct === true, `${q1.word} -> ${sel}`);

    const pr = await postJson(base + '/api/practice/check', { exerciseId: 'b1', answer: 'goes' });
    check(group, 'real app: practice check + progress works', pr.status === 200 && pr.data.correct === true && pr.data.progress.practice.attempted === 1);
    const h = await fetchJson(base + '/api/history?limit=100');
    check(group, 'real app: history persisted all chats', h.status === 200 && h.data.items.length >= 30, `items=${h.data.items.length}`);
    const v = await postJson(base + '/api/vocabulary', { word: 'Resilient', meaning: 'able to recover quickly' });
    check(group, 'real app: vocabulary save works', v.status === 200 && v.data.items.length === 3);
  }

  // --- Memory / performance snapshot ---
  let ps = null;
  try {
    const r = await fetch(cfg.ollama.url + '/api/ps');
    if (r.ok) ps = await r.json();
  } catch {
    /* ignore */
  }
  const memAfter = { totalMB: Math.round(os.totalmem() / 1048576), freeMB: Math.round(os.freemem() / 1048576), appRssMB: Math.round(process.memoryUsage().rss / 1048576) };
  memoryReport.after = memAfter;
  memoryReport.ollamaProcessAfter = getOllamaProcessMemoryMB();
  memoryReport.ollamaLoadedModels = (ps && ps.models) || [];
  memoryReport.realTestWallSec = Math.round((Date.now() - realStarted) / 1000);
  record(group, 'memory: system free RAM before → after', 'INFO', `${memBefore.freeMB} MB → ${memAfter.freeMB} MB (total ${memAfter.totalMB} MB)`);
  record(group, 'memory: app process RSS', 'INFO', `${memAfter.appRssMB} MB`);
  if (memoryReport.ollamaLoadedModels.length) {
    for (const m of memoryReport.ollamaLoadedModels) {
      record(group, 'memory: Ollama loaded model', 'INFO', `${m.name} | size ${Math.round((m.size || 0) / 1048576)} MB | vram ${Math.round((m.size_vram || 0) / 1048576)} MB | ctx ${m.context_length}`);
    }
  }
  record(group, 'memory: ollama processes (working set MB)', 'INFO', memoryReport.ollamaProcessAfter || 'n/a');
  record(group, 'timing: real-model test run', 'INFO', `${memoryReport.realTestWallSec} s total`);
  record(group, 'grammar summary (fast)', 'INFO', `${fastGrammar.accurate}/${fastGrammar.total} accurate, avg ${(fastGrammar.avgMs / 1000).toFixed(1)} s`);

  await close(app);
  return true;
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

function writeReports(realRan) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').replace(/\..+/, '');
  const counts = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  const report = {
    generatedAt: new Date().toISOString(),
    app: 'EnglishPro AI',
    node: process.version,
    platform: `${os.platform()} ${os.release()}`,
    host: { cpus: os.cpus()[0] ? os.cpus()[0].model : 'unknown', cores: os.cpus().length, totalMemMB: Math.round(os.totalmem() / 1048576) },
    mockOnly: MOCK_ONLY,
    realModelTestsRan: realRan,
    counts,
    memory: memoryReport,
    results,
  };
  const jsonPath = path.join(RESULTS_DIR, `report-${stamp}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
  if (realOutputs.length) {
    fs.writeFileSync(path.join(RESULTS_DIR, `real-outputs-${stamp}.json`), JSON.stringify(realOutputs, null, 2), 'utf8');
  }

  const lines = [];
  lines.push('# EnglishPro AI — Test Report');
  lines.push('');
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push(`Node: ${report.node} | Platform: ${report.platform}`);
  lines.push('');
  lines.push(`**Counts:** ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' | ')}`);
  lines.push('');
  lines.push(`**Real model tests ran:** ${realRan ? 'YES' : 'NO'}`);
  lines.push('');
  lines.push('## Results');
  lines.push('');
  lines.push('| Group | Test | Status | Detail |');
  lines.push('| --- | --- | --- | --- |');
  for (const r of results) {
    lines.push(`| ${r.group} | ${r.name.replace(/\|/g, '/')} | ${r.status} | ${r.detail.replace(/\|/g, '/').replace(/\r?\n/g, ' ').replace(/<br>/g, ' ').slice(0, 400)} |`);
  }
  lines.push('');

  const tables = [
    { kind: 'grammar', title: 'Grammar test cases (fast profile, qwen2.5:0.5b)' },
    { kind: 'quality-grammar', title: 'Grammar spot checks (quality profile, qwen2.5:1.5b)' },
  ];
  for (const t of tables) {
    const rows = realOutputs.filter((o) => o.kind === t.kind);
    if (!rows.length) continue;
    const acc = rows.filter((o) => o.accurate).length;
    lines.push(`## ${t.title}`);
    lines.push('');
    lines.push(`Accuracy: **${acc}/${rows.length}**`);
    lines.push('');
    lines.push('| ID | Input | Corrected Sentence (model) | Labels | Expected contains | Accurate | Time (s) |');
    lines.push('| --- | --- | --- | --- | --- | --- | --- |');
    for (const o of rows) {
      lines.push(
        `| ${o.id} | ${o.input.replace(/\|/g, '/')} | ${String(o.corrected || '').replace(/\|/g, '/').slice(0, 160)} | ${o.labelsOk ? 'yes' : 'no'} | ${o.expectedAny.join(' / ')} | ${o.accurate ? 'YES' : 'no'} | ${o.meta ? (o.meta.durationMs / 1000).toFixed(1) : '-'} |`
      );
    }
    lines.push('');
  }

  const other = realOutputs.filter((o) => !/^(quality-)?grammar$/.test(o.kind));
  if (other.length) {
    lines.push('## Other real-model feature outputs');
    lines.push('');
    for (const o of other) {
      lines.push(`### ${o.kind}`);
      lines.push('');
      lines.push(`Input: \`${String(o.input).replace(/`/g, "'")}\``);
      lines.push('');
      lines.push('```text');
      lines.push(String(o.result || o.error || '').slice(0, 2500));
      lines.push('```');
      lines.push('');
    }
  }

  if (memoryReport.before) {
    lines.push('## Memory');
    lines.push('');
    lines.push('```json');
    lines.push(JSON.stringify(memoryReport, null, 2));
    lines.push('```');
    lines.push('');
  }

  fs.writeFileSync(path.join(RESULTS_DIR, 'latest-report.md'), lines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(RESULTS_DIR, 'latest-report.json'), JSON.stringify(report, null, 2), 'utf8');
  return jsonPath;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(RESULTS_DIR, { recursive: true });

  console.log('=== Phase A: static validation, unit tests, mock integration ===');
  testStatic();
  testUnits();
  await testMockIntegration();

  console.log('\n=== Phase B: real Ollama model tests ===');
  const realRan = await testRealOllama();

  const jsonPath = writeReports(realRan);
  const counts = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  console.log('\n=== Summary ===');
  console.log('Counts:', JSON.stringify(counts));
  console.log('Real model tests ran:', realRan ? 'YES' : 'NO');
  console.log('Report:', jsonPath);

  if (failCount > 0) {
    console.error(`\n${failCount} test(s) FAILED.`);
    process.exitCode = 1;
  } else {
    console.log('\nAll executed tests passed.');
  }
}

main().catch((err) => {
  console.error('Test runner crashed:', err);
  process.exitCode = 2;
});
