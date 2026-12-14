export type ProviderId =
  | 'pollinations'
  | 'puter'
  | 'openrouter'
  | 'groq'
  | 'cerebras'
  | 'gemini'
  | 'ollama'
  | 'webllm';

export type ModelCategory = 'online' | 'local';

export type FrameworkId = 'react' | 'canvas2d' | 'threejs' | 'vanilla';

export type WorkspaceTab =
  | 'chat'
  | 'preview'
  | 'code'
  | 'share'
  | 'publish'
  | 'versions'
  | 'github';

export interface ModelOption {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  category: ModelCategory;
  capabilityTag: string;
  description: string;
  vramHint?: string;
  requiresKey?: boolean;
  pullCommand?: string;
  recommended?: boolean;
}

export interface FileDiffSnapshot {
  before?: string;
  after: string;
}

export interface ActionHistoryEntry {
  id: string;
  timestamp: number;
  modelName: string;
  durationLabel: string;
  editedFiles: string[];
  fileSnapshots?: Record<string, FileDiffSnapshot>;
  buildStatus: 'success' | 'error' | 'building';
  errorMessage?: string;
}

export interface ChatAttachment {
  name: string;
  dataUrl: string;
  mimeType: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  modelName?: string;
  provider?: ProviderId;
  editedFiles?: string[];
  durationMs?: number;
  attachments?: ChatAttachment[];
  isErrorFix?: boolean;
}

export interface VersionSnapshot {
  id: string;
  timestamp: number;
  label: string;
  files: Record<string, string>;
  commitSha?: string;
  modelName?: string;
}

export interface ProjectGitHubMeta {
  owner: string;
  repo: string;
  branch: string;
  lastSyncedSha?: string;
  lastSyncedAt?: number;
}

export interface ApkConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  orientation: 'portrait' | 'landscape';
  themeColor: string;
  wrapperMode: 'capacitor' | 'cordova' | 'pwa';
  iconDataUrl?: string;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  framework: FrameworkId;
  createdAt: number;
  updatedAt: number;
  files: Record<string, string>;
  messages: ChatMessage[];
  actionHistory: ActionHistoryEntry[];
  versions?: VersionSnapshot[];
  github?: ProjectGitHubMeta;
  apkConfig?: ApkConfig;
  customInstruction?: string;
}

export interface ApiKeys {
  openrouter: string;
  groq: string;
  cerebras: string;
  gemini: string;
}

export interface GitHubAuthState {
  token: string;
  username: string;
  avatarUrl: string;
}

export interface StudioSettings {
  activeModelId: string;
  autoFailover: boolean;
  autoFixErrors: boolean;
  ollamaUrl: string;
  customInstruction: string;
  defaultFramework: FrameworkId;
}

export interface RuntimeError {
  id: string;
  message: string;
  source?: string;
  line?: number;
  col?: number;
  stack?: string;
  timestamp: number;
}

export interface GalleryTemplate {
  id: string;
  title: string;
  category: string;
  framework: FrameworkId;
  description: string;
  accentColor: string;
  files: Record<string, string>;
  initialPrompt: string;
  initialResponse: string;
}

export type SidebarSection =
  | 'playground'
  | 'history'
  | 'my-apps'
  | 'gallery'
  | 'passport'
  | 'dashboard'
  | 'docs';
