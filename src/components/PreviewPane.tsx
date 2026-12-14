import React, { useEffect, useMemo, useState } from 'react';
import {
  Smartphone,
  Tablet,
  Monitor,
  Maximize2,
  Minimize2,
  RotateCw,
  AlertTriangle,
  Wrench,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { buildSandboxHtml } from '../services/sandboxBuilder';
import { RuntimeError } from '../types/studio';

interface PreviewPaneProps {
  files: Record<string, string>;
  runtimeErrors: RuntimeError[];
  isFixing: boolean;
  onReportError: (err: RuntimeError) => void;
  onClearErrors: () => void;
  onFixErrors: () => void;
}

type ViewportMode = 'mobile' | 'tablet' | 'desktop';

export function PreviewPane({
  files,
  runtimeErrors,
  isFixing,
  onReportError,
  onClearErrors,
  onFixErrors,
}: PreviewPaneProps) {
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [sandboxReady, setSandboxReady] = useState(false);

  const srcDoc = useMemo(() => buildSandboxHtml(files), [files, reloadNonce]);

  useEffect(() => {
    setSandboxReady(false);
  }, [srcDoc]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'NEON_SANDBOX_READY') {
        setSandboxReady(true);
      } else if (event.data.type === 'NEON_SANDBOX_ERROR' && event.data.payload) {
        const p = event.data.payload;
        onReportError({
          id: `${Date.now()}-${Math.random()}`,
          message: String(p.message || 'Unknown runtime error'),
          source: p.source,
          line: p.line,
          col: p.col,
          stack: p.stack,
          timestamp: Date.now(),
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onReportError]);

  const handleReload = () => {
    onClearErrors();
    setReloadNonce((n) => n + 1);
  };

  const openInTab = () => {
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const frameDimensions =
    viewport === 'mobile'
      ? 'w-[390px] h-[844px] max-h-full rounded-[28px] border-[6px] border-[#282a2c] shadow-2xl'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full h-full rounded-2xl border border-[#3c4043] shadow-xl'
        : 'w-full h-full rounded-none border-0';

  return (
    <div
      className={`flex flex-col bg-[#0d0e11] ${
        fullscreen ? 'fixed inset-0 z-50' : 'flex-1 h-full min-h-0'
      }`}
    >
      {/* Preview Toolbar */}
      <div className="h-11 px-3 bg-[#1e1f20] border-b border-[#3c4043] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 bg-[#131314] p-0.5 rounded-lg border border-[#3c4043]/60">
          <button
            onClick={() => setViewport('mobile')}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              viewport === 'mobile' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
            title="Mobile 390x844"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setViewport('tablet')}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              viewport === 'tablet' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
            title="Tablet 768px"
          >
            <Tablet className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setViewport('desktop')}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              viewport === 'desktop' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
            title="Desktop Full"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
          {sandboxReady && runtimeErrors.length === 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Live
            </span>
          )}
          <button
            onClick={handleReload}
            className="p-1.5 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Reload preview"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={openInTab}
            className="p-1.5 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Open standalone preview"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setFullscreen((v) => !v)}
            className="p-1.5 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Automatic Error Detection Alert Bar */}
      {runtimeErrors.length > 0 && (
        <div className="px-3 py-2.5 bg-rose-950/80 border-b border-rose-500/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-rose-200">
                Runtime Error Detected ({runtimeErrors.length})
              </div>
              <div className="text-[11px] font-mono text-rose-300/90 truncate">
                {runtimeErrors[0].message}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClearErrors}
              className="px-2.5 py-1 rounded-lg text-xs text-rose-200 hover:bg-rose-900/50 cursor-pointer"
            >
              Dismiss
            </button>
            <button
              onClick={onFixErrors}
              disabled={isFixing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{isFixing ? 'Fixing...' : 'Fix Errors Automatically'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Iframe container */}
      <div
        className={`flex-1 min-h-0 flex items-center justify-center overflow-auto bg-[#0b0c0f] ${
          viewport === 'desktop' ? 'p-0' : 'p-4'
        }`}
      >
        <iframe
          key={reloadNonce}
          title="NEON Studio Live Preview"
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock allow-same-origin"
          className={`bg-[#0e111a] transition-all duration-200 ${frameDimensions}`}
        />
      </div>
    </div>
  );
}
