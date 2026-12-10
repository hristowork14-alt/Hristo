import Link from "next/link";
import { AdminHeader, Pager, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { isSubscriptionActive } from "@/lib/data/library";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Customers" };

export default async function AdminCustomers({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().replace(/[%,()]/g, "").slice(0, 120) : "";
  const page = Math.max(1, Math.min(10_000, Number(sp.page) || 1));
  const PAGE = 50;
  const admin = createAdminClient();
  let query = admin
    .from("profiles")
    .select("id, email, display_name, role, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.ilike("email", `%${q}%`);
  const { data: people, count: total } = await query;
  // Counts only for the customers on this page.
  const ids = (people ?? []).map((p) => p.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: orders }, { data: subs }, { data: ents }] = await Promise.all([
    admin.from("orders").select("user_id, status").in("user_id", ids.length ? ids : none),
    admin.from("subscriptions").select("user_id, status, ends_at").in("user_id", ids.length ? ids : none),
    admin.from("entitlements").select("user_id").is("revoked_at", null).in("user_id", ids.length ? ids : none),
  ]);
  const pageHref = (n: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (n > 1) u.set("page", String(n));
    const qs = u.toString();
    return `/admin/customers${qs ? `?${qs}` : ""}`;
  };
  const count = (rows: { user_id: string | null }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.user_id) m.set(r.user_id, (m.get(r.user_id) ?? 0) + 1);
    return m;
  };
  const orderCount = count(orders);
  const bookCount = count(ents);
  const members = new Set((subs ?? []).filter((s) => isSubscriptionActive(s)).map((s) => s.user_id));

  return (
    <div className="space-y-6">
      <AdminHeader title="Customers" intro="Everyone with an account. Open a customer to see their library, reset download counts or grant a book." />
      <form className="flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Search by email" aria-label="Search customers" className="field max-w-xs" />
        <button className="btn btn-ghost">Search</button>
      </form>
      <Table head={["Customer", "Joined", "Orders", "Books", "Membership", "Role"]} empty={!people?.length}>
        {(people ?? []).map((p) => (
          <tr key={p.id}>
            <Td>
              <Link href={`/admin/customers/${p.id}`} className="font-semibold hover:text-gold">
                {p.email}
              </Link>
              {p.display_name ? <p className="text-xs text-faint">{p.display_name}</p> : null}
            </Td>
            <Td className="text-muted">{formatDate(p.created_at)}</Td>
            <Td>{orderCount.get(p.id) ?? 0}</Td>
            <Td>{bookCount.get(p.id) ?? 0}</Td>
            <Td>{members.has(p.id) ? <Pill tone="gold">Member</Pill> : "—"}</Td>
            <Td>{p.role === "admin" ? <Pill tone="gold">Admin</Pill> : <span className="text-muted">Customer</span>}</Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pageSize={PAGE} total={total ?? 0} href={pageHref} />
    </div>
  );
}
