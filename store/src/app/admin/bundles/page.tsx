import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminHeader, Notice, Pill, Table, Td } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Bundles" };

export default async function AdminBundles({ searchParams }: PageProps<"/admin/bundles">) {
  await requireAdmin();
  const sp = await searchParams;
  const { data } = await createAdminClient().from("bundles").select("id, slug, title, price_usd_cents, price_eur_cents, is_published, is_demo, bundle_items(book_id)").order("sort_order");
  return (
    <div className="space-y-6">
      <AdminHeader
        title="Bundles"
        intro="Sets of books sold together at one price. Buyers get every book in the bundle in their library."
        actions={
          <Link href="/admin/bundles/new" className="btn btn-gold">
            <Plus className="h-4 w-4" aria-hidden /> New bundle
          </Link>
        }
      />
      {sp.deleted ? <Notice kind="ok">Bundle deleted.</Notice> : null}
      <Table head={["Bundle", "Books", "Price", "Status"]} empty={!data?.length}>
        {(data ?? []).map((b) => (
          <tr key={b.id}>
            <Td>
              <Link href={`/admin/bundles/${b.id}`} className="font-semibold hover:text-gold">
                {b.title}
              </Link>
              {b.is_demo ? <span className="ml-2"><Pill>Demo</Pill></span> : null}
            </Td>
            <Td>{b.bundle_items?.length ?? 0}</Td>
            <Td>
              {formatPrice(b.price_usd_cents, "USD")} · <span className="text-muted">{formatPrice(b.price_eur_cents, "EUR")}</span>
            </Td>
            <Td>{b.is_published ? <Pill tone="success">Published</Pill> : <Pill>Draft</Pill>}</Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
