import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/**
 * Lightweight 3D book made with CSS transforms — the fallback for phones,
 * low-power devices and reduced motion. Same brand cover as the WebGL hero.
 */
export function CssBook({ className, animate = true }: { className?: string; animate?: boolean }) {
  return (
    <div className={cn("relative mx-auto aspect-[2/3] w-[min(68vw,320px)] [perspective:1400px]", className)} aria-hidden="true">
      <div
        className={cn("absolute inset-0 [transform-style:preserve-3d]", animate && "animate-float-slow")}
        style={{ transform: "rotateY(-28deg) rotateX(8deg)", ["--r" as string]: "0deg" }}
      >
        {/* Page block */}
        <div className="absolute inset-y-[1.5%] right-0 w-[13%] origin-right bg-[repeating-linear-gradient(90deg,#efe6d0_0_2px,#d9ceb4_2px_3px)]" style={{ transform: "rotateY(90deg) translateX(50%)" }} />
        {/* Back */}
        <div className="absolute inset-0 rounded-[4px_12px_12px_4px] bg-[#0b1330]" style={{ transform: "translateZ(-42px)" }} />
        {/* Front cover */}
        <div className="book-shadow absolute inset-0 overflow-hidden rounded-[4px_12px_12px_4px] bg-[linear-gradient(165deg,#03040a,#0c1535_55%,#04050b)]">
          <div className="absolute inset-[5%] rounded border border-[#e2c375]/60" />
          <div className="absolute left-1/2 top-[36%] h-[58%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e2c375]/40" />
          <div className="absolute left-1/2 top-[36%] h-[38%] w-[56%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e2c375]/60" />
          <svg viewBox="0 0 32 32" className="absolute left-1/2 top-[36%] w-[22%] -translate-x-1/2 -translate-y-1/2">
            <defs>
              <linearGradient id="cssbook-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#9a7634" />
                <stop offset=".35" stopColor="#f3d98b" />
                <stop offset=".7" stopColor="#fff1c7" />
                <stop offset="1" stopColor="#b8862f" />
              </linearGradient>
            </defs>
            <path d="M16 1l2.6 12.4L31 16l-12.4 2.6L16 31l-2.6-12.4L1 16l12.4-2.6Z" fill="url(#cssbook-g)" />
          </svg>
          <p className="absolute inset-x-0 top-[7%] text-center text-[9px] font-semibold uppercase tracking-[0.3em] text-[#e8d4a0]">{brand.imprint}</p>
          <p className="absolute inset-x-0 bottom-[17%] bg-[linear-gradient(100deg,#9a7634,#f3d98b_30%,#c99a3c_55%,#fff1c7_72%,#b8862f)] bg-clip-text text-center font-display text-[clamp(1.2rem,6vw,2rem)] font-extrabold tracking-tight text-transparent">
            {(brand.logo.wordmark || brand.name).toUpperCase()}
          </p>
          <p className="absolute inset-x-0 bottom-[10%] text-center text-[10px] text-[#ddd5c3]">{brand.tagline}</p>
          <span className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/50 via-white/10 to-transparent" />
        </div>
      </div>
    </div>
  );
}
