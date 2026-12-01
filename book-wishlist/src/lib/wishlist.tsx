// Wishlist state shared by the list page and the search page (to show "In your list").
// Reads, reorders, "bought" and deletes go straight to Supabase (RLS limits them to the user's own
// rows). Adding only happens through the add-book function.

import type { WishlistBook } from '@shared/types';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { requireSupabase } from './supabase';

type Status = 'loading' | 'ready' | 'error';

interface Wishlist {
  status: Status;
  books: WishlistBook[];
  toBuy: WishlistBook[];
  bought: WishlistBook[];
  urls: Set<string>;
  reload: () => Promise<void>;
  addLocal: (book: WishlistBook) => void;
  setBought: (id: string, bought: boolean) => Promise<void>;
  move: (id: string, overId: string) => Promise<void>;
  hide: (id: string) => void;
  unhide: (id: string) => void;
  remove: (id: string) => Promise<void>;
}

const WishlistContext = createContext<Wishlist | null>(null);

async function fetchBooks(): Promise<WishlistBook[] | null> {
  const { data, error } = await requireSupabase().from('wishlist_books').select('*').order('position', { ascending: true });
  return error ? null : (data as WishlistBook[]);
}

const byPosition = (a: WishlistBook, b: WishlistBook) => a.position - b.position || b.created_at.localeCompare(a.created_at);

export function WishlistProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [books, setBooks] = useState<WishlistBook[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const apply = useCallback((rows: WishlistBook[] | null) => {
    if (rows) setBooks(rows);
    setStatus(rows ? 'ready' : 'error');
  }, []);

  const reload = useCallback(async () => {
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    apply(await fetchBooks());
  }, [apply]);

  // The provider is keyed by user id in <App>, so a different user always starts from empty state.
  useEffect(() => {
    let cancelled = false;
    fetchBooks().then((rows) => {
      if (!cancelled) apply(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, apply]);

  const update = useCallback(
    async (id: string, patch: Partial<Pick<WishlistBook, 'position' | 'bought_at'>>) => {
      const before = books;
      setBooks((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b)));
      const { error } = await requireSupabase().from('wishlist_books').update(patch).eq('id', id);
      if (error) {
        setBooks(before);
        throw error;
      }
    },
    [books],
  );

  const value = useMemo<Wishlist>(() => {
    const visible = books.filter((b) => !hidden.has(b.id));
    const toBuy = visible.filter((b) => !b.bought_at).sort(byPosition);
    const bought = visible.filter((b) => b.bought_at).sort((a, b) => b.bought_at!.localeCompare(a.bought_at!));
    return {
      status,
      books,
      toBuy,
      bought,
      urls: new Set(books.map((b) => b.buy_url)),
      reload,
      addLocal: (book) => setBooks((list) => (list.some((b) => b.id === book.id) ? list : [...list, book])),
      setBought: async (id, isBought) => {
        // A book moved back from "Bought" goes to the top of the list.
        const top = Math.min(0, ...toBuy.map((b) => b.position));
        await update(id, isBought ? { bought_at: new Date().toISOString() } : { bought_at: null, position: top - 1 });
      },
      move: async (id, overId) => {
        const from = toBuy.findIndex((b) => b.id === id);
        const to = toBuy.findIndex((b) => b.id === overId);
        if (from < 0 || to < 0 || from === to) return;
        const rest = toBuy.filter((b) => b.id !== id);
        const before = rest[to - 1];
        const after = rest[to];
        // Fractional position between the new neighbours: only the moved row is written.
        const position =
          before && after ? (before.position + after.position) / 2 : before ? before.position + 1 : after ? after.position - 1 : 0;
        await update(id, { position });
      },
      hide: (id) => setHidden((h) => new Set(h).add(id)),
      unhide: (id) =>
        setHidden((h) => {
          const next = new Set(h);
          next.delete(id);
          return next;
        }),
      remove: async (id) => {
        const { error } = await requireSupabase().from('wishlist_books').delete().eq('id', id);
        if (error) throw error;
        setBooks((list) => list.filter((b) => b.id !== id));
        setHidden((h) => {
          const next = new Set(h);
          next.delete(id);
          return next;
        });
      },
    };
  }, [books, hidden, status, reload, update]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): Wishlist {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
