import { notFound } from "next/navigation";
import { grantBookAction, resetDownloadsAction, setDownloadLimitAction, toggleEntitlementAction } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { AdminHeader, Card, Pill, Stat, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";
import { isSubscriptionActive } from "@/lib/data/library";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Customer" };

export default async function AdminCustomer({ params }: PageProps<"/admin/customers/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const admin = createAdminClient();
  const [{ data: p }, { data: ents }, { data: orders }, { data: subs }, { data: books }, { data: downloads }, settings] = await Promise.all([
    admin.from("profiles").select("*").eq("id", id).maybeSingle(),
    admin.from("entitlements").select("id, book_id, source, download_count, download_limit, revoked_at, created_at, books(title)").eq("user_id", id).order("created_at", { ascending: false }),
    admin.from("orders").select("id, order_number, created_at, status, currency, total_cents, kind").eq("user_id", id).order("created_at", { ascending: false }),
    admin.from("subscriptions").select("*").eq("user_id", id).order("created_at", { ascending: false }),
    admin.from("books").select("id, title").order("title"),
    admin.from("downloads").select("id, created_at, via, books(title)").eq("user_id", id).order("created_at", { ascending: false }).limit(30),
    getSettings(),
  ]);
  if (!p) notFound();
  const owned = new Set((ents ?? []).filter((e) => !e.revoked_at).map((e) => e.book_id));
  // Lifetime spend: paid orders, per currency.
  const spent = (cur: "USD" | "EUR") => (orders ?? []).filter((o) => o.status === "paid" && o.currency === cur).reduce((n, o) => n + o.total_cents, 0);
  const paidCount = (orders ?? []).filter((o) => o.status === "paid").length;

  return (
    <div className="space-y-8">
      <AdminHeader title={p.email ?? "Customer"} intro={`Joined ${formatDate(p.created_at)} · ${p.role === "admin" ? "Admin" : "Customer"}${p.display_name ? ` · ${p.display_name}` : ""}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Spent · USD" value={formatPrice(spent("USD"), "USD")} />
        <Stat label="Spent · EUR" value={formatPrice(spent("EUR"), "EUR")} />
        <Stat label="Paid orders" value={paidCount} hint={`${owned.size} book${owned.size === 1 ? "" : "s"} in their library`} />
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-ink">Library</h2>
        <Table head={["Book", "Source", "Downloads", "Limit", "Status", ""]} empty={!ents?.length}>
          {(ents ?? []).map((e) => {
            const limit = e.download_limit ?? settings.download_limit;
            return (
              <tr key={e.id}>
                <Td className="font-semibold">{(e.books as { title: string } | null)?.title}</Td>
                <Td className="capitalize text-muted">{e.source.replace("_", " ")}</Td>
                <Td>
                  {e.download_count} / {limit}
                </Td>
                <Td>
                  <form action={setDownloadLimitAction.bind(null, e.id, id)} className="flex items-center gap-2">
                    <input name="limit" type="number" min={0} max={1000} defaultValue={e.download_limit ?? ""} placeholder={`${settings.download_limit} (default)`} className="field !w-32 !py-1.5 text-xs" aria-label="Custom download limit" />
                    <button className="text-xs font-semibold text-gold hover:underline">Set</button>
                  </form>
                </Td>
                <Td>{e.revoked_at ? <Pill tone="danger">Revoked</Pill> : <Pill tone="success">Active</Pill>}</Td>
                <Td className="whitespace-nowrap text-right">
                  <form action={resetDownloadsAction.bind(null, e.id, id)} className="inline">
                    <button className="text-xs font-semibold text-gold hover:underline">Reset count</button>
                  </form>
                  <form action={toggleEntitlementAction.bind(null, e.id, id, !e.revoked_at)} className="ml-3 inline">
                    {e.revoked_at ? (
                      <button className="text-xs font-semibold text-danger hover:underline">Restore</button>
                    ) : (
                      <ConfirmButton message={`Remove “${e.books?.title ?? "this book"}” from this customer’s library? You can restore it later.`} className="text-xs font-semibold text-danger hover:underline">
                        Revoke
                      </ConfirmButton>
                    )}
                  </form>
                </Td>
              </tr>
            );
          })}
        </Table>
        <Card>
          <form action={grantBookAction.bind(null, id)} className="flex flex-wrap items-end gap-3">
            <label className="block flex-1">
              <span className="label">Give this customer a book (free)</span>
              <select name="book_id" className="field mt-2" required>
                {(books ?? [])
                  .filter((b) => !owned.has(b.id))
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
              </select>
            </label>
            <button className="btn btn-gold">Grant access</button>
          </form>
        </Card>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-ink">Orders</h2>
          <Table head={["Order", "Date", "Total", "Status"]} empty={!orders?.length}>
            {(orders ?? []).map((o) => (
              <tr key={o.id}>
                <Td className="font-mono text-xs">#{o.order_number}</Td>
                <Td className="text-muted">{formatDate(o.created_at)}</Td>
                <Td>{formatPrice(o.total_cents, isCurrency(o.currency) ? o.currency : "USD")}</Td>
                <Td className="capitalize">{o.status.replace("_", " ")}</Td>
              </tr>
            ))}
          </Table>
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-ink">Membership</h2>
          {(subs ?? []).length === 0 ? <p className="text-sm text-muted">Never subscribed.</p> : null}
          {(subs ?? []).map((s) => (
            <Card key={s.id}>
              <p className="font-semibold text-ink">
                {isSubscriptionActive(s) ? "Active" : "Inactive"} · <span className="text-muted">{s.status}</span>
                {s.test_mode ? <span className="ml-2 text-xs text-gold">test</span> : null}
              </p>
              <p className="mt-1 text-sm text-muted">
                Since {formatDate(s.created_at)} · period ends {formatDate(s.current_period_end)}
                {s.cancel_at_period_end ? " · cancels at period end" : ""}
              </p>
            </Card>
          ))}
          <h2 className="pt-4 font-display text-xl font-bold text-ink">Recent downloads</h2>
          <ul className="space-y-1 text-sm text-muted">
            {(downloads ?? []).length === 0 ? <li>None yet.</li> : null}
            {(downloads ?? []).map((d) => (
              <li key={d.id}>
                {formatDate(d.created_at)} · {(d.books as { title: string } | null)?.title} · {d.via}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
