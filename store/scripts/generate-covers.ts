/**
 * Generates abstract brand-style covers for the demo books.
 *   npm run covers
 * Needs the Unbounded and Manrope fonts installed on the computer (only to
 * re-generate; the finished images are already in seed-assets/covers).
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { brand } from "../src/config/brand";
import { seedBooks, type SeedBook } from "./seed-catalog";

const W = 800;
const H = 1200;
const OUT = path.join(process.cwd(), "seed-assets", "covers");

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#39;");

function wrap(text: string, maxChars: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars && line) {
      lines.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function art(book: SeedBook, r: () => number) {
  const a = book.accent;
  const g = "url(#gold)";
  const parts: string[] = [];
  switch (book.style) {
    case "meridian": {
      for (let i = 0; i < 10; i++) {
        const rad = 70 + i * 42;
        parts.push(`<path d="M ${400 - rad} 720 A ${rad} ${rad} 0 0 1 ${400 + rad} 720" fill="none" stroke="${g}" stroke-width="${i === 4 ? 2.4 : 1}" opacity="${0.9 - i * 0.07}"/>`);
      }
      parts.push(`<line x1="400" y1="170" x2="400" y2="760" stroke="${a}" stroke-width="2" opacity=".9"/>`);
      parts.push(`<line x1="80" y1="720" x2="720" y2="720" stroke="${g}" stroke-width="1.5"/>`);
      parts.push(`<circle cx="400" cy="470" r="64" fill="${g}"/><circle cx="400" cy="470" r="64" fill="${a}" opacity=".25"/>`);
      break;
    }
    case "leverage": {
      parts.push(`<polygon points="400,610 460,720 340,720" fill="none" stroke="${g}" stroke-width="2.5"/>`);
      parts.push(`<g transform="rotate(-11 400 610)"><rect x="90" y="602" width="620" height="10" fill="${g}"/>`);
      for (let i = 0; i < 4; i++) parts.push(`<rect x="${120 + i * 4}" y="${540 - i * 62}" width="${70 - i * 6}" height="58" fill="none" stroke="${a}" stroke-width="2" opacity="${1 - i * 0.18}"/>`);
      parts.push(`<circle cx="640" cy="520" r="78" fill="${g}" opacity=".95"/></g>`);
      for (let i = 0; i < 5; i++) parts.push(`<line x1="${110 + i * 140}" y1="790" x2="${150 + i * 140}" y2="790" stroke="${g}" stroke-width="1" opacity=".5"/>`);
      break;
    }
    case "calm": {
      for (let i = 0; i < 12; i++) parts.push(`<circle cx="400" cy="470" r="${36 + i * 28}" fill="none" stroke="${i % 3 === 0 ? g : a}" stroke-width="${i % 3 === 0 ? 1.6 : 1}" opacity="${0.95 - i * 0.07}"/>`);
      parts.push(`<circle cx="400" cy="470" r="30" fill="${g}"/>`);
      break;
    }
    case "signal": {
      for (let k = 0; k < 9; k++) {
        const amp = 30 + k * 16;
        const freq = 0.012 + k * 0.0015;
        let d = "";
        for (let x = 60; x <= 740; x += 6) {
          const y = 470 + Math.sin((x + k * 37) * freq) * amp * Math.sin((x / 740) * Math.PI);
          d += `${x === 60 ? "M" : "L"} ${x} ${y.toFixed(1)} `;
        }
        parts.push(`<path d="${d}" fill="none" stroke="${k === 4 ? g : a}" stroke-width="${k === 4 ? 3 : 1}" opacity="${k === 4 ? 1 : 0.35}"/>`);
      }
      for (let i = 0; i < 14; i++) parts.push(`<circle cx="${80 + i * 49}" cy="470" r="2.4" fill="${g}"/>`);
      break;
    }
    case "map": {
      for (let i = 0; i < 9; i++) {
        const rx = 60 + i * 30 + r() * 14;
        const ry = 40 + i * 22 + r() * 10;
        parts.push(`<ellipse cx="${300 + i * 6}" cy="${470 - i * 4}" rx="${rx}" ry="${ry}" transform="rotate(${-18 + i * 3} 300 470)" fill="none" stroke="${i % 2 ? a : g}" stroke-width="1.2" opacity="${0.9 - i * 0.07}"/>`);
      }
      parts.push(`<path d="M 140 760 C 260 650, 420 820, 560 620 S 690 380, 640 260" fill="none" stroke="${g}" stroke-width="2.2" stroke-dasharray="10 10"/>`);
      parts.push(`<g stroke="${a}" stroke-width="5" stroke-linecap="round"><line x1="622" y1="242" x2="658" y2="278"/><line x1="658" y1="242" x2="622" y2="278"/></g>`);
      break;
    }
    case "playbook": {
      for (let i = 0; i < 7; i++) {
        const h = 60 + i * 62;
        parts.push(`<rect x="${100 + i * 88}" y="${760 - h}" width="56" height="${h}" fill="${i === 6 ? g : "none"}" stroke="${i === 6 ? "none" : g}" stroke-width="1.4" opacity="${0.45 + i * 0.08}"/>`);
      }
      parts.push(`<path d="M 110 700 L 660 230" stroke="${a}" stroke-width="2.5"/><polygon points="660,230 628,238 652,262" fill="${a}"/>`);
      break;
    }
    case "empire": {
      parts.push(`<polygon points="400,190 650,330 150,330" fill="none" stroke="${g}" stroke-width="2.5"/>`);
      parts.push(`<rect x="150" y="336" width="500" height="14" fill="${g}"/>`);
      for (let i = 0; i < 6; i++) parts.push(`<rect x="${172 + i * 86}" y="372" width="34" height="320" fill="none" stroke="${g}" stroke-width="1.6"/>`);
      parts.push(`<rect x="130" y="700" width="540" height="16" fill="${g}"/>`);
      for (let i = 0; i < 5; i++) parts.push(`<circle cx="${250 + i * 75}" cy="780" r="22" fill="none" stroke="${a}" stroke-width="1.6" opacity=".8"/>`);
      break;
    }
    case "sleep": {
      parts.push(`<mask id="moon"><rect width="${W}" height="${H}" fill="white"/><circle cx="470" cy="400" r="150" fill="black"/></mask>`);
      parts.push(`<circle cx="400" cy="450" r="170" fill="${g}" mask="url(#moon)"/>`);
      for (let i = 0; i < 6; i++) parts.push(`<line x1="${120 + i * 10}" y1="${700 + i * 18}" x2="${680 - i * 10}" y2="${700 + i * 18}" stroke="${a}" stroke-width="1" opacity="${0.8 - i * 0.12}"/>`);
      break;
    }
  }
  // Star dust
  for (let i = 0; i < 70; i++) {
    const x = 50 + r() * 700;
    const y = 140 + r() * 700;
    parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r() * 1.6 + 0.3).toFixed(2)}" fill="#f6e7c1" opacity="${(r() * 0.6 + 0.15).toFixed(2)}"/>`);
  }
  return parts.join("\n");
}

function coverSvg(book: SeedBook) {
  const r = rng(book.slug);
  const titleLen = book.title.length;
  let size = 84;
  let lines = wrap(book.title.toUpperCase(), Math.floor(660 / (size * 0.86)));
  while ((lines.length > 3 || lines.some((l) => l.length * size * 0.86 > 680)) && size > 44) {
    size -= 4;
    lines = wrap(book.title.toUpperCase(), Math.floor(660 / (size * 0.86)));
  }
  void titleLen;
  const subtitle = wrap(book.subtitle, 40).slice(0, 2);
  // Lay text out from the bottom up so it never collides with the footer.
  const subtitleTop = 1064 - (subtitle.length - 1) * 32;
  const titleTop = subtitleTop - 58 - (lines.length - 1) * size * 1.06;
  const genreLabel = book.genre.replace("-", " ").toUpperCase();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
    <stop offset="0" stop-color="#03040a"/><stop offset="0.55" stop-color="#0b1431"/><stop offset="1" stop-color="#04050b"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.4" r="0.5">
    <stop offset="0" stop-color="${book.accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${book.accent}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#9a7634"/><stop offset="0.3" stop-color="#f3d98b"/><stop offset="0.55" stop-color="#c99a3c"/><stop offset="0.72" stop-color="#fff1c7"/><stop offset="1" stop-color="#b8862f"/>
  </linearGradient>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.07 0"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
${art(book, r)}
<rect width="${W}" height="${H}" filter="url(#grain)"/>
<rect x="26" y="26" width="${W - 52}" height="${H - 52}" rx="6" fill="none" stroke="url(#gold)" stroke-width="1.4" opacity="0.75"/>
<text x="400" y="96" text-anchor="middle" font-family="Manrope" font-weight="600" font-size="17" letter-spacing="7" fill="#e8d4a0">${esc(brand.imprint.toUpperCase())}</text>
${lines
  .map(
    (l, i) =>
      `<text x="400" y="${(titleTop + i * size * 1.06).toFixed(0)}" text-anchor="middle" font-family="Unbounded" font-weight="800" font-size="${size}" letter-spacing="-1" fill="url(#gold)">${esc(l)}</text>`,
  )
  .join("\n")}
${subtitle
  .map(
    (l, i) =>
      `<text x="400" y="${(subtitleTop + i * 32).toFixed(0)}" text-anchor="middle" font-family="Manrope" font-weight="400" font-size="24" fill="#ddd5c3">${esc(l)}</text>`,
  )
  .join("\n")}
<text x="400" y="1128" text-anchor="middle" font-family="Manrope" font-weight="600" font-size="15" letter-spacing="6" fill="#bfae86">${esc(genreLabel)} · DEMO EDITION</text>
</svg>`;
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  for (const book of seedBooks) {
    const svg = coverSvg(book);
    const file = path.join(OUT, `${book.slug}.webp`);
    await sharp(Buffer.from(svg)).webp({ quality: 84 }).toFile(file);
    const { size } = await fs.stat(file);
    console.log(`cover ${book.slug}.webp  ${(size / 1024).toFixed(0)} KB`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
