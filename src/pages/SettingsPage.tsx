import { useState } from 'react';
import { Plus, Pencil, Trash2, Download, Globe, Tag, Database, LogOut } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAuth } from '../contexts/AuthContext';
import { ImportButton } from '../components/transactions/ImportButton';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { SUPPORTED_ICONS } from '../components/ui/categoryIcons';
import { TRANSFER_ID } from '../lib/defaultCategories';
import { FIXED_IDS, NOT_COUNTED_IDS } from '../lib/spending';
import { createBackup } from '../lib/backup';
import { CURRENCIES } from '../lib/currencies';
import type { Category } from '../types';

const AI_KEY = 'ft-claude-api-key';
const PROTECTED_IDS = new Set(['cat-income', 'cat-savings', TRANSFER_ID]);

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
        <label htmlFor="category-name" className={labelClass}>Name</label>
        <input
          id="category-name"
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
        <span className={labelClass}>Color</span>
        <div className="flex items-center gap-2 flex-wrap">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              aria-pressed={color === c}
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
            aria-label="Custom color"
          />
        </div>
      </div>

      <div>
        <span className={labelClass}>Icon</span>
        <div className="grid grid-cols-10 gap-1.5">
          {SUPPORTED_ICONS.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={`Icon ${name}`}
              aria-pressed={icon === name}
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
          <p className="text-xs text-gray-500 mb-0.5">Preview</p>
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
    categories, transactions, budgets, goals, currency,
    addCategory, updateCategory, deleteCategory,
    setCurrency,
  } = useStore();
  const { user, configured, signOut } = useAuth();

  const [editingCat, setEditingCat]   = useState<Category | null>(null);
  const [addingCat, setAddingCat]     = useState(false);
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);

  // The AI features are gone, but a key saved for them may still be in this browser
  const [hasAiKey, setHasAiKey] = useState(() => localStorage.getItem(AI_KEY) !== null);

  function handleExport() {
    const data = createBackup({ transactions, categories, budgets, goals, currency });
    const blob = new Blob([data], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `finance-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
        <p className="text-xs text-gray-500 mb-4 ml-10.5">
          Choose the currency symbol displayed throughout the app.
        </p>
        <select
          aria-label="Currency"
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
                <span className="flex-1 text-sm font-medium text-gray-700">
                  {cat.name}
                  {FIXED_IDS.has(cat.id) && <span className="ml-2 text-xs font-normal text-gray-500">fixed cost</span>}
                  {NOT_COUNTED_IDS.has(cat.id) && <span className="ml-2 text-xs font-normal text-gray-500">not counted as spending</span>}
                </span>
                <span className="text-xs text-gray-500 mr-2">
                  {txCount}
                </span>

                <button
                  onClick={() => setEditingCat(cat)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil size={13} />
                </button>

                <button
                  onClick={() => !isProtected && setDeletingCat(cat)}
                  disabled={isProtected}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isProtected
                      ? 'text-gray-100 cursor-not-allowed'
                      : 'text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                  }`}
                  aria-label={`Delete ${cat.name}`}
                  title={isProtected ? 'This category cannot be deleted' : undefined}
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
            <Database size={15} className="text-emerald-700" />
          </div>
          <h2 className="text-sm font-bold text-gray-900">Data</h2>
        </div>
        <p className="text-xs text-gray-500 mb-5 ml-10.5">
          Export a backup of everything, or import a backup or statement file.
        </p>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={handleExport}>
            <Download size={14} /> Export
          </Button>
          <ImportButton />
        </div>
      </div>

      {hasAiKey && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600">Your Claude API key is still saved in this browser, but nothing uses it now.</p>
          <Button variant="secondary" onClick={() => { localStorage.removeItem(AI_KEY); setHasAiKey(false); }}>Remove key</Button>
        </div>
      )}

      {configured && user && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600 truncate">{user.email}</p>
          <Button variant="secondary" onClick={() => void signOut()}><LogOut size={14} /> Sign out</Button>
        </div>
      )}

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
              show as uncategorized after deletion.
            </p>
          )}
          {txCountForCategory(deletingCat.id) === 0 && (
            <p className="text-sm text-gray-500 mb-4">This cannot be undone.</p>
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
