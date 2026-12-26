# CHANGELOG

All notable changes to EnglishPro AI (formerly EnglishPro Lite) are documented in this file.

## [1.1.0] - 2026-12-25

_Real-model verification completed 2026-12-26 (see below)._

### Added

- **English Speaking Coach (text chat):** 6 role-play scenarios (`data/scenarios.json`:
  Daily Conversation, Job Interview, At a Restaurant, Discussing Studies, Travel &
  Directions, Presentation Q&A). Each session stores its message history
  (`storage/coach-sessions.json`, last 20 sessions) and the coach replies in role
  plus a short `Tip:` grammar correction. New endpoints: `/api/coach/scenarios`,
  `/api/coach/start`, `/api/coach/reply`, `GET/DELETE /api/coach/sessions/:id`.
  Prompt: `prompts/coach-system.txt`.
- **Vocabulary Builder:**
  - Word of the Day (`GET /api/vocabulary/daily`) from an offline bank of 32 words
    (`data/vocab-bank.json`) with English meaning, **Urdu meaning in Urdu script**,
    Roman Urdu, synonyms, antonyms and example.
  - Word Explorer feature (`word`, prompt `prompts/word-details.txt`): AI meaning,
    Urdu meaning, synonyms, antonyms, examples and memory tip.
  - Saved vocabulary (`storage/vocabulary.json`), revision quiz
    (`GET /api/vocabulary/quiz`, `POST /api/vocabulary/quiz/check`) and delete
    (`DELETE /api/vocabulary/:id`).
- **Academic English expansion:** four academic tasks selectable in the UI and via
  `academicTask`: `proofread` (`academic-writing.txt`), `literature`
  (`academic-literature-review.txt`), `proposal` (`academic-research-proposal.txt`),
  `presentation` (`academic-presentation.txt`).
- **Model profiles:** `fast` = `englishpro-ai` ← `qwen2.5:0.5b` (`num_ctx 1024`,
  default) and optional `quality` = `englishpro-ai-1.5b` ← `qwen2.5:1.5b`
  (`num_ctx 2048`, 1.5× output cap). Selectable in the top bar and via `profile`
  in `/api/chat` and `/api/coach/reply`; `/api/health` reports per-profile install
  status.
- **Urdu prompt variants + auto-routing:** dedicated Urdu-explanation prompt files
  with Urdu worked examples for Grammar, Sentence, Writing, all four Academic tasks
  and Grammar Lesson (`prompts/*-urdu.txt`; 9 new files). Requests that use
  `explainInUrdu: true` or contain Urdu script auto-route from the fast 0.5B model
  to `englishpro-ai-1.5b` (quality) when it is installed, with
  `meta.autoRoutedFrom = "fast"` and history metadata; otherwise they fall back to
  the selected profile. The UI shows `quality (auto from fast for Urdu)`.
- **Portable Ollama fallback:** `scripts/download-ollama.js` downloads the official
  `ollama-windows-amd64.zip` in resumable parallel chunks, verifies SHA-256 against
  the release's `sha256sum.txt`, and extracts it to `tools/ollama` (no admin needed).
  `scripts/setup-ollama.ps1 -Portable` uses it directly; all setup/build scripts
  auto-detect the portable binary. `scripts/start.ps1` now starts local Ollama if
  it is not already running.

### Changed

- **Renamed** the project from "EnglishPro Lite" to **EnglishPro AI** everywhere:
  `AGENTS.md` (original backed up at `backups/AGENTS.md.backup-2026-12-25`),
  custom model `englishpro-ai` (replacing the `englishpro-lite` plan),
  `prompts/system-prompt.txt`, `models/Modelfile`, UI, docs.
- `scripts/build-model.ps1` now generates per-profile Modelfiles
  (`models/Modelfile.generated.fast|quality`) from `config/app.config.json` +
  `prompts/system-prompt.txt` and pulls missing base models automatically.
- Frontend rewritten for EnglishPro AI: profile selector + Ollama status pill, five
  tabs (Assistant, Speak Coach, Practice, Vocabulary, History), academic task
  selector, saved words + quiz, streak/progress panel.
- `tests/run-tests.js` expanded: static checks, unit tests, mock-Ollama API
  integration tests and the real-model suite (20 grammar cases, sentence
  improvement/restructure, writing email + paragraph, 4 academic tasks,
  vocabulary, Word Explorer, grammar lesson, Roman Urdu → English, Urdu script →
  English, English → Urdu, Urdu explanation, 2-turn speaking coach,
  quiz/practice persistence, quality-profile spot checks, timing, tokens/s and
  memory usage). Mock-only run: 183 passing, 1 skipped (real-model section);
  full real run results are recorded under "Verification" below. Raw outputs are
  saved in `tests/test-results/real-outputs-*.json`; readable summaries in
  `tests/test-results/latest-report.md`.
- `.gitignore` excludes `storage/`, `logs/`, `downloads/`, `tools/`, `tests/.tmp/`
  so private user data and large binaries are not committed.

### Fixed

- winget's Ollama download stalled at 2009/2011.6 MB on a slow link and the resumed
  copy was corrupted (SHA-256 mismatch, Inno Setup "lzmadecomp: Compressed data is
  corrupted"). Added the checksum-verified portable downloader as a fallback.
- Prompt examples no longer duplicate the test inputs and every prompt has a worked
  example, fixing missing output labels (e.g. academic presentation returned only
  one paragraph).
- 0.5B model failures on Urdu script translation and "Explain in Urdu" fixed by
  Urdu prompt variants with Urdu examples plus auto-routing to the 1.5B model.

### Verification (real models, 2026-12-26)

Final full run: `node tests\run-tests.js` → **221 PASS, 10 INFO, 0 FAIL**
(`realModelTestsRan: YES`), 152 s for the real-model phase. Report:
`tests/test-results/latest-report.md` (`report-2026-12-26-17-27-59.json`, raw
outputs `real-outputs-2026-12-26-17-27-59.json`).

- **Environment:** portable Ollama v0.40.26 (`tools\ollama\ollama.exe`, git-ignored),
  `englishpro-ai` (qwen2.5:0.5b, num_ctx 1024) and `englishpro-ai-1.5b`
  (qwen2.5:1.5b, num_ctx 2048), CPU inference (no VRAM used).
- **Fast grammar (20 cases):** corrected sentence matched expected in **16/20
  (80%)**, avg 2.4 s per request, 30.7 tok/s, 0 truncations; all 20 returned all
  5 format labels and a non-empty corrected sentence. Repeated runs gave
  16–18/20 (80–90%) — the 0.5B model is not fully deterministic at temperature
  0.3. Sample misses: "She is married with a doctor." and "He suggested me to
  take rest." left unchanged; "He don't like tea." → "He dislikes tea." (valid
  English, different correction); "The childrens are playing in the garden." →
  "The children play in the garden." (drops progressive aspect).
- **Quality spot checks (1.5B):** 3/3 grammar cases (g01, g06, g15) accurate
  (100%), avg 8.6 s, 13.9 tok/s, 0 truncations; English → Urdu translation passed
  labels + Urdu script.
- **Other real features — all PASS:** sentence improvement and restructure,
  writing (email + paragraph), academic proofreading, literature review,
  research proposal and presentation language, vocabulary upgrade, Word Explorer
  (Urdu-script meaning), grammar lesson, Roman Urdu → English, Urdu script →
  English (auto-routed to 1.5B: "I have to go to school tomorrow."), English →
  Urdu, Urdu grammar explanation (auto-routed to 1.5B; Explanation/Grammar Lesson
  returned in Urdu script), 2-turn Speaking Coach conversation, vocabulary
  quiz/practice/persistence.
- **Memory:** system RAM 14276 MB total, free 7464 → 7462 MB; app process RSS
  60 MB; Ollama loaded models: `englishpro-ai` 425 MB (ctx 1024) and
  `englishpro-ai-1.5b` 1061 MB (ctx 2048), VRAM 0 MB; Ollama process working set
  ~60 MB (model memory is held by the Ollama server/runner).
- **Mock-only run:** `node tests\run-tests.js --mock-only` → **183 PASS, 1 SKIP**
  (real-model section skipped when `--mock-only`), 0 FAIL.

## [1.0.0] - 2026-12-25

### Added

- **Phase 1 (Environment inspection):** hardware/software inspection report in
  `docs/HARDWARE-REPORT.md` (Windows 10 Pro, 14 GB RAM, i7-4790, R5 240 GPU,
  34 GB free disk; Python missing; Ollama installed via winget with approval).
- **Phase 2 (Project initialization):**
  - Full project directory structure under `C:\English LLM`.
  - `config/app.config.json` (port, Ollama URL, `englishpro-lite`, `qwen2.5:0.5b`,
    `num_ctx 1024`, temperature 0.3, per-request limits).
  - `models/Modelfile` (FROM `qwen2.5:0.5b`, 1024 context, embedded system prompt).
  - Prompts in `prompts/`: system prompt, grammar correction, sentence improvement,
    writing improvement, academic writing, Urdu→English, English→Urdu, vocabulary,
    grammar lesson.
  - PowerShell scripts: `scripts/setup-ollama.ps1` (install/start/pull/build/verify),
    `scripts/build-model.ps1` (generates `Modelfile.generated` and creates the
    model), `scripts/start.ps1`.
  - Offline practice bank `data/exercises.json` (24 exercises, 3 levels).
- **Phase 3 (Application & model features):**
  - Zero-dependency Node.js server (`server.js`, `src/app.js`, `src/ollama.js`,
    `src/prompts.js`, `src/storage.js`, `src/practice.js`).
  - Features: grammar correction, sentence improvement, writing assistant,
    academic writing, Urdu ↔ English translation (Roman Urdu + Urdu script),
    vocabulary upgrade, grammar lessons with optional Urdu explanation.
  - Frontend `public/index.html`, `public/styles.css`, `public/app.js` with
    Assistant, Daily Practice, Vocabulary and History views, Ollama status pill,
    result formatting, copy button, progress/streak tracking.
  - Storage: `storage/corrections.jsonl`, `storage/vocabulary.json`,
    `storage/progress.json` (created on first run, never overwritten on startup).
  - REST API: `/api/health`, `/api/features`, `/api/chat`, `/api/history`,
    `/api/vocabulary`, `/api/practice/daily`, `/api/practice/check`, `/api/progress`.
- **Phase 4 (Testing):**
  - `tests/run-tests.js` with static validation, unit tests, mock-Ollama API
    integration tests and real-model tests (20 grammar cases, sentence, writing,
    academic, translations, Urdu explanation, vocabulary, lesson, practice,
    memory/timing). Mock suite: 87 passed, 0 failed.
  - Real-model results and memory usage recorded under `tests/test-results/`.
- **Phase 5 (Documentation):** `README.md`, `docs/INSTALL.md`,
  `docs/HARDWARE-REPORT.md`, this `CHANGELOG.md`.
