"use client";

import { useMotion } from "@/components/motion/MotionProvider";

export function MotionToggle() {
  const { pref, setPref } = useMotion();
  const reduced = pref === "reduced";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={reduced}
      onClick={() => setPref(reduced ? "auto" : "reduced")}
      className="inline-flex items-center gap-2 text-xs text-muted transition hover:text-ink"
    >
      <span className={`relative h-4 w-7 rounded-full border border-line-strong transition ${reduced ? "bg-gold" : ""}`}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full transition-all ${reduced ? "left-3.5 bg-on-gold" : "left-0.5 bg-muted"}`} />
      </span>
      Reduce motion
    </button>
  );
}
