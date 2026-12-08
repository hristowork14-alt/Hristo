import type { MetadataRoute } from "next";
import { legalDocs } from "@/content/legal";
import { getAllBooks, getBundles } from "@/lib/data/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const [books, bundles] = await Promise.all([getAllBooks(), getBundles()]);
  const pages = ["", "/books", "/bundles", "/pricing", "/about", "/how-our-books-are-made", "/faq", "/contact"].map((p) => ({ url: `${site}${p}`, changeFrequency: "weekly" as const }));
  return [
    ...pages,
    ...books.map((b) => ({ url: `${site}/books/${b.slug}`, lastModified: b.updated_at })),
    ...bundles.map((b) => ({ url: `${site}/bundles/${b.slug}` })),
    ...Object.keys(legalDocs).map((s) => ({ url: `${site}/legal/${s}`, changeFrequency: "yearly" as const })),
  ];
}
