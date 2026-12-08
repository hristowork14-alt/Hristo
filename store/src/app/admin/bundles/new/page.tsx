import { AdminHeader } from "@/components/admin/ui";
import { BundleForm } from "@/components/admin/BundleForm";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "New bundle" };

export default async function NewBundle() {
  await requireAdmin();
  const { data: books } = await createAdminClient().from("books").select("id, title, price_usd_cents, price_eur_cents, is_published").order("title");
  return (
    <div className="space-y-8">
      <AdminHeader title="New bundle" />
      <BundleForm books={books ?? []} bundle={{ title: "", slug: "", subtitle: "", description: "", price_usd_cents: 2999, price_eur_cents: 2799, is_published: false, book_ids: [] }} />
    </div>
  );
}
