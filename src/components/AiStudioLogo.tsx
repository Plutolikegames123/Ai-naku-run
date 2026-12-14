import React from 'react';

export function AiStudioRibbonLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="neonRibbonA" x1="4" y1="6" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="38%" stopColor="#9B72CB" />
          <stop offset="72%" stopColor="#D96570" />
          <stop offset="100%" stopColor="#F4B400" />
        </linearGradient>
        <linearGradient id="neonRibbonB" x1="30" y1="6" x2="6" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34A853" />
          <stop offset="50%" stopColor="#4285F4" />
          <stop offset="100%" stopColor="#9B72CB" />
        </linearGradient>
      </defs>
      <path
        d="M25.5 7.5C21.2 4.8 14.3 5.2 11.4 9.2C8.9 12.7 11.6 16.5 18 18C24.4 19.5 27.1 23.3 24.6 26.8C21.7 30.8 14.8 31.2 10.5 28.5"
        stroke="url(#neonRibbonA)"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M25.5 7.5C22.8 5.8 19.1 5.4 16 6.2"
        stroke="url(#neonRibbonB)"
        strokeWidth="4.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BlueSparkleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
        fill="#669DF6"
      />
    </svg>
  );
}

export function NeonOrbsBadge() {
  return (
    <div className="relative inline-flex items-center justify-center mb-4">
      {/* Subtle floating space/game orbs */}
      <span className="absolute -left-7 -top-1.5 w-3 h-3 rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 opacity-85" />
      <span className="absolute -right-6 -top-2 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-rose-400 to-amber-400 opacity-85" />
      <span className="absolute -right-8 bottom-0 w-2 h-2 rounded-full bg-emerald-400 opacity-80" />
      <div className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#4285f4]/20 via-[#9b72cb]/25 to-[#d96570]/20 border border-[#5f6368]/60 flex items-center gap-1.5">
        <span className="text-[11px] font-semibold tracking-widest bg-gradient-to-r from-[#8ab4f8] via-[#c58af9] to-[#f28b82] bg-clip-text text-transparent">
          NEON
        </span>
      </div>
    </div>
  );
}
