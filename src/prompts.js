'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Feature registry and prompt assembly.
 * Prompt text files live in prompts/ so they can be edited without touching code.
 */

const ACADEMIC_TASKS = [
  { id: 'proofread', label: 'Proofreading & improvement', promptFile: 'academic-writing.txt', urduPromptFile: 'academic-writing-urdu.txt' },
  { id: 'literature', label: 'Literature review language', promptFile: 'academic-literature-review.txt', urduPromptFile: 'academic-literature-review-urdu.txt' },
  { id: 'proposal', label: 'Research proposal language', promptFile: 'academic-research-proposal.txt', urduPromptFile: 'academic-research-proposal-urdu.txt' },
  { id: 'presentation', label: 'Presentation & thesis defence', promptFile: 'academic-presentation.txt', urduPromptFile: 'academic-presentation-urdu.txt' },
];

const FEATURES = [
  {
    id: 'grammar',
    label: 'Grammar Correction',
    icon: '✏️',
    description: 'Fix grammar mistakes with a clear explanation and lesson.',
    promptFile: 'grammar-correction.txt',
    urduPromptFile: 'grammar-correction-urdu.txt',
    placeholder: 'Type an English sentence with mistakes, e.g. "She go to school every day."',
    actionLabel: 'Check Grammar',
    explainOption: true,
    maxInputChars: 1800,
    maxOutput: 256,
    saveHistory: true,
  },
  {
    id: 'sentence',
    label: 'Sentence Improvement',
    icon: '✨',
    description: 'Correct and restructure sentences for clarity and fluency.',
    promptFile: 'sentence-improvement.txt',
    urduPromptFile: 'sentence-improvement-urdu.txt',
    placeholder: 'Write a sentence you want to make clearer and more natural...',
    actionLabel: 'Improve Sentence',
    explainOption: true,
    maxInputChars: 1800,
    maxOutput: 300,
    saveHistory: true,
  },
  {
    id: 'writing',
    label: 'Writing Assistant',
    icon: '📝',
    description: 'Improve emails, letters, applications, reports and paragraphs.',
    promptFile: 'writing-improvement.txt',
    urduPromptFile: 'writing-improvement-urdu.txt',
    placeholder: 'Paste an email, letter, application, report or paragraph...',
    actionLabel: 'Improve Writing',
    explainOption: true,
    maxInputChars: 1200,
    maxOutput: 384,
    saveHistory: true,
  },
  {
    id: 'academic',
    label: 'Academic Writing',
    icon: '🎓',
    description: 'Academic proofreading, literature reviews, proposals and presentation language.',
    promptFile: 'academic-writing.txt',
    academicTasks: ACADEMIC_TASKS.map(({ id, label }) => ({ id, label })),
    placeholder: 'Paste academic text: abstract, thesis section, research proposal...',
    actionLabel: 'Improve Academic Text',
    explainOption: true,
    maxInputChars: 1200,
    maxOutput: 384,
    saveHistory: true,
  },
  {
    id: 'translate',
    label: 'Urdu ↔ English',
    icon: '🌐',
    description: 'Translate Urdu or Roman Urdu into English, or English into Urdu.',
    promptFile: null,
    placeholder: 'Urdu ya Roman Urdu likhein, misal: "mujhe kal school jana hai"',
    actionLabel: 'Translate to English',
    explainOption: false,
    maxInputChars: 1200,
    maxOutput: 320,
    saveHistory: true,
  },
  {
    id: 'vocabulary',
    label: 'Vocabulary Upgrade',
    icon: '📚',
    description: 'Replace weak words with precise, natural vocabulary.',
    promptFile: 'vocabulary.txt',
    placeholder: 'Write a sentence to upgrade its vocabulary...',
    actionLabel: 'Upgrade Vocabulary',
    explainOption: false,
    maxInputChars: 1800,
    maxOutput: 320,
    saveHistory: true,
  },
  {
    id: 'word',
    label: 'Word Explorer',
    icon: '🔍',
    description: 'Get meaning, Urdu translation, synonyms, antonyms and examples for any word.',
    promptFile: 'word-details.txt',
    placeholder: 'Type an English word or phrase, e.g. "concise"',
    actionLabel: 'Explain Word',
    explainOption: false,
    maxInputChars: 120,
    maxOutput: 320,
    saveHistory: true,
  },
  {
    id: 'lesson',
    label: 'Grammar Lesson',
    icon: '🧠',
    description: 'Ask any English grammar question and learn it step by step.',
    promptFile: 'grammar-lesson.txt',
    urduPromptFile: 'grammar-lesson-urdu.txt',
    placeholder: 'Ask a grammar question, e.g. "When do we use present perfect?"',
    actionLabel: 'Teach Me',
    explainOption: true,
    maxInputChars: 1000,
    maxOutput: 320,
    saveHistory: true,
  },
];

const FEATURE_MAP = new Map(FEATURES.map((f) => [f.id, f]));

function publicFeatures() {
  return FEATURES.map((f) => {
    const { promptFile, urduPromptFile, ...rest } = f;
    return rest;
  });
}

function getFeature(id) {
  return FEATURE_MAP.get(id) || null;
}

function readPrompt(promptsDir, name) {
  return fs.readFileSync(path.join(promptsDir, name), 'utf8').trim();
}

function resolveTranslationPrompt(options) {
  return options && options.direction === 'to-urdu'
    ? 'english-to-urdu.txt'
    : 'urdu-translation.txt';
}

function resolveAcademicTask(options) {
  const requested = options && options.academicTask;
  return ACADEMIC_TASKS.find((t) => t.id === requested) || ACADEMIC_TASKS[0];
}

const URDU_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** True when the text contains Urdu/Arabic-script characters. */
function hasUrduScript(text) {
  return URDU_SCRIPT_RE.test(String(text || ''));
}

/**
 * The 0.5B fast model cannot reliably read or write Urdu script, and small models
 * ignore "explain in Urdu" instructions unless the task prompt itself is in Urdu.
 * Requests that need Urdu output/understanding should use the quality profile when
 * it is installed.
 */
function needsQualityModel(featureId, text, options = {}) {
  const feature = getFeature(featureId);
  if (!feature) return false;
  if (options.explainInUrdu && feature.explainOption) return true;
  if (hasUrduScript(text)) return true;
  return false;
}

function resolvePromptFile(feature, options, explainInUrdu) {
  if (feature.id === 'translate') return resolveTranslationPrompt(options);
  if (feature.id === 'academic') {
    const task = resolveAcademicTask(options);
    return explainInUrdu && task.urduPromptFile ? task.urduPromptFile : task.promptFile;
  }
  return explainInUrdu && feature.urduPromptFile ? feature.urduPromptFile : feature.promptFile;
}

/**
 * Build the chat messages sent to Ollama for a feature request.
 */
function buildMessages(config, featureId, text, options = {}) {
  const feature = getFeature(featureId);
  if (!feature) throw new Error(`Unknown feature: ${featureId}`);

  let system = readPrompt(config.promptsDir, 'system-prompt.txt');

  const explainInUrdu = Boolean(options.explainInUrdu) && feature.explainOption;
  if (explainInUrdu) {
    system +=
      '\n- Write the Explanation and Grammar Lesson (or Notes) fields in simple Urdu script. Keep the format labels and English examples in English.';
  }

  const task = readPrompt(config.promptsDir, resolvePromptFile(feature, options, explainInUrdu));
  const user = `${task}\n\nInput: ${text}`;
  return {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    explainInUrdu,
  };
}

module.exports = {
  FEATURES,
  ACADEMIC_TASKS,
  publicFeatures,
  getFeature,
  buildMessages,
  readPrompt,
  resolveAcademicTask,
  hasUrduScript,
  needsQualityModel,
};
