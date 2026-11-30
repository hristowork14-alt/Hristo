import { createClient, type User as SbUser } from '@supabase/supabase-js';
import type { Backend, Check, Habit, User } from './backend';

const PAGE = 1000; // PostgREST returns at most 1000 rows per request by default.

function toUser(u: SbUser | null | undefined): User | null {
  return u ? { id: u.id, email: u.email ?? '' } : null;
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });

  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  return {
    isDemo: false,

    async getUser() {
      const { data } = await sb.auth.getSession();
      return toUser(data.session?.user);
    },

    onAuthChange(callback) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => callback(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },

    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      fail(error);
      // With "Confirm email" on, Supabase returns a user but no session.
      return { needsEmailConfirmation: !data.session };
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      fail(error);
    },

    async signOut() {
      const { error } = await sb.auth.signOut();
      fail(error);
    },

    async listHabits() {
      const { data, error } = await sb
        .from('habits')
        .select('id, name, icon, position, created_at')
        .order('position')
        .order('created_at');
      fail(error);
      return (data ?? []) as Habit[];
    },

    async listChecks() {
      const all: Check[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await sb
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
      const { data, error } = await sb
        .from('habits')
        .insert({ name, icon, position })
        .select('id, name, icon, position, created_at')
        .single();
      fail(error);
      return data as Habit;
    },

    async updateHabit(id, { name, icon }) {
      const { error } = await sb.from('habits').update({ name, icon }).eq('id', id);
      fail(error);
    },

    async deleteHabit(id) {
      const { error } = await sb.from('habits').delete().eq('id', id);
      fail(error);
    },

    async setCheck(habitId, day, done) {
      const { error } = done
        ? await sb
            .from('habit_checks')
            .upsert({ habit_id: habitId, day }, { onConflict: 'habit_id,day', ignoreDuplicates: true })
        : await sb.from('habit_checks').delete().eq('habit_id', habitId).eq('day', day);
      fail(error);
    },
  };
}
