import { useEffect, useRef, useState, type ReactNode } from 'react';

export type MenuItem = { label: string; onClick?: () => void; disabled?: boolean; checked?: boolean } | 'separator';
export type MenuDef = { label: string; items: MenuItem[] };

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
  menu?: MenuDef[];
  onFocus: () => void;
  onMinimize?: () => void;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
};

const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;

/** A movable, resizable glass window. On phones it fills the screen. */
export function Window({ title, icon, initial, minSize = { w: 300, h: 300 }, z, active, hidden, shakeKey, menu, onFocus, onMinimize, onClose, children, className }: Props) {
  const [rect, setRect] = useState(() => clampToScreen(initial));
  const [maximized, setMaximized] = useState(false);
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
          y: Math.min(Math.max(d.r.y + dy, 0), window.innerHeight - 80),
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
    if (isNarrow() || maximized || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    onFocus();
    drag.current = { kind, sx: e.clientX, sy: e.clientY, r: rect };
  };

  const box = maximized ? { left: 0, top: 0, width: '100vw', height: 'calc(100dvh - 40px)' } : { left: rect.x, top: rect.y, width: rect.w, height: rect.h };

  return (
    <section
      className={`win ${active ? 'active' : 'inactive'} ${shaking ? 'shake' : ''} ${maximized ? 'maximized' : ''} ${className ?? ''}`}
      style={{ ...box, zIndex: z, display: hidden ? 'none' : undefined }}
      onPointerDown={onFocus}
      role="dialog"
      aria-label={title}
    >
      <header className="win-title" onPointerDown={start('move')} onDoubleClick={() => setMaximized((m) => !m)}>
        {icon && <span className="win-icon">{icon}</span>}
        <span className="win-title-text">{title}</span>
        <div className="win-buttons">
          {onMinimize && (
            <button className="win-btn" aria-label="Minimize" title="Minimize" onClick={onMinimize}>
              <svg viewBox="0 0 10 10" width="10" height="10"><rect x="1.5" y="6.5" width="7" height="2" fill="#fff" stroke="#3b4a5c" strokeWidth="0.6" /></svg>
            </button>
          )}
          <button className="win-btn" aria-label={maximized ? 'Restore' : 'Maximize'} title={maximized ? 'Restore' : 'Maximize'} onClick={() => setMaximized((m) => !m)}>
            <svg viewBox="0 0 10 10" width="10" height="10">
              <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="#fff" strokeWidth="2.2" />
              <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="#3b4a5c" strokeWidth="0.6" />
            </svg>
          </button>
          {onClose && (
            <button className="win-btn close" aria-label="Close" title="Close" onClick={onClose}>
              <svg viewBox="0 0 10 10" width="10" height="10">
                <path d="M2 2 L8 8 M8 2 L2 8" stroke="#3a0d06" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M2 2 L8 8 M8 2 L2 8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </header>
      {menu && <MenuBar menu={menu} />}
      <div className="win-body">{children}</div>
      {!maximized && <div className="win-resize" onPointerDown={start('resize')} aria-hidden />}
    </section>
  );
}

function MenuBar({ menu }: { menu: MenuDef[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="menubar" ref={ref} role="menubar">
      {menu.map((m, i) => (
        <div key={m.label} className="menubar-item">
          <button
            className={open === i ? 'open' : ''}
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            onPointerEnter={() => open !== null && setOpen(i)}
          >
            {m.label}
          </button>
          {open === i && (
            <div className="menu-dropdown" role="menu">
              {m.items.map((it, j) =>
                it === 'separator' ? (
                  <hr key={j} />
                ) : (
                  <button
                    key={it.label}
                    role="menuitem"
                    disabled={it.disabled}
                    onClick={() => {
                      setOpen(null);
                      it.onClick?.();
                    }}
                  >
                    <span className="menu-check">{it.checked ? '✓' : ''}</span>
                    {it.label}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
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
