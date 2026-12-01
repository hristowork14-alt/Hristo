import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { BookPlus, Check, ChevronDown, ExternalLink, GripVertical, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { formatPrice } from '@shared/price';
import { SHOP_NAMES, type WishlistBook } from '@shared/types';
import { Cover } from '@/components/Cover';
import { useT } from '@/i18n/i18n';
import { cn } from '@/lib/cn';
import { useWishlist } from '@/lib/wishlist';

export function WishlistPage() {
  const { t } = useT();
  const wishlist = useWishlist();
  const [showBought, setShowBought] = useState(true);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (wishlist.status === 'loading') {
    return <Loader2 className="mx-auto mt-16 h-6 w-6 animate-spin text-muted" aria-label="…" />;
  }
  if (wishlist.status === 'error') {
    return (
      <div className="mt-16 text-center">
        <p className="text-muted">{t('loadError')}</p>
        <button
          type="button"
          onClick={() => void wishlist.reload()}
          className="mt-3 rounded-md border border-line px-3 py-2 text-sm hover:bg-accent-soft"
        >
          {t('retry')}
        </button>
      </div>
    );
  }

  function onDragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    wishlist.move(String(event.active.id), String(event.over.id)).catch(() => toast.error(t('saveError')));
  }

  const { toBuy, bought } = wishlist;

  return (
    <div>
      <section aria-labelledby="to-buy">
        <SectionTitle id="to-buy" title={t('toBuy')} count={toBuy.length} />
        {toBuy.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
            <BookPlus className="mx-auto h-8 w-8 text-accent" aria-hidden />
            <h2 className="mt-3 font-serif text-xl font-semibold">{t('emptyTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('emptyText')}</p>
            <Link
              to="/search"
              className="mt-5 inline-flex rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink hover:opacity-90"
            >
              {t('emptyCta')}
            </Link>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={toBuy.map((b) => b.id)} strategy={verticalListSortingStrategy}>
              <ul className="divide-y divide-line rounded-lg border border-line bg-card shadow-sm">
                {toBuy.map((book) => (
                  <SortableBook key={book.id} book={book} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </section>

      {bought.length > 0 && (
        <section aria-labelledby="bought" className="mt-10">
          <button
            type="button"
            onClick={() => setShowBought((v) => !v)}
            aria-expanded={showBought}
            className="flex w-full items-center justify-between text-left"
          >
            <SectionTitle id="bought" title={t('bought')} count={bought.length} />
            <ChevronDown className={cn('mb-3 h-5 w-5 text-muted transition-transform', !showBought && '-rotate-90')} aria-hidden />
          </button>
          {showBought && (
            <ul className="divide-y divide-line rounded-lg border border-line bg-card/60">
              {bought.map((book) => (
                <li key={book.id}>
                  <BookRow book={book} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function SectionTitle({ id, title, count }: { id: string; title: string; count: number }) {
  const { t } = useT();
  return (
    <h2 id={id} className="mb-3 flex items-baseline gap-2 font-serif text-lg font-semibold">
      {title}
      <span className="font-sans text-sm font-normal text-muted">{t('count', { n: count })}</span>
    </h2>
  );
}

function SortableBook({ book }: { book: WishlistBook }) {
  const { t } = useT();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: book.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative bg-card first:rounded-t-lg last:rounded-b-lg', isDragging && 'z-10 shadow-lg ring-1 ring-accent')}
    >
      <BookRow
        book={book}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={t('dragHandle', { title: book.title })}
            className="flex h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center self-center rounded text-muted hover:bg-accent-soft hover:text-ink active:cursor-grabbing"
          >
            <GripVertical className="h-5 w-5" aria-hidden />
          </button>
        }
      />
    </li>
  );
}

function BookRow({ book, handle }: { book: WishlistBook; handle?: React.ReactNode }) {
  const { t, lang, formatDate } = useT();
  const wishlist = useWishlist();
  const [busy, setBusy] = useState(false);
  const removeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const price = formatPrice(book.price_cents, book.currency, lang);
  const isBought = Boolean(book.bought_at);

  async function toggleBought() {
    setBusy(true);
    try {
      await wishlist.setBought(book.id, !isBought);
    } catch {
      toast.error(t('saveError'));
    } finally {
      setBusy(false);
    }
  }

  // Remove with undo: hide now, delete after the toast closes unless "Undo" was pressed.
  function remove() {
    wishlist.hide(book.id);
    const commit = () => {
      if (!removeTimer.current) return;
      clearTimeout(removeTimer.current);
      removeTimer.current = null;
      wishlist.remove(book.id).catch(() => {
        wishlist.unhide(book.id);
        toast.error(t('saveError'));
      });
    };
    removeTimer.current = setTimeout(commit, 5500);
    toast(t('removed', { title: book.title }), {
      duration: 5000,
      action: {
        label: t('undo'),
        onClick: () => {
          if (removeTimer.current) clearTimeout(removeTimer.current);
          removeTimer.current = null;
          wishlist.unhide(book.id);
        },
      },
      onAutoClose: commit,
    });
  }

  return (
    <div className={cn('flex gap-3 py-3 pr-3 sm:gap-4', handle ? 'pl-1.5' : 'pl-3')}>
      {handle}
      <a href={book.buy_url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden className="shrink-0">
        <Cover src={book.cover_url} title={book.title} className={cn('w-16 sm:w-[72px]', isBought && 'opacity-60 grayscale-[40%]')} />
      </a>
      <div className="flex min-w-0 flex-1 flex-col">
        <a href={book.buy_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
          <h3 className={cn('line-clamp-2 font-serif text-base leading-snug font-medium', isBought && 'text-muted')}>{book.title}</h3>
        </a>
        <p className="line-clamp-1 text-sm text-muted">{book.author ?? t('noAuthor')}</p>
        <p className="mt-1 text-xs text-muted">
          {price && (
            <>
              <span className="font-semibold text-ink tabular-nums" title={t('priceAtSave')}>
                {price}
              </span>
              <span aria-hidden> · </span>
            </>
          )}
          {isBought ? t('boughtOn', { date: formatDate(book.bought_at!) }) : t('addedOn', { date: formatDate(book.created_at) })}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
          {!isBought && (
            <a
              href={book.buy_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-ink hover:opacity-90"
            >
              {t('buyAt', { shop: SHOP_NAMES[book.shop] })}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          )}
          <button
            type="button"
            onClick={() => void toggleBought()}
            disabled={busy}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-accent-soft disabled:opacity-60',
              !isBought && 'text-ok',
            )}
          >
            {isBought ? <RotateCcw className="h-3.5 w-3.5" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
            {isBought ? t('markNotBought') : t('markBought')}
          </button>
          <button
            type="button"
            onClick={remove}
            aria-label={`${t('remove')}: ${book.title}`}
            title={t('remove')}
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-accent-soft hover:text-accent"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
