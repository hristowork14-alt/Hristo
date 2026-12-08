import { ArrowRight } from "lucide-react";
import { TLink } from "@/components/motion/PageTurn";
import { CssBook } from "@/components/three/CssBook";

export default function NotFound() {
  return (
    <div className="container-luxe grid min-h-[100svh] items-center gap-12 pb-20 pt-32 lg:grid-cols-[1.1fr_0.9fr]">
      <div>
        <p className="font-display text-[clamp(6rem,20vw,14rem)] font-black leading-none tracking-tighter text-gold-gradient" aria-hidden>
          404
        </p>
        <h1 className="display -mt-2 text-[clamp(2rem,5vw,3.6rem)] text-ink">This page is missing from the shelf.</h1>
        <p className="mt-5 max-w-lg text-lg text-muted">It may have moved, or the link was mistyped. The rest of the library is right where you left it.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <TLink href="/books" className="btn btn-gold">
            Browse books <ArrowRight className="h-4 w-4" aria-hidden />
          </TLink>
          <TLink href="/" className="btn btn-ghost">
            Back to home
          </TLink>
        </div>
      </div>
      <div className="hidden lg:block" aria-hidden>
        <CssBook animate />
      </div>
    </div>
  );
}
