import { BookBadges } from "@/components/books/Badges";
import { BookCover } from "@/components/books/BookCover";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { TLink } from "@/components/motion/PageTurn";
import { TiltCard } from "@/components/motion/TiltCard";
import { Stars } from "@/components/ui/Stars";
import type { Book } from "@/lib/types";
import { formatPrice, priceFor, type Currency } from "@/lib/utils";

export function BookCard({ book, currency, genreName, owned, priority }: { book: Book; currency: Currency; genreName?: string; owned?: boolean; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col" aria-labelledby={`t-${book.id}`}>
      <TiltCard className="rounded-[6px_14px_14px_6px]">
        <TLink href={`/books/${book.slug}`} className="block rounded-[6px_14px_14px_6px]" data-cursor="View" tabIndex={-1} aria-hidden>
          <BookCover book={book} priority={priority} />
        </TLink>
        <BookBadges book={book} className="pointer-events-none absolute left-3 top-3" />
      </TiltCard>
      <div className="mt-5 flex flex-1 flex-col">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">{genreName ?? book.genre_slug}</p>
        <h3 id={`t-${book.id}`} className="mt-1.5 font-display text-[17px] font-bold leading-snug tracking-tight text-ink">
          <TLink href={`/books/${book.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {book.title}
          </TLink>
        </h3>
        {book.subtitle ? <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{book.subtitle}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div>
            <p className="font-display text-lg font-bold text-ink">{formatPrice(priceFor(book, currency), currency)}</p>
            {book.review_count > 0 && book.avg_rating ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <Stars value={book.avg_rating} size={12} /> ({book.review_count})
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-faint">PDF · {book.page_count ?? "—"} pages</p>
            )}
          </div>
          <AddToCartButton item={{ type: "book", id: book.id }} title={book.title} variant="icon" owned={owned} className="relative z-10" />
        </div>
      </div>
    </article>
  );
}

export function BookGrid({ books, currency, genres, owned, priorityCount = 0 }: { books: Book[]; currency: Currency; genres?: Map<string, string>; owned?: Set<string>; priorityCount?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-8 md:grid-cols-3 lg:grid-cols-4">
      {books.map((b, i) => (
        <div key={b.id} data-reveal style={{ ["--reveal-delay" as string]: `${(i % 4) * 80}ms` }}>
          <BookCard book={b} currency={currency} genreName={genres?.get(b.genre_slug)} owned={owned?.has(b.id)} priority={i < priorityCount} />
        </div>
      ))}
    </div>
  );
}
