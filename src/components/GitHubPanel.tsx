import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  GitBranch,
  GitCommit,
  RefreshCw,
  Settings,
  UploadCloud,
  DownloadCloud,
  KeyRound,
  ChevronDown,
} from 'lucide-react';
import { GitHubAuthState, Project, ProjectGitHubMeta } from '../types/studio';
import {
  commitAndPushFiles,
  fetchRecentCommits,
  fetchRepoBranches,
  fetchUserRepos,
  GitHubCommitInfo,
  GitHubRepoSummary,
  pullFromGitHub,
  verifyGitHubToken,
} from '../services/githubService';
import { buildDefaultApkConfig, generateBuildApkWorkflowYml } from '../services/apkBuilder';

interface GitHubPanelProps {
  project: Project;
  githubAuth: GitHubAuthState;
  onUpdateGitHubAuth: (auth: GitHubAuthState) => void;
  onUpdateProjectGitHub: (meta: ProjectGitHubMeta) => void;
  onApplyPulledFiles: (files: Record<string, string>, sha: string) => void;
  onIncludeApkWorkflow: (workflowYml: string) => Record<string, string>;
  onRecordVersionCommit: (sha: string, label: string) => void;
  onToast: (msg: string) => void;
}

export function GitHubPanel({
  project,
  githubAuth,
  onUpdateGitHubAuth,
  onUpdateProjectGitHub,
  onApplyPulledFiles,
  onIncludeApkWorkflow,
  onRecordVersionCommit,
  onToast,
}: GitHubPanelProps) {
  const meta: ProjectGitHubMeta = project.github || {
    owner: githubAuth.username || 'Plutolikegames123',
    repo: 'Ai-naku-run',
    branch: 'main',
  };

  const [showTokenBox, setShowTokenBox] = useState(false);
  const [tokenInput, setTokenInput] = useState(githubAuth.token);
  const [verifying, setVerifying] = useState(false);

  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [branches, setBranches] = useState<string[]>(['main']);
  const [commits, setCommits] = useState<GitHubCommitInfo[]>([]);

  const [ownerDraft, setOwnerDraft] = useState(meta.owner);
  const [repoDraft, setRepoDraft] = useState(meta.repo);
  const [branchDraft, setBranchDraft] = useState(meta.branch);
  const [commitMessage, setCommitMessage] = useState(`Update ${project.title} from NEON Studio`);
  const [includeApkYml, setIncludeApkYml] = useState(true);

  const [busyAction, setBusyAction] = useState<'push' | 'pull' | 'check' | null>(null);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'ahead' | 'behind' | 'error'>(() =>
    meta.lastSyncedSha ? 'synced' : 'synced'
  );
  const [syncDetail, setSyncDetail] = useState<string>(
    meta.lastSyncedSha
      ? 'GitHub & AI Studio are currently in sync'
      : 'GitHub & AI Studio are currently in sync'
  );
  const [copiedRepo, setCopiedRepo] = useState(false);

  useEffect(() => {
    setOwnerDraft(meta.owner);
    setRepoDraft(meta.repo);
    setBranchDraft(meta.branch);
  }, [project.id, meta.owner, meta.repo, meta.branch]);

  useEffect(() => {
    if (!githubAuth.token.trim()) return;
    fetchUserRepos(githubAuth.token)
      .then(setRepos)
      .catch(() => {});
  }, [githubAuth.token]);

  useEffect(() => {
    if (!githubAuth.token.trim() || !ownerDraft || !repoDraft) return;
    fetchRepoBranches(githubAuth.token, ownerDraft, repoDraft)
      .then((b) => {
        if (b.length > 0) setBranches(b);
      })
      .catch(() => {});
  }, [githubAuth.token, ownerDraft, repoDraft]);

  const handleSaveToken = async () => {
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      onUpdateGitHubAuth({ token: '', username: 'Plutolikegames123', avatarUrl: '' });
      setShowTokenBox(false);
      onToast('GitHub token cleared');
      return;
    }
    setVerifying(true);
    try {
      const user = await verifyGitHubToken(trimmed);
      onUpdateGitHubAuth({
        token: trimmed,
        username: user.login,
        avatarUrl: user.avatar_url,
      });
      setOwnerDraft(user.login);
      onUpdateProjectGitHub({
        ...meta,
        owner: user.login,
      });
      setShowTokenBox(false);
      onToast(`Connected as ${user.login}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid GitHub token');
    } finally {
      setVerifying(false);
    }
  };

  const handleCheckSync = async () => {
    setBusyAction('check');
    try {
      const recent = await fetchRecentCommits(
        githubAuth.token,
        ownerDraft.trim(),
        repoDraft.trim(),
        branchDraft.trim() || 'main'
      );
      setCommits(recent);
      const remoteHead = recent[0]?.sha;
      if (remoteHead && meta.lastSyncedSha && remoteHead !== meta.lastSyncedSha) {
        setSyncStatus('behind');
        setSyncDetail(`Remote is at ${remoteHead.slice(0, 7)} (local synced ${meta.lastSyncedSha.slice(0, 7)})`);
      } else {
        setSyncStatus('synced');
        setSyncDetail('GitHub & AI Studio are currently in sync');
        if (remoteHead) {
          onUpdateProjectGitHub({
            owner: ownerDraft.trim(),
            repo: repoDraft.trim(),
            branch: branchDraft.trim() || 'main',
            lastSyncedSha: remoteHead,
            lastSyncedAt: Date.now(),
          });
        }
      }
    } catch (err) {
      setSyncStatus('error');
      setSyncDetail(err instanceof Error ? err.message : 'Could not reach repository');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCommitPush = async () => {
    if (!githubAuth.token.trim()) {
      setShowTokenBox(true);
      onToast('Enter your GitHub Personal Access Token (repo scope) first');
      return;
    }
    setBusyAction('push');
    try {
      let filesToPush = { ...project.files };
      if (includeApkYml && !filesToPush['.github/workflows/build-apk.yml']) {
        const apkCfg = project.apkConfig || buildDefaultApkConfig(project);
        const yml = generateBuildApkWorkflowYml(apkCfg);
        filesToPush = onIncludeApkWorkflow(yml);
      }

      const res = await commitAndPushFiles({
        token: githubAuth.token,
        owner: ownerDraft.trim(),
        repo: repoDraft.trim(),
        branch: branchDraft.trim() || 'main',
        files: filesToPush,
        message: commitMessage.trim() || `Update ${project.title}`,
      });

      onUpdateProjectGitHub({
        owner: ownerDraft.trim(),
        repo: repoDraft.trim(),
        branch: branchDraft.trim() || 'main',
        lastSyncedSha: res.sha,
        lastSyncedAt: Date.now(),
      });
      onRecordVersionCommit(res.sha, `GitHub Push (${res.sha.slice(0, 7)})`);
      setSyncStatus('synced');
      setSyncDetail(`GitHub & AI Studio are currently in sync (${res.sha.slice(0, 7)})`);
      onToast(`Pushed commit ${res.sha.slice(0, 7)} to ${ownerDraft}/${repoDraft}`);
      handleCheckSync();
    } catch (err) {
      setSyncStatus('error');
      const msg = err instanceof Error ? err.message : 'Commit & push failed';
      setSyncDetail(msg);
      onToast(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePull = async () => {
    setBusyAction('pull');
    try {
      const res = await pullFromGitHub({
        token: githubAuth.token,
        owner: ownerDraft.trim(),
        repo: repoDraft.trim(),
        branch: branchDraft.trim() || 'main',
      });
      onApplyPulledFiles(res.files, res.sha);
      onUpdateProjectGitHub({
        owner: ownerDraft.trim(),
        repo: repoDraft.trim(),
        branch: branchDraft.trim() || 'main',
        lastSyncedSha: res.sha,
        lastSyncedAt: Date.now(),
      });
      setSyncStatus('synced');
      setSyncDetail(`Pulled ${Object.keys(res.files).length} files (${res.sha.slice(0, 7)})`);
      onToast(`Pulled ${Object.keys(res.files).length} files from GitHub`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pull failed';
      setSyncStatus('error');
      setSyncDetail(msg);
      onToast(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const fullRepoSlug = `${ownerDraft}/${repoDraft}`;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#131314]">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Account Row */}
        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#9aa0a6]">GitHub account</span>
              <button
                onClick={() => setShowTokenBox((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#282a2c] border border-[#3c4043] hover:border-[#5f6368] text-xs font-medium text-white cursor-pointer"
              >
                {githubAuth.avatarUrl ? (
                  <img
                    src={githubAuth.avatarUrl}
                    alt={githubAuth.username}
                    className="w-4 h-4 rounded-full"
                  />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] font-bold">
                    {(githubAuth.username || 'P')[0].toUpperCase()}
                  </span>
                )}
                <span>{githubAuth.username || 'Plutolikegames123'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9aa0a6]" />
              </button>
            </div>

            <button
              onClick={() => setShowTokenBox((v) => !v)}
              className="p-2 rounded-lg bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-[#c4c7c5] hover:text-white cursor-pointer"
              title="Configure GitHub Personal Access Token"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {showTokenBox && (
            <div className="p-3.5 rounded-xl bg-[#131314] border border-[#3c4043] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-white">
                <KeyRound className="w-3.5 h-3.5 text-[#8ab4f8]" />
                <span>GitHub Personal Access Token (repo scope)</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_... or github_pat_..."
                  className="flex-1 bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#8ab4f8]"
                />
                <button
                  onClick={handleSaveToken}
                  disabled={verifying}
                  className="px-4 py-2 rounded-xl bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#131314] text-xs font-semibold cursor-pointer shrink-0"
                >
                  {verifying ? 'Verifying...' : 'Connect'}
                </button>
              </div>
              <p className="text-[11px] text-[#9aa0a6]">
                Stored locally in your browser&apos;s localStorage and validated via GitHub REST API.
              </p>
            </div>
          )}

          {/* Repository Row */}
          <div className="space-y-2.5 pt-1 border-t border-[#3c4043]/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#9aa0a6]">Repository</span>
                <span className="text-xs font-semibold text-white">{fullRepoSlug}</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#282a2c] border border-[#3c4043] text-[11px] text-[#c4c7c5]">
                  <GitBranch className="w-3 h-3 text-[#8ab4f8]" />
                  <span>{branchDraft}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(fullRepoSlug).catch(() => {});
                    setCopiedRepo(true);
                    setTimeout(() => setCopiedRepo(false), 1500);
                  }}
                  className="p-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-[#c4c7c5] hover:text-white cursor-pointer"
                  title="Copy repo slug"
                >
                  {copiedRepo ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={`https://github.com/${fullRepoSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] text-[#c4c7c5] hover:text-white"
                  title="Open on GitHub"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Editable Owner/Repo/Branch selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {repos.length > 0 ? (
                <select
                  value={`${ownerDraft}/${repoDraft}`}
                  onChange={(e) => {
                    const [o, r] = e.target.value.split('/');
                    if (o && r) {
                      setOwnerDraft(o);
                      setRepoDraft(r);
                      onUpdateProjectGitHub({ ...meta, owner: o, repo: r, branch: branchDraft });
                    }
                  }}
                  className="sm:col-span-2 bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  {!repos.some((r) => r.full_name === fullRepoSlug) && (
                    <option value={fullRepoSlug}>{fullRepoSlug}</option>
                  )}
                  {repos.map((r) => (
                    <option key={r.full_name} value={r.full_name}>
                      {r.full_name} {r.private ? '(private)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    value={ownerDraft}
                    onChange={(e) => setOwnerDraft(e.target.value)}
                    onBlur={() =>
                      onUpdateProjectGitHub({ ...meta, owner: ownerDraft, repo: repoDraft, branch: branchDraft })
                    }
                    placeholder="Owner"
                    className="bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    value={repoDraft}
                    onChange={(e) => setRepoDraft(e.target.value)}
                    onBlur={() =>
                      onUpdateProjectGitHub({ ...meta, owner: ownerDraft, repo: repoDraft, branch: branchDraft })
                    }
                    placeholder="Repository"
                    className="bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </>
              )}

              <select
                value={branchDraft}
                onChange={(e) => {
                  setBranchDraft(e.target.value);
                  onUpdateProjectGitHub({ ...meta, owner: ownerDraft, repo: repoDraft, branch: e.target.value });
                }}
                className="bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
              >
                {!branches.includes(branchDraft) && <option value={branchDraft}>{branchDraft}</option>}
                {branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Sync Status Card */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#9aa0a6]">
            <span>Sync status</span>
            <span className="tabular-nums">
              Last synced {meta.lastSyncedAt ? new Date(meta.lastSyncedAt).toLocaleTimeString() : 'just now'}
            </span>
          </div>

          <div
            className={`rounded-2xl p-4 border flex items-center gap-3 ${
              syncStatus === 'synced'
                ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                : syncStatus === 'behind'
                  ? 'bg-amber-950/35 border-amber-500/40 text-amber-200'
                  : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
            }`}
          >
            {syncStatus === 'synced' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <div className="text-xs font-medium">{syncDetail}</div>
          </div>
        </div>

        {/* Commit & Push / Pull */}
        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#e3e3e3]">Commit message</label>
            <input
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#8ab4f8]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#c4c7c5] cursor-pointer">
            <input
              type="checkbox"
              checked={includeApkYml}
              onChange={(e) => setIncludeApkYml(e.target.checked)}
              className="accent-[#8ab4f8]"
            />
            <span>Include .github/workflows/build-apk.yml for automatic free Android APK builds</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={handleCommitPush}
              disabled={busyAction !== null}
              className="py-2.5 px-4 rounded-xl bg-[#8ab4f8] hover:bg-[#a8c7fa] disabled:opacity-50 text-[#131314] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{busyAction === 'push' ? 'Pushing...' : 'Commit & Push to GitHub'}</span>
            </button>

            <button
              onClick={handlePull}
              disabled={busyAction !== null}
              className="py-2.5 px-4 rounded-xl bg-[#282a2c] hover:bg-[#333538] disabled:opacity-50 border border-[#3c4043] text-white text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <DownloadCloud className="w-4 h-4 text-[#8ab4f8]" />
              <span>{busyAction === 'pull' ? 'Pulling...' : 'Pull from GitHub'}</span>
            </button>
          </div>
        </div>

        {/* Commit History */}
        {commits.length > 0 && (
          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-semibold text-white">Recent Commits ({branchDraft})</div>
            <div className="space-y-2">
              {commits.map((c) => (
                <a
                  key={c.sha}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#131314] hover:bg-[#282a2c] border border-[#3c4043]/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GitCommit className="w-3.5 h-3.5 text-[#8ab4f8] shrink-0" />
                    <span className="text-xs text-[#e3e3e3] truncate">{c.message}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#9aa0a6] shrink-0">
                    {c.sha.slice(0, 7)}
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Check Sync Button */}
        <button
          onClick={handleCheckSync}
          disabled={busyAction !== null}
          className="w-full py-3 rounded-full bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'check' ? 'animate-spin' : ''}`} />
          <span>Check sync status</span>
        </button>
      </div>
    </div>
  );
}
