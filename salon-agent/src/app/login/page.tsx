'use client';
// Login and sign-up.
//  Вход        — email + password (Supabase Auth).
//  Нов акаунт  — "Имам салон": creates a login + a new salon, then logs straight in.
//                "Работя в салон": creates a login + a join request; the owner approves it.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';

type Mode = 'login' | 'signup';
type Kind = 'owner' | 'staff';

const SIGNUP_ERRORS: Record<string, string> = {
  email_taken: 'Този имейл вече има акаунт. Влезте от „Вход“ (ако работите в салон, след вход можете да поискате достъп с кода).',
  password_too_short: 'Паролата трябва да е поне 10 знака.',
  bad_join_code: 'Няма салон с този код. Проверете го при собственика.',
  too_many_attempts: 'Твърде много опити от тази връзка. Опитайте пак след час.',
  too_many_pending: 'Този салон има много чакащи заявки. Помолете собственика да ги прегледа.',
  invalid_request: 'Проверете полетата — нещо липсва или е невалидно.',
};

export default function LoginPage() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [mode, setMode] = useState<Mode>('login');
  const [kind, setKind] = useState<Kind>('owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [salonName, setSalonName] = useState('');
  const [phone, setPhone] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(''); // success message for a staff join request
  const [busy, setBusy] = useState(false);

  async function signIn(mail: string, pw: string) {
    let { error } = await supabase!.auth.signInWithPassword({ email: mail, password: pw });
    // Copy-pasted passwords often carry a space at the start or end: try once without it.
    if (error && pw !== pw.trim()) ({ error } = await supabase!.auth.signInWithPassword({ email: mail, password: pw.trim() }));
    return error;
  }

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const err = await signIn(email.trim().toLowerCase(), password);
    setBusy(false);
    if (!err) return router.replace('/dashboard');
    if (err.code === 'invalid_credentials' || /invalid login/i.test(err.message)) {
      setError('Грешен имейл или парола. Натиснете „Покажи“, за да видите какво сте написали. Нямате акаунт? Вижте „Нов акаунт“.');
    } else if (err.status === 429) {
      setError('Твърде много опити. Изчакайте минута и опитайте пак.');
    } else {
      setError('Няма връзка със сървъра за вход. Опитайте отново след малко.');
    }
  }

  async function submitSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const mail = email.trim().toLowerCase();
    const body = kind === 'owner'
      ? { kind, email: mail, password, salonName: salonName.trim(), phone: phone.trim() }
      : { kind, email: mail, password, joinCode: joinCode.trim().toUpperCase() };
    const res = await fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setBusy(false);
      return setError(SIGNUP_ERRORS[data.error] ?? 'Нещо се обърка. Опитайте отново.');
    }
    if (kind === 'owner') {
      const err = await signIn(mail, password);
      setBusy(false);
      if (!err) return router.replace('/dashboard');
      return setError('Акаунтът е създаден, но входът не стана. Опитайте от „Вход“.');
    }
    setBusy(false);
    setDone(`Заявката до „${data.salonName}“ е изпратена. Когато собственикът я одобри, влезте с имейла и паролата си.`);
  }

  const passwordField = (autoComplete: string) => (
    <>
      <label className="lbl" htmlFor="password" style={{ marginTop: 12 }}>
        Парола{mode === 'signup' && ' (поне 10 знака)'}
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input id="password" className="field" type={show ? 'text' : 'password'} autoComplete={autoComplete}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={mode === 'signup' ? 10 : undefined}
          value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="button" className="btn secondary" onClick={() => setShow((s) => !s)} aria-pressed={show}>
          {show ? 'Скрий' : 'Покажи'}
        </button>
      </div>
    </>
  );

  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <div className="seg" role="tablist" aria-label="Вход или нов акаунт">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); }}>Вход</button>
          <button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setError(''); setDone(''); }}>Нов акаунт</button>
        </div>
        {!supabase && <p className="notice warn">Входът не е настроен (липсват NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).</p>}

        {mode === 'login' ? (
          <form onSubmit={submitLogin}>
            <h1>Вход</h1>
            <p className="hint">Табло на салона — часове, разговори, цени</p>
            <label className="lbl" htmlFor="email">Имейл</label>
            <input id="email" className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
              required value={email} onChange={(e) => setEmail(e.target.value)} />
            {passwordField('current-password')}
            {error && <p className="notice danger" role="alert">{error}</p>}
            <button className="btn" style={{ width: '100%', marginTop: 16 }} disabled={busy || !supabase}>{busy ? 'Влизане…' : 'Вход'}</button>
            <p className="hint" style={{ marginTop: 12 }}>Забравена парола? Служителите — помолете собственика за нова (Салон → Екип).</p>
          </form>
        ) : done ? (
          <div>
            <h1>Почти готово</h1>
            <p className="notice ok" role="status">{done}</p>
            <button className="btn" style={{ width: '100%' }} onClick={() => { setMode('login'); setDone(''); }}>Към вход</button>
          </div>
        ) : (
          <form onSubmit={submitSignup}>
            <h1>Нов акаунт</h1>
            <div className="choice" role="radiogroup" aria-label="Тип акаунт">
              <label className={kind === 'owner' ? 'on' : ''}>
                <input type="radio" name="kind" checked={kind === 'owner'} onChange={() => setKind('owner')} />
                <span><b>Имам салон</b><br /><span className="hint">Създайте нов салон и онлайн рецепция</span></span>
              </label>
              <label className={kind === 'staff' ? 'on' : ''}>
                <input type="radio" name="kind" checked={kind === 'staff'} onChange={() => setKind('staff')} />
                <span><b>Работя в салон</b><br /><span className="hint">Присъединете се с кода от собственика</span></span>
              </label>
            </div>

            {kind === 'owner' ? (
              <>
                <label className="lbl" htmlFor="salonName">Име на салона</label>
                <input id="salonName" className="field" required minLength={2} maxLength={80} value={salonName} onChange={(e) => setSalonName(e.target.value)} />
                <label className="lbl" htmlFor="phone" style={{ marginTop: 12 }}>Телефон на салона (по желание)</label>
                <input id="phone" className="field" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </>
            ) : (
              <>
                <label className="lbl" htmlFor="joinCode">Код на салона (6 знака, от собственика)</label>
                <input id="joinCode" className="field mono" required autoCapitalize="characters" spellCheck={false} maxLength={6}
                  value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="напр. K7M2QX" />
              </>
            )}

            <label className="lbl" htmlFor="email" style={{ marginTop: 12 }}>Вашият имейл</label>
            <input id="email" className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
              required value={email} onChange={(e) => setEmail(e.target.value)} />
            {passwordField('new-password')}
            {error && <p className="notice danger" role="alert">{error}</p>}
            <button className="btn" style={{ width: '100%', marginTop: 16 }} disabled={busy || !supabase}>
              {busy ? 'Създаване…' : kind === 'owner' ? 'Създай салон' : 'Изпрати заявка'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
