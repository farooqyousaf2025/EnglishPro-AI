# EnglishPro AI - OpenCode Project Instructions

## 1. Project Identity

Project Name: EnglishPro AI

Purpose:
Build a lightweight local AI English learning assistant
using Ollama.

Main Features:
- English grammar correction
- Sentence correction
- Sentence restructuring
- English writing improvement
- Professional writing
- Academic and PhD-level writing assistance
- Urdu to English translation
- Roman Urdu to English translation
- English grammar teaching
- Vocabulary improvement
- Daily English practice

## 2. STRICT PROJECT DIRECTORY

The ONLY permitted project workspace is:

C:\English LLM

All project-related files must be created, edited,
stored, downloaded, generated, and maintained inside
this directory.

Never create project files in:
- Desktop
- Downloads
- Documents
- AppData
- Other drives
- Temporary project folders

Do not use the Windows root directory for project files.

External applications such as Ollama may remain installed
in their normal installation directories.

## 3. FILE AND FOLDER MANAGEMENT

Before creating a file:
1. Check whether it already exists.
2. Reuse existing files where appropriate.
3. Avoid unnecessary duplicate files.
4. Maintain the defined directory structure.

All generated:
- Source code
- Python scripts
- PowerShell scripts
- JSON files
- YAML files
- Markdown files
- Prompts
- Datasets
- Logs
- Backups
- Test reports

must be stored under C:\English LLM.

Use relative project paths whenever possible.

## 4. HARDWARE RESTRICTIONS

Target computer:
- System RAM: 2 GB
- GPU: Unknown / optional
- Operating System: Windows
- Runtime: Ollama

IMPORTANT:
The computer has only 2 GB system RAM.

Do not automatically install or download large models.

Start with a small model such as:
qwen2.5:0.5b

Use CPU inference initially.

Keep context length at 1024 tokens initially.

Check available RAM before model installation.

Do not run unnecessary background services.

Never claim a model works until it has been tested.

If the model cannot run reliably, explain the
hardware limitations and propose alternatives.

## 5. OLLAMA CONFIGURATION

Use Ollama as the local model runtime.

Custom model name:
englishpro-ai

Optional higher-quality profile (user-approved):
englishpro-ai-1.5b (built from qwen2.5:1.5b, num_ctx 2048)

Main Modelfile:
models/Modelfile

Main system prompt:
prompts/system-prompt.txt

All Ollama commands must be executed carefully.

Before creating or replacing a model:
- Check existing model availability.
- Preserve existing Modelfile.
- Verify configuration.
- Report errors.

Never delete an existing model without approval.

## 6. ENGLISH LEARNING FEATURES

Grammar Correction:
Identify grammar mistakes and correct them.

Sentence Improvement:
Improve clarity, fluency and natural English.

Writing Assistant:
Support:
- Official letters
- Emails
- Applications
- Reports
- Essays
- Academic papers
- Research proposals
- PhD thesis writing

Urdu Support:
Explain difficult grammar in Urdu.
Translate Urdu and Roman Urdu into English.

Academic English:
Teach formal academic vocabulary,
sentence structure, coherence and paraphrasing.

## 7. RESPONSE FORMAT

For sentence correction, use:

Original Sentence:
Corrected Sentence:
Explanation:
Improved Version:
Grammar Lesson:

For writing improvement, use:

Original Text:
Improved Text:
Important Changes:
Writing Recommendations:

Preserve the original meaning.

Do not invent facts or references.

Distinguish grammatical errors from stylistic
improvements.

## 8. DATA STORAGE

Keep all application data inside:

storage/

Save:
- Previous corrections
- Vocabulary
- Learning progress
- User practice records

Use JSON or JSONL where appropriate.

Do not store passwords, API keys or sensitive
credentials in plain-text files.

Do not send user data to external services.

## 9. DEVELOPMENT RULES

Use lightweight technologies.

Prefer:
- Python
- FastAPI only if required
- HTML
- CSS
- Vanilla JavaScript
- SQLite when persistent database storage is needed

Runtime note (user-approved 2026-12-25): Python is not installed on this
machine, so the local app uses zero-dependency Node.js (built-in http +
fetch) with vanilla HTML/CSS/JS. User data is stored as JSON/JSONL under
storage/ (corrections.jsonl, vocabulary.json, progress.json,
coach-sessions.json). Actual machine RAM is 14 GB; keep 2 GB-safe defaults
(qwen2.5:0.5b, num_ctx 1024) and treat the 1.5B profile as optional.

Avoid unnecessary dependencies.

Do not introduce Docker or Kubernetes.

Do not require cloud AI APIs.

The core application must work offline.

## 10. TESTING

After each major development step:

1. Check Python syntax.
2. Validate configuration files.
3. Test Ollama connectivity.
4. Test grammar correction.
5. Test sentence improvement.
6. Test Urdu-English translation.
7. Check memory usage.
8. Save test reports under tests/test-results/.

Never report a test as successful unless it
has actually been executed.

## 11. BACKUP AND SAFETY

Store project backups under:

backups/

Never overwrite user datasets without approval.

Never delete project files without approval.

Do not remove existing user data.

Maintain CHANGELOG.md.

## 12. DEVELOPMENT WORKFLOW

At the beginning of each session:

1. Read AGENTS.md.
2. Inspect the existing project.
3. Check available Ollama models.
4. Review existing code and configuration.
5. Identify incomplete work.
6. Continue from the existing implementation.

Do not rebuild completed components unnecessarily.

After every development phase:
- Update README.md.
- Update CHANGELOG.md.
- Run tests.
- Report modified files.
- Report remaining tasks.

## 13. FINAL OBJECTIVE

Deliver a functional offline English learning
assistant named EnglishPro AI.

The application must provide:
- Grammar correction
- Sentence correction
- Writing improvement
- Urdu explanations
- English learning exercises
- Academic writing assistance

All project files and application data must remain
inside C:\English LLM.
