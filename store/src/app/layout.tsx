import type { Metadata, Viewport } from "next";
import { Manrope, Unbounded } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { brand } from "@/config/brand";
import { CartProvider } from "@/components/commerce/CartProvider";
import { CookieNotice } from "@/components/layout/CookieNotice";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { CustomCursor } from "@/components/motion/CustomCursor";
import { InteractionFx } from "@/components/motion/InteractionFx";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { PageTurnProvider } from "@/components/motion/PageTurn";
import { ParticleField } from "@/components/motion/ParticleField";
import { RevealObserver } from "@/components/motion/RevealObserver";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { getProfile, getUser } from "@/lib/auth";
import { getCurrency } from "@/lib/currency";
import { getStoreSettings } from "@/lib/data/settings";

const display = Unbounded({ subsets: ["latin"], variable: "--font-unbounded", weight: ["400", "600", "700", "800", "900"], display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope", weight: ["400", "500", "600", "700", "800"], display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getStoreSettings();
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${name} — ${brand.tagline}`, template: `%s — ${name}` },
    description: brand.description,
    applicationName: name,
    openGraph: { type: "website", siteName: name, title: `${name} — ${brand.tagline}`, description: brand.description },
    twitter: { card: "summary_large_image", title: name, description: brand.description },
  };
}

export const viewport: Viewport = {
  themeColor: "#05060a",
  colorScheme: "dark light",
};

// Runs before first paint: applies the saved theme (dark by default) and a provisional motion tier.
const bootScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('theme');d.dataset.theme=(t==='light'||t==='dark')?t:'dark';var r=matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('motion-pref')==='reduced'||/[?&]motion=static/.test(location.search);d.dataset.motion=r?'static':'full';}catch(e){}})();`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [user, profile, currency] = await Promise.all([getUser(), getProfile(), getCurrency()]);
  const headerUser = user ? { email: user.email ?? "", isAdmin: profile?.role === "admin" } : null;

  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${display.variable} ${sans.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[300] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-on-gold">
          Skip to content
        </a>
        <MotionProvider>
          <ParticleField />
          <SmoothScroll />
          <RevealObserver />
          <CustomCursor />
          <InteractionFx />
          <PageTurnProvider>
            <CartProvider>
              <Header user={headerUser} currency={currency} />
              <main id="main" className="relative min-h-[70vh]">
                {children}
              </main>
              <Footer />
              <CookieNotice />
            </CartProvider>
          </PageTurnProvider>
        </MotionProvider>
        <Analytics />
      </body>
    </html>
  );
}
