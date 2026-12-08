"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** While the payment webhook is on its way, refresh the page every couple of seconds. */
export function SuccessPoller() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries > 20) return;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 2000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return tries > 20 ? (
    <p className="mt-4 text-sm text-muted">
      This is taking longer than usual. Your payment is safe — your books will appear in your library as soon as it’s confirmed, and we’ll email you.
    </p>
  ) : null;
}
