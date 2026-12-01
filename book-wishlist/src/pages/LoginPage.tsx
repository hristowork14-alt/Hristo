import { MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useT } from '@/i18n/i18n';
import { sendMagicLink, useAuth } from '@/lib/auth';

export function LoginPage() {
  const { t } = useT();
  const { linkError } = useAuth();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setState('sending');
    try {
      await sendMagicLink(email.trim());
      setState('sent');
    } catch {
      setState('error');
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <div className="flex justify-end pt-5">
        <LanguageSwitch />
      </div>
      <div className="flex flex-1 flex-col justify-center pb-24">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{t('appName')}</h1>
        <p className="mt-3 text-muted">{t('tagline')}</p>

        <div className="mt-10 rounded-lg border border-line bg-card p-5 shadow-sm">
          {state === 'sent' ? (
            <div role="status">
              <MailCheck className="h-7 w-7 text-ok" aria-hidden />
              <h2 className="mt-3 font-serif text-xl font-semibold">{t('checkInbox')}</h2>
              <p className="mt-2 text-sm text-muted">{t('linkSent', { email: email.trim() })}</p>
              <p className="mt-2 text-xs text-muted">{t('linkHint')}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void submit()}
                  className="rounded-md border border-line px-3 py-2 text-sm hover:bg-accent-soft"
                >
                  {t('resend')}
                </button>
                <button type="button" onClick={() => setState('idle')} className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">
                  {t('useOtherEmail')}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit}>
              <h2 className="font-serif text-xl font-semibold">{t('loginTitle')}</h2>
              <p className="mt-1 text-sm text-muted">{t('loginIntro')}</p>
              {linkError && state === 'idle' && (
                <p role="alert" className="mt-4 rounded-md bg-warn-soft px-3 py-2 text-sm">
                  {t('linkInvalid')}
                </p>
              )}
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
                className="mt-1.5 w-full rounded-md border border-line bg-paper px-3 py-2.5 text-base outline-none focus:border-accent"
              />
              {state === 'error' && (
                <p role="alert" className="mt-3 text-sm text-accent">
                  {t('loginFailed')}
                </p>
              )}
              <button
                type="submit"
                disabled={state === 'sending'}
                className="mt-4 w-full rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
              >
                {state === 'sending' ? t('sending') : t('sendLink')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
