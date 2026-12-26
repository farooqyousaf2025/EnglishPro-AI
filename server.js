'use strict';

/**
 * EnglishPro AI - local AI English learning assistant.
 * Entry point: node server.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { startServer } = require('./src/app');

async function main() {
  const app = await startServer();
  const { config, ollama } = app;
  const url = `http://${config.host}:${config.port}`;
  const profiles = config.ollama.profiles || {};

  console.log('==============================================');
  console.log(` ${config.appName}`);
  console.log(` Local URL : ${url}`);
  console.log(` Ollama    : ${config.ollama.url}`);
  for (const [id, p] of Object.entries(profiles)) {
    console.log(` Profile   : ${id} -> ${p.model} (${p.baseModel}, num_ctx ${p.numCtx})`);
  }
  console.log(` Storage   : ${config.storageDir}`);
  console.log('==============================================');

  const status = await ollama.status(config.ollama.model);
  const installed = Object.entries(profiles).filter(([, p]) =>
    status.reachable && (status.models.includes(p.model) || status.models.includes(p.model + ':latest'))
  );
  if (!status.reachable) {
    console.log('[warn] Ollama is not reachable. Practice, vocabulary, history and quiz still work offline.');
    console.log('[warn] Start Ollama or run: powershell -ExecutionPolicy Bypass -File scripts\\setup-ollama.ps1');
  } else if (!installed.length) {
    console.log(`[warn] None of the EnglishPro AI models are installed yet (${Object.values(profiles).map((p) => p.model).join(', ')}).`);
    console.log('[warn] Run: powershell -ExecutionPolicy Bypass -File scripts\\setup-ollama.ps1');
  } else {
    console.log(`[ok] Ollama is ready. EnglishPro AI models installed: ${installed.map(([, p]) => p.model).join(', ')}`);
    const missing = Object.entries(profiles).filter(([, p]) => !installed.some(([id]) => profiles[id] === p));
    if (missing.length) {
      console.log(`[info] Optional profile(s) not installed: ${missing.map(([id]) => id).join(', ')} (run setup-ollama.ps1 -Quality to add the 1.5B profile).`);
    }
  }

  const logDir = path.join(config.rootDir, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  fs.appendFileSync(
    path.join(logDir, 'server.log'),
    `${new Date().toISOString()} started on ${url} (profiles: ${Object.values(profiles).map((p) => p.model).join(', ')}, ollama: ${status.reachable ? 'up' : 'down'}, installed: ${installed.map(([, p]) => p.model).join(', ') || 'none'})\n`,
    'utf8'
  );
}

main().catch((err) => {
  console.error('Failed to start EnglishPro AI:', err.message);
  process.exit(1);
});
