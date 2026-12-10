import { deleteDiscountAction, toggleDiscountAction } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { DiscountForm } from "@/components/admin/DiscountForm";
import { AdminHeader, Card, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata = { title: "Discount codes" };

export default async function AdminDiscounts() {
  await requireAdmin();
  const { data } = await createAdminClient().from("discount_codes").select("*").order("created_at", { ascending: false });
  // Server component: rendered once per request.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  return (
    <div className="space-y-8">
      <AdminHeader title="Discount codes" intro="Codes are entered in the cart. Discounts apply to books and bundles, not to the membership." />
      <Card>
        <h2 className="mb-4 font-display text-lg font-bold text-ink">Create a code</h2>
        <DiscountForm />
      </Card>
      <Table head={["Code", "Discount", "Applies to", "Used", "Window", "Status", ""]} empty={!data?.length}>
        {(data ?? []).map((d) => {
          const expired = d.expires_at && new Date(d.expires_at).getTime() < now;
          return (
            <tr key={d.id}>
              <Td>
                <span className="font-mono font-semibold">{d.code}</span>
                {d.description ? <p className="text-xs text-faint">{d.description}</p> : null}
              </Td>
              <Td>{d.percent_off ? `${d.percent_off}%` : `${formatPrice(d.amount_off_usd_cents ?? 0, "USD")} / ${formatPrice(d.amount_off_eur_cents ?? 0, "EUR")}`}</Td>
              <Td className="capitalize text-muted">{d.applies_to}</Td>
              <Td>
                {d.redemption_count}
                {d.max_redemptions ? ` / ${d.max_redemptions}` : ""}
              </Td>
              <Td className="text-xs text-muted">
                {d.starts_at ? `from ${formatDate(d.starts_at)}` : "now"} → {d.expires_at ? formatDate(d.expires_at) : "no end"}
              </Td>
              <Td>{!d.is_active ? <Pill>Off</Pill> : expired ? <Pill tone="danger">Expired</Pill> : <Pill tone="success">Active</Pill>}</Td>
              <Td className="whitespace-nowrap text-right">
                <form action={toggleDiscountAction.bind(null, d.id, !d.is_active)} className="inline">
                  <button className="text-xs font-semibold text-gold hover:underline">{d.is_active ? "Turn off" : "Turn on"}</button>
                </form>
                <form action={deleteDiscountAction.bind(null, d.id)} className="ml-3 inline">
                  <ConfirmButton
                    message={d.redemption_count ? `Code ${d.code} has been used, so it will be switched off instead of deleted. Continue?` : `Delete the code ${d.code}? This can't be undone.`}
                    className="text-xs font-semibold text-danger hover:underline"
                    title={d.redemption_count ? "Used codes are switched off instead of deleted" : "Delete"}
                  >
                    Delete
                  </ConfirmButton>
                </form>
              </Td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
