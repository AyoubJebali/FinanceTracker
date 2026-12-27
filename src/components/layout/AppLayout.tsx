import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useStore } from '../../store/useStore';

export function AppLayout() {
  const seedRecurringTransactions = useStore((s) => s.seedRecurringTransactions);
  const syncError = useStore((s) => s.syncError);
  const dismissSyncError = useStore((s) => s.dismissSyncError);
  const seeded = useRef(false);
  const [showQuotaBanner, setShowQuotaBanner] = useState(false);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    seedRecurringTransactions();
  }, [seedRecurringTransactions]);

  useEffect(() => {
    function onQuotaExceeded() { setShowQuotaBanner(true); }
    window.addEventListener('storage-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('storage-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-auto">
        {showQuotaBanner && (
          <div className="flex items-center gap-3 bg-amber-50 border-b border-amber-200 px-6 py-3">
            <AlertTriangle size={15} className="text-amber-500 shrink-0" />
            <p className="text-sm text-amber-800 flex-1">
              <strong>Storage full</strong> — your latest changes could not be saved. Consider
              exporting your data from Settings to free up space.
            </p>
            <button
              onClick={() => setShowQuotaBanner(false)}
              aria-label="Dismiss"
              className="text-amber-500 hover:text-amber-700 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        )}
        {syncError && (
          <div role="alert" className="flex items-center gap-3 bg-amber-50 border-b border-amber-200 px-6 py-3">
            <AlertTriangle size={15} className="text-amber-500 shrink-0" />
            <p className="text-sm text-amber-800 flex-1">{syncError}</p>
            <button
              onClick={dismissSyncError}
              aria-label="Dismiss"
              className="text-amber-500 hover:text-amber-700 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        )}
        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
