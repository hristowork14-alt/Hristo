import { BookCover } from "@/components/books/BookCover";
import { cn } from "@/lib/utils";

/** A fanned stack of covers, used for bundles. */
export function CoverFan({ books, className }: { books: { id: string; title: string; cover_path: string | null; accent_color: string | null }[]; className?: string }) {
  const shown = books.slice(0, 4);
  const mid = (shown.length - 1) / 2;
  return (
    <div className={cn("relative mx-auto flex h-full w-full items-center justify-center", className)} aria-hidden>
      {shown.map((b, i) => {
        const o = i - mid;
        return (
          <div
            key={b.id}
            className="absolute w-[38%] transition-transform duration-700 ease-[var(--ease-luxe)] group-hover:[transform:var(--fan-hover)]"
            style={
              {
                transform: `translateX(${o * 34}%) rotate(${o * 7}deg) translateY(${Math.abs(o) * 6}%)`,
                ["--fan-hover" as string]: `translateX(${o * 46}%) rotate(${o * 10}deg) translateY(${Math.abs(o) * 4 - 4}%)`,
                zIndex: 10 - Math.abs(Math.round(o * 2)),
              } as React.CSSProperties
            }
          >
            <BookCover book={b} sizes="220px" />
          </div>
        );
      })}
    </div>
  );
}
