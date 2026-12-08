import { NextResponse, type NextRequest } from "next/server";
import { generateSample } from "@/lib/books/samples";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/** Streams a published book's free sample from private storage, generating it on first request if needed. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/sample/[slug]">) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const admin = createAdminClient();
  const { data: book } = await admin
    .from("books")
    .select("id, slug, title, pdf_path, sample_path, sample_pages, is_published, updated_at")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (!book) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let bytes: Uint8Array | null = null;
  if (book.sample_path) {
    const { data } = await admin.storage.from("samples").download(book.sample_path);
    if (data) bytes = new Uint8Array(await data.arrayBuffer());
  }
  if (!bytes && book.pdf_path) {
    try {
      bytes = (await generateSample({ ...book, pdf_path: book.pdf_path })).bytes;
    } catch (e) {
      console.error("[sample] generation failed", e);
    }
  }
  if (!bytes) return NextResponse.json({ error: "Sample not available yet" }, { status: 404 });

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${book.slug}-sample.pdf"`,
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
