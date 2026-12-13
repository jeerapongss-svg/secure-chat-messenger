import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, friendlyError, supabase } from '../lib/supabase';
import {
  STATUS_LABEL,
  effectiveStatus,
  fetchContacts,
  fetchConversation,
  fetchMessages,
  fetchProfile,
  fetchProfiles,
  fetchUnreadConversations,
  rpc,
  sendMessage,
  sendNudge,
  setPresence,
  updateProfile,
  type Contact,
  type Conversation,
  type Message,
  type MessageStyle,
  type MyStatus,
  type PresenceRow,
  type Profile,
  type Status,
} from '../lib/data';
import { isMuted, playAlert, playMessage, playNudge, playOnline, setMuted } from '../lib/sounds';
import { renderMessage } from '../lib/emoticons';
import { Window } from './Window';
import { PICTURES, Picture, StatusIcon } from './Picture';
import { ChatWindowBody, ToolIcon, type Person } from './ChatWindow';
import { BrandStrip, SmallBuddy } from './Brand';
import { AboutBox, Taskbar } from './Chrome';

type Win = { id: string; minimized: boolean; flash: boolean; shakeKey: number; z: number; pos: { x: number; y: number } };
type Toast = { id: number; title: string; body?: ReactNode; pic?: string; onClick?: () => void };
type Dialog = null | { kind: 'add' } | { kind: 'picture' } | { kind: 'invite'; convId: string } | { kind: 'confirm'; text: string; run: () => Promise<void> };

const MAIN = 'main';
const HEARTBEAT_MS = 60_000;
const MY_STATUSES: MyStatus[] = ['online', 'busy', 'brb', 'away', 'phone', 'lunch', 'invisible'];
const stored = (s: MyStatus): Status => (s === 'invisible' ? 'offline' : s);

const DEFAULT_STYLE: MessageStyle = { font: 'Segoe UI', color: '#000000', bold: false, italic: false };

export function Messenger({ userId, email }: { userId: string; email: string }) {
  const [me, setMe] = useState<Profile | null>(null);
  const [myStatus, setMyStatus] = useState<MyStatus>(() => (localStorage.getItem('sc.signinStatus') as MyStatus) || 'online');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [extraPeople, setExtraPeople] = useState<Map<string, Profile>>(new Map());
  const [convs, setConvs] = useState<Map<string, Conversation>>(new Map());
  const [messages, setMessages] = useState<Map<string, Message[]>>(new Map());
  const [wins, setWins] = useState<Win[]>([]);
  const [main, setMain] = useState({ minimized: false, z: 1 });
  const [activeId, setActiveId] = useState<string>(MAIN);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [style, setStyleState] = useState<MessageStyle>(() => {
    try {
      return { ...DEFAULT_STYLE, ...JSON.parse(localStorage.getItem('sc.style') ?? '{}') };
    } catch {
      return DEFAULT_STYLE;
    }
  });
  const [muted, setMutedState] = useState(isMuted());
  const [loadError, setLoadError] = useState('');
  const [about, setAbout] = useState(false);

  // Latest values for realtime handlers.
  const r = useRef({ contacts, wins, activeId, myStatus, convs, me, messages, extraPeople });
  r.current = { contacts, wins, activeId, myStatus, convs, me, messages, extraPeople };
  const zTop = useRef(10);
  const presence = useRef(new Map<string, PresenceRow>());
  const token = useRef<string | null>(null);
  const lastRead = useRef(new Map<string, number>());
  const toastId = useRef(0);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++toastId.current;
    setToasts((all) => [...all.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), 7000);
  }, []);

  const quiet = () => r.current.myStatus === 'busy';

  // ─── Loading ──────────────────────────────────────────────────────────

  const loadContacts = useCallback(async () => {
    const { contacts, presence: p } = await fetchContacts(userId);
    presence.current = p;
    setContacts(contacts);
    return contacts;
  }, [userId]);

  const ensurePeople = useCallback(async (ids: string[]) => {
    const known = new Set([userId, ...r.current.contacts.map((c) => c.id), ...r.current.extraPeople.keys()]);
    const missing = ids.filter((id) => !known.has(id));
    if (!missing.length) return;
    const profiles = await fetchProfiles(missing);
    setExtraPeople((m) => {
      const next = new Map(m);
      for (const p of profiles) next.set(p.id, p);
      return next;
    });
  }, [userId]);

  const focusWin = useCallback((id: string) => {
    const z = ++zTop.current;
    setActiveId(id);
    if (id === MAIN) setMain({ minimized: false, z });
    else setWins((ws) => ws.map((w) => (w.id === id ? { ...w, minimized: false, flash: false, z } : w)));
  }, []);

  /** Open (or bring up) a conversation window. */
  const openConversation = useCallback(
    async (convId: string, opts: { focus: boolean; flash?: boolean; nudge?: boolean }) => {
      if (!r.current.convs.has(convId)) {
        const conv = await fetchConversation(convId);
        if (!conv) return;
        await ensurePeople(conv.conversation_members.map((m) => m.user_id));
        setConvs((m) => new Map(m).set(convId, conv));
      }
      const exists = r.current.wins.find((w) => w.id === convId);
      if (!exists) {
        const n = r.current.wins.length;
        const win: Win = {
          id: convId,
          minimized: false,
          flash: Boolean(opts.flash),
          shakeKey: opts.nudge ? Date.now() : 0,
          z: ++zTop.current,
          pos: { x: 360 + (n % 6) * 32, y: 30 + (n % 6) * 28 },
        };
        r.current.wins = [...r.current.wins, win];
        setWins((ws) => (ws.some((w) => w.id === convId) ? ws : [...ws, win]));
        fetchMessages(convId).then((list) =>
          setMessages((m) => {
            const extra = (m.get(convId) ?? []).filter((x) => !list.some((y) => y.id === x.id));
            return new Map(m).set(convId, [...list, ...extra].sort((a, b) => a.id - b.id));
          }),
        );
      } else if (opts.nudge || opts.flash) {
        setWins((ws) =>
          ws.map((w) =>
            w.id === convId
              ? { ...w, flash: opts.flash ? w.id !== r.current.activeId || document.hidden : w.flash, shakeKey: opts.nudge ? Date.now() : w.shakeKey, minimized: opts.nudge ? false : w.minimized }
              : w,
          ),
        );
      }
      if (opts.focus) focusWin(convId);
    },
    [ensurePeople, focusWin],
  );

  const addMessage = useCallback((m: Message) => {
    setMessages((all) => {
      const list = all.get(m.conversation_id);
      if (!list) return all; // window not open; its history loads when it opens
      if (list.some((x) => x.id === m.id)) return all;
      return new Map(all).set(m.conversation_id, [...list, m].sort((a, b) => a.id - b.id));
    });
  }, []);

  const personName = useCallback((id: string) => {
    if (id === userId) return r.current.me?.display_name ?? 'You';
    return r.current.contacts.find((c) => c.id === id)?.display_name ?? r.current.extraPeople.get(id)?.display_name ?? 'Someone';
  }, [userId]);

  const handleIncoming = useCallback(
    async (m: Message) => {
      addMessage(m);
      if (m.sender_id === userId) return;
      const isOpen = r.current.wins.some((w) => w.id === m.conversation_id);
      const looking = r.current.activeId === m.conversation_id && !document.hidden;
      await openConversation(m.conversation_id, { focus: false, flash: !looking, nudge: m.kind === 'nudge' });
      addMessage(m);

      const name = personName(m.sender_id);
      const preview = m.kind === 'nudge' ? 'just sent you a nudge!' : (m.body ?? '');
      if (m.kind === 'nudge') {
        if (!quiet()) playNudge();
      } else if (!looking && !quiet()) {
        playMessage();
      }
      if ((!looking || !isOpen) && !quiet()) {
        const pic = r.current.contacts.find((c) => c.id === m.sender_id)?.picture ?? r.current.extraPeople.get(m.sender_id)?.picture;
        toast({
          title: m.kind === 'nudge' ? `${name} just sent you a nudge!` : `${name} says:`,
          body: m.kind === 'nudge' ? undefined : renderMessage(preview.slice(0, 120)),
          pic,
          onClick: () => focusWin(m.conversation_id),
        });
      }
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && !quiet()) {
        const n = new Notification(m.kind === 'nudge' ? `${name} sent you a nudge` : `${name} says:`, {
          body: m.kind === 'nudge' ? undefined : preview.slice(0, 140),
          tag: m.conversation_id,
        });
        n.onclick = () => {
          window.focus();
          focusWin(m.conversation_id);
          n.close();
        };
      }
    },
    [addMessage, focusWin, openConversation, personName, toast, userId],
  );

  // First load: my profile, contacts, unread chats.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [profile] = await Promise.all([fetchProfile(userId), loadContacts()]);
        if (!alive) return;
        setMe(profile);
        await setPresence(userId, stored(r.current.myStatus));
        const unread = await fetchUnreadConversations(userId);
        for (const id of unread) await openConversation(id, { focus: false, flash: true });
        if (unread.length && !quiet()) playMessage();
      } catch (e) {
        if (alive) setLoadError(friendlyError(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId, loadContacts, openConversation]);

  const startChat = useCallback(
    async (contactId: string) => {
      try {
        const id = (await rpc('create_conversation', { p_member_ids: [contactId] })) as string;
        await openConversation(id, { focus: true });
      } catch (e) {
        toast({ title: 'Couldn\'t start the conversation', body: friendlyError(e) });
      }
    },
    [openConversation, toast],
  );

  // ─── Realtime ─────────────────────────────────────────────────────────

  useEffect(() => {
    const ch = supabase
      .channel('db-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => handleIncoming(p.new as Message))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'presence' }, (p) => {
        const row = p.new as PresenceRow;
        if (!row?.user_id || row.user_id === userId) return;
        const before = r.current.contacts.find((c) => c.id === row.user_id);
        presence.current.set(row.user_id, row);
        const status = effectiveStatus(row.status, row.last_seen);
        if (!before) return;
        if (before.state === 'accepted' && before.status === 'offline' && status !== 'offline' && !quiet()) {
          playOnline();
          toast({ title: `${before.display_name}`, body: 'has just signed in.', pic: before.picture, onClick: () => startChat(before.id) });
        }
        if (before.status !== status) setContacts((cs) => cs.map((c) => (c.id === row.user_id ? { ...c, status } : c)));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (p) => {
        const row = p.new as Profile;
        const picked = { display_name: row.display_name, personal_message: row.personal_message, picture: row.picture };
        if (row.id === userId) setMe((m) => (m ? { ...m, ...picked } : m));
        setContacts((cs) => cs.map((c) => (c.id === row.id ? { ...c, ...picked } : c)));
        setExtraPeople((m) => (m.has(row.id) ? new Map(m).set(row.id, { ...m.get(row.id)!, ...picked }) : m));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contacts', filter: `owner_id=eq.${userId}` }, async (p) => {
        const row = p.new as { contact_id?: string; state?: string };
        const old = r.current.contacts.find((c) => c.id === row.contact_id);
        const list = await loadContacts();
        const now = list.find((c) => c.id === row.contact_id);
        if (!now) return;
        if (now.state === 'incoming' && old?.state !== 'incoming') {
          if (!quiet()) playAlert();
          toast({ title: now.display_name, body: 'wants to add you to their contact list.', pic: now.picture, onClick: () => focusWin(MAIN) });
        } else if (now.state === 'accepted' && old?.state === 'requested') {
          if (!quiet()) playOnline();
          toast({ title: now.display_name, body: 'accepted your contact request.', pic: now.picture, onClick: () => startChat(now.id) });
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_members' }, async (p) => {
        // Someone joined a conversation I have open: refresh its member list.
        const row = p.new as { conversation_id: string };
        if (!r.current.convs.has(row.conversation_id)) return;
        const conv = await fetchConversation(row.conversation_id);
        if (!conv) return;
        await ensurePeople(conv.conversation_members.map((m) => m.user_id));
        setConvs((m) => new Map(m).set(conv.id, conv));
      })
      .subscribe((status) => {
        // After a dropped connection, catch up on anything missed.
        if (status === 'SUBSCRIBED') {
          loadContacts().catch(() => {});
          for (const w of r.current.wins) {
            fetchMessages(w.id).then((list) => list.forEach(addMessage));
          }
        }
      });
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // ─── Presence heartbeat ───────────────────────────────────────────────

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => (token.current = data.session?.access_token ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => (token.current = s?.access_token ?? null));

    const beat = () => setPresence(userId, stored(r.current.myStatus)).catch(() => {});
    const timer = setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => document.visibilityState === 'visible' && beat();
    // Closing the tab: mark offline right away (keepalive survives the page closing).
    const onHide = () => {
      if (!token.current || !SUPABASE_URL || !SUPABASE_KEY) return;
      fetch(`${SUPABASE_URL}/rest/v1/presence?user_id=eq.${userId}`, {
        method: 'PATCH',
        keepalive: true,
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token.current}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'offline' }),
      }).catch(() => {});
    };
    // Re-check who has gone quiet (closed their page without signing out).
    const recheck = setInterval(() => {
      setContacts((cs) => {
        let changed = false;
        const next = cs.map((c) => {
          const p = presence.current.get(c.id);
          const s: Status = p ? effectiveStatus(p.status, p.last_seen) : 'offline';
          if (s !== c.status) changed = true;
          return s !== c.status ? { ...c, status: s } : c;
        });
        return changed ? next : cs;
      });
    }, 30_000);

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onHide);
    return () => {
      sub.subscription.unsubscribe();
      clearInterval(timer);
      clearInterval(recheck);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onHide);
    };
  }, [userId]);

  // Flash the tab title while there are unread conversations and the page is in the background.
  const anyFlash = wins.some((w) => w.flash);
  useEffect(() => {
    if (!anyFlash) {
      document.title = 'Messenger';
      return;
    }
    const flashing = wins.find((w) => w.flash);
    const conv = flashing && convs.get(flashing.id);
    const who = conv ? conv.conversation_members.filter((m) => m.user_id !== userId).map((m) => personName(m.user_id)).join(', ') : '';
    let on = false;
    const t = setInterval(() => {
      on = !on;
      document.title = on ? `✉ ${who || 'New message'}` : 'Messenger';
    }, 1000);
    return () => {
      clearInterval(t);
      document.title = 'Messenger';
    };
  }, [anyFlash, wins, convs, personName, userId]);

  // ─── Actions ──────────────────────────────────────────────────────────

  async function changeStatus(s: MyStatus) {
    setMyStatus(s);
    r.current.myStatus = s;
    localStorage.setItem('sc.signinStatus', s);
    await setPresence(userId, stored(s)).catch(() => {});
  }

  async function signOut() {
    await setPresence(userId, 'offline').catch(() => {});
    await supabase.auth.signOut();
  }

  function setStyle(s: MessageStyle) {
    setStyleState(s);
    localStorage.setItem('sc.style', JSON.stringify(s));
  }

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  async function nudgeIn(convId: string) {
    const m = await sendNudge(convId);
    addMessage(m);
    playNudge();
    setWins((ws) => ws.map((x) => (x.id === convId ? { ...x, shakeKey: Date.now() } : x)));
  }

  const closeWin = (id: string) => {
    setWins((ws) => ws.filter((w) => w.id !== id));
    setMessages((m) => {
      const next = new Map(m);
      next.delete(id);
      return next;
    });
    if (activeId === id) setActiveId(MAIN);
  };

  const minimizeWin = (id: string) => {
    if (id === MAIN) setMain((m) => ({ ...m, minimized: true }));
    else setWins((ws) => ws.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
    if (activeId === id) setActiveId('');
  };

  const markRead = useCallback((convId: string) => {
    const list = r.current.messages.get(convId);
    const last = list?.[list.length - 1];
    if (!last || (lastRead.current.get(convId) ?? 0) >= last.id) return;
    lastRead.current.set(convId, last.id);
    rpc('mark_read', { p_conversation_id: convId, p_message_id: last.id }).catch(() => {});
    setWins((ws) => (ws.some((w) => w.id === convId && w.flash) ? ws.map((w) => (w.id === convId ? { ...w, flash: false } : w)) : ws));
  }, []);

  // People I might see in a conversation window.
  const people = useMemo(() => {
    const m = new Map<string, Person>();
    for (const [id, p] of extraPeople) m.set(id, { ...p, status: 'offline', isContact: false });
    for (const c of contacts) m.set(c.id, { ...c, isContact: c.state === 'accepted', status: c.state === 'accepted' ? c.status : 'offline' });
    return m;
  }, [contacts, extraPeople]);

  const convTitle = (conv: Conversation | undefined) => {
    if (!conv) return 'Conversation';
    const names = conv.conversation_members.filter((m) => m.user_id !== userId).map((m) => people.get(m.user_id)?.display_name ?? 'Someone');
    return names.join(', ') || 'Conversation';
  };

  if (!me) {
    return (
      <div className="loading-screen">
        {loadError ? (
          <div className="setup-note">
            <h1>Couldn't load</h1>
            <p>{loadError}</p>
            <button className="xp-button" onClick={() => location.reload()}>Try again</button>{' '}
            <button className="xp-button" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </div>
        ) : (
          <p className="signing-in"><StatusIcon status="online" size={40} /> Signing in…</p>
        )}
      </div>
    );
  }

  return (
    <>
      <Window
        title="Messenger"
        icon={<SmallBuddy size={16} />}
        initial={{ x: 24, y: 24, w: 330, h: Math.min(680, window.innerHeight - 80) }}
        menu={[
          {
            label: 'File',
            items: [
              { label: 'Change display picture…', onClick: () => setDialog({ kind: 'picture' }) },
              'separator',
              { label: 'Sign out', onClick: signOut },
            ],
          },
          { label: 'Contacts', items: [{ label: 'Add a contact…', onClick: () => setDialog({ kind: 'add' }) }] },
          {
            label: 'Actions',
            items: MY_STATUSES.map((s) => ({ label: `My status: ${STATUS_LABEL[s]}`, checked: myStatus === s, onClick: () => changeStatus(s) })),
          },
          {
            label: 'Tools',
            items: [
              { label: 'Play sounds', checked: !muted, onClick: toggleMute },
              {
                label: 'Desktop alerts',
                checked: 'Notification' in window && Notification.permission === 'granted',
                disabled: !('Notification' in window) || Notification.permission !== 'default',
                onClick: () => Notification.requestPermission(),
              },
            ],
          },
          { label: 'Help', items: [{ label: 'About Messenger', onClick: () => setAbout(true) }] },
        ]}
        minSize={{ w: 260, h: 380 }}
        z={main.z}
        active={activeId === MAIN}
        hidden={main.minimized}
        onFocus={() => activeId !== MAIN && focusWin(MAIN)}
        onMinimize={() => minimizeWin(MAIN)}
      >
        <ContactList
          me={me}
          email={email}
          myStatus={myStatus}
          contacts={contacts}
          muted={muted}
          onStatus={changeStatus}
          onOpen={startChat}
          onProfile={(f) => updateProfile(userId, f).then(() => setMe({ ...me, ...f }))}
          onAdd={() => setDialog({ kind: 'add' })}
          onPicture={() => setDialog({ kind: 'picture' })}
          onMute={toggleMute}
          onSignOut={signOut}
          onRespond={async (id, accept) => {
            await rpc('respond_contact', { p_contact_id: id, p_accept: accept });
            await loadContacts();
          }}
          onRemove={(c) =>
            setDialog({
              kind: 'confirm',
              text: `Remove ${c.display_name} from your contact list?`,
              run: async () => {
                await rpc('remove_contact', { p_contact_id: c.id });
                await loadContacts();
              },
            })
          }
          onBlock={(c, block) =>
            setDialog({
              kind: 'confirm',
              text: block
                ? `Block ${c.display_name}? They won't be able to see when you're online or send you messages.`
                : `Unblock ${c.display_name}? You'll need to add them again to chat.`,
              run: async () => {
                await rpc('block_contact', { p_contact_id: c.id, p_block: block });
                await loadContacts();
              },
            })
          }
        />
      </Window>

      {wins.map((w) => {
        const conv = convs.get(w.id);
        if (!conv) return null;
        return (
          <Window
            key={w.id}
            title={`${convTitle(conv)} - Conversation`}
            icon={<ConvIcon />}
            initial={{ ...w.pos, w: 580, h: 500 }}
            minSize={{ w: 380, h: 360 }}
            z={w.z}
            active={activeId === w.id}
            hidden={w.minimized}
            shakeKey={w.shakeKey}
            onFocus={() => activeId !== w.id && focusWin(w.id)}
            onMinimize={() => minimizeWin(w.id)}
            onClose={() => closeWin(w.id)}
            menu={[
              { label: 'File', items: [{ label: 'Close', onClick: () => closeWin(w.id) }] },
              {
                label: 'Actions',
                items: [
                  { label: 'Send a nudge', onClick: () => nudgeIn(w.id).catch((e) => toast({ title: 'Couldn\'t send the nudge', body: friendlyError(e) })) },
                  { label: 'Invite someone…', onClick: () => setDialog({ kind: 'invite', convId: w.id }) },
                ],
              },
              { label: 'Tools', items: [{ label: 'Play sounds', checked: !muted, onClick: toggleMute }] },
              { label: 'Help', items: [{ label: 'About Messenger', onClick: () => setAbout(true) }] },
            ]}
          >
            <ChatWindowBody
              conv={conv}
              me={me}
              myStatus={myStatus}
              people={people}
              messages={messages.get(w.id)}
              style={style}
              active={activeId === w.id}
              onStyle={setStyle}
              onSend={async (body) => addMessage(await sendMessage(w.id, body, style))}
              onNudge={() => nudgeIn(w.id)}
              onInvite={() => setDialog({ kind: 'invite', convId: w.id })}
              onRead={() => markRead(w.id)}
            />
          </Window>
        );
      })}

      {dialog && (
        <Modal
          dialog={dialog}
          me={me}
          contacts={contacts}
          conv={dialog.kind === 'invite' ? convs.get(dialog.convId) : undefined}
          onClose={() => setDialog(null)}
          onPicture={(pic) => updateProfile(userId, { picture: pic }).then(() => setMe({ ...me, picture: pic }))}
          onInvite={async (ids) => {
            const conv = dialog.kind === 'invite' ? convs.get(dialog.convId) : undefined;
            const all = [...(conv?.conversation_members.map((m) => m.user_id) ?? []), ...ids];
            const id = (await rpc('create_conversation', { p_member_ids: all })) as string;
            await openConversation(id, { focus: true });
          }}
          onAdded={loadContacts}
        />
      )}

      <div className="toasts">
        {toasts.map((t) => (
          <button
            key={t.id}
            className="toast"
            onClick={() => {
              t.onClick?.();
              setToasts((all) => all.filter((x) => x.id !== t.id));
            }}
          >
            <div className="toast-title">Messenger</div>
            <div className="toast-content">
              {t.pic && <Picture pic={t.pic} size={40} />}
              <div>
                <b>{renderMessage(t.title)}</b>
                {t.body && <div className="toast-body">{t.body}</div>}
              </div>
            </div>
          </button>
        ))}
      </div>

      {about && <AboutBox onClose={() => setAbout(false)} />}

      <Taskbar
        onStart={() => focusWin(MAIN)}
        items={wins.map((w) => ({
          id: w.id,
          label: convTitle(convs.get(w.id)),
          icon: <ConvIcon />,
          pressed: activeId === w.id && !w.minimized,
          flash: w.flash,
          onClick: () => (activeId === w.id && !w.minimized ? minimizeWin(w.id) : focusWin(w.id)),
        }))}
        tray={
          <button className="tray-btn" title={muted ? 'Sounds are off' : 'Sounds are on'} onClick={toggleMute}>
            <ToolIcon kind={muted ? 'mute' : 'sound'} />
          </button>
        }
      />
    </>
  );
}

// ─── Contact list (main window) ─────────────────────────────────────────

type ListProps = {
  me: Profile;
  email: string;
  myStatus: MyStatus;
  contacts: Contact[];
  muted: boolean;
  onStatus: (s: MyStatus) => void;
  onOpen: (id: string) => void;
  onProfile: (f: Partial<Omit<Profile, 'id'>>) => Promise<void>;
  onAdd: () => void;
  onPicture: () => void;
  onMute: () => void;
  onSignOut: () => void;
  onRespond: (id: string, accept: boolean) => Promise<void>;
  onRemove: (c: Contact) => void;
  onBlock: (c: Contact, block: boolean) => void;
};

function ContactList({ me, email, myStatus, contacts, muted, onStatus, onOpen, onProfile, onAdd, onPicture, onMute, onSignOut, onRespond, onRemove, onBlock }: ListProps) {
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(me.display_name);
  const [pm, setPm] = useState(me.personal_message ?? '');
  const [search, setSearch] = useState('');
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; c: Contact } | null>(null);
  const [notifyState, setNotifyState] = useState(() => ('Notification' in window ? Notification.permission : 'denied'));

  useEffect(() => setPm(me.personal_message ?? ''), [me.personal_message]);
  useEffect(() => setName(me.display_name), [me.display_name]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  const q = search.trim().toLowerCase();
  const match = (c: Contact) => !q || c.display_name.toLowerCase().includes(q);
  const byName = (a: Contact, b: Contact) => a.display_name.localeCompare(b.display_name);
  const accepted = contacts.filter((c) => c.state === 'accepted' && match(c)).sort(byName);
  const groups: { key: string; label: string; list: Contact[] }[] = [
    { key: 'online', label: 'Online', list: accepted.filter((c) => c.status !== 'offline') },
    { key: 'offline', label: 'Offline', list: accepted.filter((c) => c.status === 'offline') },
    { key: 'requested', label: 'Waiting for them to accept', list: contacts.filter((c) => c.state === 'requested' && match(c)).sort(byName) },
    { key: 'blocked', label: 'Blocked', list: contacts.filter((c) => c.state === 'blocked' && match(c)).sort(byName) },
  ];
  const incoming = contacts.filter((c) => c.state === 'incoming');

  const saveName = async () => {
    setEditingName(false);
    const v = name.trim();
    if (v && v !== me.display_name) await onProfile({ display_name: v.slice(0, 50) }).catch(() => setName(me.display_name));
    else setName(me.display_name);
  };
  const savePm = async () => {
    const v = pm.trim();
    if (v !== (me.personal_message ?? '')) await onProfile({ personal_message: v ? v.slice(0, 130) : null }).catch(() => {});
  };

  return (
    <div className="main">
      <BrandStrip />
      <div className="me-panel">
        <button className="me-picture" onClick={onPicture} title="Change your display picture">
          <Picture pic={me.picture} status={myStatus} size={60} />
        </button>
        <div className="me-info">
          {editingName ? (
            <input
              className="me-name-input"
              value={name}
              autoFocus
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') {
                  setName(me.display_name);
                  setEditingName(false);
                }
              }}
            />
          ) : (
            <button className="me-name" onClick={() => setEditingName(true)} title="Click to change your name">
              {renderMessage(me.display_name)}
            </button>
          )}
          <select className="me-status" value={myStatus} onChange={(e) => onStatus(e.target.value as MyStatus)} aria-label="Your status">
            {MY_STATUSES.map((s) => (
              <option key={s} value={s}>({STATUS_LABEL[s]})</option>
            ))}
          </select>
          <input
            className="me-pm"
            value={pm}
            maxLength={130}
            placeholder="<Type a personal message>"
            onChange={(e) => setPm(e.target.value)}
            onBlur={savePm}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </div>
      </div>

      <div className="main-toolbar">
        <button className="tool" onClick={onAdd} title="Add a contact"><ToolIcon kind="add" /> Add a contact</button>
        <span className="spacer" />
        {notifyState === 'default' && (
          <button
            className="tool"
            title="Show alerts on your computer when this page is in the background"
            onClick={() => Notification.requestPermission().then(setNotifyState)}
          >
            <ToolIcon kind="bell" />
          </button>
        )}
        <button className="tool" onClick={onMute} title={muted ? 'Turn sounds on' : 'Turn sounds off'}>
          <ToolIcon kind={muted ? 'mute' : 'sound'} />
        </button>
      </div>

      <div className="search">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a contact…" aria-label="Find a contact" />
      </div>

      <div className="contact-list">
        {incoming.length > 0 && (
          <div className="requests">
            {incoming.map((c) => (
              <div key={c.id} className="request">
                <Picture pic={c.picture} size={36} />
                <div className="request-text">
                  <b>{renderMessage(c.display_name)}</b> wants to add you to their contact list.
                  <div className="request-buttons">
                    <button className="xp-button small primary" onClick={() => onRespond(c.id, true)}>Allow</button>
                    <button className="xp-button small" onClick={() => onRespond(c.id, false)}>Decline</button>
                    <button className="xp-button small" onClick={() => onBlock(c, true)}>Block</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {contacts.length === 0 && (
          <div className="empty">
            <p>Your contact list is empty.</p>
            <button className="xp-button" onClick={onAdd}>Add a contact</button>
          </div>
        )}

        {groups.map((g) =>
          g.list.length === 0 && g.key !== 'online' && g.key !== 'offline' ? null : (
            <div key={g.key} className="group">
              <button className="group-head" onClick={() => setClosed((c) => ({ ...c, [g.key]: !c[g.key] }))} aria-expanded={!closed[g.key]}>
                <span className={`arrow ${closed[g.key] ? '' : 'open'}`}>▶</span> {g.label} ({g.list.length})
              </button>
              {!closed[g.key] &&
                g.list.map((c) => (
                  <div
                    key={c.id}
                    className={`contact ${c.state}`}
                    tabIndex={0}
                    onDoubleClick={() => c.state === 'accepted' && onOpen(c.id)}
                    onKeyDown={(e) => e.key === 'Enter' && c.state === 'accepted' && onOpen(c.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setMenu({ x: e.clientX, y: e.clientY, c });
                    }}
                    title={c.state === 'accepted' ? 'Double-click to send a message' : undefined}
                  >
                    {c.state === 'blocked' ? <BlockedIcon /> : <StatusIcon status={c.state === 'accepted' ? c.status : 'offline'} />}
                    <span className="contact-name">{renderMessage(c.display_name)}</span>
                    {c.state === 'accepted' && c.status !== 'offline' && c.status !== 'online' && (
                      <span className="contact-status">({STATUS_LABEL[c.status]})</span>
                    )}
                    {c.state === 'accepted' && c.personal_message && <span className="contact-pm"> - {renderMessage(c.personal_message)}</span>}
                    <button
                      className="contact-more"
                      aria-label={`Options for ${c.display_name}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        const b = e.currentTarget.getBoundingClientRect();
                        setMenu({ x: b.left, y: b.bottom, c });
                      }}
                    >
                      ▾
                    </button>
                  </div>
                ))}
            </div>
          ),
        )}
      </div>

      <div className="main-footer">
        <span className="muted" title={email}>{email}</span>
        <button className="link" onClick={onSignOut}>Sign out</button>
      </div>

      {menu && (
        <div className="context-menu" style={{ left: menu.x, top: menu.y }} onPointerDown={(e) => e.stopPropagation()}>
          {menu.c.state === 'accepted' && <button onClick={() => { onOpen(menu.c.id); setMenu(null); }}>Send an instant message</button>}
          {menu.c.state !== 'blocked' ? (
            <button onClick={() => { onBlock(menu.c, true); setMenu(null); }}>Block</button>
          ) : (
            <button onClick={() => { onBlock(menu.c, false); setMenu(null); }}>Unblock</button>
          )}
          {menu.c.state !== 'blocked' && <button onClick={() => { onRemove(menu.c); setMenu(null); }}>Delete contact</button>}
        </div>
      )}
    </div>
  );
}

// ─── Dialogs ────────────────────────────────────────────────────────────

function Modal({
  dialog,
  me,
  contacts,
  conv,
  onClose,
  onPicture,
  onInvite,
  onAdded,
}: {
  dialog: NonNullable<Dialog>;
  me: Profile;
  contacts: Contact[];
  conv?: Conversation;
  onClose: () => void;
  onPicture: (pic: string) => Promise<void>;
  onInvite: (ids: string[]) => Promise<void>;
  onAdded: () => Promise<unknown>;
}) {
  const [email, setEmail] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const inConv = new Set(conv?.conversation_members.map((m) => m.user_id) ?? []);
  const invitable = contacts.filter((c) => c.state === 'accepted' && !inConv.has(c.id));

  const title = dialog.kind === 'add' ? 'Add a Contact' : dialog.kind === 'picture' ? 'Display Picture' : dialog.kind === 'invite' ? 'Invite Someone' : 'Messenger';

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="win active modal" role="dialog" aria-label={title}>
        <header className="win-title">
          <span className="win-title-text">{title}</span>
          <div className="win-buttons">
            <button className="win-btn close" aria-label="Close" onClick={onClose}>
              <svg viewBox="0 0 10 10" width="10" height="10"><path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="#fff" strokeWidth="1.8" /></svg>
            </button>
          </div>
        </header>
        <div className="win-body modal-body">
          {dialog.kind === 'add' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await rpc('add_contact', { p_email: email });
                  await onAdded();
                  setDone(`If ${email.trim()} has an account, they'll get your request. They'll show up in your list once they accept.`);
                  setEmail('');
                });
              }}
            >
              <p>Type your contact's e-mail address:</p>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="example@mail.com" required autoFocus />
              {done && <p className="signin-info">{done}</p>}
              {error && <p className="signin-error">{error}</p>}
              <div className="modal-buttons">
                <button className="xp-button primary" disabled={busy}>Add contact</button>
                <button type="button" className="xp-button" onClick={onClose}>Close</button>
              </div>
            </form>
          )}

          {dialog.kind === 'picture' && (
            <>
              <p>Choose how you look to your contacts:</p>
              <div className="picture-grid">
                {Object.keys(PICTURES).map((k) => (
                  <button key={k} className={k === me.picture ? 'on' : ''} disabled={busy} onClick={() => run(async () => { await onPicture(k); onClose(); })} aria-label={k}>
                    <Picture pic={k} size={58} />
                  </button>
                ))}
              </div>
              {error && <p className="signin-error">{error}</p>}
            </>
          )}

          {dialog.kind === 'invite' && (
            <>
              <p>Pick contacts to add. This starts a new group conversation.</p>
              {invitable.length === 0 ? (
                <p className="muted">Nobody else on your contact list to invite.</p>
              ) : (
                <div className="invite-list">
                  {invitable.map((c) => (
                    <label key={c.id}>
                      <input
                        type="checkbox"
                        checked={picked.includes(c.id)}
                        onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))}
                      />
                      <StatusIcon status={c.status} size={14} /> {c.display_name}
                    </label>
                  ))}
                </div>
              )}
              {error && <p className="signin-error">{error}</p>}
              <div className="modal-buttons">
                <button className="xp-button primary" disabled={busy || picked.length === 0} onClick={() => run(async () => { await onInvite(picked); onClose(); })}>Invite</button>
                <button className="xp-button" onClick={onClose}>Cancel</button>
              </div>
            </>
          )}

          {dialog.kind === 'confirm' && (
            <>
              <p>{dialog.text}</p>
              {error && <p className="signin-error">{error}</p>}
              <div className="modal-buttons">
                <button className="xp-button primary" disabled={busy} onClick={() => run(async () => { await dialog.run(); onClose(); })}>OK</button>
                <button className="xp-button" onClick={onClose}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ConvIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M3 4 H17 Q19 4 19 6 V13 Q19 15 17 15 H9 L5 19 V15 H3 Q1 15 1 13 V6 Q1 4 3 4Z" fill="#7fb2ff" stroke="#1d4fa8" />
      <path d="M21 9 Q23 9 23 11 V17 Q23 19 21 19 H20 V22 L17 19 H11 Q9 19 9 17" fill="#a8e08a" stroke="#2c7a2c" />
    </svg>
  );
}

function BlockedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="9" fill="#fff" stroke="#d9252a" strokeWidth="3" />
      <path d="M6 6 L18 18" stroke="#d9252a" strokeWidth="3" />
    </svg>
  );
}
