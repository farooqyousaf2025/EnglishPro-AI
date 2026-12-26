'use strict';

const fs = require('node:fs');
const path = require('node:path');
const prompts = require('./prompts');

/**
 * English Speaking Coach (text chat): scenario data and message assembly.
 */

const scenarioCache = new Map();

function loadScenarios(dataDir) {
  if (scenarioCache.has(dataDir)) return scenarioCache.get(dataDir);
  const raw = JSON.parse(fs.readFileSync(path.join(dataDir, 'scenarios.json'), 'utf8'));
  const list = Array.isArray(raw.scenarios) ? raw.scenarios : [];
  scenarioCache.set(dataDir, list);
  return list;
}

function listScenarios(dataDir) {
  return loadScenarios(dataDir).map((s) => ({
    id: s.id,
    title: s.title,
    level: s.level,
    role: s.role,
    description: s.description,
    goal: s.goal,
    opening: s.opening,
  }));
}

function getScenario(dataDir, id) {
  return loadScenarios(dataDir).find((s) => s.id === id) || null;
}

/** Build chat messages for the next coach reply. `history` excludes the new user message. */
function buildCoachMessages(config, scenario, history, text) {
  const base = prompts.readPrompt(config.promptsDir, 'coach-system.txt');
  const system = [
    base,
    '',
    `Scenario: ${scenario.title}`,
    `Your role: ${scenario.role}`,
    `Learner level: ${scenario.level}`,
    `Learner goal: ${scenario.goal}`,
    'Stay in role and keep the conversation going.',
  ].join('\n');

  const trimmed = history.slice(-8).map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 400),
  }));

  return [
    { role: 'system', content: system },
    ...trimmed,
    { role: 'user', content: text },
  ];
}

module.exports = { listScenarios, getScenario, buildCoachMessages };
