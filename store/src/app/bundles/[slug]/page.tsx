import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookCard } from "@/components/books/BookCard";
import { CoverFan } from "@/components/books/CoverFan";
import { Badge } from "@/components/books/Badges";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { TLink } from "@/components/motion/PageTurn";
import { getBundleBySlug, getGenres } from "@/lib/data/catalog";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { formatPrice, priceFor } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/bundles/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const bundle = await getBundleBySlug(slug);
  return bundle ? { title: bundle.title, description: bundle.subtitle ?? bundle.description.slice(0, 160) } : { title: "Bundle not found" };
}

export default async function BundlePage({ params }: PageProps<"/bundles/[slug]">) {
  const { slug } = await params;
  const [bundle, currency, viewer, genres] = await Promise.all([getBundleBySlug(slug), getCurrency(), getViewerLibrary(), getGenres()]);
  if (!bundle) notFound();
  const genreNames = new Map(genres.map((g) => [g.slug, g.name]));
  const separate = bundle.books.reduce((s, b) => s + priceFor(b, currency), 0);
  const price = priceFor(bundle, currency);
  const save = separate - price;
  const ownedCount = bundle.books.filter((b) => viewer.owned.has(b.id)).length;
  const allOwned = ownedCount === bundle.books.length;

  return (
    <div className="pb-28 pt-28 md:pt-36">
      <div className="container-luxe">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <TLink href="/bundles" className="hover:text-gold">
            Bundles
          </TLink>{" "}
          / <span className="text-ink">{bundle.title}</span>
        </nav>
        <div className="mt-10 grid items-center gap-12 lg:grid-cols-2">
          <div className="group relative h-[380px] md:h-[460px]">
            <CoverFan books={bundle.books} />
          </div>
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="ink">{bundle.books.length} books</Badge>
              {save > 0 ? <Badge>Save {formatPrice(save, currency)}</Badge> : null}
              {bundle.is_demo ? <Badge tone="demo" className="normal-case tracking-normal">Sample bundle</Badge> : null}
            </div>
            <h1 className="display mt-5 text-[clamp(2.2rem,5vw,4.2rem)] text-ink">{bundle.title}</h1>
            {bundle.subtitle ? <p className="mt-4 text-xl text-muted">{bundle.subtitle}</p> : null}
            <div className="prose-luxe mt-6 max-w-xl">
              {bundle.description.split(/\n{2,}/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="glass-strong metal-border mt-8 flex flex-wrap items-end justify-between gap-6 rounded-[28px] p-6">
              <div>
                <p className="font-display text-4xl font-bold text-ink">{formatPrice(price, currency)}</p>
                {save > 0 ? <p className="text-sm text-faint">{formatPrice(separate, currency)} if bought separately</p> : null}
              </div>
              <AddToCartButton item={{ type: "bundle", id: bundle.id }} title={bundle.title} owned={allOwned} />
            </div>
            {ownedCount > 0 && !allOwned ? (
              <p className="mt-4 text-sm text-muted">
                You already own {ownedCount} of these books. The bundle price stays the same; consider buying the remaining titles individually.
              </p>
            ) : null}
          </div>
        </div>

        <section aria-labelledby="in-bundle" className="mt-24">
          <h2 id="in-bundle" className="h-section text-ink">
            In this bundle
          </h2>
          <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 sm:gap-x-8 md:grid-cols-4">
            {bundle.books.map((b) => (
              <BookCard key={b.id} book={b} currency={currency} genreName={genreNames.get(b.genre_slug)} owned={viewer.owned.has(b.id)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
