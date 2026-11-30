import { suggestIcon } from './icons';
import { DEFAULT_HABITS, type Backend, type Check, type Habit, type User } from './backend';

/**
 * Demo mode: accounts and habits live in this browser's localStorage only.
 * Mirrors the Supabase behaviour (defaults seeded once at sign-up, per-user data)
 * so the app can be tried without any keys. Not for real use.
 */
interface DemoAccount {
  id: string;
  email: string;
  password: string;
  habits: Habit[];
  checks: Check[];
}

interface DemoDb {
  accounts: Record<string, DemoAccount>; // keyed by lower-case email
  currentEmail: string | null;
}

const KEY = 'habit-tracker-demo-v1';

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DemoDb;
      // Demo data saved before icons existed: give each habit a suggested icon.
      for (const acc of Object.values(db.accounts))
        for (const h of acc.habits) h.icon ??= suggestIcon(h.name);
      return db;
    }
  } catch {
    /* fall through */
  }
  return { accounts: {}, currentEmail: null };
}

function save(db: DemoDb) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function createDemoBackend(): Backend {
  const listeners = new Set<(u: User | null) => void>();
  const emit = (u: User | null) => listeners.forEach((l) => l(u));

  const current = (db: DemoDb): DemoAccount => {
    const acc = db.currentEmail ? db.accounts[db.currentEmail] : undefined;
    if (!acc) throw new Error('Not signed in');
    return acc;
  };

  const mutate = async <T>(fn: (acc: DemoAccount) => T): Promise<T> => {
    const db = load();
    const result = fn(current(db));
    save(db);
    return result;
  };

  return {
    isDemo: true,

    async getUser() {
      const db = load();
      const acc = db.currentEmail ? db.accounts[db.currentEmail] : undefined;
      return acc ? { id: acc.id, email: acc.email } : null;
    },

    onAuthChange(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },

    async signUp(email, password) {
      const db = load();
      const k = email.trim().toLowerCase();
      if (db.accounts[k]) throw new Error('User already registered');
      if (password.length < 6) throw new Error('Password should be at least 6 characters.');
      const now = new Date().toISOString();
      const acc: DemoAccount = {
        id: crypto.randomUUID(),
        email: email.trim(),
        password,
        habits: DEFAULT_HABITS.map(({ name, icon }, position) => ({
          id: crypto.randomUUID(),
          name,
          icon,
          position,
          created_at: now,
        })),
        checks: [],
      };
      db.accounts[k] = acc;
      db.currentEmail = k;
      save(db);
      emit({ id: acc.id, email: acc.email });
      return { needsEmailConfirmation: false };
    },

    async signIn(email, password) {
      const db = load();
      const k = email.trim().toLowerCase();
      const acc = db.accounts[k];
      if (!acc || acc.password !== password) throw new Error('Invalid login credentials');
      db.currentEmail = k;
      save(db);
      emit({ id: acc.id, email: acc.email });
    },

    async signOut() {
      const db = load();
      db.currentEmail = null;
      save(db);
      emit(null);
    },

    listHabits: () => mutate((acc) => [...acc.habits].sort((a, b) => a.position - b.position)),
    listChecks: () => mutate((acc) => [...acc.checks]),

    addHabit: (name, icon, position) =>
      mutate((acc) => {
        const habit: Habit = { id: crypto.randomUUID(), name, icon, position, created_at: new Date().toISOString() };
        acc.habits.push(habit);
        return habit;
      }),

    updateHabit: (id, { name, icon }) =>
      mutate((acc) => {
        const h = acc.habits.find((x) => x.id === id);
        if (h) Object.assign(h, { name, icon });
      }),

    deleteHabit: (id) =>
      mutate((acc) => {
        acc.habits = acc.habits.filter((h) => h.id !== id);
        acc.checks = acc.checks.filter((c) => c.habit_id !== id);
      }),

    setCheck: (habitId, day, done) =>
      mutate((acc) => {
        acc.checks = acc.checks.filter((c) => !(c.habit_id === habitId && c.day === day));
        if (done) acc.checks.push({ habit_id: habitId, day });
      }),
  };
}
