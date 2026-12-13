import { supabase } from './supabase';

export type Status = 'online' | 'busy' | 'brb' | 'away' | 'phone' | 'lunch' | 'offline';
/** What I pick in the menu. "invisible" is stored as offline. */
export type MyStatus = Exclude<Status, 'offline'> | 'invisible';

export const STATUS_LABEL: Record<Status | 'invisible', string> = {
  online: 'Online',
  busy: 'Busy',
  brb: 'Be Right Back',
  away: 'Away',
  phone: 'On The Phone',
  lunch: 'Out To Lunch',
  offline: 'Offline',
  invisible: 'Appear Offline',
};

export const STATUS_COLOR: Record<Status | 'invisible', string> = {
  online: '#2fb62f',
  busy: '#d9252a',
  phone: '#d9252a',
  brb: '#f39a12',
  away: '#f39a12',
  lunch: '#f39a12',
  offline: '#9aa3ad',
  invisible: '#9aa3ad',
};

export type Profile = {
  id: string;
  display_name: string;
  personal_message: string | null;
  picture: string;
};

export type ContactState = 'requested' | 'incoming' | 'accepted' | 'blocked';

export type Contact = Profile & { state: ContactState; status: Status };

export type Member = { user_id: string; last_read_message_id: number };

export type Conversation = {
  id: string;
  is_group: boolean;
  created_by: string;
  conversation_members: Member[];
};

export type Message = {
  id: number;
  conversation_id: string;
  sender_id: string;
  kind: 'text' | 'nudge';
  body: string | null;
  font: string;
  color: string;
  bold: boolean;
  italic: boolean;
  created_at: string;
};

export type MessageStyle = Pick<Message, 'font' | 'color' | 'bold' | 'italic'>;

export const FONTS = ['Segoe UI', 'Tahoma', 'Comic Sans MS', 'Arial', 'Georgia', 'Courier New', 'Trebuchet MS', 'Verdana'];
export const COLORS = ['#000000', '#1f3fbf', '#0a7a2f', '#b3001b', '#7a1fd1', '#d4590a', '#0b8a8a', '#c2007a', '#555555'];

const PROFILE_FIELDS = 'id, display_name, personal_message, picture';

/** A heartbeat older than this means the person closed the page. */
export const STALE_MS = 2.5 * 60 * 1000;

export function effectiveStatus(status: Status, lastSeen: string, now = Date.now()): Status {
  if (status === 'offline') return 'offline';
  return now - new Date(lastSeen).getTime() > STALE_MS ? 'offline' : status;
}

export async function fetchProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchProfiles(ids: string[]): Promise<Profile[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from('profiles').select(PROFILE_FIELDS).in('id', ids);
  if (error) throw error;
  return data ?? [];
}

export type PresenceRow = { user_id: string; status: Status; last_seen: string };

export async function fetchContacts(myId: string): Promise<{ contacts: Contact[]; presence: Map<string, PresenceRow> }> {
  const { data: rows, error } = await supabase.from('contacts').select('contact_id, state').eq('owner_id', myId);
  if (error) throw error;
  const ids = (rows ?? []).map((r) => r.contact_id as string);
  const [profiles, presenceRes] = await Promise.all([
    fetchProfiles(ids),
    ids.length ? supabase.from('presence').select('user_id, status, last_seen').in('user_id', ids) : null,
  ]);
  if (presenceRes?.error) throw presenceRes.error;
  const presence = new Map<string, PresenceRow>(((presenceRes?.data ?? []) as PresenceRow[]).map((p) => [p.user_id, p]));
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const contacts: Contact[] = (rows ?? []).map((r) => {
    const p = byId.get(r.contact_id) ?? { id: r.contact_id, display_name: 'Unknown', personal_message: null, picture: 'duck' };
    const pr = presence.get(r.contact_id);
    return {
      ...p,
      state: r.state as ContactState,
      status: pr ? effectiveStatus(pr.status, pr.last_seen) : 'offline',
    };
  });
  return { contacts, presence };
}

export async function setPresence(myId: string, status: Status) {
  const { error } = await supabase
    .from('presence')
    .update({ status, last_seen: new Date().toISOString() })
    .eq('user_id', myId);
  if (error) throw error;
}

export async function updateProfile(myId: string, fields: Partial<Omit<Profile, 'id'>>) {
  const { error } = await supabase.from('profiles').update(fields).eq('id', myId);
  if (error) throw error;
}

export async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

export async function fetchConversation(id: string): Promise<Conversation | null> {
  const { data, error } = await supabase
    .from('conversations')
    .select('id, is_group, created_by, conversation_members(user_id, last_read_message_id)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as Conversation | null;
}

export async function fetchMessages(conversationId: string, limit = 60): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('id', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as Message[]).reverse();
}

export async function sendMessage(conversationId: string, body: string, style: MessageStyle): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, kind: 'text', body, ...style })
    .select('*')
    .single();
  if (error) throw error;
  return data as Message;
}

export async function sendNudge(conversationId: string): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, kind: 'nudge' })
    .select('*')
    .single();
  if (error) {
    if (/so often/.test(error.message)) throw new Error('You can\'t send a nudge so often. Wait a few seconds.');
    throw error;
  }
  return data as Message;
}

/** Conversations where I have messages I haven't read yet (for after a page reload). */
export async function fetchUnreadConversations(myId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, last_read_message_id')
    .eq('user_id', myId);
  if (error) throw error;
  const out: string[] = [];
  for (const row of data ?? []) {
    const { data: latest } = await supabase
      .from('messages')
      .select('id')
      .eq('conversation_id', row.conversation_id)
      .neq('sender_id', myId)
      .gt('id', row.last_read_message_id)
      .limit(1);
    if (latest && latest.length) out.push(row.conversation_id as string);
  }
  return out;
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
