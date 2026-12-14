import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MODEL_CATALOG } from './data/models';
import { createPreloadedDemoProject, GALLERY_TEMPLATES } from './data/templates';
import {
  ActionHistoryEntry,
  ApiKeys,
  ApkConfig,
  ChatAttachment,
  ChatMessage,
  FrameworkId,
  GalleryTemplate,
  GitHubAuthState,
  ModelOption,
  Project,
  ProjectGitHubMeta,
  RuntimeError,
  SidebarSection,
  StudioSettings,
  VersionSnapshot,
  WorkspaceTab,
} from './types/studio';
import {
  loadActiveProjectId,
  loadApiKeys,
  loadGitHubAuth,
  loadProjectsFromStorage,
  loadSettings,
  saveActiveProjectId,
  saveApiKeys,
  saveGitHubAuth,
  saveProjectsToStorage,
  saveSettings,
} from './services/storage';
import {
  OllamaScanResult,
  scanOllamaModels,
  streamChat,
  webllmManager,
  WebLLMStatus,
} from './services/aiRouter';
import { buildSlidingMessages, formatDuration, parseFileEdits } from './services/fileParser';
import { exportProjectZip, exportSingleHtml } from './services/exportService';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WorkspaceView } from './components/WorkspaceView';
import {
  AdvancedSettingsModal,
  ApiKeyManagerModal,
  LocalModelManagerModal,
  PublishModal,
  SearchModal,
} from './components/Modals';
import { ExploreViews } from './components/ExploreViews';

function decodeSharedProjectFromHash(): Project | null {
  try {
    const hash = window.location.hash;
    if (!hash.startsWith('#share=')) return null;
    const rawB64 = hash.slice(7).replace(/-/g, '+').replace(/_/g, '/');
    const pad = rawB64.length % 4 ? '='.repeat(4 - (rawB64.length % 4)) : '';
    const bin = atob(rawB64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as {
      title?: string;
      framework?: FrameworkId;
      files?: Record<string, string>;
    };
    if (!parsed.files || typeof parsed.files !== 'object') return null;
    const now = Date.now();
    return {
      id: `shared-${now}`,
      title: parsed.title ? `${parsed.title} (Shared)` : 'Shared App',
      framework: parsed.framework || 'react',
      createdAt: now,
      updatedAt: now,
      files: parsed.files,
      messages: [
        {
          id: `msg-${now}`,
          role: 'assistant',
          modelName: 'NEON Share',
          content: `Loaded shared app **${parsed.title || 'App'}** (${Object.keys(parsed.files).length} files). Click **Preview** to run or **Remix** to fork.`,
          timestamp: now,
        },
      ],
      actionHistory: [],
      versions: [
        {
          id: `ver-${now}`,
          timestamp: now,
          label: 'Imported from Share Link',
          files: { ...parsed.files },
        },
      ],
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SidebarSection>('playground');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('chat');
  const [hydrated, setHydrated] = useState(false);

  const [settings, setSettings] = useState<StudioSettings>(() => loadSettings());
  const [apiKeys, setApiKeys] = useState<ApiKeys>(() => loadApiKeys());
  const [githubAuth, setGithubAuth] = useState<GitHubAuthState>(() => loadGitHubAuth());

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);

  // Modals
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showApiKeysModal, setShowApiKeysModal] = useState(false);
  const [showLocalModal, setShowLocalModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Runtime status
  const [hasServerGeminiKey, setHasServerGeminiKey] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<OllamaScanResult & { checking: boolean }>({
    online: false,
    models: [],
    checking: false,
  });
  const [webllmStatus, setWebllmStatus] = useState<WebLLMStatus>(() => webllmManager.getStatus());

  // Streaming & Error Loop
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingStartTime, setStreamingStartTime] = useState<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [runtimeErrors, setRuntimeErrors] = useState<RuntimeError[]>([]);
  const autoFixAttemptedRef = useRef<string | null>(null);

  const [notifications, setNotifications] = useState<{ id: string; text: string; time: string }[]>(
    []
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const addNotification = useCallback((text: string) => {
    setNotifications((prev) => [
      { id: `${Date.now()}`, text, time: new Date().toLocaleTimeString() },
      ...prev.slice(0, 14),
    ]);
  }, []);

  // Hydrate projects on mount (plus #share= hash support)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const shared = decodeSharedProjectFromHash();
      const loaded = await loadProjectsFromStorage();
      if (!mounted) return;

      let nextProjects = loaded;
      if (nextProjects.length === 0) {
        nextProjects = [createPreloadedDemoProject()];
      } else {
        // Ensure existing demo project gets pre-filled GitHub config if missing
        nextProjects = nextProjects.map((p) =>
          p.id === 'demo-squishy-target-rush' && !p.github
            ? {
                ...p,
                github: {
                  owner: 'Plutolikegames123',
                  repo: 'Ai-naku-run',
                  branch: 'main',
                  lastSyncedAt: p.updatedAt,
                },
              }
            : p
        );
      }

      if (shared) {
        nextProjects = [shared, ...nextProjects];
        setProjects(nextProjects);
        setActiveProjectId(shared.id);
        setWorkspaceTab('preview');
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } else {
        setProjects(nextProjects);
        const savedId = loadActiveProjectId();
        if (savedId && nextProjects.some((p) => p.id === savedId)) {
          setActiveProjectId(savedId);
        } else {
          setActiveProjectId(nextProjects[0].id);
        }
      }

      await saveProjectsToStorage(nextProjects);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist projects whenever updated
  useEffect(() => {
    if (!hydrated) return;
    saveProjectsToStorage(projects);
  }, [projects, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveActiveProjectId(activeProjectId);
  }, [activeProjectId, hydrated]);

  // Scan Ollama & health check + WebLLM listener
  const runOllamaScan = useCallback(async () => {
    setOllamaStatus((prev) => ({ ...prev, checking: true }));
    const res = await scanOllamaModels(settings.ollamaUrl);
    setOllamaStatus({ ...res, checking: false });
  }, [settings.ollamaUrl]);

  useEffect(() => {
    runOllamaScan();
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHasServerGeminiKey(Boolean(d?.hasServerGeminiKey)))
      .catch(() => {});
    return webllmManager.subscribe(setWebllmStatus);
  }, [runOllamaScan]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const activeModel = useMemo(
    () => MODEL_CATALOG.find((m) => m.id === settings.activeModelId) || MODEL_CATALOG[0],
    [settings.activeModelId]
  );

  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const updateApiKeys = useCallback(
    (next: ApiKeys) => {
      setApiKeys(next);
      saveApiKeys(next);
      showToast('API keys saved locally');
    },
    [showToast]
  );

  const updateGitHubAuth = useCallback((next: GitHubAuthState) => {
    setGithubAuth(next);
    saveGitHubAuth(next);
  }, []);

  const mutateProject = useCallback((projectId: string, updater: (p: Project) => Project) => {
    setProjects((prev) => prev.map((p) => (p.id === projectId ? updater(p) : p)));
  }, []);

  const runAiTurn = useCallback(
    async (
      targetProject: Project,
      userText: string,
      attachments: ChatAttachment[] = [],
      isErrorFix = false
    ) => {
      if (isStreaming) return;
      const startTs = Date.now();
      const userMsg: ChatMessage = {
        id: `msg-${startTs}-u`,
        role: 'user',
        content: userText,
        timestamp: startTs,
        attachments: attachments.length > 0 ? attachments : undefined,
        isErrorFix,
      };

      const updatedMessages = [...targetProject.messages, userMsg];
      mutateProject(targetProject.id, (p) => ({
        ...p,
        messages: updatedMessages,
        updatedAt: startTs,
      }));

      setIsStreaming(true);
      setStreamingText('');
      setStreamingStartTime(startTs);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const { systemInstruction, promptMessages } = buildSlidingMessages(
        updatedMessages,
        targetProject.files,
        targetProject.framework,
        targetProject.customInstruction || settings.customInstruction
      );

      let chosenModel: ModelOption = activeModel;

      await streamChat({
        modelOption: activeModel,
        messages: promptMessages,
        systemInstruction,
        settings,
        apiKeys,
        signal: controller.signal,
        onFailoverModel: (nextModel, reason) => {
          chosenModel = nextModel;
          updateSettings({ activeModelId: nextModel.id });
          const note = `Auto-failover to ${nextModel.name} (${reason.slice(0, 60)})`;
          addNotification(note);
          showToast(note);
        },
        onToken: (tok) => {
          setStreamingText((prev) => prev + tok);
        },
        onDone: (fullText) => {
          const endTs = Date.now();
          const durationMs = endTs - startTs;
          const editedMap = parseFileEdits(fullText);
          const editedKeys = Object.keys(editedMap);

          const assistantMsg: ChatMessage = {
            id: `msg-${endTs}-a`,
            role: 'assistant',
            content: fullText,
            timestamp: endTs,
            modelName: chosenModel.name,
            provider: chosenModel.provider,
            editedFiles: editedKeys.length > 0 ? editedKeys : undefined,
            durationMs,
            isErrorFix,
          };

          mutateProject(targetProject.id, (p) => {
            const nextFiles = { ...p.files, ...editedMap };
            const snapshots: Record<string, { before?: string; after: string }> = {};
            for (const fp of editedKeys) {
              snapshots[fp] = { before: p.files[fp], after: editedMap[fp] };
            }
            const nextActionHistory: ActionHistoryEntry[] =
              editedKeys.length > 0
                ? [
                    ...p.actionHistory,
                    {
                      id: `act-${endTs}`,
                      timestamp: endTs,
                      modelName: `${chosenModel.name} (${chosenModel.providerLabel})`,
                      durationLabel: formatDuration(durationMs),
                      editedFiles: editedKeys,
                      fileSnapshots: snapshots,
                      buildStatus: 'success',
                    },
                  ]
                : p.actionHistory;

            const nextVersions: VersionSnapshot[] =
              editedKeys.length > 0
                ? [
                    ...(p.versions || []),
                    {
                      id: `ver-${endTs}`,
                      timestamp: endTs,
                      label: isErrorFix
                        ? `Auto-fix (${editedKeys.length} files)`
                        : `${chosenModel.name} edit (${editedKeys.length} files)`,
                      files: nextFiles,
                      modelName: chosenModel.name,
                    },
                  ]
                : p.versions || [];

            return {
              ...p,
              files: nextFiles,
              messages: [...p.messages, assistantMsg],
              actionHistory: nextActionHistory,
              versions: nextVersions,
              updatedAt: endTs,
            };
          });

          if (editedKeys.length > 0) {
            setRuntimeErrors([]);
            autoFixAttemptedRef.current = null;
          }
          setIsStreaming(false);
          setStreamingText('');
          setStreamingStartTime(null);
          abortControllerRef.current = null;
        },
        onError: (err) => {
          setIsStreaming(false);
          setStreamingText('');
          setStreamingStartTime(null);
          abortControllerRef.current = null;

          if (err.name === 'AbortError') {
            showToast('Generation stopped');
            return;
          }

          const endTs = Date.now();
          const errMsg: ChatMessage = {
            id: `msg-${endTs}-err`,
            role: 'assistant',
            content: `**Provider Error (${chosenModel.name}):** ${err.message}\n\nTip: Switch to another Online/Local model in **Settings**, add an API key, or enable **Auto-Failover**.`,
            timestamp: endTs,
            modelName: chosenModel.name,
            provider: chosenModel.provider,
          };

          mutateProject(targetProject.id, (p) => ({
            ...p,
            messages: [...p.messages, errMsg],
            updatedAt: endTs,
          }));
          showToast(err.message);
        },
      });
    },
    [
      isStreaming,
      activeModel,
      settings,
      apiKeys,
      mutateProject,
      updateSettings,
      addNotification,
      showToast,
    ]
  );

  // Create a new project from Welcome Screen prompt
  const handleStartFromWelcome = useCallback(
    (prompt: string, attachments: ChatAttachment[]) => {
      const now = Date.now();
      const shortTitle =
        prompt
          .split(/\s+/)
          .slice(0, 5)
          .join(' ')
          .replace(/[^\w\s-]/g, '')
          .trim() || 'Untitled App';

      const newProj: Project = {
        id: `proj-${now}`,
        title: shortTitle.length > 36 ? shortTitle.slice(0, 36) : shortTitle,
        framework: settings.defaultFramework,
        createdAt: now,
        updatedAt: now,
        files: {},
        messages: [],
        actionHistory: [],
        versions: [],
        github: {
          owner: githubAuth.username || 'Plutolikegames123',
          repo: 'Ai-naku-run',
          branch: 'main',
        },
      };

      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setActiveSection('playground');
      setWorkspaceTab('chat');
      setRuntimeErrors([]);
      runAiTurn(newProj, prompt, attachments);
    },
    [settings.defaultFramework, githubAuth.username, runAiTurn]
  );

  const handleUseTemplate = useCallback(
    (tpl: GalleryTemplate) => {
      const now = Date.now();
      const fileKeys = Object.keys(tpl.files);
      const proj: Project = {
        id: `proj-${now}`,
        title: tpl.title,
        description: tpl.description,
        framework: tpl.framework,
        createdAt: now,
        updatedAt: now,
        files: { ...tpl.files },
        github: {
          owner: githubAuth.username || 'Plutolikegames123',
          repo: 'Ai-naku-run',
          branch: 'main',
        },
        versions: [
          {
            id: `ver-${now}`,
            timestamp: now,
            label: `Loaded from ${tpl.title} template`,
            files: { ...tpl.files },
          },
        ],
        actionHistory: [
          {
            id: `act-${now}`,
            timestamp: now,
            modelName: 'NEON Gallery Template',
            durationLabel: 'Loaded instantly',
            editedFiles: fileKeys,
            buildStatus: 'success',
          },
        ],
        messages: [
          {
            id: `msg-${now}-u`,
            role: 'user',
            content: tpl.initialPrompt,
            timestamp: now - 1000,
          },
          {
            id: `msg-${now}-a`,
            role: 'assistant',
            content: tpl.initialResponse,
            modelName: 'NEON Studio',
            editedFiles: fileKeys,
            timestamp: now,
          },
        ],
      };

      setProjects((prev) => [proj, ...prev]);
      setActiveProjectId(proj.id);
      setActiveSection('playground');
      setWorkspaceTab('preview');
      setRuntimeErrors([]);
    },
    [githubAuth.username]
  );

  const handleDuplicateProject = useCallback(
    (id: string) => {
      const orig = projects.find((p) => p.id === id);
      if (!orig) return;
      const now = Date.now();
      const copy: Project = {
        ...orig,
        id: `proj-${now}`,
        title: `${orig.title} (Remix)`,
        createdAt: now,
        updatedAt: now,
        files: { ...orig.files },
        versions: [
          {
            id: `ver-${now}`,
            timestamp: now,
            label: `Remixed from ${orig.title}`,
            files: { ...orig.files },
          },
        ],
      };
      setProjects((prev) => [copy, ...prev]);
      setActiveProjectId(copy.id);
      setActiveSection('playground');
      setWorkspaceTab('chat');
      showToast('Project remixed into new workspace');
    },
    [projects, showToast]
  );

  const handleDeleteProject = useCallback(
    (id: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (activeProjectId === id) {
        setActiveProjectId(null);
      }
      showToast('App deleted');
    },
    [activeProjectId, showToast]
  );

  const handleFixErrors = useCallback(() => {
    if (!activeProject || runtimeErrors.length === 0 || isStreaming) return;
    const summary = runtimeErrors
      .slice(0, 3)
      .map(
        (e, i) =>
          `${i + 1}. ${e.message}${e.source ? ` (${e.source}:${e.line || 0})` : ''}${
            e.stack ? `\nStack:\n${e.stack.slice(0, 600)}` : ''
          }`
      )
      .join('\n\n');

    const fixPrompt = `The live preview sandbox detected runtime error(s). Please diagnose the root cause and output the COMPLETE fixed file(s) using \`\`\`file:path/to/file\`\`\` blocks so the preview runs cleanly with zero errors:\n\n${summary}`;

    setWorkspaceTab('chat');
    runAiTurn(activeProject, fixPrompt, [], true);
  }, [activeProject, runtimeErrors, isStreaming, runAiTurn]);

  const handleReportError = useCallback((err: RuntimeError) => {
    setRuntimeErrors((prev) => {
      if (prev.some((p) => p.message === err.message)) return prev;
      return [err, ...prev].slice(0, 8);
    });
  }, []);

  // Optional auto-fix trigger when enabled in settings
  useEffect(() => {
    if (settings.autoFixErrors && runtimeErrors.length > 0 && activeProject && !isStreaming) {
      const signature = `${activeProject.id}:${runtimeErrors[0].message}`;
      if (autoFixAttemptedRef.current !== signature) {
        autoFixAttemptedRef.current = signature;
        handleFixErrors();
      }
    }
  }, [settings.autoFixErrors, runtimeErrors, activeProject, isStreaming, handleFixErrors]);

  const handleUpdateFramework = useCallback(
    (fw: FrameworkId) => {
      updateSettings({ defaultFramework: fw });
      if (activeProject) {
        mutateProject(activeProject.id, (p) => ({ ...p, framework: fw }));
      }
    },
    [updateSettings, activeProject, mutateProject]
  );

  return (
    <div className="h-screen w-screen bg-[#131314] text-[#e3e3e3] flex overflow-hidden">
      {/* Left Navigation Sidebar */}
      <Sidebar
        isOpen={mobileSidebarOpen}
        isDesktopCollapsed={desktopSidebarCollapsed}
        activeSection={activeSection}
        hasActiveProject={Boolean(activeProject)}
        notifications={notifications}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapse={() => setDesktopSidebarCollapsed((v) => !v)}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec === 'playground') {
            setActiveProjectId(null);
          }
          setMobileSidebarOpen(false);
        }}
        onNewApp={() => {
          setActiveProjectId(null);
          setActiveSection('playground');
          setMobileSidebarOpen(false);
        }}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenApiKeys={() => setShowApiKeysModal(true)}
        onOpenLocalModels={() => setShowLocalModal(true)}
        onOpenSearch={() => setShowSearchModal(true)}
      />

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        <TopBar
          activeProject={activeSection === 'playground' ? activeProject : null}
          activeModel={activeModel}
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setMobileSidebarOpen((v) => !v);
            } else {
              setDesktopSidebarCollapsed((v) => !v);
            }
          }}
          onRenameProject={(title) => {
            if (activeProject) {
              mutateProject(activeProject.id, (p) => ({ ...p, title }));
            }
          }}
          onNewProject={() => {
            setActiveProjectId(null);
            setActiveSection('playground');
          }}
          onOpenSettings={() => setShowSettingsModal(true)}
          onOpenPublish={() => {
            if (activeProject) {
              setActiveSection('playground');
              setWorkspaceTab('publish');
            } else {
              setShowPublishModal(true);
            }
          }}
        />

        {activeSection !== 'playground' ? (
          <ExploreViews
            section={activeSection}
            projects={projects}
            templates={GALLERY_TEMPLATES}
            activeModel={activeModel}
            ollamaStatus={ollamaStatus}
            webllmStatus={webllmStatus}
            onOpenProject={(id, tab = 'chat') => {
              setActiveProjectId(id);
              setActiveSection('playground');
              setWorkspaceTab(tab);
              setRuntimeErrors([]);
            }}
            onDeleteProject={handleDeleteProject}
            onDuplicateProject={handleDuplicateProject}
            onUseTemplate={handleUseTemplate}
            onNewApp={() => {
              setActiveProjectId(null);
              setActiveSection('playground');
            }}
            onOpenLocalManager={() => setShowLocalModal(true)}
            onOpenSettings={() => setShowSettingsModal(true)}
          />
        ) : activeProject ? (
          <WorkspaceView
            project={activeProject}
            activeModel={activeModel}
            githubAuth={githubAuth}
            isStreaming={isStreaming}
            streamingText={streamingText}
            streamingStartTime={streamingStartTime}
            activeTab={workspaceTab}
            runtimeErrors={runtimeErrors}
            onSetTab={setWorkspaceTab}
            onBackToWelcome={() => setActiveProjectId(null)}
            onSelectModel={(modelId) => updateSettings({ activeModelId: modelId })}
            onSendMessage={(content, atts) => runAiTurn(activeProject, content, atts)}
            onStopStreaming={() => abortControllerRef.current?.abort()}
            onUpdateFile={(path, content) => {
              mutateProject(activeProject.id, (p) => ({
                ...p,
                files: { ...p.files, [path]: content },
                updatedAt: Date.now(),
              }));
            }}
            onCreateFile={(path) => {
              mutateProject(activeProject.id, (p) => ({
                ...p,
                files: { ...p.files, [path]: '' },
                updatedAt: Date.now(),
              }));
            }}
            onInjectFiles={(newFiles, label) => {
              const merged = { ...activeProject.files, ...newFiles };
              const now = Date.now();
              mutateProject(activeProject.id, (p) => ({
                ...p,
                files: { ...p.files, ...newFiles },
                versions: [
                  ...(p.versions || []),
                  {
                    id: `ver-${now}`,
                    timestamp: now,
                    label,
                    files: { ...p.files, ...newFiles },
                  },
                ],
                updatedAt: now,
              }));
              return merged;
            }}
            onReportError={handleReportError}
            onClearErrors={() => setRuntimeErrors([])}
            onFixErrors={handleFixErrors}
            onExportHtml={() => {
              exportSingleHtml(activeProject);
              showToast('Downloaded single HTML bundle');
            }}
            onExportZip={() => {
              exportProjectZip(activeProject);
              showToast('Downloaded project ZIP');
            }}
            onOpenSettings={() => setShowSettingsModal(true)}
            onRemixProject={() => handleDuplicateProject(activeProject.id)}
            onUpdateGitHubAuth={updateGitHubAuth}
            onUpdateProjectGitHub={(meta: ProjectGitHubMeta) => {
              mutateProject(activeProject.id, (p) => ({ ...p, github: meta }));
            }}
            onApplyPulledFiles={(pulledFiles, sha) => {
              const now = Date.now();
              mutateProject(activeProject.id, (p) => ({
                ...p,
                files: pulledFiles,
                versions: [
                  ...(p.versions || []),
                  {
                    id: `ver-${now}`,
                    timestamp: now,
                    label: `Pulled from GitHub (${sha.slice(0, 7)})`,
                    files: pulledFiles,
                    commitSha: sha,
                  },
                ],
                updatedAt: now,
              }));
            }}
            onSaveApkConfig={(cfg: ApkConfig) => {
              mutateProject(activeProject.id, (p) => ({ ...p, apkConfig: cfg }));
            }}
            onCreateSnapshot={(label, commitSha) => {
              const now = Date.now();
              mutateProject(activeProject.id, (p) => ({
                ...p,
                versions: [
                  ...(p.versions || []),
                  {
                    id: `ver-${now}`,
                    timestamp: now,
                    label,
                    files: { ...p.files },
                    commitSha,
                  },
                ],
              }));
              showToast(`Saved snapshot: ${label}`);
            }}
            onRestoreSnapshot={(snap: VersionSnapshot) => {
              const now = Date.now();
              mutateProject(activeProject.id, (p) => ({
                ...p,
                files: { ...snap.files },
                updatedAt: now,
              }));
              setRuntimeErrors([]);
              showToast(`Restored "${snap.label}"`);
            }}
            onToast={showToast}
          />
        ) : (
          <WelcomeScreen
            activeModel={activeModel}
            selectedFramework={settings.defaultFramework}
            onSelectModel={(modelId) => updateSettings({ activeModelId: modelId })}
            onSelectFramework={(fw) => updateSettings({ defaultFramework: fw })}
            onSubmitPrompt={handleStartFromWelcome}
            onOpenSettings={() => setShowSettingsModal(true)}
            onOpenSquishyDemo={() => {
              const demo = projects.find((p) => p.id === 'demo-squishy-target-rush') || projects[0];
              if (demo) {
                setActiveProjectId(demo.id);
                setWorkspaceTab('preview');
              } else {
                handleUseTemplate(GALLERY_TEMPLATES[0]);
              }
            }}
          />
        )}
      </div>

      {/* Modals */}
      <AdvancedSettingsModal
        open={showSettingsModal}
        settings={settings}
        apiKeys={apiKeys}
        activeFramework={activeProject?.framework || settings.defaultFramework}
        ollamaStatus={ollamaStatus}
        webllmStatus={webllmStatus}
        hasServerGeminiKey={hasServerGeminiKey}
        onClose={() => setShowSettingsModal(false)}
        onUpdateSettings={updateSettings}
        onUpdateFramework={handleUpdateFramework}
        onOpenApiKeys={() => {
          setShowSettingsModal(false);
          setShowApiKeysModal(true);
        }}
        onOpenLocalManager={() => {
          setShowSettingsModal(false);
          setShowLocalModal(true);
        }}
      />

      <ApiKeyManagerModal
        open={showApiKeysModal}
        apiKeys={apiKeys}
        onClose={() => setShowApiKeysModal(false)}
        onSaveKeys={updateApiKeys}
      />

      <LocalModelManagerModal
        open={showLocalModal}
        settings={settings}
        ollamaStatus={ollamaStatus}
        webllmStatus={webllmStatus}
        onClose={() => setShowLocalModal(false)}
        onUpdateSettings={updateSettings}
        onScanOllama={runOllamaScan}
        onDownloadWebLLM={(modelId) => {
          webllmManager.loadModel(modelId).catch((err) => {
            showToast(err instanceof Error ? err.message : 'WebLLM download error');
          });
        }}
        onSelectModel={(modelId) => {
          updateSettings({ activeModelId: modelId });
          showToast(`Switched active model to ${modelId}`);
        }}
      />

      <PublishModal
        open={showPublishModal}
        project={activeProject}
        onClose={() => setShowPublishModal(false)}
        onDownloadHtml={() => {
          if (activeProject) {
            exportSingleHtml(activeProject);
            showToast('Downloaded standalone HTML');
          }
        }}
        onDownloadZip={() => {
          if (activeProject) {
            exportProjectZip(activeProject);
            showToast('Downloaded multi-file ZIP');
          }
        }}
      />

      <SearchModal
        open={showSearchModal}
        projects={projects}
        templates={GALLERY_TEMPLATES}
        onClose={() => setShowSearchModal(false)}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setActiveSection('playground');
          setWorkspaceTab('chat');
        }}
        onSelectTemplate={handleUseTemplate}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-16 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#282a2c] border border-[#5f6368] text-xs font-medium text-white shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
