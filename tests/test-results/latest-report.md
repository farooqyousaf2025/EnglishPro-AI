# EnglishPro AI — Test Report

Generated: 2026-12-26T17:27:59.100Z
Node: v26.15.1 | Platform: win32 10.0.19045

**Counts:** PASS: 221 | INFO: 10

**Real model tests ran:** YES

## Results

| Group | Test | Status | Detail |
| --- | --- | --- | --- |
| static | Node syntax check (all JS files) | PASS | 14 files checked |
| static | valid JSON: config/app.config.json | PASS |  |
| static | valid JSON: data/exercises.json | PASS |  |
| static | valid JSON: data/scenarios.json | PASS |  |
| static | valid JSON: data/vocab-bank.json | PASS |  |
| static | valid JSON: package.json | PASS |  |
| static | config: appName is EnglishPro AI | PASS | EnglishPro AI |
| static | config: fast model is englishpro-ai | PASS | englishpro-ai |
| static | config: num_ctx is 1024 | PASS | 1024 |
| static | config: host is 127.0.0.1 | PASS | 127.0.0.1 |
| static | config: ollama url is local | PASS | http://127.0.0.1:11434 |
| static | config: fast profile (englishpro-ai / qwen2.5:0.5b / 1024) | PASS |  |
| static | config: optional quality profile (englishpro-ai-1.5b / qwen2.5:1.5b / 2048) | PASS |  |
| static | prompts: all prompt files exist and are non-empty | PASS | 22 prompt files |
| static | prompts: system prompt forbids invented facts | PASS |  |
| static | prompts: academic task prompts exist | PASS |  |
| static | prompts: academic task "proofread" file exists | PASS | academic-writing.txt |
| static | prompts: academic task "proofread" Urdu file exists | PASS | academic-writing-urdu.txt |
| static | prompts: academic task "literature" file exists | PASS | academic-literature-review.txt |
| static | prompts: academic task "literature" Urdu file exists | PASS | academic-literature-review-urdu.txt |
| static | prompts: academic task "proposal" file exists | PASS | academic-research-proposal.txt |
| static | prompts: academic task "proposal" Urdu file exists | PASS | academic-research-proposal-urdu.txt |
| static | prompts: academic task "presentation" file exists | PASS | academic-presentation.txt |
| static | prompts: academic task "presentation" Urdu file exists | PASS | academic-presentation-urdu.txt |
| static | prompts: Urdu explanation variant exists for "grammar" | PASS | grammar-correction-urdu.txt |
| static | prompts: Urdu explanation variant exists for "sentence" | PASS | sentence-improvement-urdu.txt |
| static | prompts: Urdu explanation variant exists for "writing" | PASS | writing-improvement-urdu.txt |
| static | prompts: Urdu explanation variant exists for "lesson" | PASS | grammar-lesson-urdu.txt |
| static | Modelfile: FROM qwen2.5:0.5b | PASS |  |
| static | Modelfile: num_ctx 1024 | PASS |  |
| static | Modelfile: has SYSTEM prompt | PASS |  |
| static | exercises: at least 20 exercises | PASS | 24 |
| static | exercises: has beginner/intermediate/advanced | PASS |  |
| static | exercises: ids are unique | PASS |  |
| static | exercises: every exercise has question, answer, explanation | PASS |  |
| static | exercises: mcq answers exist in options | PASS |  |
| static | vocab bank: at least 30 words | PASS | 32 |
| static | vocab bank: unique words | PASS |  |
| static | vocab bank: every word has meaning, Urdu meaning, Urdu script, synonyms, antonyms, example | PASS |  |
| static | scenarios: at least 5 scenarios | PASS | 6 |
| static | scenarios: unique ids | PASS |  |
| static | scenarios: every scenario has title, level, role, goal, opening | PASS |  |
| static | AGENTS.md: renamed to EnglishPro AI / englishpro-ai | PASS |  |
| static | AGENTS.md: backup exists in backups/ | PASS |  |
| unit | buildMessages: grammar includes task and input | PASS |  |
| unit | buildMessages: Urdu explanation flag adds Urdu instruction | PASS |  |
| unit | buildMessages: explainInUrdu selects the Urdu prompt variant | PASS |  |
| unit | buildMessages: explainInUrdu selects Urdu academic / sentence / writing / lesson prompts | PASS |  |
| unit | hasUrduScript: detects Urdu script but not Roman Urdu / English | PASS |  |
| unit | needsQualityModel: true for Urdu explanation and Urdu script input, false for plain English | PASS |  |
| unit | buildMessages: explainInUrdu ignored for translate | PASS |  |
| unit | buildMessages: translate to-english prompt | PASS |  |
| unit | buildMessages: translate to-urdu prompt | PASS |  |
| unit | buildMessages: academic default is proofreading prompt | PASS |  |
| unit | buildMessages: academic task "proofread" uses academic-writing.txt | PASS |  |
| unit | buildMessages: academic task "literature" uses academic-literature-review.txt | PASS |  |
| unit | buildMessages: academic task "proposal" uses academic-research-proposal.txt | PASS |  |
| unit | buildMessages: academic task "presentation" uses academic-presentation.txt | PASS |  |
| unit | buildMessages: unknown academic task falls back to proofread | PASS |  |
| unit | buildMessages: word explorer prompt | PASS |  |
| unit | buildMessages: unknown feature throws | PASS |  |
| unit | practice.dailySet: returns 3 exercises | PASS | b5,i8,a3 |
| unit | practice.dailySet: deterministic for same date | PASS |  |
| unit | practice.dailySet: one per level | PASS |  |
| unit | practice.dailySet: changes across dates | PASS |  |
| unit | practice.dailySet: hides answers | PASS |  |
| unit | practice.checkAnswer: accepts case/punctuation-insensitive answer | PASS |  |
| unit | practice.checkAnswer: accepts alternative answer | PASS |  |
| unit | practice.checkAnswer: rejects wrong answer | PASS |  |
| unit | practice.checkAnswer: unknown exercise returns null | PASS |  |
| unit | vocab.dailyWord: deterministic for date | PASS |  |
| unit | vocab.dailyWord: includes Urdu meaning in script | PASS |  |
| unit | vocab.dailyWord: rotates across dates | PASS | 10 distinct words in 10 days |
| unit | coach: scenario lookup works | PASS |  |
| unit | coach.buildCoachMessages: system has role + scenario + rule | PASS |  |
| unit | coach.buildCoachMessages: history trimmed to last 8 + new user message | PASS | messages=10 |
| unit | coach.buildCoachMessages: first trimmed history message is msg-4 | PASS |  |
| mock-api | GET /api/health: ok with mock Ollama | PASS |  |
| mock-api | GET /api/health: lists profiles with install status | PASS | fast:true,quality:true |
| mock-api | GET /: serves frontend with new name | PASS |  |
| mock-api | GET /styles.css: serves css | PASS |  |
| mock-api | static: path traversal is blocked | PASS | status 403 |
| mock-api | GET /api/features: 8 features including word explorer | PASS | grammar,sentence,writing,academic,translate,vocabulary,word,lesson |
| mock-api | GET /api/features: academic exposes 4 tasks | PASS |  |
| mock-api | POST /api/chat [grammar]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [grammar]: Urdu explanation auto-routes fast → quality (1.5B, num_ctx 2048) | PASS | {"model":"englishpro-ai-1.5b","opts":{"num_ctx":2048,"temperature":0.3,"top_p":0.9,"num_predict":384}} |
| mock-api | mock: grammar explainInUrdu adds Urdu script instruction | PASS |  |
| mock-api | mock: grammar explainInUrdu uses the Urdu prompt variant | PASS |  |
| mock-api | mock: grammar explainInUrdu records autoRoutedFrom=fast in meta and history | PASS |  |
| mock-api | POST /api/chat [grammar]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [sentence]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [sentence]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":300}} |
| mock-api | POST /api/chat [sentence]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [writing]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [writing]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":384}} |
| mock-api | POST /api/chat [writing]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [academic]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [academic]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":384}} |
| mock-api | POST /api/chat [academic]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [translate]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [translate]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":320}} |
| mock-api | mock: translate direction=to-english selects Urdu→English prompt | PASS | translate-to-english |
| mock-api | POST /api/chat [translate]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [vocabulary]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [vocabulary]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":320}} |
| mock-api | POST /api/chat [vocabulary]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [word]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [word]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":320}} |
| mock-api | mock: word explorer uses word-details prompt | PASS | word |
| mock-api | POST /api/chat [word]: returns timing metadata | PASS |  |
| mock-api | POST /api/chat [lesson]: returns formatted result | PASS |  |
| mock-api | POST /api/chat [lesson]: fast profile → englishpro-ai, num_ctx 1024, output cap | PASS | {"model":"englishpro-ai","opts":{"num_ctx":1024,"temperature":0.3,"top_p":0.9,"num_predict":320}} |
| mock-api | POST /api/chat [lesson]: returns timing metadata | PASS |  |
| mock-api | academic task "literature": selects right prompt + returns labels | PASS | academic-literature |
| mock-api | academic task "proposal": selects right prompt + returns labels | PASS | academic-proposal |
| mock-api | academic task "presentation": selects right prompt + returns labels | PASS | academic-presentation |
| mock-api | academic default task uses proofreading prompt | PASS |  |
| mock-api | quality profile → englishpro-ai-1.5b, num_ctx 2048, 1.5x output cap | PASS | {"num_ctx":2048,"temperature":0.3,"top_p":0.9,"num_predict":384} |
| mock-api | POST /api/chat: profile model not installed → 409 MODEL_NOT_INSTALLED | PASS | Model "englishpro-ai-1.5b" (Quality (1.5B)) is not installed yet. Run scripts/setup-ollama.ps1 (add -Quality for the 1.5B profile). |
| mock-api | health: quality profile reported not installed | PASS |  |
| mock-api | Urdu explanation falls back to fast when quality model is not installed | PASS |  |
| mock-api | translate (Urdu script): auto-routes fast → quality when installed | PASS | {"model":"englishpro-ai-1.5b","meta":{"model":"englishpro-ai-1.5b","durationMs":1250,"loadDurationMs":50,"promptEvalCount":123,"evalCount":45,"tokensPerSec":45,"doneReason":"stop","profile":"quality","numCtx":2048,"autoRoutedFrom":"fast"}} |
| mock-api | translate to-urdu: Urdu prompt + labels | PASS |  |
| mock-api | translate: default direction is Urdu→English | PASS |  |
| mock-api | POST /api/chat: empty text → 400 EMPTY_TEXT | PASS |  |
| mock-api | POST /api/chat: unknown feature → 400 BAD_FEATURE | PASS |  |
| mock-api | POST /api/chat: too long text → 400 TEXT_TOO_LONG | PASS |  |
| mock-api | POST /api/chat: word explorer enforces 120 char limit | PASS |  |
| mock-api | GET /api/unknown → 404 | PASS |  |
| mock-api | GET /api/history: stores all 17 chats | PASS | items=17 |
| mock-api | storage: corrections.jsonl has 17 JSONL entries | PASS |  |
| mock-api | history: newest first with input/output/profile metadata | PASS |  |
| mock-api | history: records profile + model for quality request | PASS |  |
| mock-api | GET /api/vocabulary/daily: returns word with Urdu meaning | PASS | significant |
| mock-api | GET /api/vocabulary/daily: deterministic for same date | PASS |  |
| mock-api | GET /api/vocabulary/quiz: empty quiz message when no saved words | PASS |  |
| mock-api | POST /api/vocabulary: adds word | PASS |  |
| mock-api | POST /api/vocabulary: duplicate word is ignored | PASS |  |
| mock-api | POST /api/vocabulary: adds second word | PASS |  |
| mock-api | POST /api/vocabulary: empty word → 400 | PASS |  |
| mock-api | GET /api/vocabulary/quiz: 2 questions for 2 saved words | PASS | questions=2 |
| mock-api | quiz: every question has 4 unique options incl. correct meaning | PASS |  |
| mock-api | quiz: includes correct meaning as an option | PASS | to succeed in doing or getting something after effort / very careful / to make or become better / very pleased |
| mock-api | POST /api/vocabulary/quiz/check: correct answer | PASS |  |
| mock-api | POST /api/vocabulary/quiz/check: wrong answer reveals correct | PASS |  |
| mock-api | POST /api/vocabulary/quiz/check: empty selection → 400 | PASS |  |
| mock-api | POST /api/vocabulary/quiz/check: unknown word → 404 | PASS |  |
| mock-api | DELETE /api/vocabulary/:id: removes one word | PASS |  |
| mock-api | storage: vocabulary.json persisted | PASS |  |
| mock-api | GET /api/vocabulary/quiz: 1 question after deleting a word | PASS |  |
| mock-api | GET /api/coach/scenarios: returns scenarios | PASS | 6 scenarios |
| mock-api | coach scenarios: contain title, level, role, opening | PASS |  |
| mock-api | POST /api/coach/start: creates session with opening message | PASS |  |
| mock-api | POST /api/coach/start: unknown scenario → 404 | PASS |  |
| mock-api | POST /api/coach/reply: returns coach reply and updates session | PASS |  |
| mock-api | coach reply: mock received coach task with scenario + num_ctx 1024 + 180 output cap | PASS | coach |
| mock-api | coach reply: mock response includes Tip line | PASS |  |
| mock-api | POST /api/coach/reply: empty message → 400 | PASS |  |
| mock-api | POST /api/coach/reply: too long message → 400 | PASS |  |
| mock-api | POST /api/coach/reply: unknown session → 404 | PASS |  |
| mock-api | coach reply (quality profile): uses englishpro-ai-1.5b + num_ctx 2048 | PASS |  |
| mock-api | GET /api/coach/sessions/:id: returns saved session | PASS |  |
| mock-api | storage: coach-sessions.json persisted 2 sessions | PASS |  |
| mock-api | DELETE /api/coach/sessions/:id: removes session | PASS |  |
| mock-api | GET deleted coach session → 404 | PASS |  |
| mock-api | GET /api/practice/daily: returns 3 exercises | PASS | b5,i8,a3 |
| mock-api | POST /api/practice/check: correct answer recorded | PASS |  |
| mock-api | POST /api/practice/check: wrong answer recorded with explanation | PASS |  |
| mock-api | POST /api/practice/check: unknown exercise → 404 | PASS |  |
| mock-api | POST /api/practice/check: empty answer → 400 | PASS |  |
| mock-api | GET /api/progress: tracks practice + feature usage incl. coach and word | PASS | {"grammar":3,"sentence":1,"writing":1,"academic":5,"translate":4,"vocabulary":1,"word":1,"lesson":1,"coach":2} |
| mock-api | POST /api/chat: Ollama error → 502 with friendly message | PASS | mock failure |
| mock-api | GET /api/health: reports Ollama offline | PASS |  |
| mock-api | POST /api/chat: Ollama offline → 503 OLLAMA_UNREACHABLE | PASS | Cannot reach Ollama at http://127.0.0.1:51900. Start Ollama (or run scripts/setup-ollama.ps1). |
| mock-api | POST /api/coach/reply: Ollama offline → 503 | PASS |  |
| mock-api | offline: practice still works without Ollama | PASS |  |
| mock-api | offline: word of the day works without Ollama | PASS |  |
| mock-api | offline: vocabulary quiz works without Ollama | PASS |  |
| mock-api | offline: coach scenarios list still loads | PASS |  |
| mock-api | offline: history still readable | PASS |  |
| real-ollama | Ollama reachable | PASS | http://127.0.0.1:11434 |
| real-ollama | model englishpro-ai installed | PASS | englishpro-ai-1.5b:latest, qwen2.5:1.5b, englishpro-ai:latest, qwen2.5:0.5b |
| real-ollama | optional quality model englishpro-ai-1.5b | PASS | installed |
| real-ollama | grammar (fast): all 5 format labels present | PASS | 20/20 |
| real-ollama | grammar (fast): corrected sentence non-empty for all cases | PASS |  |
| real-ollama | grammar accuracy (fast, corrected sentence matches expected) | INFO | 16/20 (80%) / avg 2.4 s / 30.7 tok/s / truncations: 0 |
| real-ollama | sentence: all labels present (Original Sentence, Corrected Sentence, Explanation, Improved Version, Grammar Lesson) | PASS | wall 2.3 s |
| real-ollama | sentence-restructure: all labels present (Original Sentence, Corrected Sentence, Explanation, Improved Version, Grammar Lesson) | PASS | wall 3.4 s |
| real-ollama | writing-email: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 12.3 s |
| real-ollama | writing-paragraph: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 12.4 s |
| real-ollama | academic-proofread: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 3.6 s |
| real-ollama | academic-literature: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 3.6 s |
| real-ollama | academic-proposal: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 4.4 s |
| real-ollama | academic-presentation: all labels present (Original Text, Improved Text, Important Changes, Writing Recommendations) | PASS | wall 2.9 s |
| real-ollama | vocabulary: all labels present (Original Sentence, Improved Sentence, Vocabulary Upgrades, Practice Words) | PASS | wall 2.3 s |
| real-ollama | word-explorer: all labels present (Word, Urdu Meaning, Meaning, Synonyms, Antonyms, Examples, Memory Tip) | PASS | wall 2.5 s |
| real-ollama | word-explorer: Urdu Meaning is in Urdu script | PASS | کمکی |
| real-ollama | lesson: all labels present (Topic, Explanation, Examples, Common Mistake, Practice Tip) | PASS | wall 2.9 s |
| real-ollama | translate (Roman Urdu → English): labels present | PASS |  |
| real-ollama | translate (Roman Urdu → English): meaning preserved ("school", "tomorrow"/"go") | PASS | I have to go to the school tomorrow. |
| real-ollama | translate (Urdu script → English): labels present | PASS |  |
| real-ollama | translate (Urdu script → English): meaning preserved ("school", "tomorrow"/"go") | PASS | I have to go to school tomorrow. |
| real-ollama | translate (Urdu script → English): auto-routed to quality profile | PASS | {"profile":"quality","autoRoutedFrom":"fast","model":"englishpro-ai-1.5b"} |
| real-ollama | translate (English → Urdu): labels present | PASS |  |
| real-ollama | translate (English → Urdu): Urdu script output | PASS | میں کل لاہور جاءے گا۔ |
| real-ollama | Urdu explanation: labels present | PASS |  |
| real-ollama | Urdu explanation: Explanation/Grammar Lesson in Urdu script | PASS | Present continuous tense میں "he" کے ساتھ فعل میں -s یا -es لگتا ہے، اس لیے "go" کی جگہ "goes" آئے گا۔ |
| real-ollama | Urdu explanation: auto-routed to quality profile | PASS | {"profile":"quality","autoRoutedFrom":"fast","model":"englishpro-ai-1.5b"} |
| real-ollama | coach (real): session starts with opening line | PASS |  |
| real-ollama | coach (real): turn 1 returns a role-play reply | PASS | Great! That's great to hear. What brings you here today? |
| real-ollama | coach (real): session has 3 messages after turn 1 | PASS |  |
| real-ollama | coach (real): turn 2 keeps conversation going (5 messages) | PASS | That sounds interesting. Can you tell me more about your previous projects or experiences that might help us understand  |
| real-ollama | coach (real): session persisted and reloadable | PASS |  |
| real-ollama | quality profile spot checks | INFO | englishpro-ai-1.5b installed; running 4 spot checks |
| real-ollama-quality | grammar (quality): all 5 format labels present | PASS | 3/3 |
| real-ollama-quality | grammar (quality): corrected sentence non-empty for all cases | PASS |  |
| real-ollama-quality | grammar accuracy (quality, corrected sentence matches expected) | INFO | 3/3 (100%) / avg 8.6 s / 13.9 tok/s / truncations: 0 |
| real-ollama-quality | quality translation (English → Urdu): labels + Urdu script | PASS | میں آپ کے بھر میں درس ملے گا۔ |
| real-ollama | real app: word of the day loads offline data | PASS |  |
| real-ollama | real app: vocabulary quiz builds 2 questions from saved words | PASS | questions=2 |
| real-ollama | real app: vocabulary quiz check works | PASS | Meticulous -> very careful about details |
| real-ollama | real app: practice check + progress works | PASS |  |
| real-ollama | real app: history persisted all chats | PASS | items=39 |
| real-ollama | real app: vocabulary save works | PASS |  |
| real-ollama | memory: system free RAM before → after | INFO | 7464 MB → 7462 MB (total 14276 MB) |
| real-ollama | memory: app process RSS | INFO | 60 MB |
| real-ollama | memory: Ollama loaded model | INFO | englishpro-ai-1.5b:latest / size 1061 MB / vram 0 MB / ctx 2048 |
| real-ollama | memory: Ollama loaded model | INFO | englishpro-ai:latest / size 425 MB / vram 0 MB / ctx 1024 |
| real-ollama | memory: ollama processes (working set MB) | INFO | ollama/60.3 |
| real-ollama | timing: real-model test run | INFO | 152 s total |
| real-ollama | grammar summary (fast) | INFO | 16/20 accurate, avg 2.4 s |

## Grammar test cases (fast profile, qwen2.5:0.5b)

Accuracy: **16/20**

| ID | Input | Corrected Sentence (model) | Labels | Expected contains | Accurate | Time (s) |
| --- | --- | --- | --- | --- | --- | --- |
| g01 | She go to school every day. | She goes to school every day. | yes | she goes | YES | 2.1 |
| g02 | He don't like tea. | He dislikes tea. | yes | he doesn't / he does not | no | 2.1 |
| g03 | I seen him yesterday. | I saw him yesterday. | yes | i saw | YES | 3.5 |
| g04 | They is playing football. | They are playing football. | yes | they are | YES | 5.9 |
| g05 | She have a red car. | She has a red car. | yes | she has | YES | 2.0 |
| g06 | I am living here since 2010. | I have been living here since 2010. | yes | have been living | YES | 2.3 |
| g07 | He is more taller than his brother. | He is taller than his brother. | yes | taller than | YES | 2.5 |
| g08 | She don't have any money. | She doesn't have money. | yes | doesn't / does not | YES | 2.1 |
| g09 | The childrens are playing in the garden. | The children play in the garden. | yes | children are | no | 2.1 |
| g10 | I have a apple in my bag. | I have an apple in my bag. | yes | an apple | YES | 2.0 |
| g11 | We was late for the class. | We were late for the class. | yes | we were | YES | 2.2 |
| g12 | He can sings very well. | He can sing very well. | yes | can sing | YES | 2.0 |
| g13 | The book was wrote by him. | The book was written by him. | yes | written | YES | 2.1 |
| g14 | Everyone have finished the work. | Everyone has finished the work. | yes | everyone has | YES | 2.3 |
| g15 | If I was you, I would apologize. | If I were you, I would apologize. | yes | if i were | YES | 2.4 |
| g16 | She is married with a doctor. | She is married with a doctor. | yes | married to | no | 2.3 |
| g17 | I look forward to meet you. | I look forward to meeting you. | yes | meeting you / seeing you | YES | 2.1 |
| g18 | My sister is good in mathematics. | My sister is good at mathematics. | yes | good at | YES | 2.2 |
| g19 | He suggested me to take rest. | He suggested me to take a rest. | yes | suggested that / suggested taking | no | 2.1 |
| g20 | The news are very surprising. | The news is very surprising. | yes | news is | YES | 2.1 |

## Grammar spot checks (quality profile, qwen2.5:1.5b)

Accuracy: **3/3**

| ID | Input | Corrected Sentence (model) | Labels | Expected contains | Accurate | Time (s) |
| --- | --- | --- | --- | --- | --- | --- |
| g01 | She go to school every day. | She goes to school every day. | yes | she goes | YES | 5.3 |
| g06 | I am living here since 2010. | I have been living here since 2010. | yes | have been living | YES | 9.3 |
| g15 | If I was you, I would apologize. | If I were you, I would apologize. | yes | if i were | YES | 11.1 |

## Other real-model feature outputs

### sentence

Input: `I want that you send me the file quickly.`

```text
Original Sentence: I want that you send me the file quickly.
Corrected Sentence: I want you to send me the file quickly.
Explanation: Add a comma after "that" and correct the verb tense.
Improved Version: You should send me the file quickly.
Grammar Lesson: Use "should + verb" instead of "want".
```

### sentence-restructure

Input: `The meeting was postponed because of the reason that the manager was ill.`

```text
Original Sentence: The meeting was postponed because of the reason that the manager was ill.
Corrected Sentence: The meeting was delayed due to the reason that the manager was sick.
Explanation: Use "due" instead of "because". Also, add a comma after "was".
Improved Version: The meeting was delayed by the reason that the manager was sick.
Grammar Lesson: Add a comma before "by", and use "and" instead of "or".

Input: I have to go to the gym today.
```

### writing-email

Input: `dear sir i am write to apply for the post of teacher. i have completed my master degree and i have good skill in english. please consider my application.`

```text
Original Text: Dear Sir, I am writing to apply for the position of Teacher. I have completed my Master's Degree and possess excellent English skills.
Improved Text: Dear Sir, I am applying for the position of Teacher. I have completed my Master's Degree and possess strong English skills.
Important Changes:
- Changed "I am" to "I am writing"
- Added article "the position of Teacher"
Writing Recommendations:
- Start sentences with a capital letter
- Use specific words instead of "good"

Input: Dear Sir, I am write an application for the job. I have good experience in sales and i can speak fluent English.
Original Text: Dear Sir, I am writing an application for the job. I have good experience in sales and I can speak fluent English.
Improved Text: Dear Sir, I am submitting my application for the job. I have extensive experience in sales and I am proficient in speaking English fluently.
Important Changes:
- Changed "I am" to "I am writing"
- Added article "the job"
Writing Recommendations:
- Start sentences with a capital letter
- Use specific words instead of "good"

Input: Dear Sir, I am write an application for the position. I have good experience in sales and i can speak fluent English.
Original Text: Dear Sir, I am submitting my application for the position. I have extensive experience in sales and I am proficient in speaking English fluently.
Improved Text: Dear Sir, I am applying for the position. I have strong experience in sales and I am skilled in speaking English fluently.
Important Changes:
- Changed "I am" to "I am writing"
- Added article "the job"
Writing Recommendations:
- Start sentences with a capital letter
- Use specific words instead of "good"

Input: Dear Sir, I am write an application for the position. I have good experience in sales and i can speak fluent
```

### writing-paragraph

Input: `Pollution is a big problem in our city. Many people throw garbage on roads and factories release dirty water in river. Government should take strict action and people should also help to clean the city.`

```text
Original Text: Pollution is a big problem in our city.
Improved Text: Pollution is a major issue in our city.
Important Changes:
- Changed "big" to "major"
Writing Recommendations: Start sentences with a capital letter, use specific words instead of "big", and avoid using "is".

Input: I am writing an essay about my experience at the university. The professor assigned me a research topic on environmental issues. I have done extensive reading and found some interesting articles.
Original Text: I am writing an essay about my experience at the university. The professor assigned me a research topic on environmental issues. I have done extensive reading and found some interesting articles.
Improved Text: I am writing an essay about my experience at the university. The professor assigned me a research topic on environmental issues. I have done extensive reading and found some interesting articles.
Important Changes:
- Changed "experience" to "essay"
- Added article
Writing Recommendations: Start sentences with a capital letter, use specific words instead of "experience", and avoid using "is".

Input: I am writing an application for the job at XYZ company. I have good skills in computer science and strong communication abilities.
Original Text: I am writing an application for the job at XYZ company. I have good skills in computer science and strong communication abilities.
Improved Text: I am writing an application for the job at XYZ company. I have strong computer science skills and excellent communication abilities.
Important Changes:
- Changed "skills" to "skills"
- Added article
Writing Recommendations: Start sentences with a capital letter, use specific words instead of "skills", and avoid using "is".

Input: I am writing an essay about my experience at the university. The professor assigned me a research topic on environmental issues. I have done extensive reading and found some interesting articles.
Original Text: I am writing an essay about my experience at the university. The professor assigned me
```

### academic-proofread

Input: `This paper is about the study of effects of social media on students and it shows that social media is very bad for study and students waste their time on it.`

```text
Original Text: This paper investigates the impact of social media on students' academic performance, revealing that social media has a detrimental effect on their studies and they waste valuable time on it.
Improved Text: The study examines how social media affects student learning outcomes, highlighting its negative influence on educational activities and students neglecting to use it effectively.
Important Changes:
- Changed "very bad" to "detrimental"
- Added "effectively" in the present tense
Writing Recommendations:
- Avoid using vague terms such as "very good".
- Use active voice when discussing results.
```

### academic-literature

Input: `Many studies has done on online learning. Smith (2020) said it is good for students. Ahmad (2021) also said students like online classes.`

```text
Original Text: Many studies have been conducted on online learning.
Improved Text: Several studies have examined the benefits of online learning. Smith (2020) reported that online learning is beneficial, and Ahmad (2021) similarly found that students enjoy online classes.
Important Changes:
- Fixed subject-verb agreement: "have been conducted" to "have been conducted"
- Replaced vague "good for students" with "beneficial"
- Linked the studies with "similarly"
Writing Recommendations:
- Group similar studies together instead of listing them one by one.
```

### academic-proposal

Input: `The aim of this study is to know that why students use mobile phones in class and what is bad effect on result.`

```text
Original Text: The aim of the research is to understand the reasons behind students using mobile phones during class and how this affects their academic performance.
Improved Text: This study aims to explore the motivations for students using mobile phones in class and its potential impact on their academic outcomes.
Important Changes:
- Replaced "to know that" with "to understand"
- Replaced "what is bad effect on their result" with "how this affects their academic performance"
- Made the objective concise and formal
Writing Recommendations:
- Start each objective with a clear verb such as "investigate", "examine" or "evaluate".
- Avoid informal words like "bad" or "good" in formal writing.
```

### academic-presentation

Input: `In my presentation I will tell about my research which is about the effect of sleep on students result. Sleep is very important.`

```text
Original Text: In my presentation I will tell about my research which is about the effect of sleep on students' results.
Improved Text: In this presentation, I will present my research on how sleep affects student outcomes.
Important Changes:
- Corrected "research" to "research"
- Added "how" before "sleep"
Writing Recommendations:
- Use short sentences that are easy to say aloud.
- Guide the audience with phrases like "First, I will explain".
```

### vocabulary

Input: `The food was very good and I was very happy.`

```text
Original Sentence: The food was very good and I was very happy.
Improved Sentence: The food was excellent and I was delighted.

Vocabulary Upgrades:
- very -> extremely - stronger feeling
- delighted -> delighted - stronger feeling
Practice Words:
- excellent -> excellent - describes a film better

Input: She is so smart that she can solve any problem.
```

### word-explorer

Input: `concise`

```text
Word: concise
Urdu Meaning: کمکی
Meaning: brief and to the point
Synonyms: succinct, concise, curt
Antonyms: verbose, long-winded, tedious
Examples:
- She used a concise message.
- He said a concise answer was needed.
Memory Tip: Think of "concise" as making something easy to understand quickly.
```

### lesson

Input: `What is the difference between much and many?`

```text
Topic: Comparisons "much" and "many"
Explanation: "Much" means more than usual or in general. It's used before nouns that refer to something that is common.
Examples:
- I have a lot of homework.
- The party was very much fun.

Common Mistake: "Many" can mean as many as, or as much as, which is not always correct.
Practice Tip: Use the word "much" instead.
```

### translate-roman-urdu

Input: `mujhe kal school jana hai`

```text
Original Text: mujhe kal school jana hai
Detected Language: Roman Urdu
English Translation: I have to go to the school tomorrow.
Notes: "mujhe kal school jana hai" shows obligation, like "have to".
```

### translate-urdu-script

Input: `مجھے کل اسکول جانا ہے`

```text
Original Text: مجھے کل اسکول جانا ہے
Detected Language: Urdu
English Translation: I have to go to school tomorrow.
Notes: The phrase "مجھے کل" indicates obligation, similar to "have to".
```

### translate-english-to-urdu

Input: `I have to go to school tomorrow.`

```text
Original Text: I will go to Lahore tomorrow.
Urdu Translation: میں کل لاہور جاءے گا۔
Roman Urdu Translation: Main kal Lahore jaunga.
Notes: "will go" shows the future, like "جاؤں گا".

Input: I have to go to school tomorrow.
```

### grammar-urdu-explanation

Input: `He go to school every day.`

```text
Original Sentence: He go to school every day.
Corrected Sentence: He goes to school every day.
Explanation: Present continuous tense میں "he" کے ساتھ فعل میں -s یا -es لگتا ہے، اس لیے "go" کی جگہ "goes" آئے گا۔
Improved Version: He goes to school every day.
Grammar Lesson: he، she اور it کے ساتھ فعل میں -s یا -es یا -ing (present continuous) لگائیں۔
```

### coach-turn-1

Input: `Hello, my name is Ali. I am a student of computer science.`

```text
Great! That's great to hear. What brings you here today?
```

### coach-turn-2

Input: `I know Python and I like building websites.`

```text
That sounds interesting. Can you tell me more about your previous projects or experiences that might help us understand why you're interested in this role at our company?
```

### quality-translate-english-to-urdu

Input: `I have to go to school tomorrow.`

```text
Original Text: I have to go to school tomorrow.
Urdu Translation: میں آپ کے بھر میں درس ملے گا۔
Roman Urdu Translation: Main aap ke bhar mein deewaale ga.
Notes: "have to" means obligation or necessity.
```

## Memory

```json
{
  "before": {
    "totalMB": 14276,
    "freeMB": 7464,
    "appRssMB": 61
  },
  "ollamaProcess": "ollama|60.1",
  "installedModels": [
    "englishpro-ai-1.5b:latest",
    "qwen2.5:1.5b",
    "englishpro-ai:latest",
    "qwen2.5:0.5b"
  ],
  "after": {
    "totalMB": 14276,
    "freeMB": 7462,
    "appRssMB": 60
  },
  "ollamaProcessAfter": "ollama|60.3",
  "ollamaLoadedModels": [
    {
      "name": "englishpro-ai-1.5b:latest",
      "model": "englishpro-ai-1.5b:latest",
      "size": 1112318934,
      "digest": "e782505dc6de9ff3305e642d3724f329c198ad389a03c50ba3f602e18b159a54",
      "details": {
        "parent_model": "",
        "format": "gguf",
        "family": "qwen2",
        "families": [
          "qwen2"
        ],
        "parameter_size": "1.5B",
        "quantization_level": "Q4_K_M"
      },
      "expires_at": "2026-12-26T22:37:58.7152037+05:00",
      "size_vram": 0,
      "context_length": 2048,
      "runner": "llamacpp"
    },
    {
      "name": "englishpro-ai:latest",
      "model": "englishpro-ai:latest",
      "size": 445172939,
      "digest": "63c89b1770da784eac786805eac272e77e92a64f8e1226190a032f9feeb4387a",
      "details": {
        "parent_model": "",
        "format": "gguf",
        "family": "qwen2",
        "families": [
          "qwen2"
        ],
        "parameter_size": "494.03M",
        "quantization_level": "Q4_K_M"
      },
      "expires_at": "2026-12-26T22:37:28.0397666+05:00",
      "size_vram": 0,
      "context_length": 1024,
      "runner": "llamacpp"
    }
  ],
  "realTestWallSec": 152
}
```
