import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";
import type { CreateCheckoutInput, PaymentEvent, PaymentProvider } from "@/lib/payments/types";

/** Stripe tax codes required by Managed Payments (Stripe as merchant of record). */
const TAX_CODE_EBOOK = "txcd_10302000"; // Digital books, downloaded, permanent rights
const TAX_CODE_EBOOK_SUBSCRIPTION = "txcd_10302002"; // Digital books, downloaded, subscription

let client: Stripe | null = null;
export function stripeClient() {
  if (!client) {
    // Without a real key (simulator mode) we still need the SDK for signature checks.
    client = new Stripe(env.stripeSecretKey || "sk_test_placeholder", {
      appInfo: { name: "ebook-store" },
    });
  }
  return client;
}

const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);
const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

export function mapStripeEvent(event: Stripe.Event): PaymentEvent[] {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status !== "paid" && s.payment_status !== "no_payment_required") {
        return [{ type: "ignored", eventId: event.id, name: `${event.type} (payment ${s.payment_status})` }];
      }
      return [
        {
          type: "checkout.completed",
          eventId: event.id,
          checkoutSessionId: s.metadata?.checkout_session_id ?? null,
          providerOrderId: s.id,
          providerPaymentId: idOf(s.payment_intent),
          providerSubscriptionId: idOf(s.subscription),
          providerCustomerId: idOf(s.customer),
          email: s.customer_details?.email ?? s.customer_email ?? null,
          currency: (s.currency ?? "usd").toUpperCase(),
          subtotalCents: s.amount_subtotal ?? 0,
          discountCents: s.total_details?.amount_discount ?? 0,
          taxCents: s.total_details?.amount_tax ?? 0,
          totalCents: s.amount_total ?? 0,
          receiptUrl: null,
          testMode: !event.livemode,
        },
      ];
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      const sub = event.data.object as Stripe.Subscription;
      const item = sub.items?.data?.[0];
      const periodEnd = iso(item?.current_period_end);
      const cancelAtPeriodEnd = Boolean(sub.cancel_at_period_end || sub.cancel_at);
      const status = sub.status === "canceled" ? "cancelled" : sub.status;
      const endsAt = sub.ended_at
        ? iso(sub.ended_at)
        : sub.cancel_at
          ? iso(sub.cancel_at)
          : cancelAtPeriodEnd
            ? periodEnd
            : null;
      return [
        {
          type: "subscription.updated",
          eventId: event.id,
          providerSubscriptionId: sub.id,
          providerCustomerId: idOf(sub.customer),
          userId: sub.metadata?.user_id ?? null,
          checkoutSessionId: sub.metadata?.checkout_session_id ?? null,
          email: null,
          status,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd,
          endsAt,
          currency: sub.currency ? sub.currency.toUpperCase() : null,
          priceCents: item?.price?.unit_amount ?? null,
          testMode: !event.livemode,
        },
      ];
    }
    case "charge.refunded": {
      const charge = event.data.object as Stripe.Charge;
      const pi = idOf(charge.payment_intent);
      if (!pi) return [{ type: "ignored", eventId: event.id, name: event.type }];
      return [{ type: "payment.refunded", eventId: event.id, providerPaymentId: pi, fullyRefunded: charge.refunded }];
    }
    default:
      return [{ type: "ignored", eventId: event.id, name: event.type }];
  }
}

export function verifyStripeWebhook(rawBody: string, headers: Headers): Stripe.Event {
  const signature = headers.get("stripe-signature");
  if (!signature) throw new Error("Missing Stripe-Signature header");
  if (!env.stripeWebhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return stripeClient().webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  recordName: "stripe",

  async createCheckout(input: CreateCheckoutInput) {
    if (!env.stripeSecretKey) {
      throw new Error("Payments are not configured yet (STRIPE_SECRET_KEY is missing).");
    }
    const metadata = { checkout_session_id: input.sessionId, user_id: input.userId, kind: input.mode };
    const isSub = input.mode === "subscription";
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: input.mode,
      customer_email: input.email,
      client_reference_id: input.userId,
      locale: "en",
      line_items: input.lines.map((line) => ({
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: line.amountCents,
          product_data: {
            name: line.name,
            ...(line.description ? { description: line.description.slice(0, 500) } : {}),
            ...(line.imageUrl?.startsWith("https://") ? { images: [line.imageUrl] } : {}),
            tax_code: isSub ? TAX_CODE_EBOOK_SUBSCRIPTION : TAX_CODE_EBOOK,
          },
          ...(isSub ? { recurring: { interval: "month" as const } } : {}),
        },
      })),
      metadata,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      ...(isSub ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
      ...(env.stripeManagedPayments ? { managed_payments: { enabled: true } } : {}),
    };
    const session = await stripeClient().checkout.sessions.create(params, {
      idempotencyKey: `checkout-${input.sessionId}`,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL.");
    return { url: session.url, providerCheckoutId: session.id };
  },

  async parseWebhook(rawBody, headers) {
    const event = verifyStripeWebhook(rawBody, headers);
    return { eventId: event.id, eventName: event.type, events: mapStripeEvent(event) };
  },

  async createPortalUrl(customerId, returnUrl) {
    if (!env.stripeSecretKey) return null;
    try {
      const portal = await stripeClient().billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
      return portal.url;
    } catch (err) {
      console.error("[payments] could not open the Stripe customer portal", err);
      return null;
    }
  },
};
