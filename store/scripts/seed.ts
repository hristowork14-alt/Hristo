/**
 * Loads the 8 demo books and 2 demo bundles into Supabase, with covers,
 * placeholder PDFs and auto-generated free samples.
 *
 *   npm run seed              add or refresh the demo catalog
 *   npm run seed -- --remove  delete all demo books and bundles
 */
import { config } from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { brand } from "../src/config/brand";
import { buildSamplePdf } from "../src/lib/pdf/sample";
import { seedBooks, seedBundles, type SeedBook } from "./seed-catalog";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const LOREM =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum".split(
    " ",
  );

function paragraph(seed: number, words = 70) {
  const out: string[] = [];
  let s = seed;
  for (let i = 0; i < words; i++) {
    s = (s * 9301 + 49297) % 233280;
    out.push(LOREM[s % LOREM.length]);
  }
  const text = out.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

function wrapText(text: string, font: PDFFont, size: number, width: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

async function buildPlaceholderPdf(book: SeedBook, coverJpg: Buffer) {
  const W = 432;
  const H = 648;
  const M = 54;
  const pdf = await PDFDocument.create();
  pdf.setTitle(book.title);
  pdf.setAuthor(brand.imprint);
  pdf.setSubject(`${book.subtitle} (demo edition)`);
  pdf.setProducer(brand.name);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.13);
  const gold = rgb(0.6, 0.45, 0.16);
  const paper = rgb(0.99, 0.98, 0.95);
  let pageNo = 0;

  const newPage = (numbered = true) => {
    const p = pdf.addPage([W, H]);
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: paper });
    pageNo++;
    if (numbered) {
      const n = String(pageNo);
      p.drawText(n, { x: (W - serif.widthOfTextAtSize(n, 9)) / 2, y: 30, size: 9, font: serif, color: gold });
    }
    return p;
  };
  const centered = (p: PDFPage, text: string, y: number, font: PDFFont, size: number, color = ink) =>
    p.drawText(text, { x: (W - font.widthOfTextAtSize(text, size)) / 2, y, size, font, color });

  // 1. Cover
  const cover = pdf.addPage([W, H]);
  pageNo++;
  const img = await pdf.embedJpg(coverJpg);
  cover.drawImage(img, { x: 0, y: 0, width: W, height: H });

  // 2. Title page
  let p = newPage(false);
  const titleLines = wrapText(book.title, serifBold, 30, W - 2 * M);
  titleLines.forEach((l, i) => centered(p, l, 430 - i * 36, serifBold, 30));
  wrapText(book.subtitle, serifItalic, 14, W - 2 * M).forEach((l, i) =>
    centered(p, l, 430 - titleLines.length * 36 - 10 - i * 18, serifItalic, 14, rgb(0.3, 0.3, 0.35)),
  );
  centered(p, brand.imprint.toUpperCase(), 120, sans, 9, gold);

  // 3. Copyright & AI disclosure
  p = newPage(false);
  const notice = [
    `${book.title}`,
    `Published by ${brand.imprint}, an imprint of ${brand.name}.`,
    `Copyright (c) 2026 ${brand.legal.companyName}. All rights reserved.`,
    "",
    "How this book was made: this book was written with the help of artificial intelligence and selected, reviewed and edited by the people behind the imprint. It has no human author biography because it has no single human author.",
    "",
    "DEMO EDITION - PLACEHOLDER CONTENT. This file exists only so the store can be demonstrated and tested. The chapter text below is placeholder text. Replace this book or delete it in the admin panel before launch.",
    "",
    "This copy is licensed for the personal use of the buyer. Please do not share or resell it.",
  ];
  let y = 470;
  for (const para of notice) {
    if (!para) {
      y -= 10;
      continue;
    }
    for (const line of wrapText(para, serif, 10, W - 2 * M)) {
      p.drawText(line, { x: M, y, size: 10, font: serif, color: ink });
      y -= 14;
    }
  }

  // 4. Contents
  p = newPage();
  centered(p, "Contents", 540, serifBold, 18);
  book.chapters.forEach((c, i) => {
    p.drawText(`${i + 1}.  ${c}`, { x: M + 10, y: 480 - i * 26, size: 12, font: serif, color: ink });
  });

  // 5. Chapters
  book.chapters.forEach((chapter, ci) => {
    p = newPage();
    centered(p, `CHAPTER ${ci + 1}`, 470, sans, 10, gold);
    wrapText(chapter, serifBold, 24, W - 2 * M).forEach((l, i) => centered(p, l, 430 - i * 30, serifBold, 24));
    wrapText("Placeholder chapter - this demo edition will be replaced with the finished book.", serifItalic, 11, W - 2 * M - 40).forEach(
      (l, i) => centered(p, l, 340 - i * 15, serifItalic, 11, rgb(0.4, 0.4, 0.45)),
    );
    for (let page = 0; page < 3; page++) {
      p = newPage();
      let yy = H - M - 10;
      let para = 0;
      while (yy > 70) {
        const lines = wrapText(paragraph(ci * 100 + page * 10 + para + book.slug.length), serif, 11, W - 2 * M);
        for (const [li, line] of lines.entries()) {
          if (yy <= 70) break;
          p.drawText(line, { x: M + (li === 0 ? 14 : 0), y: yy, size: 11, font: serif, color: ink });
          yy -= 16;
        }
        yy -= 6;
        para++;
      }
    }
  });

  // Closing page
  p = newPage();
  centered(p, "Thank you for reading.", 380, serifItalic, 16);
  centered(p, `${site.replace(/^https?:\/\//, "")}`, 350, serif, 11, gold);
  return pdf.save();
}

async function upload(bucket: string, objectPath: string, body: Buffer | Uint8Array, contentType: string) {
  const { error } = await db.storage.from(bucket).upload(objectPath, body, { contentType, upsert: true, cacheControl: "3600" });
  if (error) throw new Error(`Upload ${bucket}/${objectPath}: ${error.message}`);
}

async function removeDemo() {
  const { data: demoBooks } = await db.from("books").select("id, slug, cover_path, pdf_path, sample_path").eq("is_demo", true);
  const ids = (demoBooks ?? []).map((b) => b.id);
  if (ids.length) {
    const { count } = await db.from("entitlements").select("id", { count: "exact", head: true }).in("book_id", ids);
    if (count && !process.argv.includes("--force")) {
      console.error(`${count} purchases reference demo books (test orders). Re-run with --remove --force to delete them too.`);
      process.exit(1);
    }
    await db.from("downloads").delete().in("book_id", ids);
    await db.from("entitlements").delete().in("book_id", ids);
    await db.from("reviews").delete().in("book_id", ids);
  }
  await db.from("bundles").delete().eq("is_demo", true);
  await db.from("books").delete().eq("is_demo", true);
  for (const b of demoBooks ?? []) {
    if (b.cover_path) await db.storage.from("covers").remove([b.cover_path]);
    if (b.pdf_path) await db.storage.from("books").remove([b.pdf_path]);
    if (b.sample_path) await db.storage.from("samples").remove([b.sample_path]);
  }
  console.log(`Removed ${ids.length} demo books and all demo bundles.`);
}

async function main() {
  if (process.argv.includes("--remove")) return removeDemo();

  const { data: s } = await db.from("settings").select("value").eq("key", "default_sample_pages").maybeSingle();
  const samplePages = Number(s?.value ?? 10) || 10;
  const slugToId = new Map<string, string>();

  for (const book of seedBooks) {
    const coverFile = path.join(process.cwd(), "seed-assets", "covers", `${book.slug}.webp`);
    const coverWebp = await fs.readFile(coverFile);
    const coverJpg = await sharp(coverWebp).jpeg({ quality: 82 }).toBuffer();
    const pdfBytes = await buildPlaceholderPdf(book, coverJpg);
    const sample = await buildSamplePdf(pdfBytes, {
      pages: samplePages,
      title: book.title,
      url: `${site.replace(/^https?:\/\//, "")}/books/${book.slug}`,
      storeName: brand.name,
      imprint: brand.imprint,
    });

    const coverPath = `demo/${book.slug}.webp`;
    const pdfPath = `demo/${book.slug}.pdf`;
    const samplePath = `demo/${book.slug}-sample.pdf`;
    await upload("covers", coverPath, coverWebp, "image/webp");
    await upload("books", pdfPath, pdfBytes, "application/pdf");
    await upload("samples", samplePath, sample.bytes, "application/pdf");

    const publishedAt = new Date(Date.now() - book.daysAgo * 86400000).toISOString();
    const { data, error } = await db
      .from("books")
      .upsert(
        {
          slug: book.slug,
          title: book.title,
          subtitle: book.subtitle,
          description: book.description,
          genre_slug: book.genre,
          tags: book.tags,
          cover_path: coverPath,
          pdf_path: pdfPath,
          sample_path: samplePath,
          page_count: sample.pageCount,
          sample_pages: samplePages,
          price_usd_cents: book.usd,
          price_eur_cents: book.eur,
          is_published: true,
          published_at: publishedAt,
          new_badge: "auto",
          is_bestseller: Boolean(book.bestseller),
          is_featured: Boolean(book.featured),
          is_demo: true,
          accent_color: book.accent,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();
    if (error) throw error;
    slugToId.set(book.slug, data.id);
    console.log(`book    ${book.slug}  (${sample.pageCount} pages, sample ${sample.samplePages})`);
  }

  for (const [i, bundle] of seedBundles.entries()) {
    const { data, error } = await db
      .from("bundles")
      .upsert(
        {
          slug: bundle.slug,
          title: bundle.title,
          subtitle: bundle.subtitle,
          description: bundle.description,
          price_usd_cents: bundle.usd,
          price_eur_cents: bundle.eur,
          is_published: true,
          is_demo: true,
          sort_order: i,
        },
        { onConflict: "slug" },
      )
      .select("id")
      .single();
    if (error) throw error;
    await db.from("bundle_items").delete().eq("bundle_id", data.id);
    await db.from("bundle_items").insert(bundle.books.map((slug, position) => ({ bundle_id: data.id, book_id: slugToId.get(slug)!, position })));
    console.log(`bundle  ${bundle.slug}`);
  }
  console.log("\nDemo catalog ready. Every item is marked as a sample (is_demo).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
