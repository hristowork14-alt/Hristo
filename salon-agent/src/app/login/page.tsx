'use client';
// Staff and owner login (Supabase Auth, email + password).
// There is no self-signup on purpose: the owner creates staff logins in the dashboard
// (Салон → Екип), so nobody depends on confirmation emails.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const supabase = supabaseBrowser();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    let { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    // Copy-pasted passwords often carry a space at the start or end: try once without it.
    if (error && password !== password.trim()) {
      ({ error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: password.trim() }));
    }
    setBusy(false);
    if (!error) return router.replace('/dashboard');
    if (error.code === 'invalid_credentials' || /invalid login/i.test(error.message)) {
      setError('Грешен имейл или парола. Проверете малките и главните букви — най-лесно е да натиснете „Покажи“ и да сравните.');
    } else if (error.code === 'email_not_confirmed') {
      setError('Имейлът още не е потвърден. Помолете собственика да ви добави отново от „Екип“.');
    } else if (error.status === 429) {
      setError('Твърде много опити. Изчакайте минута и опитайте пак.');
    } else {
      setError('Няма връзка със сървъра за вход. Опитайте отново след малко.');
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <h1>Вход за екипа</h1>
        <p className="hint">Табло на салона — часове, разговори, цени</p>
        {!supabase && <p className="notice warn">Входът не е настроен (липсват NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).</p>}

        <label className="lbl" htmlFor="email">Имейл</label>
        <input id="email" className="field" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
          required value={email} onChange={(e) => setEmail(e.target.value)} />

        <label className="lbl" htmlFor="password" style={{ marginTop: 12 }}>Парола</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="password" className="field" type={show ? 'text' : 'password'} autoComplete="current-password"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="btn secondary" onClick={() => setShow((s) => !s)} aria-pressed={show}>
            {show ? 'Скрий' : 'Покажи'}
          </button>
        </div>

        {error && <p className="notice danger" role="alert">{error}</p>}
        <button className="btn" style={{ width: '100%', marginTop: 16 }} disabled={busy || !supabase}>{busy ? 'Влизане…' : 'Вход'}</button>

        <button type="button" className="linkbtn" style={{ marginTop: 8 }} onClick={() => setHelp((h) => !h)}>
          Нямате акаунт или забравихте паролата?
        </button>
        {help && (
          <div className="hint" style={{ lineHeight: 1.5 }}>
            <p style={{ margin: '4px 0' }}>
              <b>Служители:</b> акаунтите се създават от собственика в таблото: <b>Салон → Екип → Добави</b>. Там той получава
              временна парола за вас и може да я нулира, ако я забравите.
            </p>
            <p style={{ margin: '4px 0' }}>
              <b>Собственик:</b> след вход сменете временната парола от <b>Салон → Вход</b>.
            </p>
          </div>
        )}
      </form>
    </main>
  );
}
