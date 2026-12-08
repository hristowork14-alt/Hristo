"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, LibraryBig, Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { CurrencySwitch } from "@/components/commerce/CurrencySwitch";
import { useCart } from "@/components/commerce/CartProvider";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { TLink } from "@/components/motion/PageTurn";
import { mainNav } from "@/config/navigation";
import { brand } from "@/config/brand";
import { cn, type Currency } from "@/lib/utils";

export interface HeaderUser {
  email: string;
  isAdmin: boolean;
}

export function Header({ user, currency }: { user: HeaderUser | null; currency: Currency }) {
  const pathname = usePathname();
  const { count, ready } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu after navigating.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <div
        className={cn(
          "mx-auto flex max-w-[1360px] items-center justify-between gap-3 rounded-full px-4 py-2.5 transition-[background-color,border-color,box-shadow] duration-500 sm:px-6",
          scrolled || open ? "glass-strong header-solid shadow-[0_20px_50px_-30px_rgba(0,0,0,0.7)]" : "border border-transparent",
        )}
      >
        <TLink href="/" className="shrink-0 rounded-full" aria-label={`${brand.name} — home`}>
          <Logo />
        </TLink>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {mainNav.map((item) => (
            <TLink
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-2 text-[13px] font-semibold transition",
                isActive(item.href) ? "bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] text-gold" : "text-muted hover:text-ink",
              )}
            >
              {item.label}
            </TLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <CurrencySwitch current={currency} className="hidden sm:inline-flex" />
          <ThemeToggle className="hidden sm:inline-flex" />
          <TLink
            href="/cart"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition hover:border-gold hover:text-gold"
            aria-label={`Cart${ready && count ? `, ${count} item${count === 1 ? "" : "s"}` : ""}`}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden />
            {ready && count > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-on-gold">
                {count}
              </span>
            ) : null}
          </TLink>
          {user ? (
            <>
              {user.isAdmin ? (
                <TLink
                  href="/admin"
                  className="hidden h-10 items-center gap-2 rounded-full border border-line px-3 text-[13px] font-semibold text-ink transition hover:border-gold hover:text-gold md:inline-flex"
                >
                  <LayoutDashboard className="h-4 w-4" aria-hidden /> Admin
                </TLink>
              ) : null}
              <TLink href="/library" className="btn btn-gold hidden !py-2.5 md:inline-flex">
                <LibraryBig className="h-4 w-4" aria-hidden /> My Library
              </TLink>
              <TLink
                href="/account"
                aria-label="Account"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition hover:border-gold hover:text-gold"
              >
                <UserRound className="h-4 w-4" aria-hidden />
              </TLink>
            </>
          ) : (
            <TLink href="/login" className="btn btn-gold hidden !py-2.5 sm:inline-flex">
              Sign in
            </TLink>
          )}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="glass-strong mx-auto mt-2 max-w-[1360px] rounded-3xl p-5 lg:hidden"
          >
            <nav aria-label="Mobile" className="flex flex-col">
              {mainNav.map((item) => (
                <TLink
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="border-b border-line py-3.5 font-display text-xl font-bold tracking-tight text-ink last:border-0"
                >
                  {item.label}
                </TLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <CurrencySwitch current={currency} />
              <ThemeToggle />
              {user ? (
                <>
                  <TLink href="/library" className="btn btn-gold">
                    My Library
                  </TLink>
                  {user.isAdmin ? (
                    <TLink href="/admin" className="btn btn-ghost">
                      Admin
                    </TLink>
                  ) : null}
                </>
              ) : (
                <TLink href="/login" className="btn btn-gold">
                  Sign in
                </TLink>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
