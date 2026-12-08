import { notFound } from "next/navigation";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { BookForm } from "@/components/admin/BookForm";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Edit book" };

export default async function EditBookPage({ params, searchParams }: PageProps<"/admin/books/[id]">) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const admin = createAdminClient();
  const [{ data: book }, { data: genres }, { count }, settings] = await Promise.all([
    admin.from("books").select("*").eq("id", id).maybeSingle(),
    admin.from("genres").select("slug, name").order("sort_order"),
    admin.from("entitlements").select("id", { count: "exact", head: true }).eq("book_id", id),
    getSettings(),
  ]);
  if (!book) notFound();
  return (
    <div className="space-y-8">
      <AdminHeader title={book.title} intro={book.is_published ? "Published — changes go live when you save." : "Draft — not visible in the store yet."} />
      {sp.created ? <Notice kind="ok">Book created. The sample is ready if you uploaded a PDF.</Notice> : null}
      <BookForm
        newBadgeDays={settings.new_badge_days}
        genres={genres ?? []}
        ownedBy={count ?? 0}
        book={{ ...book, subtitle: book.subtitle ?? "", new_badge: book.new_badge as "auto" | "on" | "off" }}
      />
    </div>
  );
}
