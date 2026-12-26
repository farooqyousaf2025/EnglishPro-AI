'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

/**
 * Load application configuration from config/app.config.json.
 * Environment variables / overrides take precedence over the file:
 *   ENGLISH_LLM_PORT, ENGLISH_LLM_URL, ENGLISH_LLM_MODEL, ENGLISH_LLM_STORAGE_DIR
 */
function loadConfig(overrides = {}) {
  const file = path.join(ROOT, 'config', 'app.config.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));

  const ollamaUrl = overrides.ollamaUrl || process.env.ENGLISH_LLM_URL || raw.ollama.url;
  const storageSetting =
    overrides.storageDir || process.env.ENGLISH_LLM_STORAGE_DIR || raw.storage.dir;

  return {
    appName: raw.appName,
    port: Number(
      overrides.port !== undefined
        ? overrides.port
        : process.env.ENGLISH_LLM_PORT || raw.port
    ),
    host: overrides.host || process.env.ENGLISH_LLM_HOST || raw.host,
    ollama: {
      ...raw.ollama,
      url: String(ollamaUrl).replace(/\/+$/, ''),
      model: overrides.ollamaModel || process.env.ENGLISH_LLM_MODEL || raw.ollama.model,
    },
    storage: {
      ...raw.storage,
      dir: storageSetting,
    },
    storageDir: path.resolve(ROOT, storageSetting),
    promptsDir: path.join(ROOT, 'prompts'),
    dataDir: path.join(ROOT, 'data'),
    publicDir: path.join(ROOT, 'public'),
    rootDir: ROOT,
  };
}

module.exports = { loadConfig, ROOT };
