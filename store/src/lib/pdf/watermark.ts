import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

/** pdf-lib's built-in fonts only cover Latin-1 (WinAnsi); replace anything else. */
export function toWinAnsi(text: string) {
  return text.replace(/[^\x20-\x7E -ÿ]/g, "?");
}

/**
 * Stamps a buyer's email on every page (footer line) and in the PDF metadata.
 * Generated fresh for every download.
 */
export async function watermarkPdf(
  bytes: Uint8Array | ArrayBuffer,
  opts: { email: string; reference: string; storeName: string; imprint: string },
) {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const text = toWinAnsi(
    `Licensed to ${opts.email} · ${opts.storeName} ref. ${opts.reference} · Personal use only - please don't share this file.`,
  );

  for (const page of pdf.getPages()) {
    const box = page.getCropBox?.() ?? page.getMediaBox();
    const { x: bx, y: by, width, height } = box;
    const rotation = ((page.getRotation().angle % 360) + 360) % 360;
    const visualWidth = rotation === 90 || rotation === 270 ? height : width;
    let size = 7;
    while (size > 4 && font.widthOfTextAtSize(text, size) > visualWidth - 36) size -= 0.25;
    const tw = font.widthOfTextAtSize(text, size);
    const margin = 11;
    const common = { size, font, color: rgb(0.42, 0.42, 0.45), opacity: 0.9 };
    if (rotation === 90) {
      page.drawText(text, { ...common, x: bx + width - margin, y: by + (height - tw) / 2, rotate: degrees(90) });
    } else if (rotation === 180) {
      page.drawText(text, { ...common, x: bx + (width + tw) / 2, y: by + height - margin, rotate: degrees(180) });
    } else if (rotation === 270) {
      page.drawText(text, { ...common, x: bx + margin, y: by + (height + tw) / 2, rotate: degrees(270) });
    } else {
      page.drawText(text, { ...common, x: bx + (width - tw) / 2, y: by + margin });
    }
  }

  pdf.setSubject(toWinAnsi(`Licensed to ${opts.email} (ref. ${opts.reference})`));
  pdf.setKeywords([toWinAnsi(opts.email), opts.reference, "personal licence"]);
  pdf.setAuthor(toWinAnsi(opts.imprint));
  pdf.setProducer(toWinAnsi(opts.storeName));
  pdf.setModificationDate(new Date());
  return pdf.save({ useObjectStreams: true });
}
