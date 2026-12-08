"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useMotion } from "@/components/motion/MotionProvider";
import { CssBook } from "@/components/three/CssBook";

gsap.registerPlugin(ScrollTrigger);

const HeroScene = dynamic(() => import("@/components/three/HeroScene"), { ssr: false });

/**
 * The home hero. On capable desktops the section is pinned while you scroll:
 * the 3D book swings to the centre and opens, pages fan out, and the copy
 * hands over to a second message. Elsewhere it is a calm static layout.
 */
export function HeroExperience({
  covers,
  intro,
  outro,
}: {
  covers: { url: string | null; accent: string | null }[];
  intro: React.ReactNode;
  outro: React.ReactNode;
}) {
  const { tier, ready, webgl, compact } = useMotion();
  const section = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const outroRef = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const full = ready && tier === "full" && webgl;

  useEffect(() => {
    if (!full || !section.current) return;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => (progress.current = self.progress),
      });
      gsap.fromTo(
        introRef.current,
        { opacity: 1, y: 0 },
        { opacity: 0, y: -90, ease: "none", scrollTrigger: { trigger: section.current, start: "top top", end: "30% top", scrub: true } },
      );
      if (compact && scrim.current) {
        // Phones: the scrim behind the intro fades with it, revealing the open book.
        gsap.fromTo(scrim.current, { opacity: 1 }, { opacity: 0, ease: "none", scrollTrigger: { trigger: section.current, start: "top top", end: "35% top", scrub: true } });
      }
      gsap.fromTo(
        outroRef.current,
        { opacity: 0, y: 60 },
        { opacity: 1, y: 0, ease: "none", scrollTrigger: { trigger: section.current, start: "45% top", end: "70% top", scrub: true } },
      );
    }, section);
    return () => ctx.revert();
  }, [full, compact]);

  return (
    <section ref={section} className="hero-pin relative" aria-label="Introduction">
      <div className="hero-sticky relative min-h-[100svh] overflow-hidden">
        {full ? <HeroScene progress={progress} covers={covers} /> : null}
        {full ? (
          <div
            ref={scrim}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1]"
            style={{
              background: compact
                ? "linear-gradient(180deg, color-mix(in oklab, var(--bg) 72%, transparent) 0%, color-mix(in oklab, var(--bg) 72%, transparent) 78%, transparent 96%)"
                : "linear-gradient(90deg, var(--bg) 0%, color-mix(in oklab, var(--bg) 70%, transparent) 30%, transparent 58%)",
            }}
          />
        ) : null}
        <div className="container-luxe relative z-10 flex min-h-[100svh] flex-col justify-center pb-16 pt-32 lg:pt-28">
          <div ref={introRef} className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
            <div>{intro}</div>
            <div className={full ? "hidden" : "block"}>
              <CssBook animate={ready && tier !== "static"} />
            </div>
          </div>
          {full ? (
            <div ref={outroRef} className="pointer-events-none absolute inset-0 flex items-end pb-8 opacity-0 lg:items-center lg:pb-0">
              <div className="container-luxe">
                <div className="pointer-events-auto ml-auto max-w-md lg:mr-[2%]">{outro}</div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
