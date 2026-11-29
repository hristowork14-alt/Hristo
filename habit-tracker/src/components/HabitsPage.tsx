import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Backend, Habit, User } from '../lib/backend';
import { addDays, formatDay, today, type Day } from '../lib/dates';
import { currentStreak } from '../lib/streak';
import { HabitRow } from './HabitRow';

type DoneMap = Map<string, Set<Day>>;

/** Keeps "today" correct if the tab stays open past midnight. */
function useToday(): Day {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const tick = () => setDay(today());
    const id = window.setInterval(tick, 30_000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return day;
}

export function HabitsPage({ backend, user }: { backend: Backend; user: User }) {
  const todayDay = useToday();
  const [viewDay, setViewDay] = useState<Day>(todayDay);
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [done, setDone] = useState<DoneMap>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  // When the date rolls over while viewing "today", follow it.
  const [prevToday, setPrevToday] = useState(todayDay);
  if (prevToday !== todayDay) {
    setPrevToday(todayDay);
    if (viewDay === prevToday) setViewDay(todayDay);
  }

  const load = useCallback(async () => {
    try {
      const [h, c] = await Promise.all([backend.listHabits(), backend.listChecks()]);
      const map: DoneMap = new Map();
      for (const check of c) {
        let set = map.get(check.habit_id);
        if (!set) map.set(check.habit_id, (set = new Set()));
        set.add(check.day);
      }
      setHabits(h);
      setDone(map);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your habits.');
    }
  }, [backend]);

  useEffect(() => {
    void load();
  }, [load]);

  const report = (err: unknown) => setError(err instanceof Error ? err.message : 'Something went wrong.');

  function applyCheck(habitId: string, day: Day, value: boolean) {
    setDone((prev) => {
      const next = new Map(prev);
      const set = new Set(next.get(habitId) ?? []);
      if (value) set.add(day);
      else set.delete(day);
      next.set(habitId, set);
      return next;
    });
  }

  async function toggle(habitId: string) {
    const day = viewDay;
    const value = !done.get(habitId)?.has(day);
    applyCheck(habitId, day, value); // optimistic: streak updates instantly
    try {
      await backend.setCheck(habitId, day, value);
    } catch (err) {
      applyCheck(habitId, day, !value);
      report(err);
    }
  }

  async function addHabit(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !habits) return;
    setAdding(true);
    try {
      const position = habits.reduce((max, h) => Math.max(max, h.position), -1) + 1;
      const habit = await backend.addHabit(name, position);
      setHabits([...habits, habit]);
      setNewName('');
      setError(null);
    } catch (err) {
      report(err);
    } finally {
      setAdding(false);
    }
  }

  async function rename(id: string, name: string) {
    try {
      await backend.renameHabit(id, name);
      setHabits((prev) => prev?.map((h) => (h.id === id ? { ...h, name } : h)) ?? prev);
      setError(null);
    } catch (err) {
      report(err);
      throw err;
    }
  }

  async function remove(id: string) {
    try {
      await backend.deleteHabit(id);
      setHabits((prev) => prev?.filter((h) => h.id !== id) ?? prev);
      setDone((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
      setError(null);
    } catch (err) {
      report(err);
    }
  }

  const streaks = useMemo(() => {
    const result = new Map<string, number>();
    for (const h of habits ?? []) result.set(h.id, currentStreak(done.get(h.id) ?? new Set(), todayDay));
    return result;
  }, [habits, done, todayDay]);

  const isToday = viewDay === todayDay;
  const doneCount = habits?.filter((h) => done.get(h.id)?.has(viewDay)).length ?? 0;
  const dayLabel = isToday ? 'Today' : viewDay === addDays(todayDay, -1) ? 'Yesterday' : formatDay(viewDay);

  return (
    <main className="mx-auto max-w-xl px-4 pb-16 pt-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Daily Habits</h1>
        <div className="flex min-w-0 items-center gap-3 text-sm">
          <span className="truncate text-muted" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="btn-ghost shrink-0" onClick={() => void backend.signOut()}>
            Log out
          </button>
        </div>
      </header>

      <nav className="mt-6 flex items-center justify-between gap-2" aria-label="Choose day">
        <button
          type="button"
          className="icon-btn size-10"
          aria-label="Previous day"
          onClick={() => setViewDay(addDays(viewDay, -1))}
        >
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12.5 4.5L7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="text-center">
          <h2 className="text-2xl font-semibold tracking-tight">{dayLabel}</h2>
          <p className="text-sm text-muted">{formatDay(viewDay)}</p>
        </div>
        <button
          type="button"
          className="icon-btn size-10 disabled:invisible"
          aria-label="Next day"
          disabled={isToday}
          onClick={() => setViewDay(addDays(viewDay, 1))}
        >
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M7.5 4.5L13 10l-5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </nav>

      {!isToday && (
        <p className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-muted">
          You're editing a past day. Streaks are always counted up to today.
          <button type="button" className="font-medium text-accent hover:underline" onClick={() => setViewDay(todayDay)}>
            Back to today
          </button>
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger">
          {error}{' '}
          <button type="button" className="underline" onClick={() => void load()}>
            Reload
          </button>
        </p>
      )}

      {habits === null ? (
        !error && <p className="mt-10 text-center text-muted">Loading your habits…</p>
      ) : (
        <>
          <div className="mt-6 flex items-baseline justify-between text-sm text-muted">
            <span>
              {doneCount} of {habits.length} done
            </span>
            <span>Streak</span>
          </div>
          {habits.length > 0 && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted-soft" aria-hidden="true">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${(doneCount / habits.length) * 100}%` }}
              />
            </div>
          )}

          {habits.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed border-line-strong p-6 text-center text-muted">
              No habits yet. Add your first one below.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {habits.map((h) => (
                <HabitRow
                  key={h.id}
                  habit={h}
                  done={done.get(h.id)?.has(viewDay) ?? false}
                  streak={streaks.get(h.id) ?? 0}
                  onToggle={() => void toggle(h.id)}
                  onRename={(name) => rename(h.id, name)}
                  onDelete={() => remove(h.id)}
                />
              ))}
            </ul>
          )}

          <form onSubmit={addHabit} className="mt-6 flex gap-2">
            <label htmlFor="new-habit" className="sr-only">
              New habit name
            </label>
            <input
              id="new-habit"
              placeholder="Add a new habit…"
              maxLength={100}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="field min-w-0 flex-1"
            />
            <button type="submit" disabled={adding || !newName.trim()} className="btn-primary shrink-0">
              Add habit
            </button>
          </form>
        </>
      )}
    </main>
  );
}
