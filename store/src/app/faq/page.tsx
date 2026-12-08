import type { Metadata } from "next";
import { TLink } from "@/components/motion/PageTurn";
import { Accordion } from "@/components/ui/Accordion";
import { PageHero } from "@/components/ui/PageHero";
import { faqGroups } from "@/config/faq";

export const metadata: Metadata = { title: "FAQ", description: "Answers about our AI-written books, downloads, payments, refunds and membership." };

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqGroups.flatMap((g) => g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } }))),
  };
  return (
    <div className="pb-28 pt-32 md:pt-40">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHero eyebrow="Help" title="Questions," accent="answered." />
      <div className="container-luxe mt-16 grid gap-14 lg:grid-cols-[240px_1fr]">
        <nav aria-label="FAQ sections" className="lg:sticky lg:top-32 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col">
            {faqGroups.map((g) => (
              <li key={g.title}>
                <a href={`#${g.title.toLowerCase().replace(/[^a-z]+/g, "-")}`} className="inline-block rounded-full border border-line-strong px-4 py-2 text-sm font-semibold text-muted hover:border-gold hover:text-ink">
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-14">
          {faqGroups.map((g) => (
            <section key={g.title} id={g.title.toLowerCase().replace(/[^a-z]+/g, "-")} aria-labelledby={`h-${g.title}`} className="scroll-mt-32">
              <h2 id={`h-${g.title}`} className="font-display text-2xl font-bold text-ink">
                {g.title}
              </h2>
              <Accordion items={g.items} className="mt-6" />
            </section>
          ))}
          <p className="text-muted">
            Still stuck?{" "}
            <TLink href="/contact" className="font-semibold text-gold hover:underline">
              Contact us
            </TLink>{" "}
            — we reply within two business days.
          </p>
        </div>
      </div>
    </div>
  );
}
