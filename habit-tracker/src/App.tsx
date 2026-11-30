import { useEffect, useState } from 'react';
import type { Backend, User } from './lib/backend';
import { backend } from './lib/client';
import { AuthForm } from './components/AuthForm';
import { HabitsPage } from './components/HabitsPage';

export default function App() {
  if (!backend) return <NotConfigured />;
  return <AuthGate backend={backend} />;
}

function AuthGate({ backend }: { backend: Backend }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void backend.getUser().then((u) => active && setUser(u));
    const unsubscribe = backend.onAuthChange((u) => setUser(u));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [backend]);

  if (user === undefined) return <p className="mt-24 text-center font-mono text-ink-soft">Loading…</p>;
  if (!user) return <AuthForm backend={backend} />;
  // key: remount on account switch so no data from the previous user lingers.
  return <HabitsPage key={user.id} backend={backend} user={user} />;
}

function NotConfigured() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-serif text-3xl font-bold">Daily Habits isn't configured yet</h1>
      <p className="mt-3">
        Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (see <code>.env.example</code>{' '}
        and the README), or run <code>npm run dev:demo</code> to try it without an account.
      </p>
    </main>
  );
}
