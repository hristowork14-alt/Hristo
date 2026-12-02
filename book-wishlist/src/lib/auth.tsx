import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, getMe, logIn, logOut, signUp, type User } from './api';

interface AuthState {
  user: User | null;
  loading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUpWithPassword: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Error codes the login screen knows how to explain. */
export type AuthErrorCode = 'wrong_credentials' | 'email_taken' | 'invalid_email' | 'invalid_password' | 'rate_limited' | 'failed';

export class AuthError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code);
  }
}

const known: AuthErrorCode[] = ['wrong_credentials', 'email_taken', 'invalid_email', 'invalid_password', 'rate_limited'];
const toAuthError = (error: unknown) =>
  new AuthError(error instanceof ApiError && known.includes(error.code as AuthErrorCode) ? (error.code as AuthErrorCode) : 'failed');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Who is signed in? (The session itself is an httpOnly cookie the browser sends automatically.)
  useEffect(() => {
    let cancelled = false;
    getMe()
      .then((u) => !cancelled && setUser(u))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    try {
      setUser(await logIn(email.trim().toLowerCase(), password));
    } catch (error) {
      throw toAuthError(error);
    }
  }, []);

  const signUpWithPassword = useCallback(async (email: string, password: string) => {
    try {
      setUser(await signUp(email.trim().toLowerCase(), password));
    } catch (error) {
      throw toAuthError(error);
    }
  }, []);

  const signOut = useCallback(async () => {
    setUser(null);
    await logOut().catch(() => undefined);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signInWithPassword, signUpWithPassword, signOut }),
    [user, loading, signInWithPassword, signUpWithPassword, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
