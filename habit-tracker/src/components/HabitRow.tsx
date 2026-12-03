import { useState, type FormEvent } from 'react';
import type { Habit } from '../lib/backend';
import { IconPicker } from './IconPicker';
import { Sticker } from './Sticker';

interface Props {
  habit: Habit;
  done: boolean;
  streak: number;
  /** Longest streak ever for this habit. */
  best: number;
  onToggle: () => void;
  onUpdate: (changes: { name: string; icon: string }) => Promise<void>;
  onDelete: () => Promise<void>;
}

export function HabitRow({ habit, done, streak, best, onToggle, onUpdate, onDelete }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm-delete'>('view');
  const [draft, setDraft] = useState(habit.name);
  const [icon, setIcon] = useState(habit.icon);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    if (name === habit.name && icon === habit.icon) {
      setMode('view');
      return;
    }
    setBusy(true);
    try {
      await onUpdate({ name, icon });
      setMode('view');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await onDelete();
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'edit') {
    return (
      <li className="border-[1.5px] border-ink bg-paper-deep p-3 shadow-[3px_3px_0_var(--color-pink)]">
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          <IconPicker value={icon} onChange={setIcon} seed={habit.id} />
          <label className="sr-only" htmlFor={`rename-${habit.id}`}>
            Rename habit
          </label>
          <input
            id={`rename-${habit.id}`}
            autoFocus
            maxLength={100}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setMode('view')}
            className="field min-w-0 flex-1 basis-40"
          />
          <div className="ml-auto flex gap-2">
            <button type="submit" disabled={busy || !draft.trim()} className="btn-ink">
              Save
            </button>
            <button type="button" onClick={() => setMode('view')} className="btn-outline">
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  if (mode === 'confirm-delete') {
    return (
      <li className="flex items-start gap-3 border-[1.5px] border-dashed border-ink bg-paper-deep p-3">
        <Sticker icon={habit.icon} seed={habit.id} size="sm" className="opacity-60 grayscale" />
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            Delete <strong>“{habit.name}”</strong>? Its check-in history and streak will be removed.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} onClick={confirmDelete} className="btn-danger">
              Delete
            </button>
            <button type="button" onClick={() => setMode('view')} className="btn-outline">
              Cancel
            </button>
          </div>
        </div>
      </li>
    );
  }

  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const onRecord = streak > 0 && streak === best;
  const streakLabel =
    `Current streak: ${days(streak)}.` +
    (best > 0 ? ` Longest streak: ${days(best)}${onRecord ? ', a personal record' : ''}.` : '');

  return (
    <li
      className={`relative flex items-center gap-2.5 border-[1.5px] border-ink p-2.5 pr-1.5 sm:gap-3 ${
        done ? 'halftone-pink bg-paper' : 'bg-paper'
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${habit.name}: ${done ? 'done' : 'not done'}`}
        onClick={onToggle}
        className="relative grid size-8 shrink-0 place-items-center border-2 border-ink bg-sticker hover:bg-paper-deep"
        style={{ transform: 'rotate(-2deg)' }}
      >
        {done && (
          <svg
            viewBox="0 0 40 40"
            className="stamp-in pointer-events-none absolute -inset-1.5 size-11 text-pink"
            style={{ ['--r' as string]: '-10deg' }}
            aria-hidden="true"
          >
            <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="70 4 20 6" />
            <path d="M12 20.5l5.5 5.5L29 14" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="square" />
          </svg>
        )}
      </button>

      <button type="button" onClick={onToggle} tabIndex={-1} aria-hidden="true" className="shrink-0">
        <Sticker icon={habit.icon} seed={habit.id} size="md" className={done ? '' : 'opacity-90'} />
      </button>

      <button type="button" onClick={onToggle} tabIndex={-1} aria-hidden="true" className="min-w-0 flex-1 py-1 text-left">
        <span
          className={`block font-sans leading-snug break-words ${done ? 'font-bold' : ''}`}
          data-testid="habit-name"
        >
          {habit.name}
        </span>
      </button>

      <span className="flex shrink-0 flex-col items-end" title={streakLabel} aria-label={streakLabel} role="img">
        <span
          className={`flex items-center gap-0.5 font-mono text-lg leading-none font-bold tabular-nums ${
            streak > 0 ? 'text-ink' : 'text-ink-soft'
          }`}
        >
          <svg viewBox="0 0 20 20" className={`size-4 ${streak > 0 ? 'text-pink' : ''}`} fill="currentColor" aria-hidden="true">
            <path d="M10.6 1.8c.3 2.6-1 4.1-2.3 5.6C7 8.9 5.5 10.5 5.5 13a4.5 4.5 0 009 0c0-1.6-.6-2.8-1.3-3.8-.2 1.2-.8 2-1.7 2.4.6-3.6-.4-7-.9-9.8z" />
          </svg>
          <span data-testid="streak">{streak}</span>
        </span>
        {best > 0 &&
          (onRecord ? (
            <span
              className="mt-1 -rotate-3 border border-pink px-1 font-mono text-[0.65rem] leading-tight font-bold text-pink uppercase"
              data-testid="best"
              data-best={best}
            >
              record
            </span>
          ) : (
            <span className="mt-1 font-mono text-[0.7rem] leading-tight text-ink-soft tabular-nums" data-testid="best" data-best={best}>
              best {best}
            </span>
          ))}
      </span>

      <div className="flex shrink-0">
        <button
          type="button"
          onClick={() => {
            setDraft(habit.name);
            setIcon(habit.icon);
            setMode('edit');
          }}
          className="icon-btn size-8"
          aria-label={`Edit ${habit.name}`}
          title="Edit"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5z" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setMode('confirm-delete')}
          className="icon-btn size-8 hover:text-pink"
          aria-label={`Delete ${habit.name}`}
          title="Delete"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </li>
  );
}
