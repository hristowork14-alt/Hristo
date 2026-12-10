import type { Currency } from "@/lib/utils";

export type NewBadge = "auto" | "on" | "off";

export interface Book {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  /** Shown as the author: the imprint by default, never an invented human name. */
  author: string;
  description: string;
  genre_slug: string;
  tags: string[];
  cover_path: string | null;
  pdf_path: string | null;
  sample_path: string | null;
  page_count: number | null;
  sample_pages: number;
  price_usd_cents: number;
  price_eur_cents: number;
  is_published: boolean;
  published_at: string | null;
  new_badge: NewBadge;
  is_bestseller: boolean;
  is_featured: boolean;
  is_demo: boolean;
  accent_color: string | null;
  created_at: string;
  updated_at: string;
  is_new: boolean;
  avg_rating: number | null;
  review_count: number;
}

export interface Genre {
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
}

export interface Bundle {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  price_usd_cents: number;
  price_eur_cents: number;
  is_published: boolean;
  is_demo: boolean;
  sort_order: number;
  books: Book[];
}

export interface Review {
  id: string;
  book_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string;
  display_name: string | null;
  verified_via: "purchase" | "membership" | null;
  created_at: string;
}

export type CartItemRef = { type: "book" | "bundle"; id: string };

export interface PricedLine {
  type: "book" | "bundle";
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  coverPath: string | null;
  unitCents: number;
  bookIds: string[];
  bookCount: number;
}

export interface CartQuote {
  currency: Currency;
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  discount: { id: string; code: string; label: string } | null;
  discountError: string | null;
  removed: { id: string; reason: string }[];
  isMember: boolean;
}

export interface Settings {
  download_limit: number;
  subscription_download_limit: number;
  default_sample_pages: number;
  new_badge_days: number;
  membership_price_usd_cents: number;
  membership_price_eur_cents: number;
}

export const DEFAULT_SETTINGS: Settings = {
  download_limit: 5,
  subscription_download_limit: 5,
  default_sample_pages: 10,
  new_badge_days: 30,
  membership_price_usd_cents: 1499,
  membership_price_eur_cents: 1399,
};
