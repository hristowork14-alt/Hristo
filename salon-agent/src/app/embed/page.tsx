'use client';
// /embed?salon=slug — what old copies of the website widget show in their iframe. The chat
// itself needs a client login, which doesn't work well inside another site's iframe, so this
// opens the salon's link in a new tab.
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function Embedded() {
  const salon = useSearchParams().get('salon') || 'demo-barber';
  const close = () => window.parent?.postMessage({ type: 'salonagent:close' }, '*');
  return (
    <div className="embed-open">
      <button className="embed-close" onClick={close} aria-label="Затвори">×</button>
      <p>Запазете час онлайн — регистрирате се веднъж и пишете на нашата онлайн рецепция.</p>
      <a className="btn big-cta" href={`/s/${encodeURIComponent(salon)}`} target="_blank" rel="noreferrer" onClick={close}>Запази час</a>
    </div>
  );
}

export default function EmbedPage() {
  return (
    <Suspense>
      <Embedded />
    </Suspense>
  );
}
