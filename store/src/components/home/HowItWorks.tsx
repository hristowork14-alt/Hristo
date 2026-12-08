"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BookOpenText, CreditCard, Download, Eye, FileCheck2, Lightbulb, PenLine, ScanSearch, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { StepVisual, type StepVisualName } from "@/components/home/StepVisuals";
import { GoldShape } from "@/components/motion/GoldShape";
import { useMotion } from "@/components/motion/MotionProvider";
import { getLenis } from "@/components/motion/SmoothScroll";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

const ICONS = { BookOpenText, CreditCard, Download, Sparkles, Lightbulb, PenLine, ScanSearch, ShieldCheck, Eye, FileCheck2 } satisfies Record<string, LucideIcon>;
export type StoryIcon = keyof typeof ICONS;
export interface StoryStep {
  icon: StoryIcon;
  kicker: string;
  title: string;
  body: string;
  /** Animated line-art shown on the step's card. */
  visual?: StepVisualName;
}

const defaultSteps: StoryStep[] = [
  {
    icon: "BookOpenText",
    visual: "publish",
    kicker: "01 — Discover",
    title: "Read before you buy",
    body: "Every book opens with a free sample in our on-site reader. No email required, no download, no strings.",
  },
  {
    icon: "CreditCard",
    visual: "secure",
    kicker: "02 — Checkout",
    title: "Pay securely in USD or EUR",
    body: "Stripe handles payment as merchant of record, including sales tax and VAT. Cards, Apple Pay and Google Pay where available.",
  },
  {
    icon: "Download",
    visual: "download",
    kicker: "03 — Download",
    title: "Instant, personal PDF",
    body: "Your book appears in My Library the moment payment clears — a fresh PDF stamped with your email, ready for any device.",
  },
  {
    icon: "Sparkles",
    visual: "orbit",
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
  const barX = useRef<HTMLDivElement>(null);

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
        if (barX.current) barX.current.style.transform = `scaleX(${self.progress})`;
      },
    });
    return () => st.kill();
  }, [pinned, steps.length]);

  /** Clicking a step title scrolls the pinned story to that step. */
  const goTo = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    const y = top + span * ((i + 0.5) / steps.length);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  if (!pinned) {
    return (
      <ol className="grid gap-5 md:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.title} className="card relative overflow-hidden p-7" data-reveal data-tilt style={{ ["--reveal-delay" as string]: `${i * 90}ms` }}>
            {s.visual ? <StepVisual name={s.visual} className="-mx-2 mb-2 h-32 w-[calc(100%+1rem)]" /> : <Icon name={s.icon} className="h-6 w-6 text-gold" />}
            <p className="mt-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-gold">
              {s.visual ? <Icon name={s.icon} className="h-4 w-4" /> : null}
              {s.kicker}
            </p>
            <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-ink">{s.title}</h3>
            <p className="mt-3 leading-relaxed text-muted">{s.body}</p>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div ref={section} className="relative" style={{ height: `${steps.length * 75}vh` }} data-pin>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center pt-16 lg:flex-row lg:items-center lg:pt-0">
        <GoldShape variant="cube" size={96} className="absolute left-[34%] top-[13%] hidden opacity-70 lg:block" />
        <GoldShape variant="gyro" size={78} className="absolute bottom-[11%] left-[6%] hidden opacity-60 lg:block" />
        <div className="relative grid w-full items-center gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          {/* Desktop: the step titles on the left. */}
          <ol className="relative hidden space-y-3 pl-8 lg:block">
            <div className="absolute bottom-2 left-0 top-2 w-px bg-line" aria-hidden />
            <div ref={bar} className="absolute left-0 top-2 h-[calc(100%-1rem)] w-px origin-top bg-gold" style={{ transform: "scaleY(0)" }} aria-hidden />
            {steps.map((s, i) => (
              <li key={s.title} className={cn("transition-opacity duration-500", i === active ? "opacity-100" : "opacity-40 hover:opacity-70")}>
                <button type="button" onClick={() => goTo(i)} className="group block text-left" aria-current={i === active ? "step" : undefined} data-click-fx>
                  <span className="block text-xs font-bold uppercase tracking-[0.2em] text-gold">{s.kicker}</span>
                  <span
                    className={cn(
                      "mt-1 block origin-left font-display text-3xl font-bold tracking-tight text-ink transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      i === active ? "scale-100" : "scale-[0.68]",
                    )}
                  >
                    {s.title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {/* Phones and tablets: numbered step buttons with a progress bar. */}
          <div className="lg:hidden">
            <ol className="flex items-center justify-between gap-2">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={s.title}
                    aria-current={i === active ? "step" : undefined}
                    data-click-fx
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-full border font-display text-xs font-bold transition-[transform,background-color,color,border-color] duration-500",
                      i === active ? "scale-110 border-gold bg-gold text-[var(--bg)]" : i < active ? "border-gold/60 text-gold" : "border-line-strong text-faint",
                    )}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </button>
                </li>
              ))}
            </ol>
            <div className="relative mt-3 h-px w-full bg-line" aria-hidden>
              <div ref={barX} className="absolute inset-0 origin-left bg-gold" style={{ transform: "scaleX(0)" }} />
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-gold" aria-live="polite">
              {steps[active]?.kicker}
            </p>
          </div>
          <div className="relative h-[min(60svh,500px)] [perspective:1400px] lg:h-[460px]">
            {steps.map((s, i) => {
              const on = i === active;
              return (
                <div
                  key={s.title}
                  className={cn(
                    "glass-strong metal-border absolute inset-0 overflow-hidden rounded-[28px] transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    on && "is-active",
                  )}
                  style={{
                    opacity: on ? 1 : i < active ? 0 : 0.5,
                    transform: on ? "translateZ(0) rotateX(0deg)" : i < active ? "translateY(-60px) rotateX(18deg) scale(0.94)" : `translateY(${(i - active) * 18}px) translateZ(${-(i - active) * 60}px)`,
                    zIndex: steps.length - Math.abs(i - active),
                  }}
                  aria-hidden={!on}
                >
                  {/* Only the active card shows its content, so nothing ghosts through the stack. */}
                  <div className={cn("absolute inset-0 transition-opacity duration-500", on ? "opacity-100 delay-150" : "opacity-0")}>
                    {s.visual ? (
                      <StepVisual name={s.visual} className="absolute left-[8%] top-[9%] h-[42%] w-[84%] lg:left-auto lg:right-[5%] lg:top-[6%] lg:h-[50%] lg:w-[56%]" />
                    ) : null}
                    <span className="absolute left-6 top-5 font-display text-sm font-bold tracking-[0.25em] text-gold/80 lg:left-10 lg:top-9">
                      {String(i + 1).padStart(2, "0")} <span className="text-faint">/ {String(steps.length).padStart(2, "0")}</span>
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-6 pt-14 lg:p-10 lg:pt-20" style={{ background: "linear-gradient(to top, var(--surface-strong) 58%, transparent)" }}>
                      <Icon name={s.icon} className="h-7 w-7 text-gold lg:h-8 lg:w-8" />
                      <p className="mt-3 font-display text-2xl font-bold tracking-tight text-ink lg:mt-5 lg:text-4xl">{s.title}</p>
                      <p className="mt-2 max-w-lg leading-relaxed text-muted lg:mt-3 lg:text-lg">{s.body}</p>
                    </div>
                  </div>
                </div>
              );
            })}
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
