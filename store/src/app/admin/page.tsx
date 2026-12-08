import Link from "next/link";
import { AdminHeader, Card, Pill, Stat, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { isSubscriptionActive } from "@/lib/data/library";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  await requireAdmin();
  const admin = createAdminClient();
  // Server component: rendered once per request.
  // eslint-disable-next-line react-hooks/purity
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ data: orders }, { data: subs }, { count: customers }, { count: published }, { data: failed }, { count: messages }] = await Promise.all([
    admin.from("orders").select("id, order_number, email, created_at, status, currency, total_cents, kind, test_mode, user_id").order("created_at", { ascending: false }).limit(500),
    admin.from("subscriptions").select("status, ends_at, cancel_at_period_end"),
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("books").select("id", { count: "exact", head: true }).eq("is_published", true),
    admin.from("webhook_events").select("id, event_name, error, received_at").not("error", "is", null).is("processed_at", null).order("received_at", { ascending: false }).limit(5),
    admin.from("contact_messages").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);
  const paid = (orders ?? []).filter((o) => o.status === "paid");
  const sum = (rows: typeof paid, cur: "USD" | "EUR") => rows.filter((o) => o.currency === cur).reduce((n, o) => n + o.total_cents, 0);
  const recent = paid.filter((o) => o.created_at >= since);
  const members = (subs ?? []).filter((s) => isSubscriptionActive(s)).length;

  return (
    <div className="space-y-8">
      <AdminHeader title="Dashboard" intro={`Payments: ${env.paymentsProvider === "simulator" ? "local simulator (test mode)" : "Stripe"}.`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue · last 30 days" value={formatPrice(sum(recent, "USD"), "USD")} hint={`${formatPrice(sum(recent, "EUR"), "EUR")} in euros · ${recent.length} orders`} />
        <Stat label="Revenue · all time" value={formatPrice(sum(paid, "USD"), "USD")} hint={`${formatPrice(sum(paid, "EUR"), "EUR")} in euros · ${paid.length} orders`} />
        <Stat label="Active members" value={members} />
        <Stat label="Customers" value={customers ?? 0} hint={`${published ?? 0} books published · ${messages ?? 0} contact messages (30 days)`} />
      </div>
      <p className="text-xs text-faint">Totals include tax collected by the payment provider and test-mode orders. Your payouts are in your Stripe dashboard.</p>

      {failed?.length ? (
        <Card className="border-danger/50">
          <p className="font-semibold text-danger">Payment events that failed to process</p>
          <p className="mt-1 text-sm text-muted">Stripe retries these automatically. If they keep failing, a purchase may not have reached a library.</p>
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {failed.map((f) => (
              <li key={f.id}>
                {formatDate(f.received_at)} · {f.event_name} · {f.error}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-ink">Latest orders</h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-gold hover:underline">
            All orders
          </Link>
        </div>
        <Table head={["Order", "Date", "Customer", "Type", "Total", "Status"]} empty={!orders?.length}>
          {(orders ?? []).slice(0, 10).map((o) => (
            <tr key={o.id}>
              <Td className="font-mono text-xs">
                #{o.order_number}
                {o.test_mode ? <span className="ml-1 text-gold">test</span> : null}
              </Td>
              <Td className="text-muted">{formatDate(o.created_at)}</Td>
              <Td>{o.email}</Td>
              <Td className="capitalize text-muted">{o.kind === "cart" ? "Books" : "Membership"}</Td>
              <Td>{formatPrice(o.total_cents, isCurrency(o.currency) ? o.currency : "USD")}</Td>
              <Td>{o.status === "paid" ? <Pill tone="success">Paid</Pill> : <Pill tone="danger">{o.status}</Pill>}</Td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
