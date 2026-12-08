"use client";

import { Check, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/commerce/CartProvider";
import { TLink } from "@/components/motion/PageTurn";
import { cn } from "@/lib/utils";

export function AddToCartButton({
  item,
  title,
  variant = "full",
  owned = false,
  className,
}: {
  item: { type: "book" | "bundle"; id: string };
  title: string;
  variant?: "full" | "icon";
  owned?: boolean;
  className?: string;
}) {
  const { add, has, ready } = useCart();
  const inCart = ready && has(item);

  if (owned) {
    return variant === "icon" ? (
      <TLink href="/library" aria-label={`${title} is in your library`} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full border border-gold text-gold", className)}>
        <Check className="h-4 w-4" aria-hidden />
      </TLink>
    ) : (
      <TLink href="/library" className={cn("btn btn-ghost", className)}>
        <Check className="h-4 w-4" aria-hidden /> In your library
      </TLink>
    );
  }

  if (variant === "icon") {
    return inCart ? (
      <TLink href="/cart" aria-label={`${title} is in your cart — view cart`} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full border border-gold text-gold", className)}>
        <Check className="h-4 w-4" aria-hidden />
      </TLink>
    ) : (
      <button
        type="button"
        onClick={() => add(item, title)}
        aria-label={`Add ${title} to cart`}
        className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold text-on-gold transition hover:scale-105", className)}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    );
  }

  return inCart ? (
    <TLink href="/cart" className={cn("btn btn-ghost", className)}>
      <Check className="h-4 w-4" aria-hidden /> In your cart — checkout
    </TLink>
  ) : (
    <button type="button" onClick={() => add(item, title)} className={cn("btn btn-gold", className)} data-cursor="Add">
      <ShoppingBag className="h-4 w-4" aria-hidden /> Add to cart
    </button>
  );
}
