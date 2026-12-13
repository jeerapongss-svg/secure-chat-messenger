import { useEffect, useRef, useState, type ReactNode } from 'react';

type Props = {
  title: string;
  icon?: ReactNode;
  initial: { x: number; y: number; w: number; h: number };
  minSize?: { w: number; h: number };
  z: number;
  active: boolean;
  hidden?: boolean;
  /** Change this number to shake the window (nudges). */
  shakeKey?: number;
  onFocus: () => void;
  onMinimize?: () => void;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
};

const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;

/** A movable, resizable desktop-style window. On phones it fills the screen. */
export function Window({ title, icon, initial, minSize = { w: 300, h: 300 }, z, active, hidden, shakeKey, onFocus, onMinimize, onClose, children, className }: Props) {
  const [rect, setRect] = useState(() => clampToScreen(initial));
  const [shaking, setShaking] = useState(false);
  const drag = useRef<{ kind: 'move' | 'resize'; sx: number; sy: number; r: typeof rect } | null>(null);

  useEffect(() => {
    if (!shakeKey) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 750);
    return () => clearTimeout(t);
  }, [shakeKey]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.sx;
      const dy = e.clientY - d.sy;
      if (d.kind === 'move') {
        setRect({
          ...d.r,
          x: Math.min(Math.max(d.r.x + dx, -d.r.w + 80), window.innerWidth - 80),
          y: Math.min(Math.max(d.r.y + dy, 0), window.innerHeight - 70),
        });
      } else {
        setRect({ ...d.r, w: Math.max(minSize.w, d.r.w + dx), h: Math.max(minSize.h, d.r.h + dy) });
      }
    };
    const onUp = () => (drag.current = null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [minSize.w, minSize.h]);

  const start = (kind: 'move' | 'resize') => (e: React.PointerEvent) => {
    if (isNarrow() || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    onFocus();
    drag.current = { kind, sx: e.clientX, sy: e.clientY, r: rect };
  };

  return (
    <section
      className={`win ${active ? 'active' : 'inactive'} ${shaking ? 'shake' : ''} ${className ?? ''}`}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: z, display: hidden ? 'none' : undefined }}
      onPointerDown={onFocus}
      role="dialog"
      aria-label={title}
    >
      <header className="win-title" onPointerDown={start('move')} onDoubleClick={onMinimize}>
        {icon && <span className="win-icon">{icon}</span>}
        <span className="win-title-text">{title}</span>
        <div className="win-buttons">
          {onMinimize && (
            <button className="win-btn" aria-label="Minimize" title="Minimize" onClick={onMinimize}>
              <svg viewBox="0 0 10 10" width="10" height="10"><rect x="1" y="7" width="7" height="2" fill="#fff" /></svg>
            </button>
          )}
          {onClose && (
            <button className="win-btn close" aria-label="Close" title="Close" onClick={onClose}>
              <svg viewBox="0 0 10 10" width="10" height="10"><path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="#fff" strokeWidth="1.8" /></svg>
            </button>
          )}
        </div>
      </header>
      <div className="win-body">{children}</div>
      <div className="win-resize" onPointerDown={start('resize')} aria-hidden />
    </section>
  );
}

function clampToScreen(r: { x: number; y: number; w: number; h: number }) {
  const maxW = window.innerWidth - 16;
  const maxH = window.innerHeight - 60;
  const w = Math.min(r.w, maxW);
  const h = Math.min(r.h, maxH);
  return {
    w,
    h,
    x: Math.max(8, Math.min(r.x, window.innerWidth - w - 8)),
    y: Math.max(8, Math.min(r.y, window.innerHeight - h - 50)),
  };
}
