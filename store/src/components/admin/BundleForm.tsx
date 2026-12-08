"use client";

import { useActionState, useState } from "react";
import { deleteBundleAction, saveBundleAction, type FormState } from "@/app/admin/actions";
import { Notice } from "@/components/admin/ui";
import { formatPrice } from "@/lib/utils";

interface BookOpt {
  id: string;
  title: string;
  price_usd_cents: number;
  price_eur_cents: number;
  is_published: boolean;
}

export function BundleForm({
  bundle,
  books,
}: {
  bundle: { id?: string; title: string; slug: string; subtitle: string; description: string; price_usd_cents: number; price_eur_cents: number; is_published: boolean; book_ids: string[] };
  books: BookOpt[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBundleAction, {});
  const [selected, setSelected] = useState<string[]>(bundle.book_ids);
  const sumUsd = books.filter((b) => selected.includes(b.id)).reduce((s, b) => s + b.price_usd_cents, 0);
  const sumEur = books.filter((b) => selected.includes(b.id)).reduce((s, b) => s + b.price_eur_cents, 0);

  return (
    <form action={action} className="space-y-6">
      {bundle.id ? <input type="hidden" name="id" value={bundle.id} /> : null}
      {state.error ? <Notice kind="error">{state.error}</Notice> : state.ok ? <Notice kind="ok">{state.message}</Notice> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className="label">Title *</span>
          <input name="title" required defaultValue={bundle.title} className="field mt-2" />
        </label>
        <label className="block">
          <span className="label">Subtitle</span>
          <input name="subtitle" defaultValue={bundle.subtitle} className="field mt-2" />
        </label>
        <label className="block">
          <span className="label">URL slug (optional)</span>
          <input name="slug" defaultValue={bundle.slug} className="field mt-2 font-mono text-sm" />
        </label>
        <label className="block md:col-span-2">
          <span className="label">Description</span>
          <textarea name="description" rows={4} defaultValue={bundle.description} className="field mt-2" />
        </label>
        <label className="block">
          <span className="label">Bundle price USD *</span>
          <input name="price_usd" inputMode="decimal" required defaultValue={(bundle.price_usd_cents / 100).toFixed(2)} className="field mt-2" />
          <span className="mt-1 block text-xs text-faint">Books separately: {formatPrice(sumUsd, "USD")}</span>
        </label>
        <label className="block">
          <span className="label">Bundle price EUR *</span>
          <input name="price_eur" inputMode="decimal" required defaultValue={(bundle.price_eur_cents / 100).toFixed(2)} className="field mt-2" />
          <span className="mt-1 block text-xs text-faint">Books separately: {formatPrice(sumEur, "EUR")}</span>
        </label>
      </div>
      <fieldset className="rounded-2xl border border-line p-5">
        <legend className="label px-2">Books in this bundle (in order of selection)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {books.map((b) => {
            const pos = selected.indexOf(b.id);
            return (
              <label key={b.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm text-ink has-[:checked]:border-gold/60">
                <input
                  type="checkbox"
                  checked={pos >= 0}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, b.id] : s.filter((x) => x !== b.id)))}
                  className="h-4 w-4 accent-[var(--gold)]"
                />
                <span className="flex-1">
                  {b.title} {!b.is_published ? <span className="text-xs text-faint">(draft)</span> : null}
                </span>
                {pos >= 0 ? <span className="text-xs font-bold text-gold">#{pos + 1}</span> : null}
              </label>
            );
          })}
        </div>
        {selected.map((id) => (
          <input key={id} type="hidden" name="book_ids" value={id} />
        ))}
      </fieldset>
      <label className="flex items-center gap-3 text-sm font-semibold text-ink">
        <input type="checkbox" name="is_published" defaultChecked={bundle.is_published} className="h-4 w-4 accent-[var(--gold)]" /> Published
      </label>
      <div className="flex flex-wrap gap-3 border-t border-line pt-6">
        <button type="submit" disabled={pending} className="btn btn-gold">
          {pending ? "Saving…" : bundle.id ? "Save bundle" : "Create bundle"}
        </button>
        {bundle.id ? (
          <button
            type="button"
            className="btn border border-danger/50 text-danger"
            onClick={() => {
              if (confirm("Delete this bundle? People who bought it keep their books.")) deleteBundleAction(bundle.id!);
            }}
          >
            Delete bundle
          </button>
        ) : null}
      </div>
    </form>
  );
}
