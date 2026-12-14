import React, { useState } from 'react';
import {
  Sparkles,
  History,
  Plus,
  FolderKanban,
  LayoutGrid,
  Award,
  BarChart3,
  BookOpen,
  Bell,
  Settings,
  Search,
  KeyRound,
  PanelLeftClose,
  X,
} from 'lucide-react';
import { AiStudioRibbonLogo } from './AiStudioLogo';
import { SidebarSection } from '../types/studio';

interface SidebarProps {
  isOpen: boolean;
  isDesktopCollapsed: boolean;
  activeSection: SidebarSection;
  hasActiveProject: boolean;
  notifications: { id: string; text: string; time: string }[];
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  onSelectSection: (section: SidebarSection) => void;
  onNewApp: () => void;
  onOpenSettings: () => void;
  onOpenApiKeys: () => void;
  onOpenLocalModels: () => void;
  onOpenSearch: () => void;
}

export function Sidebar({
  isOpen,
  isDesktopCollapsed,
  activeSection,
  hasActiveProject,
  notifications,
  onCloseMobile,
  onToggleCollapse,
  onSelectSection,
  onNewApp,
  onOpenSettings,
  onOpenApiKeys,
  onOpenLocalModels,
  onOpenSearch,
}: SidebarProps) {
  const [showNotifs, setShowNotifs] = useState(false);

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'bg-[#282a2c] text-white'
        : 'text-[#c4c7c5] hover:bg-[#282a2c]/60 hover:text-white'
    }`;

  const content = (
    <aside className="w-[260px] h-full bg-[#1e1f20] border-r border-[#3c4043]/60 flex flex-col justify-between select-none shrink-0">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Header */}
        <div className="h-14 px-4 flex items-center justify-between shrink-0">
          <button
            onClick={() => onSelectSection('playground')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <AiStudioRibbonLogo className="w-6 h-6" />
            <span className="font-display font-semibold text-[16px] tracking-tight text-[#e3e3e3] group-hover:text-white">
              AI Studio
            </span>
          </button>
          <button
            onClick={onToggleCollapse}
            className="hidden md:flex p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
            title="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation sections */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
          {/* EXPLORE */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium tracking-wider text-[#9aa0a6]">
              EXPLORE
            </div>
            <button
              onClick={() => onSelectSection('playground')}
              className={navItemClass(activeSection === 'playground' && !hasActiveProject)}
            >
              <Sparkles className="w-4 h-4 text-[#8ab4f8]" />
              <span>Playground</span>
            </button>
            <button
              onClick={() => onSelectSection('history')}
              className={navItemClass(activeSection === 'history')}
            >
              <History className="w-4 h-4 text-[#9aa0a6]" />
              <span>History</span>
            </button>
          </div>

          {/* BUILD */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium tracking-wider text-[#9aa0a6]">
              BUILD
            </div>
            <button
              onClick={onNewApp}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#282a2c] hover:bg-[#333538] border border-[#3c4043] text-[#e3e3e3] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap mb-1.5"
            >
              <Plus className="w-4 h-4 text-[#8ab4f8]" />
              <span>New app</span>
            </button>
            <button
              onClick={() => onSelectSection('my-apps')}
              className={navItemClass(activeSection === 'my-apps')}
            >
              <FolderKanban className="w-4 h-4 text-[#9aa0a6]" />
              <span>My apps</span>
            </button>
            <button
              onClick={() => onSelectSection('gallery')}
              className={navItemClass(activeSection === 'gallery')}
            >
              <LayoutGrid className="w-4 h-4 text-[#9aa0a6]" />
              <span>Gallery</span>
            </button>
            <button
              onClick={() => onSelectSection('passport')}
              className={navItemClass(activeSection === 'passport')}
            >
              <Award className="w-4 h-4 text-[#fbbc04]" />
              <span>2026 Passport</span>
            </button>
          </div>

          {/* MANAGE */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium tracking-wider text-[#9aa0a6]">
              MANAGE
            </div>
            <button
              onClick={() => onSelectSection('dashboard')}
              className={navItemClass(activeSection === 'dashboard')}
            >
              <BarChart3 className="w-4 h-4 text-[#9aa0a6]" />
              <span>Dashboard</span>
            </button>
            <button
              onClick={() => onSelectSection('docs')}
              className={navItemClass(activeSection === 'docs')}
            >
              <BookOpen className="w-4 h-4 text-[#9aa0a6]" />
              <span>Documentation</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Promo + Footer */}
      <div className="p-3 space-y-3 shrink-0 border-t border-[#3c4043]/50">
        {/* Promo Card */}
        <button
          onClick={onOpenSettings}
          className="w-full text-left p-[1px] rounded-xl bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#D96570] hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="bg-[#1e1f20] rounded-[11px] p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Unlock Pro Models</span>
              <span className="text-[10px] font-medium text-[#8ab4f8]">Free + Local</span>
            </div>
            <p className="text-[11px] text-[#9aa0a6] leading-snug">
              Access higher quota, latest models, and downloadable local runtimes.
            </p>
          </div>
        </button>

        {/* Utility Row */}
        <div className="relative flex items-center justify-between px-1">
          <button
            onClick={() => setShowNotifs((v) => !v)}
            className="relative p-2 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#8ab4f8]" />
            )}
          </button>
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Advanced Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenSearch}
            className="p-2 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="Search projects & templates"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenApiKeys}
            className="p-2 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] transition-colors cursor-pointer"
            title="API Key Manager"
          >
            <KeyRound className="w-4 h-4" />
          </button>

          {showNotifs && (
            <div className="absolute bottom-11 left-0 right-0 bg-[#282a2c] border border-[#3c4043] rounded-xl p-3 shadow-2xl z-40">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-white">Activity</span>
                <button
                  onClick={() => setShowNotifs(false)}
                  className="text-[#9aa0a6] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-[11px] text-[#9aa0a6]">No recent notifications.</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {notifications.slice(0, 5).map((n) => (
                    <div key={n.id} className="text-[11px] text-[#d2d5d9] border-b border-[#3c4043]/50 pb-1 last:border-0">
                      <div>{n.text}</div>
                      <div className="text-[10px] text-[#9aa0a6]">{n.time}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile Row */}
        <button
          onClick={onOpenLocalModels}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#282a2c] transition-colors cursor-pointer text-left"
          title="Manage Local & Cloud Runtime"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#4285F4] via-[#9B72CB] to-[#D96570] flex items-center justify-center text-xs font-bold text-white shrink-0">
            R
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#e3e3e3] truncate">ragayzandel0@gmail.com</div>
            <div className="text-[10px] text-[#9aa0a6] truncate">Hybrid Online · Local Studio</div>
          </div>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      {!isDesktopCollapsed && <div className="hidden md:block h-full">{content}</div>}

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
