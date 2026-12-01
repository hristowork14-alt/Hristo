import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { requireSupabase } from './supabase';

interface AuthState {
  session: Session | null;
  loading: boolean;
  /** Error from a sign-in link (e.g. expired), read from the URL once. */
  linkError: string | null;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true, linkError: null });

function readLinkError(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  const error = params.get('error_description') ?? params.get('error');
  if (error) history.replaceState(null, '', window.location.pathname);
  return error;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({ session: null, loading: true, linkError: readLinkError() }));

  useEffect(() => {
    const supabase = requireSupabase();
    supabase.auth.getSession().then(({ data }) => setState((s) => ({ ...s, session: data.session, loading: false })));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // After arriving from a sign-in link, remove the tokens from the address bar.
      if (event === 'SIGNED_IN' && window.location.hash.includes('access_token')) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      setState((s) => ({ ...s, session, loading: false }));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export async function sendMagicLink(email: string): Promise<void> {
  const { error } = await requireSupabase().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/`, shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  await requireSupabase().auth.signOut();
}
