'use client';
// Dashboard shell: checks the login, finds the user's role, then shows that role's tabs.
// The tab bar sits at the top (the bottom-right corner is taken by the host's badge).
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Conversations from '@/components/dashboard/Conversations';
import Services from '@/components/dashboard/Services';
import Settings, { PasswordChange } from '@/components/dashboard/Settings';
import Today from '@/components/dashboard/Today';
import { ownerApi } from '@/components/dashboard/api';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { fetchMe } from '@/lib/where-next';

const TABS = [
  { id: 'today', label: 'Часове', icon: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
  { id: 'chats', label: 'Разговори', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z' },
  { id: 'services', label: 'Услуги', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'settings', label: 'Салон', icon: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z' },
  { id: 'account', label: 'Акаунт', icon: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z' },
] as const;
// Owners manage everything; staff see bookings and chats (and can change their password).
const TABS_FOR = { owner: ['today', 'chats', 'services', 'settings'], staff: ['today', 'chats', 'account'] } as const;
type TabId = (typeof TABS)[number]['id'];

export default function Dashboard() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [salonName, setSalonName] = useState('');
  const [problem, setProblem] = useState('');
  // Logged in, but not (yet) allowed into a salon.
  const [blocked, setBlocked] = useState<{ kind: 'pending'; salon: string } | { kind: 'nosalon' } | null>(null);
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<TabId>('today');
  // Unknown until the server answers: no tabs are shown before that.
  const [role, setRole] = useState<'owner' | 'staff' | null>(null);
  const [me, setMe] = useState('');

  useEffect(() => {
    const supabase = supabaseBrowser();
    if (!supabase) return router.replace('/');
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace('/');
      else setToken(data.session.access_token);
    });
    // Keep the token fresh (Supabase refreshes it in the background).
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) setToken(session.access_token);
      else router.replace('/');
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!token) return;
    ownerApi<{ salon: { name: string }; me: { role: 'owner' | 'staff'; email: string } }>(token, 'overview')
      .then((d) => {
        setSalonName(d.salon.name);
        setRole(d.me.role);
        // First tab: ?tab=… if this role has it; otherwise owners start on the services table.
        const wanted = new URLSearchParams(window.location.search).get('tab');
        const allowed = TABS_FOR[d.me.role] as readonly string[];
        setTab((wanted && allowed.includes(wanted) ? wanted : d.me.role === 'owner' ? 'services' : 'today') as TabId);
        setMe(d.me.email);
      })
      .catch((e) => {
        const err = e.data?.error;
        if (err === 'pending_approval') setBlocked({ kind: 'pending', salon: e.data.salon });
        else if (err === 'no_salon_for_this_account') {
          // A client account belongs on the booking page, not here.
          fetchMe(token).then((m) => (m?.type === 'client' ? router.replace('/book') : setBlocked({ kind: 'nosalon' })));
        }
        else setProblem('Не успяхме да заредим таблото. Опитайте да презаредите страницата.');
      });
  }, [token, reload]);

  async function logout() {
    await supabaseBrowser()?.auth.signOut();
    router.replace('/');
  }

  if (!token) return <main className="auth-wrap"><p className="hint">Зареждане…</p></main>;

  return (
    <div className="dash">
      <div className="dash-head">
      <header className="topbar">
        <div className="topbar-title">
          {salonName || 'SalonAgent'}
          {me && <div className="topbar-sub">{me} · {role === 'owner' ? 'собственик' : 'служител'}</div>}
        </div>
        <button className="btn secondary small" onClick={logout}>Изход</button>
      </header>
      <nav className="tabbar" aria-label="Раздели">
        {role && TABS.filter((t) => (TABS_FOR[role] as readonly string[]).includes(t.id)).map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      </div>
      <main className="dash-main">
        {problem ? <p className="notice danger">{problem}</p> : blocked ? (
          <NoAccess token={token} blocked={blocked} onRetry={() => { setBlocked(null); setReload((n) => n + 1); }} />
        ) : !role ? <p className="hint">Зареждане…</p> : (
          <>
            {tab === 'today' && <Today token={token} onGoTo={setTab} />}
            {tab === 'chats' && <Conversations token={token} isOwner={role === 'owner'} />}
            {tab === 'services' && role === 'owner' && <Services token={token} salonName={salonName} />}
            {tab === 'settings' && role === 'owner' && <Settings token={token} salonName={salonName} onSaved={setSalonName} />}
            {tab === 'account' && <PasswordChange />}
          </>
        )}
      </main>
    </div>
  );
}

/** Shown to a logged-in user who is waiting for approval, or who belongs to no salon yet. */
function NoAccess({ token, blocked, onRetry }: {
  token: string;
  blocked: { kind: 'pending'; salon: string } | { kind: 'nosalon' };
  onRetry: () => void;
}) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    try {
      const d = await ownerApi<{ salonName: string }>(token, 'join', { method: 'POST', body: { joinCode: code.trim().toUpperCase() } });
      setMsg({ kind: 'ok', text: `Заявката до „${d.salonName}“ е изпратена.` });
      onRetry();
    } catch {
      setMsg({ kind: 'danger', text: 'Няма салон с този код. Проверете го при собственика.' });
    }
  }

  if (blocked.kind === 'pending') {
    return (
      <div className="card form-stack">
        <h2 style={{ margin: 0, fontSize: 20 }}>Чакате одобрение</h2>
        <p style={{ margin: 0 }}>Заявката ви до <b>{blocked.salon}</b> е изпратена. Щом собственикът я одобри (Салон → Екип), ще виждате часовете и разговорите.</p>
        <button className="btn" onClick={onRetry}>Провери отново</button>
      </div>
    );
  }
  return (
    <div className="card form-stack">
      <h2 style={{ margin: 0, fontSize: 20 }}>Още нямате салон</h2>
      <form onSubmit={join} className="form-stack">
        <label className="lbl" htmlFor="code" style={{ margin: 0 }}>Работите в салон? Въведете кода от собственика:</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="code" className="field mono" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7M2QX" />
          <button className="btn">Изпрати</button>
        </div>
      </form>
      {msg && <p className={`notice ${msg.kind}`} style={{ margin: 0 }}>{msg.text}</p>}
      <p className="hint" style={{ margin: 0 }}>Собственик сте? Излезте и изберете „Собственик“ → „Регистрация“ (с друг имейл).</p>
    </div>
  );
}
