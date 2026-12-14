import React, { useState } from 'react';
import {
  X,
  Globe,
  Laptop,
  Check,
  Copy,
  RefreshCw,
  KeyRound,
  Cpu,
  ChevronRight,
  ChevronDown,
  Download,
  FolderArchive,
  FileCode2,
  AlertCircle,
  Eye,
  EyeOff,
  Search,
  ExternalLink,
  Play,
  Loader2,
} from 'lucide-react';
import {
  ApiKeys,
  FrameworkId,
  GalleryTemplate,
  ModelOption,
  Project,
  StudioSettings,
} from '../types/studio';
import { DEFAULT_SYSTEM_INSTRUCTION, FRAMEWORK_OPTIONS, MODEL_CATALOG } from '../data/models';
import { OllamaScanResult, WebLLMStatus, streamChat } from '../services/aiRouter';
import { buildSandboxHtml } from '../services/sandboxBuilder';

/* 1. ADVANCED SETTINGS MODAL */
interface AdvancedSettingsModalProps {
  open: boolean;
  settings: StudioSettings;
  apiKeys: ApiKeys;
  activeFramework: FrameworkId;
  ollamaStatus: OllamaScanResult & { checking: boolean };
  webllmStatus: WebLLMStatus;
  hasServerGeminiKey: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onUpdateFramework: (fw: FrameworkId) => void;
  onOpenApiKeys: () => void;
  onOpenLocalManager: () => void;
}

export function AdvancedSettingsModal({
  open,
  settings,
  apiKeys,
  activeFramework,
  ollamaStatus,
  webllmStatus,
  hasServerGeminiKey,
  onClose,
  onUpdateSettings,
  onUpdateFramework,
  onOpenApiKeys,
  onOpenLocalManager,
}: AdvancedSettingsModalProps) {
  const [tab, setTab] = useState<'online' | 'local'>(() => {
    const active = MODEL_CATALOG.find((m) => m.id === settings.activeModelId);
    return active?.category === 'local' ? 'local' : 'online';
  });
  const [showInstructions, setShowInstructions] = useState(false);

  if (!open) return null;

  const filteredModels = MODEL_CATALOG.filter((m) => m.category === tab);

  const getModelStatusDot = (m: ModelOption): { color: string; label: string } => {
    if (m.provider === 'pollinations') {
      return { color: 'bg-emerald-400', label: 'Unlimited · Zero Key' };
    }
    if (m.provider === 'puter') {
      return { color: 'bg-sky-400', label: 'Puter Account' };
    }
    if (m.provider === 'gemini') {
      const ok = Boolean(apiKeys.gemini.trim() || hasServerGeminiKey);
      return ok
        ? { color: 'bg-emerald-400', label: apiKeys.gemini.trim() ? 'Ready · Personal Key' : 'Ready · Server Proxy' }
        : { color: 'bg-amber-400', label: 'Needs Key' };
    }
    if (m.provider === 'openrouter') {
      return apiKeys.openrouter.trim()
        ? { color: 'bg-emerald-400', label: 'Ready' }
        : { color: 'bg-amber-400', label: 'Add Free Key' };
    }
    if (m.provider === 'groq') {
      return apiKeys.groq.trim()
        ? { color: 'bg-emerald-400', label: 'Ready' }
        : { color: 'bg-amber-400', label: 'Add Key' };
    }
    if (m.provider === 'cerebras') {
      return apiKeys.cerebras.trim()
        ? { color: 'bg-emerald-400', label: 'Ready' }
        : { color: 'bg-amber-400', label: 'Add Key' };
    }
    if (m.provider === 'ollama') {
      if (ollamaStatus.checking) return { color: 'bg-amber-400', label: 'Checking' };
      if (!ollamaStatus.online) return { color: 'bg-rose-500', label: 'Offline' };
      const installed = ollamaStatus.models.some(
        (name) => name === m.id || name.startsWith(m.id.split(':')[0])
      );
      return installed
        ? { color: 'bg-emerald-400', label: 'Installed' }
        : { color: 'bg-amber-400', label: 'Pull Required' };
    }
    if (m.provider === 'webllm') {
      if (!webllmStatus.supported) return { color: 'bg-rose-500', label: 'No WebGPU' };
      if (webllmStatus.loadedModelId === m.id) return { color: 'bg-emerald-400', label: 'Loaded' };
      if (webllmStatus.downloadedModels.includes(m.id)) return { color: 'bg-emerald-400', label: 'Cached' };
      return { color: 'bg-amber-400', label: 'Downloadable' };
    }
    return { color: 'bg-slate-400', label: 'Unknown' };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#3c4043] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Advanced settings</h2>
            <p className="text-xs text-[#9aa0a6]">
              Switch between free online AI models and downloadable offline local runtimes
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Model Selector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#e3e3e3]">
                Select model to use in Chat
              </label>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#131314] border border-[#3c4043]">
                <button
                  onClick={() => setTab('online')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'online' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  <span>Online Free/Unlimited</span>
                </button>
                <button
                  onClick={() => setTab('local')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'local' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Local Downloadable</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {filteredModels.map((m) => {
                const selected = settings.activeModelId === m.id;
                const dot = getModelStatusDot(m);
                return (
                  <button
                    key={m.id}
                    onClick={() => onUpdateSettings({ activeModelId: m.id })}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      selected
                        ? 'bg-[#282a2c] border-[#8ab4f8]'
                        : 'bg-[#131314] border-[#3c4043] hover:border-[#5f6368]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">{m.name}</span>
                        <span className="inline-flex items-center gap-1.5 text-[10px] text-[#c4c7c5] shrink-0">
                          <span className={`w-2 h-2 rounded-full ${dot.color}`} />
                          <span>{dot.label}</span>
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8ab4f8]">
                        {m.providerLabel} · {m.capabilityTag}
                      </div>
                      <p className="text-[11px] text-[#9aa0a6] leading-snug line-clamp-2">
                        {m.description}
                      </p>
                    </div>
                    {m.vramHint && (
                      <div className="text-[10px] font-mono text-[#9aa0a6]">{m.vramHint}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#131314] border border-[#3c4043] cursor-pointer">
              <div>
                <div className="text-xs font-medium text-white">Auto-Failover</div>
                <div className="text-[11px] text-[#9aa0a6]">
                  Switch automatically on quota or offline errors
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoFailover}
                onChange={(e) => onUpdateSettings({ autoFailover: e.target.checked })}
                className="w-4 h-4 accent-[#8ab4f8] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-[#131314] border border-[#3c4043] cursor-pointer">
              <div>
                <div className="text-xs font-medium text-white">Auto-Fix Preview Errors</div>
                <div className="text-[11px] text-[#9aa0a6]">
                  Trigger AI repair when sandbox throws an error
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoFixErrors}
                onChange={(e) => onUpdateSettings({ autoFixErrors: e.target.checked })}
                className="w-4 h-4 accent-[#8ab4f8] cursor-pointer"
              />
            </label>
          </div>

          {/* Framework Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#e3e3e3]">Framework</label>
            <select
              value={activeFramework}
              onChange={(e) => onUpdateFramework(e.target.value as FrameworkId)}
              className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-[#8ab4f8]"
            >
              {FRAMEWORK_OPTIONS.map((fw) => (
                <option key={fw.id} value={fw.id}>
                  {fw.label} — {fw.hint}
                </option>
              ))}
            </select>
          </div>

          {/* System Instructions Card */}
          <div className="bg-[#131314] border border-[#3c4043] rounded-xl overflow-hidden">
            <button
              onClick={() => setShowInstructions((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#282a2c]/40 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-medium text-white">System instructions</div>
                <div className="text-[11px] text-[#9aa0a6]">Custom instructions &gt;</div>
              </div>
              {showInstructions ? (
                <ChevronDown className="w-4 h-4 text-[#9aa0a6]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#9aa0a6]" />
              )}
            </button>
            {showInstructions && (
              <div className="p-3 border-t border-[#3c4043] space-y-2">
                <textarea
                  rows={5}
                  value={settings.customInstruction}
                  onChange={(e) => onUpdateSettings({ customInstruction: e.target.value })}
                  className="w-full bg-[#1e1f20] border border-[#3c4043] rounded-xl p-3 text-xs font-mono text-[#d2d5d9] outline-none resize-y"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() =>
                      onUpdateSettings({ customInstruction: DEFAULT_SYSTEM_INSTRUCTION })
                    }
                    className="text-xs text-[#8ab4f8] hover:underline cursor-pointer"
                  >
                    Reset to default
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Usage / Local Runtime Card */}
          <div className="bg-[#131314] border border-[#3c4043] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-medium text-white">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Free & Unlimited · Hybrid Runtime</span>
              </div>
              <p className="text-[11px] text-[#9aa0a6]">
                Pollinations Free (GPT-6 Luna) works unlimited with zero tokens or login; switch to Ollama or WebGPU anytime for 100% offline coding.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenApiKeys}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-medium text-white cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#8ab4f8]" />
                <span>Manage API Keys</span>
              </button>
              <button
                onClick={onOpenLocalManager}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-medium text-white cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ollama / WebLLM Setup</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 2. API KEY MANAGER MODAL */
interface ApiKeyManagerModalProps {
  open: boolean;
  apiKeys: ApiKeys;
  onClose: () => void;
  onSaveKeys: (keys: ApiKeys) => void;
}

export function ApiKeyManagerModal({
  open,
  apiKeys,
  onClose,
  onSaveKeys,
}: ApiKeyManagerModalProps) {
  const [draft, setDraft] = useState<ApiKeys>(apiKeys);
  const [visible, setVisible] = useState<Record<string, boolean>>({});

  if (!open) return null;

  const fields: { key: keyof ApiKeys; label: string; hint: string; placeholder: string }[] = [
    {
      key: 'openrouter',
      label: 'OpenRouter API Key (Optional)',
      hint: 'Unlocks DeepSeek R1 & Qwen 2.5 Coder 32B free router endpoints',
      placeholder: 'sk-or-v1-...',
    },
    {
      key: 'groq',
      label: 'Groq API Key (Optional)',
      hint: 'Ultra-fast Llama 3.3 70B & Qwen QwQ 32B streaming',
      placeholder: 'gsk_...',
    },
    {
      key: 'cerebras',
      label: 'Cerebras API Key (Optional)',
      hint: 'High-speed Cerebras inference endpoints',
      placeholder: 'csk-...',
    },
    {
      key: 'gemini',
      label: 'Google Gemini API Key (Optional)',
      hint: 'Personal key override for Gemini 2.5 Pro / Flash (stored in browser localStorage)',
      placeholder: 'AIza...',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#3c4043] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">API Key Manager</h2>
            <p className="text-xs text-[#9aa0a6]">
              Keys are stored locally in your browser. Pollinations Free (GPT-6 Luna) works unlimited with zero keys.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <label className="text-xs font-medium text-[#e3e3e3]">{f.label}</label>
              <div className="relative flex items-center">
                <input
                  type={visible[f.key] ? 'text' : 'password'}
                  value={draft[f.key]}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  className="w-full bg-[#282a2c] border border-[#3c4043] focus:border-[#8ab4f8] rounded-xl pl-3 pr-10 py-2 text-xs font-mono text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => setVisible((prev) => ({ ...prev, [f.key]: !prev[f.key] }))}
                  className="absolute right-2.5 text-[#9aa0a6] hover:text-white cursor-pointer"
                >
                  {visible[f.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-[#9aa0a6]">{f.hint}</p>
            </div>
          ))}
        </div>

        <div className="px-5 py-3.5 border-t border-[#3c4043] flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs text-[#c4c7c5] hover:bg-[#282a2c] cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onSaveKeys(draft);
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#131314] text-xs font-semibold cursor-pointer"
          >
            Save Keys
          </button>
        </div>
      </div>
    </div>
  );
}

/* 3. LOCAL MODEL MANAGER MODAL (OLLAMA + WEBLLM) */
interface LocalModelManagerModalProps {
  open: boolean;
  settings: StudioSettings;
  ollamaStatus: OllamaScanResult & { checking: boolean };
  webllmStatus: WebLLMStatus;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onScanOllama: () => void;
  onDownloadWebLLM: (modelId: string) => void;
  onSelectModel: (modelId: string) => void;
}

export function LocalModelManagerModal({
  open,
  settings,
  ollamaStatus,
  webllmStatus,
  onClose,
  onUpdateSettings,
  onScanOllama,
  onDownloadWebLLM,
  onSelectModel,
}: LocalModelManagerModalProps) {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [testingModelId, setTestingModelId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    modelId: string;
    ok: boolean;
    message: string;
  } | null>(null);

  if (!open) return null;

  const ollamaModels = MODEL_CATALOG.filter((m) => m.provider === 'ollama');
  const webllmModels = MODEL_CATALOG.filter((m) => m.provider === 'webllm');

  const copyCommand = (cmd: string) => {
    navigator.clipboard.writeText(cmd).catch(() => {});
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1500);
  };

  const runOfflineTest = async (model: ModelOption) => {
    setTestingModelId(model.id);
    setTestResult({
      modelId: model.id,
      ok: true,
      message:
        model.provider === 'webllm'
          ? 'Initializing WebGPU offline engine and running prompt test...'
          : `Testing local Ollama inference (${model.id})...`,
    });

    let collected = '';
    await streamChat({
      modelOption: model,
      messages: [{ role: 'user', content: 'Reply with exact text: OFFLINE_OK' }],
      systemInstruction: 'You are a concise test assistant. Reply briefly.',
      settings: { ...settings, autoFailover: false },
      apiKeys: { openrouter: '', groq: '', cerebras: '', gemini: '' },
      onToken: (tok) => {
        collected += tok;
        setTestResult({
          modelId: model.id,
          ok: true,
          message: collected.trim() || 'Streaming...',
        });
      },
      onDone: (full) => {
        setTestingModelId(null);
        const text = full.trim() || collected.trim() || 'Empty response';
        setTestResult({
          modelId: model.id,
          ok: true,
          message: `Verified offline response: "${text.slice(0, 140)}"`,
        });
      },
      onError: (err) => {
        setTestingModelId(null);
        setTestResult({
          modelId: model.id,
          ok: false,
          message: err.message,
        });
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#3c4043] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Downloadable Local Models
            </h2>
            <p className="text-xs text-[#9aa0a6]">
              Run 100% offline with Ollama Local Bridge or in-browser WebGPU (@mlc-ai/web-llm)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {testResult && (
            <div
              className={`p-3 rounded-xl border text-xs ${
                testResult.ok
                  ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
              }`}
            >
              <div className="font-semibold mb-0.5">
                Offline Test ({testResult.modelId})
              </div>
              <div className="font-mono text-[11px] break-words">{testResult.message}</div>
            </div>
          )}

          {/* Section A: Ollama Local Bridge */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">1. Ollama Local Bridge</h3>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                    ollamaStatus.online ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      ollamaStatus.online ? 'bg-emerald-400' : 'bg-rose-500'
                    }`}
                  />
                  {ollamaStatus.online
                    ? `Connected (${ollamaStatus.models.length} installed)`
                    : 'Offline'}
                </span>
              </div>
              <button
                onClick={onScanOllama}
                disabled={ollamaStatus.checking}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs text-white cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${ollamaStatus.checking ? 'animate-spin' : ''}`}
                />
                <span>Scan Local Models</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-[#9aa0a6] shrink-0">Bridge URL:</label>
              <input
                value={settings.ollamaUrl}
                onChange={(e) => onUpdateSettings({ ollamaUrl: e.target.value })}
                className="flex-1 bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-1.5 text-xs font-mono text-white outline-none"
              />
            </div>

            {!ollamaStatus.online && (
              <div className="p-3.5 rounded-xl bg-[#131314] border border-amber-500/40 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Ollama is unreachable at {settings.ollamaUrl}</span>
                </div>
                <ol className="text-[11px] text-[#c4c7c5] space-y-1 list-decimal list-inside">
                  <li>Install Ollama from <span className="text-white font-medium">ollama.com</span></li>
                  <li>
                    Pull a recommended coding model:{' '}
                    <code className="text-[#8ab4f8] font-mono">ollama pull qwen2.5-coder:14b</code>
                  </li>
                  <li>
                    Enable browser CORS and start the server:{' '}
                    <code className="text-[#8ab4f8] font-mono">OLLAMA_ORIGINS="*" ollama serve</code>
                  </li>
                </ol>
              </div>
            )}

            <div className="space-y-2">
              {ollamaModels.map((m) => {
                const isInstalled = ollamaStatus.models.some(
                  (name) => name === m.id || name.startsWith(m.id.split(':')[0])
                );
                const cmd = m.pullCommand || `ollama pull ${m.id}`;
                const isActive = settings.activeModelId === m.id;

                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#131314] border border-[#3c4043] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-white">{m.id}</span>
                        <span className="text-[11px] text-[#8ab4f8]">{m.capabilityTag}</span>
                        {isInstalled && (
                          <span className="text-[10px] font-medium text-emerald-400">
                            ● Installed
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9aa0a6]">
                        {m.description} ({m.vramHint})
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => copyCommand(cmd)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-[11px] font-mono text-[#e3e3e3] cursor-pointer"
                        title="Copy pull command"
                      >
                        {copiedCmd === cmd ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedCmd === cmd ? 'Copied' : 'Copy pull'}</span>
                      </button>
                      <button
                        disabled={testingModelId !== null || !ollamaStatus.online}
                        onClick={() => runOfflineTest(m)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] disabled:opacity-40 text-xs text-emerald-300 cursor-pointer"
                        title={
                          ollamaStatus.online
                            ? 'Test this Ollama model offline'
                            : 'Start Ollama first to test'
                        }
                      >
                        {testingModelId === m.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>Test</span>
                      </button>
                      <button
                        onClick={() => {
                          onSelectModel(m.id);
                          onClose();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          isActive
                            ? 'bg-[#8ab4f8] text-[#131314]'
                            : 'bg-[#282a2c] hover:bg-[#333538] text-white'
                        }`}
                      >
                        {isActive ? 'Selected' : 'Use'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section B: In-Browser WebGPU WebLLM */}
          <div className="space-y-3 border-t border-[#3c4043] pt-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  2. In-Browser WebGPU Models (Zero Install)
                </h3>
                <p className="text-[11px] text-[#9aa0a6]">
                  Downloads weights directly into browser IndexedDB for offline coding.
                </p>
              </div>
              <span
                className={`text-xs font-medium ${
                  webllmStatus.supported ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {webllmStatus.supported ? 'WebGPU Ready' : 'WebGPU Unavailable'}
              </span>
            </div>

            {!webllmStatus.supported && (
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200">
                Your browser does not expose WebGPU (navigator.gpu). Use Chrome/Edge 113+ on a WebGPU-capable GPU, or use Ollama / Pollinations Free Unlimited.
              </div>
            )}

            {webllmStatus.loading && (
              <div className="p-3 rounded-xl bg-[#131314] border border-[#8ab4f8]/50 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8ab4f8] font-medium truncate pr-2">
                    {webllmStatus.progressText}
                  </span>
                  <span className="font-mono tabular-nums text-white">{webllmStatus.progress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#282a2c] overflow-hidden">
                  <div
                    className="h-full bg-[#8ab4f8] transition-all duration-200"
                    style={{ width: `${webllmStatus.progress}%` }}
                  />
                </div>
              </div>
            )}

            {webllmStatus.error && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
                {webllmStatus.error}
              </div>
            )}

            <div className="space-y-2">
              {webllmModels.map((m) => {
                const isLoaded = webllmStatus.loadedModelId === m.id;
                const isCached = webllmStatus.downloadedModels.includes(m.id);
                const isActive = settings.activeModelId === m.id;
                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[#131314] border border-[#3c4043] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white">{m.name}</span>
                        {isLoaded && (
                          <span className="text-[10px] text-emerald-400 font-medium">● Loaded</span>
                        )}
                        {!isLoaded && isCached && (
                          <span className="text-[10px] text-[#8ab4f8] font-medium">● Cached in IndexedDB</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9aa0a6]">
                        {m.description} ({m.vramHint})
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        disabled={webllmStatus.loading || !webllmStatus.supported}
                        onClick={() => onDownloadWebLLM(m.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] disabled:opacity-40 text-xs text-white cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#8ab4f8]" />
                        <span>{isLoaded ? 'Ready' : isCached ? 'Load Cached' : 'Download'}</span>
                      </button>
                      <button
                        disabled={testingModelId !== null || !webllmStatus.supported}
                        onClick={() => runOfflineTest(m)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] disabled:opacity-40 text-xs text-emerald-300 cursor-pointer"
                        title="Test this WebGPU model offline"
                      >
                        {testingModelId === m.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>Test</span>
                      </button>
                      <button
                        onClick={() => {
                          onSelectModel(m.id);
                          onClose();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          isActive
                            ? 'bg-[#8ab4f8] text-[#131314]'
                            : 'bg-[#282a2c] hover:bg-[#333538] text-white'
                        }`}
                      >
                        {isActive ? 'Selected' : 'Use'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 4. PUBLISH & EXPORT MODAL */
interface PublishModalProps {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onDownloadHtml: () => void;
  onDownloadZip: () => void;
}

export function PublishModal({
  open,
  project,
  onClose,
  onDownloadHtml,
  onDownloadZip,
}: PublishModalProps) {
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open || !project) return null;

  const htmlBundle = buildSandboxHtml(project.files);
  const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(htmlBundle)}`;

  const copyHtml = () => {
    navigator.clipboard.writeText(htmlBundle).catch(() => {});
    setCopiedBundle(true);
    setTimeout(() => setCopiedBundle(false), 1800);
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(dataUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#3c4043] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Export & Publish "{project.title}"
            </h2>
            <p className="text-xs text-[#9aa0a6]">
              Download offline-ready bundles or deploy free in under 60 seconds
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Quick Export Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={onDownloadHtml}
              className="p-3.5 rounded-xl bg-[#131314] hover:bg-[#282a2c] border border-[#3c4043] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <FileCode2 className="w-4 h-4 text-emerald-400" />
                <span>Download Single HTML</span>
              </div>
              <p className="text-[11px] text-[#9aa0a6]">
                100% self-contained .html file that opens directly in any browser.
              </p>
            </button>

            <button
              onClick={onDownloadZip}
              className="p-3.5 rounded-xl bg-[#131314] hover:bg-[#282a2c] border border-[#3c4043] text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <FolderArchive className="w-4 h-4 text-amber-400" />
                <span>Download Project ZIP</span>
              </div>
              <p className="text-[11px] text-[#9aa0a6]">
                Full multi-file Vite/React source tree ready for GitHub or local dev.
              </p>
            </button>
          </div>

          {/* Copyable Bundle & Share Link */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#131314] border border-[#3c4043]">
              <div>
                <div className="text-xs font-medium text-white">Copy Single-File HTML Bundle</div>
                <div className="text-[11px] text-[#9aa0a6] tabular-nums">
                  {(htmlBundle.length / 1024).toFixed(1)} KB standalone markup
                </div>
              </div>
              <button
                onClick={copyHtml}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-xs text-white cursor-pointer"
              >
                {copiedBundle ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBundle ? 'Copied' : 'Copy HTML'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[#131314] border border-[#3c4043]">
              <div>
                <div className="text-xs font-medium text-white">Shareable Self-Contained Link</div>
                <div className="text-[11px] text-[#9aa0a6]">
                  Encoded data URL that runs without a server
                </div>
              </div>
              <button
                onClick={copyShareLink}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-xs text-white cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ExternalLink className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
          </div>

          {/* Free Hosting Steps */}
          <div className="bg-[#131314] border border-[#3c4043] rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold text-white">Publish Online for Free</h3>
            <div className="space-y-2.5 text-xs text-[#c4c7c5]">
              <div>
                <span className="font-semibold text-[#8ab4f8]">Netlify Drop (Fastest):</span>{' '}
                Click <strong>Download Single HTML</strong>, rename it to{' '}
                <code className="font-mono text-white">index.html</code> inside a folder, and drag the folder onto{' '}
                <span className="text-white">app.netlify.com/drop</span>.
              </div>
              <div>
                <span className="font-semibold text-[#8ab4f8]">Cloudflare Pages:</span>{' '}
                Upload your <code className="font-mono text-white">index.html</code> folder via Direct Upload in the Cloudflare dashboard for global edge CDN hosting.
              </div>
              <div>
                <span className="font-semibold text-[#8ab4f8]">GitHub Pages:</span>{' '}
                Click <strong>Download Project ZIP</strong>, push to a GitHub repository, and enable Pages on <code className="font-mono text-white">main</code> or deploy via GitHub Actions.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* 5. QUICK SEARCH MODAL */
interface SearchModalProps {
  open: boolean;
  projects: Project[];
  templates: GalleryTemplate[];
  onClose: () => void;
  onSelectProject: (id: string) => void;
  onSelectTemplate: (tpl: GalleryTemplate) => void;
}

export function SearchModal({
  open,
  projects,
  templates,
  onClose,
  onSelectProject,
  onSelectTemplate,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const q = query.toLowerCase();
  const matchedProjects = projects.filter(
    (p) => p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
  );
  const matchedTemplates = templates.filter(
    (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#3c4043] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[#9aa0a6]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your apps and starter gallery..."
            className="flex-1 bg-transparent text-sm text-white placeholder-[#9aa0a6] outline-none"
          />
          <button onClick={onClose} className="text-[#9aa0a6] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-3 space-y-4">
          <div>
            <div className="px-2 pb-1 text-[11px] font-medium text-[#9aa0a6]">My Apps</div>
            {matchedProjects.length === 0 ? (
              <div className="px-2 py-2 text-xs text-[#9aa0a6]">No matching apps.</div>
            ) : (
              matchedProjects.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelectProject(p.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#282a2c] text-left cursor-pointer"
                >
                  <span className="text-xs font-medium text-white">{p.title}</span>
                  <span className="text-[11px] text-[#9aa0a6]">{Object.keys(p.files).length} files</span>
                </button>
              ))
            )}
          </div>

          <div>
            <div className="px-2 pb-1 text-[11px] font-medium text-[#9aa0a6]">Gallery Templates</div>
            {matchedTemplates.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  onSelectTemplate(t);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#282a2c] text-left cursor-pointer"
              >
                <span className="text-xs font-medium text-white">{t.title}</span>
                <span className="text-[11px] text-[#8ab4f8]">{t.category}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
