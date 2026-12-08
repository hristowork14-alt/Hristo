import { CreditCard, Lock } from "lucide-react";
import { notFound } from "next/navigation";
import { simulatePayAction } from "@/app/dev/actions";
import { TLink } from "@/components/motion/PageTurn";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatPrice, isCurrency } from "@/lib/utils";

export default async function DevCheckoutPage({ params }: PageProps<"/dev/checkout/[id]">) {
  const { id } = await params;
  const user = await requireUser(`/dev/checkout/${id}`);
  const admin = createAdminClient();
  const { data: s } = await admin.from("checkout_sessions").select("*").eq("id", id).maybeSingle();
  if (!s || s.user_id !== user.id) notFound();
  const currency = isCurrency(s.currency) ? s.currency : "USD";
  const items = (s.items as { title: string; unitCents: number }[]) ?? [];
  const pay = simulatePayAction.bind(null, s.id);

  return (
    <div className="mx-auto max-w-xl">
      <div className="glass-strong metal-border rounded-[28px] p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-faint">Pay {s.kind === "subscription" ? "monthly" : "once"}</p>
        <p className="mt-2 font-display text-4xl font-bold text-ink">
          {formatPrice(s.total_cents, currency)}
          {s.kind === "subscription" ? <span className="text-lg text-muted"> / month</span> : null}
        </p>
        <ul className="mt-6 divide-y divide-line border-y border-line text-sm">
          {s.kind === "subscription" ? (
            <li className="flex justify-between py-3 text-ink">
              <span>Membership — monthly</span>
              <span>{formatPrice(s.total_cents, currency)}</span>
            </li>
          ) : (
            items.map((i, n) => (
              <li key={n} className="flex justify-between gap-4 py-3 text-ink">
                <span>{i.title}</span>
                <span>{formatPrice(i.unitCents, currency)}</span>
              </li>
            ))
          )}
          {s.discount_cents ? (
            <li className="flex justify-between py-3 text-success">
              <span>Discount {s.discount_code}</span>
              <span>−{formatPrice(s.discount_cents, currency)}</span>
            </li>
          ) : null}
        </ul>
        <p className="mt-4 text-sm text-muted">Paying as {s.email}. In live mode this page is Stripe’s hosted checkout, which also adds sales tax or VAT.</p>

        {s.status === "open" ? (
          <form action={pay} className="mt-6">
            <div className="rounded-2xl border border-line p-4 text-sm text-muted">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <CreditCard className="h-4 w-4 text-gold" aria-hidden /> Test card 4242 4242 4242 4242
              </p>
              <p className="mt-1">Nothing is charged. Clicking pay sends a signed test webhook to this store.</p>
            </div>
            <button type="submit" className="btn btn-gold mt-5 w-full justify-center !py-3.5">
              <Lock className="h-4 w-4" aria-hidden /> Pay {formatPrice(s.total_cents, currency)} (test)
            </button>
          </form>
        ) : (
          <p className="mt-6 rounded-2xl border border-line p-4 text-sm text-muted">This checkout is already {s.status}.</p>
        )}
        <TLink href={s.kind === "subscription" ? "/pricing?cancelled=1" : "/cart?cancelled=1"} className="btn btn-ghost mt-3 w-full justify-center">
          Cancel and go back
        </TLink>
      </div>
    </div>
  );
}
