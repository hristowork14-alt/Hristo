"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

interface Star {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: 0 | 1 | 2;
  tw: number;
  tws: number;
  glow: number; // 0..1, lit by the cursor, fades back over ~1s
}

const HOVER_RADIUS = 80;
const FADE_MS = 1000;

/** Pre-rendered soft glow so each star is one cheap drawImage per frame. */
function sprite(rgb: string, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.18, `rgba(${rgb}, 0.85)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.22)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * Star field behind the whole site, on a single canvas.
 * Stars drift slowly and twinkle. On devices with a mouse, stars within ~80px
 * of the cursor light up gold (brighter, slightly larger, with a halo) and
 * fade back over about a second. On touch screens the same glow follows your
 * finger while you touch or swipe. Small screens get fewer stars; reduced-motion
 * users get no canvas at all.
 */
export function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { tier, ready, compact } = useMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !ready || tier === "static") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const full = tier === "full";
    const hoverEnabled = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const touchEnabled = full && !hoverEnabled;
    const dpr = Math.min(window.devicePixelRatio || 1, full ? 1.5 : 1);
    let w = 0;
    let h = 0;
    let raf = 0;
    let running = true;
    let last = performance.now();
    const mouse = { x: -9999, y: -9999, active: false };
    let light = document.documentElement.dataset.theme === "light";
    let stars: Star[] = [];

    const palettes = {
      dark: ["243, 217, 139", "255, 241, 199", "140, 165, 255"],
      light: ["154, 112, 30", "120, 92, 40", "46, 72, 150"],
    };
    const makeSprites = () => {
      const p = light ? palettes.light : palettes.dark;
      return { base: p.map((rgb) => sprite(rgb)), gold: sprite(light ? "170, 120, 20" : "255, 214, 120", 96) };
    };
    let sprites = makeSprites();

    /** Jittered grid: natural-looking but evenly spread (no clumps or gaps). */
    const seed = () => {
      const area = w * h;
      const count = full
        ? compact
          ? Math.round(Math.min(240, Math.max(120, area / 2600)))
          : Math.round(Math.min(440, Math.max(220, area / 3800))) : Math.round(Math.min(130, Math.max(60, area / 5200)));
      const cell = Math.sqrt(area / count);
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const out: Star[] = [];
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          if (out.length >= count) break;
          const big = Math.random() < 0.08;
          out.push({
            x: (gx + Math.random()) * cell,
            y: (gy + Math.random()) * cell,
            vx: (Math.random() - 0.5) * 0.05,
            vy: (Math.random() - 0.5) * 0.05 - 0.015,
            r: big ? 1.4 + Math.random() * 0.9 : 0.35 + Math.pow(Math.random(), 2.2) * 1.1,
            hue: (Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2) as 0 | 1 | 2,
            tw: Math.random() * Math.PI * 2,
            tws: 0.0006 + Math.random() * 0.0014,
            glow: 0,
          });
        }
      }
      stars = out;
    };

    const resize = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      const reseed = Math.abs(nw - w) > 80 || Math.abs(nh - h) > 160 || !stars.length;
      w = nw;
      h = nh;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reseed) seed();
    };
    resize();

    const step = (t: number) => {
      if (!running) return;
      const dt = Math.min(64, t - last);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = light ? "source-over" : "lighter";
      const base = light ? 0.38 : 0.6;
      const fade = dt / FADE_MS;
      const mx = mouse.x;
      const my = mouse.y;
      const r2 = HOVER_RADIUS * HOVER_RADIUS;

      for (const s of stars) {
        s.x += s.vx * dt * 0.06;
        s.y += s.vy * dt * 0.06;
        if (s.x < -8) s.x = w + 8;
        else if (s.x > w + 8) s.x = -8;
        if (s.y < -8) s.y = h + 8;
        else if (s.y > h + 8) s.y = -8;

        if (mouse.active) {
          const dx = s.x - mx;
          const dy = s.y - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const lit = 1 - (Math.sqrt(d2) / HOVER_RADIUS) * 0.35;
            if (lit > s.glow) s.glow = lit;
          }
        }
        if (s.glow > 0) s.glow = Math.max(0, s.glow - fade);

        const twinkle = 0.6 + Math.sin(t * s.tws + s.tw) * 0.4;
        const gl = s.glow * s.glow * (3 - 2 * s.glow); // smoothstep for a soft fade
        const size = s.r * 7 * (1 + gl * 0.7);
        ctx.globalAlpha = Math.min(1, base * twinkle + gl * 0.55);
        ctx.drawImage(sprites.base[s.hue], s.x - size / 2, s.y - size / 2, size, size);
        if (gl > 0.01) {
          const halo = (s.r * 10 + 14) * (0.6 + gl * 0.6);
          ctx.globalAlpha = gl * (light ? 0.55 : 0.8);
          ctx.drawImage(sprites.gold, s.x - halo / 2, s.y - halo / 2, halo, halo);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame((t) => {
      last = t;
      step(t);
    });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onLeave = () => (mouse.active = false);
    // Touch: stars light up under the finger while it touches or swipes.
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      mouse.x = t.clientX;
      mouse.y = t.clientY;
      mouse.active = true;
    };
    const onVis = () => {
      running = !document.hidden;
      cancelAnimationFrame(raf);
      if (running) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    };
    const themeObs = new MutationObserver(() => {
      light = document.documentElement.dataset.theme === "light";
      sprites = makeSprites();
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    window.addEventListener("resize", resize);
    if (hoverEnabled) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    if (touchEnabled) {
      window.addEventListener("touchstart", onTouch, { passive: true });
      window.addEventListener("touchmove", onTouch, { passive: true });
      window.addEventListener("touchend", onLeave, { passive: true });
      window.addEventListener("touchcancel", onLeave, { passive: true });
    }
    document.addEventListener("visibilitychange", onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      themeObs.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onLeave);
      window.removeEventListener("touchcancel", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tier, ready, compact]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
