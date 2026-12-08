import type { Metadata } from "next";
import { Suspense } from "react";
import { BookGrid } from "@/components/books/BookCard";
import { BookShelf } from "@/components/books/BookShelf";
import { CatalogFilters } from "@/components/books/CatalogFilters";
import { brand } from "@/config/brand";
import { filterBooks, getAllBooks, getGenres, type PriceBand, type SortKey } from "@/lib/data/catalog";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { formatPrice, priceFor } from "@/lib/utils";

export const metadata: Metadata = {
  title: "All books",
  description: `Browse every ${brand.imprint} title — fiction, business, self-help, technology and more. Free sample with every book.`,
};

const SORT_KEYS: SortKey[] = ["featured", "newest", "price-asc", "price-desc", "rating", "title"];
const PRICE_BANDS: PriceBand[] = ["under-10", "10-20", "over-20"];

export default async function BooksPage({ searchParams }: PageProps<"/books">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const [books, genres, currency, viewer] = await Promise.all([getAllBooks(), getGenres(), getCurrency(), getViewerLibrary()]);
  const genreNames = new Map(genres.map((g) => [g.slug, g.name]));

  const sort = one(sp.sort) as SortKey | undefined;
  const price = one(sp.price) as PriceBand | undefined;
  const genre = one(sp.genre);
  const results = filterBooks(
    books,
    {
      q: one(sp.q)?.slice(0, 100),
      genre: genre && genreNames.has(genre) ? genre : undefined,
      price: price && PRICE_BANDS.includes(price) ? price : undefined,
      isNew: one(sp.new) === "1",
      bestseller: one(sp.bestseller) === "1",
      sort: sort && SORT_KEYS.includes(sort) ? sort : "featured",
    },
    currency,
  );

  // The 3D shelf shows the whole (small) catalogue, featured titles first.
  const shelf = [...books].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || Number(b.is_bestseller) - Number(a.is_bestseller)).slice(0, 12);
  const usedGenres = genres.filter((g) => books.some((b) => b.genre_slug === g.slug));

  return (
    <div className="pb-28 pt-32 md:pt-40">
      <header className="container-luxe" data-reveal>
        <span className="eyebrow">The library</span>
        <h1 className="display mt-6 text-[clamp(2.6rem,7vw,6rem)] text-ink">
          Every book,
          <br />
          <span className="text-gold-gradient">one shelf.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          {books.length} original titles from {brand.imprint}. Each one is written with AI, edited by people, and comes with a free sample.
        </p>
      </header>

      {shelf.length >= 3 ? (
        <section aria-label="Featured shelf" className="container-luxe mt-10">
          <BookShelf
            items={shelf.map((b) => ({
              id: b.id,
              slug: b.slug,
              title: b.title,
              subtitle: b.subtitle,
              genre: genreNames.get(b.genre_slug) ?? b.genre_slug,
              price: formatPrice(priceFor(b, currency), currency),
              cover_path: b.cover_path,
              accent_color: b.accent_color,
            }))}
          />
        </section>
      ) : null}

      <section aria-labelledby="results-heading" className="container-luxe mt-16">
        <h2 id="results-heading" className="sr-only">
          Browse and filter
        </h2>
        <Suspense fallback={<div className="glass h-40 rounded-[28px]" />}>
          <CatalogFilters genres={usedGenres.map((g) => ({ slug: g.slug, name: g.name }))} symbol={currency === "EUR" ? "€" : "$"} />
        </Suspense>
        <p className="mt-8 text-sm text-muted" aria-live="polite">
          {results.length === books.length ? `Showing all ${results.length} books` : `${results.length} of ${books.length} books match`}
        </p>
        <div className="mt-8">
          {results.length ? (
            <BookGrid books={results} currency={currency} genres={genreNames} owned={viewer.owned} priorityCount={4} />
          ) : (
            <div className="glass rounded-[28px] px-6 py-16 text-center">
              <p className="font-display text-2xl font-bold text-ink">Nothing on this shelf yet.</p>
              <p className="mt-2 text-muted">Try a different search or clear a filter.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
