import Link from "next/link";
import { AdminHeader, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Orders" };

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  let query = createAdminClient()
    .from("orders")
    .select("id, order_number, user_id, email, created_at, kind, status, currency, subtotal_cents, discount_cents, tax_cents, total_cents, discount_code, provider, test_mode, order_items(title)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (q) query = query.or(`email.ilike.%${q.replace(/[%,()]/g, "")}%,order_number.ilike.%${q.replace(/[%,()]/g, "").toUpperCase()}%`);
  if (["paid", "refunded", "partially_refunded"].includes(status)) query = query.eq("status", status);
  const { data: orders } = await query;

  return (
    <div className="space-y-6">
      <AdminHeader title="Orders" intro="Every completed checkout. Refunds are issued from your Stripe dashboard; the store updates automatically and removes access on full refunds." />
      <form className="flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search email or order #" className="field max-w-xs" />
        <select name="status" defaultValue={status} className="field max-w-[200px]">
          <option value="">All statuses</option>
          <option value="paid">Paid</option>
          <option value="refunded">Refunded</option>
          <option value="partially_refunded">Partially refunded</option>
        </select>
        <button className="btn btn-ghost">Filter</button>
      </form>
      <Table head={["Order", "Date", "Customer", "Items", "Total", "Status"]} empty={!orders?.length}>
        {(orders ?? []).map((o) => {
          const c = isCurrency(o.currency) ? o.currency : "USD";
          return (
            <tr key={o.id}>
              <Td className="font-mono text-xs">
                #{o.order_number}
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
    </div>
  );
}
