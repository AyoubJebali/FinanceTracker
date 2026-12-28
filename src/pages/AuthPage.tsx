import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { TrendingUp, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Mode = 'login' | 'signup' | 'forgot';

export function AuthPage() {
  const { user, loading, recovering } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  if (loading) return <FullPageSpinner />;
  if (user) return <Navigate to={recovering ? '/reset-password' : '/'} replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) setError(err.message);
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) setError(err.message);
        else setEmailSent(true);
      } else {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) setError(err.message);
        else setEmailSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50';

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Brand */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200">
            <TrendingUp size={20} className="text-white" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">FinanceTracker</h1>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
          {emailSent ? (
            <div className="text-center">
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">✉️</span>
              </div>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Check your email</h2>
              <p className="text-sm text-gray-500">
                {mode === 'forgot'
                  // Doesn't confirm whether the account exists
                  ? <>If <strong>{email}</strong> has an account, a link to reset the password is on its way.</>
                  : <>We sent a confirmation link to <strong>{email}</strong>. Click the link to activate your account.</>}
              </p>
              <button
                onClick={() => { setEmailSent(false); setMode('login'); }}
                className="mt-5 text-sm text-indigo-600 hover:text-indigo-700 font-medium cursor-pointer"
              >
                Back to login
              </button>
            </div>
          ) : (
            <>
              {/* Mode tabs */}
              {mode === 'forgot' ? (
                <div className="mb-6">
                  <h2 className="text-lg font-bold text-gray-900 mb-1">Reset your password</h2>
                  <p className="text-sm text-gray-600">We'll email you a link to choose a new one.</p>
                </div>
              ) : (
              <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
                {(['login', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => { setMode(m); setError(''); }}
                    className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer capitalize ${
                      mode === m
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-600 hover:text-gray-800'
                    }`}
                  >
                    {m === 'login' ? 'Log in' : 'Sign up'}
                  </button>
                ))}
              </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5" htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    className={inputClass}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                {mode !== 'forgot' && <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5" htmlFor="password">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
                    minLength={6}
                  />
                </div>}

                {error && (
                  <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  {mode === 'login' ? 'Log in' : mode === 'forgot' ? 'Send link' : 'Create account'}
                </button>
                {mode !== 'signup' && (
                  <button
                    type="button"
                    onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setError(''); }}
                    className="block mx-auto text-sm text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                  >
                    {mode === 'login' ? 'Forgot your password?' : 'Back to login'}
                  </button>
                )}
              </form>
            </>
          )}
        </div>

        <p className="text-center text-xs text-gray-500 mt-6">
          Your data is synced securely with Supabase.
        </p>
      </div>
    </main>
  );
}

function FullPageSpinner() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <Loader2 size={28} className="animate-spin text-indigo-500" />
    </div>
  );
}
