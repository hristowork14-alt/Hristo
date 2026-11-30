import { useState, type FormEvent } from 'react';
import { DEFAULT_HABITS, type Backend } from '../lib/backend';
import { Sticker } from './Sticker';

export function AuthForm({ backend }: { backend: Backend }) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'signup') {
        const { needsEmailConfirmation } = await backend.signUp(email, password);
        if (needsEmailConfirmation) {
          setNotice('Check your inbox and click the confirmation link, then log in here.');
          setMode('signin');
        }
      } else {
        await backend.signIn(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === 'signup';

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-12">
      <div aria-hidden="true" className="mb-3 flex gap-2">
        {DEFAULT_HABITS.map((h) => (
          <Sticker key={h.name} icon={h.icon} seed={h.name} size="sm" />
        ))}
      </div>
      <h1 className="riso font-serif text-6xl leading-[0.9] font-bold tracking-tight">Daily Habits</h1>
      <p className="mt-3 font-mono text-sm">Check off your habits each day and keep your streaks alive.</p>

      {backend.isDemo && (
        <p className="mt-4 border-[1.5px] border-dashed border-ink px-3 py-2 font-mono text-xs">
          Demo mode: accounts and data are stored only in this browser.
        </p>
      )}

      <form
        onSubmit={submit}
        className="halftone relative mt-8 space-y-4 border-[1.5px] border-ink bg-paper p-6 shadow-[5px_5px_0_var(--color-ink)]"
      >
        <span className="tape -top-3 right-6 w-20 rotate-[4deg]" />
        <h2 className="font-serif text-2xl font-bold">{isSignup ? 'Create an account' : 'Log in'}</h2>
        <label className="block">
          <span className="text-sm font-bold">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field mt-1"
          />
        </label>
        <label className="block">
          <span className="text-sm font-bold">Password</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field mt-1"
          />
          {isSignup && <span className="mt-1 block font-mono text-xs text-ink-soft">At least 6 characters.</span>}
        </label>

        {error && (
          <p role="alert" className="border-l-4 border-pink pl-2 text-sm font-bold">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="border-l-4 border-ink pl-2 text-sm font-bold">
            {notice}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-ink w-full py-2.5">
          {busy ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm">
        {isSignup ? 'Already have an account?' : 'New here?'}{' '}
        <button
          type="button"
          className="font-bold underline decoration-pink decoration-2 underline-offset-4"
          onClick={() => {
            setMode(isSignup ? 'signin' : 'signup');
            setError(null);
            setNotice(null);
          }}
        >
          {isSignup ? 'Log in' : 'Create an account'}
        </button>
      </p>
    </main>
  );
}
