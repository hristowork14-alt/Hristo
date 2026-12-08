"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TLink } from "@/components/motion/PageTurn";
import type { Currency } from "@/lib/utils";

/** Starts the membership checkout. Requires sign-in and the immediate-delivery / withdrawal acknowledgement. */
export function SubscribeButton({ signedIn, currency, label }: { signedIn: boolean; currency: Currency; label: string }) {
  const router = useRouter();
  const [waiver, setWaiver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <div>
        <TLink href="/signup?next=/pricing" className="btn btn-gold w-full justify-center !py-3.5">
          Create an account to join
        </TLink>
        <p className="mt-3 text-center text-sm text-muted">
          Already have one?{" "}
          <TLink href="/login?next=/pricing" className="font-semibold text-gold hover:underline">
            Sign in
          </TLink>
        </p>
      </div>
    );
  }

  const start = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "subscription", currency, waiver: true }) });
      const data = (await res.json()) as { url?: string; error?: string; redirect?: string };
      if (data.redirect) return void router.push(data.redirect);
      if (!res.ok || !data.url) throw new Error(data.error ?? "Checkout failed");
      window.location.assign(new URL(data.url, window.location.origin).toString());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setBusy(false);
    }
  };

  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4 text-left text-sm leading-relaxed text-muted has-[:checked]:border-gold/60">
        <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--gold)]" />
        <span>
          I want access to start <strong className="text-ink">immediately</strong>, and I understand that I lose my <strong className="text-ink">14-day right of withdrawal</strong> once access begins. I can cancel
          future renewals at any time.
        </span>
      </label>
      {error ? (
        <p className="mt-3 text-sm font-semibold text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={start} disabled={!waiver || busy} className="btn btn-gold mt-4 w-full justify-center !py-3.5 disabled:cursor-not-allowed disabled:opacity-50">
        <Lock className="h-4 w-4" aria-hidden /> {busy ? "Opening secure checkout…" : label}
      </button>
    </div>
  );
}
