import type { Metadata } from "next";
import { AlertTriangle, Check, X } from "lucide-react";
import { HowItWorks, type StoryStep } from "@/components/home/HowItWorks";
import { TLink } from "@/components/motion/PageTurn";
import { PageHero } from "@/components/ui/PageHero";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: "How our books are made",
  description: `Every ${brand.imprint} title is written with AI and shaped by people. Here is exactly how, and what that means for you.`,
};

const steps: StoryStep[] = [
  { icon: "Lightbulb", kicker: "01 — Idea", title: "We choose the subject", body: "We pick topics and stories readers ask for, then write a detailed brief: who the book is for, what it must cover, and what it must not claim." },
  { icon: "PenLine", kicker: "02 — Draft", title: "AI writes the first draft", body: "The manuscript is written with large language models, chapter by chapter, from our outline and style guide." },
  { icon: "Eye", kicker: "03 — Edit", title: "People shape it", body: "We read every draft, restructure, cut repetition and rewrite passages that fall flat. Books that don't reach our standard don't ship." },
  { icon: "ScanSearch", kicker: "04 — Check", title: "Claims are checked", body: "For non-fiction we check facts, figures and names against reliable sources, and remove anything we can't stand behind." },
  { icon: "FileCheck2", kicker: "05 — Publish", title: "Designed and released", body: "Each title gets an original cover, careful typesetting and a free sample — and is published under our imprint, never a made-up author." },
];

export default function HowMadePage() {
  return (
    <div className="pb-28 pt-32 md:pt-40">
      <PageHero
        eyebrow="Transparency"
        title="Written with AI."
        accent="Shaped by people."
        intro={
          <p>
            We think readers deserve to know how a book was made. Every {brand.imprint} title is written with artificial intelligence. There is no hidden ghostwriter and no invented
            author — the byline is our imprint.
          </p>
        }
      />

      <section aria-label="Our process" className="container-luxe mt-20">
        <HowItWorks steps={steps} />
      </section>

      <section aria-labelledby="promise" className="container-luxe mt-24 grid gap-6 lg:grid-cols-2">
        <div className="glass rounded-[28px] p-8" data-reveal>
          <h2 id="promise" className="font-display text-2xl font-bold text-ink">
            What we promise
          </h2>
          <ul className="mt-6 space-y-4 text-muted">
            {[
              "Every book page says it was written with AI.",
              "No fake author names, photos or biographies.",
              "No fake reviews or ratings — only verified readers can review.",
              "A free sample of every title, so you can judge the writing yourself.",
              "Errors reported to us are corrected in the next edition, which you can re-download.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <Check className="mt-1 h-4 w-4 shrink-0 text-gold" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="glass rounded-[28px] p-8" data-reveal>
          <h2 className="font-display text-2xl font-bold text-ink">What our books are not</h2>
          <ul className="mt-6 space-y-4 text-muted">
            {[
              "Not professional advice. Health, money and business titles are general education — talk to a qualified professional about your situation.",
              "Not the work of a named human author, and we never suggest otherwise.",
              "Not infallible. AI can make mistakes and so can we; that's why we edit, check and fix.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <X className="mt-1 h-4 w-4 shrink-0 text-gold" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-luxe mt-16">
        <p className="mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border border-line p-6 text-muted" data-reveal>
          <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-gold" aria-hidden />
          <span>
            Found a mistake in one of our books? Tell us through the{" "}
            <TLink href="/contact" className="font-semibold text-gold hover:underline">
              contact page
            </TLink>
            . We read every report and fix confirmed errors.
          </span>
        </p>
      </section>
    </div>
  );
}
