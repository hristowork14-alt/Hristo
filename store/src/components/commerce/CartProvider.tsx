"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TLink } from "@/components/motion/PageTurn";
import type { CartItemRef } from "@/lib/types";

const KEY = "cart:v1";

interface CartCtx {
  items: CartItemRef[];
  count: number;
  ready: boolean;
  add: (item: CartItemRef, title?: string) => void;
  remove: (item: CartItemRef) => void;
  has: (item: CartItemRef) => boolean;
  clear: () => void;
  replace: (items: CartItemRef[]) => void;
}

const CartContext = createContext<CartCtx | null>(null);
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

const EMPTY: CartItemRef[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedItems: CartItemRef[] = EMPTY;

function parse(raw: string): CartItemRef[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => x && (x.type === "book" || x.type === "bundle") && typeof x.id === "string") : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** The cart lives in localStorage; this reads it as an external store (stable snapshot per raw value). */
function getSnapshot(): CartItemRef[] {
  let raw = "[]";
  try {
    raw = localStorage.getItem(KEY) ?? "[]";
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedItems = parse(raw);
  }
  return cachedItems;
}
const getServerSnapshot = () => EMPTY;

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: CartItemRef[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

const noop = () => () => {};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // false during server render and hydration, true afterwards.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const persist = useCallback((next: CartItemRef[]) => write(next), []);

  const has = useCallback((i: CartItemRef) => items.some((x) => x.type === i.type && x.id === i.id), [items]);

  const value = useMemo<CartCtx>(
    () => ({
      items,
      count: items.length,
      ready,
      has,
      add: (item, title) => {
        const current = getSnapshot();
        if (!current.some((x) => x.type === item.type && x.id === item.id)) persist([...current, item]);
        setToast(title ? `“${title}” added to your cart` : "Added to your cart");
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setToast(null), 3200);
      },
      remove: (item) => persist(getSnapshot().filter((x) => !(x.type === item.type && x.id === item.id))),
      clear: () => persist([]),
      replace: (next) => persist(next),
    }),
    [items, ready, has, persist],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[120] flex justify-center px-4">
        <AnimatePresence>
          {toast ? (
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="glass-strong pointer-events-auto flex items-center gap-3 rounded-full py-2.5 pl-4 pr-2.5 text-sm shadow-2xl"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-on-gold">
                <Check className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span className="text-ink">{toast}</span>
              <TLink href="/cart" className="btn btn-gold !px-4 !py-1.5 text-xs">
                View cart
              </TLink>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </CartContext.Provider>
  );
}
