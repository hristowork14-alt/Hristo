"use client";

import { ArrowLeft, ArrowRight, BookOpen, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { AddToCartButton } from "@/components/commerce/AddToCartButton";
import { useMotion } from "@/components/motion/MotionProvider";
import { TLink } from "@/components/motion/PageTurn";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "error";

/** An elegant in-browser reader for free samples. Single pages on small screens, two-page spreads on wide ones. */
export function SampleReader({ src, book, owned }: { src: string; book: { id: string; slug: string; title: string; price: string }; owned: boolean }) {
  const { tier } = useMotion();
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [wide, setWide] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [flipKey, setFlipKey] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const tasks = useRef<RenderTask[]>([]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let task: { destroy(): Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const loadingTask = pdfjs.getDocument({ url: src });
        task = loadingTask;
        const loaded = await loadingTask.promise;
        if (cancelled) return;
        setDoc(loaded);
        setStatus("ready");
      } catch (e) {
        console.error(e);
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      task?.destroy();
    };
  }, [src]);

  const total = doc?.numPages ?? 0;
  // Cover on its own, then facing pages (2-3, 4-5 …) like a printed book.
  const spreads = useMemo(() => {
    if (!total) return [] as number[][];
    if (!wide) return Array.from({ length: total }, (_, i) => [i + 1]);
    const out: number[][] = [[1]];
    for (let p = 2; p <= total; p += 2) out.push(p + 1 <= total ? [p, p + 1] : [p]);
    return out;
  }, [total, wide]);

  // Switching between single pages and spreads changes the count; clamp instead of syncing state.
  const index = Math.min(spreadIndex, Math.max(0, spreads.length - 1));
  const pages = useMemo(() => spreads[index] ?? [], [spreads, index]);
  const atEnd = index >= spreads.length - 1;

  const render = useCallback(async () => {
    if (!doc || !stage.current || !pages.length) return;
    tasks.current.forEach((t) => t.cancel());
    tasks.current = [];
    const box = stage.current.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    await Promise.all(
      pages.map(async (n, idx) => {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const maxW = (box.width - (pages.length > 1 ? 8 : 0)) / pages.length;
        const maxH = box.height;
        const scale = Math.min(maxW / base.width, maxH / base.height) * zoom;
        const vp = page.getViewport({ scale: scale * dpr });
        const canvas = canvases.current[idx];
        if (!canvas) return;
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
        canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
        const task = page.render({ canvas, viewport: vp });
        tasks.current.push(task);
        try {
          await task.promise;
        } catch {
          /* cancelled */
        }
      }),
    );
  }, [doc, pages, zoom]);

  useEffect(() => {
    render();
    const ro = new ResizeObserver(() => render());
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, [render]);

  const go = useCallback(
    (d: 1 | -1) => {
      setSpreadIndex((raw) => {
        const i = Math.min(raw, Math.max(0, spreads.length - 1));
        const next = Math.min(Math.max(i + d, 0), Math.max(0, spreads.length - 1));
        if (next !== i) {
          setDir(d);
          setFlipKey((k) => k + 1);
        }
        return next;
      });
    },
    [spreads.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const label = pages.length > 1 ? `Pages ${pages[0]}–${pages[1]} of ${total}` : `Page ${pages[0] ?? 0} of ${total}`;
  const animate = tier !== "static";

  return (
    <div className="reader fixed inset-0 z-[60] flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={`Free sample of ${book.title}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(900px 500px at 50% 0%, rgba(226,195,117,0.12), transparent 60%)" }} />
      <header className="relative z-10 flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
        <TLink href={`/books/${book.slug}`} aria-label="Close the reader" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong text-ink hover:border-gold hover:text-gold">
          <X className="h-4 w-4" aria-hidden />
        </TLink>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">Free sample</p>
          <p className="truncate font-display text-sm font-bold text-ink sm:text-base">{book.title}</p>
        </div>
        <div className="hidden items-center gap-1 sm:flex" role="group" aria-label="Zoom">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} aria-label="Zoom out" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-gold">
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="w-12 text-center text-xs font-semibold tabular-nums text-muted">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))} aria-label="Zoom in" className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-gold">
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <AddToCartButton item={{ type: "book", id: book.id }} title={book.title} owned={owned} className="!py-2 text-sm" />
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-5 sm:px-16" style={{ perspective: "2200px" }}>
        <div ref={stage} className={cn("relative flex h-full w-full max-w-[1400px] items-center justify-center", zoom > 1 && "overflow-auto")}>
          {status === "loading" ? (
            <div className="flex flex-col items-center gap-4 text-muted" role="status">
              <BookOpen className="h-8 w-8 animate-pulse text-gold" aria-hidden />
              Opening the sample…
            </div>
          ) : status === "error" ? (
            <div className="max-w-md text-center" role="alert">
              <p className="font-display text-xl font-bold text-ink">The sample couldn’t be opened.</p>
              <p className="mt-2 text-muted">
                Please refresh the page, or{" "}
                <a href={src} className="font-semibold text-gold hover:underline">
                  open the PDF directly
                </a>
                .
              </p>
            </div>
          ) : (
            <div
              key={flipKey}
              className={cn("flex items-center justify-center gap-2", animate && (dir === 1 ? "reader-flip-next" : "reader-flip-prev"))}
              style={{ transformStyle: "preserve-3d" }}
            >
              {pages.map((n, idx) => (
                <canvas
                  key={`${n}-${idx}`}
                  ref={(el) => {
                    canvases.current[idx] = el;
                  }}
                  role="img"
                  aria-label={`Sample page ${n}`}
                  className={cn("bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.65)]", pages.length > 1 ? (idx === 0 ? "rounded-l-md" : "rounded-r-md") : "rounded-md")}
                />
              ))}
            </div>
          )}
        </div>

        {status === "ready" ? (
          <>
            <button type="button" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous page" className="absolute left-2 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface-strong text-ink backdrop-blur transition hover:border-gold hover:text-gold disabled:opacity-30 sm:left-4">
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
            <button type="button" onClick={() => go(1)} disabled={atEnd} aria-label="Next page" className="absolute right-2 top-1/2 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface-strong text-ink backdrop-blur transition hover:border-gold hover:text-gold disabled:opacity-30 sm:right-4">
              <ArrowRight className="h-5 w-5" aria-hidden />
            </button>
          </>
        ) : null}
      </div>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm sm:px-6">
        <p className="tabular-nums text-muted" aria-live="polite">
          {status === "ready" ? label : " "}
        </p>
        {status === "ready" ? (
          <div className="order-last h-1 w-full overflow-hidden rounded-full bg-line sm:order-none sm:w-64" aria-hidden>
            <div className="h-full bg-gold transition-[width] duration-500" style={{ width: `${((index + 1) / Math.max(1, spreads.length)) * 100}%` }} />
          </div>
        ) : null}
        {atEnd && status === "ready" ? (
          <TLink href={owned ? "/library" : "/cart"} className="inline-flex items-center gap-2 font-semibold text-gold hover:underline">
            <ShoppingBag className="h-4 w-4" aria-hidden /> {owned ? "Continue in your library" : `Keep reading — ${book.price}`}
          </TLink>
        ) : (
          <p className="hidden text-faint sm:block">Use ← → to turn pages</p>
        )}
      </footer>
    </div>
  );
}
