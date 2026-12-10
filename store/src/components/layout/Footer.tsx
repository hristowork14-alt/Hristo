import { Logo } from "@/components/brand/Logo";
import { MotionToggle } from "@/components/layout/MotionToggle";
import { TLink } from "@/components/motion/PageTurn";
import { StoreName } from "@/components/StoreInfo";
import { brand } from "@/config/brand";
import { footerNav } from "@/config/navigation";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-24 border-t border-line">
      <div className="container-luxe grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {brand.tagline} Original ebooks from {brand.imprint}, written with artificial intelligence and selected by people.
            Instant PDF delivery, personalised to you.
          </p>
          <p className="mt-5 text-xs leading-relaxed text-faint">
            Secure checkout by Stripe, our merchant of record, which handles VAT and sales tax.
          </p>
        </div>
        {footerNav.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{col.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.href}>
                  <TLink href={l.href} className="text-sm text-muted transition hover:text-ink">
                    {l.label}
                  </TLink>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="container-luxe flex flex-col items-start justify-between gap-4 py-6 text-xs text-faint sm:flex-row sm:items-center">
          <p>
            © {year} {brand.legal.companyName}. <StoreName /> and {brand.imprint} are trading names. All books are created with AI.
          </p>
          <MotionToggle />
        </div>
      </div>
    </footer>
  );
}
