import React from 'react';

export function AmalLinkMark({ className = 'w-11 h-11' }) {
  return (
    <div className={`${className} shrink-0 relative flex items-center justify-center`} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        {/* Outer dotted network boundary */}
        <circle cx="50" cy="50" r="38" stroke="#D1D5DB" strokeWidth="1.8" strokeDasharray="2 3" />

        {/* Interconnecting triangular relations */}
        <line x1="50" y1="28" x2="33" y2="61" stroke="#7A1E3A" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="50" y1="28" x2="67" y2="61" stroke="#1E5E3A" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="33" y1="61" x2="67" y2="61" stroke="#7A1E3A" strokeWidth="2.2" strokeLinecap="round" />

        {/* Orbiting network nodes */}
        <circle cx="50" cy="14" r="3.2" fill="#1E5E3A" />
        <circle cx="75" cy="27" r="3.2" fill="#7A1E3A" />
        <circle cx="82" cy="55" r="3.2" fill="#1E5E3A" />
        <circle cx="68" cy="80" r="3.2" fill="#1E5E3A" />
        <circle cx="32" y="80" r="3.2" fill="#1E5E3A" />
        <circle cx="18" cy="55" r="3.2" fill="#1E5E3A" />
        <circle cx="25" cy="27" r="3.2" fill="#7A1E3A" />

        {/* Top volunteer figure (burgundy) */}
        <circle cx="50" cy="26" r="5" fill="#7A1E3A" />
        <path d="M43 40 C43 34 57 34 57 40 Z" fill="#7A1E3A" />

        {/* Bottom left volunteer figure (green) */}
        <circle cx="35" cy="58" r="4.5" fill="#1E5E3A" />
        <path d="M28 71 C28 65 42 65 42 71 Z" fill="#1E5E3A" />

        {/* Bottom right volunteer figure (green) */}
        <circle cx="65" cy="58" r="4.5" fill="#1E5E3A" />
        <path d="M58 71 C58 65 72 65 72 71 Z" fill="#1E5E3A" />
      </svg>
    </div>
  );
}

export default function AmalLinkLogo({ partnership = 'Volunteer Platform in collaboration with Muslim Volunteer Malaysia (MVM)' }) {
  return (
    <header className="px-5 pt-4 pb-4 lg:hidden">
      <div className="flex items-center justify-center gap-2.5 mb-2">
        <AmalLinkMark className="w-11 h-11" />
        <p className="font-display text-3xl font-semibold tracking-tight">
          <span className="text-amal-burgundy">Amal</span>
          <span className="text-amal-green">Link</span>
        </p>
      </div>
      <p className="text-[11px] leading-snug text-gray-600 font-medium max-w-xs mx-auto">{partnership}</p>
    </header>
  );
}
