import type { Metadata } from "next";
import { Clock, Mail } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { TLink } from "@/components/motion/PageTurn";
import { PageHero } from "@/components/ui/PageHero";
import { brand } from "@/config/brand";
import { getStoreSettings } from "@/lib/data/settings";

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreSettings();
  return { title: "Contact", description: `Get in touch with ${store.name}.` };
}

export default async function ContactPage() {
  const store = await getStoreSettings();
  return (
    <div className="pb-28 pt-32 md:pt-40">
      <PageHero eyebrow="Contact" title="Talk to" accent="a person." intro={<p>Questions about an order, a download, a book or your membership — we’re happy to help.</p>} />
      <div className="container-luxe mt-16 grid gap-10 lg:grid-cols-[1fr_380px]">
        <ContactForm />
        <aside className="space-y-5">
          <div className="glass relative rounded-[24px] p-6" data-tilt>
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Mail className="h-4 w-4 text-gold" aria-hidden /> Email
            </p>
            <p className="mt-2 text-muted">{store.contactEmail}</p>
          </div>
          <div className="glass relative rounded-[24px] p-6" data-tilt>
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Clock className="h-4 w-4 text-gold" aria-hidden /> Support hours
            </p>
            <p className="mt-2 text-muted">{brand.contact.supportHours}. We reply within two business days.</p>
          </div>
          <p className="text-sm text-muted">
            Many answers are already in the{" "}
            <TLink href="/faq" className="font-semibold text-gold hover:underline">
              FAQ
            </TLink>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
