"use client";

import { RotateCcw } from "lucide-react";
import { useEffect } from "react";

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="container-luxe flex min-h-[80svh] items-center pb-20 pt-32">
      <div className="max-w-xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Something went wrong</p>
        <h1 className="display mt-4 text-[clamp(2rem,5vw,3.6rem)] text-ink">A page got stuck.</h1>
        <p className="mt-4 text-lg text-muted">Please try again. If it keeps happening, contact us{digest ? ` and mention reference ${digest}` : ""}.</p>
        <button type="button" onClick={() => retry()} className="btn btn-gold mt-8">
          <RotateCcw className="h-4 w-4" aria-hidden /> Try again
        </button>
      </div>
    </div>
  );
}
