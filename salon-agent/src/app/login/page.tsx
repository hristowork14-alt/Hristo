'use client';
// Login and registration for one role, chosen on the start screen (/login?as=client|owner|barber).
//  client  — name, phone, email, password. The booking chat then knows who they are.
//  owner   — creates a new salon and logs straight in (opens on the services table).
//  barber  — sends a join request with the salon's code; the owner approves it.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { destination, fetchMe } from '@/lib/where-next';
import PhoneField from '@/components/PhoneField';
import { exampleNumber, isValidEmail, toE164 } from '@/lib/validate';

type FieldErrors = Partial<Record<'name' | 'phone' | 'email' | 'password', string>>;

type Role = 'client' | 'owner' | 'barber';
const ROLE: Record<Role, { no: string; title: string; signup: string }> = {
  client: { no: '01', title: 'Клиент', signup: 'Регистрирайте се веднъж — после записвате час без да въвеждате име и телефон.' },
  owner: { no: '02', title: 'Собственик', signup: 'Създайте салона си. След това добавете услугите, майсторите и работното време.' },
  barber: { no: '03', title: 'Бръснар', signup: 'Въведете кода на салона от собственика. Той одобрява заявката ви.' },
};

const ERRORS: Record<string, string> = {
  email_taken: 'Този имейл вече има акаунт. Влезте от „Вход“.',
  password_too_short: 'Паролата трябва да е поне 10 знака.',
  invalid_phone: 'Невалиден телефонен номер. Пример: 0888 123 456.',
  bad_join_code: 'Няма салон с този код. Проверете го при собственика.',
  too_many_attempts: 'Твърде много регистрации от тази мрежа. Опитайте пак след малко.',
  too_many_pending: 'Този салон има много чакащи заявки. Помолете собственика да ги прегледа.',
  invalid_request: 'Проверете полетата — нещо липсва или е невалидно.',
};

function Login() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const params = useSearchParams();
  const asParam = params.get('as');
  const fromSalon = params.get('salon'); // came from a salon's chat link
  const role: Role = asParam === 'owner' || asParam === 'barber' ? asParam : 'client';
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [f, setF] = useState({ email: '', password: '', name: '', phone: '', salonName: '', joinCode: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const [country, setCountry] = useState('BG');
  const [fieldErr, setFieldErr] = useState<FieldErrors>({});
  const clientSignup = mode === 'signup' && role === 'client';

  /** Client registration rules; each problem is shown right under its field. */
  function checkClient(): FieldErrors {
    const errs: FieldErrors = {};
    if (f.name.trim().length < 2) errs.name = 'Въведете име (поне 2 букви).';
    if (!toE164(f.phone, country)) {
      const ex = exampleNumber(country);
      const countryName = new Intl.DisplayNames(['bg'], { type: 'region' }).of(country) ?? country;
      errs.phone = f.phone.trim() ? `Невалиден номер за ${countryName}.${ex ? ` Пример: ${ex}` : ''}` : 'Въведете телефонен номер.';
    }
    if (!isValidEmail(f.email)) errs.email = f.email.trim() ? 'Невалиден имейл. Пример: ime@gmail.com' : 'Въведете имейл.';
    if (f.password.length < 10) errs.password = 'Паролата трябва да е поне 10 знака.';
    return errs;
  }
  /** On leaving a field, show (or clear) only that field's message. */
  function blur(field: keyof FieldErrors) {
    if (!clientSignup) return;
    const filled = field === 'phone' ? f.phone : f[field];
    if (!filled) return; // don't nag about fields not touched yet
    setFieldErr((prev) => ({ ...prev, [field]: checkClient()[field] }));
  }

  async function signIn(email: string, pw: string) {
    let res = await supabase!.auth.signInWithPassword({ email, password: pw });
    // Copy-pasted passwords often carry a space at the start or end: try once without it.
    if (res.error && pw !== pw.trim()) res = await supabase!.auth.signInWithPassword({ email, password: pw.trim() });
    return res;
  }
  async function goOn(token: string) {
    router.replace(destination(await fetchMe(token)));
  }

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const { data, error } = await signIn(f.email.trim().toLowerCase(), f.password);
    if (data.session) return goOn(data.session.access_token);
    setBusy(false);
    if (error?.code === 'invalid_credentials' || /invalid login/i.test(error?.message ?? '')) {
      setError('Грешен имейл или парола. Натиснете „Покажи“, за да видите какво сте написали.');
    } else if (error?.status === 429) setError('Твърде много опити. Изчакайте минута и опитайте пак.');
    else setError('Няма връзка със сървъра за вход. Опитайте отново след малко.');
  }

  async function submitSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (role === 'client') {
      const errs = checkClient();
      setFieldErr(errs);
      if (Object.keys(errs).length) return; // nothing is sent while a field is invalid
    }
    setBusy(true);
    setError('');
    const email = f.email.trim().toLowerCase();
    const body =
      role === 'client' ? { kind: 'client', email, password: f.password, name: f.name.trim(), phone: f.phone.trim(), country, salon: fromSalon ?? undefined }
      : role === 'owner' ? { kind: 'owner', email, password: f.password, salonName: f.salonName.trim(), phone: f.phone.trim() }
      : { kind: 'staff', email, password: f.password, joinCode: f.joinCode.trim().toUpperCase() };
    const res = await fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setBusy(false);
      // Client form: put the server's answer next to the field it is about.
      if (role === 'client' && data.error === 'email_taken') return setFieldErr({ email: 'Този имейл вече има акаунт. Влезте от „Вход“.' });
      if (role === 'client' && data.error === 'invalid_email') return setFieldErr({ email: 'Невалиден имейл. Пример: ime@gmail.com' });
      if (role === 'client' && data.error === 'invalid_phone') return setFieldErr({ phone: 'Невалиден телефонен номер за избраната държава.' });
      if (role === 'client' && data.error === 'password_too_short') return setFieldErr({ password: 'Паролата трябва да е поне 10 знака.' });
      if (data.error === 'too_many_attempts' && data.retry_after_min) {
        return setError(`Твърде много регистрации от тази мрежа. Опитайте пак след ${data.retry_after_min} мин.`);
      }
      return setError(ERRORS[data.error] ?? 'Нещо се обърка. Опитайте отново.');
    }
    if (role === 'barber') {
      setBusy(false);
      return setDone(`Заявката до „${data.salonName}“ е изпратена. Когато собственикът я одобри, влезте с имейла и паролата си.`);
    }
    const { data: s } = await signIn(email, f.password);
    if (s.session) return goOn(s.session.access_token);
    setBusy(false);
    setError('Акаунтът е създаден, но входът не стана. Опитайте от „Вход“.');
  }

  const r = ROLE[role];
  return (
    <main className="auth-wrap">
      <div className="wordmark">
        <Link href="/" style={{ textDecoration: 'none' }}>SalonAgent</Link>
        <Link href="/" className="hint">Друга роля</Link>
      </div>
      <div className="auth-card">
        <h1><span className="role-no">{r.no}</span>{r.title}</h1>
        <div className="seg" role="tablist" aria-label="Вход или регистрация">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); setDone(''); setFieldErr({}); }}>Вход</button>
          <button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setError(''); setFieldErr({}); }}>Регистрация</button>
        </div>
        {!supabase && <p className="notice warn">Входът не е настроен.</p>}

        {done ? (
          <div className="form-stack">
            <p className="notice ok" role="status">{done}</p>
            <button className="btn" onClick={() => { setMode('login'); setDone(''); }}>Към вход</button>
          </div>
        ) : (
          <form onSubmit={mode === 'login' ? submitLogin : submitSignup} className="form-stack" noValidate={clientSignup}>
            {mode === 'signup' && <p className="hint" style={{ margin: 0 }}>{r.signup}</p>}

            {mode === 'signup' && role === 'client' && (
              <>
                <div>
                  <label className="lbl" htmlFor="name">Име</label>
                  <input id="name" className="field" autoComplete="name" required minLength={2} value={f.name} onChange={set('name')}
                    onBlur={() => blur('name')} aria-invalid={!!fieldErr.name} aria-describedby={fieldErr.name ? 'name-error' : undefined} />
                  {fieldErr.name && <p id="name-error" className="field-error" role="alert">{fieldErr.name}</p>}
                </div>
                <PhoneField country={country} number={f.phone} error={fieldErr.phone}
                  onCountry={(c) => { setCountry(c); setFieldErr((p) => ({ ...p, phone: undefined })); }}
                  onNumber={(n) => setF({ ...f, phone: n })} onBlur={() => blur('phone')} />
              </>
            )}
            {mode === 'signup' && role === 'owner' && (
              <>
                <div><label className="lbl" htmlFor="salonName">Име на салона</label><input id="salonName" className="field" required minLength={2} maxLength={80} value={f.salonName} onChange={set('salonName')} /></div>
                <div><label className="lbl" htmlFor="phone">Телефон на салона (по желание)</label><input id="phone" className="field" type="tel" value={f.phone} onChange={set('phone')} /></div>
              </>
            )}
            {mode === 'signup' && role === 'barber' && (
              <div><label className="lbl" htmlFor="joinCode">Код на салона</label><input id="joinCode" className="field mono" required maxLength={6} spellCheck={false} value={f.joinCode} onChange={(e) => setF({ ...f, joinCode: e.target.value.toUpperCase() })} /></div>
            )}

            <div>
              <label className="lbl" htmlFor="email">Имейл</label>
              <input id="email" className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={f.email} onChange={set('email')}
                onBlur={() => blur('email')} aria-invalid={clientSignup && !!fieldErr.email} aria-describedby={clientSignup && fieldErr.email ? 'email-error' : undefined} />
              {clientSignup && fieldErr.email && <p id="email-error" className="field-error" role="alert">{fieldErr.email}</p>}
            </div>
            <div>
              <label className="lbl" htmlFor="password">Парола{mode === 'signup' && ' (поне 10 знака)'}</label>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                <input id="password" className="field" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={mode === 'signup' ? 10 : undefined} value={f.password} onChange={set('password')}
                  onBlur={() => blur('password')} aria-invalid={clientSignup && !!fieldErr.password} aria-describedby={clientSignup && fieldErr.password ? 'password-error' : undefined} />
                <button type="button" className="btn secondary small" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? 'Скрий' : 'Покажи'}</button>
              </div>
              {clientSignup && fieldErr.password && <p id="password-error" className="field-error" role="alert">{fieldErr.password}</p>}
            </div>

            {error && <p className="notice danger" role="alert">{error}</p>}
            <button className="btn" disabled={busy || !supabase}>
              {busy ? 'Моля, изчакайте…' : mode === 'login' ? 'Вход' : role === 'owner' ? 'Създай салон' : role === 'barber' ? 'Изпрати заявка' : 'Регистрация'}
            </button>
            {mode === 'login' && role === 'barber' && (
              <p className="hint" style={{ margin: 0 }}>Забравена парола? Собственикът на салона може да ви даде нова.</p>
            )}
          </form>
        )}
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
