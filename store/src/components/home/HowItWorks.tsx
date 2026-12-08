"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BookOpenText, CreditCard, Download, Eye, FileCheck2, Lightbulb, PenLine, ScanSearch, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { useMotion } from "@/components/motion/MotionProvider";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const ICONS = { BookOpenText, CreditCard, Download, Sparkles, Lightbulb, PenLine, ScanSearch, ShieldCheck, Eye, FileCheck2 } satisfies Record<string, LucideIcon>;
export type StoryIcon = keyof typeof ICONS;
export interface StoryStep {
  icon: StoryIcon;
  kicker: string;
  title: string;
  body: string;
}

const defaultSteps: StoryStep[] = [
  {
    icon: "BookOpenText",
    kicker: "01 — Discover",
    title: "Read before you buy",
    body: "Every book opens with a free sample in our on-site reader. No email required, no download, no strings.",
  },
  {
    icon: "CreditCard",
    kicker: "02 — Checkout",
    title: "Pay securely in USD or EUR",
    body: "Stripe handles payment as merchant of record, including sales tax and VAT. Cards, Apple Pay and Google Pay where available.",
  },
  {
    icon: "Download",
    kicker: "03 — Download",
    title: "Instant, personal PDF",
    body: "Your book appears in My Library the moment payment clears — a fresh PDF stamped with your email, ready for any device.",
  },
  {
    icon: "Sparkles",
    kicker: "04 — Keep",
    title: "Yours for good",
    body: "Purchases never expire. Or join the membership and read the entire library for one monthly price.",
  },
];

/** Scroll-driven story: the section pins while each step takes the stage. */
export function HowItWorks({ steps = defaultSteps }: { steps?: StoryStep[] }) {
  const { tier, ready } = useMotion();
  const pinned = ready && tier === "full";
  const section = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pinned || !section.current) return;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const i = Math.min(steps.length - 1, Math.floor(self.progress * steps.length * 0.999));
        setActive(i);
        if (bar.current) bar.current.style.transform = `scaleY(${self.progress})`;
      },
    });
    return () => st.kill();
  }, [pinned, steps.length]);

  if (!pinned) {
    return (
      <ol className="grid gap-5 md:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.title} className="card p-7" data-reveal style={{ ["--reveal-delay" as string]: `${i * 90}ms` }}>
            <Icon name={s.icon} className="h-6 w-6 text-gold" />
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-gold">{s.kicker}</p>
            <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-ink">{s.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div ref={section} className="relative" style={{ height: `${steps.length * 75}vh` }}>
      <div className="sticky top-0 flex h-screen items-center">
        <div className="grid w-full items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <ol className="relative space-y-3 pl-8">
            <div className="absolute bottom-2 left-0 top-2 w-px bg-line" aria-hidden />
            <div ref={bar} className="absolute left-0 top-2 h-[calc(100%-1rem)] w-px origin-top bg-gold" style={{ transform: "scaleY(0)" }} aria-hidden />
            {steps.map((s, i) => (
              <li key={s.title} className={cn("transition-all duration-500", i === active ? "opacity-100" : "opacity-35")}>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{s.kicker}</p>
                <p className={cn("mt-1 font-display font-bold tracking-tight text-ink transition-all duration-500", i === active ? "text-3xl" : "text-xl")}>{s.title}</p>
              </li>
            ))}
          </ol>
          <div className="relative h-[420px] [perspective:1400px]">
            {steps.map((s, i) => (
              <div
                key={s.title}
                className="glass-strong metal-border absolute inset-0 flex flex-col justify-end rounded-[28px] p-10 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  opacity: i === active ? 1 : i < active ? 0 : 0.35,
                  transform: i === active ? "translateZ(0) rotateX(0deg)" : i < active ? "translateY(-60px) rotateX(18deg) scale(0.94)" : `translateY(${(i - active) * 26}px) translateZ(${-(i - active) * 60}px)`,
                  zIndex: steps.length - Math.abs(i - active),
                }}
                aria-hidden={i !== active}
              >
                <Icon name={s.icon} className="h-10 w-10 text-gold" />
                <p className="mt-8 font-display text-3xl font-bold tracking-tight text-ink md:text-4xl">{s.title}</p>
                <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted">{s.body}</p>
                <span className="absolute right-10 top-8 font-display text-[120px] font-black leading-none text-gold/10">{String(i + 1).padStart(2, "0")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Icon({ name, className }: { name: StoryIcon; className?: string }) {
  const C = ICONS[name];
  return <C className={className} aria-hidden />;
}
