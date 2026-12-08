import { CssBook } from "@/components/three/CssBook";
import { brand } from "@/config/brand";

/** Shared two-column frame for sign-in, sign-up and password pages. */
export function AuthShell({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <div className="container-luxe grid min-h-[100svh] items-center gap-12 pb-20 pt-32 lg:grid-cols-[1fr_0.9fr]">
      <div className="mx-auto w-full max-w-md">
        <h1 className="display text-[clamp(2.2rem,5vw,3.6rem)] text-ink">{title}</h1>
        {intro ? <p className="mt-4 text-muted">{intro}</p> : null}
        <div className="mt-8">{children}</div>
      </div>
      <div className="hidden lg:block" aria-hidden>
        <div className="glass relative overflow-hidden rounded-[36px] p-12">
          <CssBook animate />
          <p className="mt-10 text-center font-display text-xl font-bold text-ink">{brand.tagline}</p>
          <p className="mt-2 text-center text-sm text-muted">Your library lives in your account — purchases never expire.</p>
        </div>
      </div>
    </div>
  );
}
