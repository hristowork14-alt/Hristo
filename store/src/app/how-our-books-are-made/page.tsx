import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, Ban, BookOpen, Bot, GraduationCap, MessageSquareWarning, PenOff, RefreshCw, ScanSearch, ShieldCheck, UserX, type LucideIcon } from "lucide-react";
import { HowItWorks, type StoryStep } from "@/components/home/HowItWorks";
import { GoldShape } from "@/components/motion/GoldShape";
import { TLink } from "@/components/motion/PageTurn";
import { PageHero } from "@/components/ui/PageHero";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: "How our books are made",
  description: `Every ${brand.imprint} title is written with AI and shaped by people. Here is exactly how, and what that means for you.`,
};

const steps: StoryStep[] = [
  { icon: "Lightbulb", visual: "spark", kicker: "01 — Idea", title: "We choose the subject", body: "We pick topics and stories readers ask for, then write a detailed brief: who the book is for, what it must cover, and what it must not claim." },
  { icon: "PenLine", visual: "typing", kicker: "02 — Draft", title: "AI writes the first draft", body: "The manuscript is written with large language models, chapter by chapter, from our outline and style guide." },
  { icon: "Eye", visual: "edit", kicker: "03 — Edit", title: "People shape it", body: "We read every draft, restructure, cut repetition and rewrite passages that fall flat. Books that don't reach our standard don't ship." },
  { icon: "ScanSearch", visual: "scan", kicker: "04 — Check", title: "Claims are checked", body: "For non-fiction we check facts, figures and names against reliable sources, and remove anything we can't stand behind." },
  { icon: "FileCheck2", visual: "publish", kicker: "05 — Publish", title: "Designed and released", body: "Each title gets an original cover, careful typesetting and a free sample — and is published under our imprint, never a made-up author." },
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

      <section aria-labelledby="promise" className="container-luxe relative mt-24">
        <GoldShape variant="gyro" size={110} className="absolute -left-4 -top-20 hidden opacity-60 xl:block 2xl:-left-16" />
        <GoldShape variant="cube" size={84} className="absolute -bottom-16 -right-2 hidden opacity-60 xl:block 2xl:-right-12" />
        {/* Smaller versions in the free space above the cards on phones and tablets. */}
        <GoldShape variant="cube" size={58} className="absolute -top-[74px] right-6 opacity-70 xl:hidden" />
        <GoldShape variant="gyro" size={46} className="absolute -top-[58px] left-8 opacity-55 xl:hidden" />
        <div className="grid gap-6 lg:grid-cols-2">
          <PointCard
            id="promise"
            eyebrow="Our commitments"
            title="What we promise"
            badge={BadgeCheck}
            points={[
              { icon: Bot, text: "Every book page says AI wrote it." },
              { icon: UserX, text: "No fake authors, photos or biographies." },
              { icon: ShieldCheck, text: "No fake reviews — verified readers only." },
              { icon: BookOpen, text: "A free sample of every title." },
              { icon: RefreshCw, text: "Reported errors fixed — re-download free." },
            ]}
          />
          <PointCard
            eyebrow="Honest limits"
            title="What our books are not"
            badge={Ban}
            delay={120}
            points={[
              { icon: GraduationCap, text: "Not professional advice — general education only." },
              { icon: PenOff, text: "Never presented as a human author's work." },
              { icon: ScanSearch, text: "Not infallible — so we edit, check, fix." },
            ]}
          />
        </div>
      </section>

      <section className="container-luxe mt-12">
        <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-4 rounded-2xl border border-gold/30 bg-surface px-5 py-4 text-center sm:flex-row sm:text-left" data-reveal data-tilt>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/40 text-gold">
            <MessageSquareWarning className="h-5 w-5" aria-hidden />
          </span>
          <p className="flex-1 text-sm text-muted">
            <strong className="block font-semibold text-ink">Found a mistake in a book?</strong>
            We read every report and fix confirmed errors.
          </p>
          <TLink href="/contact" className="btn btn-ghost shrink-0 !px-5 !py-2.5 text-sm">
            Contact us <ArrowRight className="h-4 w-4" aria-hidden />
          </TLink>
        </div>
      </section>
    </div>
  );
}

function PointCard({
  id,
  eyebrow,
  title,
  badge: Badge,
  points,
  delay = 0,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  badge: LucideIcon;
  points: { icon: LucideIcon; text: string }[];
  delay?: number;
}) {
  return (
    <div className="glass relative rounded-[28px] p-8 md:p-10" data-reveal data-tilt style={{ ["--reveal-delay" as string]: `${delay}ms` }}>
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-gold/40 bg-gold/10 text-gold">
          <Badge className="h-6 w-6" strokeWidth={1.6} aria-hidden />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>
          <h2 id={id} className="mt-1 font-display text-2xl font-bold tracking-tight text-ink md:text-[1.7rem]">
            {title}
          </h2>
        </div>
      </div>
      <div className="mt-6 h-px bg-gradient-to-r from-gold/40 via-line to-transparent" aria-hidden />
      <ul className="mt-6 space-y-4">
        {points.map(({ icon: I, text }) => (
          <li key={text} className="flex items-center gap-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/30 text-gold">
              <I className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden />
            </span>
            <span className="font-semibold text-ink">{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
