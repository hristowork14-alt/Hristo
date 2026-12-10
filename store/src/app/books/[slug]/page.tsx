import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen, Calendar, Crown, FileText, Feather, Info } from "lucide-react";
import { BookBadges } from "@/components/books/Badges";
import { BookCard } from "@/components/books/BookCard";
import { BookCover } from "@/components/books/BookCover";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { TLink } from "@/components/motion/PageTurn";
import { TiltCard } from "@/components/motion/TiltCard";
import { DeleteReviewButton } from "@/components/reviews/DeleteReviewButton";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { Stars } from "@/components/ui/Stars";
import { brand } from "@/config/brand";
import { getProfile } from "@/lib/auth";
import { getAllBooks, getBookBySlug, getGenres, getReviews } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { coverUrl } from "@/lib/storage";
import { formatDate, formatPrice, priceFor } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/books/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const book = await getBookBySlug(slug);
  if (!book) return { title: "Book not found" };
  const cover = coverUrl(book.cover_path);
  return {
    title: book.title,
    description: book.subtitle ?? book.description.slice(0, 160),
    openGraph: { title: book.title, description: book.subtitle ?? undefined, images: cover ? [{ url: cover, width: 800, height: 1200 }] : undefined },
  };
}

export default async function BookPage({ params }: PageProps<"/books/[slug]">) {
  const { slug } = await params;
  const book = await getBookBySlug(slug);
  if (!book) notFound();

  const [books, genres, currency, viewer, reviews, settings, profile] = await Promise.all([
    getAllBooks(),
    getGenres(),
    getCurrency(),
    getViewerLibrary(),
    getReviews(book.id),
    getSettings(),
    getProfile(),
  ]);
  const genreNames = new Map(genres.map((g) => [g.slug, g.name]));
  const genreName = genreNames.get(book.genre_slug) ?? book.genre_slug;
  const owned = viewer.owned.has(book.id);
  const canReview = Boolean(viewer.userId) && (owned || viewer.isMember);
  const mine = viewer.userId ? reviews.find((r) => r.user_id === viewer.userId) : undefined;
  const isAdmin = profile?.role === "admin";
  const membership = currency === "EUR" ? settings.membership_price_eur_cents : settings.membership_price_usd_cents;
  const related = [...books.filter((b) => b.id !== book.id && b.genre_slug === book.genre_slug), ...books.filter((b) => b.id !== book.id && b.genre_slug !== book.genre_slug)].slice(0, 4);
  const paragraphs = book.description.split(/\n{2,}/).filter(Boolean);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    alternateName: book.subtitle ?? undefined,
    author: { "@type": "Organization", name: book.author || brand.imprint },
    publisher: { "@type": "Organization", name: brand.name },
    bookFormat: "https://schema.org/EBook",
    numberOfPages: book.page_count ?? undefined,
    image: coverUrl(book.cover_path) ?? undefined,
    genre: genreName,
    url: `${site}/books/${book.slug}`,
    offers: {
      "@type": "Offer",
      price: (priceFor(book, currency) / 100).toFixed(2),
      priceCurrency: currency,
      availability: "https://schema.org/InStock",
    },
    // Ratings are only published when real reviews exist.
    ...(book.review_count > 0 && book.avg_rating
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: book.avg_rating.toFixed(1), reviewCount: book.review_count } }
      : {}),
  };

  return (
    <div className="pb-28 pt-28 md:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-luxe">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <TLink href="/books" className="hover:text-gold">
                Books
              </TLink>
            </li>
            <li aria-hidden>/</li>
            <li>
              <TLink href={`/books?genre=${book.genre_slug}`} className="hover:text-gold">
                {genreName}
              </TLink>
            </li>
            <li aria-hidden>/</li>
            <li aria-current="page" className="truncate text-ink">
              {book.title}
            </li>
          </ol>
        </nav>

        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-20">
          <div className="mx-auto w-full max-w-[340px] lg:sticky lg:top-32 lg:max-w-none lg:self-start">
            <TiltCard className="rounded-[6px_14px_14px_6px]" max={8}>
              <BookCover book={book} priority sizes="(max-width: 1024px) 340px, 420px" />
              <BookBadges book={book} className="pointer-events-none absolute left-4 top-4" />
            </TiltCard>
            <TLink href={`/books/${book.slug}/sample`} className="btn btn-ghost mt-6 w-full justify-center" data-cursor="Read">
              <BookOpen className="h-4 w-4" aria-hidden /> Read the free sample · {book.sample_pages} pages
            </TLink>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
              {genreName} · {book.author || brand.imprint}
            </p>
            <h1 className="display mt-4 text-[clamp(2.2rem,5vw,4.4rem)] text-ink">{book.title}</h1>
            {book.subtitle ? <p className="mt-4 max-w-2xl text-xl leading-relaxed text-muted">{book.subtitle}</p> : null}

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
              {book.review_count > 0 && book.avg_rating ? (
                <a href="#reviews" className="inline-flex items-center gap-2 text-muted hover:text-gold">
                  <Stars value={book.avg_rating} /> {book.avg_rating.toFixed(1)} · {book.review_count} review{book.review_count === 1 ? "" : "s"}
                </a>
              ) : (
                <a href="#reviews" className="text-faint hover:text-gold">
                  No reviews yet
                </a>
              )}
            </div>

            {book.is_demo ? (
              <p className="mt-6 flex max-w-2xl items-start gap-3 rounded-2xl border border-dashed border-gold/60 px-4 py-3 text-sm text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                This is a demonstration title with placeholder pages, included so you can try the store. It will be removed before launch.
              </p>
            ) : null}

            <div className="glass-strong metal-border mt-8 rounded-[28px] p-6 md:p-8">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">PDF ebook</p>
                  <p className="mt-1 font-display text-4xl font-bold text-ink">{formatPrice(priceFor(book, currency), currency)}</p>
                  <p className="mt-1 text-xs text-faint">Price shown in {currency}. Sales tax or VAT is added at checkout where it applies.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <AddToCartButton item={{ type: "book", id: book.id }} title={book.title} owned={owned} />
                  {owned || viewer.isMember ? (
                    <TLink href="/library" className="btn btn-gold">
                      Download from your library
                    </TLink>
                  ) : null}
                </div>
              </div>
              {!owned && !viewer.isMember ? (
                <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-sm text-muted">
                  <Crown className="h-4 w-4 shrink-0 text-gold" aria-hidden />
                  Included in {brand.membershipName} — every book for {formatPrice(membership, currency)}/month.{" "}
                  <TLink href="/pricing" className="font-semibold text-gold hover:underline">
                    Learn more
                  </TLink>
                </p>
              ) : viewer.isMember && !owned ? (
                <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-sm text-muted">
                  <Crown className="h-4 w-4 shrink-0 text-gold" aria-hidden /> Included in your membership — download it any time from your library.
                </p>
              ) : null}
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { icon: FileText, k: "Format", v: "PDF, no DRM" },
                { icon: BookOpen, k: "Length", v: book.page_count ? `${book.page_count} pages` : "—" },
                { icon: Calendar, k: "Published", v: formatDate(book.published_at) },
                { icon: Feather, k: "Written by", v: book.author || brand.imprint },
              ].map((f) => (
                <div key={f.k} className="rounded-2xl border border-line p-4">
                  <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-faint">
                    <f.icon className="h-3.5 w-3.5 text-gold" aria-hidden /> {f.k}
                  </dt>
                  <dd className="mt-1.5 text-sm font-semibold text-ink">{f.v}</dd>
                </div>
              ))}
            </dl>

            <section aria-labelledby="about-book" className="mt-12">
              <h2 id="about-book" className="font-display text-2xl font-bold text-ink">
                About this book
              </h2>
              <div className="prose-luxe mt-4 max-w-2xl">
                {paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {book.tags.length ? (
                <ul className="mt-6 flex flex-wrap gap-2" aria-label="Tags">
                  {book.tags.map((t) => (
                    <li key={t}>
                      <TLink href={`/books?q=${encodeURIComponent(t)}`} className="inline-block rounded-full border border-line-strong px-3 py-1 text-xs font-semibold text-muted hover:border-gold hover:text-gold">
                        #{t}
                      </TLink>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-8 max-w-2xl rounded-2xl border border-line bg-surface p-5 text-sm leading-relaxed text-muted">
                <strong className="text-ink">How this book was made.</strong> {brand.imprint} titles are written with AI and then shaped, fact-checked and edited by
                our team. There is no human author behind the byline.{" "}
                <TLink href="/how-our-books-are-made" className="font-semibold text-gold hover:underline">
                  Read about our process
                </TLink>
                .
              </p>
            </section>

            <section id="reviews" aria-labelledby="reviews-heading" className="mt-16 scroll-mt-32">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="reviews-heading" className="font-display text-2xl font-bold text-ink">
                  Reader reviews
                </h2>
                {book.review_count > 0 && book.avg_rating ? (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <Stars value={book.avg_rating} /> {book.avg_rating.toFixed(1)} out of 5 · {book.review_count} review{book.review_count === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-faint">Only readers who bought this book or are active members can leave a review.</p>

              <div className="mt-6 space-y-4">
                {reviews.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line-strong p-6 text-muted">No reviews yet. Readers who own this book can share the first one.</p>
                ) : (
                  reviews.map((r) => (
                    <article key={r.id} className="rounded-2xl border border-line bg-surface p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <Stars value={r.rating} />
                          {r.title ? <h3 className="font-semibold text-ink">{r.title}</h3> : null}
                        </div>
                        {r.user_id === viewer.userId || isAdmin ? <DeleteReviewButton id={r.id} slug={book.slug} /> : null}
                      </div>
                      <p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{r.body}</p>
                      <p className="mt-3 text-xs text-faint">
                        {r.display_name ?? "Reader"} · {r.verified_via === "membership" ? "Verified member" : "Verified buyer"} · {formatDate(r.created_at)}
                      </p>
                    </article>
                  ))
                )}
              </div>

              <div className="mt-8">
                {canReview ? (
                  <ReviewForm bookId={book.id} slug={book.slug} existing={mine ? { rating: mine.rating, title: mine.title, body: mine.body } : null} />
                ) : viewer.userId ? null : (
                  <p className="text-sm text-muted">
                    Own this book?{" "}
                    <TLink href={`/login?next=/books/${book.slug}%23reviews`} className="font-semibold text-gold hover:underline">
                      Sign in
                    </TLink>{" "}
                    to write a review.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>

        {related.length ? (
          <section aria-labelledby="related" className="mt-28">
            <h2 id="related" className="h-section text-ink" data-reveal>
              You may also like
            </h2>
            <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-8 md:grid-cols-4">
              {related.map((b) => (
                <div key={b.id} data-reveal>
                  <BookCard book={b} currency={currency} genreName={genreNames.get(b.genre_slug)} owned={viewer.owned.has(b.id)} />
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
