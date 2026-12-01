'use client';
// Client home: one thing to do — book a time. The chat already knows the client's name and phone.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Arrow from '@/components/Arrow';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { accessToken, destination, fetchMe, type MeResponse } from '@/lib/where-next';

type ClientMe = Extract<MeResponse, { type: 'client' }>;

export default function BookPage() {
  const router = useRouter();
  const [me, setMe] = useState<ClientMe | null>(null);

  useEffect(() => {
    accessToken().then(async (token) => {
      if (!token) return router.replace('/login?as=client');
      const m = await fetchMe(token);
      if (m?.type !== 'client') return router.replace(destination(m));
      setMe(m);
    });
  }, [router]);

  async function logout() {
    await supabaseBrowser()?.auth.signOut();
    router.replace('/');
  }

  if (!me) return <main className="book"><p className="hint">Зареждане…</p></main>;
  const first = me.name.split(' ')[0];
  return (
    <main className="book">
      <div className="wordmark">
        <span>{me.salon?.name ?? 'SalonAgent'}</span>
        <button className="linkbtn" style={{ padding: 0 }} onClick={logout}>Изход</button>
      </div>
      <h1>Здравейте, {first}.</h1>
      <p className="salon">{me.salon ? me.salon.name : 'Салонът не е намерен.'}</p>

      {me.salon?.ready ? (
        <>
          <Link href={`/chat?salon=${me.salon.slug}`} className="btn big-cta">
            Запази час <Arrow size={32} />
          </Link>
          <p className="hint" style={{ marginTop: 12 }}>Записвате се на името {me.name}, телефон {me.phone}.</p>
        </>
      ) : me.salon ? (
        <p className="notice warn">
          „{me.salon.name}“ все още подготвя онлайн записването.{me.salon.phone ? ` Обадете се на ${me.salon.phone}.` : ''}
        </p>
      ) : null}
    </main>
  );
}
