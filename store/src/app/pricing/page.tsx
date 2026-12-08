import type { Metadata } from "next";
import { Check, Crown } from "lucide-react";
import { SubscribeButton } from "@/components/commerce/SubscribeButton";
import { LibraryOrbit } from "@/components/home/LibraryOrbit";
import { TLink } from "@/components/motion/PageTurn";
import { Accordion } from "@/components/ui/Accordion";
import { brand } from "@/config/brand";
import { faqGroups } from "@/config/faq";
import { getUser } from "@/lib/auth";
import { getAllBooks } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import { getSubscription, isSubscriptionActive } from "@/lib/data/library";
import { getCurrency } from "@/lib/currency";
import { formatDate, formatPrice, priceFor } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Membership",
  description: `${brand.membershipName}: every ${brand.imprint} book for one monthly price. Cancel anytime.`,
};

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const [user, settings, currency, books, sp] = await Promise.all([getUser(), getSettings(), getCurrency(), getAllBooks(), searchParams]);
  const sub = user ? await getSubscription(user.id) : null;
  const active = sub ? isSubscriptionActive(sub) : false;
  const price = currency === "EUR" ? settings.membership_price_eur_cents : settings.membership_price_usd_cents;
  const catalogValue = books.reduce((s, b) => s + priceFor(b, currency), 0);
  const perks = [
    `Every book in the library — ${books.length} titles today, with new releases added regularly`,
    "Read free samples, then download full PDFs whenever you like",
    `Each download is a personal copy stamped with your email`,
    "Pay monthly in USD or EUR; cancel anytime from your account",
    "Books you buy separately stay yours forever, member or not",
  ];

  return (
    <div className="pb-28 pt-32 md:pt-40">
      <section className="container-luxe grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <div data-reveal>
          <span className="eyebrow">
            <Crown className="h-3.5 w-3.5" aria-hidden /> {brand.membershipName}
          </span>
          <h1 className="display mt-6 text-[clamp(2.6rem,7vw,6rem)] text-ink">
            Read
            <br />
            <span className="text-gold-gradient">everything.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            One membership opens the whole {brand.imprint} library. Download any title while you’re a member, and stay as long as it’s useful to you.
          </p>
          {sp.cancelled ? (
            <p className="mt-4 text-sm text-muted" role="status">
              Checkout was cancelled — nothing was charged.
            </p>
          ) : null}
        </div>
        <div data-reveal>
          <LibraryOrbit books={books.slice(0, 8)} />
        </div>
      </section>

      <section aria-labelledby="plan" className="container-luxe mt-16">
        <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_400px]">
          <div className="glass relative rounded-[32px] p-8 md:p-10" data-reveal data-tilt>
            <h2 id="plan" className="font-display text-2xl font-bold text-ink">
              What’s included
            </h2>
            <ul className="mt-6 space-y-4">
              {perks.map((p) => (
                <li key={p} className="flex items-start gap-3 text-muted">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-on-gold">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            {catalogValue > price ? (
              <p className="mt-8 border-t border-line pt-6 text-sm text-faint">
                Buying every current title separately would cost {formatPrice(catalogValue, currency)}.
              </p>
            ) : null}
          </div>

          <div className="glass-strong metal-border rounded-[32px] p-8" data-reveal>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">Monthly</p>
            <p className="mt-3 font-display text-5xl font-bold text-ink">
              {formatPrice(price, currency)}
              <span className="text-lg font-semibold text-muted"> / month</span>
            </p>
            <p className="mt-2 text-sm text-faint">Plus sales tax or VAT where it applies. Renews monthly until you cancel.</p>
            <div className="mt-8">
              {active && sub ? (
                <div className="rounded-2xl border border-gold/50 p-5 text-sm text-muted">
                  <p className="font-semibold text-ink">You’re a member.</p>
                  <p className="mt-1">
                    {sub.cancel_at_period_end || sub.ends_at ? `Your access ends on ${formatDate(sub.ends_at ?? sub.current_period_end)}.` : `Next renewal: ${formatDate(sub.current_period_end)}.`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <TLink href="/library" className="btn btn-gold">
                      Open my library
                    </TLink>
                    <TLink href="/account" className="btn btn-ghost">
                      Manage
                    </TLink>
                  </div>
                </div>
              ) : (
                <SubscribeButton signedIn={Boolean(user)} currency={currency} label={`Join for ${formatPrice(price, currency)}/month`} />
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="mfaq" className="container-luxe mt-24">
        <div className="mx-auto max-w-3xl">
          <h2 id="mfaq" className="h-section text-center text-ink" data-reveal>
            Membership questions
          </h2>
          <Accordion items={faqGroups.find((g) => g.title === "Membership")?.items ?? []} className="mt-10" />
        </div>
      </section>
    </div>
  );
}
