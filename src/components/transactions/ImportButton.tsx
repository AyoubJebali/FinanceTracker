import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { currentMonthKey, useMonth } from '../../store/useMonth';
import { type BackupData, isBackup, parseBackup } from '../../lib/backup';
import { MAX_IMPORT_BYTES, parseTransactionImport } from '../../lib/transactionImport';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ImportButton() {
  const { transactions, categories, importTransactions, recategorize, restoreBackup } = useStore();
  const setMonth = useMonth((s) => s.setMonth);
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{ title: string; text: string; changes?: { id: string; categoryId: string }[] } | null>(null);

  const [backup, setBackup] = useState<BackupData | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fail = (text: string) => setResult({ title: 'Import failed', text });
    if (file.size > MAX_IMPORT_BYTES) return fail('File is too large (max 5 MB).');

    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      return fail("This file isn't valid JSON.");
    }
    try {
      if (isBackup(raw)) return setBackup(parseBackup(raw));
      const incoming = parseTransactionImport(raw);
      // Rows that are already here but have another category in the file
      const current = new Map(transactions.map((t) => [t.id, t.categoryId]));
      const known = new Set(categories.map((c) => c.id));
      const changes = incoming.filter(
        (t) => current.has(t.id) && current.get(t.id) !== t.categoryId && known.has(t.categoryId)
      );
      const added = importTransactions(incoming);
      // Jump to the newest imported month so the new entries are visible
      const latest = incoming.map((t) => t.date.slice(0, 7)).sort().at(-1);
      if (latest && added > 0) setMonth(latest);
      setResult({
        title: 'Import finished',
        changes,
        text: added === 0
          ? 'Nothing new: every transaction in this file is already here.'
          : `Added ${added} transaction${added === 1 ? '' : 's'}.` +
            (added < incoming.length ? ` Skipped ${incoming.length - added} already here.` : ''),
      });
    } catch (err) {
      fail((err as Error).message);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => inputRef.current?.click()}>
        <Upload size={15} /> Import
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Import transactions file"
        className="hidden"
        onChange={(e) => void handleFile(e)}
      />
      {backup && (
        <Modal title="Restore this backup?" onClose={() => setBackup(null)}>
          <p className="text-sm text-gray-600 mb-6">
            It has <strong>{backup.transactions.length} transactions</strong>, {backup.categories.length} categories and{' '}
            {backup.budgets.length} budget limits. It <strong>replaces everything</strong> you have now, including your{' '}
            {transactions.length} current transactions. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBackup(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                restoreBackup(backup);
                const latest = backup.transactions.map((t) => t.date.slice(0, 7)).filter((m) => m <= currentMonthKey()).sort().at(-1);
                if (latest) setMonth(latest);
                setBackup(null);
              }}
            >
              Replace everything
            </Button>
          </div>
        </Modal>
      )}
      {result && (
        <Modal title={result.title} onClose={() => setResult(null)}>
          <p className="text-sm text-gray-600 mb-6">
            {result.text}
            {!!result.changes?.length && (
              <span className="block mt-3">
                {result.changes.length === 1 ? '1 of them has' : `${result.changes.length} of them have`} a different category in the file. Use the file's categories?
              </span>
            )}
          </p>
          <div className="flex justify-end gap-2">
            {result.changes?.length ? (
              <>
                <Button variant="secondary" onClick={() => setResult(null)}>Keep mine</Button>
                <Button onClick={() => { recategorize(result.changes ?? []); setResult(null); }}>Update categories</Button>
              </>
            ) : (
              <Button onClick={() => setResult(null)}>OK</Button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
