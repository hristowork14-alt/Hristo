import Link from "next/link";
import { AdminHeader, Pill, Stat, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { isSubscriptionActive } from "@/lib/data/library";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Memberships" };

export default async function AdminSubscriptions() {
  await requireAdmin();
  const { data: subs } = await createAdminClient().from("subscriptions").select("*").order("created_at", { ascending: false }).limit(300);
  const active = (subs ?? []).filter((s) => isSubscriptionActive(s));
  const mrr = (cur: "USD" | "EUR") => active.filter((s) => s.currency === cur && !s.cancel_at_period_end).reduce((n, s) => n + (s.price_cents ?? 0), 0);
  return (
    <div className="space-y-6">
      <AdminHeader title="Memberships" intro="Members can cancel from their account page (Stripe customer portal). Cancelled members keep access until the end of their paid month." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active members" value={active.length} />
        <Stat label="Monthly recurring (USD)" value={formatPrice(mrr("USD"), "USD")} hint="Excludes scheduled cancellations" />
        <Stat label="Monthly recurring (EUR)" value={formatPrice(mrr("EUR"), "EUR")} hint="Excludes scheduled cancellations" />
      </div>
      <Table head={["Member", "Status", "Price", "Started", "Period ends", ""]} empty={!subs?.length}>
        {(subs ?? []).map((s) => (
          <tr key={s.id}>
            <Td>
              {s.user_id ? (
                <Link href={`/admin/customers/${s.user_id}`} className="hover:text-gold">
                  {s.email ?? s.user_id}
                </Link>
              ) : (
                s.email
              )}
            </Td>
            <Td>
              {isSubscriptionActive(s) ? <Pill tone="success">{s.cancel_at_period_end ? "Cancelling" : "Active"}</Pill> : <Pill>{s.status}</Pill>}
              {s.test_mode ? <span className="ml-2 text-xs text-gold">test</span> : null}
            </Td>
            <Td>{s.price_cents != null ? formatPrice(s.price_cents, isCurrency(s.currency) ? s.currency : "USD") : "—"}</Td>
            <Td className="text-muted">{formatDate(s.created_at)}</Td>
            <Td className="text-muted">{formatDate(s.ends_at ?? s.current_period_end)}</Td>
            <Td className="text-xs text-faint">{s.provider}</Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
