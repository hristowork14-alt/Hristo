"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Fades in every element marked data-reveal as it scrolls into view. */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-revealed");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    // Sections below the fold that have no reveal of their own fade and slide up as a whole.
    // Pinned or already-animated sections are skipped so scroll-driven layouts stay intact.
    const tagSections = () => {
      const fold = window.innerHeight * 0.9;
      document.querySelectorAll<HTMLElement>("main section:not([data-reveal]):not([data-no-reveal]):not([data-reveal-checked])").forEach((sec) => {
        sec.dataset.revealChecked = "";
        if (sec.querySelector("[data-reveal], [data-pin], .hero-pin, canvas") || sec.closest("[data-reveal], [data-pin], .hero-pin")) return;
        if (sec.getBoundingClientRect().top > fold) sec.setAttribute("data-reveal", "");
      });
    };
    const scan = () => {
      tagSections();
      document.querySelectorAll("[data-reveal]:not(.is-revealed)").forEach((el) => io.observe(el));
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    // Safety net: never leave content hidden.
    const t = setTimeout(() => document.querySelectorAll("[data-reveal]").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) el.classList.add("is-revealed");
    }), 2500);
    return () => {
      io.disconnect();
      mo.disconnect();
      clearTimeout(t);
    };
  }, [pathname]);
  return null;
}
