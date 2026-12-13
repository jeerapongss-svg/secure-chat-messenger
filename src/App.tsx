import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isConfigured, supabase } from './lib/supabase';
import { EmoticonDefs } from './lib/emoticons';
import { unlockAudio } from './lib/sounds';
import { SignIn } from './components/SignIn';
import { Messenger } from './components/Messenger';
import { Window } from './components/Window';
import { StatusIcon } from './components/Picture';

unlockAudio();

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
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
      ) : session === undefined ? null : session && !recovering ? (
        <Messenger key={session.user.id} userId={session.user.id} email={session.user.email ?? ''} />
      ) : (
        <>
          <Window
            title="Secure Chat Messenger"
            icon={<StatusIcon status="online" size={16} />}
            initial={{ x: window.innerWidth / 2 - 170, y: 40, w: 340, h: 600 }}
            z={1}
            active
            onFocus={() => {}}
          >
            <SignIn recovering={recovering} onRecovered={() => setRecovering(false)} />
          </Window>
          <div className="taskbar">
            <div className="taskbar-start">Secure Chat</div>
          </div>
        </>
      )}
    </div>
  );
}
