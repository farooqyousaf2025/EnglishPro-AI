# Hardware Inspection Report (Phase 1)

Date: 2026-12-25 · Machine: Dell OptiPlex 9020

## Actual hardware

| Component | Measured value |
| --- | --- |
| OS | Microsoft Windows 10 Pro 10.0.19045, 64-bit |
| RAM | 13.94 GB total (9.44 GB free at inspection) — **not 2 GB as assumed in AGENTS.md** |
| Virtual memory | 16.57 GB total / 10.83 GB free |
| CPU | Intel Core i7-4790 @ 3.60 GHz, 4 cores / 8 threads, AVX2 supported |
| Disk C: | 34.42 GB free (34.42 GB of 118.66 GB) |
| GPU | AMD Radeon R5 240, 1 GB VRAM, driver 27.20.20913.2000 (no usable ROCm support → CPU inference) |
| Node.js | v26.15.1 (`C:\Program Files\nodejs\node.exe`) |
| Python | **Not installed** (only the Windows Store alias stub) |
| Ollama | **Not installed** at inspection; installed during setup via winget (v0.40.26) |
| Ollama models | None at inspection (server not running) |

## Feasibility of Qwen2.5 0.5B

- `qwen2.5:0.5b` is a Q4_K_M quantized ~397 MB model. At `num_ctx 1024` it needs
  roughly 0.7–1.0 GB of RAM (weights + KV cache + runtime overhead).
- The machine has ~9.4 GB free RAM and a 4-core AVX2 CPU, so the model fits
  comfortably and should generate tens of tokens/second on CPU.
- Disk usage: ~0.4 GB for the model + ~1 GB for Ollama itself, well within the
  34 GB free space.
- The 1 GB Radeon R5 240 GPU is not practically usable by Ollama on this
  hardware; CPU inference is the plan.
- Even the 2 GB target from AGENTS.md is plausible for the 0.5B model at 1024
  context, which is why the project defaults stay small (0.5B, num_ctx 1024,
  capped output, one request at a time, no background services).

## Decisions taken after inspection

- **Runtime:** Python is not installed; Node.js v26 is. The backend is built with
  zero-dependency Node.js (`http` + `fetch` built-ins), vanilla HTML/CSS/JS
  frontend, JSON/JSONL storage. Nothing needs to be installed to run the app.
- **Model:** `qwen2.5:0.5b` base, custom Ollama model `englishpro-ai`
  (renamed from the original `englishpro-lite` plan), `num_ctx 1024`,
  `temperature 0.3`, CPU only. Optional quality profile `englishpro-ai-1.5b`
  from `qwen2.5:1.5b` (`num_ctx 2048`).
- **Installs:** Ollama was installed with user approval from the official
  `ollama-windows-amd64.zip` (portable, v0.40.26, SHA-256 verified) into
  `tools\ollama` after the winget download stalled/corrupted on the slow
  network; the base model pull happens through `scripts/setup-ollama.ps1`.

## Live model measurements

Measured on 2026-12-26 with `node tests\run-tests.js` (full real-model run; full
details in `tests/test-results/latest-report.md`):

| Measurement | Value |
| --- | --- |
| System RAM / free before → after run | 14276 MB total; 7464 MB → 7462 MB free |
| App process (Node) RSS | ~60 MB |
| `englishpro-ai` loaded in Ollama (0.5B, ctx 1024) | 425 MB, 0 MB VRAM (CPU) |
| `englishpro-ai-1.5b` loaded in Ollama (1.5B, ctx 2048) | 1061 MB, 0 MB VRAM (CPU) |
| Generation speed, fast 0.5B | 30.7 tok/s; avg 2.4 s per short grammar response |
| Generation speed, quality 1.5B | 13.9 tok/s; avg 8.6 s per grammar spot-check |
| Fast grammar accuracy (20 cases) | 16/20 (80%) on the final run; 16–18/20 across repeated runs |
| Real-model test phase wall time | 152 s |

Both models fit comfortably in the actual 14 GB RAM and run on CPU only; the 2 GB
target remains plausible for the 0.5B fast profile (~425 MB model plus Ollama
runtime overhead), while the optional 1.5B quality profile needs roughly 1–1.5 GB
and is noticeably slower on this CPU. Runtime is the portable Ollama v0.40.26 in
`tools\ollama` (git-ignored).
