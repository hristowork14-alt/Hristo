import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, createAccount } from './api';
import { requireSupabase } from './supabase';

interface AuthState {
  session: Session | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    const supabase = requireSupabase();
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Error codes the login screen knows how to explain. */
export type AuthErrorCode = 'wrong_credentials' | 'email_taken' | 'invalid_email' | 'invalid_password' | 'rate_limited' | 'failed';

export class AuthError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code);
  }
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (!error) return;
  if (error.code === 'invalid_credentials' || error.status === 400) throw new AuthError('wrong_credentials');
  if (error.status === 429) throw new AuthError('rate_limited');
  throw new AuthError('failed');
}

/** Creates an already-confirmed account (no email is sent), then signs in. */
export async function signUpWithPassword(email: string, password: string): Promise<void> {
  try {
    await createAccount(email, password);
  } catch (error) {
    const code = error instanceof ApiError ? error.code : '';
    const known: AuthErrorCode[] = ['email_taken', 'invalid_email', 'invalid_password', 'rate_limited'];
    throw new AuthError(known.includes(code as AuthErrorCode) ? (code as AuthErrorCode) : 'failed');
  }
  await signInWithPassword(email, password);
}

export async function signOut(): Promise<void> {
  await requireSupabase().auth.signOut();
}
