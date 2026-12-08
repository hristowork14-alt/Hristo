"use client";

import { useEffect, useRef, useState } from "react";

/** Mounts children only when the placeholder approaches the viewport (lazy 3D scenes). */
export function LazyMount({ children, fallback, className, rootMargin = "300px" }: { children: React.ReactNode; fallback?: React.ReactNode; className?: string; rootMargin?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return (
    <div ref={ref} className={className}>
      {show ? children : fallback}
    </div>
  );
}
