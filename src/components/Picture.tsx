import { STATUS_COLOR, type Status } from '../lib/data';

// Display pictures: a picture on a glossy tile, framed in the person's status colour.
export const PICTURES: Record<string, { emoji: string; bg: [string, string] }> = {
  duck: { emoji: '🦆', bg: ['#bfe6ff', '#5fb0f0'] },
  cat: { emoji: '🐱', bg: ['#ffe2c4', '#f5a05a'] },
  dog: { emoji: '🐶', bg: ['#e9dcc9', '#b98f5e'] },
  flower: { emoji: '🌼', bg: ['#d8f7c8', '#6cc24a'] },
  sun: { emoji: '🌞', bg: ['#fff3b0', '#ffb300'] },
  ball: { emoji: '⚽', bg: ['#c8f0c8', '#3c9a3c'] },
  guitar: { emoji: '🎸', bg: ['#ffd0d0', '#e04848'] },
  rocket: { emoji: '🚀', bg: ['#2a2f6b', '#0b0e2e'] },
  fish: { emoji: '🐠', bg: ['#b5f2ff', '#1aa4c8'] },
  tree: { emoji: '🌴', bg: ['#fff0c2', '#5ec8e5'] },
  car: { emoji: '🏎️', bg: ['#e6e6e6', '#8a8a8a'] },
  game: { emoji: '🎮', bg: ['#e2d4ff', '#7a4fd1'] },
  pizza: { emoji: '🍕', bg: ['#fff0cc', '#ff9248'] },
  panda: { emoji: '🐼', bg: ['#f2f2f2', '#9bd3a0'] },
  wolf: { emoji: '🐺', bg: ['#dfe6ee', '#5b6d82'] },
  heart: { emoji: '💖', bg: ['#ffe0ef', '#ff6aa8'] },
};

export function Picture({ pic, status, size = 64 }: { pic: string; status?: Status | 'invisible'; size?: number }) {
  const p = PICTURES[pic] ?? PICTURES.duck;
  const frame = status ? STATUS_COLOR[status] : '#8fa9c9';
  return (
    <div
      className="picture"
      style={{
        width: size,
        height: size,
        borderColor: frame,
        boxShadow: `0 0 0 1px #fff inset, 0 0 6px ${frame}88`,
      }}
    >
      <div className="picture-inner" style={{ background: `linear-gradient(160deg, ${p.bg[0]}, ${p.bg[1]})`, fontSize: size * 0.55 }}>
        <span>{p.emoji}</span>
      </div>
    </div>
  );
}

/** Small person icon in the status colour, used in the contact list. */
export function StatusIcon({ status, size = 16 }: { status: Status | 'invisible'; size?: number }) {
  const c = STATUS_COLOR[status];
  const badge =
    status === 'busy' || status === 'phone' ? (
      <g>
        <circle cx="17.5" cy="17.5" r="5" fill="#d9252a" stroke="#fff" strokeWidth="1.2" />
        <rect x="14.8" y="16.7" width="5.4" height="1.6" fill="#fff" />
      </g>
    ) : status === 'away' || status === 'brb' || status === 'lunch' ? (
      <g>
        <circle cx="17.5" cy="17.5" r="5" fill="#f39a12" stroke="#fff" strokeWidth="1.2" />
        <path d="M17.5 14.6 V17.8 H19.8" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    ) : null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={`si-${status}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="0.5" stopColor={c} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <circle cx="10" cy="7" r="5" fill={`url(#si-${status})`} stroke="#00000055" strokeWidth="0.8" />
      <path d="M1.5 22 Q1.5 13 10 13 Q18.5 13 18.5 22Z" fill={`url(#si-${status})`} stroke="#00000055" strokeWidth="0.8" />
      {badge}
    </svg>
  );
}
