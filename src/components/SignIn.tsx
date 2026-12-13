import { useState } from 'react';
import { AUTO_SIGNIN_KEY, autoSignIn, friendlyError, supabase } from '../lib/supabase';
import { STATUS_LABEL, type MyStatus } from '../lib/data';
import { BrandStrip, BuddyArt } from './Brand';

export type SignInMode = 'signin' | 'signup' | 'forgot' | 'newpass';

const SIGNIN_STATUSES: MyStatus[] = ['online', 'busy', 'away', 'invisible'];

export function SignIn({ mode, setMode, onRecovered }: { mode: SignInMode; setMode: (m: SignInMode) => void; onRecovered: () => void }) {
  const remembered = localStorage.getItem('sc.lastEmail');
  const [email, setEmail] = useState(remembered ?? '');
  const [rememberMe, setRememberMe] = useState(remembered !== null);
  const [auto, setAuto] = useState(autoSignIn());
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<MyStatus>(() => (localStorage.getItem('sc.signinStatus') as MyStatus) || 'online');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const go = (m: SignInMode) => {
    setMode(m);
    setError('');
    setInfo('');
  };

  function saveChoices() {
    localStorage.setItem('sc.signinStatus', status);
    localStorage.setItem(AUTO_SIGNIN_KEY, auto ? '1' : '0');
    if (rememberMe) localStorage.setItem('sc.lastEmail', email.trim());
    else localStorage.removeItem('sc.lastEmail');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    if ((mode === 'signup' || mode === 'newpass') && password !== confirm) {
      setError('The passwords don\'t match.');
      return;
    }
    if ((mode === 'signup' || mode === 'newpass') && password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    setBusy(true);
    try {
      const home = window.location.origin + import.meta.env.BASE_URL;
      if (mode === 'signin') {
        saveChoices();
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'signup') {
        saveChoices();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: home },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo('Almost done! We sent you an email. Click the link in it to confirm your account, then sign in.');
          setMode('signin');
          setPassword('');
          setConfirm('');
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: home });
        if (error) throw error;
        setInfo('If that email has an account, we sent a link to reset the password.');
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onRecovered();
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const heading = mode === 'signup' ? 'Get a new account' : mode === 'forgot' ? 'Reset your password' : mode === 'newpass' ? 'Choose a new password' : null;

  return (
    <div className="signin-wrap">
      <BrandStrip onBack={mode === 'signin' || mode === 'newpass' ? undefined : () => go('signin')} />
      <form className="signin" onSubmit={submit}>
        <div className="signin-picture">
          <BuddyArt size={mode === 'signin' ? 112 : 78} />
        </div>
        {heading && <h1>{heading}</h1>}

        {mode === 'signup' && (
          <label>
            Your name (what your contacts see):
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required autoComplete="nickname" />
          </label>
        )}

        {mode !== 'newpass' && (
          <label>
            E-mail address:
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus={!email} />
          </label>
        )}

        {mode !== 'forgot' && (
          <label>
            {mode === 'newpass' ? 'New password:' : 'Password:'}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              autoFocus={Boolean(email) && mode === 'signin'}
            />
          </label>
        )}

        {(mode === 'signup' || mode === 'newpass') && (
          <label>
            Confirm password:
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          </label>
        )}

        {(mode === 'signin' || mode === 'signup') && (
          <>
            <div className="signin-status">
              Status:
              <select value={status} onChange={(e) => setStatus(e.target.value as MyStatus)} aria-label="Status">
                {SIGNIN_STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div className="signin-checks">
              <label className="check">
                <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} /> Remember Me
              </label>
              <label className="check">
                <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Sign me in automatically
              </label>
            </div>
          </>
        )}

        {error && <p className="signin-error" role="alert">{error}</p>}
        {info && <p className="signin-info" role="status">{info}</p>}

        <button className="signin-button" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Send Link' : 'Save Password'}
        </button>
      </form>

      <div className="signin-links">
        {mode === 'signin' ? (
          <>
            <button type="button" className="link" onClick={() => go('forgot')}>Forgot your password?</button>
            <button type="button" className="link" onClick={() => go('signup')}>Get a new account</button>
          </>
        ) : mode !== 'newpass' ? (
          <button type="button" className="link" onClick={() => go('signin')}>Back to sign in</button>
        ) : null}
      </div>
      <div className="signin-footer">
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
          <rect x="4" y="10" width="16" height="11" rx="2" fill="#5b88c4" />
          <path d="M8 10 V7 a4 4 0 0 1 8 0 V10" fill="none" stroke="#5b88c4" strokeWidth="2.4" />
        </svg>
        Private, encrypted connection
      </div>
    </div>
  );
}
