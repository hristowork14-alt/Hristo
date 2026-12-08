"use client";

import dynamic from "next/dynamic";
import { BookCover } from "@/components/books/BookCover";
import { LazyMount } from "@/components/motion/LazyMount";
import { useMotion } from "@/components/motion/MotionProvider";
import { coverUrl } from "@/lib/storage";

const LibraryScene = dynamic(() => import("@/components/three/LibraryScene"), { ssr: false });

export function LibraryOrbit({ books }: { books: { title: string; cover_path: string | null; accent_color: string | null }[] }) {
  const { tier, ready, webgl } = useMotion();
  if (ready && tier === "full" && webgl) {
    return (
      <LazyMount className="orbit-fade relative h-[420px] w-full md:h-[520px]" fallback={<div className="h-full" />}>
        <LibraryScene covers={books.map((b) => ({ url: coverUrl(b.cover_path), accent: b.accent_color }))} />
      </LazyMount>
    );
  }
  const three = books.slice(0, 3);
  return (
    <div className="relative mx-auto h-[340px] w-full max-w-sm" aria-hidden="true">
      {three.map((b, i) => (
        <div
          key={i}
          className="absolute top-6 w-[46%]"
          style={{ left: `${8 + i * 23}%`, transform: `rotate(${(i - 1) * 9}deg) translateY(${Math.abs(i - 1) * 18}px)`, zIndex: i === 1 ? 2 : 1 }}
        >
          <BookCover book={b} sizes="180px" />
        </div>
      ))}
    </div>
  );
}
