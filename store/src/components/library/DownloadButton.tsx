"use client";

import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Asks the server for a fresh, watermarked copy and starts the download from a 2-minute private link. */
export function DownloadButton({ bookId, title, remaining: initial, limitLabel, className }: { bookId: string; title: string; remaining: number; limitLabel: string; className?: string }) {
  const [remaining, setRemaining] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await fetch(`/api/download/${bookId}`, { method: "POST" });
      const data = (await res.json()) as { url?: string; remaining?: number; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Download failed");
      setRemaining(data.remaining ?? 0);
      setNote("Your personal copy is downloading.");
      const a = document.createElement("a");
      a.href = data.url;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <button type="button" onClick={go} disabled={busy || remaining <= 0} className={cn("btn btn-gold w-full justify-center disabled:cursor-not-allowed disabled:opacity-50")} aria-label={`Download ${title} as PDF`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
        {busy ? "Preparing your copy…" : "Download PDF"}
      </button>
      <p className="mt-2 text-center text-xs text-faint" aria-live="polite">
        {remaining > 0 ? `${remaining} ${limitLabel}` : "No downloads left — contact us if you need another copy."}
      </p>
      {note ? <p className="mt-1 text-center text-xs text-success">{note}</p> : null}
      {error ? (
        <p role="alert" className="mt-1 text-center text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
