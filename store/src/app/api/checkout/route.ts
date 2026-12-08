import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { brand } from "@/config/brand";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";
import { getSubscription, isSubscriptionActive } from "@/lib/data/library";
import { env } from "@/lib/env";
import { handlePaymentEvent } from "@/lib/fulfillment";
import { getPaymentProvider } from "@/lib/payments";
import { distributeDiscount, quoteCart } from "@/lib/pricing";
import { coverUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/utils";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("cart"),
    currency: z.enum(["USD", "EUR"]),
    items: z.array(z.object({ type: z.enum(["book", "bundle"]), id: z.uuid() })).min(1).max(50),
    code: z.string().max(40).optional().nullable(),
    waiver: z.literal(true),
  }),
  z.object({
    kind: z.literal("subscription"),
    currency: z.enum(["USD", "EUR"]),
    waiver: z.literal(true),
  }),
]);

/** Creates a checkout for the cart or the membership and returns the hosted payment page URL. */
export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user?.email) return NextResponse.json({ error: "Please sign in to check out.", login: true }, { status: 401 });

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json(
      { error: "Please tick the box to confirm immediate delivery and the loss of your 14-day withdrawal right." },
      { status: 400 },
    );
  }

  const origin = req.nextUrl.origin.startsWith("http://localhost") || req.nextUrl.origin.startsWith("http://127.0.0.1") ? req.nextUrl.origin : env.siteUrl;
  const provider = getPaymentProvider();
  const admin = createAdminClient();
  const now = new Date().toISOString();

  try {
    if (body.kind === "subscription") {
      const sub = await getSubscription(user.id);
      if (sub && isSubscriptionActive(sub)) {
        return NextResponse.json({ error: "Your membership is already active.", redirect: "/account" }, { status: 409 });
      }
      const settings = await getSettings();
      const price = body.currency === "EUR" ? settings.membership_price_eur_cents : settings.membership_price_usd_cents;
      const { data: session, error } = await admin
        .from("checkout_sessions")
        .insert({
          user_id: user.id,
          email: user.email,
          kind: "subscription",
          currency: body.currency,
          items: [],
          subtotal_cents: price,
          discount_cents: 0,
          total_cents: price,
          provider: provider.recordName,
          waiver_accepted_at: now,
        })
        .select("id")
        .single();
      if (error) throw error;
      const checkout = await provider.createCheckout({
        sessionId: session.id,
        mode: "subscription",
        currency: body.currency,
        lines: [{ name: `${brand.membershipName} — monthly`, description: `Unlimited access to every ${brand.imprint} title while your membership is active.`, amountCents: price }],
        email: user.email,
        userId: user.id,
        successUrl: `${origin}/checkout/success?session=${session.id}`,
        cancelUrl: `${origin}/pricing?cancelled=1`,
      });
      await admin.from("checkout_sessions").update({ provider_checkout_id: checkout.providerCheckoutId }).eq("id", session.id);
      return NextResponse.json({ url: checkout.url });
    }

    const quote = await quoteCart({ items: body.items, currency: body.currency, code: body.code, userId: user.id });
    if (!quote.lines.length) return NextResponse.json({ error: "Your cart is empty — or you already own everything in it." }, { status: 400 });
    if (body.code && quote.discountError) return NextResponse.json({ error: quote.discountError }, { status: 400 });

    const linePrices = distributeDiscount(quote.lines, quote.discountCents);
    const items = quote.lines.map((l) => ({ type: l.type, id: l.id, title: l.title, unitCents: l.unitCents, bookIds: l.bookIds }));
    const { data: session, error } = await admin
      .from("checkout_sessions")
      .insert({
        user_id: user.id,
        email: user.email,
        kind: "cart",
        currency: body.currency,
        items,
        subtotal_cents: quote.subtotalCents,
        discount_cents: quote.discountCents,
        total_cents: quote.totalCents,
        discount_code_id: quote.discount?.id ?? null,
        discount_code: quote.discount?.code ?? null,
        provider: quote.totalCents === 0 ? "free" : provider.recordName,
        waiver_accepted_at: now,
      })
      .select("id")
      .single();
    if (error) throw error;

    // A 100% discount needs no payment page: fulfil straight away.
    if (quote.totalCents === 0) {
      await handlePaymentEvent(
        {
          type: "checkout.completed",
          eventId: `free_${session.id}`,
          checkoutSessionId: session.id,
          providerOrderId: `free_${session.id}`,
          providerPaymentId: null,
          providerSubscriptionId: null,
          providerCustomerId: null,
          email: user.email,
          currency: body.currency,
          subtotalCents: quote.subtotalCents,
          discountCents: quote.discountCents,
          taxCents: 0,
          totalCents: 0,
          receiptUrl: null,
          testMode: false,
        },
        "free",
      );
      return NextResponse.json({ url: `/checkout/success?session=${session.id}` });
    }

    const checkout = await provider.createCheckout({
      sessionId: session.id,
      mode: "payment",
      currency: body.currency,
      lines: quote.lines.map((l, i) => ({
        name: l.type === "bundle" ? `${l.title} (bundle of ${l.bookCount})` : l.title,
        description: [l.subtitle, quote.discount && linePrices[i] !== l.unitCents ? `Was ${formatPrice(l.unitCents, body.currency)} · code ${quote.discount.code}` : null]
          .filter(Boolean)
          .join(" — ") || undefined,
        amountCents: linePrices[i],
        imageUrl: coverUrl(l.coverPath),
      })),
      email: user.email,
      userId: user.id,
      successUrl: `${origin}/checkout/success?session=${session.id}`,
      cancelUrl: `${origin}/cart?cancelled=1`,
    });
    await admin.from("checkout_sessions").update({ provider_checkout_id: checkout.providerCheckoutId }).eq("id", session.id);
    return NextResponse.json({ url: checkout.url });
  } catch (err) {
    console.error("[checkout] failed", err);
    const message = err instanceof Error && /not configured/i.test(err.message) ? err.message : "We couldn't start the checkout. Please try again in a moment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
