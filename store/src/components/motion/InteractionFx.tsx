"use client";

import { useEffect } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

const TILT_MAX = 6; // degrees
const CLICK_TARGETS = "button, .btn, [data-tilt], .card, [data-click-fx], h1, h2, h3, summary";

/**
 * Site-wide micro-interactions, wired with event delegation (one set of
 * listeners for the whole page):
 *
 * - Tilt: any element marked `data-tilt` leans up to 6° toward the cursor,
 *   with a soft gold light reflection that follows the pointer (desktop,
 *   full motion only). One DOM write per animation frame.
 * - Click feedback: buttons, cards, step titles and headings give a quick
 *   scale pulse (Web Animations, composited on top of any existing transform)
 *   and a gold ripple at the click point. Under 400 ms, transform/opacity only.
 *
 * Both are off for reduced-motion users.
 */
export function InteractionFx() {
  const { tier, ready } = useMotion();

  useEffect(() => {
    if (!ready || tier === "static") return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const tiltOn = tier === "full" && finePointer;

    /* ── Tilt ─────────────────────────────────────────────────────────── */
    let current: HTMLElement | null = null;
    let raf = 0;
    const pointer = { x: 0, y: 0 };

    const release = (el: HTMLElement) => {
      el.style.transition = "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = "";
      el.classList.remove("is-tilting");
      window.setTimeout(() => {
        if (el !== current) el.style.transition = "";
      }, 650);
    };
    const frame = () => {
      raf = 0;
      const el = current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (pointer.x - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (pointer.y - r.top) / r.height));
      // Large panels tilt less so they never feel wobbly.
      const max = TILT_MAX * Math.min(1, 420 / Math.max(r.width, r.height, 1)) + 1.5;
      const rx = (0.5 - py) * 2 * Math.min(max, TILT_MAX);
      const ry = (px - 0.5) * 2 * Math.min(max, TILT_MAX);
      el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      el.style.setProperty("--tilt-x", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--tilt-y", `${(py * 100).toFixed(1)}%`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const el = (e.target as Element | null)?.closest?.("[data-tilt]") as HTMLElement | null;
      if (el !== current) {
        if (current) release(current);
        current = el;
        if (el) {
          el.style.transition = "transform 0.2s ease-out";
          el.classList.add("is-tilting");
        }
      }
      if (current && !raf) raf = requestAnimationFrame(frame);
    };
    const onLeaveWindow = () => {
      if (current) release(current);
      current = null;
    };

    /* ── Click feedback ───────────────────────────────────────────────── */
    const layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    layer.className = "fx-ripple-layer";
    document.body.appendChild(layer);
    const pool = Array.from({ length: 4 }, () => {
      const s = document.createElement("span");
      s.className = "fx-ripple";
      layer.appendChild(s);
      return s;
    });
    let next = 0;

    const ripple = (x: number, y: number) => {
      const s = pool[next++ % pool.length];
      s.getAnimations().forEach((a) => a.cancel());
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.animate(
        [
          { transform: "translate(-50%, -50%) scale(0.15)", opacity: 0.75 },
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0 },
        ],
        { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    };
    const pulse = (el: Element) => {
      const r = el.getBoundingClientRect();
      const big = r.width * r.height > 120_000;
      const depth = el.matches("h1, h2, h3") ? 0.975 : big ? 0.988 : 0.955;
      try {
        el.animate([{ transform: "scale(1)" }, { transform: `scale(${depth})`, offset: 0.35 }, { transform: "scale(1)" }], {
          duration: 320,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          composite: "add",
        });
      } catch {
        /* Older browsers without composite support: skip the pulse. */
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = e.target as Element | null;
      if (!t || t.closest("input, textarea, select, [contenteditable='true'], [data-no-fx]")) return;
      const el = t.closest(CLICK_TARGETS);
      if (!el) return;
      ripple(e.clientX, e.clientY);
      pulse(el);
    };

    if (tiltOn) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeaveWindow);
    }
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (current) release(current);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeaveWindow);
      window.removeEventListener("pointerdown", onDown);
      layer.remove();
    };
  }, [ready, tier]);

  return null;
}
