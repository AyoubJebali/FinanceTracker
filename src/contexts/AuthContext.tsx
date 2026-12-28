import { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { useStore } from '../store/useStore';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  configured: boolean;
  /** True after opening a password reset link, until a new password is saved. */
  recovering: boolean;
  finishRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [recovering, setRecovering] = useState(false);
  const initialize = useStore((s) => s.initialize);
  const resetForSignOut = useStore((s) => s.resetForSignOut);

  useEffect(() => {
    if (!supabaseConfigured) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) void initialize(u.id).finally(() => setLoading(false));
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      const u = session?.user ?? null;
      setUser(u);
      if (u) void initialize(u.id);
      else resetForSignOut();
    });

    return () => subscription.unsubscribe();
  }, [initialize, resetForSignOut]);

  const signOut = async () => { await supabase.auth.signOut(); };

  const finishRecovery = () => setRecovering(false);

  return (
    <AuthContext.Provider value={{ user, loading, configured: supabaseConfigured, recovering, finishRecovery, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

// Co-located with the provider on purpose: consumers and tests import useAuth from this module.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
