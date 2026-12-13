# Secure Chat Messenger (web)

A classic 2000s-style instant messenger that runs in the browser: contact list with
online status, personal messages and display pictures; conversation windows you can
drag, minimize and resize; emoticons (type `:)`, `(L)`, `(Y)`…), nudges that shake the
window, "is typing…", sign-in pop-ups, custom fonts and colours, and synthesized sounds.

It is its own service with its own Supabase project (separate from the Secure Chat phone app).

## Setup

1. Create a new project at https://supabase.com/dashboard (free plan is fine).
2. In the project's **SQL Editor**, run `supabase/migrations/20261213000000_messenger_schema.sql`.
3. **Authentication → URL Configuration**: set Site URL to where the site is hosted
   (and add `http://localhost:5173` for local testing).
4. Copy `.env.example` to `.env` and fill in the Project URL and publishable key
   (Settings → API).
5. `npm install` then `npm run dev`.

## Deploy

Live at https://jeerapongss-svg.github.io/secure-chat-messenger/

Every push to `main` builds and publishes to GitHub Pages (`.github/workflows/deploy.yml`).
The Supabase URL and publishable key come from the repository's Actions **variables**
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). In Supabase, Site URL is the live
address and `http://localhost:5180/**` is an allowed redirect for local testing.

## Security

- Every table uses Row Level Security: you only see profiles/status of your contacts,
  and messages of conversations you are in. Blocked people see you offline and can't message you.
- Typing notices use private Realtime channels that only conversation members can join.
- Only the publishable key is in the browser. Never put a secret key in `.env`.
