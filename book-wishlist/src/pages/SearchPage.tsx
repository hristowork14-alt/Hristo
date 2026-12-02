import { Check, Loader2, Plus, Search, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { formatPrice } from '@shared/price';
import { SHOP_NAMES, type SearchResponse, type SignedBookResult } from '@shared/types';
import { Cover } from '@/components/Cover';
import { useT } from '@/i18n/i18n';
import { ApiError, addBook, searchBooks } from '@/lib/api';
import type { MessageKey } from '@/i18n/messages';
import { useAuth } from '@/lib/auth';
import { useWishlist } from '@/lib/wishlist';

const errorKey: Record<string, MessageKey> = {
  rate_limited: 'rateLimited',
  not_configured: 'notConfigured',
  unauthorized: 'sessionExpired',
  result_expired: 'addExpired',
};

export function SearchPage() {
  const { t } = useT();
  const { signOut } = useAuth();
  const [query, setQuery] = useState('');
  const [searchState, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'loading' }
    | { kind: 'done'; q: string; data: SearchResponse; page: number }
    | { kind: 'error'; key: MessageKey }
  >({ kind: 'idle' });
  const [loadingMore, setLoadingMore] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = query.trim();
  // Fewer than 2 characters: nothing to show (derived, not stored).
  const state = trimmed.length < 2 ? ({ kind: 'idle' } as const) : searchState;

  useEffect(() => inputRef.current?.focus(), []);

  useEffect(() => {
    const q = trimmed;
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState({ kind: 'loading' });
      try {
        const data = await searchBooks(q, 0, controller.signal);
        setState({ kind: 'done', q, data, page: 0 });
      } catch (error) {
        if (controller.signal.aborted) return;
        const code = error instanceof ApiError ? error.code : '';
        if (code === 'unauthorized') void signOut();
        setState({ kind: 'error', key: errorKey[code] ?? 'searchError' });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // "Show more": fetch the next page and append it (skipping anything already shown).
  async function loadMore() {
    if (searchState.kind !== 'done' || loadingMore) return;
    const { q, page } = searchState;
    setLoadingMore(true);
    try {
      const next = await searchBooks(q, page + 1);
      setState((current) => {
        if (current.kind !== 'done' || current.q !== q) return current;
        const shown = new Set(current.data.results.map((r) => r.url));
        const results = [...current.data.results, ...next.results.filter((r) => !shown.has(r.url))];
        return { kind: 'done', q, page: page + 1, data: { ...next, results, hasMore: next.hasMore } };
      });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      if (code === 'unauthorized') void signOut();
      toast.error(t(errorKey[code] ?? 'searchError'));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <h1 className="sr-only">{t('searchTitle')}</h1>
      <form onSubmit={(e) => e.preventDefault()} role="search" className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchTitle')}
          maxLength={100}
          enterKeyHint="search"
          className="w-full rounded-lg border border-line bg-card py-3 pr-10 pl-11 text-base shadow-sm outline-none placeholder:text-muted/70 focus:border-accent"
        />
        {state.kind === 'loading' && (
          <Loader2 className="absolute top-1/2 right-3.5 h-5 w-5 -translate-y-1/2 animate-spin text-muted" aria-label={t('searching')} />
        )}
      </form>
      <p className="mt-2 text-sm text-muted">{t('searchHint')}</p>

      <div className="mt-6" aria-live="polite">
        {state.kind === 'error' && <Notice>{t(state.key)}</Notice>}
        {state.kind === 'done' && (
          <>
            {state.data.failedShops.map((shop) => (
              <Notice key={shop}>{t('shopDown', { shop: SHOP_NAMES[shop] })}</Notice>
            ))}
            {state.data.results.length === 0 && state.data.failedShops.length === 0 && (
              <p className="py-10 text-center text-muted">{t('noResults', { q: state.q })}</p>
            )}
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4">
              {state.data.results.map((result) => (
                <ResultCard key={result.url} result={result} />
              ))}
            </ul>
            {state.data.hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-md border border-line bg-card px-5 py-2.5 text-sm font-medium shadow-sm hover:bg-accent-soft disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  {loadingMore ? t('searching') : t('showMore')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <p role="alert" className="mb-4 flex items-start gap-2 rounded-md bg-warn-soft px-3 py-2.5 text-sm">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

function ResultCard({ result }: { result: SignedBookResult }) {
  const { t, lang } = useT();
  const { signOut } = useAuth();
  const wishlist = useWishlist();
  const [adding, setAdding] = useState(false);
  const inList = wishlist.urls.has(result.url);
  const price = formatPrice(result.priceCents, result.currency, lang);

  async function add() {
    setAdding(true);
    try {
      const { book } = await addBook(result);
      wishlist.addLocal(book);
      toast.success(t('added', { title: result.title }));
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      if (code === 'already_in_wishlist') {
        await wishlist.reload();
      } else {
        toast.error(t(errorKey[code] ?? 'addFailed'));
        if (code === 'unauthorized') void signOut();
      }
    } finally {
      setAdding(false);
    }
  }

  return (
    <li className="flex flex-col">
      <a href={result.url} target="_blank" rel="noopener noreferrer" className="group block">
        <Cover src={result.coverUrl} title={result.title} className="w-full transition-transform group-hover:-translate-y-0.5" />
        <h2 className="mt-2.5 line-clamp-3 font-serif text-[15px] leading-snug font-medium group-hover:underline">{result.title}</h2>
      </a>
      <p className="mt-0.5 line-clamp-1 text-sm text-muted">{result.author ?? t('noAuthor')}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <span className="text-sm font-semibold tabular-nums">{price}</span>
        <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent">{SHOP_NAMES[result.shop]}</span>
      </div>
      {inList ? (
        <span className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-ok-soft px-3 py-2 text-sm font-medium text-ok">
          <Check className="h-4 w-4" aria-hidden />
          {t('inWishlist')}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void add()}
          disabled={adding}
          className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
        >
          {adding ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          {adding ? t('adding') : t('add')}
        </button>
      )}
    </li>
  );
}
