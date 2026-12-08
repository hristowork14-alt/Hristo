import { cn } from "@/lib/utils";

export function Badge({ children, tone = "gold", className }: { children: React.ReactNode; tone?: "gold" | "ink" | "demo"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] shadow-sm",
        tone === "gold" && "bg-gold text-on-gold",
        tone === "ink" && "border border-line-strong bg-surface-strong text-ink backdrop-blur",
        tone === "demo" && "border border-dashed border-gold/70 bg-surface-strong text-gold backdrop-blur",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function BookBadges({ book, className }: { book: { is_new: boolean; is_bestseller: boolean; is_demo: boolean }; className?: string }) {
  if (!book.is_new && !book.is_bestseller && !book.is_demo) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {book.is_new ? <Badge>New</Badge> : null}
      {book.is_bestseller ? <Badge tone="ink">Bestseller</Badge> : null}
      {book.is_demo ? (
        <Badge tone="demo" className="normal-case tracking-normal" >
          <span title="A demonstration title with placeholder content">Sample title</span>
        </Badge>
      ) : null}
    </div>
  );
}
