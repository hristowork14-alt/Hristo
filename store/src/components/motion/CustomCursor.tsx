"use client";

import { useEffect, useRef, useState } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

/** Gold ring + dot cursor for desktop. Grows over links and shows labels from data-cursor. */
export function CustomCursor() {
  const { tier, ready } = useMotion();
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const enabled = ready && tier === "full" && typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;

  useEffect(() => {
    if (!enabled) return;
    const html = document.documentElement;
    html.classList.add("has-custom-cursor");
    const pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const ringPos = { ...pos };
    let hover = false;
    // Stay invisible until the pointer first moves, so the ring never sits over text on load.
    let hidden = true;
    let seen = false;
    let down = false;
    let raf = 0;

    const loop = () => {
      ringPos.x += (pos.x - ringPos.x) * 0.18;
      ringPos.y += (pos.y - ringPos.y) * 0.18;
      const scale = (hover ? 1.9 : 1) * (down ? 0.8 : 1);
      if (ring.current) {
        ring.current.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%) scale(${scale})`;
        ring.current.style.opacity = hidden ? "0" : "1";
      }
      if (dot.current) {
        dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${hover ? 0 : 1})`;
        dot.current.style.opacity = hidden ? "0" : "1";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onMove = (e: PointerEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (!seen) {
        seen = true;
        ringPos.x = pos.x;
        ringPos.y = pos.y;
      }
      const t = e.target as Element | null;
      const field = t?.closest("input, textarea, select, [contenteditable='true']");
      hidden = Boolean(field);
      const interactive = t?.closest("a, button, [role='button'], label, summary, [data-cursor]");
      hover = Boolean(interactive);
      const l = (t?.closest("[data-cursor]") as HTMLElement | null)?.dataset.cursor ?? "";
      setLabel((prev) => (prev === l ? prev : l));
    };
    const onDown = () => (down = true);
    const onUp = () => (down = false);
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) hidden = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("pointerout", onOut);
    return () => {
      cancelAnimationFrame(raf);
      html.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerout", onOut);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div
        ref={ring}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[200] flex h-9 w-9 items-center justify-center rounded-full border border-gold/80 transition-[opacity,width,height] duration-200"
        style={{ boxShadow: "0 0 24px -6px var(--glow)", backdropFilter: label ? "blur(2px)" : undefined }}
      >
        {label ? <span className="text-[6px] font-bold uppercase tracking-[0.18em] text-gold">{label}</span> : null}
      </div>
      <div ref={dot} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[201] h-1.5 w-1.5 rounded-full bg-gold transition-opacity" />
    </>
  );
}
