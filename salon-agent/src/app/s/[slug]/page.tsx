'use client';
// /s/<salon> — the one link a salon shares (Instagram, Google Maps, QR code at the desk).
//  * not logged in      -> short client sign-up / login, then the chat;
//  * logged in client   -> their own private chat with this salon;
//  * owner / barber     -> a note: the chat is for clients (log out, or use a private window).
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import ChatBox from '@/components/ChatBox';
import ClientAuth from '@/components/ClientAuth';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { accessToken, fetchMe, type MeResponse } from '@/lib/where-next';

type View = 'loading' | 'missing' | 'auth' | 'chat' | 'staff';

export default function SalonLink() {
  const router = useRouter();
  const slug = String(useParams<{ slug: string }>().slug ?? '');
  const [view, setView] = useState<View>('loading');
  const [salonName, setSalonName] = useState('');
  const [me, setMe] = useState<MeResponse | null>(null);

  const decide = useCallback(async () => {
    const token = await accessToken();
    if (!token) return setView('auth');
    const m = await fetchMe(token);
    setMe(m);
    setView(m?.type === 'client' ? 'chat' : m ? 'staff' : 'auth');
  }, []);

  useEffect(() => {
    fetch(`/api/salon?salon=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.name) return setView('missing');
        setSalonName(d.name);
        document.title = `${d.name} · Запазете час`;
        return decide();
      })
      .catch(() => setView('missing'));
  }, [slug, decide]);

  async function logout() {
    await supabaseBrowser()?.auth.signOut();
    setMe(null);
    setView('auth');
  }
  const authLost = useCallback(() => setView('auth'), []);

  if (view === 'loading') return <main className="auth-wrap"><p className="hint">Зареждане…</p></main>;
  if (view === 'missing') {
    return (
      <main className="auth-wrap">
        <div className="wordmark"><Link href="/" style={{ textDecoration: 'none' }}>SalonAgent</Link></div>
        <h1>Няма такъв салон</h1>
        <p className="hint">Проверете линка, който сте получили от салона.</p>
      </main>
    );
  }
  if (view === 'chat') {
    return (
      <main className="chat-full">
        <ChatBox salon={slug} salonName={salonName} onBack={() => router.push('/book')} onAuthLost={authLost} />
      </main>
    );
  }
  return (
    <main className="auth-wrap">
      <div className="wordmark"><Link href="/" style={{ textDecoration: 'none' }}>SalonAgent</Link></div>
      {view === 'staff' ? (
        <div className="auth-card form-stack">
          <h1>Чатът е за клиенти</h1>
          <p>
            Влезли сте като {me?.type === 'owner' ? 'собственик' : 'служител'}
            {me && 'salon' in me && me.salon ? ` на „${me.salon.name}“` : ''}. Така всеки клиент има собствен, отделен разговор.
          </p>
          <p className="hint" style={{ margin: 0 }}>
            За да пробвате като клиент: излезте и си направете клиентски акаунт, или отворете линка в частен прозорец (Incognito).
          </p>
          <button className="btn" onClick={logout}>Изход и вход като клиент</button>
          <Link className="btn secondary" href="/dashboard">Към таблото</Link>
        </div>
      ) : (
        <ClientAuth salon={slug} salonName={salonName} onDone={decide} />
      )}
    </main>
  );
}
