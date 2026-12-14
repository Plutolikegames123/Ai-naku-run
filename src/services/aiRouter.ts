import { MODEL_CATALOG } from '../data/models';
import { ApiKeys, ModelOption, StudioSettings } from '../types/studio';

declare global {
  interface Window {
    puter?: {
      ai?: {
        chat: (
          prompt: string | Array<{ role: string; content: string }>,
          options?: { model?: string; stream?: boolean }
        ) => Promise<AsyncIterable<{ text?: string; choices?: { delta?: { content?: string } }[] }> | { message?: { content?: string }; text?: string }>;
      };
    };
  }
}

export interface StreamChatParams {
  modelOption: ModelOption;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  settings: StudioSettings;
  apiKeys: ApiKeys;
  signal?: AbortSignal;
  onToken: (chunk: string) => void;
  onDone: (fullText: string) => void;
  onError: (err: Error) => void;
  onFailoverModel?: (nextModel: ModelOption, reason: string) => void;
}

let puterLoadPromise: Promise<void> | null = null;

export function loadPuterSdk(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.puter?.ai?.chat) return Promise.resolve();
  if (puterLoadPromise) return puterLoadPromise;

  puterLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-puter-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Puter.js SDK')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://js.puter.com/v2/';
    script.async = true;
    script.dataset.puterSdk = 'true';
    script.onload = () => {
      if (window.puter?.ai?.chat) {
        resolve();
      } else {
        reject(new Error('Puter.js loaded without puter.ai.chat'));
      }
    };
    script.onerror = () => {
      puterLoadPromise = null;
      reject(new Error('Failed to load Puter.js from https://js.puter.com/v2/'));
    };
    document.head.appendChild(script);
  });

  return puterLoadPromise;
}

export interface OllamaScanResult {
  online: boolean;
  models: string[];
  error?: string;
}

export async function scanOllamaModels(ollamaUrl: string): Promise<OllamaScanResult> {
  const cleanBase = ollamaUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${cleanBase}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { online: false, models: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { models?: { name: string }[] };
    const names = (data.models || []).map((m) => m.name);
    return { online: true, models: names };
  } catch (err) {
    clearTimeout(timer);
    return {
      online: false,
      models: [],
      error: err instanceof Error ? err.message : 'Ollama unreachable',
    };
  }
}

export interface WebLLMStatus {
  supported: boolean;
  loading: boolean;
  progress: number;
  progressText: string;
  loadedModelId: string | null;
  downloadedModels: string[];
  error: string | null;
}

type WebLLMListener = (status: WebLLMStatus) => void;

class WebLLMManager {
  private engine: any = null;
  private listeners = new Set<WebLLMListener>();
  private status: WebLLMStatus = {
    supported: typeof navigator !== 'undefined' && 'gpu' in navigator,
    loading: false,
    progress: 0,
    progressText: '',
    loadedModelId: null,
    downloadedModels: this.readCachedModels(),
    error: null,
  };

  private readCachedModels(): string[] {
    try {
      const raw = localStorage.getItem('neon_studio_webllm_cached');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private saveCachedModel(id: string) {
    if (!this.status.downloadedModels.includes(id)) {
      const updated = [...this.status.downloadedModels, id];
      this.status = { ...this.status, downloadedModels: updated };
      try {
        localStorage.setItem('neon_studio_webllm_cached', JSON.stringify(updated));
      } catch {}
    }
  }

  public getStatus(): WebLLMStatus {
    return this.status;
  }

  public subscribe(fn: WebLLMListener): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  private emit(patch: Partial<WebLLMStatus>) {
    this.status = { ...this.status, ...patch };
    for (const fn of this.listeners) fn(this.status);
  }

  public async loadModel(modelId: string): Promise<any> {
    if (this.engine && (this.status.loadedModelId === modelId || this.status.loadedModelId === modelId.replace('-q4f16_1-MLC', '-q4f32_1-MLC'))) {
      return this.engine;
    }
    if (!this.status.supported) {
      throw new Error('WebGPU is not supported in this browser. Use Chrome/Edge 113+ with hardware acceleration, or switch to Ollama / Pollinations Free.');
    }

    this.emit({
      loading: true,
      progress: 1,
      progressText: `Checking WebGPU hardware capabilities...`,
      error: null,
    });

    try {
      const gpu = (navigator as unknown as { gpu?: { requestAdapter: () => Promise<{ features?: { has: (f: string) => boolean } } | null> } }).gpu;
      const adapter = gpu ? await gpu.requestAdapter() : null;
      if (!adapter) {
        throw new Error('No WebGPU GPU adapter found on this device. Enable hardware acceleration in browser flags or use Ollama / Online Free AI.');
      }

      const supportsF16 = Boolean(adapter.features?.has('shader-f16'));
      const resolvedModelId =
        !supportsF16 && modelId.includes('-q4f16_1-MLC')
          ? modelId.replace('-q4f16_1-MLC', '-q4f32_1-MLC')
          : modelId;

      this.emit({
        loading: true,
        progress: 3,
        progressText: `Loading WebLLM runtime for ${resolvedModelId}...`,
      });

      const webllmUrl: string = 'https://esm.run/@mlc-ai/web-llm';
      const webllm = await import(/* @vite-ignore */ webllmUrl);
      const engine = await webllm.CreateMLCEngine(resolvedModelId, {
        initProgressCallback: (report: { progress: number; text: string }) => {
          const pct = Math.max(3, Math.min(100, Math.round((report.progress || 0) * 100)));
          this.emit({
            loading: true,
            progress: pct,
            progressText: report.text || `Downloading weights (${pct}%)...`,
          });
        },
      });
      this.engine = engine;
      this.saveCachedModel(modelId);
      this.emit({
        loading: false,
        progress: 100,
        progressText: `Model ready offline (${resolvedModelId})`,
        loadedModelId: modelId,
      });
      return engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize WebLLM';
      this.emit({ loading: false, error: msg });
      throw err;
    }
  }
}

export const webllmManager = new WebLLMManager();

async function streamOpenAICompatible(
  url: string,
  apiKey: string,
  model: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  extraHeaders: Record<string, string>,
  onToken: (t: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Provider error (${res.status}): ${errText.slice(0, 220) || res.statusText}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Readable stream unavailable');

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta.length > 0) {
          fullText += delta;
          onToken(delta);
        }
      } catch {
        // ignore partial SSE JSON
      }
    }
  }

  return fullText;
}

async function runSingleProvider(
  modelOption: ModelOption,
  messages: { role: 'user' | 'assistant'; content: string }[],
  systemInstruction: string,
  settings: StudioSettings,
  apiKeys: ApiKeys,
  onToken: (t: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const fullMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemInstruction },
    ...messages,
  ];

  switch (modelOption.provider) {
    case 'pollinations': {
      // Zero-key, zero-login, CORS-friendly anonymous public endpoint
      const res = await fetch('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai-fast',
          messages: fullMessages,
          stream: true,
          seed: Math.floor(Math.random() * 1000000),
        }),
        signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Pollinations error (${res.status}): ${errText.slice(0, 220) || res.statusText}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
        const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        const txt = data?.choices?.[0]?.message?.content || '';
        if (txt) onToken(txt);
        return txt;
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Pollinations stream unavailable');
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length > 0) {
              fullText += delta;
              onToken(delta);
            }
          } catch {
            // ignore split JSON chunk
          }
        }
      }

      if (!fullText.trim()) {
        throw new Error('Empty response from Pollinations AI');
      }
      return fullText;
    }

    case 'puter': {
      await loadPuterSdk();
      if (!window.puter?.ai?.chat) {
        throw new Error('Puter.js AI service unavailable');
      }
      const resp = await window.puter.ai.chat(fullMessages, {
        model: modelOption.id,
        stream: true,
      });

      let fullText = '';
      if (resp && Symbol.asyncIterator in (resp as object)) {
        for await (const part of resp as AsyncIterable<{ text?: string; choices?: { delta?: { content?: string } }[] }>) {
          if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
          const token = part?.text ?? part?.choices?.[0]?.delta?.content ?? '';
          if (token) {
            fullText += token;
            onToken(token);
          }
        }
      } else {
        const single = resp as { message?: { content?: string }; text?: string };
        const txt = single?.text || single?.message?.content || '';
        fullText = txt;
        if (txt) onToken(txt);
      }

      if (!fullText.trim()) {
        throw new Error(`Empty response from Puter.js (${modelOption.id})`);
      }
      return fullText;
    }

    case 'openrouter': {
      if (!apiKeys.openrouter.trim()) {
        throw new Error('OpenRouter API key missing. Add it in API Key Manager or switch to Pollinations Free (GPT-6 Luna).');
      }
      return streamOpenAICompatible(
        'https://openrouter.ai/api/v1/chat/completions',
        apiKeys.openrouter.trim(),
        modelOption.id,
        fullMessages,
        {
          'HTTP-Referer': window.location.origin,
          'X-Title': 'NEON Studio',
        },
        onToken,
        signal
      );
    }

    case 'groq': {
      if (!apiKeys.groq.trim()) {
        throw new Error('Groq API key missing. Add it in API Key Manager.');
      }
      return streamOpenAICompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        apiKeys.groq.trim(),
        modelOption.id,
        fullMessages,
        {},
        onToken,
        signal
      );
    }

    case 'cerebras': {
      if (!apiKeys.cerebras.trim()) {
        throw new Error('Cerebras API key missing. Add it in API Key Manager.');
      }
      return streamOpenAICompatible(
        'https://api.cerebras.ai/v1/chat/completions',
        apiKeys.cerebras.trim(),
        modelOption.id,
        fullMessages,
        {},
        onToken,
        signal
      );
    }

    case 'gemini': {
      const userGeminiKey = apiKeys.gemini.trim();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (userGeminiKey) {
        headers['x-gemini-key'] = userGeminiKey;
      }

      const res = await fetch('/api/gemini/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: modelOption.id,
          messages,
          systemInstruction,
        }),
        signal,
      }).catch(() => null);

      // Static hosting fallback (e.g. GitHub Pages) when Express backend isn't running
      if ((!res || res.status === 404 || res.status === 405) && userGeminiKey) {
        const restUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelOption.id
        )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(userGeminiKey)}`;
        const restBody: Record<string, unknown> = {
          contents: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
        };
        if (systemInstruction) {
          restBody.systemInstruction = { parts: [{ text: systemInstruction }] };
        }
        const restRes = await fetch(restUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(restBody),
          signal,
        });
        if (!restRes.ok) {
          const errTxt = await restRes.text().catch(() => restRes.statusText);
          throw new Error(`Gemini REST error (${restRes.status}): ${errTxt.slice(0, 200)}`);
        }
        const restReader = restRes.body?.getReader();
        if (!restReader) throw new Error('Gemini stream unavailable');
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';
        while (true) {
          const { value, done } = await restReader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            try {
              const parsed = JSON.parse(payload);
              const tok = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
              if (tok) {
                fullText += tok;
                onToken(tok);
              }
            } catch {
              // ignore split JSON chunks
            }
          }
        }
        return fullText;
      }

      if (!res) {
        throw new Error('Backend Gemini proxy unreachable. Add a personal Gemini key in API Key Manager or switch to Pollinations Free (GPT-6 Luna).');
      }

      if (!res.ok) {
        const payload = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(payload.error || `Gemini error (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Gemini stream unavailable');
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          try {
            const data = JSON.parse(payload);
            if (data.error) throw new Error(data.error);
            if (data.text) {
              fullText += data.text;
              onToken(data.text);
            }
          } catch (e) {
            if (e instanceof Error && e.message && !payload.endsWith('}')) {
              // ignore split chunk
            } else if (e instanceof Error && payload.includes('"error"')) {
              throw e;
            }
          }
        }
      }
      return fullText;
    }

    case 'ollama': {
      const cleanBase = settings.ollamaUrl.replace(/\/+$/, '');
      let targetModel = modelOption.id;
      try {
        const tagsRes = await scanOllamaModels(cleanBase);
        if (tagsRes.online && tagsRes.models.length > 0) {
          const exact = tagsRes.models.find((m) => m === modelOption.id);
          const prefixMatch = tagsRes.models.find((m) =>
            m.startsWith(modelOption.id.split(':')[0])
          );
          if (!exact && prefixMatch) {
            targetModel = prefixMatch;
          }
        }
      } catch {
        // continue with requested model ID
      }

      const res = await fetch(`${cleanBase}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          messages: fullMessages,
          stream: true,
        }),
        signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Ollama error (${res.status}): ${errBody || res.statusText}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Ollama stream unavailable');
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const parsed = JSON.parse(line);
            const tok = parsed?.message?.content;
            if (tok) {
              fullText += tok;
              onToken(tok);
            }
          } catch {
            // ignore
          }
        }
      }
      return fullText;
    }

    case 'webllm': {
      const engine = await webllmManager.loadModel(modelOption.id);
      const chunks = await engine.chat.completions.create({
        messages: fullMessages,
        stream: true,
      });
      let fullText = '';
      for await (const chunk of chunks) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const tok = chunk?.choices?.[0]?.delta?.content || '';
        if (tok) {
          fullText += tok;
          onToken(tok);
        }
      }
      return fullText;
    }
  }
}

export async function streamChat({
  modelOption,
  messages,
  systemInstruction,
  settings,
  apiKeys,
  signal,
  onToken,
  onDone,
  onError,
  onFailoverModel,
}: StreamChatParams): Promise<void> {
  const candidates: ModelOption[] = [modelOption];

  if (settings.autoFailover) {
    const fallbackOrder = [
      'pollinations-openai-fast',
      'gemini-2.5-flash',
      'qwen2.5-coder:14b',
      'qwen2.5-coder:7b',
      'Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC',
      'Qwen2.5-Coder-7B-Instruct-q4f16_1-MLC',
      'claude-sonnet-4',
    ];
    for (const id of fallbackOrder) {
      if (id !== modelOption.id) {
        const found = MODEL_CATALOG.find((m) => m.id === id);
        if (found) candidates.push(found);
      }
    }
  }

  let lastError: Error = new Error('All AI providers failed');

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (signal?.aborted) {
      onError(new DOMException('Generation stopped', 'AbortError'));
      return;
    }

    // Skip candidates that require an API key when none is supplied (unless it's the user's primary choice so they see the helpful prompt)
    if (i > 0 && candidate.requiresKey) {
      if (candidate.provider === 'openrouter' && !apiKeys.openrouter.trim()) continue;
      if (candidate.provider === 'groq' && !apiKeys.groq.trim()) continue;
      if (candidate.provider === 'cerebras' && !apiKeys.cerebras.trim()) continue;
    }

    try {
      if (i > 0 && onFailoverModel) {
        onFailoverModel(candidate, lastError.message);
      }
      const fullText = await runSingleProvider(
        candidate,
        messages,
        systemInstruction,
        settings,
        apiKeys,
        onToken,
        signal
      );
      onDone(fullText);
      return;
    } catch (err) {
      if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        onError(new DOMException('Generation stopped', 'AbortError'));
        return;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (!settings.autoFailover) {
        onError(lastError);
        return;
      }
    }
  }

  onError(lastError);
}
