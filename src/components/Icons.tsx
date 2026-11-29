import { useState } from 'react';

const CREST_IMAGE_URL = '/src/assets/images/island_crest_emblem_1795947018946.jpg';

export function TitleCrestSvg() {
  return (
    <svg viewBox="0 0 88 88" className="w-16 h-16 shrink-0" aria-hidden="true">
      <circle cx="44" cy="44" r="41" fill="#092131" stroke="#e4b85e" strokeWidth="2.5" />
      <circle cx="44" cy="44" r="34" fill="#0d354d" stroke="rgba(228,184,94,0.45)" strokeWidth="1.2" />
      <path d="M44 6 L47 13 L41 13 Z" fill="#f3cd78" />
      <path d="M44 82 L47 75 L41 75 Z" fill="#c79945" />
      <path d="M82 44 L75 47 L75 41 Z" fill="#f3cd78" />
      <path d="M6 44 L13 47 L13 41 Z" fill="#c79945" />
      <circle cx="56" cy="29" r="7.5" fill="#f6c768" />
      <path d="M36 53 C36 42 42 35 44 30" stroke="#7d4a23" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M44 30 Q35 23 28 30" stroke="#3fa35d" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M44 30 Q52 22 60 28" stroke="#3fa35d" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M44 30 Q49 33 56 38" stroke="#2f8549" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <ellipse cx="44" cy="57" rx="22" ry="8" fill="#ecd39c" stroke="#1b2b34" strokeWidth="2" />
      <path
        d="M17 65 Q26 60 35 65 T53 65 T71 65"
        fill="none"
        stroke="#7ee2e8"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TitleCrest() {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return <TitleCrestSvg />;
  }

  return (
    <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-full p-[2px] bg-gradient-to-b from-[#fae29c] via-[#d7a44b] to-[#7d5720] shadow-[0_6px_18px_rgba(3,14,22,0.65)]">
      <img
        src={CREST_IMAGE_URL}
        alt="Biểu tượng la bàn hòn đảo nhiệt đới"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full rounded-full object-cover block"
      />
    </div>
  );
}

export function BrassCornerFlourish({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`w-4 h-4 pointer-events-none ${className}`} aria-hidden="true">
      <path
        d="M2 18 V4 C2 2.9 2.9 2 4 2 H18"
        fill="none"
        stroke="rgba(243, 204, 115, 0.72)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="5.5" cy="5.5" r="1.4" fill="rgba(243, 204, 115, 0.85)" />
    </svg>
  );
}

export function ArrowRightIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <path
        d="M4 10 H15.5 M11 5.5 L15.5 10 L11 14.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StrikePipIcon({ state }: { state: 'safe' | 'wrong' | 'danger' }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
      {state === 'safe' && (
        <>
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="rgba(7, 25, 38, 0.78)"
            stroke="rgba(214, 180, 108, 0.36)"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="12" r="3" fill="rgba(160, 208, 224, 0.25)" />
        </>
      )}
      {state === 'wrong' && (
        <>
          <circle cx="12" cy="12" r="9.5" fill="#d94e3b" stroke="#2a0c08" strokeWidth="1.8" />
          <path d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5" stroke="#fff7ec" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {state === 'danger' && (
        <>
          <circle cx="12" cy="12" r="9.5" fill="#ee5730" stroke="#ffe17d" strokeWidth="2" />
          <path d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5" stroke="#fff9ee" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        d="M4 9.5 H8.5 L14 5 V19 L8.5 14.5 H4 Z"
        fill="#f7eedb"
        stroke="#0c202e"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="M17 9 L21.5 15 M21.5 9 L17 15" stroke="#f07862" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <>
          <path d="M17 9.2 A4.2 4.2 0 0 1 17 14.8" fill="none" stroke="#85e8ea" strokeWidth="2" strokeLinecap="round" />
          <path d="M19.5 6.8 A7.5 7.5 0 0 1 19.5 17.2" fill="none" stroke="#85e8ea" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" fill="#f7eedb" stroke="#0c202e" strokeWidth="1.3" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" fill="#f7eedb" stroke="#0c202e" strokeWidth="1.3" />
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        d="M19 12 A7 7 0 1 1 16.6 6.7"
        fill="none"
        stroke="#f7eedb"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path d="M17.5 3.5 L17.8 8.2 L13.1 7.9 Z" fill="#f7eedb" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" fill="#7c96a8" stroke="#0d2332" strokeWidth="1.5" />
      <path d="M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11" fill="none" stroke="#a6becf" strokeWidth="2" />
    </svg>
  );
}
