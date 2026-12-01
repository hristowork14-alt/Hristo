/** Formats a price in cents for display, e.g. 1725 + EUR → "17,25 €" (bg) or "€17.25" (en). */
export function formatPrice(cents: number | null, currency: string | null, locale: 'bg' | 'en'): string | null {
  if (cents == null || !currency) return null;
  try {
    return new Intl.NumberFormat(locale === 'bg' ? 'bg-BG' : 'en-GB', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** 17.25 → 1725. Returns null for anything that isn't a sensible positive price. */
export function toCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100_000) return null;
  return Math.round(value * 100);
}
