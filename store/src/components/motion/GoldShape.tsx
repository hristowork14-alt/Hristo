"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "@/components/motion/MotionProvider";
import { cn } from "@/lib/utils";

/**
 * Decorative gold 3D object built with CSS 3D (no extra WebGL context).
 * It slowly rotates on its own and leans toward the cursor on desktop.
 * Purely decorative: aria-hidden and pointer-events: none, so it never
 * blocks content. It only animates while on screen.
 */
export function GoldShape({ variant = "cube", size = 140, className }: { variant?: "cube" | "gyro"; size?: number; className?: string }) {
  const { tier, ready } = useMotion();
  const root = useRef<HTMLDivElement>(null);
  const lean = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || tier !== "full" || !root.current || !lean.current) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = root.current;
    const inner = lean.current;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let raf = 0;
    let visible = false;

    const frame = () => {
      raf = 0;
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      inner.style.transform = `rotateX(${cur.y.toFixed(2)}deg) rotateY(${cur.x.toFixed(2)}deg)`;
      if (Math.abs(target.x - cur.x) > 0.05 || Math.abs(target.y - cur.y) > 0.05) raf = requestAnimationFrame(frame);
    };
    const onMove = (e: PointerEvent) => {
      if (!visible) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      target.x = Math.max(-1, Math.min(1, dx * 2)) * 32;
      target.y = Math.max(-1, Math.min(1, -dy * 2)) * 24;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [ready, tier]);

  const half = size / 2;
  return (
    <div ref={root} aria-hidden="true" className={cn("fx-decor pointer-events-none select-none", className)} style={{ width: size, height: size, perspective: size * 6 }}>
      <div ref={lean} className="h-full w-full [transform-style:preserve-3d]" style={{ willChange: "transform" }}>
        <div className={cn("relative h-full w-full [transform-style:preserve-3d]", variant === "cube" ? "fx-tumble" : "fx-tumble-slow")}>
          {variant === "cube" ? (
            <>
              {[
                `translateZ(${half}px)`,
                `rotateY(180deg) translateZ(${half}px)`,
                `rotateY(90deg) translateZ(${half}px)`,
                `rotateY(-90deg) translateZ(${half}px)`,
                `rotateX(90deg) translateZ(${half}px)`,
                `rotateX(-90deg) translateZ(${half}px)`,
              ].map((t) => (
                <span key={t} className="fx-face absolute inset-0" style={{ transform: t }} />
              ))}
              <span className="fx-ring absolute inset-[18%] rounded-full" style={{ transform: "rotateX(70deg)" }} />
              <span className="fx-core absolute inset-[38%] rounded-full" />
            </>
          ) : (
            <>
              <span className="fx-ring absolute inset-0 rounded-full" />
              <span className="fx-ring absolute inset-[9%] rounded-full" style={{ transform: "rotateY(70deg)" }} />
              <span className="fx-ring absolute inset-[18%] rounded-full" style={{ transform: "rotateX(70deg)" }} />
              <span className="fx-core absolute inset-[42%] rounded-full" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
