import Link from "next/link";
import { AdminHeader, Card, Pill, Stat, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { isSubscriptionActive } from "@/lib/data/library";
import { env } from "@/lib/env";
import { STORE_TZ } from "@/lib/admin/time";
import { coverUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

type CurrencyTotals = { currency: string; today_cents: number; today_orders: number; d30_cents: number; d30_orders: number; all_cents: number; all_orders: number };
type Summary = { orders_total: number; orders_paid: number; orders_refunded: number; by_currency: CurrencyTotals[] };

export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const sp = await searchParams;
  const admin = createAdminClient();
  // Test orders count while payments run on the simulator; once Stripe is live they're left out
  // by default. ?test=1 / ?test=0 overrides.
  const simulator = env.paymentsProvider === "simulator";
  const includeTest = sp.test === "1" ? true : sp.test === "0" ? false : simulator;
  // Server component: rendered once per request.
  // eslint-disable-next-line react-hooks/purity
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [{ data: summaryRaw }, { data: best }, { data: orders }, { data: subs }, { count: customers }, { count: published }, { data: failed }, { count: messages }] = await Promise.all([
    admin.rpc("admin_sales_summary", { p_tz: STORE_TZ, p_include_test: includeTest }),
    admin.rpc("admin_best_sellers", { p_limit: 5, p_include_test: includeTest }),
    admin.from("orders").select("id, order_number, email, created_at, status, currency, total_cents, kind, test_mode, user_id").order("created_at", { ascending: false }).limit(10),
    admin.from("subscriptions").select("status, ends_at, cancel_at_period_end"),
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("books").select("id", { count: "exact", head: true }).eq("is_published", true),
    admin.from("webhook_events").select("id, event_name, error, received_at").not("error", "is", null).is("processed_at", null).order("received_at", { ascending: false }).limit(5),
    admin.from("contact_messages").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);
  const summary = (summaryRaw ?? { orders_total: 0, orders_paid: 0, orders_refunded: 0, by_currency: [] }) as unknown as Summary;
  const totals = (cur: "USD" | "EUR") => summary.by_currency.find((c) => c.currency === cur);
  const money = (field: "today" | "d30" | "all") => {
    const usd = totals("USD");
    const eur = totals("EUR");
    const n = (usd?.[`${field}_orders`] ?? 0) + (eur?.[`${field}_orders`] ?? 0);
    return {
      value: formatPrice(Number(usd?.[`${field}_cents`] ?? 0), "USD"),
      hint: `${formatPrice(Number(eur?.[`${field}_cents`] ?? 0), "EUR")} in euros · ${n} paid order${n === 1 ? "" : "s"}`,
    };
  };
  const today = money("today");
  const d30 = money("d30");
  const all = money("all");
  const members = (subs ?? []).filter((s) => isSubscriptionActive(s)).length;

  return (
    <div className="space-y-8">
      <AdminHeader title="Dashboard" intro={`Payments: ${env.paymentsProvider === "simulator" ? "local simulator (test mode)" : "Stripe"}.`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Revenue · today" value={today.value} hint={today.hint} />
        <Stat label="Revenue · last 30 days" value={d30.value} hint={d30.hint} />
        <Stat label="Revenue · all time" value={all.value} hint={all.hint} />
        <Stat
          label="Orders"
          value={summary.orders_total}
          hint={`${summary.orders_paid} paid${summary.orders_refunded ? ` · ${summary.orders_refunded} refunded` : ""}`}
        />
        <Stat label="Active members" value={members} />
        <Stat label="Customers" value={customers ?? 0} hint={`${published ?? 0} books published · ${messages ?? 0} contact messages (30 days)`} />
      </div>
      <p className="text-xs text-faint">
        Counted from every order in the database. Revenue is the total of paid orders, including tax collected by the payment provider; “today” starts at midnight
        Bulgarian time. {includeTest ? "Test-mode orders are included" : "Test-mode orders are left out"} —{" "}
        <Link href={includeTest ? "/admin?test=0" : "/admin?test=1"} className="font-semibold text-gold hover:underline">
          {includeTest ? "leave them out" : "include them"}
        </Link>
        . Your payouts are in your Stripe dashboard.
      </p>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-ink">Best-selling books</h2>
        <Table head={["Book", "Copies sold", "Revenue (USD)", "Revenue (EUR)"]} empty={!best?.length}>
          {(best ?? []).map((b, i) => (
            <tr key={b.book_id}>
              <Td>
                <Link href={`/admin/books/${b.book_id}`} className="flex items-center gap-3 hover:text-gold">
                  <span className="w-5 text-right font-mono text-xs text-faint">{i + 1}</span>
                  {coverUrl(b.cover_path) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={coverUrl(b.cover_path)!} alt="" className="h-12 w-8 shrink-0 rounded object-cover" />
                  ) : (
                    <span className="h-12 w-8 shrink-0 rounded bg-surface" />
                  )}
                  <span className="font-semibold">{b.title}</span>
                </Link>
              </Td>
              <Td>{Number(b.units)}</Td>
              <Td>{formatPrice(Number(b.usd_cents), "USD")}</Td>
              <Td>{formatPrice(Number(b.eur_cents), "EUR")}</Td>
            </tr>
          ))}
        </Table>
        <p className="text-xs text-faint">Books bought on their own, at their price before discounts and tax. Bundle and membership sales aren’t split per book.</p>
      </section>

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
          {(orders ?? []).map((o) => (
            <tr key={o.id}>
              <Td className="font-mono text-xs">
                <Link href={`/admin/orders/${o.id}`} className="hover:text-gold">
                  #{o.order_number}
                </Link>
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
