'use client';
// /chat?salon=slug — the salon's chat on the whole screen (from the home page button, or a
// link in Instagram / Facebook / Google Maps).
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import ChatBox from '@/components/ChatBox';

function FullChat() {
  const router = useRouter();
  const salon = useSearchParams().get('salon') || 'demo-barber';
  // Back to where the visitor came from; to the home page when opened directly.
  const back = () => (window.history.length > 1 ? router.back() : router.push('/'));
  return (
    <main className="chat-full">
      <ChatBox salon={salon} onBack={back} />
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense>
      <FullChat />
    </Suspense>
  );
}
