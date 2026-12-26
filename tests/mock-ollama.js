'use strict';

/**
 * Tiny mock Ollama server for offline integration tests.
 * Implements /api/tags, /api/show, /api/chat and /api/ps with canned responses.
 */

const http = require('node:http');

const DEFAULT_MODELS = [
  'englishpro-ai:latest',
  'englishpro-ai-1.5b:latest',
  'qwen2.5:0.5b',
  'qwen2.5:1.5b',
];

function detectTask(userContent, systemContent) {
  if (/english speaking coach/i.test(systemContent)) return 'coach';
  if (userContent.includes('Task: Correct the grammar')) return 'grammar';
  if (userContent.includes('Task: Improve the clarity')) return 'sentence';
  if (userContent.includes("Task: Improve the user's text")) return 'writing';
  if (userContent.includes('literature review text')) return 'academic-literature';
  if (userContent.includes('research proposal text')) return 'academic-proposal';
  if (userContent.includes('conference presentation or thesis defence')) return 'academic-presentation';
  if (userContent.includes("Task: Improve the user's academic")) return 'academic';
  if (userContent.includes("Task: Translate the user's text into English")) return 'translate-to-english';
  if (userContent.includes("Task: Translate the user's English text into Urdu")) return 'translate-to-urdu';
  if (userContent.includes('Task: Improve the vocabulary')) return 'vocabulary';
  if (userContent.includes('Task: Explain the English word')) return 'word';
  if (userContent.includes('Task: Teach the grammar point')) return 'lesson';
  return 'unknown';
}

function cannedResponse(task, input) {
  switch (task) {
    case 'grammar':
      return [
        `Original Sentence: ${input}`,
        'Corrected Sentence: She goes to school every day.',
        'Explanation: Use "goes" with she in the present simple.',
        'Improved Version: She attends school every day.',
        'Grammar Lesson: Add -s or -es to the verb with he, she and it.',
      ].join('\n');
    case 'sentence':
      return [
        `Original Sentence: ${input}`,
        'Corrected Sentence: I want you to send me the file quickly.',
        'Explanation: No grammar error.',
        'Improved Version: Please send me the file as soon as possible.',
        'Grammar Lesson: Use "want + person + to + verb".',
      ].join('\n');
    case 'writing':
      return [
        `Original Text: ${input}`,
        'Improved Text: I am writing to apply for the job. I have strong computer skills.',
        'Important Changes:\n- Fixed verb form\n- Added article\n- Improved word choice',
        'Writing Recommendations:\n- Capitalize sentences.\n- Use specific words.',
      ].join('\n');
    case 'academic':
      return [
        `Original Text: ${input}`,
        'Improved Text: The results demonstrate that the proposed method is highly effective and outperforms existing approaches.',
        'Important Changes:\n- Used precise academic vocabulary\n- Removed vague words\n- Improved tone',
        'Writing Recommendations:\n- Avoid vague words.\n- Report findings clearly.',
      ].join('\n');
    case 'academic-literature':
      return [
        `Original Text: ${input}`,
        'Improved Text: Several studies have examined online learning. Smith (2020) reported positive outcomes, and Ahmad (2021) similarly found that students value online learning.',
        'Important Changes:\n- Fixed subject-verb agreement\n- Replaced vague words\n- Linked the studies',
        'Writing Recommendations:\n- Group similar studies together.\n- Use reporting verbs.',
      ].join('\n');
    case 'academic-proposal':
      return [
        `Original Text: ${input}`,
        'Improved Text: This study aims to investigate why students use mobile phones in class and how this affects their academic performance.',
        'Important Changes:\n- Replaced informal wording\n- Made the objective concise\n- Used formal vocabulary',
        'Writing Recommendations:\n- Start objectives with clear verbs.\n- Avoid informal words.',
      ].join('\n');
    case 'academic-presentation':
      return [
        `Original Text: ${input}`,
        'Improved Text: In this presentation, I will present my research on the effects of sleep on students\' academic performance. Sleep appears to play a crucial role in learning.',
        'Important Changes:\n- Replaced informal phrase\n- Corrected possessive form\n- Used precise vocabulary',
        'Writing Recommendations:\n- Use short sentences.\n- Signpost each section.',
      ].join('\n');
    case 'translate-to-english':
      return [
        `Original Text: ${input}`,
        'Detected Language: Roman Urdu',
        'English Translation: I have to go to school tomorrow.',
        'Notes: "jana hai" shows obligation.',
      ].join('\n');
    case 'translate-to-urdu':
      return [
        `Original Text: ${input}`,
        'Urdu Translation: مجھے کل اسکول جانا ہے۔',
        'Roman Urdu Translation: Mujhe kal school jana hai.',
        'Notes: "have to" shows obligation.',
      ].join('\n');
    case 'vocabulary':
      return [
        `Original Sentence: ${input}`,
        'Improved Sentence: The meal was delicious and I was delighted.',
        'Vocabulary Upgrades:\n- good -> delicious - describes food better\n- happy -> delighted - stronger feeling',
        'Practice Words:\n- delicious - tastes very good\n- delighted - very pleased',
      ].join('\n');
    case 'word':
      return [
        'Word: concise',
        'Urdu Meaning: مختصر اور جامع',
        'Meaning: giving a lot of information clearly in few words',
        'Synonyms: brief, succinct, compact',
        'Antonyms: lengthy, wordy',
        'Examples:\n- Please write a concise summary.\n- Her answer was clear and concise.',
        'Memory Tip: Think of "concise" as cutting extra words away.',
      ].join('\n');
    case 'lesson':
      return [
        'Topic: Present simple',
        'Explanation: Use the present simple for habits and facts.',
        'Examples:\n- She goes to school.\n- They play cricket.',
        'Common Mistake: Forgetting -s with he, she and it.',
        'Practice Tip: Write three sentences about your daily routine.',
      ].join('\n');
    case 'coach':
      return [
        `Thank you, that is a clear answer. Could you tell me more about "${String(input).slice(0, 40)}"?`,
        'Tip: Use "I am" instead of "I is".',
      ].join('\n');
    default:
      return 'I could not understand the task.';
  }
}

function createMockOllama() {
  const requests = [];
  const state = {
    failChat: false,
    delayMs: 0,
    models: [...DEFAULT_MODELS],
    ps: [],
  };

  const server = http.createServer((req, res) => {
    const send = (status, payload) => {
      const body = JSON.stringify(payload);
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(body);
    };

    if (req.method === 'GET' && req.url === '/api/tags') {
      return send(200, {
        models: state.models.map((name) => ({
          name,
          size: 397000000,
          modified_at: new Date().toISOString(),
        })),
      });
    }

    if (req.method === 'POST' && req.url === '/api/show') {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => send(200, { modelfile: 'FROM qwen2.5:0.5b' }));
      return;
    }

    if (req.method === 'GET' && req.url === '/api/ps') {
      return send(200, { models: state.ps });
    }

    if (req.method === 'POST' && req.url === '/api/chat') {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        let body = {};
        try {
          body = JSON.parse(raw);
        } catch {
          return send(400, { error: 'invalid json' });
        }
        const messages = body.messages || [];
        const system = (messages.find((m) => m.role === 'system') || {}).content || '';
        const userMessages = messages.filter((m) => m.role === 'user');
        const lastUser = userMessages.length ? userMessages[userMessages.length - 1].content : '';
        const inputIdx = lastUser.lastIndexOf('Input: ');
        const input = inputIdx >= 0 ? lastUser.slice(inputIdx + 7) : lastUser;
        const task = detectTask(lastUser, system);
        requests.push({ body, system, user: lastUser, task, input });

        if (state.failChat) return send(500, { error: 'mock failure' });
        const reply = () => {
          const content = cannedResponse(task, input);
          send(200, {
            model: body.model,
            message: { role: 'assistant', content },
            done: true,
            done_reason: 'stop',
            total_duration: 1_250_000_000,
            load_duration: 50_000_000,
            prompt_eval_count: 123,
            eval_count: 45,
            eval_duration: 1_000_000_000,
          });
        };
        if (state.delayMs > 0) setTimeout(reply, state.delayMs);
        else reply();
      });
      return;
    }

    send(404, { error: 'not found' });
  });

  return {
    server,
    requests,
    state,
    start() {
      return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          const { port } = server.address();
          resolve(`http://127.0.0.1:${port}`);
        });
      });
    },
    stop() {
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

module.exports = { createMockOllama, DEFAULT_MODELS };
