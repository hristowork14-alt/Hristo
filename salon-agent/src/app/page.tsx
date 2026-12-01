'use client';
// Start screen: choose who you are — client, salon owner or barber.
// Logged-in people are sent straight to their place.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Arrow from '@/components/Arrow';
import { accessToken, destination, fetchMe } from '@/lib/where-next';

const ROLES = [
  { as: 'client', title: 'Клиент', sub: 'Запазете час онлайн' },
  { as: 'owner', title: 'Собственик', sub: 'Услуги, цени, работно време и екип' },
  { as: 'barber', title: 'Бръснар', sub: 'Часовете и разговорите в салона' },
];

export default function Start() {
  const router = useRouter();
  useEffect(() => {
    accessToken().then(async (token) => {
      if (token) router.replace(destination(await fetchMe(token)));
    });
  }, [router]);

  return (
    <main className="start">
      <div className="wordmark"><span>SalonAgent</span></div>
      <h1>Запазете час. Управлявайте салона.</h1>
      <p className="lede">Онлайн рецепция за бръснарници: отговаря веднага, на български и английски, и записва часове директно в графика.</p>
      <nav aria-label="Изберете кой сте">
        <ol className="index">
          {ROLES.map((r, i) => (
            <li key={r.as}>
              <Link href={`/login?as=${r.as}`} className="index-row">
                <span className="no">{String(i + 1).padStart(2, '0')}</span>
                <span className="title">{r.title}<span className="sub">{r.sub}</span></span>
                <span className="arrow"><Arrow /></span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </main>
  );
}
