import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { emoticonList, Emoticon, renderMessage } from '../lib/emoticons';
import { COLORS, FONTS, STATUS_LABEL, type Contact, type Conversation, type Message, type MessageStyle, type MyStatus, type Profile, type Status } from '../lib/data';
import { Picture, StatusIcon } from './Picture';

export type Person = Profile & { status: Status; isContact: boolean };

type Props = {
  conv: Conversation;
  me: Profile;
  myStatus: MyStatus;
  people: Map<string, Person>;
  messages: Message[] | undefined;
  style: MessageStyle;
  active: boolean;
  onStyle: (s: MessageStyle) => void;
  onSend: (body: string) => Promise<void>;
  onNudge: () => Promise<void>;
  onInvite: () => void;
  onRead: () => void;
};

const TYPING_SHOW_MS = 5000;

export function ChatWindowBody({ conv, me, myStatus, people, messages, style, active, onStyle, onSend, onNudge, onInvite, onRead }: Props) {
  const [text, setText] = useState('');
  const [panel, setPanel] = useState<'none' | 'emo' | 'font'>('none');
  const [error, setError] = useState('');
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [, tick] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSent = useRef(0);
  const stick = useRef(true);

  const others = conv.conversation_members.filter((m) => m.user_id !== me.id).map((m) => people.get(m.user_id));
  const other = !conv.is_group ? others[0] : undefined;
  const canSend = conv.is_group || Boolean(other?.isContact);

  // "X is typing…" over a private broadcast channel only members can join.
  useEffect(() => {
    let cancelled = false;
    let ch: RealtimeChannel | null = null;
    (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      ch = supabase.channel(`conv:${conv.id}`, { config: { private: true, broadcast: { self: false } } });
      ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
        const uid = (payload as { user_id?: string }).user_id;
        if (uid && uid !== me.id) setTyping((t) => ({ ...t, [uid]: Date.now() }));
      }).subscribe();
      channelRef.current = ch;
    })();
    return () => {
      cancelled = true;
      if (ch) supabase.removeChannel(ch);
      channelRef.current = null;
    };
  }, [conv.id, me.id]);

  // Hide typing notices that went quiet, and drop them when that person's message arrives.
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const lastMsg = messages?.[messages.length - 1];
  useEffect(() => {
    if (lastMsg) setTyping((t) => {
      if (!(lastMsg.sender_id in t)) return t;
      const next = { ...t };
      delete next[lastMsg.sender_id];
      return next;
    });
  }, [lastMsg]);

  // Keep the newest message in view unless the person scrolled up to read.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages?.length]);

  useEffect(() => {
    if (active && lastMsg && document.visibilityState === 'visible') onRead();
  }, [active, lastMsg, onRead]);

  useEffect(() => {
    if (active) inputRef.current?.focus();
  }, [active]);

  function notifyTyping() {
    const now = Date.now();
    if (myStatus === 'invisible' || now - lastTypingSent.current < 2500) return;
    lastTypingSent.current = now;
    channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { user_id: me.id } });
  }

  async function send() {
    const body = text.trim();
    if (!body || !canSend) return;
    setError('');
    setText('');
    stick.current = true;
    try {
      await onSend(body);
    } catch (e) {
      setText(body);
      setError((e as Error).message);
    }
  }

  async function nudge() {
    setError('');
    try {
      await onNudge();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function insertEmoticon(code: string) {
    const el = inputRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + code + text.slice(end);
    setText(next);
    setPanel('none');
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + code.length, start + code.length);
    });
  }

  const typingNames = Object.entries(typing)
    .filter(([, at]) => Date.now() - at < TYPING_SHOW_MS)
    .map(([uid]) => people.get(uid)?.display_name ?? 'Someone');

  const lastFromOthers = [...(messages ?? [])].reverse().find((m) => m.sender_id !== me.id);
  const statusLine = typingNames.length
    ? `${typingNames.join(', ')} ${typingNames.length > 1 ? 'are' : 'is'} typing a message…`
    : lastFromOthers
      ? `Last message received at ${new Date(lastFromOthers.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} on ${new Date(lastFromOthers.created_at).toLocaleDateString()}.`
      : '';

  return (
    <div className="chat">
      <div className="chat-toolbar">
        <button className="tool" onClick={onInvite} title="Invite someone to this conversation">
          <ToolIcon kind="invite" /> Invite
        </button>
        <button className="tool" onClick={nudge} disabled={!canSend} title="Send a nudge (shakes their window)">
          <ToolIcon kind="nudge" /> Nudge
        </button>
      </div>

      <div className="chat-to">
        <b>To:</b>{' '}
        {others.map((p, i) => (
          <span key={p?.id ?? i} className="chat-to-person">
            {i > 0 && ', '}
            <StatusIcon status={p?.status ?? 'offline'} size={13} /> {p?.display_name ?? 'Someone'}
            {!conv.is_group && p && (
              <>
                {' '}
                <span className="muted">({STATUS_LABEL[p.status]})</span>
                {p.personal_message && <span className="muted pm"> — {renderMessage(p.personal_message)}</span>}
              </>
            )}
          </span>
        ))}
      </div>

      <div className="chat-main">
        <div className="chat-left">
          <div
            className="chat-history"
            ref={listRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
          >
            {!messages ? (
              <p className="muted center">Loading…</p>
            ) : (
              <History messages={messages} me={me} people={people} />
            )}
            {other && !other.isContact && (
              <p className="chat-warning">
                {other.display_name} isn't on your contact list, so you can't send messages in this conversation.
              </p>
            )}
            {other && other.isContact && other.status === 'offline' && (
              <p className="chat-info">{other.display_name} appears to be offline. Your messages will be waiting for them when they sign in.</p>
            )}
          </div>

          <div className="chat-compose">
            <div className="compose-tools">
              <button className={`tool small ${panel === 'font' ? 'on' : ''}`} onClick={() => setPanel(panel === 'font' ? 'none' : 'font')} title="Change font">
                <span style={{ fontFamily: style.font, color: style.color, fontWeight: 700 }}>A</span>
              </button>
              <button className={`tool small ${panel === 'emo' ? 'on' : ''}`} onClick={() => setPanel(panel === 'emo' ? 'none' : 'emo')} title="Emoticons">
                <Emoticon emo={emoticonList[0]} size={18} />
              </button>
              <button className="tool small" onClick={nudge} disabled={!canSend} title="Send a nudge">
                <ToolIcon kind="nudge" />
              </button>

              {panel === 'emo' && (
                <Popover onClose={() => setPanel('none')}>
                  <div className="emo-grid">
                    {emoticonList.map((e) => (
                      <button key={e.name} onClick={() => insertEmoticon(e.codes[0])} title={`${e.name}  ${e.codes[0]}`}>
                        <Emoticon emo={e} size={22} />
                      </button>
                    ))}
                  </div>
                </Popover>
              )}
              {panel === 'font' && (
                <Popover onClose={() => setPanel('none')}>
                  <div className="font-panel">
                    <select value={style.font} onChange={(e) => onStyle({ ...style, font: e.target.value })}>
                      {FONTS.map((f) => (
                        <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
                      ))}
                    </select>
                    <div className="font-row">
                      <button className={`tool small ${style.bold ? 'on' : ''}`} onClick={() => onStyle({ ...style, bold: !style.bold })}><b>B</b></button>
                      <button className={`tool small ${style.italic ? 'on' : ''}`} onClick={() => onStyle({ ...style, italic: !style.italic })}><i>I</i></button>
                      {COLORS.map((c) => (
                        <button
                          key={c}
                          className={`swatch ${style.color === c ? 'on' : ''}`}
                          style={{ background: c }}
                          aria-label={`Colour ${c}`}
                          onClick={() => onStyle({ ...style, color: c })}
                        />
                      ))}
                    </div>
                  </div>
                </Popover>
              )}
            </div>
            <div className="compose-row">
              <textarea
                ref={inputRef}
                value={text}
                disabled={!canSend}
                maxLength={4000}
                placeholder={canSend ? '' : 'You can\'t send messages here'}
                style={{ fontFamily: `'${style.font}', Tahoma, sans-serif`, color: style.color, fontWeight: style.bold ? 700 : 400, fontStyle: style.italic ? 'italic' : 'normal' }}
                onChange={(e) => {
                  setText(e.target.value);
                  if (e.target.value) notifyTyping();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button className="xp-button send" onClick={send} disabled={!canSend || !text.trim()}>Send</button>
            </div>
            {error && <p className="chat-error" role="alert">{error}</p>}
          </div>
        </div>

        <aside className="chat-side">
          {other ? (
            <Picture pic={other.picture} status={other.status} size={96} />
          ) : (
            <div className="chat-members">
              <b>{others.length + 1} people</b>
              {others.map((p, i) => (
                <div key={p?.id ?? i} className="chat-member">
                  <StatusIcon status={p?.status ?? 'offline'} size={13} /> {p?.display_name ?? 'Someone'}
                </div>
              ))}
            </div>
          )}
          <Picture pic={me.picture} status={myStatus} size={96} />
        </aside>
      </div>

      <footer className="chat-status" aria-live="polite">{statusLine}</footer>
    </div>
  );
}

function History({ messages, me, people }: { messages: Message[]; me: Profile; people: Map<string, Person> }) {
  const out: ReactNode[] = [];
  let prevSender = '';
  let prevTime = 0;
  for (const m of messages) {
    const name = m.sender_id === me.id ? me.display_name : (people.get(m.sender_id)?.display_name ?? 'Someone');
    const t = new Date(m.created_at).getTime();
    if (m.kind === 'nudge') {
      out.push(
        <div key={m.id} className="msg-system">
          <ToolIcon kind="nudge" />{' '}
          {m.sender_id === me.id ? 'You have just sent a nudge.' : <>{renderMessage(name)} just sent you a nudge.</>}
          <span className="msg-time">{formatClock(m.created_at)}</span>
        </div>,
      );
      prevSender = '';
      continue;
    }
    if (m.sender_id !== prevSender || t - prevTime > 5 * 60 * 1000) {
      out.push(
        <div key={`h${m.id}`} className="msg-head">
          {renderMessage(name)} says: <span className="msg-time">({formatClock(m.created_at)})</span>
        </div>,
      );
    }
    out.push(
      <div
        key={m.id}
        className="msg-body"
        style={{ fontFamily: `'${m.font}', Tahoma, sans-serif`, color: m.color, fontWeight: m.bold ? 700 : 400, fontStyle: m.italic ? 'italic' : 'normal' }}
      >
        {renderMessage(m.body ?? '')}
      </div>,
    );
    prevSender = m.sender_id;
    prevTime = t;
  }
  if (out.length === 0) return <p className="muted center">Say hello! Try typing :) or (L)</p>;
  return <>{out}</>;
}

function formatClock(iso: string) {
  const d = new Date(iso);
  const today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return today ? time : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`;
}

function Popover({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest('.compose-tools > .tool')) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [onClose]);
  return <div className="popover" ref={ref}>{children}</div>;
}

export function ToolIcon({ kind }: { kind: 'invite' | 'nudge' | 'add' | 'sound' | 'mute' | 'bell' }) {
  if (kind === 'invite')
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle cx="9" cy="7" r="4" fill="#2fb62f" stroke="#1a6e1a" />
        <path d="M1.5 21 Q1.5 12.5 9 12.5 Q16.5 12.5 16.5 21Z" fill="#2fb62f" stroke="#1a6e1a" />
        <path d="M19 9 V17 M15 13 H23" stroke="#1f5fd1" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  if (kind === 'add')
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <circle cx="9" cy="7" r="4" fill="#5aa0ff" stroke="#1d4fa8" />
        <path d="M1.5 21 Q1.5 12.5 9 12.5 Q16.5 12.5 16.5 21Z" fill="#5aa0ff" stroke="#1d4fa8" />
        <path d="M19 9 V17 M15 13 H23" stroke="#2c9a2c" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  if (kind === 'nudge')
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <rect x="6" y="4" width="12" height="16" rx="2" fill="#7fb2ff" stroke="#1d4fa8" />
        <path d="M2 8 L4 10 L2 12 L4 14 L2 16 M22 8 L20 10 L22 12 L20 14 L22 16" fill="none" stroke="#e0321a" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  if (kind === 'bell')
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 3 Q18 3 18 10 V15 L20 18 H4 L6 15 V10 Q6 3 12 3Z" fill="#ffd21a" stroke="#a86a00" />
        <circle cx="12" cy="20" r="2" fill="#a86a00" />
      </svg>
    );
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M3 9 H7 L12 4 V20 L7 15 H3Z" fill="#dfe8f5" stroke="#3a5a8a" />
      {kind === 'sound' ? (
        <path d="M15 8 Q18 12 15 16 M17.5 5.5 Q22.5 12 17.5 18.5" fill="none" stroke="#3a5a8a" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M15 9 L21 15 M21 9 L15 15" stroke="#d9252a" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export type { Contact };
