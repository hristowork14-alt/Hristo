"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, forwardRef, useCallback, useContext, useEffect, useRef, type ComponentProps } from "react";
import { useMotion } from "@/components/motion/MotionProvider";

const PageTurnContext = createContext<{ navigate: (href: string) => void }>({ navigate: () => {} });
export const usePageTurn = () => useContext(PageTurnContext);

/**
 * Page-turn transition between routes: a sheet of "paper" settles over the
 * page, the route changes underneath, then the sheet turns away on its
 * spine like a book page revealing the next spread.
 */
export function PageTurnProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { tier } = useMotion();
  const leaf = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const pending = useRef<{ from: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  const finish = useCallback(() => {
    const el = leaf.current;
    const sh = shade.current;
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
    if (!el) return;
    const duration = tier === "full" ? 760 : 520;
    const turn = el.animate(
      [
        { transform: "perspective(2600px) rotateY(0deg)", filter: "brightness(1)" },
        { transform: "perspective(2600px) rotateY(-55deg)", filter: "brightness(0.92)", offset: 0.55 },
        { transform: "perspective(2600px) rotateY(-100deg)", filter: "brightness(0.7)" },
      ],
      { duration, easing: "cubic-bezier(0.55, 0.06, 0.3, 1)", fill: "forwards" },
    );
    sh?.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration, easing: "ease-out", fill: "forwards" });
    turn.onfinish = () => {
      el.style.visibility = "hidden";
      if (sh) sh.style.visibility = "hidden";
      el.getAnimations().forEach((a) => a.cancel());
      sh?.getAnimations().forEach((a) => a.cancel());
    };
  }, [tier]);

  const navigate = useCallback(
    (href: string) => {
      const el = leaf.current;
      if (tier === "static" || !el) {
        router.push(href);
        return;
      }
      if (pending.current) return;
      el.getAnimations().forEach((a) => a.cancel());
      el.style.visibility = "visible";
      if (shade.current) shade.current.style.visibility = "visible";
      shade.current?.animate([{ opacity: 0 }, { opacity: 0.55 }], { duration: 280, fill: "forwards" });
      const cover = el.animate(
        [
          { opacity: 0, transform: "perspective(2600px) rotateY(-28deg)" },
          { opacity: 1, transform: "perspective(2600px) rotateY(0deg)" },
        ],
        { duration: tier === "full" ? 380 : 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      );
      pending.current = { from: window.location.pathname, timer: setTimeout(finish, 5000) };
      cover.onfinish = () => router.push(href);
    },
    [router, tier, finish],
  );

  useEffect(() => {
    if (pending.current && pathname !== pending.current.from) {
      // Let the new route paint before revealing it.
      requestAnimationFrame(() => requestAnimationFrame(finish));
    }
  }, [pathname, finish]);

  return (
    <PageTurnContext.Provider value={{ navigate }}>
      {children}
      <div ref={shade} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[150] bg-black" style={{ visibility: "hidden", opacity: 0 }} />
      <div
        ref={leaf}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[151] overflow-hidden"
        style={{ visibility: "hidden", transformOrigin: "left center", backfaceVisibility: "hidden", willChange: "transform" }}
      >
        <div className="absolute inset-0 bg-surface-solid" />
        <div
          className="absolute inset-0 opacity-[0.5]"
          style={{ backgroundImage: "repeating-linear-gradient(180deg, transparent 0 31px, var(--line) 31px 32px)" }}
        />
        <div className="absolute inset-y-0 left-0 w-40" style={{ background: "linear-gradient(90deg, rgba(0,0,0,0.35), transparent)" }} />
        <div className="absolute inset-y-0 right-0 w-3" style={{ background: "var(--gold-gradient)", opacity: 0.8 }} />
        <div className="absolute inset-y-0 right-3 w-24" style={{ background: "linear-gradient(270deg, rgba(255,255,255,0.06), transparent)" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg width="46" height="46" viewBox="0 0 32 32" className="opacity-60">
            <path d="M16 3 L17.6 8.4 L23 10 L17.6 11.6 L16 17 L14.4 11.6 L9 10 L14.4 8.4 Z" fill="var(--gold)" />
          </svg>
        </div>
      </div>
    </PageTurnContext.Provider>
  );
}

type TLinkProps = ComponentProps<typeof Link>;

/** Drop-in replacement for next/link that plays the page-turn transition. */
export const TLink = forwardRef<HTMLAnchorElement, TLinkProps>(function TLink({ href, onClick, target, ...props }, ref) {
  const { navigate } = usePageTurn();
  const pathname = usePathname();
  return (
    <Link
      ref={ref}
      href={href}
      target={target}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || target === "_blank") return;
        const url = typeof href === "string" ? href : `${href.pathname ?? ""}${href.search ?? ""}${href.hash ?? ""}`;
        if (!url.startsWith("/") || url.startsWith("//")) return;
        const targetPath = url.split(/[?#]/)[0];
        if (targetPath === pathname) return;
        e.preventDefault();
        navigate(url);
      }}
      {...props}
    />
  );
});
