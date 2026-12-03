'use client';
// Short client sign-up / login shown when someone opens a salon's link (/s/<salon>).
// After it, the chat opens; the assistant uses the name and phone given here.
import { useState } from 'react';
import PhoneField from '@/components/PhoneField';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { exampleNumber, isValidEmail, toE164 } from '@/lib/validate';

type Field = 'name' | 'phone' | 'email' | 'password';

export default function ClientAuth({ salon, salonName, onDone }: { salon: string; salonName: string; onDone: () => void }) {
  const supabase = supabaseBrowser();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [country, setCountry] = useState('BG');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errs, setErrs] = useState<Partial<Record<Field, string>>>({});
  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  function check(): Partial<Record<Field, string>> {
    const e: Partial<Record<Field, string>> = {};
    if (mode === 'signup') {
      if (f.name.trim().length < 2) e.name = 'Въведете име (поне 2 букви).';
      if (!toE164(f.phone, country)) {
        const ex = exampleNumber(country);
        e.phone = f.phone.trim() ? `Невалиден номер.${ex ? ` Пример: ${ex}` : ''}` : 'Въведете телефонен номер.';
      }
      if (f.password.length < 10) e.password = 'Паролата трябва да е поне 10 знака.';
    }
    if (!isValidEmail(f.email)) e.email = f.email.trim() ? 'Невалиден имейл. Пример: ime@gmail.com' : 'Въведете имейл.';
    return e;
  }

  async function signIn(email: string, password: string) {
    let res = await supabase!.auth.signInWithPassword({ email, password });
    if (res.error && password !== password.trim()) res = await supabase!.auth.signInWithPassword({ email, password: password.trim() });
    return res;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const found = check();
    setErrs(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError('');
    const email = f.email.trim().toLowerCase();
    if (mode === 'signup') {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'client', email, password: f.password, name: f.name.trim(), phone: f.phone.trim(), country, salon }),
      }).catch(() => null);
      const data = res ? await res.json().catch(() => ({})) : {};
      if (!res?.ok) {
        setBusy(false);
        if (data.error === 'email_taken') return setErrs({ email: 'Този имейл вече има акаунт — изберете „Вход“.' });
        if (data.error === 'invalid_email') return setErrs({ email: 'Невалиден имейл.' });
        if (data.error === 'invalid_phone') return setErrs({ phone: 'Невалиден телефонен номер за избраната държава.' });
        if (data.error === 'too_many_attempts') return setError(`Твърде много регистрации от тази мрежа. Опитайте пак след ${data.retry_after_min ?? 60} мин.`);
        return setError('Нещо се обърка. Опитайте отново.');
      }
    }
    const { data, error: err } = await signIn(email, f.password);
    setBusy(false);
    if (data.session) return onDone();
    if (err?.status === 429) return setError('Твърде много опити. Изчакайте минута и опитайте пак.');
    setError(mode === 'login' ? 'Грешен имейл или парола.' : 'Акаунтът е създаден, но входът не стана. Опитайте от „Вход“.');
  }

  const fieldError = (k: Field) => errs[k] && <p id={`${k}-error`} className="field-error" role="alert">{errs[k]}</p>;
  return (
    <div className="auth-card">
      <h1>Запазете час</h1>
      <p className="salon-name">{salonName}</p>
      <div className="seg" role="tablist" aria-label="Регистрация или вход">
        <button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setErrs({}); setError(''); }}>Регистрация</button>
        <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErrs({}); setError(''); }}>Вход</button>
      </div>
      {!supabase && <p className="notice warn">Входът не е настроен.</p>}
      <form onSubmit={submit} className="form-stack" noValidate>
        {mode === 'signup' && (
          <>
            <p className="hint" style={{ margin: 0 }}>Веднъж — после записвате час само с няколко думи, без да въвеждате име и телефон.</p>
            <div>
              <label className="lbl" htmlFor="name">Име</label>
              <input id="name" className="field" autoComplete="name" value={f.name} onChange={set('name')} aria-invalid={!!errs.name} />
              {fieldError('name')}
            </div>
            <PhoneField country={country} number={f.phone} error={errs.phone}
              onCountry={(c) => { setCountry(c); setErrs((p) => ({ ...p, phone: undefined })); }}
              onNumber={(n) => setF({ ...f, phone: n })} onBlur={() => {}} />
          </>
        )}
        <div>
          <label className="lbl" htmlFor="email">Имейл</label>
          <input id="email" className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
            value={f.email} onChange={set('email')} aria-invalid={!!errs.email} />
          {fieldError('email')}
        </div>
        <div>
          <label className="lbl" htmlFor="password">Парола{mode === 'signup' && ' (поне 10 знака)'}</label>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
            <input id="password" className="field" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} value={f.password} onChange={set('password')} aria-invalid={!!errs.password} />
            <button type="button" className="btn secondary small" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? 'Скрий' : 'Покажи'}</button>
          </div>
          {fieldError('password')}
        </div>
        {error && <p className="notice danger" role="alert">{error}</p>}
        <button className="btn" disabled={busy || !supabase}>{busy ? 'Моля, изчакайте…' : mode === 'signup' ? 'Регистрация и към чата' : 'Вход и към чата'}</button>
      </form>
    </div>
  );
}
