import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Backend, Habit, User } from '../lib/backend';
import { addDays, formatDay, today, type Day } from '../lib/dates';
import { suggestIcon } from '../lib/icons';
import { currentStreak, longestStreak } from '../lib/streak';
import { HabitRow } from './HabitRow';
import { IconPicker } from './IconPicker';
import { Sticker } from './Sticker';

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
  const [newIcon, setNewIcon] = useState<string | null>(null); // null = follow the suggestion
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

  const addIcon = newIcon ?? suggestIcon(newName);

  async function addHabit(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !habits) return;
    setAdding(true);
    try {
      const position = habits.reduce((max, h) => Math.max(max, h.position), -1) + 1;
      const habit = await backend.addHabit(name, addIcon, position);
      setHabits([...habits, habit]);
      setNewName('');
      setNewIcon(null);
      setError(null);
    } catch (err) {
      report(err);
    } finally {
      setAdding(false);
    }
  }

  async function update(id: string, changes: { name: string; icon: string }) {
    try {
      await backend.updateHabit(id, changes);
      setHabits((prev) => prev?.map((h) => (h.id === id ? { ...h, ...changes } : h)) ?? prev);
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
    const result = new Map<string, { current: number; best: number }>();
    for (const h of habits ?? []) {
      const days = done.get(h.id) ?? new Set<Day>();
      result.set(h.id, { current: currentStreak(days, todayDay), best: longestStreak(days) });
    }
    return result;
  }, [habits, done, todayDay]);

  const isToday = viewDay === todayDay;
  const doneCount = habits?.filter((h) => done.get(h.id)?.has(viewDay)).length ?? 0;
  const dayLabel = isToday ? 'Today' : viewDay === addDays(todayDay, -1) ? 'Yesterday' : formatDay(viewDay);

  return (
    <main className="mx-auto max-w-xl px-4 pb-20">
      <header className="relative flex items-center justify-between gap-3 pt-6 pb-2">
        <span className="tape -top-1 left-2 w-24 -rotate-6" />
        <h1 className="relative font-serif text-2xl font-bold italic">Daily Habits</h1>
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="truncate font-mono text-xs text-ink-soft" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="btn-outline shrink-0 px-2.5 py-1 text-sm" onClick={() => void backend.signOut()}>
            Log out
          </button>
        </div>
      </header>

      <section className="halftone relative mt-4 border-y-[1.5px] border-ink px-1 py-5">
        <nav className="flex items-center justify-between gap-2" aria-label="Choose day">
          <button type="button" className="icon-btn size-10 text-ink" aria-label="Previous day" onClick={() => setViewDay(addDays(viewDay, -1))}>
            <svg viewBox="0 0 20 20" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M12.5 4.5L7 10l5.5 5.5" strokeLinecap="square" />
            </svg>
          </button>
          <div className="min-w-0 text-center">
            <h2 className="riso font-serif text-5xl leading-none font-bold tracking-tight break-words sm:text-6xl">{dayLabel}</h2>
            <p className="mt-2 font-mono text-sm">{formatDay(viewDay)}</p>
          </div>
          <button
            type="button"
            className="icon-btn size-10 text-ink disabled:invisible"
            aria-label="Next day"
            disabled={isToday}
            onClick={() => setViewDay(addDays(viewDay, 1))}
          >
            <svg viewBox="0 0 20 20" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M7.5 4.5L13 10l-5.5 5.5" strokeLinecap="square" />
            </svg>
          </button>
        </nav>

        {habits && habits.length > 0 && (
          <div aria-hidden="true" className="mt-5 flex flex-wrap justify-center gap-x-2 gap-y-3" data-testid="sticker-sheet">
            {habits.map((h) => {
              const isDone = done.get(h.id)?.has(viewDay) ?? false;
              return (
                <span key={h.id} className="relative" title={h.name} data-done={isDone}>
                  <Sticker
                    icon={h.icon}
                    seed={h.id}
                    size="sm"
                    className={isDone ? '' : 'border-dashed !shadow-none opacity-40 grayscale'}
                  />
                  {isDone && (
                    <svg viewBox="0 0 20 20" className="stamp-in absolute -right-1.5 -bottom-1.5 size-5 text-pink" style={{ ['--r' as string]: '12deg' }}>
                      <circle cx="10" cy="10" r="8.5" fill="currentColor" />
                      <path d="M6 10.3l2.7 2.7L14 7.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="square" />
                    </svg>
                  )}
                </span>
              );
            })}
          </div>
        )}
      </section>

      {!isToday && (
        <p className="mt-4 flex flex-wrap items-center justify-between gap-2 border-[1.5px] border-dashed border-ink px-3 py-2 text-sm">
          You're editing a past day. Streaks are always counted up to today.
          <button type="button" className="font-bold text-ink underline decoration-pink decoration-2 underline-offset-4" onClick={() => setViewDay(todayDay)}>
            Back to today
          </button>
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 border-[1.5px] border-ink bg-pink/15 px-3 py-2 text-sm">
          {error}{' '}
          <button type="button" className="font-bold underline" onClick={() => void load()}>
            Reload
          </button>
        </p>
      )}

      {habits === null ? (
        !error && <p className="mt-10 text-center font-mono text-ink-soft">Loading your habits…</p>
      ) : (
        <>
          <div className="mt-6 flex items-baseline justify-between font-mono text-sm">
            <span>
              <span className="text-lg font-bold">{doneCount}</span> of {habits.length} done
            </span>
            <span className="text-ink-soft">Streak</span>
          </div>
          {habits.length > 0 && (
            <div className="halftone mt-1.5 h-3 border-[1.5px] border-ink" aria-hidden="true">
              <div className="h-full bg-pink transition-[width] duration-150" style={{ width: `${(doneCount / habits.length) * 100}%` }} />
            </div>
          )}

          {habits.length === 0 ? (
            <p className="mt-6 border-[1.5px] border-dashed border-ink p-6 text-center">No habits yet. Add your first one below.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {habits.map((h) => (
                <HabitRow
                  key={h.id}
                  habit={h}
                  done={done.get(h.id)?.has(viewDay) ?? false}
                  streak={streaks.get(h.id)?.current ?? 0}
                  best={streaks.get(h.id)?.best ?? 0}
                  onToggle={() => void toggle(h.id)}
                  onUpdate={(changes) => update(h.id, changes)}
                  onDelete={() => remove(h.id)}
                />
              ))}
            </ul>
          )}

          <form onSubmit={addHabit} className="mt-8 flex items-center gap-2 border-t-[1.5px] border-dashed border-ink pt-5">
            <IconPicker value={addIcon} onChange={setNewIcon} seed={`new-${habits.length}`} />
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
            <button type="submit" disabled={adding || !newName.trim()} className="btn-ink shrink-0 px-3">
              Add habit
            </button>
          </form>
        </>
      )}
    </main>
  );
}
