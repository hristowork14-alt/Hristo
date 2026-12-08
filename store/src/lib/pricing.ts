import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAllBooks, getBundles } from "@/lib/data/catalog";
import { getEntitlements, getSubscription, isSubscriptionActive } from "@/lib/data/library";
import type { CartItemRef, CartQuote, PricedLine } from "@/lib/types";
import { priceFor, type Currency } from "@/lib/utils";

export function normalizeCode(code: string | null | undefined) {
  return (code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32);
}

interface DiscountRow {
  id: string;
  code: string;
  description: string | null;
  percent_off: number | null;
  amount_off_usd_cents: number | null;
  amount_off_eur_cents: number | null;
  applies_to: string;
  max_redemptions: number | null;
  redemption_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
}

async function findDiscount(code: string): Promise<DiscountRow | null> {
  const admin = createAdminClient();
  const { data } = await admin.from("discount_codes").select("*").eq("code", code).maybeSingle();
  return (data as DiscountRow) ?? null;
}

function discountProblem(d: DiscountRow | null, now = Date.now()): string | null {
  if (!d || !d.is_active) return "That code isn't valid.";
  if (d.starts_at && new Date(d.starts_at).getTime() > now) return "That code isn't active yet.";
  if (d.expires_at && new Date(d.expires_at).getTime() < now) return "That code has expired.";
  if (d.max_redemptions !== null && d.redemption_count >= d.max_redemptions) return "That code has been fully redeemed.";
  return null;
}

/**
 * Prices a cart on the server. Never trusts prices from the browser.
 * Removes unknown items and books the customer already owns.
 */
export async function quoteCart(opts: {
  items: CartItemRef[];
  currency: Currency;
  code?: string | null;
  userId?: string | null;
}): Promise<CartQuote> {
  const { currency } = opts;
  const [books, bundles] = await Promise.all([getAllBooks(), getBundles()]);
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const bundleMap = new Map(bundles.map((b) => [b.id, b]));

  let owned = new Set<string>();
  let isMember = false;
  if (opts.userId) {
    const [ents, sub] = await Promise.all([getEntitlements(opts.userId), getSubscription(opts.userId)]);
    owned = new Set(ents.map((e) => e.book_id));
    isMember = sub ? isSubscriptionActive(sub) : false;
  }

  const removed: CartQuote["removed"] = [];
  const lines: PricedLine[] = [];
  const seen = new Set<string>();

  for (const ref of opts.items.slice(0, 50)) {
    const key = `${ref.type}:${ref.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (ref.type === "book") {
      const b = bookMap.get(ref.id);
      if (!b) {
        removed.push({ id: ref.id, reason: "This book is no longer available." });
        continue;
      }
      if (owned.has(b.id)) {
        removed.push({ id: ref.id, reason: `“${b.title}” is already in your library.` });
        continue;
      }
      lines.push({
        type: "book",
        id: b.id,
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle,
        coverPath: b.cover_path,
        unitCents: priceFor(b, currency),
        bookIds: [b.id],
        bookCount: 1,
      });
    } else {
      const bundle = bundleMap.get(ref.id);
      if (!bundle) {
        removed.push({ id: ref.id, reason: "This bundle is no longer available." });
        continue;
      }
      const ids = bundle.books.map((b) => b.id);
      if (ids.length && ids.every((id) => owned.has(id))) {
        removed.push({ id: ref.id, reason: `You already own every book in “${bundle.title}”.` });
        continue;
      }
      lines.push({
        type: "bundle",
        id: bundle.id,
        slug: bundle.slug,
        title: bundle.title,
        subtitle: bundle.subtitle,
        coverPath: bundle.books[0]?.cover_path ?? null,
        unitCents: priceFor(bundle, currency),
        bookIds: ids,
        bookCount: ids.length,
      });
    }
  }

  // A single book that is also inside a bundle in the same cart is redundant.
  const bundled = new Set(lines.filter((l) => l.type === "bundle").flatMap((l) => l.bookIds));
  const finalLines = lines.filter((l) => {
    if (l.type === "book" && bundled.has(l.id)) {
      removed.push({ id: l.id, reason: `“${l.title}” is already included in a bundle in your cart.` });
      return false;
    }
    return true;
  });

  const subtotalCents = finalLines.reduce((s, l) => s + l.unitCents, 0);
  let discountCents = 0;
  let discount: CartQuote["discount"] = null;
  let discountError: string | null = null;

  const code = normalizeCode(opts.code);
  if (code) {
    const d = await findDiscount(code);
    const problem = discountProblem(d);
    if (problem || !d) {
      discountError = problem ?? "That code isn't valid.";
    } else {
      const applicable = finalLines
        .filter((l) => d.applies_to === "all" || (d.applies_to === "books" ? l.type === "book" : l.type === "bundle"))
        .reduce((s, l) => s + l.unitCents, 0);
      if (applicable === 0) {
        discountError = d.applies_to === "bundles" ? "That code only applies to bundles." : "That code doesn't apply to these items.";
      } else {
        if (d.percent_off) discountCents = Math.round((applicable * d.percent_off) / 100);
        else discountCents = currency === "EUR" ? d.amount_off_eur_cents ?? 0 : d.amount_off_usd_cents ?? 0;
        discountCents = Math.min(discountCents, applicable);
        discount = {
          id: d.id,
          code: d.code,
          label: d.percent_off ? `${d.percent_off}% off` : "Discount",
        };
      }
    }
  }

  return {
    currency,
    lines: finalLines,
    subtotalCents,
    discountCents,
    totalCents: Math.max(0, subtotalCents - discountCents),
    discount,
    discountError,
    removed,
    isMember,
  };
}

/** Spread a discount across lines (largest remainder) so each line keeps a real price. */
export function distributeDiscount(lines: { unitCents: number }[], discountCents: number) {
  const total = lines.reduce((s, l) => s + l.unitCents, 0);
  if (!discountCents || !total) return lines.map((l) => l.unitCents);
  const shares = lines.map((l) => (l.unitCents / total) * discountCents);
  const floors = shares.map(Math.floor);
  let rest = discountCents - floors.reduce((s, n) => s + n, 0);
  const order = shares.map((s, i) => [s - Math.floor(s), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0) break;
    floors[i] += 1;
    rest -= 1;
  }
  return lines.map((l, i) => Math.max(0, l.unitCents - floors[i]));
}
