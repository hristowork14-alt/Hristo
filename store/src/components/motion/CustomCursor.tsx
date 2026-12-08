"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

/**
 * Gold ring around the pointer (desktop, full motion only).
 *
 * The real system pointer stays visible, so the position you see is never
 * delayed. The ring is positioned with translate3d once per animation frame and
 * eases in very lightly (lerp 0.45), so it keeps up with fast movements. Pointer
 * events only record coordinates; all DOM writes happen in a single rAF, and the
 * loop sleeps when the ring has caught up.
 *
 * On touch screens the ring appears around your finger when you touch, follows it
 * while you drag, and fades out shortly after you lift it.
 */
export function CustomCursor() {
  const { tier, ready, touch } = useMotion();
  const ring = useRef<HTMLDivElement>(null);
  const labelEl = useRef<HTMLSpanElement>(null);
  const enabled = ready && tier === "full";

  useEffect(() => {
    if (!enabled || !ring.current) return;
    const el = ring.current;
    const lbl = labelEl.current;
    const LERP = 0.45;
    const target = { x: -100, y: -100 };
    const pos = { x: -100, y: -100 };
    let scale = 1;
    let targetScale = 1;
    let visible = false;
    let seen = false;
    let down = false;
    let hover = false;
    let label = "";
    let raf = 0;
    let lastTarget: EventTarget | null = null;

    const render = () => {
      raf = 0;
      pos.x += (target.x - pos.x) * LERP;
      pos.y += (target.y - pos.y) * LERP;
      targetScale = (touch ? 1.6 : 1) * (hover ? 1.7 : 1) * (down ? 0.82 : 1);
      scale += (targetScale - scale) * 0.35;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${scale})`;
      const settled = Math.abs(target.x - pos.x) < 0.1 && Math.abs(target.y - pos.y) < 0.1 && Math.abs(targetScale - scale) < 0.002;
      if (settled) {
        pos.x = target.x;
        pos.y = target.y;
        scale = targetScale;
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${scale})`;
      } else {
        raf = requestAnimationFrame(render);
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const setVisible = (v: boolean) => {
      if (v === visible) return;
      visible = v;
      el.style.opacity = v ? "1" : "0";
    };

    // Hover state is only recomputed when the element under the pointer changes.
    const inspect = (t: Element | null) => {
      const field = t?.closest("input, textarea, select, [contenteditable='true']");
      setVisible(!field);
      hover = Boolean(t?.closest("a, button, [role='button'], label, summary, [data-cursor]"));
      const next = (t?.closest("[data-cursor]") as HTMLElement | null)?.dataset.cursor ?? "";
      if (next !== label && lbl) {
        label = next;
        lbl.textContent = next;
        el.dataset.label = next ? "1" : "";
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (!seen) {
        seen = true;
        pos.x = target.x;
        pos.y = target.y;
      }
      if (e.target !== lastTarget) {
        lastTarget = e.target;
        inspect(e.target as Element | null);
      } else if (!visible && !(e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable='true']")) {
        setVisible(true);
      }
      kick();
    };
    const onDown = () => {
      down = true;
      kick();
    };
    const onUp = () => {
      down = false;
      kick();
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) setVisible(false);
    };

    /* Touch: the ring sits around the finger and fades after it lifts. */
    let hideTimer = 0;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      window.clearTimeout(hideTimer);
      target.x = pos.x = t.clientX;
      target.y = pos.y = t.clientY;
      inspect(e.target as Element | null);
      down = true;
      kick();
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      target.x = t.clientX;
      target.y = t.clientY;
      kick();
    };
    const onTouchEnd = () => {
      down = false;
      hover = false;
      kick();
      hideTimer = window.setTimeout(() => setVisible(false), 260);
    };

    if (touch) {
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: true });
      window.addEventListener("touchend", onTouchEnd, { passive: true });
      window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    } else {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      document.addEventListener("pointerout", onOut, { passive: true });
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(hideTimer);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerout", onOut);
    };
  }, [enabled, touch]);

  if (!enabled) return null;
  return (
    <div
      ref={ring}
      aria-hidden="true"
      className="cursor-ring pointer-events-none fixed left-0 top-0 z-[200] flex h-9 w-9 items-center justify-center rounded-full border border-gold/80 opacity-0"
      style={{ transform: "translate3d(-100px, -100px, 0)", boxShadow: "0 0 22px -6px var(--glow)", willChange: "transform" }}
    >
      <span ref={labelEl} className="text-[6px] font-bold uppercase tracking-[0.18em] text-gold" />
    </div>
  );
}
