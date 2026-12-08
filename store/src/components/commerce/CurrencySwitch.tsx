"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CURRENCIES, CURRENCY_COOKIE, cn, type Currency } from "@/lib/utils";

function saveCurrency(c: Currency) {
  document.cookie = `${CURRENCY_COOKIE}=${c}; path=/; max-age=31536000; samesite=lax`;
}

export function CurrencySwitch({ current, className }: { current: Currency; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (c: Currency) => {
    if (c === current) return;
    saveCurrency(c);
    start(() => router.refresh());
  };
  return (
    <div role="radiogroup" aria-label="Currency" className={cn("inline-flex rounded-full border border-line p-0.5 text-[11px] font-bold tracking-wider", pending && "opacity-60", className)}>
      {CURRENCIES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === current}
          onClick={() => set(c)}
          className={cn(
            "rounded-full px-2.5 py-1.5 transition",
            c === current ? "bg-gold text-on-gold" : "text-muted hover:text-ink",
          )}
        >
          {c === "USD" ? "$ USD" : "€ EUR"}
        </button>
      ))}
    </div>
  );
}
