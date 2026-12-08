import { AdminHeader } from "@/components/admin/ui";
import { BookForm } from "@/components/admin/BookForm";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "New book" };

export default async function NewBookPage() {
  await requireAdmin();
  const [settings, { data: genres }] = await Promise.all([getSettings(), createAdminClient().from("genres").select("slug, name").order("sort_order")]);
  return (
    <div className="space-y-8">
      <AdminHeader title="New book" intro="Fill in the details, upload the cover and the PDF, then publish when you’re ready." />
      <BookForm
        newBadgeDays={settings.new_badge_days}
        genres={genres ?? []}
        ownedBy={0}
        book={{
          title: "",
          slug: "",
          subtitle: "",
          description: "",
          genre_slug: "",
          tags: [],
          price_usd_cents: 1299,
          price_eur_cents: 1199,
          sample_pages: settings.default_sample_pages,
          new_badge: "auto",
          is_bestseller: false,
          is_featured: false,
          is_published: false,
          accent_color: null,
          cover_path: null,
          pdf_path: null,
        }}
      />
    </div>
  );
}
