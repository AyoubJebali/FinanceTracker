import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ArrowLeftRight, PieChart, Target, Settings, TrendingUp, BarChart2, Lightbulb, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PieChart },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/trends', label: 'Trends', icon: BarChart2 },
  { to: '/adviser', label: 'Adviser', icon: Lightbulb },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { user, signOut, configured } = useAuth();

  return (
    <aside className="w-64 min-h-screen bg-slate-900 flex flex-col shrink-0">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="w-8 h-8 bg-indigo-500 rounded-xl flex items-center justify-center shrink-0">
          <TrendingUp size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-bold text-white text-base tracking-tight">FinanceTracker</span>
      </div>

      <nav className="flex-1 px-3 py-2 flex flex-col gap-0.5">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`
            }
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mx-3 mb-4 space-y-2">
        {configured && user ? (
          <div className="px-4 py-3 bg-slate-800/60 rounded-xl border border-slate-700/50">
            <p className="text-xs font-medium text-slate-400 truncate">{user.email}</p>
            <button
              onClick={() => void signOut()}
              className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
            >
              <LogOut size={12} />
              Sign out
            </button>
          </div>
        ) : (
          <div className="px-4 py-3 bg-slate-800/60 rounded-xl border border-slate-700/50">
            <p className="text-xs font-medium text-slate-400">Stored locally in your browser</p>
            <p className="text-xs text-slate-500 mt-0.5">No sign-up · 100% private</p>
          </div>
        )}
      </div>
    </aside>
  );
}
