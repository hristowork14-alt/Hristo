import type { Metadata } from "next";
import { CartView } from "@/components/commerce/CartView";
import { getUser } from "@/lib/auth";
import { getCurrency } from "@/lib/currency";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default async function CartPage({ searchParams }: PageProps<"/cart">) {
  const [user, currency, sp] = await Promise.all([getUser(), getCurrency(), searchParams]);
  return (
    <div className="container-luxe pb-28 pt-32 md:pt-40">
      <h1 className="display text-[clamp(2.4rem,6vw,5rem)] text-ink">Your cart</h1>
      {sp.cancelled ? <p className="mt-4 text-muted" role="status">Checkout was cancelled — nothing was charged. Your cart is still here.</p> : null}
      <div className="mt-10">
        <CartView signedIn={Boolean(user)} currencyKey={currency} />
      </div>
    </div>
  );
}
