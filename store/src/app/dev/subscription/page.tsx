import { simulateSubscriptionAction } from "@/app/dev/actions";
import { TLink } from "@/components/motion/PageTurn";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export default async function DevSubscriptionPage({ searchParams }: PageProps<"/dev/subscription">) {
  const user = await requireUser("/dev/subscription");
  const sp = await searchParams;
  const admin = createAdminClient();
  const { data: subs } = await admin.from("subscriptions").select("*").eq("user_id", user.id).order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-bold text-ink">Manage membership (simulated)</h1>
      <p className="mt-2 text-muted">In live mode this is Stripe’s customer portal. Here you can test what happens when a member cancels, resumes or their membership ends.</p>
      {sp.done ? (
        <p role="status" className="mt-4 text-sm font-semibold text-success">
          Sent “{String(sp.done)}” event. Check your account page and the emails in the .outbox folder.
        </p>
      ) : null}
      <div className="mt-8 space-y-4">
        {(subs ?? []).length === 0 ? <p className="text-muted">No memberships yet.</p> : null}
        {(subs ?? []).map((s) => (
          <div key={s.id} className="glass rounded-[24px] p-6">
            <p className="font-semibold text-ink">
              {s.status}
              {s.cancel_at_period_end ? " · cancels at period end" : ""}
            </p>
            <p className="mt-1 text-sm text-muted">
              {s.price_cents != null ? formatPrice(s.price_cents, isCurrency(s.currency) ? s.currency : "USD") : "—"} / month · renews or ends {formatDate(s.ends_at ?? s.current_period_end)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {s.status !== "cancelled" && !s.cancel_at_period_end ? (
                <form action={simulateSubscriptionAction.bind(null, s.id, "cancel")}>
                  <button className="btn btn-ghost">Cancel at period end</button>
                </form>
              ) : null}
              {s.status !== "cancelled" && s.cancel_at_period_end ? (
                <form action={simulateSubscriptionAction.bind(null, s.id, "resume")}>
                  <button className="btn btn-ghost">Resume</button>
                </form>
              ) : null}
              {s.status !== "cancelled" ? (
                <form action={simulateSubscriptionAction.bind(null, s.id, "end")}>
                  <button className="btn btn-ghost">End membership now</button>
                </form>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <TLink href="/account" className="btn btn-gold mt-8">
        Back to my account
      </TLink>
    </div>
  );
}
