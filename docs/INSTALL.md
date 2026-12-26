# Installation Guide — EnglishPro AI

All project files and data live inside `C:\English LLM`. Only Ollama and Node.js
are system-level tools; Ollama may be installed in its normal location.

## 1. Check prerequisites

```powershell
node --version            # must be 18 or newer (this machine: v26.15.1)
winget --version          # only needed if Ollama is not installed yet
```

Python is **not** required. The app uses zero-dependency Node.js.

## 2. Install Ollama and build the models

Fast profile only (default, ~400 MB download):

```powershell
cd "C:\English LLM"
powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1
```

Fast + optional quality profile (~1.4 GB total downloads):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1 -Quality
```

What the script does:

1. Checks free disk space (needs at least 2 GB).
2. Finds Ollama (PATH, `%LOCALAPPDATA%\Programs\Ollama`, `C:\Program Files\Ollama`, or `tools\ollama`).
   If missing it tries `winget install -e --id Ollama.Ollama`; if winget is
   unavailable/fails (or you pass `-Portable`) it runs
   `node scripts\download-ollama.js` which downloads the official
   `ollama-windows-amd64.zip` in parallel resumable chunks, checks its SHA-256
   against the release's `sha256sum.txt` and extracts it to `tools\ollama`
   (no admin rights needed).
3. Starts `ollama serve` if `http://127.0.0.1:11434` is not answering.
4. Pulls `qwen2.5:0.5b` (and `qwen2.5:1.5b` with `-Quality`) if missing.
5. Runs `scripts/build-model.ps1`, which generates
   `models/Modelfile.generated.fast` / `.quality` from `config/app.config.json`
   + `prompts/system-prompt.txt` and creates:
   - `englishpro-ai` (FROM `qwen2.5:0.5b`, `num_ctx 1024`, `num_predict 320`)
   - `englishpro-ai-1.5b` (FROM `qwen2.5:1.5b`, `num_ctx 2048`) when `-Quality` is used
6. Verifies the models appear in `ollama list`.

Manual equivalent (fast profile):

```powershell
winget install -e --id Ollama.Ollama
ollama serve                       # if the API is not already running
ollama pull qwen2.5:0.5b
ollama create englishpro-ai -f models\Modelfile
ollama list
```

> The first request loads the model into RAM (~0.6–1.0 GB for the 0.5B model,
> ~1.5–2 GB for the 1.5B model). On a 2 GB machine close other heavy apps first.

## 3. Start the app

```powershell
cd "C:\English LLM"
node server.js
```

or

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start.ps1
```

Open <http://127.0.0.1:3000>. The top bar shows a profile selector and a status pill:

- **AI ready — Fast (0.5B)** (green): AI features work with `englishpro-ai`.
- **AI ready — Fast (0.5B) + Quality (1.5B)**: both profiles installed.
- **Ollama up — model not built yet** (yellow): run `scripts\build-model.ps1`.
- **Ollama offline — practice, vocabulary & history still work** (red): start
  Ollama and click the pill to re-check.

## 4. Verify with tests

```powershell
node tests\run-tests.js --mock-only   # static + unit + API tests without a model
node tests\run-tests.js               # adds real-model tests (20 grammar cases + all features)
```

Reports and raw model answers are written to `tests\test-results\`.

## 5. Rebuilding models after editing prompts

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-model.ps1                 # fast profile
powershell -ExecutionPolicy Bypass -File scripts\build-model.ps1 -Profile quality
powershell -ExecutionPolicy Bypass -File scripts\build-model.ps1 -Profile all
```

This regenerates `models\Modelfile.generated.<profile>` and recreates the custom
model. The reference `models\Modelfile` is never overwritten. Existing base
models and unrelated models are never deleted.

## Configuration

Edit `config/app.config.json` (see README.md for every key). Environment
variables `ENGLISH_LLM_PORT`, `ENGLISH_LLM_URL`, `ENGLISH_LLM_MODEL`,
`ENGLISH_LLM_STORAGE_DIR` override the file.

## Data and privacy

- Saved data: `storage/corrections.jsonl`, `storage/vocabulary.json`,
  `storage/progress.json`, `storage/coach-sessions.json`.
- Logs: `logs/server.log`.
- Backups: copy `storage/` into `backups/` (e.g. `backups\storage-2026-12-25\`).
- Nothing is sent to the internet by the app; it only calls the local Ollama server.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Status pill: "Ollama offline" | Run `ollama serve` (or start the Ollama app), then click the pill to re-check |
| Profile shows "not installed" | Run `scripts\setup-ollama.ps1` (fast) or `scripts\setup-ollama.ps1 -Quality` (adds 1.5B) |
| Urdu script translation or "Explain in Urdu" gives weak/English output | The 0.5B model is too small for Urdu script. Install the quality profile (`scripts\setup-ollama.ps1 -Quality`); Urdu requests auto-route to it when installed |
| `ollama` is not recognized in PowerShell | Open a new terminal after install, or use `%LOCALAPPDATA%\Programs\Ollama\ollama.exe` |
| Model answers are slow | Expected on CPU; 1.5B is slower than 0.5B. Shorter inputs are faster |
| Response says "response may be cut off (length limit)" | Input/output reached the token cap; shorten the text or use a machine with more RAM |
| `npm` blocked by execution policy | Not needed — there are no npm dependencies. Run `node server.js` directly |
| Port 3000 already in use | Set `ENGLISH_LLM_PORT=3100` before `node server.js` |
| Want to start over with user data | Rename `storage\` to a copy inside `backups\` — never delete data without approval |
