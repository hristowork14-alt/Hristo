import { createClient } from '@neon/neon-js/supabase';
import type { Backend, Check, Habit, User } from './backend';

const PAGE = 1000; // The Data API (PostgREST) returns at most 1000 rows per request by default.

function toUser(u: { id: string; email?: string | null } | null | undefined): User | null {
  return u ? { id: u.id, email: u.email ?? '' } : null;
}

/** Neon Managed Better Auth + Data API, through Neon's Supabase-compatible client. */
export function createNeonBackend(baseUrl: string): Backend {
  const db = createClient(baseUrl);

  // The adapter's onAuthStateChange doesn't always fire after sign-in/sign-out from this
  // tab, so after each of those the backend re-reads the session and tells the app itself.
  const listeners = new Set<(user: User | null) => void>();
  const announce = async () => {
    ready = null; // a new login needs a fresh warm-up
    const { data } = await db.auth.getSession();
    const user = toUser(data.session?.user);
    listeners.forEach((l) => l(user));
  };

  const pending = new Map<string, Promise<void>>();

  // Right after login (especially while the database wakes from idle), the first Data API
  // requests can arrive without the user's identity and get refused or see no rows. Every
  // read waits for one successful call to ensure_default_habits() first. That call raises
  // when it can't see the user, so success proves the login is in effect; it also gives a
  // new account its 5 default habits, once.
  let ready: Promise<void> | null = null;
  const whenReady = () =>
    (ready ??= (async () => {
      for (let attempt = 1; ; attempt++) {
        const { error } = await db.rpc('ensure_default_habits');
        if (!error) return;
        if (attempt === 5) throw new Error(error.message);
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    })().catch((err: unknown) => {
      ready = null; // let the next load (e.g. the Reload button) try again
      throw err;
    }));

  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  return {
    isDemo: false,

    async getUser() {
      const { data } = await db.auth.getSession();
      return toUser(data.session?.user);
    },

    onAuthChange(callback) {
      listeners.add(callback);
      const { data } = db.auth.onAuthStateChange((_event, session) => {
        ready = null;
        callback(toUser(session?.user));
      });
      return () => {
        listeners.delete(callback);
        data.subscription.unsubscribe();
      };
    },

    async signUp(email, password) {
      const { data, error } = await db.auth.signUp({ email, password });
      fail(error);
      await announce();
      // If email verification is ever switched on, sign-up returns a user but no session.
      return { needsEmailConfirmation: !data.session };
    },

    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      fail(error);
      await announce();
    },

    async signOut() {
      const { error } = await db.auth.signOut();
      fail(error);
      await announce();
    },

    async listHabits() {
      await whenReady();
      const { data, error } = await db
        .from('habits')
        .select('id, name, icon, position, created_at')
        .order('position')
        .order('created_at');
      fail(error);
      return (data ?? []) as Habit[];
    },

    async listChecks() {
      await whenReady();
      const all: Check[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db
          .from('habit_checks')
          .select('habit_id, day')
          .order('day', { ascending: false })
          .order('habit_id')
          .range(from, from + PAGE - 1);
        fail(error);
        all.push(...((data ?? []) as Check[]));
        if (!data || data.length < PAGE) return all;
      }
    },

    async addHabit(name, icon, position) {
      const { data, error } = await db
        .from('habits')
        .insert({ name, icon, position })
        .select('id, name, icon, position, created_at')
        .single();
      fail(error);
      return data as Habit;
    },

    async updateHabit(id, { name, icon }) {
      const { error } = await db.from('habits').update({ name, icon }).eq('id', id);
      fail(error);
    },

    async deleteHabit(id) {
      const { error } = await db.from('habits').delete().eq('id', id);
      fail(error);
    },

    setCheck(habitId, day, done) {
      // Writes for the same habit + day go out one after another, so a quick
      // untick → re-tick can't arrive out of order and leave the wrong state saved.
      const key = `${habitId}|${day}`;
      const write = async () => {
        const { error } = done
          ? await db
              .from('habit_checks')
              .upsert({ habit_id: habitId, day }, { onConflict: 'habit_id,day', ignoreDuplicates: true })
          : await db.from('habit_checks').delete().eq('habit_id', habitId).eq('day', day);
        fail(error);
      };
      const run = (pending.get(key) ?? Promise.resolve()).catch(() => {}).then(write);
      pending.set(key, run);
      void run.finally(() => {
        if (pending.get(key) === run) pending.delete(key);
      }).catch(() => {});
      return run;
    },
  };
}
