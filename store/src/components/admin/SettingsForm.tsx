"use client";

import { useActionState } from "react";
import { saveSettingsAction, type FormState } from "@/app/admin/actions";
import { Notice } from "@/components/admin/ui";
import type { StoreSettings } from "@/lib/data/settings";
import type { Settings } from "@/lib/types";

export function SettingsForm({ settings, store }: { settings: Settings; store: StoreSettings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettingsAction, {});
  const field = (name: string, label: string, value: number | string, help: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} defaultValue={value} required className="field mt-2" {...extra} />
      <span className="mt-1 block text-xs text-faint">{help}</span>
    </label>
  );
  return (
    <form action={action} className="grid gap-6 md:grid-cols-2">
      <div className="md:col-span-2">{state.error ? <Notice kind="error">{state.error}</Notice> : state.ok ? <Notice kind="ok">{state.message}</Notice> : null}</div>
      <h2 className="font-display text-lg font-bold text-ink md:col-span-2">Store</h2>
      {field("store_name", "Store name", store.name, "Shown in page titles, the footer, the about, contact and legal pages, and as the sender name on emails. The logo stays as designed.", { maxLength: 60 })}
      <label className="block">
        <span className="label">Contact email</span>
        <input name="contact_email" type="email" defaultValue={store.contactEmail} placeholder="hello@yourstore.com" maxLength={200} className="field mt-2" />
        <span className="mt-1 block text-xs text-faint">Shown on the contact and legal pages, and used as the reply-to address on emails.</span>
      </label>
      <label className="block">
        <span className="label">Default currency</span>
        <select name="default_currency" defaultValue={store.defaultCurrency} className="field mt-2">
          <option value="USD">US dollar (USD)</option>
          <option value="EUR">Euro (EUR)</option>
        </select>
        <span className="mt-1 block text-xs text-faint">What new visitors see first. Both currencies stay available in the switcher.</span>
      </label>
      <h2 className="mt-2 font-display text-lg font-bold text-ink md:col-span-2">Downloads, samples and membership</h2>
      {field("download_limit", "Downloads per purchased book", settings.download_limit, "How many watermarked copies a buyer can download. You can raise it per customer.", { type: "number", min: 1, max: 100 })}
      {field("subscription_download_limit", "Member downloads per book per month", settings.subscription_download_limit, "Fair-use limit for members, per title per billing month.", { type: "number", min: 1, max: 100 })}
      {field("default_sample_pages", "Default free sample length (pages)", settings.default_sample_pages, "Pre-filled on new books; each book can override it.", { type: "number", min: 1, max: 100 })}
      {field("new_badge_days", "“New” badge duration (days)", settings.new_badge_days, "Books show “New” automatically for this many days after publishing.", { type: "number", min: 1, max: 365 })}
      {field("membership_price_usd", "Membership price (USD / month)", (settings.membership_price_usd_cents / 100).toFixed(2), "Applies to new members. Existing members keep their price.", { inputMode: "decimal" })}
      {field("membership_price_eur", "Membership price (EUR / month)", (settings.membership_price_eur_cents / 100).toFixed(2), "Applies to new members. Existing members keep their price.", { inputMode: "decimal" })}
      <div className="md:col-span-2">
        <button type="submit" disabled={pending} className="btn btn-gold">
          {pending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}
