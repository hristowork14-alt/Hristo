import type { Metadata } from "next";
import { Crown, LogOut, Receipt } from "lucide-react";
import { manageMembershipAction } from "@/app/actions/account";
import { NameForm } from "@/components/account/NameForm";
import { TLink } from "@/components/motion/PageTurn";
import { brand } from "@/config/brand";
import { getProfile, requireUser } from "@/lib/auth";
import { getSubscription, isSubscriptionActive } from "@/lib/data/library";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPrice, isCurrency } from "@/lib/utils";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const user = await requireUser("/account");
  const [profile, sub, sp] = await Promise.all([getProfile(), getSubscription(user.id), searchParams]);
  const admin = createAdminClient();
  const { data: orders } = await admin
    .from("orders")
    .select("id, order_number, created_at, kind, status, currency, total_cents, receipt_url, test_mode, order_items(title)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const active = sub ? isSubscriptionActive(sub) : false;
  const viaGoogle = user.app_metadata?.provider === "google";

  return (
    <div className="container-luxe pb-28 pt-32 md:pt-40">
      <h1 className="display text-[clamp(2.4rem,6vw,5rem)] text-ink">Account</h1>
      {sp.portal === "unavailable" ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          The membership portal isn’t available right now. Please contact us at {brand.contact.email} and we’ll help.
        </p>
      ) : null}

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1fr]">
        <section aria-labelledby="profile" className="glass rounded-[28px] p-6 md:p-8">
          <h2 id="profile" className="font-display text-xl font-bold text-ink">
            Profile
          </h2>
          <dl className="mt-5 space-y-1 text-sm">
            <dt className="label">Email</dt>
            <dd className="text-ink">{user.email}</dd>
          </dl>
          <div className="mt-6">
            <NameForm name={profile?.display_name ?? ""} />
          </div>
          <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
            {!viaGoogle ? (
              <TLink href="/reset-password" className="btn btn-ghost">
                Change password
              </TLink>
            ) : null}
            <form action="/auth/signout" method="post">
              <button type="submit" className="btn btn-ghost">
                <LogOut className="h-4 w-4" aria-hidden /> Sign out
              </button>
            </form>
          </div>
          <p className="mt-6 text-xs leading-relaxed text-faint">
            Want a copy of your data or your account deleted? Email {brand.contact.email}. We keep order records only as long as tax law requires.
          </p>
        </section>

        <section aria-labelledby="membership" className="glass-strong metal-border rounded-[28px] p-6 md:p-8">
          <h2 id="membership" className="flex items-center gap-2 font-display text-xl font-bold text-ink">
            <Crown className="h-5 w-5 text-gold" aria-hidden /> {brand.membershipName}
          </h2>
          {sub ? (
            <>
              <p className="mt-4 text-ink">
                {active ? (sub.cancel_at_period_end || (sub.ends_at && sub.status !== "active") ? "Active — cancellation scheduled" : "Active") : "Ended"}
                {sub.test_mode ? <span className="ml-2 rounded-full border border-dashed border-gold/60 px-2 py-0.5 text-[10px] font-bold uppercase text-gold">Test</span> : null}
              </p>
              <p className="mt-1 text-sm text-muted">
                {sub.price_cents != null ? `${formatPrice(sub.price_cents, isCurrency(sub.currency) ? sub.currency : "USD")} / month · ` : ""}
                {active
                  ? sub.cancel_at_period_end || sub.ends_at
                    ? `Access until ${formatDate(sub.ends_at ?? sub.current_period_end)}`
                    : `Renews ${formatDate(sub.current_period_end)}`
                  : `Ended ${formatDate(sub.ends_at)}`}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {active ? (
                  <form action={manageMembershipAction}>
                    <button type="submit" className="btn btn-gold">
                      Manage or cancel
                    </button>
                  </form>
                ) : (
                  <TLink href="/pricing" className="btn btn-gold">
                    Rejoin
                  </TLink>
                )}
                <TLink href="/library" className="btn btn-ghost">
                  My Library
                </TLink>
              </div>
              <p className="mt-4 text-xs text-faint">You can cancel at any time; access continues until the end of the month you’ve paid for.</p>
            </>
          ) : (
            <>
              <p className="mt-4 text-muted">Read every book for one monthly price. Cancel anytime.</p>
              <TLink href="/pricing" className="btn btn-gold mt-6">
                See membership
              </TLink>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="orders" className="mt-12">
        <h2 id="orders" className="flex items-center gap-2 font-display text-2xl font-bold text-ink">
          <Receipt className="h-5 w-5 text-gold" aria-hidden /> Order history
        </h2>
        {!orders?.length ? (
          <p className="mt-4 text-muted">No orders yet.</p>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-[24px] border border-line">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface text-xs uppercase tracking-[0.12em] text-faint">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Order</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Items</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Total</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-4 font-mono text-xs text-ink">
                      #{o.order_number ?? o.id.slice(0, 8)}
                      {o.test_mode ? <span className="ml-2 text-gold">test</span> : null}
                    </td>
                    <td className="px-5 py-4 text-muted">{formatDate(o.created_at)}</td>
                    <td className="px-5 py-4 text-ink">{(o.order_items ?? []).map((i) => i.title).join(", ")}</td>
                    <td className="px-5 py-4 text-ink">{formatPrice(o.total_cents, isCurrency(o.currency) ? o.currency : "USD")}</td>
                    <td className="px-5 py-4 capitalize text-muted">
                      {o.status.replace("_", " ")}
                      {o.receipt_url ? (
                        <a href={o.receipt_url} className="ml-2 font-semibold text-gold hover:underline" target="_blank" rel="noopener noreferrer">
                          Receipt
                        </a>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
