"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/components/commerce/CartProvider";

/** Empties the cart once after a completed cart purchase. */
export function ClearCart() {
  const { clear, ready } = useCart();
  const done = useRef(false);
  useEffect(() => {
    if (ready && !done.current) {
      done.current = true;
      clear();
    }
  }, [ready, clear]);
  return null;
}
