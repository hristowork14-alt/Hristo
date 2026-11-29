import { useState, type FormEvent } from 'react';
import type { Habit } from '../lib/backend';

interface Props {
  habit: Habit;
  done: boolean;
  streak: number;
  onToggle: () => void;
  onRename: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

export function HabitRow({ habit, done, streak, onToggle, onRename, onDelete }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm-delete'>('view');
  const [draft, setDraft] = useState(habit.name);
  const [busy, setBusy] = useState(false);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (!name || name === habit.name) {
      setMode('view');
      return;
    }
    setBusy(true);
    try {
      await onRename(name);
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
      <li className="rounded-xl border border-accent bg-surface p-3">
        <form onSubmit={saveName} className="flex flex-wrap items-center gap-2">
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
            className="field min-w-0 flex-1"
          />
          <button type="submit" disabled={busy || !draft.trim()} className="btn-primary">
            Save
          </button>
          <button type="button" onClick={() => setMode('view')} className="btn-ghost">
            Cancel
          </button>
        </form>
      </li>
    );
  }

  if (mode === 'confirm-delete') {
    return (
      <li className="rounded-xl border border-danger/50 bg-surface p-3">
        <p className="text-sm">
          Delete <strong>“{habit.name}”</strong>? Its check-in history and streak will be removed.
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={confirmDelete} className="btn-danger">
            Delete
          </button>
          <button type="button" onClick={() => setMode('view')} className="btn-ghost">
            Cancel
          </button>
        </div>
      </li>
    );
  }

  return (
    <li
      className={`group flex items-center gap-3 rounded-xl border p-3 transition-colors ${
        done ? 'border-accent/40 bg-accent-soft' : 'border-line bg-surface'
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${habit.name}: ${done ? 'done' : 'not done'}`}
        onClick={onToggle}
        className={`grid size-8 shrink-0 place-items-center rounded-lg border-2 transition-colors ${
          done ? 'border-accent bg-accent text-white' : 'border-line-strong hover:border-accent'
        }`}
      >
        {done && (
          <svg viewBox="0 0 20 20" fill="none" className="size-5" aria-hidden="true">
            <path d="M5 10.5l3.2 3.2L15 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>

      <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left">
        <span className={`block break-words ${done ? 'text-fg' : ''}`}>{habit.name}</span>
      </button>

      <span
        className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold tabular-nums ${
          streak > 0 ? 'bg-flame-soft text-flame' : 'bg-muted-soft text-muted'
        }`}
        title={`Current streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}
        aria-label={`Current streak: ${streak} ${streak === 1 ? 'day' : 'days'}`}
        data-testid="streak"
      >
        <svg viewBox="0 0 20 20" className="size-4" fill="currentColor" aria-hidden="true">
          <path d="M10.6 1.8c.3 2.6-1 4.1-2.3 5.6C7 8.9 5.5 10.5 5.5 13a4.5 4.5 0 009 0c0-1.6-.6-2.8-1.3-3.8-.2 1.2-.8 2-1.7 2.4.6-3.6-.4-7-.9-9.8z" />
        </svg>
        {streak}
      </span>

      <div className="flex shrink-0 gap-0.5">
        <button
          type="button"
          onClick={() => {
            setDraft(habit.name);
            setMode('edit');
          }}
          className="icon-btn"
          aria-label={`Rename ${habit.name}`}
          title="Rename"
        >
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5z" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setMode('confirm-delete')}
          className="icon-btn hover:text-danger"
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
