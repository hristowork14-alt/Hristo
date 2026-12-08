import { useId } from "react";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** The brand symbol: an open book (two pages) under a four-point "nova" star. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9a7634" />
          <stop offset="0.35" stopColor="#f3d98b" />
          <stop offset="0.6" stopColor="#c99a3c" />
          <stop offset="0.8" stopColor="#fff1c7" />
          <stop offset="1" stopColor="#b8862f" />
        </linearGradient>
      </defs>
      <path d="M3.5 10.2 15 12.9V28L3.5 25.3Z" fill={`url(#g${id})`} />
      <path d="M28.5 10.2 17 12.9V28l11.5-2.7Z" fill={`url(#g${id})`} opacity="0.72" />
      <path d="M16 1.6l1.35 4.45L21.8 7.4l-4.45 1.35L16 13.2l-1.35-4.45L10.2 7.4l4.45-1.35Z" fill={`url(#g${id})`} />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {brand.logo.showMark ? <LogoMark className="h-8 w-8 shrink-0" /> : null}
      {!compact ? (
        <span className="font-display text-[15px] font-semibold tracking-[0.24em] text-ink">{brand.logo.wordmark || brand.name}</span>
      ) : null}
    </span>
  );
}
