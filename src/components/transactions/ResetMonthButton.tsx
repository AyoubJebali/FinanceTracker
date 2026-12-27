import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { currentMonthKey, monthLabel } from '../../store/useMonth';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/** Deletes everything in the current month, whatever filters are active on the page. */
export function ResetMonthButton() {
  const { transactions, goals, resetMonth } = useStore();
  const [open, setOpen] = useState(false);
  const month = currentMonthKey();

  const info = useMemo(() => {
    const txs = transactions.filter((tx) => tx.date.startsWith(`${month}-`));
    const ids = new Set(txs.map((tx) => tx.id));
    return {
      total: txs.length,
      starts: txs.filter((tx) => tx.isRecurring && !tx.recurringParentId).length,
      copies: txs.filter((tx) => tx.recurringParentId && !ids.has(tx.recurringParentId)).length,
      contributions: goals.flatMap((g) => g.contributions).filter((c) => c.transactionId && ids.has(c.transactionId)).length,
    };
  }, [transactions, goals, month]);

  if (info.total === 0) return null;

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <RotateCcw size={14} /> Reset month
      </Button>
      {open && (
        <Modal title={`Reset ${monthLabel(month)}`} onClose={() => setOpen(false)}>
          <p className="text-sm text-gray-600 mb-3">
            This deletes <strong>{info.total === 1 ? '1 transaction' : `all ${info.total} transactions`}</strong> from{' '}
            {monthLabel(month)}, including any hidden by your filters. This cannot be undone.
          </p>
          {(info.contributions > 0 || info.starts > 0 || info.copies > 0) && (
            <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600 mb-3">
              {info.contributions > 0 && <li>Savings goal contributions made this month are removed too ({info.contributions}).</li>}
              {info.starts > 0 && <li>Repeating transactions that started this month stop repeating ({info.starts}).</li>}
              {info.copies > 0 && <li>Repeating transactions from earlier months come back the next time the app loads ({info.copies}).</li>}
            </ul>
          )}
          <p className="text-sm text-gray-600 mb-6">To keep a copy, export your data in Settings first.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => { resetMonth(month); setOpen(false); }}>Delete {info.total}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
