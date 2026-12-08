import Image from "next/image";
import { coverUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

interface Props {
  book: { title: string; cover_path: string | null; accent_color?: string | null };
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/** A cover rendered like a physical book: soft spine highlight, gloss and depth shadow. */
export function BookCover({ book, className, sizes = "(max-width: 768px) 50vw, 280px", priority }: Props) {
  const src = coverUrl(book.cover_path);
  return (
    <div className={cn("book-shadow relative aspect-[2/3] overflow-hidden rounded-[6px_14px_14px_6px] bg-bg-3", className)}>
      {src ? (
        <Image src={src} alt={`Cover of ${book.title}`} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div
          className="flex h-full w-full items-end p-4"
          style={{ background: `linear-gradient(160deg, ${book.accent_color ?? "#1b2a5a"}, #05060a)` }}
        >
          <span className="font-display text-lg font-bold leading-tight text-champagne">{book.title}</span>
        </div>
      )}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/45 via-white/10 to-transparent" />
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/10" />
    </div>
  );
}
