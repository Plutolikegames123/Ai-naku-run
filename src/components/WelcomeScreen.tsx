import React, { useRef, useState } from 'react';
import {
  Plus,
  ChevronDown,
  Sparkles,
  Mic,
  ArrowUp,
  Bot,
  Gamepad2,
  Wrench,
  X,
} from 'lucide-react';
import { AiStudioRibbonLogo, NeonOrbsBadge } from './AiStudioLogo';
import { FRAMEWORK_OPTIONS, MODEL_CATALOG } from '../data/models';
import { ChatAttachment, FrameworkId, ModelOption } from '../types/studio';

interface WelcomeScreenProps {
  activeModel: ModelOption;
  selectedFramework: FrameworkId;
  onSelectModel: (modelId: string) => void;
  onSelectFramework: (fw: FrameworkId) => void;
  onSubmitPrompt: (prompt: string, attachments: ChatAttachment[]) => void;
  onOpenSettings: () => void;
  onOpenSquishyDemo: () => void;
}

export function WelcomeScreen({
  activeModel,
  selectedFramework,
  onSelectModel,
  onSelectFramework,
  onSubmitPrompt,
  onOpenSettings,
  onOpenSquishyDemo,
}: WelcomeScreenProps) {
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            { name: file.name, dataUrl: reader.result as string, mimeType: file.type },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const enhancePrompt = () => {
    if (!prompt.trim()) {
      setPrompt(
        'Create a vibrant 2D neon arcade game with squash-and-stretch player physics, particle explosions, combo scoring, mobile touch controls, and a 60fps Canvas loop.'
      );
      return;
    }
    setPrompt((prev) =>
      `${prev.trim()}\n\nRequirements: Include responsive layout, crisp visual polish, smooth 60fps interactions or animations, zero runtime errors, and complete runnable files.`
    );
  };

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (listening) {
      setListening(false);
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const handleSend = () => {
    if (!prompt.trim() && attachments.length === 0) return;
    onSubmitPrompt(prompt.trim(), attachments);
    setPrompt('');
    setAttachments([]);
  };

  const currentFwLabel =
    FRAMEWORK_OPTIONS.find((f) => f.id === selectedFramework)?.label || 'Default';

  return (
    <div className="flex-1 h-full overflow-y-auto flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[740px] flex flex-col items-center">
        {/* Center NEON badge + orbs */}
        <NeonOrbsBadge />

        {/* S-Ribbon + Heading */}
        <div className="flex items-center justify-center gap-3 mb-7">
          <AiStudioRibbonLogo className="w-10 h-10 shrink-0" />
          <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-tight text-[#e3e3e3] text-balance text-center">
            Build your ideas with Gemini
          </h1>
        </div>

        {/* Main Prompt Box */}
        <div className="w-full bg-[#1e1f20] border border-[#3c4043] focus-within:border-[#8ab4f8]/70 rounded-3xl p-4 shadow-xl transition-colors relative">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {attachments.map((att, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 bg-[#282a2c] border border-[#3c4043] rounded-xl px-2.5 py-1 text-xs text-[#e3e3e3]"
                >
                  {att.mimeType.startsWith('image/') && (
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="w-5 h-5 rounded object-cover"
                    />
                  )}
                  <span className="max-w-[120px] truncate">{att.name}</span>
                  <button
                    onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-[#9aa0a6] hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="What do you want to build today?"
            className="w-full bg-transparent text-[15px] text-[#e3e3e3] placeholder-[#9aa0a6] resize-none outline-none leading-relaxed"
          />

          <div className="flex items-center justify-between pt-2 gap-2">
            <div className="flex items-center gap-2 relative">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.txt,.json,.tsx,.ts,.html"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-full bg-[#282a2c] hover:bg-[#333538] text-[#c4c7c5] hover:text-white transition-colors cursor-pointer"
                title="Attach reference image or file"
              >
                <Plus className="w-4 h-4" />
              </button>

              {/* Default v quick model/framework selector */}
              <button
                onClick={() => setShowQuickMenu((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#333538] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Default · {currentFwLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9aa0a6]" />
              </button>

              {showQuickMenu && (
                <div className="absolute left-0 bottom-11 w-72 bg-[#282a2c] border border-[#3c4043] rounded-2xl p-3 shadow-2xl z-30 space-y-3">
                  <div>
                    <div className="text-[11px] font-medium text-[#9aa0a6] mb-1.5">Framework</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FRAMEWORK_OPTIONS.map((fw) => (
                        <button
                          key={fw.id}
                          onClick={() => {
                            onSelectFramework(fw.id);
                            setShowQuickMenu(false);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                            selectedFramework === fw.id
                              ? 'bg-[#8ab4f8]/20 text-[#8ab4f8] border border-[#8ab4f8]/50'
                              : 'bg-[#1e1f20] text-[#c4c7c5] hover:text-white'
                          }`}
                        >
                          {fw.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#9aa0a6] mb-1.5">
                      <span>Quick Model</span>
                      <button
                        onClick={() => {
                          setShowQuickMenu(false);
                          onOpenSettings();
                        }}
                        className="text-[#8ab4f8] hover:underline cursor-pointer"
                      >
                        All models
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {MODEL_CATALOG.slice(0, 6).map((m) => (
                        <button
                          key={m.id}
                          onClick={() => {
                            onSelectModel(m.id);
                            setShowQuickMenu(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                            activeModel.id === m.id
                              ? 'bg-[#8ab4f8]/20 text-[#8ab4f8]'
                              : 'hover:bg-[#1e1f20] text-[#e3e3e3]'
                          }`}
                        >
                          <span className="truncate">{m.name}</span>
                          <span className="text-[10px] text-[#9aa0a6] shrink-0 ml-2">
                            {m.providerLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={enhancePrompt}
                className="p-2 rounded-full text-[#c4c7c5] hover:text-[#8ab4f8] hover:bg-[#282a2c] transition-colors cursor-pointer"
                title="Enhance prompt"
              >
                <Sparkles className="w-4 h-4" />
              </button>
              <button
                onClick={toggleVoice}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  listening
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'text-[#c4c7c5] hover:text-white hover:bg-[#282a2c]'
                }`}
                title="Voice prompt"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                onClick={handleSend}
                disabled={!prompt.trim() && attachments.length === 0}
                className="w-9 h-9 rounded-full bg-[#e3e3e3] hover:bg-white disabled:bg-[#282a2c] disabled:text-[#5f6368] text-[#131314] flex items-center justify-center transition-colors cursor-pointer"
                title="Build app"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Starter Action Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
          <button
            onClick={() => {
              onSelectFramework('react');
              setPrompt(
                'Build a sleek habit & sprint tracker web app with mobile-first cards, streaks, dark mode, and localStorage persistence.'
              );
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 text-[#8ab4f8]" />
            <span>Build an Android/Web app</span>
          </button>

          <button
            onClick={() => {
              onSelectFramework('canvas2d');
              setPrompt(
                'Create a 2D physics arcade game with a bouncy character, collectible stars, moving hazards, particle effects, and a 60fps loop.'
              );
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Create a game</span>
          </button>

          <button
            onClick={onOpenSquishyDemo}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-amber-400" />
            <span>Fix an app error &gt;</span>
          </button>
        </div>
      </div>
    </div>
  );
}
