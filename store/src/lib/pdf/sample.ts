import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { toWinAnsi } from "@/lib/pdf/watermark";

/** Builds the free sample: the first `pages` pages plus an elegant closing page. */
export async function buildSamplePdf(
  bytes: Uint8Array | ArrayBuffer,
  opts: { pages: number; title: string; url: string; storeName: string; imprint: string },
) {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const n = Math.max(1, Math.min(opts.pages, total));
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, Array.from({ length: n }, (_, i) => i));
  copied.forEach((p) => out.addPage(p));

  const ref = copied[Math.min(1, copied.length - 1)] ?? copied[0];
  const { width, height } = ref ? ref.getSize() : { width: 432, height: 648 };
  const page = out.addPage([width, height]);
  const serif = await out.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await out.embedFont(StandardFonts.HelveticaBold);
  const body = await out.embedFont(StandardFonts.Helvetica);
  const navy = rgb(0.035, 0.05, 0.11);
  const gold = rgb(0.86, 0.71, 0.4);
  const champagne = rgb(0.93, 0.89, 0.8);

  page.drawRectangle({ x: 0, y: 0, width, height, color: navy });
  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: gold, borderWidth: 0.6, opacity: 0 });

  const center = (text: string, y: number, font: typeof sans, size: number, color = champagne) => {
    const safe = toWinAnsi(text);
    let s = size;
    while (s > 7 && font.widthOfTextAtSize(safe, s) > width - 80) s -= 0.5;
    page.drawText(safe, { x: (width - font.widthOfTextAtSize(safe, s)) / 2, y, size: s, font, color });
  };

  center("END OF THE FREE SAMPLE", height * 0.66, sans, 11, gold);
  center(opts.title, height * 0.58, serif, 22);
  center(`You've read ${n} of ${total} pages.`, height * 0.5, body, 10);
  center("Continue reading the full edition at", height * 0.42, body, 10);
  center(opts.url, height * 0.38, sans, 10, gold);
  center(opts.imprint.toUpperCase(), 48, sans, 8, gold);

  out.setTitle(toWinAnsi(`${opts.title} - free sample`));
  out.setAuthor(toWinAnsi(opts.imprint));
  out.setProducer(toWinAnsi(opts.storeName));
  return { bytes: await out.save({ useObjectStreams: true }), pageCount: total, samplePages: n };
}

export async function countPdfPages(bytes: Uint8Array | ArrayBuffer) {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  return pdf.getPageCount();
}
