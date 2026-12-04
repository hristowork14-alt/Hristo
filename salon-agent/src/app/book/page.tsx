'use client';
// Client home: book a time (the chat already knows the client's name and phone), see and
// cancel upcoming bookings, open any salon they've chatted with, delete the account.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Arrow from '@/components/Arrow';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { accessToken, destination, fetchMe, type MeResponse } from '@/lib/where-next';

type ClientMe = Extract<MeResponse, { type: 'client' }>;
interface Booking { code: string; salon: string; slug: string; label: string; time: string; services: string; barber: string | null }

export default function BookPage() {
  const router = useRouter();
  const [me, setMe] = useState<ClientMe | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null); // null = still loading
  const [salons, setSalons] = useState<{ name: string; slug: string }[]>([]);
  const [note, setNote] = useState('');

  const auth = useCallback(async () => {
    const token = await accessToken();
    return token ? { authorization: `Bearer ${token}`, 'content-type': 'application/json' } : null;
  }, []);

  const loadBookings = useCallback(async () => {
    const h = await auth();
    if (!h) return;
    const d = await fetch('/api/me/bookings', { headers: h }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (d) {
      setBookings(d.bookings);
      setSalons(d.salons);
    } else {
      setBookings([]);
      setNote('Не успях да заредя часовете ви. Опреснете страницата.');
    }
  }, [auth]);

  useEffect(() => {
    accessToken().then(async (token) => {
      if (!token) return router.replace('/login?as=client');
      const m = await fetchMe(token);
      if (m?.type !== 'client') return router.replace(destination(m));
      setMe(m);
      loadBookings();
    });
  }, [router, loadBookings]);

  async function logout() {
    await supabaseBrowser()?.auth.signOut();
    router.replace('/');
  }

  async function cancel(b: Booking) {
    if (!confirm(`Да откажа ли часа в ${b.salon} — ${b.label}, ${b.time} ч.?`)) return;
    const h = await auth();
    const res = h ? await fetch('/api/me/bookings', { method: 'POST', headers: h, body: JSON.stringify({ action: 'cancel', code: b.code }) }).catch(() => null) : null;
    setNote(res?.ok ? `Часът ${b.code} е отказан.` : 'Не успях да откажа часа. Опитайте отново.');
    loadBookings();
  }

  async function deleteAccount() {
    if (!confirm('Да изтрия ли акаунта ви? Бъдещите ви часове ще бъдат отказани, а разговорите — изтрити.')) return;
    const h = await auth();
    const res = h ? await fetch('/api/me', { method: 'DELETE', headers: h }).catch(() => null) : null;
    if (!res?.ok) return setNote('Акаунтът не беше изтрит. Опитайте отново.');
    await supabaseBrowser()?.auth.signOut();
    router.replace('/');
  }

  if (!me) return <main className="book"><p className="hint">Зареждане…</p></main>;
  const first = me.name.split(' ')[0];
  const others = salons.filter((s) => s.slug !== me.salon?.slug);
  return (
    <main className="book">
      <div className="wordmark">
        <span>{me.salon?.name ?? 'SalonAgent'}</span>
        <button className="linkbtn" style={{ padding: 0 }} onClick={logout}>Изход</button>
      </div>
      <h1>Здравейте, {first}.</h1>
      <p className="salon">{me.salon ? me.salon.name : 'Отворете линка, който сте получили от салона.'}</p>

      {/* If the salon hasn't added services yet, the assistant itself says so and gives the salon's phone. */}
      {me.salon && (
        <>
          <Link href={`/s/${me.salon.slug}`} className="btn big-cta">
            Запази час <Arrow size={32} />
          </Link>
          <p className="hint" style={{ marginTop: 12 }}>Записвате се на името {me.name}, телефон {me.phone}.</p>
        </>
      )}
      {note && <p className="notice ok" role="status">{note}</p>}

      <h2>Моите часове</h2>
      {bookings === null ? (
        <p className="hint">Зареждане…</p>
      ) : bookings.length ? (
        <ul className="plain-list">
          {bookings.map((b) => (
            <li key={b.code}>
              <div>
                <b>{b.label}, {b.time} ч.</b>
                <div className="meta">{b.services}{b.barber ? ` · ${b.barber}` : ''} · {b.salon} · код {b.code}</div>
              </div>
              <button className="btn secondary small" onClick={() => cancel(b)}>Откажи</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Нямате предстоящи часове.</p>
      )}

      {others.length > 0 && (
        <>
          <h2>Други салони</h2>
          <ul className="plain-list">
            {others.map((s) => (
              <li key={s.slug}><Link href={`/s/${s.slug}`}>{s.name}</Link><Arrow /></li>
            ))}
          </ul>
        </>
      )}

      <div className="danger-zone">
        <button className="linkbtn" onClick={deleteAccount}>Изтрий акаунта ми</button>
      </div>
    </main>
  );
}
