import React, { useState } from 'react';
import { History, RotateCcw, Plus, GitCommit, FileCode2 } from 'lucide-react';
import { Project, VersionSnapshot } from '../types/studio';

interface VersionsPanelProps {
  project: Project;
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: VersionSnapshot) => void;
}

export function VersionsPanel({
  project,
  onCreateSnapshot,
  onRestoreSnapshot,
}: VersionsPanelProps) {
  const [label, setLabel] = useState('');
  const versions = project.versions || [];

  const handleSave = () => {
    const clean = label.trim() || `Checkpoint (${Object.keys(project.files).length} files)`;
    onCreateSnapshot(clean);
    setLabel('');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#131314]">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#8ab4f8]" />
            <h2 className="font-display text-sm font-semibold text-white">Version Snapshots</h2>
          </div>
          <div className="flex gap-2">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="Checkpoint label (e.g. Before physics tweak)"
              className="flex-1 bg-[#282a2c] border border-[#3c4043] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#8ab4f8]"
            />
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-[#8ab4f8] hover:bg-[#a8c7fa] text-[#131314] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Snapshot</span>
            </button>
          </div>
        </div>

        {versions.length === 0 ? (
          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-8 text-center text-xs text-[#9aa0a6]">
            No snapshots saved yet. Snapshots are created automatically on edits and GitHub pushes.
          </div>
        ) : (
          <div className="space-y-2.5">
            {[...versions].reverse().map((v) => (
              <div
                key={v.id}
                className="bg-[#1e1f20] border border-[#3c4043] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{v.label}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9aa0a6] tabular-nums">
                    <span>{new Date(v.timestamp).toLocaleString()}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <FileCode2 className="w-3 h-3" />
                      {Object.keys(v.files).length} files
                    </span>
                    {v.commitSha && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[#8ab4f8]">
                          <GitCommit className="w-3 h-3" />
                          {v.commitSha.slice(0, 7)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => onRestoreSnapshot(v)}
                  className="px-3 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#8ab4f8]" />
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
