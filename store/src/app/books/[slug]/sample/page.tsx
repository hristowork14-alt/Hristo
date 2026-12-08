import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleReader } from "@/components/reader/SampleReader";
import { getBookBySlug } from "@/lib/data/catalog";
import { getViewerLibrary } from "@/lib/data/viewer";
import { getCurrency } from "@/lib/currency";
import { formatPrice, priceFor } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/books/[slug]/sample">): Promise<Metadata> {
  const { slug } = await params;
  const book = await getBookBySlug(slug);
  return { title: book ? `Free sample — ${book.title}` : "Sample", robots: { index: false } };
}

export default async function SamplePage({ params }: PageProps<"/books/[slug]/sample">) {
  const { slug } = await params;
  const [book, currency, viewer] = await Promise.all([getBookBySlug(slug), getCurrency(), getViewerLibrary()]);
  if (!book) notFound();
  return (
    <SampleReader
      src={`/api/sample/${book.slug}`}
      book={{ id: book.id, slug: book.slug, title: book.title, price: formatPrice(priceFor(book, currency), currency) }}
      owned={viewer.owned.has(book.id)}
    />
  );
}
