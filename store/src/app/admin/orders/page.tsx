import Link from "next/link";
import { AdminHeader, Pager, Pill, Table, Td } from "@/components/admin/ui";
import { dayStartUtc, nextDay } from "@/lib/admin/time";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Orders" };

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const from = typeof sp.from === "string" ? sp.from : "";
  const to = typeof sp.to === "string" ? sp.to : "";
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));
  const PAGE = 50;
  // Dates are whole days in the store's time zone; "to" is inclusive.
  const fromIso = dayStartUtc(from);
  const toIso = dayStartUtc(to) ? dayStartUtc(nextDay(to)) : null;
  let query = createAdminClient()
    .from("orders")
    .select("id, order_number, user_id, email, created_at, kind, status, currency, subtotal_cents, discount_cents, tax_cents, total_cents, discount_code, provider, test_mode, order_items(title)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`email.ilike.%${q.replace(/[%,()]/g, "")}%,order_number.ilike.%${q.replace(/[%,()]/g, "").toUpperCase()}%`);
  if (["paid", "refunded", "partially_refunded"].includes(status)) query = query.eq("status", status);
  if (fromIso) query = query.gte("created_at", fromIso);
  if (toIso) query = query.lt("created_at", toIso);
  const { data: orders, count } = await query;
  const filtered = Boolean(q || status || fromIso || toIso);
  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (status) u.set("status", status);
    if (from) u.set("from", from);
    if (to) u.set("to", to);
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return `/admin/orders${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <AdminHeader title="Orders" intro="Every completed checkout. Refunds are issued from your Stripe dashboard; the store updates automatically and removes access on full refunds." />
      <form className="flex flex-wrap items-end gap-3" role="search">
        <label className="block">
          <span className="label">Search</span>
          <input name="q" defaultValue={q} placeholder="Email or order #" className="field mt-2 max-w-xs" />
        </label>
        <label className="block">
          <span className="label">From</span>
          <input type="date" name="from" defaultValue={from} max={to || undefined} className="field mt-2 w-[170px]" />
        </label>
        <label className="block">
          <span className="label">To</span>
          <input type="date" name="to" defaultValue={to} min={from || undefined} className="field mt-2 w-[170px]" />
        </label>
        <label className="block">
          <span className="label">Payment status</span>
          <select name="status" defaultValue={status} className="field mt-2 max-w-[200px]">
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
            <option value="partially_refunded">Partially refunded</option>
          </select>
        </label>
        <button className="btn btn-ghost">Filter</button>
        {filtered ? (
          <Link href="/admin/orders" className="self-center pb-3 text-sm font-semibold text-gold hover:underline">
            Clear
          </Link>
        ) : null}
      </form>
      <p className="text-xs text-faint">Dates follow Bulgarian time. Open an order to see its details or re-send the download email.</p>
      <Table head={["Order", "Date", "Customer", "Items", "Total", "Status"]} empty={!orders?.length}>
        {(orders ?? []).map((o) => {
          const c = isCurrency(o.currency) ? o.currency : "USD";
          return (
            <tr key={o.id}>
              <Td className="font-mono text-xs">
                <Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:text-gold">
                  #{o.order_number}
                </Link>
                <p className="mt-1 font-sans text-[11px] text-faint">
                  {o.provider}
                  {o.test_mode ? " · test" : ""}
                </p>
              </Td>
              <Td className="whitespace-nowrap text-muted">{formatDate(o.created_at)}</Td>
              <Td>
                {o.user_id ? (
                  <Link href={`/admin/customers/${o.user_id}`} className="hover:text-gold">
                    {o.email}
                  </Link>
                ) : (
                  o.email
                )}
              </Td>
              <Td className="max-w-xs">
                {o.kind === "subscription" ? "Membership" : (o.order_items ?? []).map((i) => i.title).join(", ")}
                {o.discount_code ? <p className="text-xs text-faint">Code {o.discount_code} (−{formatPrice(o.discount_cents, c)})</p> : null}
              </Td>
              <Td className="whitespace-nowrap">
                {formatPrice(o.total_cents, c)}
                {o.tax_cents ? <p className="text-xs text-faint">incl. tax {formatPrice(o.tax_cents, c)}</p> : null}
              </Td>
              <Td>{o.status === "paid" ? <Pill tone="success">Paid</Pill> : <Pill tone="danger">{o.status.replace("_", " ")}</Pill>}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} href={pageHref} />
    </div>
  );
}
