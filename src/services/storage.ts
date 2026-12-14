import { ApiKeys, GitHubAuthState, Project, StudioSettings } from '../types/studio';
import { DEFAULT_SYSTEM_INSTRUCTION } from '../data/models';

const DB_NAME = 'neon_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';

const LS_PROJECTS_FALLBACK = 'neon_studio_projects_v1';
const LS_ACTIVE_PROJECT = 'neon_studio_active_project_v1';
const LS_SETTINGS = 'neon_studio_settings_v1';
const LS_API_KEYS = 'neon_studio_api_keys_v1';
const LS_GITHUB_AUTH = 'neon_studio_github_auth_v1';

export const DEFAULT_SETTINGS: StudioSettings = {
  activeModelId: 'pollinations-openai-fast',
  autoFailover: true,
  autoFixErrors: false,
  ollamaUrl: 'http://localhost:11434',
  customInstruction: DEFAULT_SYSTEM_INSTRUCTION,
  defaultFramework: 'canvas2d',
};

export const DEFAULT_API_KEYS: ApiKeys = {
  openrouter: '',
  groq: '',
  cerebras: '',
  gemini: '',
};

export const DEFAULT_GITHUB_AUTH: GitHubAuthState = {
  token: '',
  username: 'Plutolikegames123',
  avatarUrl: '',
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadProjectsFromStorage(): Promise<Project[]> {
  try {
    const db = await openDB();
    const projects = await new Promise<Project[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Project[]) || []);
      req.onerror = () => reject(req.error);
    });
    if (projects.length > 0) {
      return projects.sort((a, b) => b.updatedAt - a.updatedAt);
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_PROJECTS_FALLBACK);
    if (raw) {
      const parsed = JSON.parse(raw) as Project[];
      return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
    }
  } catch {
    // ignore
  }
  return [];
}

export async function saveProjectsToStorage(projects: Project[]): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      const clearReq = store.clear();
      clearReq.onsuccess = () => {
        for (const p of projects) {
          store.put(p);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback handled below
  }

  try {
    localStorage.setItem(LS_PROJECTS_FALLBACK, JSON.stringify(projects));
  } catch {
    // localStorage quota exceeded is fine since IndexedDB stores larger files
  }
}

export function loadActiveProjectId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_PROJECT);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(LS_ACTIVE_PROJECT, id);
    } else {
      localStorage.removeItem(LS_ACTIVE_PROJECT);
    }
  } catch {
    // ignore
  }
}

export function loadSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    if (raw) {
      const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as StudioSettings;
      const migrated = localStorage.getItem('neon_studio_migrated_pollinations_v1');
      if (!migrated) {
        localStorage.setItem('neon_studio_migrated_pollinations_v1', '1');
        if (parsed.activeModelId === 'claude-sonnet-4') {
          parsed.activeModelId = 'pollinations-openai-fast';
          saveSettings(parsed);
        }
      }
      return parsed;
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: StudioSettings): void {
  try {
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadApiKeys(): ApiKeys {
  try {
    const raw = localStorage.getItem(LS_API_KEYS);
    if (raw) {
      return { ...DEFAULT_API_KEYS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_API_KEYS };
}

export function saveApiKeys(keys: ApiKeys): void {
  try {
    localStorage.setItem(LS_API_KEYS, JSON.stringify(keys));
  } catch {
    // ignore
  }
}

export function loadGitHubAuth(): GitHubAuthState {
  try {
    const raw = localStorage.getItem(LS_GITHUB_AUTH);
    if (raw) {
      return { ...DEFAULT_GITHUB_AUTH, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_GITHUB_AUTH };
}

export function saveGitHubAuth(auth: GitHubAuthState): void {
  try {
    localStorage.setItem(LS_GITHUB_AUTH, JSON.stringify(auth));
  } catch {
    // ignore
  }
}
