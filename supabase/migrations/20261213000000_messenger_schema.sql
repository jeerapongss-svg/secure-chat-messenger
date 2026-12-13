-- Secure Chat Messenger (web): profiles, contact list with requests and blocking,
-- online status, 1:1 and group conversations, messages (text and nudges).
-- Every table has Row Level Security. People only see:
--   * profiles and online status of their accepted contacts (and people they share a chat with),
--   * conversations and messages they are a member of.

-- ─── Tables ──────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  personal_message text check (personal_message is null or char_length(personal_message) <= 130),
  picture text not null default 'duck' check (picture ~ '^[a-z]{1,20}$'),
  created_at timestamptz not null default now()
);

-- One row per direction. "requested" = I asked them, "incoming" = they asked me.
create table public.contacts (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  contact_id uuid not null references public.profiles (id) on delete cascade,
  state text not null check (state in ('requested', 'incoming', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  check (owner_id <> contact_id)
);
create index contacts_contact_idx on public.contacts (contact_id);

-- Online status. Clients send a heartbeat; a stale last_seen counts as offline.
create table public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'offline'
    check (status in ('online', 'busy', 'brb', 'away', 'phone', 'lunch', 'offline')),
  last_seen timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_message_id bigint not null default 0,
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'nudge')),
  body text check (body is null or char_length(btrim(body)) between 1 and 4000),
  font text not null default 'Segoe UI' check (font in ('Segoe UI', 'Tahoma', 'Comic Sans MS', 'Arial', 'Georgia', 'Courier New', 'Trebuchet MS', 'Verdana')),
  color text not null default '#000000' check (color ~ '^#[0-9a-f]{6}$'),
  bold boolean not null default false,
  italic boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'text' and body is not null) or (kind = 'nudge' and body is null))
);
create index messages_conversation_id_idx on public.messages (conversation_id, id desc);

-- ─── Helpers ─────────────────────────────────────────────────────────────

create function public.is_member(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members m
    where m.conversation_id = conv and m.user_id = (select auth.uid())
  );
$$;

-- Both sides have accepted each other.
create function public.are_contacts(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.contacts a
    join public.contacts b on b.owner_id = a.contact_id and b.contact_id = a.owner_id
    where a.owner_id = (select auth.uid()) and a.contact_id = other
      and a.state = 'accepted' and b.state = 'accepted'
  );
$$;

-- I may see someone's name and picture if they are me, in my contact list (any state
-- except blocked by them), or in a chat with me.
create function public.can_see_profile(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select other = (select auth.uid())
    or exists (select 1 from public.contacts c
               where c.owner_id = (select auth.uid()) and c.contact_id = other and c.state <> 'blocked'
                 and not exists (select 1 from public.contacts x
                                 where x.owner_id = other and x.contact_id = (select auth.uid()) and x.state = 'blocked'))
    or exists (select 1 from public.conversation_members a
               join public.conversation_members b on b.conversation_id = a.conversation_id
               where a.user_id = (select auth.uid()) and b.user_id = other);
$$;

-- New sign-up → profile + presence row.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)), 50)
  );
  insert into public.presence (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

create trigger on_message_created
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ─── Contact list ────────────────────────────────────────────────────────

-- Add someone by email. Never raises an error for unknown emails, and a person who
-- blocked you never sees your request (it just stays "waiting" on your side).
create function public.add_contact(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  them uuid;
  their_state text;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select id into them from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if them is null or them = me then
    return;
  end if;

  select state into their_state from public.contacts where owner_id = them and contact_id = me;

  if their_state = 'blocked' then
    -- Looks sent on my side; they never see it.
    insert into public.contacts (owner_id, contact_id, state) values (me, them, 'requested')
    on conflict (owner_id, contact_id) do nothing;
  elsif their_state in ('requested', 'accepted') then
    -- They already asked for me (or still have me): we are now contacts.
    insert into public.contacts (owner_id, contact_id, state) values (me, them, 'accepted')
    on conflict (owner_id, contact_id) do update set state = 'accepted';
    update public.contacts set state = 'accepted' where owner_id = them and contact_id = me;
  else
    insert into public.contacts (owner_id, contact_id, state) values (me, them, 'requested')
    on conflict (owner_id, contact_id) do update set state = 'requested';
    insert into public.contacts (owner_id, contact_id, state) values (them, me, 'incoming')
    on conflict (owner_id, contact_id) do nothing;
  end if;
end;
$$;

-- Answer a request: allow, or decline (removes it on both sides).
create function public.respond_contact(p_contact_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.contacts where owner_id = me and contact_id = p_contact_id and state = 'incoming') then
    raise exception 'No request from this person';
  end if;
  if p_accept then
    update public.contacts set state = 'accepted' where owner_id = me and contact_id = p_contact_id;
    update public.contacts set state = 'accepted'
      where owner_id = p_contact_id and contact_id = me and state = 'requested';
  else
    delete from public.contacts where owner_id = me and contact_id = p_contact_id;
    delete from public.contacts where owner_id = p_contact_id and contact_id = me and state = 'requested';
  end if;
end;
$$;

create function public.remove_contact(p_contact_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  delete from public.contacts where owner_id = me and contact_id = p_contact_id;
  delete from public.contacts where owner_id = p_contact_id and contact_id = me and state <> 'blocked';
end;
$$;

-- Block: they see you offline, can't message you or ask again. Unblock removes the block.
create function public.block_contact(p_contact_id uuid, p_block boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or p_contact_id = me then
    raise exception 'Not allowed';
  end if;
  if p_block then
    insert into public.contacts (owner_id, contact_id, state) values (me, p_contact_id, 'blocked')
    on conflict (owner_id, contact_id) do update set state = 'blocked';
    delete from public.contacts where owner_id = p_contact_id and contact_id = me and state = 'incoming';
    update public.contacts set state = 'requested'
      where owner_id = p_contact_id and contact_id = me and state = 'accepted';
  else
    delete from public.contacts where owner_id = me and contact_id = p_contact_id and state = 'blocked';
  end if;
end;
$$;

-- ─── Conversations ───────────────────────────────────────────────────────

-- Start a chat with accepted contacts. One person → reuses your 1:1 chat. More → new group.
create function public.create_conversation(p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  others uuid[];
  conv uuid;
  x uuid;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;

  select coalesce(array_agg(distinct u), '{}') into others
  from unnest(p_member_ids) as u where u <> me;

  if cardinality(others) = 0 then
    raise exception 'Pick at least one contact';
  end if;
  if cardinality(others) > 19 then
    raise exception 'A conversation can have at most 20 people';
  end if;
  foreach x in array others loop
    if not public.are_contacts(x) then
      raise exception 'You can only chat with people on your contact list';
    end if;
  end loop;

  if cardinality(others) = 1 then
    select c.id into conv
    from public.conversations c
    where not c.is_group
      and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = me)
      and exists (select 1 from public.conversation_members where conversation_id = c.id and user_id = others[1])
    limit 1;
    if conv is not null then
      return conv;
    end if;
  end if;

  insert into public.conversations (is_group, created_by)
  values (cardinality(others) > 1, me)
  returning id into conv;

  insert into public.conversation_members (conversation_id, user_id)
  select conv, u from unnest(array_append(others, me)) as u;

  return conv;
end;
$$;

create function public.leave_conversation(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.conversations where id = p_conversation_id and is_group) then
    raise exception 'Only group conversations can be left';
  end if;
  delete from public.conversation_members
  where conversation_id = p_conversation_id and user_id = (select auth.uid());
  delete from public.conversations c
  where c.id = p_conversation_id
    and not exists (select 1 from public.conversation_members where conversation_id = c.id);
end;
$$;

create function public.mark_read(p_conversation_id uuid, p_message_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversation_members
  set last_read_message_id = greatest(last_read_message_id, p_message_id)
  where conversation_id = p_conversation_id and user_id = (select auth.uid());
$$;

-- In a 1:1 chat both people must still be accepted contacts to send.
create function public.can_send(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(conv) and (
    (select is_group from public.conversations where id = conv)
    or exists (
      select 1 from public.conversation_members m
      where m.conversation_id = conv and m.user_id <> (select auth.uid()) and public.are_contacts(m.user_id)
    )
  );
$$;

-- No nudge spam: at most one nudge per person per chat every 10 seconds.
create function public.limit_nudges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'nudge' and exists (
    select 1 from public.messages
    where conversation_id = new.conversation_id and sender_id = new.sender_id
      and kind = 'nudge' and created_at > now() - interval '10 seconds'
  ) then
    raise exception 'You can''t send a nudge so often';
  end if;
  return new;
end;
$$;

create trigger before_message_nudge_limit
  before insert on public.messages
  for each row execute function public.limit_nudges();

-- ─── Row Level Security ──────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.presence enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy "See profiles of contacts and chat partners"
  on public.profiles for select to authenticated
  using (public.can_see_profile(id));

create policy "Edit own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "See own contact list"
  on public.contacts for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "See own status and accepted contacts' status"
  on public.presence for select to authenticated
  using (user_id = (select auth.uid()) or public.are_contacts(user_id));

create policy "Set own status"
  on public.presence for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Members see their conversations"
  on public.conversations for select to authenticated
  using (public.is_member(id));

create policy "Members see who is in their conversations"
  on public.conversation_members for select to authenticated
  using (public.is_member(conversation_id));

create policy "Members read messages"
  on public.messages for select to authenticated
  using (public.is_member(conversation_id));

create policy "Members send messages as themselves"
  on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_send(conversation_id));

-- ─── Privileges (explicit; nothing for anonymous visitors) ───────────────

revoke all on public.profiles, public.contacts, public.presence, public.conversations,
  public.conversation_members, public.messages from anon, authenticated;
grant select on public.profiles, public.contacts, public.presence, public.conversations,
  public.conversation_members, public.messages to authenticated;
grant update (display_name, personal_message, picture) on public.profiles to authenticated;
grant update (status, last_seen) on public.presence to authenticated;
grant insert (conversation_id, kind, body, font, color, bold, italic) on public.messages to authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'public.is_member(uuid)', 'public.are_contacts(uuid)', 'public.can_see_profile(uuid)',
    'public.handle_new_user()', 'public.touch_conversation()', 'public.add_contact(text)',
    'public.respond_contact(uuid, boolean)', 'public.remove_contact(uuid)',
    'public.block_contact(uuid, boolean)', 'public.create_conversation(uuid[])',
    'public.leave_conversation(uuid)', 'public.mark_read(uuid, bigint)', 'public.can_send(uuid)',
    'public.limit_nudges()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
  end loop;
end $$;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.touch_conversation() from authenticated;
revoke execute on function public.limit_nudges() from authenticated;

-- ─── Realtime ────────────────────────────────────────────────────────────
-- Database changes arrive instantly (RLS still decides who receives what).

alter publication supabase_realtime add table public.messages, public.presence,
  public.profiles, public.contacts, public.conversation_members;

-- "X is typing..." goes over private broadcast channels named conv:<conversation id>.
-- Only members of that conversation may join, listen or send.
create policy "Members use their conversation channel (read)"
  on realtime.messages for select to authenticated
  using (
    realtime.topic() ~ '^conv:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_member(substr(realtime.topic(), 6)::uuid)
  );

create policy "Members use their conversation channel (send)"
  on realtime.messages for insert to authenticated
  with check (
    realtime.topic() ~ '^conv:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_member(substr(realtime.topic(), 6)::uuid)
  );
