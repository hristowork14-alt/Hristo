import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s — Admin" }, robots: { index: false, follow: false } };

/** Every /admin page is behind this check: signed-out visitors go to sign-in, non-admins get a 404. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { profile } = await requireAdmin();
  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 pb-24 pt-28 sm:px-6 lg:pt-32">
      <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="mb-4 hidden lg:block">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">Admin</p>
            <p className="mt-1 break-all text-xs text-faint">{profile?.email}</p>
          </div>
          <AdminNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
