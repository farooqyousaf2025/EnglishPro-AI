'use strict';

/**
 * Minimal Ollama HTTP client using Node's built-in fetch (no dependencies).
 * Talks only to the local Ollama server configured in config/app.config.json.
 */

class OllamaError extends Error {
  constructor(message, code = 'OLLAMA_ERROR', status = null) {
    super(message);
    this.name = 'OllamaError';
    this.code = code;
    this.status = status;
  }
}

function createOllamaClient(cfg) {
  const baseUrl = cfg.url;

  async function request(pathname, { method = 'GET', body, timeoutMs = 10000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(baseUrl + pathname, {
        method,
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const raw = await res.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { raw };
      }
      if (!res.ok) {
        const msg =
          data && data.error ? data.error : `Ollama returned HTTP ${res.status}`;
        throw new OllamaError(msg, 'OLLAMA_HTTP', res.status);
      }
      return data;
    } catch (err) {
      if (err instanceof OllamaError) throw err;
      if (err && err.name === 'AbortError') {
        throw new OllamaError(
          'The request to Ollama timed out. The model may be too slow for this input.',
          'OLLAMA_TIMEOUT'
        );
      }
      throw new OllamaError(
        `Cannot reach Ollama at ${baseUrl}. Start Ollama (or run scripts/setup-ollama.ps1).`,
        'OLLAMA_UNREACHABLE'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function listModels() {
    const data = await request('/api/tags', { timeoutMs: 5000 });
    return (data.models || []).map((m) => ({
      name: m.name,
      size: m.size,
      modifiedAt: m.modified_at,
    }));
  }

  async function showModel(name) {
    return request('/api/show', { method: 'POST', body: { name }, timeoutMs: 8000 });
  }

  async function status(requiredModel = cfg.model) {
    try {
      const models = await listModels();
      const installed = models.some(
        (m) => m.name === requiredModel || m.name === `${requiredModel}:latest`
      );
      return {
        reachable: true,
        url: baseUrl,
        models: models.map((m) => m.name),
        requiredModel,
        modelInstalled: installed,
      };
    } catch (err) {
      return {
        reachable: false,
        url: baseUrl,
        models: [],
        requiredModel,
        modelInstalled: false,
        error: err.message,
      };
    }
  }

  async function chat({ model = cfg.model, messages, numPredict, numCtx }) {
    const body = {
      model,
      messages,
      stream: false,
      keep_alive: cfg.keepAlive,
      options: {
        num_ctx: numCtx || cfg.numCtx,
        temperature: cfg.temperature,
        top_p: cfg.topP,
        num_predict: numPredict || cfg.numPredict,
      },
    };
    const started = Date.now();
    const data = await request('/api/chat', {
      method: 'POST',
      body,
      timeoutMs: cfg.timeoutMs,
    });
    const durationMs = data.total_duration
      ? Math.round(data.total_duration / 1e6)
      : Date.now() - started;
    const evalCount = data.eval_count || 0;
    const evalDurationSec = data.eval_duration ? data.eval_duration / 1e9 : 0;
    return {
      content: String((data.message && data.message.content) || '').trim(),
      meta: {
        model,
        durationMs,
        loadDurationMs: data.load_duration ? Math.round(data.load_duration / 1e6) : 0,
        promptEvalCount: data.prompt_eval_count || 0,
        evalCount,
        tokensPerSec: evalDurationSec > 0 ? Number((evalCount / evalDurationSec).toFixed(1)) : 0,
        doneReason: data.done_reason || null,
      },
    };
  }

  return { request, listModels, showModel, status, chat };
}

module.exports = { createOllamaClient, OllamaError };
