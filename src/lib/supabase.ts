import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

// The publishable key is meant to be in the browser. Row Level Security in the
// database is what protects the data. Never put a secret key here.
// "Sign me in automatically": keep the sign-in in localStorage (survives closing the
// browser). Unticked, it lives in sessionStorage and ends when the tab closes.
export const AUTO_SIGNIN_KEY = 'sc.autoSignIn';
export const autoSignIn = () => localStorage.getItem(AUTO_SIGNIN_KEY) !== '0';
const authStorage = {
  getItem: (k: string) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
  setItem: (k: string, v: string) => {
    const [keep, drop] = autoSignIn() ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    keep.setItem(k, v);
    drop.removeItem(k);
  },
  removeItem: (k: string) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  },
};

export const supabase = createClient(SUPABASE_URL ?? 'http://localhost', SUPABASE_KEY ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage },
});

/** Turns database errors into something a person can read. */
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/Invalid login credentials/i.test(msg)) return 'The email or password is incorrect.';
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox.';
  if (/email rate limit/i.test(msg)) return 'We can\'t send more emails right now. Please try again in an hour.';
  if (/rate limit/i.test(msg)) return 'Too many tries. Please wait a minute and try again.';
  if (/Database error saving new user/i.test(msg)) return 'Sign-up isn\'t working on the server right now. Please try again later.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Can\'t reach the server. Check your connection.';
  return msg;
}
