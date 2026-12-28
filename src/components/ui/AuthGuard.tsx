import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function AuthGuard() {
  const { user, loading, configured, recovering } = useAuth();

  // If Supabase isn't configured, let the app run in local-only mode
  if (!configured) return <Outlet />;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  // Supabase falls back to the home page if the reset address isn't on its allow list
  if (recovering) return <Navigate to="/reset-password" replace />;

  return <Outlet />;
}
