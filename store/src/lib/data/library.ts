import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const ACTIVE = ["active", "on_trial", "trialing", "past_due"];

export interface SubscriptionRow {
  id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  ends_at: string | null;
  currency: string | null;
  price_cents: number | null;
  provider: string;
  provider_customer_id: string | null;
  provider_subscription_id: string;
  created_at: string;
  test_mode: boolean;
}

export function isSubscriptionActive(s: Pick<SubscriptionRow, "status" | "ends_at">, now = Date.now()) {
  if (ACTIVE.includes(s.status)) return true;
  if ((s.status === "cancelled" || s.status === "canceled") && s.ends_at && new Date(s.ends_at).getTime() > now) return true;
  return false;
}

/** The user's most relevant subscription (active first, then most recent). */
export async function getSubscription(userId: string): Promise<SubscriptionRow | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("subscriptions")
    .select("id, status, current_period_end, cancel_at_period_end, ends_at, currency, price_cents, provider, provider_customer_id, provider_subscription_id, created_at, test_mode")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as SubscriptionRow[];
  return rows.find((r) => isSubscriptionActive(r)) ?? rows[0] ?? null;
}

export async function getEntitlements(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("entitlements")
    .select("id, book_id, order_id, source, download_count, download_limit, revoked_at, created_at")
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getSubscriptionDownloadCounts(userId: string, since: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("downloads")
    .select("book_id")
    .eq("user_id", userId)
    .eq("via", "subscription")
    .gte("created_at", since);
  const counts = new Map<string, number>();
  for (const d of data ?? []) counts.set(d.book_id, (counts.get(d.book_id) ?? 0) + 1);
  return counts;
}
