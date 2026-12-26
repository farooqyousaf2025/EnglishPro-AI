# EnglishPro AI

**Write Better. Speak Better. Think in English. Learn with AI.**

A lightweight, offline-first AI English learning assistant for Windows, powered
by [Ollama](https://ollama.com) running locally. No cloud AI APIs, no paid
services, no telemetry. Your corrections, vocabulary, practice progress and
coach sessions stay in `storage/` inside this project.

**Repository:** <https://github.com/farooqyousaf2025/EnglishPro-AI>

> Renamed from "EnglishPro Lite" to **EnglishPro AI** on 2026-12-25 (the
> original `AGENTS.md` is backed up in `backups/`). See `docs/PRODUCT-VISION.md`
> for the broader product vision and roadmap.

## Features

### AI writing & grammar tools (need local Ollama)

| Feature | What it does |
| --- | --- |
| ✏️ Grammar Correction | Fixes grammar mistakes with `Original Sentence / Corrected Sentence / Explanation / Improved Version / Grammar Lesson` |
| ✨ Sentence Improvement | Corrects and restructures sentences for clarity and fluency |
| 📝 Writing Assistant | Improves emails, letters, applications, reports, essays and paragraphs (`Original Text / Improved Text / Important Changes / Writing Recommendations`) |
| 🎓 Academic Writing | 4 tasks: proofreading & improvement, literature review language, research proposal language, presentation & thesis defence |
| 🌐 Urdu ↔ English | Roman Urdu / Urdu script → English, and English → Urdu (Urdu script + Roman Urdu). Urdu-script requests auto-route to the 1.5B quality profile when installed |
| 📚 Vocabulary Upgrade | Replaces weak words with precise vocabulary and gives practice words |
| 🔍 Word Explorer | Meaning, Urdu meaning (Urdu script), synonyms, antonyms, examples and a memory tip for any word |
| 🧠 Grammar Lesson | Explains any grammar point simply; optional Urdu explanation (اردو میں وضاحت), with a dedicated Urdu prompt and auto-routing to the 1.5B quality profile when installed |
| 🗣️ Speaking Coach | Text-based role-play conversation practice: Daily Conversation, Job Interview, At a Restaurant, Discussing Studies, Travel & Directions, Presentation Q&A. The coach replies in role and adds a short grammar `Tip:` |
| 🔤 Model profiles | `fast` = `englishpro-ai` (qwen2.5:0.5b, num_ctx 1024) and optional `quality` = `englishpro-ai-1.5b` (qwen2.5:1.5b, num_ctx 2048), selectable in the top bar |

### Works fully offline (no model needed)

| Feature | What it does |
| --- | --- |
| 🎯 Daily Practice | 3 exercises every day (beginner / intermediate / advanced) with instant checking, explanations, streaks and accuracy |
| 📖 Word of the Day | Curated word with Urdu meaning (Urdu script + Roman Urdu), English meaning, synonyms, antonyms and example; save it to your vocabulary with one click |
| 🗂️ Vocabulary Builder | Save words, review them in a multiple-choice revision quiz, remove words you know |
| 🕘 History & Progress | Previous corrections are saved locally; progress panel shows streak, practice done, correct answers and accuracy |

## Requirements

- Windows 10/11 (64-bit)
- [Node.js](https://nodejs.org) 18 or newer (this machine: v26.15.1) — **no npm packages needed**
- [Ollama](https://ollama.com/download) with `qwen2.5:0.5b` (~400 MB); optionally `qwen2.5:1.5b` (~1 GB) for the quality profile
- About 1–1.5 GB free RAM for the 0.5B model at 1024-token context (CPU is fine);
  about 2 GB for the optional 1.5B profile at 2048-token context

## Quick start

```powershell
cd "C:\English LLM"

# 1. Install Ollama if missing, start it, pull qwen2.5:0.5b, build englishpro-ai
powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1

# Optional: also pull qwen2.5:1.5b and build englishpro-ai-1.5b (quality profile)
powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1 -Quality

# Slow network / winget not working? Use the verified portable zip instead (no admin needed):
powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1 -Quality -Portable

# 2. Start the app
node server.js
# or: powershell -ExecutionPolicy Bypass -File scripts\start.ps1

# 3. Open http://127.0.0.1:3000
```

If winget fails or stalls, `setup-ollama.ps1` automatically falls back to the
portable Ollama zip. `scripts\download-ollama.js` downloads it in parallel
chunks (resumable), verifies SHA-256 against the release's `sha256sum.txt` and
extracts it to `tools\ollama`. You can also run it directly:

```powershell
node scripts\download-ollama.js --version latest --connections 8
```

See [docs/INSTALL.md](docs/INSTALL.md) for details and troubleshooting.

## How it works

```text
Browser (public/index.html, app.js, styles.css)
        │  JSON over http://127.0.0.1:3000
        ▼
Node.js server (server.js → src/app.js)         zero npm dependencies
        ├── src/prompts.js   8 features, 4 academic tasks, prompts/*.txt
        ├── src/ollama.js    local Ollama /api/chat (per-profile num_ctx)
        ├── src/storage.js   storage/*.json / corrections.jsonl
        ├── src/practice.js  offline exercise bank (data/exercises.json)
        ├── src/vocab.js     word of the day + revision quiz (data/vocab-bank.json)
        └── src/coach.js     speaking coach scenarios (data/scenarios.json)
        ▼
Ollama (http://127.0.0.1:11434)
  ├── englishpro-ai       ← qwen2.5:0.5b  (fast, num_ctx 1024)
  └── englishpro-ai-1.5b  ← qwen2.5:1.5b  (optional quality, num_ctx 2048)
```

- The app only listens on `127.0.0.1` and only talks to the local Ollama server.
- If Ollama is offline, Practice, Word of the Day, Vocabulary, Quiz, History and
  Coach scenarios still work; AI buttons show a clear message.
- Requests are checked against the installed models; choosing a profile whose
  model is missing returns a clear `MODEL_NOT_INSTALLED` message.
- **Urdu auto-routing:** the 0.5B fast model cannot reliably read or write Urdu
  script. When a request needs Urdu script (Urdu-script input, or the
  "Explain in Urdu" option) and the quality model `englishpro-ai-1.5b` is
  installed, the server automatically uses it for that request even if `fast`
  is selected. The response `meta` and history record `autoRoutedFrom: "fast"`
  and the UI shows `quality (auto from fast for Urdu)`. If the quality model is
  not installed, the request continues on the selected profile. Each explanation
  feature also has a dedicated Urdu prompt file (`prompts/*-urdu.txt`) with an
  Urdu worked example, because small models ignore "explain in Urdu" appended to
  an otherwise English prompt.

## Project structure

```text
C:\English LLM\
├── AGENTS.md                    project instructions (renamed to EnglishPro AI)
├── README.md                    this file
├── CHANGELOG.md                 version history
├── package.json                 scripts only; zero dependencies
├── server.js                    app entry point (starts the web server)
├── config/app.config.json       port, Ollama URL, profiles, context, limits
├── src/                         backend modules (app, prompts, ollama, storage, practice, vocab, coach, config)
├── public/                      frontend (index.html, styles.css, app.js)
├── prompts/                     system prompt + feature prompts
│   ├── system-prompt.txt, grammar-correction.txt, sentence-improvement.txt, writing-improvement.txt
│   ├── academic-writing.txt, academic-literature-review.txt, academic-research-proposal.txt, academic-presentation.txt
│   ├── urdu-translation.txt, english-to-urdu.txt, vocabulary.txt, word-details.txt, grammar-lesson.txt
│   ├── grammar-correction-urdu.txt, sentence-improvement-urdu.txt, writing-improvement-urdu.txt
│   ├── grammar-lesson-urdu.txt, academic-*-urdu.txt (Urdu-explanation variants)
│   └── coach-system.txt
├── models/Modelfile             reference Modelfile (build docs: Modelfile.generated.<profile>)
├── scripts/                     setup-ollama.ps1, build-model.ps1, start.ps1, download-ollama.js (portable Ollama downloader)
├── data/                        exercises.json, vocab-bank.json, scenarios.json
├── storage/                     user data — git-ignored (created on first run, never overwritten at startup)
│   ├── corrections.jsonl        history of AI corrections (JSONL)
│   ├── vocabulary.json          saved words
│   ├── progress.json            practice stats, streak, feature usage
│   └── coach-sessions.json      last 20 speaking-coach sessions
├── backups/                     backups (old AGENTS.md backup is here)
├── docs/                        INSTALL, HARDWARE-REPORT, PRODUCT-VISION
├── logs/                        server.log, setup logs — git-ignored
├── downloads/                   Ollama portable zip + chunk cache — git-ignored
├── tools/ollama/                portable Ollama runtime (if installed with -Portable) — git-ignored
└── tests/                       run-tests.js, mock-ollama.js, grammar-cases.js, test-results/
```

> Git-ignored folders (`storage/`, `logs/`, `downloads/`, `tools/`, `tests/.tmp/`)
> hold private user data and large binaries; the public repository only contains
> source, prompts, data banks, scripts, docs and test reports.

## Configuration

Edit `config/app.config.json`:

| Key | Default | Notes |
| --- | --- | --- |
| `appName` | `EnglishPro AI` | Shown in the UI and banner |
| `port` / `host` | `3000` / `127.0.0.1` | Web app address (keep local) |
| `ollama.url` | `http://127.0.0.1:11434` | Local Ollama server |
| `ollama.profiles.fast` | `englishpro-ai` ← `qwen2.5:0.5b`, num_ctx 1024 | Default low-RAM profile |
| `ollama.profiles.quality` | `englishpro-ai-1.5b` ← `qwen2.5:1.5b`, num_ctx 2048 | Optional; 1.5× output cap; auto-used for Urdu requests when installed |
| `ollama.temperature` | `0.3` | Lower = more consistent formatting |
| `ollama.keepAlive` | `10m` | How long the model stays loaded |

Environment overrides: `ENGLISH_LLM_PORT`, `ENGLISH_LLM_URL`,
`ENGLISH_LLM_MODEL`, `ENGLISH_LLM_STORAGE_DIR`.

## HTTP API (all local)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | App status, Ollama reachability, installed models + per-profile install status |
| GET | `/api/features` | Feature metadata (8 features, academic tasks) |
| POST | `/api/chat` | `{feature, text, profile?, explainInUrdu?, direction?, academicTask?}` — Urdu-script / `explainInUrdu` requests auto-route to quality when installed |
| GET | `/api/history?limit=25` | Recent corrections (newest first) |
| GET | `/api/vocabulary` / POST `/api/vocabulary` | List / add saved words |
| DELETE | `/api/vocabulary/:id` | Remove a saved word |
| GET | `/api/vocabulary/daily?date=YYYY-MM-DD` | Word of the Day (word, meaning, Urdu meaning, synonyms, antonyms, example) |
| GET | `/api/vocabulary/quiz` | Multiple-choice quiz from saved words (4 options each) |
| POST | `/api/vocabulary/quiz/check` | `{wordId, selected}` → `{correct, correctAnswer}` |
| GET | `/api/coach/scenarios` | Speaking-coach scenarios |
| POST | `/api/coach/start` | `{scenarioId}` → session with opening line |
| POST | `/api/coach/reply` | `{sessionId, message, profile?}` → in-role coach reply + updated session |
| GET / DELETE | `/api/coach/sessions/:id` | Load / remove a coach session |
| GET | `/api/practice/daily?date=YYYY-MM-DD` | Today's 3 exercises (answers hidden) |
| POST | `/api/practice/check` | `{exerciseId, answer, date?}` → correctness, explanation, progress |
| GET | `/api/progress` | Practice stats, streak, feature usage |

Feature ids: `grammar`, `sentence`, `writing`, `academic`, `translate`,
`vocabulary`, `word`, `lesson`. Translate `direction`: `to-english` (default) or
`to-urdu`. Academic `academicTask`: `proofread` (default), `literature`,
`proposal`, `presentation`. Profile: `fast` (default) or `quality`.

## Testing

```powershell
# Static + unit + mock-Ollama API integration (no model needed)
node tests\run-tests.js --mock-only

# Full suite: adds real-model tests when Ollama and the models are ready
node tests\run-tests.js
```

Reports are saved under `tests/test-results/` (`latest-report.md`,
`latest-report.json`, timestamped JSON reports, and `real-outputs-*.json` with
raw answers for the 20 grammar cases and every other feature).

**Latest results (2026-12-26, real models):** 221 PASS, 10 INFO, 0 FAIL (152 s
real-model phase). Fast 0.5B grammar: 16/20 corrected sentences matched expected
(80%; 16–18/20 across repeated runs), avg 2.4 s and 30.7 tok/s. Quality 1.5B
spot checks: 3/3 grammar (100%), avg 8.6 s and 13.9 tok/s. All other features
returned every required label; Urdu-script translation and Urdu explanation
auto-routed to the 1.5B model and passed. Memory: app RSS ~60 MB; loaded models
425 MB (0.5B, ctx 1024) and 1061 MB (1.5B, ctx 2048), VRAM 0 MB (CPU).
Mock-only run: 183 PASS, 1 SKIP (real-model section), 0 FAIL.

Real-model tests cover: 20 grammar cases, sentence improvement, writing (email
+ paragraph), academic (all 4 tasks), vocabulary upgrade, Word Explorer,
grammar lesson, Roman Urdu → English, Urdu script → English, English → Urdu,
Urdu grammar explanation, a 2-turn Speaking Coach conversation, Word of the Day,
vocabulary quiz, practice/persistence, quality-profile spot checks (when the
1.5B profile is installed), plus timing, tokens/second and memory usage.

## Hardware notes

The actual machine has 14 GB RAM (i7-4790, no usable GPU for Ollama), much more
than the 2 GB target in `AGENTS.md`. Defaults stay 2 GB-friendly: 0.5B model,
1024-token context, CPU inference, capped output, one request at a time, zero
npm dependencies. The 1.5B "quality" profile is optional and can be added on
machines with enough RAM. Measured here: 0.5B loads at ~425 MB and generates at
~30 tok/s; 1.5B loads at ~1.06 GB and generates at ~14 tok/s on CPU. See
[docs/HARDWARE-REPORT.md](docs/HARDWARE-REPORT.md) and the measured numbers in
`tests/test-results/latest-report.md`.

## Known limitations

- `qwen2.5:0.5b` is very small: fast and light, but accuracy on complex grammar,
  long academic text and Urdu script is limited (in testing it could not read
  Urdu script reliably and ignored English-language requests to explain in Urdu).
  The 1.5B quality profile gives better results at slower speed; Urdu-script and
  Urdu-explanation requests auto-route to it when installed. Always check the
  latest test report — a feature is only reported as working when its tests
  actually pass.
- `num_ctx 1024` (fast) / `2048` (quality) is small; long paragraphs may be cut
  off. Input limits are enforced per feature and shown in the UI.
- Voice interaction (speech-to-text / text-to-speech) is not included; it needs
  heavier tools (Whisper/Piper) that do not suit low-RAM machines.
- Speaking Coach is text-based role-play, not a live voice tutor.
