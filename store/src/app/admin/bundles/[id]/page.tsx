import { notFound } from "next/navigation";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { BundleForm } from "@/components/admin/BundleForm";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Edit bundle" };

export default async function EditBundle({ params, searchParams }: PageProps<"/admin/bundles/[id]">) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const admin = createAdminClient();
  const [{ data: bundle }, { data: books }] = await Promise.all([
    admin.from("bundles").select("*, bundle_items(book_id, position)").eq("id", id).maybeSingle(),
    admin.from("books").select("id, title, price_usd_cents, price_eur_cents, is_published").order("title"),
  ]);
  if (!bundle) notFound();
  const ids = [...(bundle.bundle_items ?? [])].sort((a, b) => a.position - b.position).map((i) => i.book_id);
  return (
    <div className="space-y-8">
      <AdminHeader title={bundle.title} />
      {sp.created ? <Notice kind="ok">Bundle created.</Notice> : null}
      <BundleForm books={books ?? []} bundle={{ ...bundle, subtitle: bundle.subtitle ?? "", book_ids: ids }} />
    </div>
  );
}
