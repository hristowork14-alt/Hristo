import { useEffect, useId, useRef, useState } from 'react';
import { ICON_CHOICES, ICON_GROUPS } from '../lib/icons';
import { glyphCount, Sticker } from './Sticker';

interface Props {
  value: string;
  onChange: (icon: string) => void;
  /** Used to tilt the trigger sticker the same way as the habit's sticker. */
  seed: string;
}

/** Sticker button that opens a sheet of emoji to choose from, plus a field for any other emoji. */
export function IconPicker({ value, onChange, seed }: Props) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(ICON_CHOICES.includes(value) ? '' : value);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const pick = (icon: string) => {
    onChange(icon);
    close();
  };

  return (
    <div
      ref={root}
      className="relative shrink-0"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Choose icon (current: ${value})`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="group relative block p-1"
      >
        <Sticker icon={value} seed={seed} size="md" className="transition-transform group-hover:scale-105" />
        <span className="absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full border border-ink bg-paper text-ink">
          <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M3 4.5L6 7.5l3-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Choose an icon"
          className="halftone absolute top-full left-0 z-20 mt-2 w-[min(19.5rem,calc(100vw-2rem))] border-[1.5px] border-ink bg-paper p-3 shadow-[5px_5px_0_var(--color-ink)]"
        >
          <div role="radiogroup" aria-label="Icons" className="space-y-2.5">
            {ICON_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-1 font-mono text-xs text-ink-soft">{group.label}</p>
                <div className="grid grid-cols-8 gap-1">
                  {group.icons.map((icon) => {
                    const selected = icon === value;
                    return (
                      <button
                        key={icon}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={icon}
                        onClick={() => pick(icon)}
                        className={`grid aspect-square place-items-center overflow-hidden bg-sticker leading-none whitespace-nowrap hover:outline-[1.5px] hover:outline-ink ${
                          glyphCount(icon) > 1 ? 'text-[0.78rem] tracking-[-0.18em]' : 'text-lg'
                        } ${
                          selected ? 'outline-2 outline-pink' : ''
                        }`}
                      >
                        {icon}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Not a <form>: the picker sits inside the add/edit habit forms. */}
          <div className="mt-3 flex items-end gap-2 border-t-[1.5px] border-dashed border-ink pt-3">
            <label className="min-w-0 flex-1">
              <span className="mb-1 block font-mono text-xs text-ink-soft">Or type any emoji</span>
              <input
                value={custom}
                maxLength={16}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (custom.trim()) pick(custom.trim());
                  }
                }}
                className="field py-1.5 text-lg"
              />
            </label>
            <button
              type="button"
              disabled={!custom.trim()}
              onClick={() => pick(custom.trim())}
              className="btn-outline py-1.5"
            >
              Use
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
