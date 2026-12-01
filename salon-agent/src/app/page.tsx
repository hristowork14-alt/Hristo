// Demo home page: a pretend salon website. The big button opens the salon's chat full screen.
import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '32px 16px 96px' }}>
      <p className="hint" style={{ margin: 0 }}>Демо сайт на салон</p>
      <h1 style={{ fontSize: 32, lineHeight: 1.15, margin: '6px 0 12px' }}>Барбър Студио Витоша</h1>
      <p style={{ maxWidth: 520 }}>
        Класическо подстригване, брада и бръснене с горещ пешкир в центъра на София. Запазете час по всяко време — онлайн
        рецепцията отговаря веднага, на български и английски.
      </p>

      <Link href="/chat?salon=demo-barber" className="btn big-cta">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
        </svg>
        Запази час онлайн
      </Link>
      <p className="hint" style={{ textAlign: 'center', marginTop: 8 }}>Отговаря веднага, 24/7 — на български и английски</p>
    </main>
  );
}
