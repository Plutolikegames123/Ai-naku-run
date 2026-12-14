import React, { useState, useEffect } from 'react';
import { Menu, Plus, Settings, Share2, Cpu } from 'lucide-react';
import { BlueSparkleIcon } from './AiStudioLogo';
import { ModelOption, Project } from '../types/studio';

interface TopBarProps {
  activeProject: Project | null;
  activeModel: ModelOption;
  onToggleSidebar: () => void;
  onRenameProject: (title: string) => void;
  onNewProject: () => void;
  onOpenSettings: () => void;
  onOpenPublish: () => void;
}

export function TopBar({
  activeProject,
  activeModel,
  onToggleSidebar,
  onRenameProject,
  onNewProject,
  onOpenSettings,
  onOpenPublish,
}: TopBarProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(activeProject?.title || '');

  useEffect(() => {
    setDraftTitle(activeProject?.title || '');
    setEditing(false);
  }, [activeProject?.id, activeProject?.title]);

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftTitle.trim();
    if (trimmed && activeProject && trimmed !== activeProject.title) {
      onRenameProject(trimmed);
    } else if (activeProject) {
      setDraftTitle(activeProject.title);
    }
  };

  return (
    <header className="h-14 px-3 sm:px-4 bg-[#131314] border-b border-[#3c4043]/60 flex items-center justify-between gap-4 shrink-0">
      {/* Left zone: Hamburger + Active Project */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#1e1f20] transition-colors cursor-pointer shrink-0"
          title="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {activeProject ? (
          <div className="flex items-center gap-2 min-w-0">
            <BlueSparkleIcon className="w-4 h-4 shrink-0" />
            {editing ? (
              <input
                autoFocus
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') {
                    setDraftTitle(activeProject.title);
                    setEditing(false);
                  }
                }}
                className="bg-[#282a2c] border border-[#8ab4f8] rounded-md px-2 py-0.5 text-sm font-medium text-white outline-none max-w-[220px]"
              />
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="text-sm font-medium text-[#e3e3e3] hover:text-white truncate max-w-[200px] sm:max-w-[300px] cursor-pointer text-left"
                title="Click to rename project"
              >
                {activeProject.title}
              </button>
            )}
            <button
              onClick={onNewProject}
              className="p-1 rounded-md text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer shrink-0"
              title="New project"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <span className="text-sm font-medium text-[#e3e3e3] whitespace-nowrap">
            NEON Studio
          </span>
        )}
      </div>

      {/* Right zone: Active model pill + Publish + Settings */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenSettings}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
          title="Switch Online or Local AI Model"
        >
          <Cpu className="w-3.5 h-3.5 text-[#8ab4f8]" />
          <span className="max-w-[160px] truncate">{activeModel.name}</span>
          <span className="text-[#9aa0a6]">·</span>
          <span className="text-[#9aa0a6]">{activeModel.category === 'local' ? 'Local' : 'Online'}</span>
        </button>

        {activeProject && (
          <button
            onClick={onOpenPublish}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5 text-[#8ab4f8]" />
            <span className="hidden sm:inline">Publish</span>
          </button>
        )}

        <button
          onClick={onOpenSettings}
          className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#1e1f20] transition-colors cursor-pointer"
          title="Advanced Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
