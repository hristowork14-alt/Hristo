import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Line-art illustrations for the step cards (gold strokes on navy).
 * Each one animates in when a parent has `.is-active` or `.is-revealed`
 * (see the `.sv-*` rules in globals.css). Every animation runs *from* an
 * offset *to* the element's natural position, so with motion turned off
 * the finished drawing is shown as-is. Only transform and opacity animate.
 */
export type StepVisualName = "spark" | "typing" | "edit" | "scan" | "publish" | "secure" | "download" | "orbit";

export function StepVisual({ name, className }: { name: StepVisualName; className?: string }) {
  const id = useId().replace(/:/g, "");
  const glow = `${id}-glow`;
  const line = `${id}-line`;
  const Body = VISUALS[name];
  return (
    <svg viewBox="0 0 320 220" className={cn("sv overflow-visible", className)} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--gold-strong)" stopOpacity="0.55" />
          <stop offset="60%" stopColor="var(--gold)" stopOpacity="0.12" />
          <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={line} gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="280" y2="220">
          <stop offset="0%" stopColor="var(--gold-strong)" />
          <stop offset="100%" stopColor="var(--gold-deep)" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${line})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <Body glow={`url(#${glow})`} />
      </g>
    </svg>
  );
}

type P = { glow: string };
const d = (ms: number) => ({ ["--d" as string]: `${ms}ms` }) as React.CSSProperties;

const VISUALS: Record<StepVisualName, (p: P) => React.ReactElement> = {
  /* 01 Idea — a glowing bulb with rays and rising sparks */
  spark: ({ glow }) => (
    <>
      <circle cx="160" cy="92" r="78" fill={glow} stroke="none" className="sv-pulse" />
      <path d="M137 122 C118 108 115 80 130 63 C143 48 177 48 190 63 C205 80 202 108 183 122 L181 140 L139 140 Z" className="sv-pop" />
      <path d="M142 150 H178 M146 160 H174" className="sv-pop" style={d(120)} />
      <path d="M147 120 L153 98 L160 113 L167 98 L173 120" className="sv-flicker" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
        <g key={a} transform={`rotate(${a} 160 92)`}>
          <path d="M160 18 V2" className="sv-ray" style={d(200 + i * 45)} />
        </g>
      ))}
      {[
        [112, 170],
        [212, 160],
        [232, 96],
        [90, 104],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="var(--gold-strong)" stroke="none" className="sv-rise" style={d(i * 260)} />
      ))}
    </>
  ),

  /* 02 Draft — lines of text typing themselves */
  typing: ({ glow }) => (
    <>
      <circle cx="160" cy="110" r="96" fill={glow} stroke="none" opacity="0.6" />
      <rect x="82" y="22" width="156" height="180" rx="12" className="sv-pop" />
      <path d="M82 48 H238" opacity="0.5" />
      <circle cx="98" cy="35" r="2.5" fill="var(--gold)" stroke="none" />
      <circle cx="108" cy="35" r="2.5" fill="var(--gold)" stroke="none" opacity="0.6" />
      {[118, 132, 96, 126, 104, 120, 70].map((w, i) => (
        <rect key={i} x="100" y={66 + i * 18} width={w} height="5" rx="2.5" fill="var(--gold)" stroke="none" opacity="0.75" className="sv-type" style={d(150 + i * 230)} />
      ))}
      <rect x="174" y="174" width="2.5" height="12" fill="var(--gold-strong)" stroke="none" className="sv-caret" />
    </>
  ),

  /* 03 Edit — a pen rearranging and striking through paragraph blocks */
  edit: ({ glow }) => (
    <>
      <circle cx="150" cy="110" r="96" fill={glow} stroke="none" opacity="0.55" />
      <g className="sv-swap-down">
        <rect x="70" y="30" width="150" height="38" rx="8" />
        <path d="M86 44 H196 M86 55 H164" opacity="0.7" />
      </g>
      <g className="sv-swap-up" opacity="0.6">
        <rect x="70" y="80" width="150" height="38" rx="8" />
        <path d="M86 94 H180 M86 105 H150" opacity="0.6" />
        <path d="M80 99 H210" stroke="var(--gold-strong)" strokeWidth="2.5" opacity="1" className="sv-strike" style={d(1100)} />
      </g>
      <g>
        <rect x="70" y="130" width="150" height="38" rx="8" />
        <path d="M86 144 H200 M86 155 H172" opacity="0.7" />
      </g>
      <g className="sv-pen">
        <path d="M238 70 L272 36 L284 48 L250 82 L234 86 Z" />
        <path d="M264 44 L276 56" />
      </g>
      <path d="M232 176 C246 164 258 186 272 172" className="sv-pop" style={d(900)} />
    </>
  ),

  /* 04 Check — a document scanned line by line, ticks appearing */
  scan: ({ glow }) => (
    <>
      <circle cx="160" cy="110" r="96" fill={glow} stroke="none" opacity="0.55" />
      <rect x="86" y="20" width="148" height="184" rx="12" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <path d={`M104 ${56 + i * 38} H${190 - (i % 2) * 22}`} opacity="0.6" />
          <path d={`M200 ${52 + i * 38} l6 6 l12 -12`} stroke="var(--gold-strong)" strokeWidth="2.5" className="sv-tick" style={d(380 + i * 300)} />
        </g>
      ))}
      <g className="sv-scanbar">
        <rect x="80" y="20" width="160" height="22" fill="var(--gold-strong)" stroke="none" opacity="0.12" />
        <path d="M80 42 H240" stroke="var(--gold-strong)" strokeWidth="1.5" opacity="0.9" />
      </g>
      <circle cx="252" cy="176" r="18" className="sv-pop" style={d(1500)} />
      <path d="M265 189 L282 206" className="sv-pop" style={d(1500)} />
    </>
  ),

  /* 05 Publish — a book opening with light pouring out */
  publish: ({ glow }) => (
    <>
      <circle cx="160" cy="96" r="100" fill={glow} stroke="none" className="sv-pulse" />
      {[-34, -17, 0, 17, 34].map((a, i) => (
        <g key={a} transform={`rotate(${a} 160 140)`}>
          <path d="M160 118 V30" stroke="var(--gold-strong)" strokeWidth="1.5" opacity="0.7" className="sv-beam" style={d(500 + i * 70)} />
        </g>
      ))}
      <g className="sv-open-left">
        <path d="M160 150 C138 136 108 134 78 140 V194 C108 188 138 190 160 204 Z" />
        <path d="M96 156 C112 153 128 154 144 160 M96 170 C112 167 128 168 144 174" opacity="0.55" />
      </g>
      <g className="sv-open-right">
        <path d="M160 150 C182 136 212 134 242 140 V194 C212 188 182 190 160 204 Z" />
        <path d="M176 160 C192 154 208 153 224 156 M176 174 C192 168 208 167 224 170" opacity="0.55" />
      </g>
      <path d="M160 150 V204" />
      {[
        [118, 62],
        [204, 54],
        [160, 30],
      ].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 7} V${y + 7} M${x - 7} ${y} H${x + 7}`} stroke="var(--gold-strong)" className="sv-twinkle" style={d(900 + i * 200)} />
      ))}
    </>
  ),

  /* Checkout — a card with a closing padlock */
  secure: ({ glow }) => (
    <>
      <circle cx="160" cy="110" r="96" fill={glow} stroke="none" opacity="0.55" />
      <rect x="62" y="58" width="168" height="108" rx="14" className="sv-pop" />
      <path d="M62 86 H230" strokeWidth="6" opacity="0.5" />
      <path d="M82 136 H130 M82 148 H112" opacity="0.6" />
      <g className="sv-rise-in" style={d(300)}>
        <rect x="200" y="112" width="62" height="52" rx="10" fill="var(--surface-solid)" />
        <circle cx="231" cy="136" r="5" />
        <path d="M231 141 V150" />
      </g>
      <path d="M213 112 V100 C213 78 249 78 249 100 V112" className="sv-shackle" style={d(700)} />
    </>
  ),

  /* Download — a personal PDF dropping into place */
  download: ({ glow }) => (
    <>
      <circle cx="160" cy="110" r="96" fill={glow} stroke="none" opacity="0.55" />
      <path d="M110 22 H184 L214 52 V170 H110 Z" className="sv-drop" />
      <path d="M184 22 V52 H214" className="sv-drop" />
      <path d="M128 78 H192 M128 94 H184 M128 110 H192" opacity="0.55" className="sv-drop" />
      <path d="M162 124 V156 M148 144 L162 158 L176 144" stroke="var(--gold-strong)" strokeWidth="2.5" className="sv-bounce" style={d(600)} />
      <path d="M96 196 H228" className="sv-type" style={d(300)} />
    </>
  ),

  /* Keep — a book with a ring in orbit around it */
  orbit: ({ glow }) => (
    <>
      <circle cx="160" cy="110" r="96" fill={glow} stroke="none" className="sv-pulse" />
      <path d="M134 62 H190 C194 62 196 64 196 68 V160 H140 C136 160 134 158 134 154 Z" className="sv-pop" />
      <path d="M134 150 C134 146 136 144 140 144 H196" />
      <path d="M150 84 H182 M150 96 H176" opacity="0.6" />
      <g className="sv-spin">
        <ellipse cx="165" cy="110" rx="108" ry="34" opacity="0.5" transform="rotate(-14 165 110)" />
        <circle cx="66" cy="132" r="5" fill="var(--gold-strong)" stroke="none" />
      </g>
    </>
  ),
};
