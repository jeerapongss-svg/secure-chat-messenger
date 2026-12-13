import { useEffect, useState, type ReactNode } from 'react';
import { BuddyArt, SmallBuddy } from './Brand';

export type TaskItem = { id: string; label: string; icon?: ReactNode; pressed: boolean; flash: boolean; onClick: () => void };

export function Taskbar({ onStart, items = [], tray }: { onStart?: () => void; items?: TaskItem[]; tray?: ReactNode }) {
  return (
    <div className="taskbar">
      <button className="start-orb" onClick={onStart} title="Messenger" aria-label="Show Messenger">
        <SmallBuddy size={22} />
      </button>
      <div className="taskbar-items">
        {items.map((t) => (
          <button key={t.id} className={`taskbar-item ${t.pressed ? 'pressed' : ''} ${t.flash ? 'flash' : ''}`} onClick={t.onClick} title={t.label}>
            {t.icon} <span>{t.label}</span>
          </button>
        ))}
      </div>
      <div className="tray">
        {tray}
        <Clock />
      </div>
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="clock">
      {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      <small>{now.toLocaleDateString()}</small>
    </span>
  );
}

/** Small dialog frame used for About and other pop-ups. */
export function DialogFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="win active modal" role="dialog" aria-label={title}>
        <header className="win-title">
          <span className="win-icon"><SmallBuddy size={16} /></span>
          <span className="win-title-text">{title}</span>
          <div className="win-buttons">
            <button className="win-btn close" aria-label="Close" onClick={onClose}>
              <svg viewBox="0 0 10 10" width="10" height="10">
                <path d="M2 2 L8 8 M8 2 L2 8" stroke="#3a0d06" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M2 2 L8 8 M8 2 L2 8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </header>
        <div className="win-body modal-body">{children}</div>
      </div>
    </div>
  );
}

export function AboutBox({ onClose }: { onClose: () => void }) {
  return (
    <DialogFrame title="About Messenger" onClose={onClose}>
      <div className="about">
        <BuddyArt size={72} />
        <div>
          <p><b>Messenger</b></p>
          <p>A throwback instant messenger for your browser: contacts, status, emoticons, nudges and the sounds to match.</p>
          <p className="muted">Type codes like :) (L) (Y) to send emoticons.</p>
        </div>
      </div>
      <div className="modal-buttons">
        <button className="signin-button small" onClick={onClose}>OK</button>
      </div>
    </DialogFrame>
  );
}
