'use client';
// The client's private chat with one salon. Needs a client login: every person has their own
// conversation (on any device), and the assistant already knows their name and phone.
import { useCallback, useEffect, useRef, useState } from 'react';
import { accessToken } from '@/lib/where-next';

type Line = { from: 'me' | 'agent'; text: string };

/** onAuthLost: the login expired or isn't a client account — the page shows the login again. */
export default function ChatBox({ salon, salonName, onBack, onAuthLost }: {
  salon: string; salonName?: string; onBack?: () => void; onAuthLost?: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const headers = useCallback(async (): Promise<Record<string, string> | null> => {
    const token = await accessToken();
    if (!token) {
      onAuthLost?.();
      return null;
    }
    return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  }, [onAuthLost]);

  useEffect(() => {
    (async () => {
      const h = await headers();
      if (!h) return;
      const res = await fetch(`/api/chat/history?salon=${encodeURIComponent(salon)}`, { headers: h }).catch(() => null);
      if (res?.status === 401 || res?.status === 403) return onAuthLost?.();
      const d = res?.ok ? await res.json().catch(() => null) : null;
      if (Array.isArray(d?.messages)) setLines(d.messages);
      setLoaded(true);
    })();
  }, [salon, headers, onAuthLost]);

  // Block body on purpose: effects must not return a value (scrollIntoView may return a Promise).
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [lines, busy]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const message = input.trim();
    if (!message || busy) return;
    const h = await headers();
    if (!h) return;
    setInput('');
    setLines((l) => [...l, { from: 'me', text: message }]);
    setBusy(true);
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: h, body: JSON.stringify({ message, salon }) });
      if (res.status === 401 || res.status === 403) return onAuthLost?.();
      const data = await res.json();
      setLines((l) => [...l, { from: 'agent', text: data.reply ?? 'Възникна грешка. Моля, опитайте отново.' }]);
    } catch {
      setLines((l) => [...l, { from: 'agent', text: 'Няма връзка. Моля, опитайте отново.' }]);
    } finally {
      setBusy(false);
    }
  }

  async function newChat() {
    if (!confirm('Да започнем ли нов разговор? Записаните ви часове остават.')) return;
    const h = await headers();
    if (!h) return;
    await fetch('/api/chat/new', { method: 'POST', headers: h, body: JSON.stringify({ salon }) }).catch(() => null);
    setLines([]);
  }

  return (
    <div className="chat">
      <div className="chat-head">
        {onBack && <button className="chat-back" onClick={onBack} aria-label="Назад">‹ Назад</button>}
        <div className="title">
          {salonName || 'Онлайн рецепция'}
          <div className="sub">Онлайн рецепция · отговаря веднага</div>
        </div>
        {lines.length > 0 && <button className="chat-new" onClick={newChat}>Нов разговор</button>}
      </div>
      <div className="chat-log" aria-live="polite">
        {loaded && lines.length === 0 && (
          <div className="bubble agent">Здравейте! Мога да ви кажа цени и свободни часове и да ви запиша. С какво да помогна?</div>
        )}
        {lines.map((l, i) => (
          <div key={i} className={`bubble ${l.from}`}>{l.text}</div>
        ))}
        {busy && <div className="typing">пише…</div>}
        <div ref={end} />
      </div>
      <form className="chat-form" onSubmit={send}>
        <input className="field" value={input} onChange={(e) => setInput(e.target.value)}
          placeholder="Напишете съобщение…" aria-label="Съобщение" maxLength={2000} />
        <button className="btn" disabled={busy || !input.trim()}>Изпрати</button>
      </form>
    </div>
  );
}
