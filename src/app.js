'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { loadConfig } = require('./config');
const storage = require('./storage');
const prompts = require('./prompts');
const vocab = require('./vocab');
const coach = require('./coach');
const { createOllamaClient, OllamaError } = require('./ollama');
const practice = require('./practice');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function modelInstalled(models, name) {
  return models.some((n) => n === name || n === name + ':latest');
}

function resolveProfile(config, id) {
  const profiles = config.ollama.profiles || {};
  const key = id && profiles[id] ? id : profiles.fast ? 'fast' : Object.keys(profiles)[0];
  if (key && profiles[key]) return { id: key, ...profiles[key] };
  return {
    id: 'fast',
    label: 'Fast',
    model: config.ollama.model,
    baseModel: config.ollama.baseModel,
    numCtx: config.ollama.numCtx,
    outputScale: 1,
  };
}

function ollamaErrorStatus(err) {
  if (!(err instanceof OllamaError)) return null;
  if (err.code === 'OLLAMA_UNREACHABLE') return 503;
  if (err.code === 'OLLAMA_TIMEOUT') return 504;
  return 502;
}

function createApp(overrides = {}) {
  const config = loadConfig(overrides);
  const files = storage.initStorage(config.storageDir);
  const ollama = createOllamaClient(config.ollama);

  async function healthInfo() {
    const st = await ollama.status(config.ollama.model);
    const profiles = Object.entries(config.ollama.profiles || {}).map(([id, p]) => ({
      id,
      label: p.label,
      model: p.model,
      baseModel: p.baseModel,
      numCtx: p.numCtx,
      installed: st.reachable && modelInstalled(st.models, p.model),
    }));
    if (!profiles.length) {
      profiles.push({
        id: 'fast',
        label: 'Fast',
        model: config.ollama.model,
        baseModel: config.ollama.baseModel,
        numCtx: config.ollama.numCtx,
        installed: st.modelInstalled,
      });
    }
    return { ...st, profiles };
  }

  /** Verify that a profile's model is installed; returns {profile, models} or throws a tagged error. */
  async function ensureProfile(profileId) {
    const profile = resolveProfile(config, profileId);
    let models;
    try {
      models = (await ollama.listModels()).map((m) => m.name);
    } catch (err) {
      throw Object.assign(err, { httpStatus: ollamaErrorStatus(err) || 503 });
    }
    if (!modelInstalled(models, profile.model)) {
      const err = new Error(
        `Model "${profile.model}" (${profile.label}) is not installed yet. Run scripts/setup-ollama.ps1 (add -Quality for the 1.5B profile).`
      );
      err.code = 'MODEL_NOT_INSTALLED';
      err.httpStatus = 409;
      throw err;
    }
    return { profile, models };
  }

  async function handleApi(req, res, url) {
    const { pathname } = url;
    const method = req.method;

    if (method === 'GET' && pathname === '/api/health') {
      const ai = await healthInfo();
      return sendJson(res, 200, {
        ok: true,
        app: config.appName,
        storageDir: path.relative(config.rootDir, config.storageDir) || '.',
        ollama: ai,
        models: ai.models,
      });
    }

    if (method === 'GET' && pathname === '/api/features') {
      return sendJson(res, 200, { ok: true, features: prompts.publicFeatures() });
    }

    // ---------- AI features ----------

    if (method === 'POST' && pathname === '/api/chat') {
      const body = await readJsonBody(req);
      const feature = prompts.getFeature(body.feature);
      if (!feature) {
        return sendJson(res, 400, { ok: false, error: 'Unknown feature.', code: 'BAD_FEATURE' });
      }
      const text = String(body.text || '').trim();
      if (!text) {
        return sendJson(res, 400, { ok: false, error: 'Please enter some text first.', code: 'EMPTY_TEXT' });
      }
      const limit = feature.maxInputChars || config.storage.maxInputChars;
      if (text.length > limit) {
        return sendJson(res, 400, {
          ok: false,
          error: `Text is too long for this feature (${text.length}/${limit} characters). Shorten it and try again.`,
          code: 'TEXT_TOO_LONG',
          maxInputChars: limit,
        });
      }
      const options = {
        explainInUrdu: Boolean(body.explainInUrdu),
        direction: body.direction === 'to-urdu' ? 'to-urdu' : 'to-english',
        academicTask: body.academicTask,
      };
      let profile;
      let models;
      try {
        ({ profile, models } = await ensureProfile(body.profile));
      } catch (err) {
        return sendJson(res, err.httpStatus || 503, { ok: false, error: err.message, code: err.code || 'MODEL_ERROR' });
      }
      // Urdu script / Urdu explanation requests are auto-routed to the 1.5B
      // quality profile when it is installed; otherwise they continue on the
      // selected profile.
      let autoRoutedFrom = null;
      const qualityProfile = config.ollama.profiles && config.ollama.profiles.quality;
      if (
        prompts.needsQualityModel(feature.id, text, options) &&
        profile.id !== 'quality' &&
        qualityProfile &&
        modelInstalled(models, qualityProfile.model)
      ) {
        autoRoutedFrom = profile.id;
        profile = { id: 'quality', ...qualityProfile };
      }
      const { messages, explainInUrdu } = prompts.buildMessages(config, feature.id, text, options);
      try {
        const { content, meta } = await ollama.chat({
          model: profile.model,
          messages,
          numPredict: Math.round(feature.maxOutput * (profile.outputScale || 1)),
          numCtx: profile.numCtx,
        });
        if (!content) {
          return sendJson(res, 502, { ok: false, error: 'The model returned an empty response. Please try again.', code: 'EMPTY_MODEL_RESPONSE' });
        }
        const entry = {
          id: `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          ts: new Date().toISOString(),
          feature: feature.id,
          label: feature.label,
          input: text,
          output: content,
          explainInUrdu,
          direction: feature.id === 'translate' ? options.direction : null,
          academicTask: feature.id === 'academic' ? prompts.resolveAcademicTask(options).id : null,
          profile: profile.id,
          model: profile.model,
          ...(autoRoutedFrom ? { autoRoutedFrom } : {}),
          durationMs: meta.durationMs,
        };
        if (feature.saveHistory) storage.appendHistory(files, entry);
        storage.recordFeatureUse(files, feature.id);
        const metaOut = { ...meta, profile: profile.id, numCtx: profile.numCtx };
        if (autoRoutedFrom) metaOut.autoRoutedFrom = autoRoutedFrom;
        return sendJson(res, 200, {
          ok: true,
          feature: feature.id,
          result: content,
          meta: metaOut,
          historyId: entry.id,
        });
      } catch (err) {
        const status = ollamaErrorStatus(err);
        if (status) return sendJson(res, status, { ok: false, error: err.message, code: err.code });
        throw err;
      }
    }

    // ---------- History ----------

    if (method === 'GET' && pathname === '/api/history') {
      const limit = Math.min(Number(url.searchParams.get('limit') || 25) || 25, 100);
      return sendJson(res, 200, { ok: true, items: storage.readHistory(files, limit) });
    }

    // ---------- Vocabulary ----------

    if (method === 'GET' && pathname === '/api/vocabulary') {
      return sendJson(res, 200, { ok: true, ...storage.getVocabulary(files) });
    }

    if (method === 'GET' && pathname === '/api/vocabulary/daily') {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '')
        ? url.searchParams.get('date')
        : storage.dateKey();
      return sendJson(res, 200, { ok: true, word: vocab.dailyWord(config.dataDir, date) });
    }

    if (method === 'GET' && pathname === '/api/vocabulary/quiz') {
      const quiz = vocab.buildQuiz(files, config.dataDir);
      if (!quiz) {
        return sendJson(res, 200, {
          ok: true,
          questions: [],
          message: 'Save at least one word with a meaning to start the revision quiz.',
        });
      }
      return sendJson(res, 200, { ok: true, ...quiz });
    }

    if (method === 'POST' && pathname === '/api/vocabulary/quiz/check') {
      const body = await readJsonBody(req);
      const selected = String(body.selected || '').trim();
      if (!selected) return sendJson(res, 400, { ok: false, error: 'Choose an answer first.', code: 'EMPTY_ANSWER' });
      const result = vocab.checkQuizAnswer(files, String(body.wordId || ''), selected);
      if (!result) return sendJson(res, 404, { ok: false, error: 'Word not found in your vocabulary.', code: 'NOT_FOUND' });
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (method === 'POST' && pathname === '/api/vocabulary') {
      const body = await readJsonBody(req);
      const word = String(body.word || '').trim();
      if (!word) return sendJson(res, 400, { ok: false, error: 'Word is required.', code: 'EMPTY_WORD' });
      if (word.length > 60) return sendJson(res, 400, { ok: false, error: 'Word is too long.', code: 'WORD_TOO_LONG' });
      const data = storage.addVocabulary(files, {
        word,
        meaning: String(body.meaning || '').slice(0, 300),
        example: String(body.example || '').slice(0, 400),
        notes: String(body.notes || '').slice(0, 300),
      });
      return sendJson(res, 200, { ok: true, ...data });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/vocabulary/')) {
      const id = decodeURIComponent(pathname.slice('/api/vocabulary/'.length));
      const data = storage.deleteVocabulary(files, id);
      return sendJson(res, 200, { ok: true, ...data });
    }

    // ---------- Speaking coach ----------

    if (method === 'GET' && pathname === '/api/coach/scenarios') {
      return sendJson(res, 200, { ok: true, scenarios: coach.listScenarios(config.dataDir) });
    }

    if (method === 'POST' && pathname === '/api/coach/start') {
      const body = await readJsonBody(req);
      const scenario = coach.getScenario(config.dataDir, String(body.scenarioId || ''));
      if (!scenario) return sendJson(res, 404, { ok: false, error: 'Scenario not found.', code: 'SCENARIO_NOT_FOUND' });
      const session = storage.createCoachSession(files, {
        scenarioId: scenario.id,
        title: scenario.title,
        opening: scenario.opening,
      });
      return sendJson(res, 200, { ok: true, session, scenario });
    }

    if (method === 'POST' && pathname === '/api/coach/reply') {
      const body = await readJsonBody(req);
      const text = String(body.message || '').trim();
      if (!text) return sendJson(res, 400, { ok: false, error: 'Please write a message first.', code: 'EMPTY_MESSAGE' });
      if (text.length > 400) {
        return sendJson(res, 400, { ok: false, error: 'Keep each message under 400 characters for coach practice.', code: 'MESSAGE_TOO_LONG' });
      }
      const session = storage.getCoachSession(files, String(body.sessionId || ''));
      if (!session) return sendJson(res, 404, { ok: false, error: 'Practice session not found. Please start a new session.', code: 'SESSION_NOT_FOUND' });
      const scenario = coach.getScenario(config.dataDir, session.scenarioId);
      if (!scenario) return sendJson(res, 404, { ok: false, error: 'Scenario not found.', code: 'SCENARIO_NOT_FOUND' });

      let profile;
      try {
        ({ profile } = await ensureProfile(body.profile));
      } catch (err) {
        return sendJson(res, err.httpStatus || 503, { ok: false, error: err.message, code: err.code || 'MODEL_ERROR' });
      }

      const messages = coach.buildCoachMessages(config, scenario, session.messages, text);
      try {
        const { content, meta } = await ollama.chat({
          model: profile.model,
          messages,
          numPredict: 180,
          numCtx: profile.numCtx,
        });
        if (!content) {
          return sendJson(res, 502, { ok: false, error: 'The model returned an empty response. Please try again.', code: 'EMPTY_MODEL_RESPONSE' });
        }
        const now = new Date().toISOString();
        session.messages.push({ role: 'user', content: text, ts: now });
        session.messages.push({ role: 'assistant', content, ts: new Date().toISOString() });
        storage.saveCoachSession(files, session);
        storage.recordFeatureUse(files, 'coach');
        return sendJson(res, 200, { ok: true, reply: content, session, meta: { ...meta, profile: profile.id, numCtx: profile.numCtx } });
      } catch (err) {
        const status = ollamaErrorStatus(err);
        if (status) return sendJson(res, status, { ok: false, error: err.message, code: err.code });
        throw err;
      }
    }

    if (method === 'GET' && pathname.startsWith('/api/coach/sessions/')) {
      const id = decodeURIComponent(pathname.slice('/api/coach/sessions/'.length));
      const session = storage.getCoachSession(files, id);
      if (!session) return sendJson(res, 404, { ok: false, error: 'Practice session not found.', code: 'SESSION_NOT_FOUND' });
      const scenario = coach.getScenario(config.dataDir, session.scenarioId);
      return sendJson(res, 200, { ok: true, session, scenario });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/coach/sessions/')) {
      const id = decodeURIComponent(pathname.slice('/api/coach/sessions/'.length));
      storage.deleteCoachSession(files, id);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- Practice ----------

    if (method === 'GET' && pathname === '/api/practice/daily') {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '')
        ? url.searchParams.get('date')
        : storage.dateKey();
      return sendJson(res, 200, { ok: true, date, exercises: practice.dailySet(config.dataDir, date) });
    }

    if (method === 'POST' && pathname === '/api/practice/check') {
      const body = await readJsonBody(req);
      const answer = String(body.answer || '').trim();
      if (!answer) return sendJson(res, 400, { ok: false, error: 'Please write an answer first.', code: 'EMPTY_ANSWER' });
      const result = practice.checkAnswer(config.dataDir, String(body.exerciseId || ''), answer);
      if (!result) return sendJson(res, 404, { ok: false, error: 'Exercise not found.', code: 'NOT_FOUND' });
      const progress = storage.recordPractice(files, {
        date: body.date,
        correct: result.correct,
      });
      return sendJson(res, 200, { ok: true, ...result, progress });
    }

    if (method === 'GET' && pathname === '/api/progress') {
      return sendJson(res, 200, { ok: true, progress: storage.getProgress(files) });
    }

    return sendJson(res, 404, { ok: false, error: 'API route not found.', code: 'NOT_FOUND' });
  }

  function serveStatic(req, res, pathname) {
    let rel = decodeURIComponent(pathname);
    if (rel === '/') rel = '/index.html';
    const filePath = path.resolve(config.publicDir, '.' + rel);
    if (!filePath.startsWith(config.publicDir + path.sep) && filePath !== config.publicDir) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
      res.writeHead(200, {
        'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'content-length': data.length,
        'cache-control': 'no-cache',
      });
      res.end(data);
    });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    try {
      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        serveStatic(req, res, url.pathname);
      } else {
        res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Method not allowed');
      }
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error('[error]', err);
      if (!res.headersSent) {
        sendJson(res, status, { ok: false, error: status >= 500 ? 'Internal server error.' : err.message, code: 'ERROR' });
      } else {
        res.end();
      }
    }
  });

  return { server, config, ollama, files };
}

function startServer(overrides = {}) {
  const app = createApp(overrides);
  return new Promise((resolve) => {
    app.server.listen(app.config.port, app.config.host, () => {
      resolve(app);
    });
  });
}

module.exports = { createApp, startServer };
