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

`npm run build` makes a static site in `dist/`. Host it on any static host
(Netlify, Vercel, Cloudflare Pages…) with the two `VITE_` variables set at build time.

## Security

- Every table uses Row Level Security: you only see profiles/status of your contacts,
  and messages of conversations you are in. Blocked people see you offline and can't message you.
- Typing notices use private Realtime channels that only conversation members can join.
- Only the publishable key is in the browser. Never put a secret key in `.env`.
