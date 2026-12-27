import { NavLink } from 'react-router-dom';
import { Home, List, PieChart, Settings, TrendingUp } from 'lucide-react';

const links = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/transactions', label: 'Transactions', icon: List },
  { to: '/budgets', label: 'Budgets', icon: PieChart },
  { to: '/settings', label: 'Settings', icon: Settings },
];

/** Side menu on wide screens, bottom bar on phones. */
export function Sidebar() {
  return (
    <aside className="fixed inset-x-0 bottom-0 z-40 bg-slate-900 pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:pb-0">
      <div className="hidden md:flex items-center gap-3 px-5 py-6">
        <div className="w-8 h-8 bg-indigo-500 rounded-xl flex items-center justify-center shrink-0">
          <TrendingUp size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-bold text-white text-base tracking-tight">FinanceTracker</span>
      </div>
      <nav aria-label="Main" className="flex md:flex-col md:gap-1 md:px-3">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors md:flex-row md:gap-3 md:px-3 md:rounded-xl md:text-sm ${
                isActive ? 'text-white md:bg-indigo-600' : 'text-slate-400 hover:text-slate-100 md:hover:bg-slate-800'
              }`
            }
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
