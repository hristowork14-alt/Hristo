import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { TLink } from "@/components/motion/PageTurn";
import { PageHero } from "@/components/ui/PageHero";
import { brand } from "@/config/brand";
import { getStoreSettings } from "@/lib/data/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getStoreSettings();
  return { title: "About", description: `${name} is an independent publisher of AI-written, human-curated ebooks.` };
}

export default async function AboutPage() {
  const { name } = await getStoreSettings();
  return (
    <div className="pb-28 pt-32 md:pt-40">
      <PageHero
        eyebrow={`About ${name}`}
        title="A new kind"
        accent="of publisher."
        intro={<p>{name} is a small, independent publisher. We use AI to write books and people to make them worth reading — and we’re open about both.</p>}
      />
      <div className="container-luxe mt-20 grid gap-12 lg:grid-cols-[1fr_1fr]">
        <div className="prose-luxe max-w-xl" data-reveal>
          <h2>Why we exist</h2>
          <p>
            Good books on practical subjects are often too long, too padded or out of date. Good fiction is hard to find in the noise. We started {name} to publish focused,
            well-made ebooks at fair prices — and to do it honestly.
          </p>
          <p>
            AI lets a small team publish more than it could alone. It doesn’t replace judgement. Every title is chosen, edited and checked by us before it reaches the shelf, and
            every book says plainly how it was made.
          </p>
          <h2>How we work</h2>
          <p>
            Our books are published under one imprint, <strong>{brand.imprint}</strong>. You’ll never see an invented author portrait or biography here. You will always see a free
            sample, a clear price in dollars or euros, and a personal PDF you can keep.
          </p>
        </div>
        <div className="space-y-5" data-reveal>
          {[
            { k: "Honest by default", v: "AI authorship disclosed on every book. No fake reviews, ever." },
            { k: "Yours to keep", v: "Purchases never expire. DRM-free PDFs that work on any device." },
            { k: "Fair access", v: "Buy single books, save with bundles, or read everything with a membership." },
          ].map((x) => (
            <div key={x.k} className="glass relative rounded-[24px] p-6" data-tilt>
              <p className="font-display text-lg font-bold text-ink">{x.k}</p>
              <p className="mt-2 text-muted">{x.v}</p>
            </div>
          ))}
          <TLink href="/how-our-books-are-made" className="btn btn-gold">
            How our books are made <ArrowRight className="h-4 w-4" aria-hidden />
          </TLink>
        </div>
      </div>
    </div>
  );
}
