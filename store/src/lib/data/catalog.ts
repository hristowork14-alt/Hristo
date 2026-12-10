import "server-only";
import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/admin";
import type { Book, Bundle, Genre, Review } from "@/lib/types";
import { priceFor, type Currency } from "@/lib/utils";

export const CATALOG_TAG = "catalog";

const BOOK_COLUMNS =
  "id, slug, title, subtitle, author, description, genre_slug, tags, cover_path, pdf_path, sample_path, page_count, sample_pages, price_usd_cents, price_eur_cents, is_published, published_at, new_badge, is_bestseller, is_featured, is_demo, accent_color, created_at, updated_at, is_new, avg_rating, review_count";

/** Every published book (small catalogs are filtered in memory). Cached for 5 minutes or until an admin edit. */
export const getAllBooks = unstable_cache(
  async (): Promise<Book[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("catalog_books")
      .select(BOOK_COLUMNS)
      .eq("is_published", true)
      .order("published_at", { ascending: false });
    if (error) throw new Error(`Could not load books: ${error.message}`);
    return (data ?? []).map((b) => ({ ...b, avg_rating: b.avg_rating === null ? null : Number(b.avg_rating) })) as Book[];
  },
  ["catalog-books-v2"],
  { tags: [CATALOG_TAG], revalidate: 300 },
);

export const getGenres = unstable_cache(
  async (): Promise<Genre[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase.from("genres").select("*").order("sort_order");
    if (error) throw new Error(`Could not load genres: ${error.message}`);
    return data ?? [];
  },
  ["catalog-genres-v1"],
  { tags: [CATALOG_TAG], revalidate: 3600 },
);

export const getBundles = unstable_cache(
  async (): Promise<Bundle[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("bundles")
      .select("id, slug, title, subtitle, description, price_usd_cents, price_eur_cents, is_published, is_demo, sort_order, bundle_items(book_id, position)")
      .eq("is_published", true)
      .order("sort_order");
    if (error) throw new Error(`Could not load bundles: ${error.message}`);
    const books = await getAllBooks();
    const byId = new Map(books.map((b) => [b.id, b]));
    return (data ?? [])
      .map((bundle) => {
        const items = [...(bundle.bundle_items ?? [])].sort((a, b) => a.position - b.position);
        const { bundle_items: _items, ...rest } = bundle;
        void _items;
        return {
          ...rest,
          books: items.map((i) => byId.get(i.book_id)).filter((b): b is Book => Boolean(b)),
        };
      })
      .filter((b) => b.books.length > 0);
  },
  ["catalog-bundles-v1"],
  { tags: [CATALOG_TAG], revalidate: 300 },
);

export async function getBookBySlug(slug: string) {
  const books = await getAllBooks();
  return books.find((b) => b.slug === slug) ?? null;
}

export async function getBundleBySlug(slug: string) {
  const bundles = await getBundles();
  return bundles.find((b) => b.slug === slug) ?? null;
}

export async function getReviews(bookId: string): Promise<Review[]> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("reviews")
    .select("id, book_id, user_id, rating, title, body, display_name, verified_via, created_at")
    .eq("book_id", bookId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []) as Review[];
}

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "rating" | "title";
export type PriceBand = "under-10" | "10-20" | "over-20";

export interface CatalogFilters {
  q?: string;
  genre?: string;
  price?: PriceBand;
  isNew?: boolean;
  bestseller?: boolean;
  sort?: SortKey;
}

export function filterBooks(books: Book[], f: CatalogFilters, currency: Currency) {
  const q = f.q?.trim().toLowerCase();
  let list = books.filter((b) => {
    if (f.genre && b.genre_slug !== f.genre) return false;
    if (f.isNew && !b.is_new) return false;
    if (f.bestseller && !b.is_bestseller) return false;
    if (f.price) {
      const p = priceFor(b, currency);
      if (f.price === "under-10" && p >= 1000) return false;
      if (f.price === "10-20" && (p < 1000 || p > 2000)) return false;
      if (f.price === "over-20" && p <= 2000) return false;
    }
    if (q) {
      const hay = [b.title, b.subtitle ?? "", b.description, b.tags.join(" "), b.genre_slug].join(" ").toLowerCase();
      return q.split(/\s+/).every((word) => hay.includes(word));
    }
    return true;
  });
  const sort = f.sort ?? "featured";
  list = [...list].sort((a, b) => {
    switch (sort) {
      case "newest":
        return (b.published_at ?? "").localeCompare(a.published_at ?? "");
      case "price-asc":
        return priceFor(a, currency) - priceFor(b, currency);
      case "price-desc":
        return priceFor(b, currency) - priceFor(a, currency);
      case "rating":
        return (b.avg_rating ?? 0) - (a.avg_rating ?? 0) || b.review_count - a.review_count;
      case "title":
        return a.title.localeCompare(b.title);
      default: {
        const score = (x: Book) => (x.is_featured ? 4 : 0) + (x.is_bestseller ? 2 : 0) + (x.is_new ? 1 : 0);
        return score(b) - score(a) || (b.published_at ?? "").localeCompare(a.published_at ?? "");
      }
    }
  });
  return list;
}
