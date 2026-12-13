import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isConfigured, supabase } from './lib/supabase';
import { EmoticonDefs } from './lib/emoticons';
import { unlockAudio } from './lib/sounds';
import { SignIn, type SignInMode } from './components/SignIn';
import { Messenger } from './components/Messenger';
import { Window } from './components/Window';
import { SmallBuddy } from './components/Brand';
import { AboutBox, Taskbar } from './components/Chrome';

unlockAudio();

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [mode, setMode] = useState<SignInMode>('signin');
  const [about, setAbout] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setMode('newpass');
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="desktop">
      <EmoticonDefs />
      {!isConfigured ? (
        <div className="setup-note">
          <h1>Almost ready</h1>
          <p>
            Copy <code>.env.example</code> to <code>.env</code> and fill in your Supabase project URL and
            publishable key, then restart the dev server.
          </p>
        </div>
      ) : session === undefined ? null : session && mode !== 'newpass' ? (
        <Messenger key={session.user.id} userId={session.user.id} email={session.user.email ?? ''} />
      ) : (
        <>
          <Window
            title="Messenger"
            icon={<SmallBuddy size={16} />}
            initial={{ x: window.innerWidth / 2 - 175, y: 30, w: 350, h: Math.min(640, window.innerHeight - 80) }}
            minSize={{ w: 300, h: 460 }}
            z={1}
            active
            onFocus={() => {}}
            menu={[
              { label: 'File', items: [{ label: 'Sign in', onClick: () => setMode('signin') }, { label: 'Get a new account', onClick: () => setMode('signup') }] },
              { label: 'Contacts', items: [{ label: 'Sign in to see your contacts', disabled: true }] },
              { label: 'Actions', items: [{ label: 'Sign in to start a conversation', disabled: true }] },
              { label: 'Tools', items: [{ label: 'Reset my password', onClick: () => setMode('forgot') }] },
              { label: 'Help', items: [{ label: 'About Messenger', onClick: () => setAbout(true) }] },
            ]}
          >
            <SignIn mode={mode} setMode={setMode} onRecovered={() => setMode('signin')} />
          </Window>
          {about && <AboutBox onClose={() => setAbout(false)} />}
          <Taskbar />
        </>
      )}
    </div>
  );
}
