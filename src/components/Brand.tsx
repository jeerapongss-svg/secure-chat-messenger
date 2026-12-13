// Our own "Messenger" artwork: two glossy buddies (green in front, orange behind).

export function BuddyArt({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <defs>
        <radialGradient id="ba-green" cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#e9ffe0" />
          <stop offset="0.35" stopColor="#7fd65a" />
          <stop offset="0.8" stopColor="#2f9a3a" />
          <stop offset="1" stopColor="#1f6e33" />
        </radialGradient>
        <radialGradient id="ba-blue" cx="35%" cy="25%" r="85%">
          <stop offset="0" stopColor="#f2fbff" />
          <stop offset="0.35" stopColor="#8fd0f0" />
          <stop offset="0.8" stopColor="#2f86c4" />
          <stop offset="1" stopColor="#1c5a8f" />
        </radialGradient>
        <radialGradient id="ba-orange" cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="0.4" stopColor="#ffbe55" />
          <stop offset="1" stopColor="#e0780a" />
        </radialGradient>
        <filter id="ba-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.25" />
        </filter>
      </defs>
      <g filter="url(#ba-shadow)">
        {/* orange buddy behind */}
        <circle cx="82" cy="38" r="15" fill="url(#ba-orange)" />
        <path d="M58 98 Q58 58 82 58 Q106 58 106 98 Q82 104 58 98Z" fill="url(#ba-orange)" />
        {/* green buddy in front */}
        <circle cx="48" cy="34" r="19" fill="url(#ba-blue)" />
        <path d="M14 104 Q14 58 48 58 Q82 58 82 104 Q48 112 14 104Z" fill="url(#ba-green)" />
        <ellipse cx="42" cy="26" rx="9" ry="5" fill="#fff" opacity="0.55" />
        <ellipse cx="38" cy="70" rx="14" ry="5" fill="#fff" opacity="0.3" />
      </g>
    </svg>
  );
}

export function SmallBuddy({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <circle cx="82" cy="38" r="17" fill="#f59a1a" />
      <path d="M56 100 Q56 58 82 58 Q108 58 108 100Z" fill="#f59a1a" />
      <circle cx="46" cy="34" r="21" fill="#2f86c4" />
      <path d="M10 108 Q10 58 46 58 Q82 58 82 108Z" fill="#3aa83a" />
    </svg>
  );
}

/** The blue strip under the menu bar with the product name. */
export function BrandStrip({ onBack }: { onBack?: () => void }) {
  return (
    <div className="brand-strip">
      {onBack ? (
        <button className="brand-back" onClick={onBack} aria-label="Back">‹</button>
      ) : (
        <span className="brand-back" aria-hidden>‹</span>
      )}
      <SmallBuddy size={18} />
      <span className="brand-name">Messenger</span>
    </div>
  );
}
