import React, { useState } from 'react';
import {
  Smartphone,
  Zap,
  FolderArchive,
  GitBranch,
  Globe,
  FileCode2,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Upload,
} from 'lucide-react';
import { ApkConfig, Project } from '../types/studio';
import {
  buildDefaultApkConfig,
  downloadAndroidProjectZip,
  generateAndroidProjectFiles,
} from '../services/apkBuilder';
import { buildSandboxHtml } from '../services/sandboxBuilder';

interface PublishApkPanelProps {
  project: Project;
  onSaveApkConfig: (cfg: ApkConfig) => void;
  onInjectFiles: (newFiles: Record<string, string>, label: string) => void;
  onDownloadSingleHtml: () => void;
  onGoToGitHub: () => void;
  onToast: (msg: string) => void;
}

export function PublishApkPanel({
  project,
  onSaveApkConfig,
  onInjectFiles,
  onDownloadSingleHtml,
  onGoToGitHub,
  onToast,
}: PublishApkPanelProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [config, setConfig] = useState<ApkConfig>(
    () => project.apkConfig || buildDefaultApkConfig(project)
  );
  const [buildingApk, setBuildingApk] = useState(false);
  const [buildProgress, setBuildProgress] = useState(0);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [builtReady, setBuiltReady] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);

  const updateCfg = (patch: Partial<ApkConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    onSaveApkConfig(next);
  };

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateCfg({ iconDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBuildApk = async () => {
    setStep(2);
    setBuildingApk(true);
    setBuiltReady(false);
    setBuildProgress(12);
    setBuildLogs([
      `[neon-apk] Initializing ${config.wrapperMode.toUpperCase()} wrapper for "${config.appName}"...`,
      `[neon-apk] Target package: ${config.packageId} (v${config.versionName})`,
    ]);

    await new Promise((r) => setTimeout(r, 260));
    setBuildProgress(42);
    setBuildLogs((l) => [
      ...l,
      `[bundler] Compiling ${Object.keys(project.files).length} virtual files into standalone www/index.html...`,
    ]);

    const androidFiles = generateAndroidProjectFiles(project, config);

    await new Promise((r) => setTimeout(r, 280));
    setBuildProgress(76);
    setBuildLogs((l) => [
      ...l,
      `[gradle] Generated AndroidManifest.xml, build.gradle, MainActivity.java & .github/workflows/build-apk.yml`,
      `[ci-bridge] Added GitHub Actions Gradle build workflow (free app-debug.apk artifact on push)`,
    ]);

    onInjectFiles(androidFiles, `Generated Android APK package (${config.wrapperMode})`);

    await new Promise((r) => setTimeout(r, 220));
    setBuildProgress(100);
    setBuildLogs((l) => [
      ...l,
      `[done] Android APK project ready! Download the ZIP, push to GitHub for a free compiled .apk, or use PWABuilder.`,
    ]);
    setBuildingApk(false);
    setBuiltReady(true);
    onToast('Android APK wrapper & GitHub workflow generated');
  };

  const handleDownloadZip = async () => {
    await downloadAndroidProjectZip(project, config);
    onToast('Downloaded Android APK project ZIP');
  };

  const handleCopyBundle = () => {
    const html = buildSandboxHtml(project.files);
    navigator.clipboard.writeText(html).catch(() => {});
    setCopiedHtml(true);
    setTimeout(() => setCopiedHtml(false), 1800);
    onToast('Copied standalone HTML bundle');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#131314]">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Progress Wizard Header */}
        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            {[
              { id: 1, label: '1. Package Config' },
              { id: 2, label: '2. Convert to APK' },
              { id: 3, label: '3. Free Web Publish' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setStep(s.id as 1 | 2 | 3)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  step === s.id
                    ? 'bg-[#8ab4f8]/20 text-[#8ab4f8] border border-[#8ab4f8]/50'
                    : 'bg-[#131314] text-[#9aa0a6] hover:text-white border border-[#3c4043]/60'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 pt-1">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500/25 via-[#4285F4]/25 to-purple-500/25 border border-[#8ab4f8]/40 flex items-center justify-center shrink-0">
              {config.iconDataUrl ? (
                <img src={config.iconDataUrl} alt="App Icon" className="w-9 h-9 rounded-xl object-cover" />
              ) : (
                <Smartphone className="w-6 h-6 text-emerald-400" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Convert & Publish "{config.appName}" — 100% Free
              </h2>
              <p className="text-xs text-[#9aa0a6]">
                No Google Cloud billing required. Export Android APK projects, free GitHub Actions APK builds, or static web hosts.
              </p>
            </div>
          </div>
        </div>

        {/* STEP 1: APP & PACKAGE CONFIG */}
        {step === 1 && (
          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">App Name</label>
                <input
                  value={config.appName}
                  onChange={(e) => updateCfg({ appName: e.target.value })}
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#8ab4f8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Android Package ID</label>
                <input
                  value={config.packageId}
                  onChange={(e) => updateCfg({ packageId: e.target.value })}
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#8ab4f8]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Version Name</label>
                <input
                  value={config.versionName}
                  onChange={(e) => updateCfg({ versionName: e.target.value })}
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Version Code</label>
                <input
                  type="number"
                  value={config.versionCode}
                  onChange={(e) => updateCfg({ versionCode: Number(e.target.value) || 1 })}
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Orientation</label>
                <select
                  value={config.orientation}
                  onChange={(e) =>
                    updateCfg({ orientation: e.target.value as 'portrait' | 'landscape' })
                  }
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape (Best for 2D/3D Games)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Wrapper Mode</label>
                <select
                  value={config.wrapperMode}
                  onChange={(e) =>
                    updateCfg({ wrapperMode: e.target.value as 'capacitor' | 'cordova' | 'pwa' })
                  }
                  className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none"
                >
                  <option value="capacitor">Capacitor WebView APK</option>
                  <option value="cordova">Cordova WebView APK</option>
                  <option value="pwa">PWA Wrapper APK</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">Theme Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.themeColor}
                    onChange={(e) => updateCfg({ themeColor: e.target.value })}
                    className="w-9 h-9 rounded-lg bg-[#282a2c] border border-[#3c4043] cursor-pointer"
                  />
                  <input
                    value={config.themeColor}
                    onChange={(e) => updateCfg({ themeColor: e.target.value })}
                    className="flex-1 bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#e3e3e3]">App Icon (Optional)</label>
                <label className="flex items-center justify-center gap-2 w-full bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-[#e3e3e3] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  <span>{config.iconDataUrl ? 'Change Icon' : 'Upload PNG/SVG Icon'}</span>
                  <input type="file" accept="image/*" onChange={handleIconUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={handleBuildApk}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>Convert & Build APK</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: BUILD / CONVERT TO APK */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  {builtReady ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Zap className="w-4 h-4 text-[#8ab4f8]" />
                  )}
                  <span>
                    {buildingApk
                      ? 'Building Android Package...'
                      : builtReady
                        ? 'Android APK Project Generated'
                        : 'Ready to Build APK'}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#9aa0a6] tabular-nums">
                  {buildProgress}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-[#131314] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#4285F4] to-emerald-400 transition-all duration-300"
                  style={{ width: `${buildProgress}%` }}
                />
              </div>

              {buildLogs.length > 0 && (
                <pre className="p-3 rounded-xl bg-[#131314] border border-[#3c4043] text-[11px] font-mono text-emerald-300/90 space-y-1 overflow-x-auto">
                  {buildLogs.join('\n')}
                </pre>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleBuildApk}
                  disabled={buildingApk}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{builtReady ? 'Rebuild APK Files' : 'Convert & Build APK'}</span>
                </button>
              </div>
            </div>

            {/* 3 Free Output Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={handleDownloadZip}
                className="p-4 rounded-2xl bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-left space-y-1.5 cursor-pointer transition-colors"
              >
                <FolderArchive className="w-5 h-5 text-amber-400" />
                <div className="text-xs font-semibold text-white">Download Android ZIP</div>
                <p className="text-[11px] text-[#9aa0a6]">
                  Full Capacitor/Gradle project + www/index.html ready for Android Studio.
                </p>
              </button>

              <button
                onClick={() => {
                  const files = generateAndroidProjectFiles(project, config);
                  onInjectFiles(files, 'Added .github/workflows/build-apk.yml');
                  onGoToGitHub();
                }}
                className="p-4 rounded-2xl bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-left space-y-1.5 cursor-pointer transition-colors"
              >
                <GitBranch className="w-5 h-5 text-[#8ab4f8]" />
                <div className="text-xs font-semibold text-white">Build APK via GitHub</div>
                <p className="text-[11px] text-[#9aa0a6]">
                  Push build-apk.yml to GitHub & download free app-debug.apk artifact.
                </p>
              </button>

              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-2xl bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-left space-y-1.5 transition-colors"
              >
                <ExternalLink className="w-5 h-5 text-emerald-400" />
                <div className="text-xs font-semibold text-white">Free Cloud APK Bridge</div>
                <p className="text-[11px] text-[#9aa0a6]">
                  Package your live web URL into a signed Android APK via PWABuilder.
                </p>
              </a>
            </div>
          </div>
        )}

        {/* STEP 3: PUBLISH WEB FOR FREE */}
        {step === 3 && (
          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={onDownloadSingleHtml}
                className="p-4 rounded-xl bg-[#131314] hover:bg-[#282a2c] border border-[#3c4043] text-left space-y-1 cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <FileCode2 className="w-4 h-4 text-emerald-400" />
                  <span>Download Standalone HTML</span>
                </div>
                <p className="text-[11px] text-[#9aa0a6]">
                  Single offline-ready HTML file for Netlify Drop or Cloudflare Pages.
                </p>
              </button>

              <button
                onClick={handleCopyBundle}
                className="p-4 rounded-xl bg-[#131314] hover:bg-[#282a2c] border border-[#3c4043] text-left space-y-1 cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  {copiedHtml ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#8ab4f8]" />
                  )}
                  <span>{copiedHtml ? 'HTML Copied' : 'Copy HTML Bundle'}</span>
                </div>
                <p className="text-[11px] text-[#9aa0a6]">
                  Paste directly into any static host or embed snippet.
                </p>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#131314] border border-[#3c4043] space-y-2 text-xs text-[#c4c7c5]">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Globe className="w-4 h-4 text-[#8ab4f8]" />
                <span>Free Web Hosting Guides</span>
              </div>
              <p>
                <strong className="text-white">Netlify Drop:</strong> Download Single HTML, rename to{' '}
                <code className="font-mono text-[#8ab4f8]">index.html</code> inside a folder, and drop onto{' '}
                <span className="text-white">app.netlify.com/drop</span>.
              </p>
              <p>
                <strong className="text-white">GitHub Pages:</strong> Open the{' '}
                <button onClick={onGoToGitHub} className="text-[#8ab4f8] underline cursor-pointer">
                  GitHub tab
                </button>{' '}
                to commit &amp; push directly to your repository.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
