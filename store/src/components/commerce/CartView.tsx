"use client";

import { ArrowRight, Crown, Lock, ShieldCheck, Tag, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { quoteCartAction } from "@/app/actions/cart";
import { BookCover } from "@/components/books/BookCover";
import { useCart } from "@/components/commerce/CartProvider";
import { TLink } from "@/components/motion/PageTurn";
import { brand } from "@/config/brand";
import type { CartQuote } from "@/lib/types";
import { cn, formatPrice } from "@/lib/utils";

export function CartView({ signedIn, currencyKey }: { signedIn: boolean; currencyKey: string }) {
  const router = useRouter();
  const { items, ready, remove, replace } = useCart();
  const [quote, setQuote] = useState<CartQuote | null>(null);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [waiver, setWaiver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const itemsKey = JSON.stringify(items);
  const lastKey = useRef("");

  const refresh = useCallback(
    (nextCode: string | null) => {
      start(async () => {
        const q = await quoteCartAction(items, nextCode);
        setQuote(q);
        // Drop things the server removed (already owned, unpublished, inside a bundle in the cart).
        if (q.removed.length) replace(items.filter((i) => !q.removed.some((r) => r.id === i.id)));
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itemsKey],
  );

  useEffect(() => {
    if (!ready) return;
    const key = `${itemsKey}|${applied}|${currencyKey}`;
    if (key === lastKey.current) return;
    lastKey.current = key;
    refresh(applied);
  }, [ready, itemsKey, applied, currencyKey, refresh]);

  const checkout = async () => {
    setError(null);
    if (!waiver) {
      setError("Please tick the box above to continue.");
      return;
    }
    if (!quote) return;
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "cart", currency: quote.currency, items, code: quote.discount?.code ?? null, waiver: true }),
      });
      const data = (await res.json()) as { url?: string; error?: string; login?: boolean };
      if (data.login) {
        router.push("/login?next=/cart");
        return;
      }
      if (!res.ok || !data.url) throw new Error(data.error ?? "Checkout failed");
      // The hosted checkout lives on the payment provider's domain.
      window.location.assign(new URL(data.url, window.location.origin).toString());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setBusy(false);
    }
  };

  if (!ready) return <div className="glass h-64 animate-pulse rounded-[28px]" />;

  if (!items.length) {
    return (
      <div className="glass rounded-[32px] px-6 py-20 text-center">
        <p className="font-display text-3xl font-bold text-ink">Your cart is empty.</p>
        <p className="mx-auto mt-3 max-w-md text-muted">Start with a free sample — every book lets you read the opening pages first.</p>
        <TLink href="/books" className="btn btn-gold mt-8">
          Browse the library <ArrowRight className="h-4 w-4" aria-hidden />
        </TLink>
      </div>
    );
  }

  const lines = quote?.lines ?? [];
  const c = quote?.currency ?? "USD";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_420px]">
      <section aria-label="Items in your cart">
        <ul className="divide-y divide-line rounded-[28px] border border-line bg-surface">
          {quote === null
            ? items.map((i) => <li key={i.id} className="h-36 animate-pulse" />)
            : lines.map((l) => (
                <li key={l.id} className="flex gap-5 p-5 sm:p-6">
                  <div className="w-20 shrink-0 sm:w-24">
                    <BookCover book={{ title: l.title, cover_path: l.coverPath }} sizes="96px" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">{l.type === "bundle" ? `Bundle · ${l.bookCount} books` : "PDF ebook"}</p>
                    <TLink href={`/${l.type === "bundle" ? "bundles" : "books"}/${l.slug}`} className="mt-1 font-display text-lg font-bold leading-snug text-ink hover:text-gold">
                      {l.title}
                    </TLink>
                    {l.subtitle ? <p className="mt-1 line-clamp-1 text-sm text-muted">{l.subtitle}</p> : null}
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <button type="button" onClick={() => remove({ type: l.type, id: l.id })} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-danger" aria-label={`Remove ${l.title} from cart`}>
                        <Trash2 className="h-4 w-4" aria-hidden /> Remove
                      </button>
                      <p className="font-display text-lg font-bold text-ink">{formatPrice(l.unitCents, c)}</p>
                    </div>
                  </div>
                </li>
              ))}
        </ul>
        {quote?.removed.length ? (
          <p className="mt-4 text-sm text-muted" role="status">
            We removed {quote.removed.length} item{quote.removed.length > 1 ? "s" : ""}: {quote.removed.map((r) => r.reason).join("; ")}.
          </p>
        ) : null}
        {quote?.isMember ? (
          <p className="mt-6 flex items-start gap-2 rounded-2xl border border-gold/40 p-4 text-sm text-muted">
            <Crown className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden /> You’re a {brand.membershipName} member — you can already download every book while your membership is active. Buying keeps a book in
            your library for good, even if you cancel.
          </p>
        ) : null}
      </section>

      <aside aria-label="Order summary" className="lg:sticky lg:top-28 lg:self-start">
        <div className={cn("glass-strong metal-border rounded-[28px] p-6 md:p-7", pending && "opacity-90")}>
          <h2 className="font-display text-xl font-bold text-ink">Order summary</h2>

          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              const v = code.trim().toUpperCase();
              setApplied(v || null);
            }}
          >
            <label htmlFor="code" className="label">
              Discount code
            </label>
            <div className="mt-2 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
                <input id="code" value={code} onChange={(e) => setCode(e.target.value)} className="field !pl-10 uppercase" placeholder="CODE" autoComplete="off" maxLength={32} />
              </div>
              <button type="submit" className="btn btn-ghost !px-5" disabled={!code.trim()}>
                Apply
              </button>
            </div>
            {quote?.discount ? (
              <p className="mt-2 flex items-center justify-between text-sm text-success" role="status">
                <span>
                  {quote.discount.code} applied — {quote.discount.label}
                </span>
                <button type="button" onClick={() => { setApplied(null); setCode(""); }} className="text-muted hover:text-ink" aria-label="Remove discount code">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </p>
            ) : quote?.discountError && applied ? (
              <p className="mt-2 text-sm text-danger" role="alert">
                {quote.discountError}
              </p>
            ) : null}
          </form>

          <dl className="mt-6 space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between text-muted">
              <dt>Subtotal</dt>
              <dd>{quote ? formatPrice(quote.subtotalCents, c) : "—"}</dd>
            </div>
            {quote?.discountCents ? (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd>−{formatPrice(quote.discountCents, c)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-muted">
              <dt>Sales tax / VAT</dt>
              <dd>Calculated at checkout</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="font-display text-2xl font-bold text-ink">{quote ? formatPrice(quote.totalCents, c) : "—"}</dd>
            </div>
          </dl>

          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4 text-sm leading-relaxed text-muted has-[:checked]:border-gold/60">
            <input type="checkbox" checked={waiver} onChange={(e) => setWaiver(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--gold)]" required aria-describedby="waiver-help" />
            <span id="waiver-help">
              I want my ebooks delivered <strong className="text-ink">immediately</strong>, and I understand that I lose my <strong className="text-ink">14-day right of withdrawal</strong> once the
              download is made available. <TLink href="/legal/refunds" className="font-semibold text-gold hover:underline">Refund policy</TLink>
            </span>
          </label>

          {error ? (
            <p className="mt-4 text-sm font-semibold text-danger" role="alert">
              {error}
            </p>
          ) : null}

          {signedIn ? (
            <button type="button" onClick={checkout} disabled={busy || !quote || !lines.length || !waiver} className="btn btn-gold mt-5 w-full justify-center !py-3.5 disabled:cursor-not-allowed disabled:opacity-50">
              <Lock className="h-4 w-4" aria-hidden /> {busy ? "Opening secure checkout…" : quote?.totalCents === 0 && lines.length ? "Get it free" : "Continue to secure checkout"}
            </button>
          ) : (
            <TLink href="/login?next=/cart" className="btn btn-gold mt-5 w-full justify-center !py-3.5">
              Sign in to check out
            </TLink>
          )}
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-faint">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
            Payment is handled by our payment partner on a secure page. We never see your card details. Your books appear in your library as soon as payment is confirmed.
          </p>
        </div>
      </aside>
    </div>
  );
}
