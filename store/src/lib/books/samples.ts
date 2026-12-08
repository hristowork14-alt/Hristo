import "server-only";
import { brand } from "@/config/brand";
import { env } from "@/lib/env";
import { buildSamplePdf } from "@/lib/pdf/sample";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Builds the free sample (first N pages + a closing page) from the full PDF and stores it
 * in the private "samples" bucket. Returns the stored path and the page counts.
 */
export async function generateSample(book: { id: string; slug: string; title: string; pdf_path: string; sample_pages: number }) {
  const admin = createAdminClient();
  const { data: file, error } = await admin.storage.from("books").download(book.pdf_path);
  if (error || !file) throw new Error(`Could not read the book PDF: ${error?.message ?? "missing file"}`);
  const source = new Uint8Array(await file.arrayBuffer());
  const sample = await buildSamplePdf(source, {
    pages: book.sample_pages,
    title: book.title,
    url: `${env.siteUrl.replace(/^https?:\/\//, "")}/books/${book.slug}`,
    storeName: brand.name,
    imprint: brand.imprint,
  });
  const path = `${book.id}/${book.slug}-sample-${Date.now()}.pdf`;
  const up = await admin.storage.from("samples").upload(path, sample.bytes, { contentType: "application/pdf", upsert: true });
  if (up.error) throw new Error(`Could not store the sample: ${up.error.message}`);
  await admin.from("books").update({ sample_path: path, page_count: sample.pageCount }).eq("id", book.id);
  return { path, pageCount: sample.pageCount, samplePages: sample.samplePages, bytes: sample.bytes };
}
