"use client";

import dynamic from "next/dynamic";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useCallback, useState } from "react";
import { BookCover } from "@/components/books/BookCover";
import { LazyMount } from "@/components/motion/LazyMount";
import { useMotion } from "@/components/motion/MotionProvider";
import { TLink, usePageTurn } from "@/components/motion/PageTurn";
import { coverUrl } from "@/lib/storage";

const ShelfScene = dynamic(() => import("@/components/three/ShelfScene"), { ssr: false });

export interface ShelfItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  genre: string;
  price: string;
  cover_path: string | null;
  accent_color: string | null;
}

/** 3D rotating bookshelf (desktop) with an accessible caption and controls; a swipeable shelf elsewhere. */
export function BookShelf({ items }: { items: ShelfItem[] }) {
  const { tier, ready, webgl } = useMotion();
  const { navigate } = usePageTurn();
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const n = items.length;
  const go = useCallback((d: number) => setIndex((i) => (i + d + n) % n), [n]);
  const current = items[index];
  const full = ready && tier === "full" && webgl;

  if (!n) return null;

  if (!full) {
    return (
      <div className="relative">
        <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 sm:-mx-8 sm:px-8" aria-label="Featured books">
          {items.map((b) => (
            <li key={b.id} className="w-[46vw] max-w-[220px] shrink-0 snap-center">
              <TLink href={`/books/${b.slug}`} className="block rounded-xl">
                <BookCover book={b} sizes="220px" />
                <p className="mt-3 font-display text-sm font-bold leading-snug text-ink">{b.title}</p>
                <p className="text-xs text-muted">
                  {b.genre} · {b.price}
                </p>
              </TLink>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured books shelf"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(-1);
        }
      }}
    >
      <div
        className="relative h-[340px] touch-pan-y select-none sm:h-[400px] md:h-[460px]"
        data-cursor="Drag"
        onPointerDown={(e) => setDrag(e.clientX)}
        onPointerUp={(e) => {
          if (drag !== null && Math.abs(e.clientX - drag) > 50) go(e.clientX < drag ? 1 : -1);
          setDrag(null);
        }}
        aria-hidden="true"
      >
        <LazyMount className="absolute inset-0" fallback={<div className="absolute inset-0 animate-pulse rounded-3xl bg-surface" />}>
          <ShelfScene
            books={items.map((b) => ({ id: b.id, title: b.title, url: coverUrl(b.cover_path), accent: b.accent_color }))}
            index={index}
            onSelect={setIndex}
            onOpen={(i) => navigate(`/books/${items[i].slug}`)}
          />
        </LazyMount>
      </div>
      <div className="relative z-10 mx-auto -mt-6 flex max-w-3xl flex-col items-center gap-5 text-center">
        <div aria-live="polite" className="min-h-[92px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">
            {current.genre} · {index + 1} / {n}
          </p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">{current.title}</p>
          {current.subtitle ? <p className="mx-auto mt-1 max-w-xl text-sm text-muted">{current.subtitle}</p> : null}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => go(-1)} aria-label="Previous book" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-ink transition hover:border-gold hover:text-gold">
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </button>
          <TLink href={`/books/${current.slug}`} className="btn btn-gold">
            View book · {current.price} <ArrowUpRight className="h-4 w-4" aria-hidden />
          </TLink>
          <button type="button" onClick={() => go(1)} aria-label="Next book" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-ink transition hover:border-gold hover:text-gold">
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
