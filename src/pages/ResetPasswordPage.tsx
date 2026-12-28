import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';

const MIN_LENGTH = 6;

/** Opened from the link in the password reset email, which signs the user in. */
export function ResetPasswordPage() {
  const { user, loading, finishRecovery } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`);
    setError('');
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) return setError(err.message);
    finishRecovery();
    navigate('/', { replace: true });
  }

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
        {loading ? (
          <Loader2 size={28} className="animate-spin text-indigo-500 mx-auto" aria-label="Loading" />
        ) : !user ? (
          <>
            <h1 className="text-lg font-bold text-gray-900 mb-2">This link doesn't work anymore</h1>
            <p className="text-sm text-gray-600 mb-5">Reset links expire and can only be used once.</p>
            <Link to="/auth" className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">Request a new one</Link>
          </>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <h1 className="text-lg font-bold text-gray-900 mb-1">Choose a new password</h1>
            <p className="text-sm text-gray-600 mb-5 truncate">For {user.email}</p>
            <label htmlFor="new-password" className="block text-sm font-medium text-gray-700 mb-1.5">New password</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
            />
            {error && <p role="alert" className="text-sm text-rose-700 mt-2">{error}</p>}
            <Button type="submit" disabled={saving} className="w-full justify-center mt-4">Save password</Button>
          </form>
        )}
      </div>
    </main>
  );
}
