import "server-only";
import crypto from "node:crypto";
import { env } from "@/lib/env";
import { stripeClient, verifyStripeWebhook, mapStripeEvent } from "@/lib/payments/stripe";
import type { PaymentProvider } from "@/lib/payments/types";

/**
 * PAYMENT SIMULATOR (test mode).
 * Shows a fake checkout page and, when you click "Pay", sends Stripe-shaped,
 * correctly signed webhooks to /api/webhooks/stripe — the exact same code path
 * real Stripe payments use. It runs on localhost, or on a hosted preview only
 * when ALLOW_PAYMENT_SIMULATOR=true is set (never set that on a live shop).
 */
export function simulatorAllowed(host: string | null | undefined) {
  if (env.paymentsProvider !== "simulator") return false;
  if (process.env.ALLOW_PAYMENT_SIMULATOR === "true") return true;
  if (process.env.VERCEL) return false;
  const h = (host ?? "").split(":")[0];
  return h === "localhost" || h === "127.0.0.1";
}

const rid = (prefix: string) => `${prefix}_sim_${crypto.randomBytes(9).toString("hex")}`;

export const simulatorProvider: PaymentProvider = {
  id: "simulator",
  recordName: "simulator",
  async createCheckout(input) {
    return { url: `/dev/checkout/${input.sessionId}`, providerCheckoutId: rid("cs_test") };
  },
  async parseWebhook(rawBody, headers) {
    const event = verifyStripeWebhook(rawBody, headers);
    return { eventId: event.id, eventName: event.type, events: mapStripeEvent(event) };
  },
  async createPortalUrl() {
    return "/dev/subscription";
  },
};

function envelope(type: string, object: Record<string, unknown>) {
  return {
    id: rid("evt"),
    object: "event",
    api_version: "2026-11-18.endive",
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 1,
    request: { id: null, idempotency_key: null },
    type,
    data: { object },
  };
}

async function post(origin: string, event: object) {
  const payload = JSON.stringify(event);
  const header = stripeClient().webhooks.generateTestHeaderString({ payload, secret: env.stripeWebhookSecret });
  const res = await fetch(`${origin}/api/webhooks/stripe`, {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": header },
    body: payload,
  });
  if (!res.ok) throw new Error(`Webhook returned ${res.status}: ${await res.text()}`);
}

export interface SimSession {
  id: string;
  user_id: string;
  email: string;
  kind: "cart" | "subscription";
  currency: string;
  total_cents: number;
  subtotal_cents: number;
}

/** Simulates a successful payment for one of our checkout sessions. */
export async function simulatePayment(origin: string, s: SimSession) {
  const now = Math.floor(Date.now() / 1000);
  const metadata = { checkout_session_id: s.id, user_id: s.user_id, kind: s.kind === "cart" ? "payment" : "subscription" };
  const isSub = s.kind === "subscription";
  const customer = rid("cus");
  const subscriptionId = isSub ? rid("sub") : null;
  const currency = s.currency.toLowerCase();

  if (isSub) {
    // Real Stripe may deliver these in any order; we send the subscription first on purpose.
    await post(
      origin,
      envelope("customer.subscription.created", {
        id: subscriptionId,
        object: "subscription",
        status: "active",
        customer,
        currency,
        cancel_at_period_end: false,
        cancel_at: null,
        ended_at: null,
        metadata,
        items: {
          object: "list",
          data: [
            {
              id: rid("si"),
              object: "subscription_item",
              current_period_start: now,
              current_period_end: now + 30 * 86400,
              price: { id: rid("price"), unit_amount: s.total_cents, currency, recurring: { interval: "month" } },
            },
          ],
        },
      }),
    );
  }

  await post(
    origin,
    envelope("checkout.session.completed", {
      id: rid("cs_test"),
      object: "checkout.session",
      mode: isSub ? "subscription" : "payment",
      status: "complete",
      payment_status: "paid",
      currency,
      amount_subtotal: s.total_cents,
      amount_total: s.total_cents,
      total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
      customer_email: s.email,
      customer_details: { email: s.email, name: "Test Buyer" },
      customer: isSub ? customer : null,
      payment_intent: isSub ? null : rid("pi"),
      subscription: subscriptionId,
      client_reference_id: s.user_id,
      metadata,
    }),
  );
}

export interface SimSubscription {
  provider_subscription_id: string;
  provider_customer_id: string | null;
  user_id: string;
  currency: string | null;
  price_cents: number | null;
  current_period_end: string | null;
}

/** Simulates the customer cancelling (at period end), resuming, or the membership ending now. */
export async function simulateSubscriptionChange(origin: string, sub: SimSubscription, action: "cancel" | "resume" | "end") {
  const now = Math.floor(Date.now() / 1000);
  const periodEnd = sub.current_period_end ? Math.floor(new Date(sub.current_period_end).getTime() / 1000) : now + 30 * 86400;
  const base = {
    id: sub.provider_subscription_id,
    object: "subscription",
    customer: sub.provider_customer_id,
    currency: (sub.currency ?? "usd").toLowerCase(),
    metadata: { user_id: sub.user_id },
    items: {
      object: "list",
      data: [
        {
          id: rid("si"),
          object: "subscription_item",
          current_period_start: periodEnd - 30 * 86400,
          current_period_end: periodEnd,
          price: { id: rid("price"), unit_amount: sub.price_cents ?? 0, currency: (sub.currency ?? "usd").toLowerCase(), recurring: { interval: "month" } },
        },
      ],
    },
  };
  if (action === "cancel") {
    await post(origin, envelope("customer.subscription.updated", { ...base, status: "active", cancel_at_period_end: true, cancel_at: periodEnd, ended_at: null }));
  } else if (action === "resume") {
    await post(origin, envelope("customer.subscription.updated", { ...base, status: "active", cancel_at_period_end: false, cancel_at: null, ended_at: null }));
  } else {
    await post(origin, envelope("customer.subscription.deleted", { ...base, status: "canceled", cancel_at_period_end: false, cancel_at: null, ended_at: now }));
  }
}
