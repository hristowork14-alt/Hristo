/**
 * ─────────────────────────────────────────────────────────────────────
 *  BRAND SETTINGS — change the store's name, tagline and logo here.
 *  Everything on the site (header, footer, emails, legal pages, PDFs,
 *  metadata) reads from this one file.
 * ─────────────────────────────────────────────────────────────────────
 */
export const brand = {
  /** Store name shown everywhere. */
  name: "Novellum",
  /** The imprint used as the "author" on every book. */
  imprint: "Novellum Originals",
  /** Short line under the logo and in search results. */
  tagline: "AI-written. Human-curated.",
  /** One-sentence description for search engines and social sharing. */
  description:
    "Original ebooks written with AI and curated by people. Fiction, business, self-help and technology — instant PDF download, yours to keep.",
  /** Name of the monthly membership. */
  membershipName: "Novellum Unlimited",
  /**
   * Logo. `mark` is the symbol drawn next to the name (an SVG path set in
   * components/brand/Logo.tsx). Set `wordmark` to override how the name is
   * written in the logo (e.g. all caps); leave empty to use `name`.
   */
  logo: {
    wordmark: "NOVELLUM",
    showMark: true,
  },
  /** Contact details. Replace the placeholders before launch. */
  contact: {
    email: "[CONTACT EMAIL]",
    supportHours: "Mon–Fri, 9:00–17:00 CET",
  },
  /** Legal seller details (placeholders until the company is registered). */
  legal: {
    companyName: "[COMPANY NAME]",
    companyAddress: "[COMPANY ADDRESS]",
    registrationNumber: "[REGISTRATION NUMBER]",
    vatNumber: "[VAT NUMBER, if any]",
    country: "Bulgaria",
    governingLaw: "the laws of the Republic of Bulgaria",
    lastUpdated: "December 8, 2026",
  },
  social: {
    // Add links when the accounts exist, e.g. instagram: "https://instagram.com/…"
  } as Record<string, string>,
} as const;

export type Brand = typeof brand;
