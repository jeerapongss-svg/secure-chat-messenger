import { useState } from 'react';
import { friendlyError, supabase } from '../lib/supabase';
import { STATUS_LABEL, type MyStatus } from '../lib/data';
import { StatusIcon } from './Picture';

type Mode = 'signin' | 'signup' | 'forgot' | 'newpass';

const SIGNIN_STATUSES: MyStatus[] = ['online', 'busy', 'away', 'invisible'];

export function SignIn({ recovering, onRecovered }: { recovering: boolean; onRecovered: () => void }) {
  const [mode, setMode] = useState<Mode>(recovering ? 'newpass' : 'signin');
  const [email, setEmail] = useState(localStorage.getItem('sc.lastEmail') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<MyStatus>('online');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const go = (m: Mode) => {
    setMode(m);
    setError('');
    setInfo('');
  };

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
      if (mode === 'signin') {
        localStorage.setItem('sc.signinStatus', status);
        localStorage.setItem('sc.lastEmail', email.trim());
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'signup') {
        localStorage.setItem('sc.signinStatus', status);
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo('Almost done! We sent you an email. Click the link in it to confirm your account, then sign in.');
          setMode('signin');
          setPassword('');
          setConfirm('');
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + import.meta.env.BASE_URL });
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

  return (
    <form className="signin" onSubmit={submit}>
      <div className="signin-logo">
        <span className="buddy buddy-a"><StatusIcon status="online" size={46} /></span>
        <span className="buddy buddy-b"><StatusIcon status="away" size={38} /></span>
      </div>
      <h1>Secure Chat <span>Messenger</span></h1>

      {mode === 'signup' && (
        <label>
          Your name (what your contacts see)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} required autoComplete="nickname" />
        </label>
      )}

      {mode !== 'newpass' && (
        <label>
          E-mail address
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus={!email} />
        </label>
      )}

      {mode !== 'forgot' && (
        <label>
          {mode === 'newpass' ? 'New password' : 'Password'}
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
          Confirm password
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
        </label>
      )}

      {(mode === 'signin' || mode === 'signup') && (
        <label className="signin-status">
          Sign in as:
          <select value={status} onChange={(e) => setStatus(e.target.value as MyStatus)}>
            {SIGNIN_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="signin-error" role="alert">{error}</p>}
      {info && <p className="signin-info" role="status">{info}</p>}

      <button className="xp-button primary" disabled={busy}>
        {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Save new password'}
      </button>

      <div className="signin-links">
        {mode === 'signin' ? (
          <>
            <button type="button" className="link" onClick={() => go('forgot')}>Forgot your password?</button>
            <button type="button" className="link" onClick={() => go('signup')}>Don't have an account? Sign up</button>
          </>
        ) : mode !== 'newpass' ? (
          <button type="button" className="link" onClick={() => go('signin')}>Back to sign in</button>
        ) : null}
      </div>
    </form>
  );
}
