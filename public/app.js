/* EnglishPro AI - frontend (vanilla JS, no dependencies) */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const state = {
    features: [],
    feature: null,
    health: null,
    profiles: [],
    profile: localStorage.getItem('ep_profile') || 'fast',
    progress: null,
    activeView: 'assistant',
    lastResult: '',
    scenarios: [],
    coach: null,
    dailyWord: null,
  };

  // ---------- Utilities ----------

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayKey() {
    const d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  }

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  async function api(path, options = {}) {
    const init = { method: options.method || 'GET', headers: {} };
    if (options.body !== undefined) {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch {
      throw new Error('Cannot reach the EnglishPro AI server. Is it running?');
    }
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function renderFormatted(text) {
    const lines = String(text).split(/\r?\n/);
    const html = lines.map((rawLine) => {
      const line = escapeHtml(rawLine);
      const labelMatch = line.match(/^([A-Z][A-Za-z /&()'-]{1,32}):\s*(.*)$/);
      if (labelMatch) {
        return `<span class="label">${labelMatch[1]}:</span> ${labelMatch[2]}`;
      }
      const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
      if (bulletMatch) {
        return `<span class="bullet">•</span> ${bulletMatch[1]}`;
      }
      return line;
    });
    return html.join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast('Copied to clipboard');
      } catch {
        toast('Copy failed');
      }
      ta.remove();
    }
  }

  // ---------- Views & navigation ----------

  function showView(name) {
    state.activeView = name;
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    $('#featureList').classList.toggle('hidden', name !== 'assistant');

    if (name === 'coach') loadScenarios();
    if (name === 'practice') loadPractice();
    if (name === 'vocabulary') {
      loadVocabulary();
      loadDailyWord();
    }
    if (name === 'history') loadHistory();
  }

  // ---------- Health & model profile ----------

  function renderProfileSelect() {
    const sel = $('#profileSelect');
    const profiles = state.profiles || [];
    sel.innerHTML = '';
    if (!profiles.length) {
      const opt = document.createElement('option');
      opt.value = 'fast';
      opt.textContent = 'Fast (0.5B)';
      sel.appendChild(opt);
      return;
    }
    profiles.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      const ok = Boolean(p.installed);
      opt.textContent = ok ? p.label : `${p.label} — not installed`;
      opt.disabled = !ok;
      sel.appendChild(opt);
    });
    const chosen =
      profiles.find((p) => p.id === state.profile && p.installed) ||
      profiles.find((p) => p.installed) ||
      profiles.find((p) => p.id === state.profile) ||
      profiles[0];
    if (chosen) {
      state.profile = chosen.id;
      sel.value = chosen.id;
      localStorage.setItem('ep_profile', chosen.id);
    }
    if (!profiles.some((p) => p.installed)) sel.value = profiles[0].id;
  }

  async function loadHealth() {
    const pill = $('#statusPill');
    const text = $('#statusText');
    try {
      const data = await api('/api/health');
      state.health = data.ollama;
      state.profiles = (data.ollama && data.ollama.profiles) || [];
      renderProfileSelect();
      const o = data.ollama;
      pill.classList.remove('pill-wait', 'pill-ok', 'pill-warn', 'pill-err');
      const installed = (o.profiles || []).filter((p) => p.installed);
      if (!o.reachable) {
        pill.classList.add('pill-err');
        text.textContent = 'Ollama offline — practice, vocabulary & history still work';
      } else if (!installed.length) {
        pill.classList.add('pill-warn');
        text.textContent = 'Ollama up — model not built yet';
      } else {
        pill.classList.add('pill-ok');
        text.textContent = `AI ready — ${installed.map((p) => p.label).join(' + ')}`;
      }
    } catch {
      pill.classList.remove('pill-wait', 'pill-ok', 'pill-warn');
      pill.classList.add('pill-err');
      text.textContent = 'Server unreachable';
    }
  }

  // ---------- Assistant ----------

  function renderFeatureList() {
    const wrap = $('#featureList');
    wrap.innerHTML = '';
    state.features.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'feature-btn' + (state.feature && state.feature.id === f.id ? ' active' : '');
      btn.dataset.id = f.id;
      btn.innerHTML = `<span class="ico">${escapeHtml(f.icon || '•')}</span><span>${escapeHtml(f.label)}</span>`;
      btn.addEventListener('click', () => selectFeature(f.id));
      wrap.appendChild(btn);
    });
  }

  function updateActionLabel() {
    if (!state.feature) return;
    const btn = $('#submitBtn');
    if (state.feature.id === 'translate') {
      const toUrdu = $('#directionSelect').value === 'to-urdu';
      btn.textContent = toUrdu ? 'Translate to Urdu' : 'Translate to English';
      $('#inputText').placeholder = toUrdu
        ? 'Write English text to translate into Urdu...'
        : 'Urdu ya Roman Urdu likhein, misal: "mujhe kal school jana hai"';
    } else {
      btn.textContent = state.feature.actionLabel || 'Submit';
    }
  }

  function selectFeature(id) {
    const feature = state.features.find((f) => f.id === id);
    if (!feature) return;
    state.feature = feature;

    if (state.activeView !== 'assistant') showView('assistant');
    renderFeatureList();

    $('#featureTitle').textContent = feature.label;
    $('#featureDesc').textContent = feature.description || '';
    $('#translateDirection').classList.toggle('hidden', feature.id !== 'translate');
    $('#academicTaskWrap').classList.toggle('hidden', !feature.academicTasks);
    if (feature.academicTasks) {
      const sel = $('#academicTaskSelect');
      const prev = sel.value;
      sel.innerHTML = '';
      feature.academicTasks.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.label;
        sel.appendChild(opt);
      });
      if (feature.academicTasks.some((t) => t.id === prev)) sel.value = prev;
    }
    $('#urduOptionWrap').classList.toggle('hidden', !feature.explainOption);
    $('#explainUrdu').checked = false;
    $('#inputText').maxLength = feature.maxInputChars || 2000;
    $('#inputText').placeholder = feature.placeholder || '';
    updateActionLabel();

    $('#resultCard').classList.add('hidden');
    $('#resultOutput').innerHTML = '';
    $('#resultError').classList.add('hidden');
    updateCharCount();
    $('#inputText').focus();
  }

  function updateCharCount() {
    const input = $('#inputText');
    const max = state.feature ? state.feature.maxInputChars : 0;
    const len = input.value.length;
    const el = $('#charCount');
    el.textContent = max ? `${len} / ${max}` : `${len}`;
    el.style.color = max && len > max ? '#b91c1c' : '';
  }

  async function submitChat() {
    if (!state.feature) return;
    const text = $('#inputText').value.trim();
    const errBox = $('#resultError');
    const resultCard = $('#resultCard');

    if (!text) {
      resultCard.classList.remove('hidden');
      errBox.textContent = 'Please enter some text first.';
      errBox.classList.remove('hidden');
      $('#resultOutput').innerHTML = '';
      $('#resultMeta').textContent = '';
      return;
    }

    const submitBtn = $('#submitBtn');
    const loadingBox = $('#loadingBox');
    const output = $('#resultOutput');

    submitBtn.disabled = true;
    resultCard.classList.remove('hidden');
    errBox.classList.add('hidden');
    loadingBox.classList.remove('hidden');
    output.innerHTML = '';
    $('#resultMeta').textContent = '';
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      const payload = {
        feature: state.feature.id,
        text,
        explainInUrdu: $('#explainUrdu').checked,
        direction: $('#directionSelect').value,
        profile: state.profile,
      };
      if (state.feature.id === 'academic') payload.academicTask = $('#academicTaskSelect').value;
      const data = await api('/api/chat', { method: 'POST', body: payload });
      state.lastResult = data.result;
      output.innerHTML = renderFormatted(data.result);
      const m = data.meta || {};
      const parts = [];
      if (m.profile) parts.push(m.autoRoutedFrom ? `${m.profile} (auto from ${m.autoRoutedFrom} for Urdu)` : m.profile);
      if (m.durationMs) parts.push(`${(m.durationMs / 1000).toFixed(1)} s`);
      if (m.evalCount) parts.push(`${m.evalCount} tokens`);
      if (m.tokensPerSec) parts.push(`${m.tokensPerSec} tok/s`);
      if (m.doneReason === 'length') parts.push('response may be cut off (length limit)');
      $('#resultMeta').textContent = parts.join(' • ');
      loadProgress();
      loadHealth();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      loadHealth();
    } finally {
      submitBtn.disabled = false;
      loadingBox.classList.add('hidden');
    }
  }

  // ---------- Speaking Coach ----------

  async function loadScenarios() {
    const list = $('#scenarioList');
    if (state.coach) return;
    list.innerHTML = '<div class="empty">Loading scenarios…</div>';
    try {
      const data = await api('/api/coach/scenarios');
      state.scenarios = data.scenarios || [];
      list.innerHTML = '';
      state.scenarios.forEach((s) => {
        const card = document.createElement('div');
        card.className = 'scenario';
        card.innerHTML =
          `<div class="row between"><h4>${escapeHtml(s.title)}</h4><span class="badge level-${escapeHtml(s.level)}">${escapeHtml(s.level)}</span></div>` +
          `<p>${escapeHtml(s.description)}</p>` +
          `<p><strong>Coach role:</strong> ${escapeHtml(s.role)}</p>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn primary small';
        btn.textContent = 'Start conversation';
        btn.addEventListener('click', () => startCoach(s.id));
        const row = document.createElement('div');
        row.className = 'row end';
        row.appendChild(btn);
        card.appendChild(row);
        list.appendChild(card);
      });
    } catch (err) {
      list.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  async function startCoach(scenarioId) {
    try {
      const data = await api('/api/coach/start', { method: 'POST', body: { scenarioId } });
      state.coach = { session: data.session, scenario: data.scenario };
      $('#coachIntro').classList.add('hidden');
      $('#coachChatCard').classList.remove('hidden');
      $('#coachError').classList.add('hidden');
      $('#coachMeta').textContent = '';
      $('#coachInput').value = '';
      renderCoach();
      $('#coachInput').focus();
    } catch (err) {
      toast(err.message);
    }
  }

  function renderCoach() {
    if (!state.coach) return;
    const { session, scenario } = state.coach;
    $('#coachTitle').textContent = scenario.title;
    $('#coachLevel').textContent = scenario.level;
    $('#coachLevel').className = 'badge level-' + scenario.level;
    $('#coachRole').textContent = 'Coach: ' + scenario.role;
    $('#coachGoal').textContent = 'Your goal: ' + scenario.goal;

    const box = $('#coachMessages');
    box.innerHTML = '';
    session.messages.forEach((m) => {
      const bubble = document.createElement('div');
      bubble.className = 'bubble ' + (m.role === 'assistant' ? 'coach' : 'user');
      bubble.setAttribute('dir', 'auto');
      bubble.textContent = m.content;
      box.appendChild(bubble);
    });
    box.scrollTop = box.scrollHeight;
  }

  function appendBubble(role, text, extraClass) {
    const box = $('#coachMessages');
    const bubble = document.createElement('div');
    bubble.className = 'bubble ' + role + (extraClass ? ' ' + extraClass : '');
    bubble.setAttribute('dir', 'auto');
    bubble.textContent = text;
    box.appendChild(bubble);
    box.scrollTop = box.scrollHeight;
    return bubble;
  }

  async function sendCoach() {
    if (!state.coach) return;
    const input = $('#coachInput');
    const text = input.value.trim();
    const errBox = $('#coachError');
    if (!text) {
      toast('Write a short reply first.');
      return;
    }
    const sendBtn = $('#coachSendBtn');
    const session = state.coach.session;
    errBox.classList.add('hidden');
    input.value = '';
    sendBtn.disabled = true;
    appendBubble('user', text);
    const typing = appendBubble('coach', 'Coach is typing…', 'typing');

    try {
      const data = await api('/api/coach/reply', {
        method: 'POST',
        body: { sessionId: session.id, message: text, profile: state.profile },
      });
      state.coach.session = data.session;
      renderCoach();
      const m = data.meta || {};
      $('#coachMeta').textContent = [m.profile, m.durationMs ? (m.durationMs / 1000).toFixed(1) + ' s' : ''].filter(Boolean).join(' • ');
    } catch (err) {
      typing.remove();
      renderCoach();
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      input.value = text;
    } finally {
      sendBtn.disabled = false;
      $('#coachInput').focus();
    }
  }

  function newCoachScenario() {
    state.coach = null;
    $('#coachChatCard').classList.add('hidden');
    $('#coachIntro').classList.remove('hidden');
    loadScenarios();
  }

  // ---------- Practice ----------

  async function loadPractice() {
    const list = $('#practiceList');
    list.innerHTML = '<div class="empty">Loading exercises…</div>';
    try {
      const date = todayKey();
      const data = await api('/api/practice/daily?date=' + encodeURIComponent(date));
      $('#practiceSubtitle').textContent = `Three exercises for ${date} — one beginner, one intermediate, one advanced. Works fully offline.`;
      list.innerHTML = '';
      if (!data.exercises.length) {
        list.innerHTML = '<div class="empty">No exercises found in data/exercises.json.</div>';
        return;
      }
      data.exercises.forEach((ex, idx) => list.appendChild(buildExerciseCard(ex, idx, date)));
      loadProgress();
    } catch (err) {
      list.innerHTML = `<div class="empty">Could not load practice: ${escapeHtml(err.message)}</div>`;
    }
  }

  function buildExerciseCard(ex, idx, date) {
    const card = document.createElement('div');
    card.className = 'exercise';
    const head = document.createElement('div');
    head.className = 'exercise-head';
    head.innerHTML = `<span class="badge">Question ${idx + 1}</span><span class="badge level-${escapeHtml(ex.level)}">${escapeHtml(ex.level)}</span>`;
    card.appendChild(head);

    const q = document.createElement('p');
    q.className = 'exercise-q';
    q.textContent = ex.question;
    card.appendChild(q);

    let getAnswer;
    if (ex.type === 'mcq' && Array.isArray(ex.options)) {
      const opts = document.createElement('div');
      opts.className = 'options';
      ex.options.forEach((opt, i) => {
        const label = document.createElement('label');
        label.className = 'option';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = `ex_${ex.id}`;
        radio.value = opt;
        radio.id = `ex_${ex.id}_${i}`;
        label.appendChild(radio);
        label.appendChild(document.createTextNode(opt));
        opts.appendChild(label);
      });
      card.appendChild(opts);
      getAnswer = () => {
        const checked = card.querySelector('input[type="radio"]:checked');
        return checked ? checked.value : '';
      };
    } else {
      const input = document.createElement('input');
      input.type = 'text';
      input.dir = 'auto';
      input.placeholder = ex.type === 'fill-blank' ? 'Type the missing word(s)…' : 'Type the corrected sentence…';
      input.autocomplete = 'off';
      card.appendChild(input);
      getAnswer = () => input.value.trim();
    }

    const actions = document.createElement('div');
    actions.className = 'row end';
    actions.style.marginTop = '10px';
    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'btn primary small';
    checkBtn.textContent = 'Check answer';
    actions.appendChild(checkBtn);
    card.appendChild(actions);

    const feedback = document.createElement('div');
    feedback.className = 'feedback';
    card.appendChild(feedback);

    checkBtn.addEventListener('click', async () => {
      const answer = getAnswer();
      if (!answer) {
        toast('Please write or choose an answer first.');
        return;
      }
      checkBtn.disabled = true;
      try {
        const res = await api('/api/practice/check', {
          method: 'POST',
          body: { exerciseId: ex.id, answer, date },
        });
        feedback.className = 'feedback show ' + (res.correct ? 'ok' : 'bad');
        feedback.innerHTML =
          (res.correct ? '✅ Correct! ' : `❌ Not quite. Answer: <strong>${escapeHtml(res.expected)}</strong> `) +
          `<span class="exp">${escapeHtml(res.explanation || '')}</span>`;
        card.querySelectorAll('input').forEach((el) => (el.disabled = true));
        checkBtn.textContent = res.correct ? 'Correct' : 'Try another tomorrow';
        state.progress = res.progress;
        renderProgress();
      } catch (err) {
        feedback.className = 'feedback show bad';
        feedback.textContent = err.message;
        checkBtn.disabled = false;
      }
    });

    return card;
  }

  // ---------- Vocabulary ----------

  function renderVocabulary(data) {
    const items = data.items || [];
    const list = $('#vocabList');
    $('#vocabCount').textContent = items.length ? `${items.length} word${items.length === 1 ? '' : 's'}` : '';
    if (!items.length) {
      list.innerHTML = '<div class="empty">No saved words yet. Add a word above or save the Word of the Day.</div>';
      return;
    }
    list.innerHTML = '';
    items.forEach((it) => {
      const row = document.createElement('div');
      row.className = 'vocab-item';
      const left = document.createElement('div');
      left.innerHTML =
        `<div class="vocab-word" dir="auto">${escapeHtml(it.word)}</div>` +
        (it.meaning ? `<div class="vocab-meaning" dir="auto">${escapeHtml(it.meaning)}</div>` : '') +
        (it.example ? `<div class="vocab-example" dir="auto">“${escapeHtml(it.example)}”</div>` : '') +
        (it.notes ? `<div class="muted small" dir="auto">Note: ${escapeHtml(it.notes)}</div>` : '');
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn danger small';
      del.textContent = 'Remove';
      del.addEventListener('click', async () => {
        if (!confirm(`Remove "${it.word}" from your vocabulary?`)) return;
        try {
          const res = await api('/api/vocabulary/' + encodeURIComponent(it.id), { method: 'DELETE' });
          renderVocabulary(res);
          toast('Word removed');
        } catch (err) {
          toast(err.message);
        }
      });
      row.appendChild(left);
      row.appendChild(del);
      list.appendChild(row);
    });
  }

  async function loadVocabulary() {
    try {
      renderVocabulary(await api('/api/vocabulary'));
    } catch (err) {
      $('#vocabList').innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  async function onVocabSubmit(event) {
    event.preventDefault();
    const word = $('#vocabWord').value.trim();
    if (!word) {
      toast('Please enter a word.');
      return;
    }
    try {
      const res = await api('/api/vocabulary', {
        method: 'POST',
        body: {
          word,
          meaning: $('#vocabMeaning').value,
          example: $('#vocabExample').value,
          notes: $('#vocabNotes').value,
        },
      });
      renderVocabulary(res);
      $('#vocabForm').reset();
      toast('Word saved');
    } catch (err) {
      toast(err.message);
    }
  }

  async function loadDailyWord() {
    try {
      const data = await api('/api/vocabulary/daily');
      const w = data.word;
      if (!w) return;
      state.dailyWord = w;
      $('#dailyWordDate').textContent = w.date;
      $('#dailyWordWord').textContent = w.word;
      $('#dailyWordUrdu').textContent = w.urduMeaning || '';
      $('#dailyWordRoman').textContent = w.romanUrdu ? `Roman Urdu: ${w.romanUrdu}` : '';
      $('#dailyWordMeaning').textContent = w.meaning || '';
      const chips = [];
      (w.synonyms || []).forEach((s) => chips.push(`<span class="chip syn">syn: ${escapeHtml(s)}</span>`));
      (w.antonyms || []).forEach((s) => chips.push(`<span class="chip ant">ant: ${escapeHtml(s)}</span>`));
      if (w.level) chips.push(`<span class="chip">${escapeHtml(w.level)}</span>`);
      $('#dailyWordChips').innerHTML = chips.join('');
      $('#dailyWordExample').textContent = w.example ? `“${w.example}”` : '';
      $('#saveDailyWordBtn').disabled = false;
      $('#saveDailyWordBtn').textContent = 'Save to my vocabulary';
    } catch (err) {
      $('#dailyWordWord').textContent = 'Unavailable';
      $('#dailyWordMeaning').textContent = err.message;
    }
  }

  async function saveDailyWord() {
    if (!state.dailyWord) return;
    const w = state.dailyWord;
    try {
      const res = await api('/api/vocabulary', {
        method: 'POST',
        body: {
          word: w.word,
          meaning: w.meaning,
          example: w.example,
          notes: `Urdu: ${w.urduMeaning || ''}`.trim(),
        },
      });
      renderVocabulary(res);
      $('#saveDailyWordBtn').disabled = true;
      toast('Word of the Day saved');
    } catch (err) {
      toast(err.message);
    }
  }

  async function startQuiz() {
    const list = $('#quizList');
    list.innerHTML = '<div class="empty">Building quiz…</div>';
    try {
      const data = await api('/api/vocabulary/quiz');
      list.innerHTML = '';
      if (!data.questions || !data.questions.length) {
        list.innerHTML = `<div class="empty">${escapeHtml(data.message || 'Save some words first.')}</div>`;
        return;
      }
      data.questions.forEach((q) => {
        const item = document.createElement('div');
        item.className = 'quiz-item';
        const title = document.createElement('h4');
        title.textContent = q.prompt;
        item.appendChild(title);
        const opts = document.createElement('div');
        opts.className = 'quiz-options';
        const feedback = document.createElement('div');
        feedback.className = 'quiz-feedback';
        q.options.forEach((optText) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quiz-option';
          btn.textContent = optText;
          btn.addEventListener('click', async () => {
            opts.querySelectorAll('button').forEach((b) => (b.disabled = true));
            try {
              const res = await api('/api/vocabulary/quiz/check', {
                method: 'POST',
                body: { wordId: q.wordId, selected: optText },
              });
              opts.querySelectorAll('button').forEach((b) => {
                if (b.textContent === res.correctAnswer) b.classList.add('correct');
              });
              if (res.correct) {
                btn.classList.add('correct');
                feedback.textContent = '✅ Correct!';
              } else {
                btn.classList.add('wrong');
                feedback.textContent = `❌ Correct answer: ${res.correctAnswer}`;
              }
            } catch (err) {
              feedback.textContent = err.message;
            }
          });
          opts.appendChild(btn);
        });
        item.appendChild(opts);
        item.appendChild(feedback);
        list.appendChild(item);
      });
    } catch (err) {
      list.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------- History ----------

  function renderHistory(data) {
    const items = data.items || [];
    const list = $('#historyList');
    if (!items.length) {
      list.innerHTML = '<div class="empty">No corrections yet. Your grammar corrections and writing improvements will appear here.</div>';
      return;
    }
    list.innerHTML = '';
    items.forEach((it) => {
      const details = document.createElement('details');
      details.className = 'history-item';
      const summary = document.createElement('summary');
      summary.innerHTML =
        `<span class="badge">${escapeHtml(it.label || it.feature)}</span>` +
        `<span class="history-input" dir="auto">${escapeHtml(it.input || '')}</span>` +
        `<span class="muted small">${escapeHtml(it.profile ? it.profile + ' • ' : '')}${escapeHtml(formatDate(it.ts))}</span>`;
      const body = document.createElement('div');
      body.className = 'history-body';
      const orig = document.createElement('div');
      orig.className = 'orig';
      orig.setAttribute('dir', 'auto');
      orig.textContent = 'Input: ' + (it.input || '');
      const out = document.createElement('div');
      out.className = 'output';
      out.setAttribute('dir', 'auto');
      out.innerHTML = renderFormatted(it.output || '');
      const actions = document.createElement('div');
      actions.className = 'row end';
      actions.style.marginTop = '8px';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn ghost small';
      copyBtn.textContent = 'Copy result';
      copyBtn.addEventListener('click', () => copyText(it.output || ''));
      actions.appendChild(copyBtn);
      body.appendChild(orig);
      body.appendChild(out);
      body.appendChild(actions);
      details.appendChild(summary);
      details.appendChild(body);
      list.appendChild(details);
    });
  }

  async function loadHistory() {
    try {
      renderHistory(await api('/api/history?limit=25'));
    } catch (err) {
      $('#historyList').innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------- Progress ----------

  function renderProgress() {
    const p = (state.progress && state.progress.practice) || {};
    const attempted = p.attempted || 0;
    const correct = p.correct || 0;
    $('#statStreak').textContent = `${p.streak || 0} day${(p.streak || 0) === 1 ? '' : 's'}`;
    $('#statAttempted').textContent = String(attempted);
    $('#statCorrect').textContent = String(correct);
    $('#statAccuracy').textContent = attempted ? Math.round((correct / attempted) * 100) + '%' : '—';
  }

  async function loadProgress() {
    try {
      const data = await api('/api/progress');
      state.progress = data.progress;
      renderProgress();
    } catch {
      /* non-critical */
    }
  }

  // ---------- Init ----------

  async function init() {
    $$('.tab').forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));

    $('#inputText').addEventListener('input', updateCharCount);
    $('#inputText').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitChat();
      }
    });
    $('#submitBtn').addEventListener('click', submitChat);
    $('#clearBtn').addEventListener('click', () => {
      $('#inputText').value = '';
      state.lastResult = '';
      updateCharCount();
      $('#resultCard').classList.add('hidden');
      $('#inputText').focus();
    });
    $('#copyBtn').addEventListener('click', () => {
      if (state.lastResult) copyText(state.lastResult);
    });
    $('#directionSelect').addEventListener('change', updateActionLabel);
    $('#academicTaskSelect').addEventListener('change', updateActionLabel);
    $('#profileSelect').addEventListener('change', (e) => {
      state.profile = e.target.value;
      localStorage.setItem('ep_profile', state.profile);
      toast('Model profile: ' + e.target.options[e.target.selectedIndex].textContent);
    });
    $('#statusPill').addEventListener('click', loadHealth);

    // Coach
    $('#coachSendBtn').addEventListener('click', sendCoach);
    $('#coachInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendCoach();
      }
    });
    $('#coachNewBtn').addEventListener('click', newCoachScenario);

    // Practice & history
    $('#reloadPractice').addEventListener('click', loadPractice);
    $('#reloadHistory').addEventListener('click', loadHistory);

    // Vocabulary
    $('#vocabForm').addEventListener('submit', onVocabSubmit);
    $('#saveDailyWordBtn').addEventListener('click', saveDailyWord);
    $('#startQuizBtn').addEventListener('click', startQuiz);

    try {
      const data = await api('/api/features');
      state.features = data.features || [];
    } catch (err) {
      $('#featureList').innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    }

    if (state.features.length) selectFeature(state.features[0].id);
    loadHealth();
    loadProgress();
    setInterval(loadHealth, 30000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
