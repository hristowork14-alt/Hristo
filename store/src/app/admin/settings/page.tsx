import { SettingsForm } from "@/components/admin/SettingsForm";
import { AdminHeader, Card } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettings, getStoreSettings, hasContactEmail } from "@/lib/data/settings";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireAdmin();
  const [s, store] = await Promise.all([getSettings(), getStoreSettings()]);
  return (
    <div className="space-y-8">
      <AdminHeader title="Settings" intro="Store-wide defaults. Changes apply immediately." />
      <Card>
        <SettingsForm settings={s} store={{ ...store, contactEmail: hasContactEmail(store) ? store.contactEmail : "" }} />
      </Card>
    </div>
  );
}
