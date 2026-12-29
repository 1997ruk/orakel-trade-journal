import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isAuthRetryableFetchError, type AuthError, type User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { linkOrigin } from '@/lib/nativeApp';
import { deleteMyAccount } from '@/services/account';
import { forgetCachedAccess } from '@/services/billing';
import { eraseLocalData, purgeLocalData } from '@/services/indexedDB';
import { fullSync } from '@/services/syncService';

export type AuthUser = Pick<User, 'id' | 'email'>;

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  /** The displayed local account also has a usable server session. */
  sessionReady: boolean;
  signUp: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  /** Sends the e-mail that confirms the address once more. */
  resendConfirmation: (email: string) => Promise<{ error: AuthError | null }>;
  /** Signs out and clears this device. `unsynced` changes could not be sent and were kept. */
  signOut: () => Promise<{ unsynced: number }>;
  /** Deletes the account and all its data, here and on the server. Throws if it is refused. */
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Last account signed in on this device, so the journal opens without a network even when
// the session has expired. It gives access to local data only: the server still needs a session.
const LAST_USER_KEY = 'orakel:last-user';
const SLOW_NETWORK_MS = 3000;
const LAST_SYNC_MS = 5000;

function readLastUser(): AuthUser | null {
  try {
    const stored = JSON.parse(localStorage.getItem(LAST_USER_KEY) ?? 'null');
    return typeof stored?.id === 'string' ? stored : null;
  } catch {
    return null;
  }
}

/** Supabase keeps the session when it cannot reach the server to end it. */
function forgetStoredSession() {
  Object.keys(localStorage)
    .filter(key => key.startsWith('sb-') && key.includes('-auth-token'))
    .forEach(key => localStorage.removeItem(key));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);

  const showUser = useCallback((next: AuthUser | null) => {
    // Keep the same object for the same account: a renewed token must not restart the sync
    setUser(prev => (prev?.id === next?.id && prev?.email === next?.email ? prev : next));
    setLoading(false);
  }, []);

  const setAccount = useCallback((next: AuthUser | null) => {
    if (next) localStorage.setItem(LAST_USER_KEY, JSON.stringify({ id: next.id, email: next.email }));
    else localStorage.removeItem(LAST_USER_KEY);
    showUser(next && { id: next.id, email: next.email });
  }, [showUser]);

  useEffect(() => {
    let settled = false;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Also null when an expired session cannot be renewed offline: getSession() tells them apart
      if (event === 'INITIAL_SESSION') return;
      settled = true;
      setSessionReady(!!session);
      setAccount(session?.user ?? null);
    });

    supabase.auth.getSession().then(
      ({ data: { session }, error }) => {
        if (settled) return;
        settled = true;
        setSessionReady(!!session && !error);
        if (!session && isAuthRetryableFetchError(error)) showUser(readLastUser());
        else setAccount(session?.user ?? null);
      },
      () => { if (!settled) showUser(readLastUser()); },
    );

    // Renewing an expired session is retried for up to 30 s: do not wait that long for local data
    const timer = setTimeout(() => {
      const lastUser = readLastUser();
      if (!settled && lastUser) showUser(lastUser);
    }, navigator.onLine ? SLOW_NETWORK_MS : 0);

    return () => {
      settled = true;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [setAccount, showUser]);

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${linkOrigin()}/login` },
    });
    return { error };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${linkOrigin()}/reset-password`,
    });
    return { error };
  }, []);

  const resendConfirmation = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${linkOrigin()}/login` } });
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    // Last chance to send what is waiting, without holding the user back on a bad network
    if (user) await Promise.race([fullSync(user.id), new Promise(r => setTimeout(r, LAST_SYNC_MS))]);

    const revoked = navigator.onLine && !(await supabase.auth.signOut()).error;
    if (!revoked) forgetStoredSession();
    const unsynced = user ? await purgeLocalData(user.id) : 0;
    forgetCachedAccess();
    setSessionReady(false);
    setAccount(null);
    return { unsynced };
  }, [user, setAccount]);

  const deleteAccount = useCallback(async () => {
    if (!user) return;
    await deleteMyAccount(user.id);
    await eraseLocalData(user.id);
    forgetCachedAccess();
    await supabase.auth.signOut({ scope: 'local' });
    forgetStoredSession();
    setSessionReady(false);
    setAccount(null);
  }, [user, setAccount]);

  const value = useMemo(
    () => ({ user, loading, sessionReady, signUp, signIn, resetPassword, resendConfirmation, signOut, deleteAccount }),
    [user, loading, sessionReady, signUp, signIn, resetPassword, resendConfirmation, signOut, deleteAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
