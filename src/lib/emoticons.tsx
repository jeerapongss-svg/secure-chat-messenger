import type { ReactNode } from 'react';

// Our own hand-drawn emoticon set (24×24 SVGs). Type the code in a message and
// it shows as the picture, like the classic messengers did.

type Emo = { name: string; codes: string[]; art: ReactNode };

const OUTLINE = '#a86a00';

/** Round yellow face; `skin` lets angry/devil faces change colour. */
function Face({ children, skin = 'url(#sc-face)' }: { children?: ReactNode; skin?: string }) {
  return (
    <>
      <circle cx="12" cy="12" r="10.2" fill={skin} stroke={OUTLINE} strokeWidth="1" />
      <ellipse cx="9" cy="6.8" rx="4" ry="2" fill="#fff" opacity="0.45" />
      {children}
    </>
  );
}

const eyes = (
  <>
    <ellipse cx="8.6" cy="9.6" rx="1.2" ry="1.8" fill="#3a2600" />
    <ellipse cx="15.4" cy="9.6" rx="1.2" ry="1.8" fill="#3a2600" />
  </>
);
const smileMouth = <path d="M7.2 14.2 Q12 18.6 16.8 14.2" fill="none" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />;
const sadMouth = <path d="M7.8 17 Q12 13.2 16.2 17" fill="none" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />;

const EMOTICONS: Emo[] = [
  { name: 'Smile', codes: [':-)', ':)'], art: <Face>{eyes}{smileMouth}</Face> },
  {
    name: 'Big grin',
    codes: [':-D', ':D', ':d'],
    art: (
      <Face>
        {eyes}
        <path d="M6.6 13.2 H17.4 Q16.6 19 12 19 Q7.4 19 6.6 13.2Z" fill="#7a1d00" stroke="#3a2600" strokeWidth="1" />
        <path d="M7.2 13.6 H16.8 V15 H7.2Z" fill="#fff" />
      </Face>
    ),
  },
  {
    name: 'Wink',
    codes: [';-)', ';)'],
    art: (
      <Face>
        <path d="M7.2 9.8 Q8.6 8.4 10 9.8" fill="none" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="15.4" cy="9.6" rx="1.2" ry="1.8" fill="#3a2600" />
        {smileMouth}
      </Face>
    ),
  },
  {
    name: 'Tongue out',
    codes: [':-P', ':P', ':p'],
    art: (
      <Face>
        {eyes}
        <path d="M7.5 14.5 H16.5" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M10 14.5 V17 Q12 19.6 14 17 V14.5Z" fill="#ff5b7a" stroke="#a3173a" strokeWidth="0.8" />
      </Face>
    ),
  },
  { name: 'Sad', codes: [':-(', ':('], art: <Face>{eyes}{sadMouth}</Face> },
  {
    name: 'Crying',
    codes: [":'("],
    art: (
      <Face>
        {eyes}
        {sadMouth}
        <path d="M7.4 11.8 Q6.4 14 7.4 15 Q8.4 14 7.4 11.8Z" fill="#4fb3ff" />
        <path d="M16.6 11.8 Q15.6 14 16.6 15 Q17.6 14 16.6 11.8Z" fill="#4fb3ff" />
      </Face>
    ),
  },
  {
    name: 'Angry',
    codes: [':-@', ':@'],
    art: (
      <Face skin="url(#sc-angry)">
        <path d="M6.6 7.4 L10.2 9" stroke="#3a0000" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M17.4 7.4 L13.8 9" stroke="#3a0000" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="8.8" cy="10.6" r="1.1" fill="#3a0000" />
        <circle cx="15.2" cy="10.6" r="1.1" fill="#3a0000" />
        <path d="M8 16.6 Q12 13.8 16 16.6" fill="none" stroke="#3a0000" strokeWidth="1.5" strokeLinecap="round" />
      </Face>
    ),
  },
  {
    name: 'Surprised',
    codes: [':-O', ':O', ':o'],
    art: (
      <Face>
        {eyes}
        <ellipse cx="12" cy="15.8" rx="2.3" ry="2.8" fill="#7a1d00" stroke="#3a2600" strokeWidth="1" />
      </Face>
    ),
  },
  {
    name: 'Embarrassed',
    codes: [':-$', ':$'],
    art: (
      <Face>
        {eyes}
        <ellipse cx="6.8" cy="13.4" rx="2" ry="1.2" fill="#ff6b6b" opacity="0.7" />
        <ellipse cx="17.2" cy="13.4" rx="2" ry="1.2" fill="#ff6b6b" opacity="0.7" />
        <path d="M9.4 15.6 Q12 16.8 14.6 15.6" fill="none" stroke="#3a2600" strokeWidth="1.3" strokeLinecap="round" />
      </Face>
    ),
  },
  {
    name: 'Confused',
    codes: [':-S', ':S', ':s'],
    art: (
      <Face>
        {eyes}
        <path d="M7.4 15.6 Q9 14 10.4 15.6 T13.6 15.6 T16.6 15" fill="none" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />
      </Face>
    ),
  },
  {
    name: 'Cool',
    codes: ['(H)', '(h)'],
    art: (
      <Face>
        <path d="M4.2 8.6 H19.8 L19 10 Q18.6 12.8 15.6 12.8 Q13 12.8 12.6 10.4 H11.4 Q11 12.8 8.4 12.8 Q5.4 12.8 5 10Z" fill="#1b1b1b" />
        <path d="M6.4 9.6 L8 9.4" stroke="#fff" strokeWidth="0.8" opacity="0.7" />
        {smileMouth}
      </Face>
    ),
  },
  {
    name: 'Angel',
    codes: ['(A)', '(a)'],
    art: (
      <>
        <g transform="translate(0 1.6) scale(1 0.93)">
          <Face>{eyes}{smileMouth}</Face>
        </g>
        <ellipse cx="12" cy="2.6" rx="6" ry="1.7" fill="none" stroke="#ffd400" strokeWidth="1.4" />
      </>
    ),
  },
  {
    name: 'Devil',
    codes: ['(6)'],
    art: (
      <>
        <path d="M4.4 6.4 L3.6 1.6 L8 4.6Z M19.6 6.4 L20.4 1.6 L16 4.6Z" fill="#b01212" />
        <Face skin="url(#sc-devil)">
          <path d="M6.8 8 L10 9.4 M17.2 8 L14 9.4" stroke="#2b0000" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="9" cy="10.8" r="1" fill="#2b0000" />
          <circle cx="15" cy="10.8" r="1" fill="#2b0000" />
          <path d="M7 14.2 Q12 18.4 17 14.2" fill="none" stroke="#2b0000" strokeWidth="1.4" strokeLinecap="round" />
        </Face>
      </>
    ),
  },
  {
    name: 'Sleepy',
    codes: ['|-)'],
    art: (
      <Face>
        <path d="M7 10 H10.4 M13.6 10 H17" stroke="#3a2600" strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="12" cy="15.8" rx="1.6" ry="1.4" fill="#7a1d00" />
        <text x="17" y="6" fontSize="6" fontWeight="bold" fill="#3366cc" fontFamily="Arial">z</text>
      </Face>
    ),
  },
  {
    name: 'Nerd',
    codes: ['8-|'],
    art: (
      <Face>
        <circle cx="8.4" cy="10" r="2.8" fill="#fff" stroke="#222" strokeWidth="1.1" />
        <circle cx="15.6" cy="10" r="2.8" fill="#fff" stroke="#222" strokeWidth="1.1" />
        <path d="M11.2 10 H12.8" stroke="#222" strokeWidth="1.1" />
        <circle cx="8.6" cy="10.4" r="1" fill="#222" />
        <circle cx="15.8" cy="10.4" r="1" fill="#222" />
        <path d="M8.2 15 Q12 17.4 15.8 15" fill="none" stroke="#3a2600" strokeWidth="1.3" strokeLinecap="round" />
        <rect x="10.6" y="15.6" width="1.3" height="1.6" fill="#fff" stroke="#3a2600" strokeWidth="0.4" />
        <rect x="12" y="15.6" width="1.3" height="1.6" fill="#fff" stroke="#3a2600" strokeWidth="0.4" />
      </Face>
    ),
  },
  {
    name: 'Heart',
    codes: ['(L)', '(l)'],
    art: <path d="M12 21 C4 15 2 11.4 2 8.4 C2 5.4 4.4 3.4 7 3.4 C9 3.4 10.8 4.6 12 6.6 C13.2 4.6 15 3.4 17 3.4 C19.6 3.4 22 5.4 22 8.4 C22 11.4 20 15 12 21Z" fill="url(#sc-heart)" stroke="#8c0019" strokeWidth="1" />,
  },
  {
    name: 'Broken heart',
    codes: ['(U)', '(u)'],
    art: (
      <>
        <path d="M11 20 C4 15 2 11.4 2 8.4 C2 5.4 4.4 3.4 7 3.4 C9 3.4 10.4 4.4 11.4 6 L10 9.6 L12.2 12 L10.6 15Z" fill="url(#sc-heart)" stroke="#8c0019" strokeWidth="1" />
        <path d="M13.4 20.6 C20 15 22 11.4 22 8.4 C22 5.4 19.6 3.4 17 3.4 C15 3.4 13.6 4.4 12.8 5.6 L11.6 9.4 L13.8 12 L12.6 15.4Z" fill="url(#sc-heart)" stroke="#8c0019" strokeWidth="1" />
      </>
    ),
  },
  {
    name: 'Thumbs up',
    codes: ['(Y)', '(y)'],
    art: (
      <>
        <rect x="3" y="11" width="4" height="10" rx="1" fill="#3d6fd6" stroke="#1d3f8f" strokeWidth="0.8" />
        <path d="M7 11.4 L10.6 4.6 Q11.4 2.8 12.8 3.6 Q14 4.4 13.4 6.6 L12.6 9.6 H18.6 Q20.6 9.6 20.4 11.6 L19 19 Q18.6 21 16.6 21 H7Z" fill="#ffd48a" stroke="#a86a00" strokeWidth="1" />
      </>
    ),
  },
  {
    name: 'Thumbs down',
    codes: ['(N)', '(n)'],
    art: (
      <g transform="rotate(180 12 12)">
        <rect x="3" y="11" width="4" height="10" rx="1" fill="#3d6fd6" stroke="#1d3f8f" strokeWidth="0.8" />
        <path d="M7 11.4 L10.6 4.6 Q11.4 2.8 12.8 3.6 Q14 4.4 13.4 6.6 L12.6 9.6 H18.6 Q20.6 9.6 20.4 11.6 L19 19 Q18.6 21 16.6 21 H7Z" fill="#ffd48a" stroke="#a86a00" strokeWidth="1" />
      </g>
    ),
  },
  {
    name: 'Kiss',
    codes: ['(K)', '(k)'],
    art: (
      <>
        <path d="M2.5 12 Q6 6.5 9.5 8 Q12 9 12 9.6 Q12 9 14.5 8 Q18 6.5 21.5 12 Q18 18.5 12 18.5 Q6 18.5 2.5 12Z" fill="#e8173f" stroke="#8c0019" strokeWidth="1" />
        <path d="M3.5 12 Q12 13.6 20.5 12" fill="none" stroke="#8c0019" strokeWidth="1" />
      </>
    ),
  },
  {
    name: 'Coffee',
    codes: ['(C)', '(c)'],
    art: (
      <>
        <path d="M8 2.5 Q6.8 4 8 5.5 Q9.2 7 8 8.5 M12 2.5 Q10.8 4 12 5.5 Q13.2 7 12 8.5" fill="none" stroke="#9a9a9a" strokeWidth="1" />
        <path d="M4 10 H17 V16 Q17 20.5 12.5 20.5 H8.5 Q4 20.5 4 16Z" fill="#fff" stroke="#5a5a5a" strokeWidth="1" />
        <path d="M17 11.6 Q21 11.6 21 14.2 Q21 16.8 17 16.6" fill="none" stroke="#5a5a5a" strokeWidth="1.3" />
        <ellipse cx="10.5" cy="10.6" rx="6" ry="0.9" fill="#6b3a12" />
      </>
    ),
  },
  {
    name: 'Rose',
    codes: ['(F)', '(f)'],
    art: (
      <>
        <path d="M12 12 V22" stroke="#2c8a2c" strokeWidth="1.4" />
        <path d="M12 17 Q8 15 6.6 17.6 Q9.6 18.8 12 17Z" fill="#3cae3c" />
        <circle cx="12" cy="8" r="5.6" fill="#e0143c" stroke="#8c0019" strokeWidth="0.9" />
        <path d="M9.4 7.4 Q12 4.6 14.6 7.6 Q12 10.6 9.4 7.4Z M8.6 9.6 Q12 13.4 15.4 9.6" fill="none" stroke="#8c0019" strokeWidth="0.9" />
      </>
    ),
  },
  {
    name: 'Star',
    codes: ['(*)'],
    art: <path d="M12 2 L14.9 8.6 L22 9.3 L16.6 14 L18.2 21 L12 17.3 L5.8 21 L7.4 14 L2 9.3 L9.1 8.6Z" fill="url(#sc-face)" stroke={OUTLINE} strokeWidth="1" />,
  },
  {
    name: 'Gift',
    codes: ['(G)', '(g)'],
    art: (
      <>
        <rect x="3" y="9" width="18" height="12" rx="1" fill="#3d8bfd" stroke="#1d4fa8" strokeWidth="0.9" />
        <rect x="2" y="7" width="20" height="4" rx="1" fill="#5aa0ff" stroke="#1d4fa8" strokeWidth="0.9" />
        <rect x="10.6" y="7" width="2.8" height="14" fill="#ffd400" />
        <path d="M12 7 Q7 1.6 6.4 5 Q6.4 7 12 7 Q17.6 7 17.6 5 Q17 1.6 12 7Z" fill="#ffd400" stroke="#b08f00" strokeWidth="0.8" />
      </>
    ),
  },
  {
    name: 'Cake',
    codes: ['(^)'],
    art: (
      <>
        <rect x="11.2" y="2.4" width="1.6" height="5" fill="#7fb8ff" />
        <path d="M12 0.8 Q13.2 2 12 2.8 Q10.8 2 12 0.8Z" fill="#ff9d00" />
        <rect x="3.5" y="8" width="17" height="12.5" rx="1.6" fill="#f7d6a8" stroke="#a87a3a" strokeWidth="0.9" />
        <path d="M3.5 11 Q6 13.4 8.2 11 T12.4 11 T16.6 11 T20.5 11 V8.8 Q20.5 8 19.6 8 H4.4 Q3.5 8 3.5 8.8Z" fill="#ff7eb3" />
      </>
    ),
  },
  {
    name: 'Sun',
    codes: ['(#)'],
    art: (
      <>
        <g stroke="#f59a00" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 1.5 V4.5 M12 19.5 V22.5 M1.5 12 H4.5 M19.5 12 H22.5 M4.6 4.6 L6.7 6.7 M17.3 17.3 L19.4 19.4 M4.6 19.4 L6.7 17.3 M17.3 6.7 L19.4 4.6" />
        </g>
        <circle cx="12" cy="12" r="5.6" fill="url(#sc-face)" stroke="#f59a00" strokeWidth="1" />
      </>
    ),
  },
  {
    name: 'Moon',
    codes: ['(S)'],
    art: <path d="M15 2.4 A9.6 9.6 0 1 0 21.6 16 A7.6 7.6 0 1 1 15 2.4Z" fill="#ffe680" stroke="#b09000" strokeWidth="1" />,
  },
  {
    name: 'Music',
    codes: ['(8)'],
    art: (
      <>
        <path d="M9 18 V5 L19 3 V16" fill="none" stroke="#5b2bb5" strokeWidth="1.8" />
        <ellipse cx="6.6" cy="18" rx="3" ry="2.3" fill="#5b2bb5" />
        <ellipse cx="16.6" cy="16" rx="3" ry="2.3" fill="#5b2bb5" />
      </>
    ),
  },
  {
    name: 'Light bulb',
    codes: ['(I)', '(i)'],
    art: (
      <>
        <path d="M12 2 Q18.5 2 18.5 8.6 Q18.5 12 15.6 14.6 V17 H8.4 V14.6 Q5.5 12 5.5 8.6 Q5.5 2 12 2Z" fill="#fff59a" stroke="#b09000" strokeWidth="1" />
        <rect x="8.4" y="17" width="7.2" height="4" rx="1" fill="#a0a0a0" stroke="#606060" strokeWidth="0.8" />
      </>
    ),
  },
  {
    name: 'Email',
    codes: ['(E)', '(e)'],
    art: (
      <>
        <rect x="2.5" y="5.5" width="19" height="13" rx="1" fill="#fff" stroke="#4a6fb5" strokeWidth="1" />
        <path d="M2.8 6 L12 13 L21.2 6" fill="none" stroke="#4a6fb5" strokeWidth="1" />
      </>
    ),
  },
];

/** Gradients the drawings share. Render once near the top of the page. */
export function EmoticonDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <radialGradient id="sc-face" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff38a" />
          <stop offset="0.6" stopColor="#ffd21a" />
          <stop offset="1" stopColor="#f0a500" />
        </radialGradient>
        <radialGradient id="sc-angry" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ff9a7a" />
          <stop offset="1" stopColor="#e0321a" />
        </radialGradient>
        <radialGradient id="sc-devil" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#c98aff" />
          <stop offset="1" stopColor="#7a1fd1" />
        </radialGradient>
        <radialGradient id="sc-heart" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ff7a92" />
          <stop offset="1" stopColor="#d4002a" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export const emoticonList = EMOTICONS;

export function Emoticon({ emo, size = 19 }: { emo: Emo; size?: number }) {
  return (
    <svg className="emo" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={emo.name}>
      <title>{`${emo.name}  ${emo.codes[0]}`}</title>
      {emo.art}
    </svg>
  );
}

const byCode = new Map<string, Emo>();
for (const e of EMOTICONS) for (const c of e.codes) byCode.set(c, e);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CODE_RE = new RegExp(
  [...byCode.keys()].sort((a, b) => b.length - a.length).map(escape).join('|'),
  'g',
);
const URL_RE = /(https?:\/\/[^\s<]+)/g;

/** Text → pieces with emoticons drawn and links clickable. */
export function renderMessage(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let key = 0;
  text.split(URL_RE).forEach((part, i) => {
    if (i % 2 === 1) {
      out.push(
        <a key={key++} href={part} target="_blank" rel="noopener noreferrer">
          {part}
        </a>,
      );
      return;
    }
    let last = 0;
    for (const m of part.matchAll(CODE_RE)) {
      if (m.index > last) out.push(part.slice(last, m.index));
      out.push(<Emoticon key={key++} emo={byCode.get(m[0])!} />);
      last = m.index + m[0].length;
    }
    if (last < part.length) out.push(part.slice(last));
  });
  return out;
}
