import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  FolderArchive,
  Globe,
  Mic,
  MoreHorizontal,
  Pencil,
  Plus,
  Square,
  Wrench,
  AlertTriangle,
  FileCode2,
  X,
  GitFork,
  Share2,
  Smartphone,
  Settings,
} from 'lucide-react';
import {
  ApkConfig,
  ChatAttachment,
  GitHubAuthState,
  ModelOption,
  Project,
  ProjectGitHubMeta,
  RuntimeError,
  VersionSnapshot,
  WorkspaceTab,
} from '../types/studio';
import { MODEL_CATALOG } from '../data/models';
import { MarkdownRenderer } from './MarkdownRenderer';
import { PreviewPane } from './PreviewPane';
import { SharePanel } from './SharePanel';
import { PublishApkPanel } from './PublishApkPanel';
import { VersionsPanel } from './VersionsPanel';
import { GitHubPanel } from './GitHubPanel';
import { formatDuration } from '../services/fileParser';

interface WorkspaceViewProps {
  project: Project;
  activeModel: ModelOption;
  githubAuth: GitHubAuthState;
  isStreaming: boolean;
  streamingText: string;
  streamingStartTime: number | null;
  activeTab: WorkspaceTab;
  runtimeErrors: RuntimeError[];
  onSetTab: (tab: WorkspaceTab) => void;
  onBackToWelcome: () => void;
  onSelectModel: (modelId: string) => void;
  onSendMessage: (content: string, attachments: ChatAttachment[]) => void;
  onStopStreaming: () => void;
  onUpdateFile: (path: string, content: string) => void;
  onCreateFile: (path: string) => void;
  onInjectFiles: (newFiles: Record<string, string>, label: string) => Record<string, string>;
  onReportError: (err: RuntimeError) => void;
  onClearErrors: () => void;
  onFixErrors: () => void;
  onExportHtml: () => void;
  onExportZip: () => void;
  onOpenSettings: () => void;
  onRemixProject: () => void;
  onUpdateGitHubAuth: (auth: GitHubAuthState) => void;
  onUpdateProjectGitHub: (meta: ProjectGitHubMeta) => void;
  onApplyPulledFiles: (files: Record<string, string>, sha: string) => void;
  onSaveApkConfig: (cfg: ApkConfig) => void;
  onCreateSnapshot: (label: string, commitSha?: string) => void;
  onRestoreSnapshot: (snap: VersionSnapshot) => void;
  onToast: (msg: string) => void;
}

export function WorkspaceView({
  project,
  activeModel,
  githubAuth,
  isStreaming,
  streamingText,
  streamingStartTime,
  activeTab,
  runtimeErrors,
  onSetTab,
  onBackToWelcome,
  onSelectModel,
  onSendMessage,
  onStopStreaming,
  onUpdateFile,
  onCreateFile,
  onInjectFiles,
  onReportError,
  onClearErrors,
  onFixErrors,
  onExportHtml,
  onExportZip,
  onOpenSettings,
  onRemixProject,
  onUpdateGitHubAuth,
  onUpdateProjectGitHub,
  onApplyPulledFiles,
  onSaveApkConfig,
  onCreateSnapshot,
  onRestoreSnapshot,
  onToast,
}: WorkspaceViewProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showBottomSheet, setShowBottomSheet] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [selectedCodeFile, setSelectedCodeFile] = useState<string>(
    () => Object.keys(project.files)[0] || 'src/App.tsx'
  );
  const [newFileName, setNewFileName] = useState('');
  const [addingFile, setAddingFile] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [listening, setListening] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tabsScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fileKeys = Object.keys(project.files);
    if (fileKeys.length > 0 && !project.files[selectedCodeFile]) {
      setSelectedCodeFile(fileKeys[0]);
    }
  }, [project.id, project.files, selectedCodeFile]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [project.messages.length, streamingText]);

  useEffect(() => {
    if (!isStreaming || !streamingStartTime) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setElapsedSec(Math.max(1, Math.round((Date.now() - streamingStartTime) / 1000)));
    }, 500);
    return () => clearInterval(id);
  }, [isStreaming, streamingStartTime]);

  const latestAction = project.actionHistory[project.actionHistory.length - 1];

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            { name: file.name, dataUrl: reader.result as string, mimeType: file.type },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    if (listening) {
      setListening(false);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((p) => (p ? `${p} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    if (!input.trim() && attachments.length === 0) return;
    onSendMessage(input.trim(), attachments);
    setInput('');
    setAttachments([]);
  };

  const inspectFile = (path: string) => {
    if (project.files[path] !== undefined) {
      setSelectedCodeFile(path);
      onSetTab('code');
    }
  };

  const scrollTabs = (dir: -1 | 1) => {
    tabsScrollRef.current?.scrollBy({ left: dir * 140, behavior: 'smooth' });
  };

  const statusModelLabel = isStreaming
    ? `${activeModel.name} (${activeModel.providerLabel})`
    : latestAction?.modelName || `${activeModel.name} (${activeModel.providerLabel})`;

  const statusDurationLabel = isStreaming
    ? `Running for ${elapsedSec}s...`
    : latestAction?.durationLabel || 'Ready';

  const fileList = Object.keys(project.files);

  const pillTabs: { id: WorkspaceTab; label: string; dotColor?: string }[] = [
    { id: 'chat', label: 'Chat' },
    { id: 'share', label: 'Share' },
    { id: 'publish', label: 'Publish', dotColor: 'bg-emerald-400' },
    { id: 'versions', label: 'Versions' },
    { id: 'github', label: 'GitHub', dotColor: 'bg-[#8ab4f8]' },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#131314] relative">
      {/* Horizontal Workspace Pill Tabs Bar (matching AI Studio screenshots) */}
      <div className="h-11 px-2 sm:px-4 bg-[#131314] border-b border-[#3c4043]/60 flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={() => scrollTabs(-1)}
          className="p-1 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#1e1f20] cursor-pointer shrink-0"
          title="Scroll tabs left"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={tabsScrollRef}
          className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1"
        >
          {pillTabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onSetTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#282a2c] text-white border border-[#5f6368]'
                    : 'bg-[#1e1f20] text-[#c4c7c5] hover:text-white border border-[#3c4043]/70'
                }`}
              >
                {t.dotColor && <span className={`w-1.5 h-1.5 rounded-full ${t.dotColor}`} />}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => scrollTabs(1)}
            className="p-1 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#1e1f20] cursor-pointer"
            title="Scroll tabs right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={activeTab === 'chat' ? onBackToWelcome : () => onSetTab('chat')}
            className="p-1 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#1e1f20] cursor-pointer"
            title={activeTab === 'chat' ? 'Close project' : 'Back to Chat'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* CHAT PANE */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col min-h-0 items-center">
            <div className="flex-1 w-full overflow-y-auto px-4 py-4">
              <div className="max-w-3xl mx-auto space-y-5">
                {/* Status Line */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa0a6]">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#c4c7c5]">{statusModelLabel}</span>
                    <span>•</span>
                    <span className="tabular-nums">{statusDurationLabel}</span>
                  </div>
                  {runtimeErrors.length > 0 && (
                    <button
                      onClick={onFixErrors}
                      disabled={isStreaming}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-[11px] font-medium cursor-pointer"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>Fix {runtimeErrors.length} Runtime Error</span>
                    </button>
                  )}
                </div>

                {/* Action History Card */}
                {project.actionHistory.length > 0 && (
                  <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-3">
                    <div>
                      <div className="text-sm font-medium text-[#e3e3e3]">Action history</div>
                      <div className="text-xs text-[#9aa0a6]">
                        Here are key actions taken for the app:
                      </div>
                    </div>

                    <div className="space-y-2">
                      {project.actionHistory.map((act) => {
                        const expanded = Boolean(expandedHistoryIds[act.id]);
                        return (
                          <div
                            key={act.id}
                            className="bg-[#282a2c]/70 border border-[#3c4043]/80 rounded-xl overflow-hidden"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                              <button
                                onClick={() =>
                                  setExpandedHistoryIds((prev) => ({
                                    ...prev,
                                    [act.id]: !prev[act.id],
                                  }))
                                }
                                className="flex items-center gap-2 text-xs font-medium text-[#e3e3e3] hover:text-white cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[#8ab4f8]" />
                                <span>
                                  Edited {act.editedFiles.length}{' '}
                                  {act.editedFiles.length === 1 ? 'file' : 'files'}
                                </span>
                                {expanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-[#9aa0a6]" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-[#9aa0a6]" />
                                )}
                              </button>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-[#9aa0a6] tabular-nums">
                                  {act.durationLabel}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                    act.buildStatus === 'error'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-emerald-500/15 text-emerald-300'
                                  }`}
                                >
                                  <Wrench className="w-3 h-3" />
                                  <span>Built</span>
                                  {act.buildStatus === 'success' && <Check className="w-3 h-3" />}
                                </span>
                              </div>
                            </div>

                            {expanded && act.editedFiles.length > 0 && (
                              <div className="border-t border-[#3c4043]/70 bg-[#131314]/60 px-3 py-2 space-y-1">
                                {act.editedFiles.map((fp) => {
                                  const lines = (project.files[fp] || '').split('\n').length;
                                  return (
                                    <button
                                      key={fp}
                                      onClick={() => inspectFile(fp)}
                                      className="w-full flex items-center justify-between py-1 px-2 rounded-lg hover:bg-[#282a2c] text-left transition-colors cursor-pointer"
                                    >
                                      <span className="flex items-center gap-2 font-mono text-xs text-[#8ab4f8]">
                                        <FileCode2 className="w-3.5 h-3.5" />
                                        {fp}
                                      </span>
                                      <span className="text-[11px] text-[#9aa0a6] tabular-nums">
                                        {lines} lines · Inspect
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Chat Messages Stream */}
                <div className="space-y-5 pb-4">
                  {project.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[85%] bg-[#282a2c] border border-[#3c4043] rounded-2xl px-4 py-3 text-[14px] text-[#e3e3e3] space-y-2">
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {msg.attachments.map((att, idx) =>
                                att.mimeType.startsWith('image/') ? (
                                  <img
                                    key={idx}
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="max-h-36 rounded-lg border border-[#3c4043]"
                                  />
                                ) : (
                                  <span
                                    key={idx}
                                    className="text-xs px-2 py-1 rounded bg-[#1e1f20] font-mono"
                                  >
                                    {att.name}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                        </div>
                      ) : (
                        <div className="w-full space-y-2">
                          <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
                            <span className="font-medium text-[#e3e3e3]">
                              {msg.modelName || 'NEON Assistant'}
                            </span>
                            {msg.durationMs && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">{formatDuration(msg.durationMs)}</span>
                              </>
                            )}
                            {msg.editedFiles && msg.editedFiles.length > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-[#8ab4f8]">
                                  {msg.editedFiles.length} files updated
                                </span>
                              </>
                            )}
                          </div>
                          <MarkdownRenderer content={msg.content} onInspectFile={inspectFile} />
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Live Streaming Bubble */}
                  {isStreaming && (
                    <div className="w-full space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#8ab4f8]">
                        <span className="w-2 h-2 rounded-full bg-[#8ab4f8] animate-pulse" />
                        <span>{activeModel.name} is building...</span>
                      </div>
                      {streamingText ? (
                        <MarkdownRenderer content={streamingText} onInspectFile={inspectFile} />
                      ) : (
                        <div className="text-xs text-[#9aa0a6]">Waiting for first token...</div>
                      )}
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>
              </div>
            </div>

            {/* Chat Input Box */}
            <div className="w-full max-w-3xl mx-auto px-4 pb-3 shrink-0">
              <div className="bg-[#1e1f20] border border-[#3c4043] focus-within:border-[#8ab4f8]/70 rounded-3xl px-4 py-3 shadow-lg transition-colors relative">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {attachments.map((att, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 bg-[#282a2c] rounded-lg px-2 py-1 text-xs"
                      >
                        <span className="truncate max-w-[120px]">{att.name}</span>
                        <button
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="text-[#9aa0a6] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder="Make changes, add new features, ask for anything"
                  className="w-full bg-transparent text-sm text-[#e3e3e3] placeholder-[#9aa0a6] resize-none outline-none leading-relaxed"
                />

                <div className="flex items-center justify-between pt-1.5 gap-2">
                  <div className="flex items-center gap-2 relative">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*,.txt,.json,.ts,.tsx,.html"
                      className="hidden"
                      onChange={(e) => handleFiles(e.target.files)}
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="p-1.5 rounded-full bg-[#282a2c] hover:bg-[#333538] text-[#c4c7c5] hover:text-white transition-colors cursor-pointer"
                      title="Attach file or screenshot"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setShowModelDropdown((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#282a2c] hover:bg-[#333538] text-xs text-[#e3e3e3] transition-colors cursor-pointer max-w-[200px]"
                    >
                      <span className="truncate">{activeModel.name}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-[#9aa0a6] shrink-0" />
                    </button>

                    {showModelDropdown && (
                      <div className="absolute left-0 bottom-10 w-80 bg-[#282a2c] border border-[#3c4043] rounded-2xl p-2 shadow-2xl z-30">
                        <div className="flex items-center justify-between px-2 py-1.5 border-b border-[#3c4043] mb-1">
                          <span className="text-[11px] font-medium text-[#9aa0a6]">
                            Switch Model
                          </span>
                          <button
                            onClick={() => {
                              setShowModelDropdown(false);
                              onOpenSettings();
                            }}
                            className="text-[11px] text-[#8ab4f8] hover:underline cursor-pointer"
                          >
                            Online &amp; Local Settings
                          </button>
                        </div>
                        <div className="max-h-60 overflow-y-auto space-y-0.5">
                          {MODEL_CATALOG.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => {
                                onSelectModel(m.id);
                                setShowModelDropdown(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                                m.id === activeModel.id
                                  ? 'bg-[#8ab4f8]/20 text-[#8ab4f8]'
                                  : 'hover:bg-[#1e1f20] text-[#e3e3e3]'
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="font-medium truncate">{m.name}</div>
                                <div className="text-[10px] text-[#9aa0a6] truncate">
                                  {m.providerLabel} · {m.capabilityTag}
                                </div>
                              </div>
                              <span className="text-[10px] text-[#9aa0a6] shrink-0">
                                {m.category === 'local' ? 'Local' : 'Cloud'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={toggleVoice}
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        listening
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'text-[#c4c7c5] hover:text-white hover:bg-[#282a2c]'
                      }`}
                      title="Voice input"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    {isStreaming ? (
                      <button
                        onClick={onStopStreaming}
                        className="w-8 h-8 rounded-full bg-rose-500 hover:bg-rose-400 text-white flex items-center justify-center transition-colors cursor-pointer"
                        title="Stop generation"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    ) : (
                      <button
                        onClick={handleSubmit}
                        disabled={!input.trim() && attachments.length === 0}
                        className="w-8 h-8 rounded-full bg-[#e3e3e3] hover:bg-white disabled:bg-[#282a2c] disabled:text-[#5f6368] text-[#131314] flex items-center justify-center transition-colors cursor-pointer"
                        title="Send"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PREVIEW PANE */}
        {activeTab === 'preview' && (
          <PreviewPane
            files={project.files}
            runtimeErrors={runtimeErrors}
            isFixing={isStreaming}
            onReportError={onReportError}
            onClearErrors={onClearErrors}
            onFixErrors={onFixErrors}
          />
        )}

        {/* CODE INSPECTOR PANE */}
        {activeTab === 'code' && (
          <div className="flex-1 flex min-h-0 bg-[#131314]">
            <div className="w-56 sm:w-64 border-r border-[#3c4043] bg-[#1e1f20] flex flex-col shrink-0">
              <div className="h-11 px-3 border-b border-[#3c4043] flex items-center justify-between">
                <span className="text-xs font-medium text-[#c4c7c5]">
                  Files ({fileList.length})
                </span>
                <button
                  onClick={() => setAddingFile(true)}
                  className="p-1 rounded hover:bg-[#282a2c] text-[#9aa0a6] hover:text-white cursor-pointer"
                  title="New file"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {addingFile && (
                <div className="p-2 border-b border-[#3c4043] flex items-center gap-1">
                  <input
                    autoFocus
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newFileName.trim()) {
                        onCreateFile(newFileName.trim());
                        setSelectedCodeFile(newFileName.trim());
                        setNewFileName('');
                        setAddingFile(false);
                      } else if (e.key === 'Escape') {
                        setAddingFile(false);
                      }
                    }}
                    placeholder="src/utils.ts"
                    className="flex-1 bg-[#131314] border border-[#3c4043] rounded px-2 py-1 text-xs font-mono text-white outline-none"
                  />
                </div>
              )}
              <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
                {fileList.map((fp) => (
                  <button
                    key={fp}
                    onClick={() => setSelectedCodeFile(fp)}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono text-left truncate cursor-pointer ${
                      selectedCodeFile === fp
                        ? 'bg-[#282a2c] text-[#8ab4f8]'
                        : 'text-[#c4c7c5] hover:bg-[#282a2c]/60'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{fp}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0">
              <div className="h-11 px-4 border-b border-[#3c4043] bg-[#1e1f20] flex items-center justify-between">
                <span className="font-mono text-xs text-[#e3e3e3] truncate">
                  {selectedCodeFile}
                </span>
                <button
                  onClick={() => onSetTab('preview')}
                  className="px-3 py-1 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-xs text-white cursor-pointer"
                >
                  Run Preview
                </button>
              </div>
              <textarea
                value={project.files[selectedCodeFile] || ''}
                onChange={(e) => onUpdateFile(selectedCodeFile, e.target.value)}
                spellCheck={false}
                className="flex-1 w-full p-4 bg-[#131314] text-[#d2d5d9] font-mono text-[13px] leading-relaxed resize-none outline-none"
              />
            </div>
          </div>
        )}

        {/* SHARE PANE */}
        {activeTab === 'share' && (
          <SharePanel
            project={project}
            onDownloadHtml={onExportHtml}
            onDownloadZip={onExportZip}
            onToast={onToast}
          />
        )}

        {/* PUBLISH & CONVERT TO APK PANE */}
        {activeTab === 'publish' && (
          <PublishApkPanel
            project={project}
            onSaveApkConfig={onSaveApkConfig}
            onInjectFiles={(newFiles, label) => onInjectFiles(newFiles, label)}
            onDownloadSingleHtml={onExportHtml}
            onGoToGitHub={() => onSetTab('github')}
            onToast={onToast}
          />
        )}

        {/* VERSIONS PANE */}
        {activeTab === 'versions' && (
          <VersionsPanel
            project={project}
            onCreateSnapshot={(label) => onCreateSnapshot(label)}
            onRestoreSnapshot={onRestoreSnapshot}
          />
        )}

        {/* GITHUB SYNC & COMMIT PANE */}
        {activeTab === 'github' && (
          <GitHubPanel
            project={project}
            githubAuth={githubAuth}
            onUpdateGitHubAuth={onUpdateGitHubAuth}
            onUpdateProjectGitHub={onUpdateProjectGitHub}
            onApplyPulledFiles={onApplyPulledFiles}
            onIncludeApkWorkflow={(yml) =>
              onInjectFiles({ '.github/workflows/build-apk.yml': yml }, 'Added APK GitHub workflow')
            }
            onRecordVersionCommit={(sha, label) => onCreateSnapshot(label, sha)}
            onToast={onToast}
          />
        )}
      </div>

      {/* Google AI Studio Bottom Bar */}
      <div className="h-13 px-3 sm:px-5 bg-[#1e1f20] border-t border-[#3c4043]/70 flex items-center justify-between gap-3 shrink-0 relative">
        <button
          onClick={onBackToWelcome}
          className="p-2 rounded-full text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
          title="Back to Playground"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Segmented Toggle: Chat | Preview */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-[#131314] border border-[#3c4043]">
          <button
            onClick={() => onSetTab('chat')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#282a2c] text-white'
                : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            Chat
          </button>
          <button
            onClick={() => onSetTab('preview')}
            className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-[#282a2c] text-white'
                : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            Preview
            {runtimeErrors.length > 0 && (
              <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-rose-500" />
            )}
          </button>
        </div>

        {/* Right Utility Icons: Folder/Export + More (...) */}
        <div className="flex items-center gap-1 relative">
          <button
            onClick={() => {
              setShowExportMenu((v) => !v);
              setShowBottomSheet(false);
            }}
            className="p-2 rounded-full text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Files & Export"
          >
            <FolderArchive className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setShowBottomSheet(true);
              setShowExportMenu(false);
            }}
            className="p-2 rounded-full text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Actions menu"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {showExportMenu && (
            <div className="absolute right-8 bottom-12 w-56 bg-[#282a2c] border border-[#3c4043] rounded-xl p-1.5 shadow-2xl z-40">
              <button
                onClick={() => {
                  onSetTab('code');
                  setShowExportMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#e3e3e3] hover:bg-[#1e1f20] cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#8ab4f8]" />
                <span>Inspect / Edit Code ({fileList.length})</span>
              </button>
              <button
                onClick={() => {
                  onExportHtml();
                  setShowExportMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#e3e3e3] hover:bg-[#1e1f20] cursor-pointer"
              >
                <FileCode2 className="w-4 h-4 text-emerald-400" />
                <span>Download Single HTML</span>
              </button>
              <button
                onClick={() => {
                  onExportZip();
                  setShowExportMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#e3e3e3] hover:bg-[#1e1f20] cursor-pointer"
              >
                <FolderArchive className="w-4 h-4 text-amber-400" />
                <span>Download Project ZIP</span>
              </button>
              <button
                onClick={() => {
                  onSetTab('publish');
                  setShowExportMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#e3e3e3] hover:bg-[#1e1f20] cursor-pointer"
              >
                <Globe className="w-4 h-4 text-purple-400" />
                <span>Convert to APK / Publish</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2x2 Bottom Sheet Menu (Remix, Sharing, Publish, Settings) */}
      {showBottomSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowBottomSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#1e1f20] border border-[#3c4043] rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9aa0a6]">Workspace Actions</span>
              <button
                onClick={() => setShowBottomSheet(false)}
                className="p-1 rounded-full text-[#9aa0a6] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setShowBottomSheet(false);
                  onRemixProject();
                }}
                className="aspect-square rounded-2xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] flex flex-col items-center justify-center gap-2.5 p-4 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-[#131314] flex items-center justify-center">
                  <GitFork className="w-5 h-5 text-[#8ab4f8]" />
                </div>
                <span className="text-xs font-medium text-white">Remix</span>
              </button>

              <button
                onClick={() => {
                  setShowBottomSheet(false);
                  onSetTab('share');
                }}
                className="aspect-square rounded-2xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] flex flex-col items-center justify-center gap-2.5 p-4 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-[#131314] flex items-center justify-center">
                  <Share2 className="w-5 h-5 text-purple-400" />
                </div>
                <span className="text-xs font-medium text-white">Sharing</span>
              </button>

              <button
                onClick={() => {
                  setShowBottomSheet(false);
                  onSetTab('publish');
                }}
                className="aspect-square rounded-2xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] flex flex-col items-center justify-center gap-2.5 p-4 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-[#131314] flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                </div>
                <span className="text-xs font-medium text-white">Publish</span>
              </button>

              <button
                onClick={() => {
                  setShowBottomSheet(false);
                  onOpenSettings();
                }}
                className="aspect-square rounded-2xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] flex flex-col items-center justify-center gap-2.5 p-4 transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-[#131314] flex items-center justify-center">
                  <Settings className="w-5 h-5 text-amber-400" />
                </div>
                <span className="text-xs font-medium text-white">Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
