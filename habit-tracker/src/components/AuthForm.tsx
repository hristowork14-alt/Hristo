import { useState, type FormEvent } from 'react';
import type { Backend } from '../lib/backend';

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
      <h1 className="text-3xl font-semibold tracking-tight">Daily Habits</h1>
      <p className="mt-2 text-muted">Check off your habits each day and keep your streaks alive.</p>

      {backend.isDemo && (
        <p className="mt-4 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-muted">
          Demo mode: accounts and data are stored only in this browser.
        </p>
      )}

      <form onSubmit={submit} className="mt-8 space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-medium">{isSignup ? 'Create an account' : 'Log in'}</h2>
        <label className="block">
          <span className="text-sm font-medium">Email</span>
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
          <span className="text-sm font-medium">Password</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field mt-1"
          />
          {isSignup && <span className="mt-1 block text-xs text-muted">At least 6 characters.</span>}
        </label>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-accent">
            {notice}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        {isSignup ? 'Already have an account?' : 'New here?'}{' '}
        <button
          type="button"
          className="font-medium text-accent underline-offset-2 hover:underline"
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
