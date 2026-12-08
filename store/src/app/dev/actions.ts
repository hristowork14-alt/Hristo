"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { simulatePayment, simulateSubscriptionChange, simulatorAllowed } from "@/lib/payments/simulator";
import { createAdminClient } from "@/lib/supabase/admin";

async function originOrThrow() {
  const h = await headers();
  const host = h.get("host");
  if (!simulatorAllowed(host)) throw new Error("The payment simulator is turned off here.");
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "");
  return `${local ? "http" : "https"}://${host}`;
}

export async function simulatePayAction(sessionId: string) {
  const origin = await originOrThrow();
  const user = await getUser();
  if (!user) redirect("/login");
  const admin = createAdminClient();
  const { data: s } = await admin.from("checkout_sessions").select("id, user_id, email, kind, currency, total_cents, subtotal_cents, status").eq("id", sessionId).maybeSingle();
  if (!s || s.user_id !== user.id) throw new Error("Checkout not found");
  if (s.status === "open") {
    await simulatePayment(origin, { ...s, kind: s.kind as "cart" | "subscription", user_id: s.user_id! });
  }
  redirect(`/checkout/success?session=${s.id}`);
}

export async function simulateSubscriptionAction(subscriptionId: string, action: "cancel" | "resume" | "end") {
  const origin = await originOrThrow();
  const user = await getUser();
  if (!user) redirect("/login");
  const admin = createAdminClient();
  const { data: sub } = await admin
    .from("subscriptions")
    .select("provider_subscription_id, provider_customer_id, user_id, currency, price_cents, current_period_end")
    .eq("id", subscriptionId)
    .maybeSingle();
  if (!sub || sub.user_id !== user.id) throw new Error("Subscription not found");
  await simulateSubscriptionChange(origin, { ...sub, user_id: sub.user_id! }, action);
  redirect("/dev/subscription?done=" + action);
}
