import { ArrowRight, BadgeCheck, BookOpenCheck, Fingerprint, Globe2, Sparkles } from "lucide-react";
import { BookGrid } from "@/components/books/BookCard";
import { BookCover } from "@/components/books/BookCover";
import { BookBadges } from "@/components/books/Badges";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { HeroExperience } from "@/components/home/HeroExperience";
import { HowItWorks } from "@/components/home/HowItWorks";
import { LibraryOrbit } from "@/components/home/LibraryOrbit";
import { TLink } from "@/components/motion/PageTurn";
import { TiltCard } from "@/components/motion/TiltCard";
import { Accordion } from "@/components/ui/Accordion";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { brand } from "@/config/brand";
import { faqTeaser } from "@/config/faq";
import { getAllBooks, getGenres } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { coverUrl } from "@/lib/storage";
import { formatPrice, priceFor } from "@/lib/utils";

export default async function HomePage() {
  const [books, genres, currency, settings, viewer] = await Promise.all([getAllBooks(), getGenres(), getCurrency(), getSettings(), getViewerLibrary()]);
  const genreNames = new Map(genres.map((g) => [g.slug, g.name]));
  const featured = books.filter((b) => b.is_featured).slice(0, 3);
  const bestsellers = books.filter((b) => b.is_bestseller).slice(0, 4);
  const newReleases = [...books].sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")).slice(0, 4);
  const membershipPrice = currency === "EUR" ? settings.membership_price_eur_cents : settings.membership_price_usd_cents;
  const lowest = books.length ? Math.min(...books.map((b) => priceFor(b, currency))) : 0;

  const intro = (
    <div className="max-w-3xl">
      <span className="eyebrow">
        <Sparkles className="h-3.5 w-3.5" aria-hidden /> {brand.imprint}
      </span>
      <h1 className="display mt-7 text-[clamp(2.9rem,8.4vw,7.6rem)] text-ink">
        Intelligence,
        <br />
        <span className="text-gold-gradient animate-sheen">bound in gold.</span>
      </h1>
      <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted md:text-xl">
        Original ebooks written with AI and curated by people — fiction, business, self-help and technology. Read a free sample of every
        title, then download a PDF made just for you.
      </p>
      <div className="mt-9 flex flex-wrap items-center gap-3">
        <TLink href="/books" className="btn btn-gold !px-7 !py-3.5 text-[15px]" data-cursor="Explore">
          Explore the library <ArrowRight className="h-4 w-4" aria-hidden />
        </TLink>
        <TLink href="/pricing" className="btn btn-ghost !px-7 !py-3.5 text-[15px]">
          Read everything — {formatPrice(membershipPrice, currency)}/mo
        </TLink>
      </div>
      <p className="mt-6 text-sm text-faint">
        {books.length} titles · from {formatPrice(lowest, currency)} · instant PDF delivery
      </p>
    </div>
  );

  const outro = (
    <div className="glass-strong metal-border rounded-[28px] p-8">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Open any book</p>
      <p className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-ink">The first chapter is always on us.</p>
      <p className="mt-3 leading-relaxed text-muted">Free samples of every title, in a reader built for long evenings.</p>
      <TLink href="/books" className="btn btn-gold mt-6">
        Browse samples <ArrowRight className="h-4 w-4" aria-hidden />
      </TLink>
    </div>
  );

  return (
    <>
      <HeroExperience covers={books.slice(0, 6).map((b) => ({ url: coverUrl(b.cover_path), accent: b.accent_color }))} intro={intro} outro={outro} />

      {/* Honest promises */}
      <section aria-label="Why readers choose us" className="container-luxe relative z-10 -mt-6">
        <ul className="glass grid gap-px overflow-hidden rounded-[28px] sm:grid-cols-2 lg:grid-cols-4" data-reveal>
          {[
            { icon: BookOpenCheck, t: "Free sample of every book", d: "Read the opening pages before you decide." },
            { icon: Fingerprint, t: "Personal PDF, no DRM", d: "Stamped with your email, readable anywhere." },
            { icon: Globe2, t: "Pay in USD or EUR", d: "Stripe handles payment, sales tax and VAT." },
            { icon: BadgeCheck, t: "Yours for good", d: "Purchases never expire from your library." },
          ].map((f) => (
            <li key={f.t} className="flex gap-4 bg-surface p-6">
              <f.icon className="mt-0.5 h-6 w-6 shrink-0 text-gold" aria-hidden />
              <div>
                <p className="font-semibold text-ink">{f.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{f.d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured */}
      {featured.length ? (
        <section className="container-luxe mt-32" aria-labelledby="featured-h">
          <SectionHeading eyebrow="Featured editions" title={<span id="featured-h">Start with these.</span>} intro="Hand-picked from this season's releases." link={{ href: "/books", label: "All books" }} />
          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {featured.map((b, i) => (
              <article key={b.id} className="card group relative flex flex-col overflow-hidden p-6 sm:flex-row lg:flex-col" data-reveal style={{ ["--reveal-delay" as string]: `${i * 110}ms` }}>
                <div className="relative w-full shrink-0 sm:w-48 lg:w-full">
                  <div className="absolute inset-x-6 bottom-0 top-10 rounded-full blur-3xl" style={{ background: b.accent_color ?? "var(--gold)", opacity: 0.22 }} aria-hidden />
                  <TiltCard className="relative mx-auto w-[62%] rounded-[6px_14px_14px_6px] sm:w-full lg:w-[62%]">
                    <TLink href={`/books/${b.slug}`} tabIndex={-1} aria-hidden data-cursor="View">
                      <BookCover book={b} sizes="(max-width: 1024px) 40vw, 260px" priority={i === 0} />
                    </TLink>
                  </TiltCard>
                </div>
                <div className="mt-6 flex flex-1 flex-col sm:ml-6 sm:mt-0 lg:ml-0 lg:mt-7">
                  <BookBadges book={b} />
                  <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-gold">{genreNames.get(b.genre_slug)}</p>
                  <h3 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink">
                    <TLink href={`/books/${b.slug}`}>{b.title}</TLink>
                  </h3>
                  <p className="mt-2 leading-relaxed text-muted">{b.subtitle}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
                    <span className="font-display text-xl font-bold text-ink">{formatPrice(priceFor(b, currency), currency)}</span>
                    <AddToCartButton item={{ type: "book", id: b.id }} title={b.title} owned={viewer.owned.has(b.id)} className="!py-2.5" />
                    <TLink href={`/books/${b.slug}/sample`} className="text-sm font-semibold text-muted underline underline-offset-4 hover:text-ink">
                      Read sample
                    </TLink>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* Bestsellers */}
      {bestsellers.length ? (
        <section className="container-luxe mt-32" aria-labelledby="best-h">
          <SectionHeading eyebrow="Bestsellers" title={<span id="best-h">What readers reach for.</span>} link={{ href: "/books?bestseller=1", label: "See bestsellers" }} />
          <div className="mt-14">
            <BookGrid books={bestsellers} currency={currency} genres={genreNames} owned={viewer.owned} />
          </div>
        </section>
      ) : null}

      {/* New releases */}
      <section className="container-luxe mt-32" aria-labelledby="new-h">
        <SectionHeading eyebrow="New releases" title={<span id="new-h">Fresh off the press.</span>} link={{ href: "/books?sort=newest", label: "All new releases" }} />
        <div className="mt-14">
          <BookGrid books={newReleases} currency={currency} genres={genreNames} owned={viewer.owned} />
        </div>
      </section>

      {/* Membership */}
      <section className="container-luxe mt-36" aria-labelledby="member-h">
        <div className="glass-strong metal-border grain relative overflow-hidden rounded-[36px] px-6 py-14 md:px-14">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="relative z-10" data-reveal>
              <span className="eyebrow">{brand.membershipName}</span>
              <h2 id="member-h" className="h-section mt-6 text-ink">
                Every book.
                <br />
                <span className="text-gold-gradient">One membership.</span>
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
                Read and download the entire {brand.name} library — every current title and every new release — for less than the price of a
                single hardcover.
              </p>
              <ul className="mt-7 space-y-3 text-ink">
                {["Unlimited access to all books", "New releases included the day they launch", "Cancel anytime in two clicks"].map((t) => (
                  <li key={t} className="flex items-center gap-3">
                    <BadgeCheck className="h-5 w-5 text-gold" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
              <div className="mt-9 flex flex-wrap items-center gap-5">
                <TLink href="/pricing" className="btn btn-gold !px-7 !py-3.5">
                  Join for {formatPrice(membershipPrice, currency)}/month
                </TLink>
                <span className="text-sm text-faint">Plus applicable tax. Billed monthly.</span>
              </div>
            </div>
            <LibraryOrbit books={books.slice(0, 8)} />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="container-luxe mt-36" aria-labelledby="how-h">
        <SectionHeading eyebrow="How it works" title={<span id="how-h">From first page to your library.</span>} />
        <div className="mt-6">
          <HowItWorks />
        </div>
      </section>

      {/* AI honesty */}
      <section className="container-luxe mt-28" aria-labelledby="ai-h">
        <div className="grid gap-10 rounded-[36px] border border-line p-8 md:grid-cols-[1fr_1.2fr] md:p-14" data-reveal>
          <h2 id="ai-h" className="h-section text-ink">
            Written by AI.
            <br />
            <span className="text-gold-gradient">Chosen by people.</span>
          </h2>
          <div>
            <p className="text-lg leading-relaxed text-muted">
              We don&apos;t hide how our books are made, and we never invent author biographies. Every title is written with artificial intelligence,
              then selected, shaped and reviewed by our small team before it earns a place in the library.
            </p>
            <TLink href="/how-our-books-are-made" className="btn btn-ghost mt-7">
              How our books are made <ArrowRight className="h-4 w-4" aria-hidden />
            </TLink>
          </div>
        </div>
      </section>

      {/* FAQ teaser */}
      <section className="container-luxe mt-28" aria-labelledby="faq-h">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading eyebrow="Questions" title={<span id="faq-h">Good to know.</span>} link={{ href: "/faq", label: "All FAQs" }} className="md:flex-col md:items-start" />
          <div data-reveal>
            <Accordion items={faqTeaser} />
          </div>
        </div>
      </section>
    </>
  );
}
