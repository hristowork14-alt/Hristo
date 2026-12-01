'use client';
// /chat?salon=slug — the salon's chat on the whole screen (from the home page button, or a
// link in Instagram / Facebook / Google Maps).
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { accessToken } from '@/lib/where-next';
import ChatBox from '@/components/ChatBox';

function FullChat() {
  const router = useRouter();
  const salon = useSearchParams().get('salon') || 'demo-barber';
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    accessToken().then((t) => setLoggedIn(!!t));
  }, []);
  // Logged-in clients go back to their booking page; others to where they came from.
  const back = () => (loggedIn ? router.push('/book') : window.history.length > 1 ? router.back() : router.push('/'));
  return (
    <main className="chat-full">
      <ChatBox salon={salon} onBack={back} useAccount />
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
