"use client";

import { useActionState, useState } from "react";
import { saveDiscountAction, type FormState } from "@/app/admin/actions";
import { Notice } from "@/components/admin/ui";

export function DiscountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDiscountAction, {});
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  return (
    <form action={action} className="grid gap-4 md:grid-cols-3">
      <div className="md:col-span-3">{state.error ? <Notice kind="error">{state.error}</Notice> : state.ok ? <Notice kind="ok">{state.message}</Notice> : null}</div>
      <label className="block">
        <span className="label">Code *</span>
        <input name="code" required maxLength={32} className="field mt-2 font-mono uppercase" placeholder="WELCOME10" />
      </label>
      <label className="block md:col-span-2">
        <span className="label">Internal note</span>
        <input name="description" maxLength={200} className="field mt-2" placeholder="Newsletter launch offer" />
      </label>
      <fieldset className="md:col-span-3">
        <legend className="label">Discount type</legend>
        <div className="mt-2 flex gap-4 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="percent" checked={kind === "percent"} onChange={() => setKind("percent")} className="accent-[var(--gold)]" /> Percentage
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" value="amount" checked={kind === "amount"} onChange={() => setKind("amount")} className="accent-[var(--gold)]" /> Fixed amount
          </label>
        </div>
      </fieldset>
      {kind === "percent" ? (
        <label className="block">
          <span className="label">Percent off *</span>
          <input name="percent_off" type="number" min={1} max={100} required className="field mt-2" placeholder="10" />
        </label>
      ) : (
        <>
          <label className="block">
            <span className="label">USD off *</span>
            <input name="amount_usd" inputMode="decimal" required className="field mt-2" placeholder="5.00" />
          </label>
          <label className="block">
            <span className="label">EUR off *</span>
            <input name="amount_eur" inputMode="decimal" required className="field mt-2" placeholder="5.00" />
          </label>
        </>
      )}
      <label className="block">
        <span className="label">Applies to</span>
        <select name="applies_to" className="field mt-2" defaultValue="all">
          <option value="all">Books and bundles</option>
          <option value="books">Single books only</option>
          <option value="bundles">Bundles only</option>
        </select>
      </label>
      <label className="block">
        <span className="label">Max uses (optional)</span>
        <input name="max_redemptions" type="number" min={1} className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Starts (optional)</span>
        <input name="starts_at" type="datetime-local" className="field mt-2" />
      </label>
      <label className="block">
        <span className="label">Expires (optional)</span>
        <input name="expires_at" type="datetime-local" className="field mt-2" />
      </label>
      <div className="flex items-end md:col-span-3">
        <button type="submit" disabled={pending} className="btn btn-gold">
          {pending ? "Creating…" : "Create code"}
        </button>
      </div>
    </form>
  );
}
