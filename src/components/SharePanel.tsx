import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, QrCode, Share2, FileCode2, FolderArchive, ExternalLink } from 'lucide-react';
import { Project } from '../types/studio';

interface SharePanelProps {
  project: Project;
  onDownloadHtml: () => void;
  onDownloadZip: () => void;
  onToast: (msg: string) => void;
}

export function SharePanel({
  project,
  onDownloadHtml,
  onDownloadZip,
  onToast,
}: SharePanelProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrSvg, setQrSvg] = useState('');

  const shareUrl = useMemo(() => {
    try {
      const payload = {
        title: project.title,
        framework: project.framework,
        files: project.files,
      };
      const json = JSON.stringify(payload);
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]);
      }
      const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const base = `${window.location.origin}${window.location.pathname}`;
      return `${base}#share=${b64}`;
    } catch {
      return window.location.href;
    }
  }, [project.title, project.framework, project.files]);

  useEffect(() => {
    // Generate scannable QR code (for very large projects > 2.5KB, QR encodes current origin URL so QR stays dense & scannable)
    const qrTarget =
      shareUrl.length <= 2200 ? shareUrl : `${window.location.origin}${window.location.pathname}`;
    QRCode.toString(qrTarget, {
      type: 'svg',
      margin: 1,
      color: { dark: '#ffffff', light: '#131314' },
      width: 168,
    })
      .then(setQrSvg)
      .catch(() => setQrSvg(''));
  }, [shareUrl]);

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
    onToast('Shareable preview link copied');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#131314]">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-4 h-4 text-[#8ab4f8]" />
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Share "{project.title}"
              </h2>
              <p className="text-xs text-[#9aa0a6]">
                Anyone with this link can open, preview, and remix your app in NEON Studio.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 bg-[#131314] border border-[#3c4043] rounded-xl px-3 py-2 text-xs font-mono text-[#c4c7c5] outline-none"
            />
            <button
              onClick={handleCopy}
              className="px-4 py-2 rounded-xl bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#131314] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 pt-2 border-t border-[#3c4043]/60">
            <div className="p-3 rounded-2xl bg-[#131314] border border-[#3c4043] flex items-center justify-center">
              {qrSvg ? (
                <div
                  className="w-40 h-40 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <QrCode className="w-24 h-24 text-[#9aa0a6]" />
              )}
            </div>

            <div className="flex-1 space-y-3">
              <div className="text-xs text-[#c4c7c5] leading-relaxed">
                Scan the QR code on your phone to test mobile touch controls, or export an offline bundle below.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={onDownloadHtml}
                  className="px-3.5 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Single HTML</span>
                </button>
                <button
                  onClick={onDownloadZip}
                  className="px-3.5 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderArchive className="w-3.5 h-3.5 text-amber-400" />
                  <span>Project ZIP</span>
                </button>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs text-white flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  <span>Open Link</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
