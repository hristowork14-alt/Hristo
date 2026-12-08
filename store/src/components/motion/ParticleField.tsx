"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: 0 | 1 | 2;
  tw: number;
}

/** A glowing particle field behind the whole site that drifts away from the cursor. */
export function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { tier, ready } = useMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !ready || tier === "static") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const count = tier === "full" ? 150 : 45;
    const dpr = Math.min(window.devicePixelRatio || 1, tier === "full" ? 1.5 : 1);
    let w = 0;
    let h = 0;
    let raf = 0;
    let running = true;
    const mouse = { x: -9999, y: -9999, active: false };
    let light = document.documentElement.dataset.theme === "light";

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ps: P[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18 - 0.05,
      r: Math.random() * 1.7 + 0.4,
      hue: (Math.random() < 0.62 ? 0 : Math.random() < 0.6 ? 1 : 2) as 0 | 1 | 2,
      tw: Math.random() * Math.PI * 2,
    }));

    const palette = () =>
      light
        ? ["154, 112, 30", "120, 92, 40", "46, 72, 150"]
        : ["243, 217, 139", "255, 241, 199", "130, 160, 255"];
    let colors = palette();

    const step = (t: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = light ? "source-over" : "lighter";
      for (const p of ps) {
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 170 * 170) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / 170) * 0.9;
            p.vx += (dx / d) * f * 0.12;
            p.vy += (dy / d) * f * 0.12;
          }
        }
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.vx += (Math.random() - 0.5) * 0.004;
        p.vy += (Math.random() - 0.5) * 0.004 - 0.0008;
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
        const twinkle = 0.55 + Math.sin(t * 0.0012 + p.tw) * 0.35;
        const near = mouse.active ? Math.max(0, 1 - Math.hypot(p.x - mouse.x, p.y - mouse.y) / 220) : 0;
        const alpha = (light ? 0.35 : 0.55) * twinkle + near * 0.45;
        const radius = p.r * (1 + near * 1.4);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 4);
        g.addColorStop(0, `rgba(${colors[p.hue]}, ${alpha})`);
        g.addColorStop(1, `rgba(${colors[p.hue]}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Constellation lines around the cursor
      if (mouse.active && tier === "full") {
        ctx.globalCompositeOperation = "source-over";
        const near = ps.filter((p) => Math.hypot(p.x - mouse.x, p.y - mouse.y) < 200);
        for (let i = 0; i < near.length; i++) {
          for (let j = i + 1; j < near.length; j++) {
            const a = near[i];
            const b = near[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 90) {
              ctx.strokeStyle = `rgba(${colors[0]}, ${(1 - d / 90) * (light ? 0.25 : 0.32)})`;
              ctx.lineWidth = 0.6;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onLeave = () => (mouse.active = false);
    const onVis = () => {
      running = !document.hidden;
      if (running) raf = requestAnimationFrame(step);
      else cancelAnimationFrame(raf);
    };
    const themeObs = new MutationObserver(() => {
      light = document.documentElement.dataset.theme === "light";
      colors = palette();
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      themeObs.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tier, ready]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
