const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter() : null;

export function glyphCount(icon: string): number {
  return segmenter ? [...segmenter.segment(icon)].length : Math.ceil(icon.length / 2);
}

/** Deterministic crooked angle per habit: 2–5° either way, never straight. */
export function tiltFor(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const deg = 2 + (Math.abs(h) % 4);
  return h % 2 === 0 ? deg : -deg;
}

interface Props {
  icon: string;
  seed: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: { box: 'size-9', one: 'text-lg', two: 'text-[0.8rem]' },
  md: { box: 'size-11', one: 'text-2xl', two: 'text-[0.95rem]' },
  lg: { box: 'size-14', one: 'text-3xl', two: 'text-xl' },
};

/** A habit's emoji, printed as a crooked vinyl sticker. Decorative: the habit name carries the meaning. */
export function Sticker({ icon, seed, size = 'md', className = '' }: Props) {
  const s = SIZES[size];
  const many = glyphCount(icon) > 1;
  return (
    <span
      aria-hidden="true"
      className={`sticker shrink-0 whitespace-nowrap ${s.box} ${many ? `${s.two} tracking-[-0.15em]` : s.one} ${className}`}
      style={{ transform: `rotate(${tiltFor(seed)}deg)` }}
    >
      {icon}
    </span>
  );
}
