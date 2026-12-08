import "server-only";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/data/settings";
import { sendEmail } from "@/lib/email";
import {
  booksReadyEmail,
  orderConfirmationEmail,
  subscriptionCancelledEmail,
  subscriptionStartedEmail,
} from "@/lib/email/templates";
import type { PaymentEvent } from "@/lib/payments/types";
import { formatDate, formatPrice, isCurrency, type Currency } from "@/lib/utils";

interface SessionItem {
  type: "book" | "bundle";
  id: string;
  title: string;
  unitCents: number;
  bookIds: string[];
}

const ACTIVE_STATUSES = ["active", "on_trial", "trialing", "past_due"];

function shortOrderNumber(id: string) {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

/**
 * Turns verified payment events into orders, library access and emails.
 * Idempotent: the same event can arrive more than once without side effects.
 */
export async function handlePaymentEvent(event: PaymentEvent, provider: string) {
  switch (event.type) {
    case "checkout.completed":
      return fulfillCheckout(event, provider);
    case "subscription.updated":
      return syncSubscription(event, provider);
    case "payment.refunded":
      return handleRefund(event, provider);
    default:
      return;
  }
}

async function fulfillCheckout(e: Extract<PaymentEvent, { type: "checkout.completed" }>, provider: string) {
  const admin = createAdminClient();

  // Already recorded? (webhook retries)
  const { data: existing } = await admin
    .from("orders")
    .select("id")
    .eq("provider", provider)
    .eq("provider_order_id", e.providerOrderId)
    .maybeSingle();
  if (existing) return;

  if (!e.checkoutSessionId) throw new Error(`Checkout ${e.providerOrderId} has no checkout_session_id metadata`);
  const { data: session, error: sErr } = await admin
    .from("checkout_sessions")
    .select("*")
    .eq("id", e.checkoutSessionId)
    .maybeSingle();
  if (sErr) throw sErr;
  if (!session) throw new Error(`Unknown checkout session ${e.checkoutSessionId}`);

  const items = (session.items as unknown as SessionItem[]) ?? [];
  const currency: Currency = isCurrency(e.currency) ? e.currency : (session.currency as Currency);

  const { data: order, error: oErr } = await admin
    .from("orders")
    .insert({
      user_id: session.user_id,
      email: e.email ?? session.email,
      checkout_session_id: session.id,
      provider,
      provider_order_id: e.providerOrderId,
      provider_payment_id: e.providerPaymentId,
      kind: session.kind,
      status: "paid",
      currency,
      subtotal_cents: session.subtotal_cents,
      discount_cents: session.discount_cents,
      tax_cents: e.taxCents,
      total_cents: e.totalCents,
      discount_code: session.discount_code,
      receipt_url: e.receiptUrl,
      test_mode: e.testMode,
    })
    .select("id, created_at")
    .single();
  if (oErr) {
    // Unique violation = a parallel delivery already inserted it.
    if (oErr.code === "23505") return;
    throw oErr;
  }
  const orderNumber = shortOrderNumber(order.id);
  await admin.from("orders").update({ order_number: orderNumber }).eq("id", order.id);

  if (session.kind === "subscription") {
    await admin.from("order_items").insert({
      order_id: order.id,
      item_type: "subscription",
      title: "Membership — first month",
      unit_price_cents: session.total_cents,
    });
    if (e.providerSubscriptionId) {
      // Link the subscription to the user even if its own event hasn't arrived yet.
      await admin
        .from("subscriptions")
        .upsert(
          {
            provider,
            provider_subscription_id: e.providerSubscriptionId,
            provider_customer_id: e.providerCustomerId,
            user_id: session.user_id,
            email: e.email ?? session.email,
            status: "active",
            currency,
            price_cents: session.total_cents,
            test_mode: e.testMode,
          },
          { onConflict: "provider,provider_subscription_id", ignoreDuplicates: true },
        );
      await maybeSendStartedEmail(provider, e.providerSubscriptionId);
    }
  } else {
    await admin.from("order_items").insert(
      items.map((i) => ({
        order_id: order.id,
        item_type: i.type,
        book_id: i.type === "book" ? i.id : null,
        bundle_id: i.type === "bundle" ? i.id : null,
        title: i.title,
        unit_price_cents: i.unitCents,
      })),
    );

    // Grant every book (bundles expand to their books).
    const grants = new Map<string, "purchase" | "bundle">();
    for (const i of items) for (const id of i.bookIds) if (!grants.has(id)) grants.set(id, i.type === "bundle" ? "bundle" : "purchase");
    const bookIds = [...grants.keys()];
    if (bookIds.length) {
      const { data: prior } = await admin
        .from("entitlements")
        .select("id, book_id, revoked_at")
        .eq("user_id", session.user_id)
        .in("book_id", bookIds);
      const priorMap = new Map((prior ?? []).map((p) => [p.book_id, p]));
      const fresh = bookIds.filter((id) => !priorMap.has(id));
      if (fresh.length) {
        const { error } = await admin.from("entitlements").insert(
          fresh.map((book_id) => ({ user_id: session.user_id, book_id, order_id: order.id, source: grants.get(book_id)! })),
        );
        if (error && error.code !== "23505") throw error;
      }
      // Re-buying a refunded book restores it with a fresh download allowance.
      const restored = (prior ?? []).filter((p) => p.revoked_at);
      for (const p of restored) {
        await admin
          .from("entitlements")
          .update({ revoked_at: null, order_id: order.id, download_count: 0, source: grants.get(p.book_id)! })
          .eq("id", p.id);
      }
    }

    if (session.discount_code_id) {
      const { data: d } = await admin
        .from("discount_codes")
        .select("redemption_count")
        .eq("id", session.discount_code_id)
        .maybeSingle();
      if (d) await admin.from("discount_codes").update({ redemption_count: d.redemption_count + 1 }).eq("id", session.discount_code_id);
    }

    // Emails: confirmation + "ready in your library".
    const to = e.email ?? session.email;
    const libraryUrl = `${env.siteUrl}/library`;
    const settings = await getSettings();
    const { data: books } = await admin.from("books").select("title").in("id", bookIds);
    const confirmation = orderConfirmationEmail({
      orderNumber,
      items: items.map((i) => ({ title: i.title, unitCents: i.unitCents })),
      currency,
      subtotalCents: session.subtotal_cents,
      discountCents: session.discount_cents,
      taxCents: e.taxCents,
      totalCents: e.totalCents,
      libraryUrl,
    });
    await sendEmail({ to, ...confirmation });
    const ready = booksReadyEmail({
      titles: (books ?? []).map((b) => b.title),
      libraryUrl,
      downloadLimit: settings.download_limit,
    });
    await sendEmail({ to, ...ready });
  }

  await admin
    .from("checkout_sessions")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", session.id);
  revalidatePath("/library");
}

async function syncSubscription(e: Extract<PaymentEvent, { type: "subscription.updated" }>, provider: string) {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("subscriptions")
    .select("*")
    .eq("provider", provider)
    .eq("provider_subscription_id", e.providerSubscriptionId)
    .maybeSingle();

  let userId = existing?.user_id ?? e.userId;
  let email = existing?.email ?? e.email;
  if (!userId && e.checkoutSessionId) {
    const { data: s } = await admin.from("checkout_sessions").select("user_id, email").eq("id", e.checkoutSessionId).maybeSingle();
    userId = s?.user_id ?? null;
    email = email ?? s?.email ?? null;
  }
  if (userId && !email) {
    const { data: p } = await admin.from("profiles").select("email").eq("id", userId).maybeSingle();
    email = p?.email ?? null;
  }

  const row = {
    provider,
    provider_subscription_id: e.providerSubscriptionId,
    provider_customer_id: e.providerCustomerId ?? existing?.provider_customer_id ?? null,
    user_id: userId,
    email,
    status: e.status,
    current_period_end: e.currentPeriodEnd,
    cancel_at_period_end: e.cancelAtPeriodEnd,
    ends_at: e.endsAt,
    currency: e.currency ?? existing?.currency ?? null,
    price_cents: e.priceCents ?? existing?.price_cents ?? null,
    test_mode: e.testMode,
  };

  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "provider,provider_subscription_id" });
  if (error) throw error;

  if (ACTIVE_STATUSES.includes(e.status) && !e.cancelAtPeriodEnd) {
    await maybeSendStartedEmail(provider, e.providerSubscriptionId);
    // A resumed membership should be able to send a future cancellation notice again.
    if (existing?.cancel_notified_at) {
      await admin
        .from("subscriptions")
        .update({ cancel_notified_at: null })
        .eq("provider", provider)
        .eq("provider_subscription_id", e.providerSubscriptionId);
    }
  }

  const cancelled = e.cancelAtPeriodEnd || e.status === "cancelled" || e.status === "expired";
  if (cancelled) {
    const { data: fresh } = await admin
      .from("subscriptions")
      .select("id, email, ends_at, cancel_notified_at")
      .eq("provider", provider)
      .eq("provider_subscription_id", e.providerSubscriptionId)
      .single();
    if (fresh && !fresh.cancel_notified_at && fresh.email) {
      await admin.from("subscriptions").update({ cancel_notified_at: new Date().toISOString() }).eq("id", fresh.id);
      const endsAt = fresh.ends_at && new Date(fresh.ends_at).getTime() > Date.now() ? formatDate(fresh.ends_at) : null;
      await sendEmail({ to: fresh.email, ...subscriptionCancelledEmail({ endsAt, pricingUrl: `${env.siteUrl}/pricing` }) });
    }
  }
  revalidatePath("/library");
  revalidatePath("/account");
}

async function maybeSendStartedEmail(provider: string, providerSubscriptionId: string) {
  const admin = createAdminClient();
  // Claim the notification atomically so it's sent exactly once.
  const { data: claimed } = await admin
    .from("subscriptions")
    .update({ started_notified_at: new Date().toISOString() })
    .eq("provider", provider)
    .eq("provider_subscription_id", providerSubscriptionId)
    .is("started_notified_at", null)
    .not("user_id", "is", null)
    .select("email, current_period_end, price_cents, currency")
    .maybeSingle();
  if (!claimed?.email) return;
  const currency = isCurrency(claimed.currency) ? claimed.currency : "USD";
  await sendEmail({
    to: claimed.email,
    ...subscriptionStartedEmail({
      renewsAt: claimed.current_period_end ? formatDate(claimed.current_period_end) : null,
      priceLabel: claimed.price_cents ? formatPrice(claimed.price_cents, currency) : null,
      libraryUrl: `${env.siteUrl}/library`,
      accountUrl: `${env.siteUrl}/account`,
    }),
  });
}

async function handleRefund(e: Extract<PaymentEvent, { type: "payment.refunded" }>, provider: string) {
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("id, status")
    .eq("provider", provider)
    .eq("provider_payment_id", e.providerPaymentId)
    .maybeSingle();
  if (!order) return;
  await admin
    .from("orders")
    .update({ status: e.fullyRefunded ? "refunded" : "partially_refunded", refunded_at: new Date().toISOString() })
    .eq("id", order.id);
  if (e.fullyRefunded) {
    await admin.from("entitlements").update({ revoked_at: new Date().toISOString() }).eq("order_id", order.id).is("revoked_at", null);
  }
  revalidatePath("/library");
}
