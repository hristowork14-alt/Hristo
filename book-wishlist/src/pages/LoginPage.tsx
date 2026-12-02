import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useT } from '@/i18n/i18n';
import type { MessageKey } from '@/i18n/messages';
import { AuthError, useAuth, type AuthErrorCode } from '@/lib/auth';
import { cn } from '@/lib/cn';

type Mode = 'signIn' | 'signUp';
type ErrorKey = AuthErrorCode | 'passwords_differ';

const errorText: Record<ErrorKey, MessageKey> = {
  wrong_credentials: 'errWrongCredentials',
  email_taken: 'errEmailTaken',
  invalid_email: 'errInvalidEmail',
  invalid_password: 'errInvalidPassword',
  rate_limited: 'errRateLimited',
  failed: 'errFailed',
  passwords_differ: 'errPasswordsDiffer',
};

export function LoginPage() {
  const { t } = useT();
  const { signInWithPassword, signUpWithPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setConfirm('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (mode === 'signUp' && password !== confirm) {
      setError('passwords_differ');
      return;
    }
    setBusy(true);
    try {
      // On success the auth listener swaps this screen for the app.
      if (mode === 'signIn') await signInWithPassword(email, password);
      else await signUpWithPassword(email, password);
    } catch (e) {
      setError(e instanceof AuthError ? e.code : 'failed');
      setBusy(false);
    }
  }

  const inputBase = 'w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base outline-none focus:border-accent';
  const inputClass = `mt-1.5 ${inputBase}`;
  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => switchMode(value)}
      className={cn(
        'flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors',
        mode === value ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink',
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <div className="flex justify-end pt-5">
        <LanguageSwitch />
      </div>
      <div className="flex flex-1 flex-col justify-center pb-24">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{t('appName')}</h1>
        <p className="mt-3 text-muted">{t('tagline')}</p>

        <div className="mt-8 rounded-lg border border-line bg-card p-5 shadow-sm">
          <div role="tablist" className="flex gap-1 rounded-lg bg-accent-soft p-1">
            {tab('signIn', t('tabSignIn'))}
            {tab('signUp', t('tabSignUp'))}
          </div>

          <form onSubmit={submit} className="mt-5" noValidate>
            <h2 className="font-serif text-xl font-semibold">{mode === 'signIn' ? t('signInTitle') : t('signUpTitle')}</h2>
            {mode === 'signUp' && <p className="mt-1 text-sm text-muted">{t('signUpIntro')}</p>}

            <label htmlFor="email" className="mt-5 block text-sm font-medium">
              {t('emailLabel')}
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('emailPlaceholder')}
              className={inputClass}
            />

            <label htmlFor="password" className="mt-4 block text-sm font-medium">
              {t('passwordLabel')}
            </label>
            <div className="relative mt-1.5">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'signUp' ? 8 : undefined}
                maxLength={72}
                autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={cn(inputBase, 'pr-11')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                title={showPassword ? t('hidePassword') : t('showPassword')}
                className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
              </button>
            </div>
            {mode === 'signUp' && (
              <>
                <p className="mt-1 text-xs text-muted">{t('passwordHint')}</p>
                <label htmlFor="confirm" className="mt-4 block text-sm font-medium">
                  {t('passwordConfirmLabel')}
                </label>
                <input
                  id="confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClass}
                />
              </>
            )}

            {error && (
              <p role="alert" className="mt-4 rounded-md bg-warn-soft px-3 py-2 text-sm">
                {t(errorText[error])}
                {error === 'email_taken' && (
                  <>
                    {' '}
                    <button type="button" onClick={() => switchMode('signIn')} className="font-medium text-accent underline">
                      {t('errSignInInstead')}
                    </button>
                  </>
                )}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-5 w-full rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
            >
              {busy ? t('working') : mode === 'signIn' ? t('signInButton') : t('signUpButton')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
