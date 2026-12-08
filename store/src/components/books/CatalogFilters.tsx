"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { cn } from "@/lib/utils";

const PRICE_LABELS: Record<string, string> = { "under-10": "Under 10", "10-20": "10 – 20", "over-20": "Over 20" };
const SORTS: { value: string; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "title", label: "Title A–Z" },
];

/** Search, filters and sorting for the catalog. State lives in the URL so results can be shared and bookmarked. */
export function CatalogFilters({ genres, symbol }: { genres: { slug: string; name: string }[]; symbol: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Keep the box in sync when the URL changes (back button, "Clear filters").
  const urlQ = params.get("q") ?? "";
  const [seenUrlQ, setSeenUrlQ] = useState(urlQ);
  if (urlQ !== seenUrlQ) {
    setSeenUrlQ(urlQ);
    setQ(urlQ);
  }

  const onSearch = (value: string) => {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: value.trim() || null }), 280);
  };

  const genre = params.get("genre");
  const price = params.get("price");
  const isNew = params.get("new") === "1";
  const best = params.get("bestseller") === "1";
  const sort = params.get("sort") ?? "featured";
  const active = Boolean(genre || price || isNew || best || params.get("q"));

  const chip = (on: boolean) =>
    cn(
      "rounded-full border px-4 py-2 text-sm font-semibold transition",
      on ? "border-gold bg-gold text-on-gold" : "border-line-strong text-muted hover:border-gold hover:text-ink",
    );

  return (
    <div className={cn("glass rounded-[28px] p-4 sm:p-5 transition-opacity", pending && "opacity-80")} aria-busy={pending}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search books</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search titles, topics, tags…"
            className="field !pl-11"
            autoComplete="off"
          />
        </label>
        <label className="flex items-center gap-2 md:w-64">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-gold" aria-hidden />
          <span className="sr-only">Sort by</span>
          <select className="field" value={sort} onChange={(e) => update({ sort: e.target.value === "featured" ? null : e.target.value })}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by genre">
        <button type="button" className={chip(!genre)} aria-pressed={!genre} onClick={() => update({ genre: null })}>
          All genres
        </button>
        {genres.map((g) => (
          <button key={g.slug} type="button" className={chip(genre === g.slug)} aria-pressed={genre === g.slug} onClick={() => update({ genre: genre === g.slug ? null : g.slug })}>
            {g.name}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filter by price" className="flex flex-wrap gap-2">
          {Object.entries(PRICE_LABELS).map(([value, label]) => (
            <button key={value} type="button" className={chip(price === value)} aria-pressed={price === value} onClick={() => update({ price: price === value ? null : value })}>
              {label.replace(/(\d+)/g, `${symbol}$1`)}
            </button>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
        <button type="button" className={chip(isNew)} aria-pressed={isNew} onClick={() => update({ new: isNew ? null : "1" })}>
          New
        </button>
        <button type="button" className={chip(best)} aria-pressed={best} onClick={() => update({ bestseller: best ? null : "1" })}>
          Bestsellers
        </button>
        {active ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              startTransition(() => router.replace(sort !== "featured" ? `${pathname}?sort=${sort}` : pathname, { scroll: false }));
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-gold hover:underline"
          >
            <X className="h-4 w-4" aria-hidden /> Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
