"use server";

import { z } from "zod";
import { getUser } from "@/lib/auth";
import { getCurrency } from "@/lib/currency";
import { quoteCart } from "@/lib/pricing";
import type { CartQuote } from "@/lib/types";

const Items = z.array(z.object({ type: z.enum(["book", "bundle"]), id: z.uuid() })).max(50);

/** Prices the cart on the server (current currency, ownership and discount code). */
export async function quoteCartAction(rawItems: unknown, code?: string | null): Promise<CartQuote> {
  const items = Items.catch([]).parse(rawItems);
  const [user, currency] = await Promise.all([getUser(), getCurrency()]);
  return quoteCart({ items, currency, code: code?.slice(0, 40) ?? null, userId: user?.id ?? null });
}
