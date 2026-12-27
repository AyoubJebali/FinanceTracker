import { useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, Download, CheckCircle2, AlertCircle, Globe, Tag, Database, Sparkles, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useApiKey } from '../hooks/useApiKey';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { SUPPORTED_ICONS } from '../components/ui/categoryIcons';
import { CURRENCIES } from '../lib/currencies';
import { MAX_IMPORT_BYTES, parseTransactionImport } from '../lib/transactionImport';
import type { Category } from '../types';

const PROTECTED_IDS = new Set(['cat-income', 'cat-savings']);

const PRESET_COLORS = [
  '#6366f1', '#22c55e', '#f59e0b', '#0ea5e9', '#f97316',
  '#a855f7', '#ec4899', '#14b8a6', '#10b981', '#94a3b8',
  '#ef4444', '#3b82f6', '#f43f5e', '#8b5cf6', '#84cc16',
];

// ── Category form ────────────────────────────────────────────────────────────

function CategoryForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Category;
  onSave: (data: Omit<Category, 'id'>) => void;
  onCancel: () => void;
}) {
  const [name, setName]   = useState(initial?.name  ?? '');
  const [color, setColor] = useState(initial?.color ?? '#6366f1');
  const [icon, setIcon]   = useState(initial?.icon  ?? 'MoreHorizontal');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), color, icon });
  }

  const inputClass =
    'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50';
  const labelClass = 'block text-sm font-medium text-gray-600 mb-1.5';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className={labelClass}>Name</label>
        <input
          className={inputClass}
          type="text"
          placeholder="e.g. Subscriptions"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </div>

      <div>
        <label className={labelClass}>Color</label>
        <div className="flex items-center gap-2 flex-wrap">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                color === c ? 'ring-2 ring-offset-2 ring-gray-400 scale-110' : 'hover:scale-105'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-7 h-7 rounded-lg cursor-pointer border border-gray-200"
            title="Custom color"
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Icon</label>
        <div className="grid grid-cols-10 gap-1.5">
          {SUPPORTED_ICONS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setIcon(name)}
              className={`p-1.5 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                icon === name
                  ? 'bg-indigo-100 ring-1 ring-indigo-400'
                  : 'hover:bg-gray-100'
              }`}
              title={name}
            >
              <CategoryIcon iconName={name} color={icon === name ? color : '#9ca3af'} size={15} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: color + '20' }}
        >
          <CategoryIcon iconName={icon} color={color} size={16} />
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Preview</p>
          <p className="text-sm font-semibold text-gray-800">{name || 'Category name'}</p>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit">{initial ? 'Save changes' : 'Add category'}</Button>
      </div>
    </form>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export function SettingsPage() {
  const {
    categories, transactions, currency,
    addCategory, updateCategory, deleteCategory,
    setCurrency, importTransactions,
  } = useStore();

  const [editingCat, setEditingCat]   = useState<Category | null>(null);
  const [addingCat, setAddingCat]     = useState(false);
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const { get: getKey, set: saveKey } = useApiKey();
  const [keyInput, setKeyInput]   = useState(() => getKey());
  const [keyVisible, setKeyVisible] = useState(false);
  const [keySaved, setKeySaved]   = useState(() => !!getKey());

  function handleSaveKey() {
    saveKey(keyInput);
    setKeySaved(!!keyInput.trim());
  }
  function handleRemoveKey() {
    saveKey('');
    setKeyInput('');
    setKeySaved(false);
  }

  function handleExport() {
    const data = JSON.stringify(transactions, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `finance-tracker-transactions-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > MAX_IMPORT_BYTES) {
      setImportMsg({ ok: false, text: 'File is too large (max 2 MB).' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed: unknown = JSON.parse(ev.target?.result as string);
        const incoming = parseTransactionImport(parsed);
        const existingIds = new Set(transactions.map((t) => t.id));
        const newCount = incoming.filter((t) => !existingIds.has(t.id)).length;
        importTransactions(incoming);
        setImportMsg({ ok: true, text: `Imported ${newCount} new transaction${newCount === 1 ? '' : 's'}.` });
      } catch (err) {
        setImportMsg({ ok: false, text: (err as Error).message });
      }
    };
    reader.readAsText(file);
  }

  function txCountForCategory(catId: string) {
    return transactions.filter((t) => t.categoryId === catId).length;
  }

  const selectClass =
    'border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 cursor-pointer transition-colors shadow-sm';

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-8">Settings</h1>

      {/* Currency */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-5">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 bg-indigo-50 rounded-xl flex items-center justify-center">
            <Globe size={15} className="text-indigo-600" />
          </div>
          <h2 className="text-sm font-bold text-gray-900">Currency</h2>
        </div>
        <p className="text-xs text-gray-400 mb-4 ml-10.5">
          Choose the currency symbol displayed throughout the app.
        </p>
        <select
          className={selectClass}
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.symbol} — {c.name} ({c.code})
            </option>
          ))}
        </select>
      </div>

      {/* AI Insights */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-5">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 bg-indigo-50 rounded-xl flex items-center justify-center">
            <Sparkles size={15} className="text-indigo-600" />
          </div>
          <h2 className="text-sm font-bold text-gray-900">AI Insights</h2>
        </div>
        <p className="text-xs text-gray-400 mb-4 ml-10.5">
          Add your Claude API key to unlock AI-powered spending analysis on the Dashboard.
          Your key is stored only in this browser and never sent to our servers.
        </p>

        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <input
              type={keyVisible ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveKey()}
              placeholder="sk-ant-..."
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50 pr-10"
            />
            <button
              type="button"
              onClick={() => setKeyVisible((v) => !v)}
              aria-label={keyVisible ? 'Hide API key' : 'Show API key'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              {keyVisible ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <Button onClick={handleSaveKey}>Save</Button>
          {keySaved && (
            <Button variant="secondary" onClick={handleRemoveKey}>Remove</Button>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className={`text-xs flex items-center gap-1.5 ${keySaved ? 'text-emerald-600' : 'text-gray-400'}`}>
            {keySaved
              ? <><CheckCircle2 size={12} /> Key saved</>
              : <><AlertCircle size={12} /> No key saved</>}
          </span>
          <div className="flex flex-col items-end gap-0.5">
            <a
              href="https://console.anthropic.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo-500 hover:text-indigo-700 font-medium"
            >
              Get a free API key →
            </a>
            <span className="text-xs text-gray-400">Enter <code className="font-mono">demo</code> to test without a key</span>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-violet-50 rounded-xl flex items-center justify-center">
              <Tag size={15} className="text-violet-600" />
            </div>
            <h2 className="text-sm font-bold text-gray-900">Categories</h2>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setAddingCat(true)}>
            <Plus size={13} /> Add category
          </Button>
        </div>

        <ul className="divide-y divide-gray-50">
          {categories.map((cat) => {
            const isProtected = PROTECTED_IDS.has(cat.id);
            const txCount = txCountForCategory(cat.id);
            return (
              <li key={cat.id} className="flex items-center gap-3 py-3">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.color + '18' }}
                >
                  <CategoryIcon iconName={cat.icon} color={cat.color} size={14} />
                </div>
                <span className="flex-1 text-sm font-medium text-gray-700">{cat.name}</span>
                <span className="text-xs text-gray-300 mr-2">
                  {txCount} tx
                </span>

                <button
                  onClick={() => setEditingCat(cat)}
                  className="p-1.5 rounded-lg text-gray-300 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  title="Edit"
                >
                  <Pencil size={13} />
                </button>

                <button
                  onClick={() => !isProtected && setDeletingCat(cat)}
                  disabled={isProtected}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isProtected
                      ? 'text-gray-100 cursor-not-allowed'
                      : 'text-gray-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                  }`}
                  title={isProtected ? 'This category cannot be deleted' : 'Delete'}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Data */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 bg-emerald-50 rounded-xl flex items-center justify-center">
            <Database size={15} className="text-emerald-600" />
          </div>
          <h2 className="text-sm font-bold text-gray-900">Data</h2>
        </div>
        <p className="text-xs text-gray-400 mb-5 ml-10.5">
          Export or restore your transaction history as JSON.
        </p>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={handleExport}>
            <Download size={14} /> Export transactions
          </Button>
          <Button variant="secondary" onClick={() => { setImportMsg(null); fileInputRef.current?.click(); }}>
            <Upload size={14} /> Import transactions
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>

        {importMsg && (
          <div className={`flex items-center gap-2 mt-4 text-sm px-4 py-3 rounded-xl ${
            importMsg.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
          }`}>
            {importMsg.ok
              ? <CheckCircle2 size={15} className="shrink-0" />
              : <AlertCircle size={15} className="shrink-0" />}
            {importMsg.text}
          </div>
        )}
      </div>

      {addingCat && (
        <Modal title="Add category" onClose={() => setAddingCat(false)}>
          <CategoryForm
            onSave={(data) => { addCategory(data); setAddingCat(false); }}
            onCancel={() => setAddingCat(false)}
          />
        </Modal>
      )}

      {editingCat && (
        <Modal title="Edit category" onClose={() => setEditingCat(null)}>
          <CategoryForm
            initial={editingCat}
            onSave={(data) => { updateCategory(editingCat.id, data); setEditingCat(null); }}
            onCancel={() => setEditingCat(null)}
          />
        </Modal>
      )}

      {deletingCat && (
        <Modal title="Delete category" onClose={() => setDeletingCat(null)}>
          <p className="text-sm text-gray-600 mb-2">
            Are you sure you want to delete <strong>{deletingCat.name}</strong>?
          </p>
          {txCountForCategory(deletingCat.id) > 0 && (
            <p className="text-sm text-amber-600 mb-4">
              {txCountForCategory(deletingCat.id)} transaction
              {txCountForCategory(deletingCat.id) === 1 ? '' : 's'} use this category — they will
              show as uncategorised after deletion.
            </p>
          )}
          {txCountForCategory(deletingCat.id) === 0 && (
            <p className="text-sm text-gray-400 mb-4">This cannot be undone.</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeletingCat(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => { deleteCategory(deletingCat.id); setDeletingCat(null); }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
