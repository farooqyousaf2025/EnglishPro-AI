# Product Vision — EnglishPro AI

**Write Better. Speak Better. Think in English. Learn with AI.**

EnglishPro AI is an offline-first, AI-powered English grammar correction,
sentence improvement, writing assistance, and language-learning platform powered
by locally running LLMs through Ollama. It helps students, researchers,
professionals, teachers and English learners improve grammar, vocabulary,
writing, academic communication and conversational English without paid AI APIs
or constant internet connectivity.

## Technology direction (as adopted)

| Item | Planned in vision | Adopted in this build |
| --- | --- | --- |
| Runtime | Ollama | Ollama (local) |
| Models | Qwen and compatible lightweight LLMs | `qwen2.5:0.5b` (fast) and optional `qwen2.5:1.5b` (quality) |
| Backend | Python + FastAPI | Zero-dependency Node.js (user-approved because Python is not installed on the machine) |
| Frontend | HTML, CSS, JavaScript, Bootstrap | HTML, CSS, vanilla JavaScript (no CDN, fully offline) |
| Database | SQLite | JSON/JSONL files under `storage/` |
| Tests | Pytest | Node.js test runner (`tests/run-tests.js`) |
| NLP/optional | spaCy, NLTK, Whisper, Piper | Not included (keep lightweight / low-RAM). Voice is future work |

## Feature roadmap vs current status (2026-12-25)

- [x] Project initialization
- [x] Ollama integration
- [x] Lightweight LLM configuration (`englishpro-ai`, 0.5B; optional `englishpro-ai-1.5b`, 1.5B)
- [x] Grammar correction module (+ explanations, optional Urdu explanation)
- [x] Sentence improvement module
- [x] Writing assistant module (emails, letters, applications, reports, paragraphs)
- [x] Urdu-English translation (Roman Urdu / Urdu script → English; English → Urdu)
- [x] Vocabulary builder (Word of the Day with Urdu meanings, Word Explorer, save words, revision quiz)
- [x] English speaking coach — text-based role-play conversations, interview prep, dialogue scenarios
- [x] Learning history and progress tracking (streaks, accuracy, history)
- [x] Web-based user interface
- [x] Academic writing assistant (proofreading, literature review, proposal, presentation/thesis defence)
- [ ] Optional voice interaction (speech recognition / text-to-speech) — not suitable for 2 GB targets; future work
- [x] Model evaluation and optimization (automated real-model test reports with accuracy, timing, memory)

## Development philosophy

- Offline-first operation; privacy-conscious local processing.
- Lightweight hardware support (2 GB-safe defaults, optional quality profile).
- Modular architecture with zero unnecessary dependencies.
- Open-source friendly; no mandatory paid AI APIs.
- Extensible model integration (profiles in `config/app.config.json`).
- Test before claiming anything works: see `tests/test-results/latest-report.md`.
