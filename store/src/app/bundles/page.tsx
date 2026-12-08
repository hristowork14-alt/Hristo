import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { CoverFan } from "@/components/books/CoverFan";
import { Badge } from "@/components/books/Badges";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { TLink } from "@/components/motion/PageTurn";
import { getBundles } from "@/lib/data/catalog";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { formatPrice, priceFor } from "@/lib/utils";

export const metadata: Metadata = { title: "Bundles", description: "Curated sets of books at a better price than buying them one by one." };

export default async function BundlesPage() {
  const [bundles, currency, viewer] = await Promise.all([getBundles(), getCurrency(), getViewerLibrary()]);
  return (
    <div className="pb-28 pt-32 md:pt-40">
      <header className="container-luxe" data-reveal>
        <span className="eyebrow">Bundles</span>
        <h1 className="display mt-6 text-[clamp(2.6rem,7vw,6rem)] text-ink">
          Curated sets,
          <br />
          <span className="text-gold-gradient">kinder prices.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">Hand-picked shelves of books that belong together. Every book in a bundle is yours to keep, just like a single purchase.</p>
      </header>

      <div className="container-luxe mt-16 grid gap-8 lg:grid-cols-2">
        {bundles.length === 0 ? <p className="text-muted">No bundles yet — check back soon.</p> : null}
        {bundles.map((bundle) => {
          const separate = bundle.books.reduce((s, b) => s + priceFor(b, currency), 0);
          const price = priceFor(bundle, currency);
          const save = separate - price;
          const allOwned = bundle.books.every((b) => viewer.owned.has(b.id));
          return (
            <article key={bundle.id} className="group glass metal-border relative flex flex-col overflow-hidden rounded-[32px] p-6 md:p-8" data-reveal>
              <div className="relative h-72 md:h-80">
                <CoverFan books={bundle.books} />
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-2">
                <Badge tone="ink">{bundle.books.length} books</Badge>
                {save > 0 ? <Badge>Save {formatPrice(save, currency)}</Badge> : null}
                {bundle.is_demo ? <Badge tone="demo" className="normal-case tracking-normal">Sample bundle</Badge> : null}
              </div>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink">
                <TLink href={`/bundles/${bundle.slug}`} className="after:absolute after:inset-0 after:content-['']">
                  {bundle.title}
                </TLink>
              </h2>
              {bundle.subtitle ? <p className="mt-2 text-muted">{bundle.subtitle}</p> : null}
              <ul className="mt-4 space-y-1 text-sm text-muted">
                {bundle.books.map((b) => (
                  <li key={b.id}>· {b.title}</li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-8">
                <div>
                  <p className="font-display text-3xl font-bold text-ink">{formatPrice(price, currency)}</p>
                  {save > 0 ? <p className="text-sm text-faint line-through">{formatPrice(separate, currency)} separately</p> : null}
                </div>
                <div className="relative z-10 flex gap-2">
                  <TLink href={`/bundles/${bundle.slug}`} className="btn btn-ghost">
                    Details <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </TLink>
                  <AddToCartButton item={{ type: "bundle", id: bundle.id }} title={bundle.title} owned={allOwned} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
