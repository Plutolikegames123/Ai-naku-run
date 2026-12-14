import React from 'react';
import {
  Play,
  Trash2,
  Copy,
  FileCode2,
  Clock,
  Award,
  Cpu,
  Globe,
  BookOpen,
  Plus,
} from 'lucide-react';
import { GalleryTemplate, ModelOption, Project, SidebarSection } from '../types/studio';
import { OllamaScanResult, WebLLMStatus } from '../services/aiRouter';

interface ExploreViewsProps {
  section: SidebarSection;
  projects: Project[];
  templates: GalleryTemplate[];
  activeModel: ModelOption;
  ollamaStatus: OllamaScanResult & { checking: boolean };
  webllmStatus: WebLLMStatus;
  onOpenProject: (id: string, tab?: 'chat' | 'preview') => void;
  onDeleteProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onUseTemplate: (tpl: GalleryTemplate) => void;
  onNewApp: () => void;
  onOpenLocalManager: () => void;
  onOpenSettings: () => void;
}

export function ExploreViews({
  section,
  projects,
  templates,
  activeModel,
  ollamaStatus,
  webllmStatus,
  onOpenProject,
  onDeleteProject,
  onDuplicateProject,
  onUseTemplate,
  onNewApp,
  onOpenLocalManager,
  onOpenSettings,
}: ExploreViewsProps) {
  if (section === 'gallery') {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">Starter Gallery</h1>
              <p className="text-xs text-[#9aa0a6]">
                Launch runnable 2D games, physics sandboxes, SaaS dashboards, and landing pages
              </p>
            </div>
            <button
              onClick={onNewApp}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#8ab4f8] text-[#131314] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Blank Prompt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#5f6368] transition-colors"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#8ab4f8]">
                    {tpl.category} · {Object.keys(tpl.files).length} files
                  </div>
                  <h2 className="font-display text-base font-semibold text-white">{tpl.title}</h2>
                  <p className="text-xs text-[#9aa0a6] leading-relaxed">{tpl.description}</p>
                </div>
                <button
                  onClick={() => onUseTemplate(tpl)}
                  className="w-full py-2.5 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  <span>Open & Run</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'my-apps') {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">My apps</h1>
              <p className="text-xs text-[#9aa0a6]">
                Saved locally in IndexedDB & localStorage ({projects.length} projects)
              </p>
            </div>
            <button
              onClick={onNewApp}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#8ab4f8] text-[#131314] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New app</span>
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-[#c4c7c5]">No saved apps yet.</p>
              <button
                onClick={onNewApp}
                className="px-4 py-2 rounded-xl bg-[#8ab4f8] text-[#131314] text-xs font-semibold cursor-pointer"
              >
                Create your first app
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-[#9aa0a6] tabular-nums">
                      {p.framework} · {Object.keys(p.files).length} files ·{' '}
                      {new Date(p.updatedAt).toLocaleDateString()}
                    </div>
                    <h2 className="font-display text-base font-semibold text-white truncate">
                      {p.title}
                    </h2>
                    <p className="text-xs text-[#9aa0a6] line-clamp-2">
                      {p.description || `${p.messages.length} chat messages`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenProject(p.id, 'preview')}
                      className="flex-1 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] text-xs font-medium text-white cursor-pointer"
                    >
                      Open Preview
                    </button>
                    <button
                      onClick={() => onOpenProject(p.id, 'chat')}
                      className="px-3 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] text-xs text-[#8ab4f8] cursor-pointer"
                    >
                      Chat
                    </button>
                    <button
                      onClick={() => onDuplicateProject(p.id)}
                      className="p-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] text-[#9aa0a6] hover:text-white cursor-pointer"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteProject(p.id)}
                      className="p-2 rounded-xl bg-[#282a2c] hover:bg-rose-500/20 text-[#9aa0a6] hover:text-rose-400 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'history') {
    const allActions = projects.flatMap((p) =>
      p.actionHistory.map((a) => ({ project: p, action: a }))
    ).sort((a, b) => b.action.timestamp - a.action.timestamp);

    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Build History</h1>
            <p className="text-xs text-[#9aa0a6]">Chronological log of edits and builds across your workspace</p>
          </div>
          {allActions.length === 0 ? (
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-8 text-center text-xs text-[#9aa0a6]">
              No build history recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {allActions.map(({ project, action }) => (
                <button
                  key={action.id}
                  onClick={() => onOpenProject(project.id, 'chat')}
                  className="w-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-white">{project.title}</div>
                    <div className="text-xs text-[#9aa0a6]">
                      {action.modelName} · Edited {action.editedFiles.length} files · {action.durationLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#9aa0a6] tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{new Date(action.timestamp).toLocaleString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'passport') {
    const totalFiles = projects.reduce((sum, p) => sum + Object.keys(p.files).length, 0);
    const totalTurns = projects.reduce((sum, p) => sum + p.messages.length, 0);

    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-gradient-to-r from-[#4285F4]/20 via-[#9B72CB]/20 to-[#D96570]/20 border border-[#3c4043] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#fbbc04]">
                <Award className="w-4 h-4" />
                <span>2026 Builder Passport</span>
              </div>
              <h1 className="font-display text-2xl font-semibold text-white">
                ragayzandel0@gmail.com
              </h1>
              <p className="text-xs text-[#c4c7c5]">
                Active Hybrid Studio · Online Cloud + Downloadable Local Models
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div>
                <div className="text-2xl font-bold text-white tabular-nums">{projects.length}</div>
                <div className="text-[11px] text-[#9aa0a6]">Apps Created</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white tabular-nums">{totalFiles}</div>
                <div className="text-[11px] text-[#9aa0a6]">Virtual Files</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white tabular-nums">{totalTurns}</div>
                <div className="text-[11px] text-[#9aa0a6]">Chat Turns</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-white">Zero-Key Unlimited Cloud</div>
              <p className="text-[11px] text-[#9aa0a6]">
                Pollinations Free (GPT-6 Luna) streams unlimited apps & 2D/3D games with zero login or tokens.
              </p>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-white">Local Runtime Ready</div>
              <p className="text-[11px] text-[#9aa0a6]">
                {ollamaStatus.online
                  ? `Ollama connected with ${ollamaStatus.models.length} local models.`
                  : webllmStatus.downloadedModels.length > 0
                    ? `${webllmStatus.downloadedModels.length} WebGPU models cached offline.`
                    : 'Connect Ollama or download WebLLM for 100% offline coding.'}
              </p>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs font-semibold text-white">Self-Healing Sandbox</div>
              <p className="text-[11px] text-[#9aa0a6]">
                Live iframe error bridge captures runtime exceptions for instant one-click repair.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'dashboard') {
    const totalFiles = projects.reduce((sum, p) => sum + Object.keys(p.files).length, 0);
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">Workspace Dashboard</h1>
              <p className="text-xs text-[#9aa0a6]">Runtime health, model routing, and storage overview</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenLocalManager}
                className="px-3.5 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-medium text-white cursor-pointer"
              >
                Manage Local Models
              </button>
              <button
                onClick={onOpenSettings}
                className="px-3.5 py-2 rounded-xl bg-[#8ab4f8] text-[#131314] text-xs font-semibold cursor-pointer"
              >
                Switch Model
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#9aa0a6]">Active Model</div>
              <div className="text-sm font-semibold text-white truncate">{activeModel.name}</div>
              <div className="text-[11px] text-[#8ab4f8]">{activeModel.providerLabel}</div>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#9aa0a6]">Saved Projects</div>
              <div className="text-2xl font-bold text-white tabular-nums">{projects.length}</div>
              <div className="text-[11px] text-[#9aa0a6] tabular-nums">{totalFiles} total files</div>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#9aa0a6]">Ollama Local Bridge</div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>{ollamaStatus.online ? 'Connected' : 'Offline'}</span>
              </div>
              <div className="text-[11px] text-[#9aa0a6] tabular-nums">
                {ollamaStatus.models.length} local models detected
              </div>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#9aa0a6]">WebGPU WebLLM</div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Globe className="w-4 h-4 text-[#8ab4f8]" />
                <span>{webllmStatus.supported ? 'Supported' : 'Unsupported'}</span>
              </div>
              <div className="text-[11px] text-[#9aa0a6] tabular-nums">
                {webllmStatus.downloadedModels.length} cached in IndexedDB
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Documentation
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#8ab4f8]" />
          <h1 className="font-display text-2xl font-semibold text-white">NEON Studio Documentation</h1>
        </div>

        <div className="space-y-4">
          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-white">Online Free & Unlimited Model (Zero Setup)</h2>
            <p className="text-xs text-[#c4c7c5] leading-relaxed">
              By default, NEON Studio connects to <code className="font-mono text-[#8ab4f8]">Pollinations.ai</code> (<code className="font-mono text-[#8ab4f8]">GPT-6 Luna / openai-fast</code>) with zero API keys, zero sign-in, and unlimited anonymous streaming. You can also optionally switch to Puter.js (requires Puter account), OpenRouter, Groq, Cerebras, or personal Gemini keys in Settings.
            </p>
          </div>

          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-white">Running Offline with Ollama</h2>
            <p className="text-xs text-[#c4c7c5] leading-relaxed">
              1. Install Ollama from <span className="text-white">ollama.com</span>.<br />
              2. Pull a recommended coding model: <code className="font-mono text-[#8ab4f8]">ollama pull qwen2.5-coder:14b</code>.<br />
              3. Start Ollama with CORS enabled so the browser can stream directly: <code className="font-mono text-[#8ab4f8]">OLLAMA_ORIGINS="*" ollama serve</code>.
            </p>
          </div>

          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-white">Browser WebGPU Models (@mlc-ai/web-llm)</h2>
            <p className="text-xs text-[#c4c7c5] leading-relaxed">
              Open <strong>Local Model Manager</strong> to download quantized models such as <code className="font-mono text-[#8ab4f8]">Qwen2.5-Coder-7B-Instruct-q4f16_1-MLC</code> directly into your browser&apos;s IndexedDB cache via WebGPU. Once downloaded, they run 100% offline.
            </p>
          </div>

          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-white">Multi-File Protocol & Self-Healing Preview</h2>
            <p className="text-xs text-[#c4c7c5] leading-relaxed">
              AI responses stream fenced <code className="font-mono text-[#8ab4f8]">```file:src/App.tsx</code> blocks that are parsed automatically into your virtual file system. The Preview sandbox compiles React, TypeScript, Tailwind CSS, Canvas 2D, and Three.js in-browser and captures any runtime error for one-click automatic repair.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
