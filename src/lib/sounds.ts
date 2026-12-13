// Classic-messenger style sounds, synthesized in the browser (no audio files).

let ctx: AudioContext | null = null;
let muted = localStorage.getItem('sc.muted') === '1';

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  localStorage.setItem('sc.muted', value ? '1' : '0');
}

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Browsers only allow sound after the person has clicked or typed once.
export function unlockAudio() {
  const once = () => {
    if (!ctx) ctx = new AudioContext();
    ctx.resume().catch(() => {});
    window.removeEventListener('pointerdown', once);
    window.removeEventListener('keydown', once);
  };
  window.addEventListener('pointerdown', once);
  window.addEventListener('keydown', once);
}

/** A soft bell note: a sine with a quieter overtone and a quick decay. */
function bell(a: AudioContext, freq: number, start: number, length = 0.6, volume = 0.25) {
  const t = a.currentTime + start;
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  out.gain.exponentialRampToValueAtTime(0.0001, t + length);
  out.connect(a.destination);
  for (const [mult, level, type] of [
    [1, 1, 'sine'],
    [2, 0.35, 'sine'],
    [3.01, 0.12, 'triangle'],
  ] as const) {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.value = freq * mult;
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
}

/** New message: a bright two-note "ding-dong". */
export function playMessage() {
  const a = audio();
  if (!a) return;
  bell(a, 1318.5, 0, 0.45, 0.22); // E6
  bell(a, 987.8, 0.13, 0.7, 0.22); // B5
}

/** A contact signed in: a rising three-note chime. */
export function playOnline() {
  const a = audio();
  if (!a) return;
  bell(a, 659.3, 0, 0.5, 0.18); // E5
  bell(a, 830.6, 0.1, 0.5, 0.18); // G#5
  bell(a, 987.8, 0.2, 0.9, 0.2); // B5
}

/** Contact request or system alert: two quick high blips. */
export function playAlert() {
  const a = audio();
  if (!a) return;
  bell(a, 1568, 0, 0.25, 0.15);
  bell(a, 1568, 0.16, 0.35, 0.15);
}

/** Nudge: a low buzzing rumble. */
export function playNudge() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.3, t + 0.03);
  out.gain.setValueAtTime(0.3, t + 0.55);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  filter.connect(out).connect(a.destination);

  // Wobble the volume like a phone on vibrate.
  const wobble = a.createOscillator();
  const depth = a.createGain();
  wobble.frequency.value = 18;
  depth.gain.value = 0.5;
  const body = a.createGain();
  body.gain.value = 0.5;
  wobble.connect(depth).connect(body.gain);

  for (const f of [55, 82.5]) {
    const osc = a.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    osc.connect(body);
    osc.start(t);
    osc.stop(t + 0.85);
  }
  body.connect(filter);
  wobble.start(t);
  wobble.stop(t + 0.85);
}
