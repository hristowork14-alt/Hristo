import type { Day } from './dates';

export interface Habit {
  id: string;
  name: string;
  icon: string;
  position: number;
  created_at: string;
}

export interface Check {
  habit_id: string;
  day: Day;
}

export interface User {
  id: string;
  email: string;
}

export const DEFAULT_HABITS: readonly { name: string; icon: string }[] = [
  { name: 'No junk food', icon: '🚫🍔' },
  { name: 'Sleep 8h+', icon: '🛏️' },
  { name: 'No short-form content', icon: '🚫🎬' },
  { name: 'No phone before 12pm and 1 hour before bed', icon: '📵' },
  { name: '15 min creativity block', icon: '🎨' },
];

/** Everything the UI needs from the server. Supabase in production, localStorage in demo mode. */
export interface Backend {
  readonly isDemo: boolean;
  getUser(): Promise<User | null>;
  onAuthChange(callback: (user: User | null) => void): () => void;
  signUp(email: string, password: string): Promise<{ needsEmailConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;

  listHabits(): Promise<Habit[]>;
  listChecks(): Promise<Check[]>;
  addHabit(name: string, icon: string, position: number): Promise<Habit>;
  updateHabit(id: string, changes: { name: string; icon: string }): Promise<void>;
  deleteHabit(id: string): Promise<void>;
  setCheck(habitId: string, day: Day, done: boolean): Promise<void>;
}
