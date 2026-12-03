'use client';
// /chat?salon=slug — the old chat link. Every salon link now goes through /s/<salon>
// (client login first, then a private chat), so old links in Instagram etc. keep working.
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

function Redirect() {
  const router = useRouter();
  const salon = useSearchParams().get('salon') || 'demo-barber';
  useEffect(() => router.replace(`/s/${encodeURIComponent(salon)}`), [router, salon]);
  return <main className="auth-wrap"><p className="hint">Зареждане…</p></main>;
}

export default function ChatPage() {
  return (
    <Suspense>
      <Redirect />
    </Suspense>
  );
}
