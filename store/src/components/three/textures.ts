"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { brand } from "@/config/brand";

function cssFont(varName: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#9a7634");
  g.addColorStop(0.3, "#f3d98b");
  g.addColorStop(0.55, "#c99a3c");
  g.addColorStop(0.72, "#fff1c7");
  g.addColorStop(1, "#b8862f");
  return g;
}

/** The hero book's front cover, drawn live from the brand settings. */
export function makeBrandCoverTexture() {
  const W = 1024;
  const H = 1536;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, "#03040a");
  bg.addColorStop(0.55, "#0c1535");
  bg.addColorStop(1, "#04050b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.4, W * 0.7);
  glow.addColorStop(0, "rgba(226,195,117,0.35)");
  glow.addColorStop(1, "rgba(226,195,117,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Orbits
  ctx.strokeStyle = goldGradient(ctx, 0, 0, W, H);
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = 0.85 - i * 0.08;
    ctx.lineWidth = i === 3 ? 3 : 1.4;
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.4, 90 + i * 46, 90 + i * 46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Star mark
  ctx.fillStyle = goldGradient(ctx, W / 2 - 80, H * 0.4 - 80, W / 2 + 80, H * 0.4 + 80);
  const cx = W / 2;
  const cy = H * 0.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 120);
  ctx.lineTo(cx + 24, cy - 24);
  ctx.lineTo(cx + 120, cy);
  ctx.lineTo(cx + 24, cy + 24);
  ctx.lineTo(cx, cy + 120);
  ctx.lineTo(cx - 24, cy + 24);
  ctx.lineTo(cx - 120, cy);
  ctx.lineTo(cx - 24, cy - 24);
  ctx.closePath();
  ctx.fill();
  // Dust
  for (let i = 0; i < 140; i++) {
    ctx.globalAlpha = Math.random() * 0.6 + 0.1;
    ctx.fillStyle = "#f6e7c1";
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H * 0.75, Math.random() * 2.2 + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Frame
  ctx.strokeStyle = goldGradient(ctx, 0, 0, W, H);
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, W - 68, H - 68);

  const display = cssFont("--font-unbounded", "sans-serif");
  const sans = cssFont("--font-manrope", "sans-serif");
  ctx.textAlign = "center";
  ctx.fillStyle = "#e8d4a0";
  ctx.font = `600 30px ${sans}`;
  ctx.letterSpacing = "10px";
  ctx.fillText(brand.imprint.toUpperCase(), W / 2, 120);
  const word = (brand.logo.wordmark || brand.name).toUpperCase();
  let size = 150;
  ctx.letterSpacing = "0px";
  ctx.font = `800 ${size}px ${display}`;
  while (ctx.measureText(word).width > W - 160 && size > 60) {
    size -= 6;
    ctx.font = `800 ${size}px ${display}`;
  }
  ctx.fillStyle = goldGradient(ctx, 100, H * 0.72, W - 100, H * 0.8);
  ctx.fillText(word, W / 2, H * 0.78);
  ctx.fillStyle = "#ddd5c3";
  ctx.font = `400 40px ${sans}`;
  ctx.fillText(brand.tagline, W / 2, H * 0.78 + 80);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Cream paper with faint text lines, for the inside pages. */
export function makePaperTexture(seed = 1) {
  const W = 512;
  const H = 768;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f6efdf";
  ctx.fillRect(0, 0, W, H);
  let s = seed * 9973;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = "rgba(40,40,60,0.28)";
  for (let y = 90; y < H - 70; y += 18) {
    if (rnd() < 0.08) {
      y += 14;
      continue;
    }
    const len = y % 7 === 0 ? 0.5 + rnd() * 0.3 : 0.86 + rnd() * 0.1;
    ctx.fillRect(56, y, (W - 112) * len, 5);
  }
  ctx.fillStyle = "rgba(150,110,40,0.55)";
  ctx.fillRect(W / 2 - 60, 50, 120, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Loads cover images without Suspense; returns null until each one arrives. */
export function useCoverTextures(urls: (string | null)[]) {
  const key = urls.join("|");
  const [textures, setTextures] = useState<(THREE.Texture | null)[]>(() => urls.map(() => null));
  useEffect(() => {
    let alive = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const list = key.split("|");
    const loaded: (THREE.Texture | null)[] = list.map(() => null);
    list.forEach((url, i) => {
      if (!url) return;
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 8;
          loaded[i] = t;
          if (alive) setTextures([...loaded]);
        },
        undefined,
        () => {},
      );
    });
    return () => {
      alive = false;
      loaded.forEach((t) => t?.dispose());
    };
  }, [key]);
  return textures;
}
