// Types shared by the Netlify Functions and the browser.

export const SHOPS = ['ozone'] as const;
export type ShopId = (typeof SHOPS)[number];

export const SHOP_NAMES: Record<ShopId, string> = {
  ozone: 'Ozone.bg',
};

/** One real book, exactly as a shop listed it in its search results. */
export interface BookResult {
  shop: ShopId;
  /** Direct link to the product page in the shop. */
  url: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  /** Price at the time of the search, in cents (e.g. 1725 = 17,25 €). */
  priceCents: number | null;
  currency: string | null;
}

/** A search result signed by the server. Only signed results can be added to a wishlist. */
export interface SignedBookResult extends BookResult {
  /** Expiry, unix seconds. */
  exp: number;
  sig: string;
}

export interface SearchResponse {
  results: SignedBookResult[];
  /** Shops that failed to answer this time (the UI shows a notice). */
  failedShops: ShopId[];
  /** Whether a next page of results exists ("Show more"). */
  hasMore: boolean;
}

/** A row of public.wishlist_books as the browser reads it. */
export interface WishlistBook {
  id: string;
  user_id: string;
  shop: ShopId;
  buy_url: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  price_cents: number | null;
  currency: string | null;
  position: number;
  bought_at: string | null;
  created_at: string;
}
