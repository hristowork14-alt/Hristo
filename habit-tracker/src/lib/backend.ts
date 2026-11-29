import type { Day } from './dates';

export interface Habit {
  id: string;
  name: string;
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

export const DEFAULT_HABITS = [
  'No junk food',
  'Sleep 8h+',
  'No short-form content',
  'No phone before 12pm and 1 hour before bed',
  '15 min creativity block',
] as const;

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
  addHabit(name: string, position: number): Promise<Habit>;
  renameHabit(id: string, name: string): Promise<void>;
  deleteHabit(id: string): Promise<void>;
  setCheck(habitId: string, day: Day, done: boolean): Promise<void>;
}
