import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { TLink } from "@/components/motion/PageTurn";
import { brand } from "@/config/brand";
import { footerNav } from "@/config/navigation";
import { StoreName } from "@/components/StoreInfo";
import { legalDocs } from "@/content/legal";

export function generateStaticParams() {
  return Object.keys(legalDocs).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const doc = legalDocs[slug];
  return doc ? { title: doc.title, description: doc.summary } : { title: "Not found" };
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const doc = legalDocs[slug];
  if (!doc) notFound();
  const links = footerNav.find((g) => g.title === "Legal")?.links ?? [];
  return (
    <div className="container-luxe pb-28 pt-32 md:pt-40">
      <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Legal documents" className="lg:sticky lg:top-32 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <TLink
                  href={l.href}
                  aria-current={l.href === `/legal/${slug}` ? "page" : undefined}
                  className="inline-block rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-gold"
                >
                  {l.label}
                </TLink>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl">
          <p role="note" className="flex items-start gap-3 rounded-2xl border border-dashed border-gold/70 bg-surface p-4 text-sm text-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
            <span>
              <strong>Draft for review.</strong> This document is a starting template. Have it reviewed by a qualified lawyer and replace every [PLACEHOLDER] before launch.
            </span>
          </p>
          <h1 className="display mt-8 text-[clamp(2.2rem,5vw,4rem)] text-ink">{doc.title}</h1>
          <p className="mt-4 text-lg text-muted">{doc.summary}</p>
          <p className="mt-2 text-sm text-faint">
            Last updated: {brand.legal.lastUpdated} · Applies to <StoreName />
          </p>
          <div className="prose-luxe legal mt-10">{doc.body}</div>
        </article>
      </div>
    </div>
  );
}
