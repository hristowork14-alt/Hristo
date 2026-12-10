import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ResendDownloadForm } from "@/components/admin/ResendDownloadForm";
import { AdminHeader, Card, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata = { title: "Order" };

const STATUS: Record<string, { label: string; tone: "success" | "danger" | "gold" }> = {
  paid: { label: "Paid", tone: "success" },
  refunded: { label: "Refunded", tone: "danger" },
  partially_refunded: { label: "Partially refunded", tone: "gold" },
};

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const admin = createAdminClient();
  const { data: o } = await admin
    .from("orders")
    .select(
      "id, order_number, user_id, email, created_at, kind, status, currency, subtotal_cents, discount_cents, tax_cents, total_cents, discount_code, provider, provider_order_id, provider_payment_id, receipt_url, test_mode, refunded_at, order_items(id, item_type, book_id, bundle_id, title, unit_price_cents)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!o) notFound();
  const c = isCurrency(o.currency) ? o.currency : "USD";
  const status = STATUS[o.status] ?? { label: o.status, tone: "danger" as const };
  const hasBooks = o.kind === "cart" && (o.order_items ?? []).some((i) => i.item_type === "book" || i.item_type === "bundle");

  return (
    <div className="space-y-8">
      <Link href="/admin/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-gold hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All orders
      </Link>
      <AdminHeader
        title={`Order #${o.order_number ?? o.id.slice(0, 8)}`}
        intro={
          <span className="flex flex-wrap items-center gap-2">
            <Pill tone={status.tone}>{status.label}</Pill>
            {o.test_mode ? <Pill>Test mode</Pill> : null}
            <span>{formatDate(o.created_at)}</span>
          </span>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-ink">Items</h2>
          <Table head={["Item", "Type", "Price"]} empty={!o.order_items?.length}>
            {(o.order_items ?? []).map((i) => (
              <tr key={i.id}>
                <Td>
                  {i.item_type === "book" && i.book_id ? (
                    <Link href={`/admin/books/${i.book_id}`} className="font-semibold hover:text-gold">
                      {i.title}
                    </Link>
                  ) : i.item_type === "bundle" && i.bundle_id ? (
                    <Link href={`/admin/bundles/${i.bundle_id}`} className="font-semibold hover:text-gold">
                      {i.title}
                    </Link>
                  ) : (
                    <span className="font-semibold">{i.title}</span>
                  )}
                </Td>
                <Td className="capitalize text-muted">{i.item_type === "subscription" ? "Membership" : i.item_type}</Td>
                <Td className="whitespace-nowrap">{formatPrice(i.unit_price_cents, c)}</Td>
              </tr>
            ))}
          </Table>
          <Card>
            <dl className="space-y-2 text-sm">
              <Row k="Subtotal" v={formatPrice(o.subtotal_cents, c)} />
              {o.discount_cents ? <Row k={`Discount${o.discount_code ? ` (${o.discount_code})` : ""}`} v={`−${formatPrice(o.discount_cents, c)}`} /> : null}
              {o.tax_cents ? <Row k="Tax" v={formatPrice(o.tax_cents, c)} /> : null}
              <div className="flex justify-between border-t border-line pt-2 font-semibold text-ink">
                <dt>Total</dt>
                <dd>{formatPrice(o.total_cents, c)}</dd>
              </div>
            </dl>
          </Card>
        </section>

        <div className="space-y-6">
          <Card>
            <h2 className="font-display text-lg font-bold text-ink">Buyer</h2>
            <p className="mt-2 break-all text-sm">
              {o.user_id ? (
                <Link href={`/admin/customers/${o.user_id}`} className="font-semibold text-gold hover:underline">
                  {o.email}
                </Link>
              ) : (
                o.email
              )}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <Row k="Payment" v={<span className="capitalize">{o.provider}</span>} />
              <Row k="Provider order" v={<span className="break-all font-mono text-xs">{o.provider_order_id}</span>} />
              {o.provider_payment_id ? <Row k="Payment ID" v={<span className="break-all font-mono text-xs">{o.provider_payment_id}</span>} /> : null}
              {o.refunded_at ? <Row k="Refunded" v={formatDate(o.refunded_at)} /> : null}
            </dl>
            {o.receipt_url ? (
              <a href={o.receipt_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold hover:underline">
                Receipt <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}
          </Card>

          <Card>
            <h2 className="font-display text-lg font-bold text-ink">Download link</h2>
            <div className="mt-3">
              {!hasBooks ? (
                <p className="text-sm text-muted">This is a membership order. Members download every book from their library.</p>
              ) : o.status === "refunded" ? (
                <p className="text-sm text-muted">This order was fully refunded, so the buyer no longer has access to its books.</p>
              ) : (
                <ResendDownloadForm orderId={o.id} email={o.email} canReset={Boolean(o.user_id)} />
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right text-ink">{v}</dd>
    </div>
  );
}
