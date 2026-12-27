import { useState, useMemo } from 'react';
import { format, parseISO, differenceInCalendarDays, addDays, isPast, formatDistanceToNow } from 'date-fns';
import { Plus, Target, CheckCircle2, Trash2, TrendingUp, CalendarClock, Sparkles, Trophy } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useCurrency } from '../hooks/useCurrency';
import type { SavingsGoal } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

function totalContributed(goal: SavingsGoal) {
  return goal.contributions.reduce((s, c) => s + c.amount, 0);
}

function estimateCompletion(goal: SavingsGoal): Date | null {
  const contributed = totalContributed(goal);
  const remaining = goal.targetAmount - contributed;
  if (remaining <= 0 || goal.contributions.length < 2) return null;

  const sorted = [...goal.contributions].sort((a, b) => a.date.localeCompare(b.date));
  const firstDate = parseISO(sorted[0].date);
  const lastDate  = parseISO(sorted[sorted.length - 1].date);
  const days = differenceInCalendarDays(lastDate, firstDate);
  if (days === 0) return null;

  const dailyRate = contributed / days;
  if (dailyRate <= 0) return null;

  return addDays(lastDate, Math.ceil(remaining / dailyRate));
}

// ── Goal form ────────────────────────────────────────────────────────────────

function GoalForm({ onDone }: { onDone: () => void }) {
  const { addGoal } = useStore();
  const { symbol } = useCurrency();

  const [name, setName]             = useState('');
  const [target, setTarget]         = useState('');
  const [targetDate, setTargetDate] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseFloat(target);
    if (!name.trim() || !amount || amount <= 0) return;
    addGoal({ name: name.trim(), targetAmount: amount, targetDate: targetDate || undefined });
    onDone();
  }

  const labelClass = 'block text-sm font-medium text-gray-600 mb-1.5';
  const inputClass = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className={labelClass}>Goal name</label>
        <input
          className={inputClass}
          type="text"
          placeholder="e.g. Emergency fund, New laptop, Dream vacation…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
      </div>
      <div>
        <label className={labelClass}>Target amount ({symbol})</label>
        <input
          className={inputClass}
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          required
        />
      </div>
      <div>
        <label className={labelClass}>Target date <span className="text-gray-400 font-normal">(optional)</span></label>
        <input
          className={inputClass}
          type="date"
          min={format(new Date(), 'yyyy-MM-dd')}
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
      </div>
      <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit">Create goal</Button>
      </div>
    </form>
  );
}

// ── Contribute form ──────────────────────────────────────────────────────────

function ContributeForm({ goal, onDone }: { goal: SavingsGoal; onDone: () => void }) {
  const { contributeToGoal } = useStore();
  const { symbol, format: fmt } = useCurrency();

  const contributed = totalContributed(goal);
  const remaining   = Math.max(goal.targetAmount - contributed, 0);

  const [amount, setAmount] = useState('');
  const [date, setDate]     = useState(format(new Date(), 'yyyy-MM-dd'));
  const [amountError, setAmountError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = parseFloat(amount);
    if (!val || val <= 0) {
      setAmountError('Amount must be greater than zero');
      return;
    }
    contributeToGoal(goal.id, val, date);
    onDone();
  }

  const labelClass = 'block text-sm font-medium text-gray-600 mb-1.5';
  const inputClass = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 transition-colors bg-gray-50/50';
  const inputErrorClass = 'w-full border border-rose-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300/40 focus:border-rose-400 transition-colors bg-rose-50/30';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex justify-between items-center text-sm bg-indigo-50 rounded-xl px-4 py-3 border border-indigo-100">
        <span className="text-indigo-600 font-medium">Still needed</span>
        <span className="font-bold text-indigo-700 tabular-nums">{fmt(remaining)}</span>
      </div>
      <p className="text-xs text-gray-400 -mt-1 px-1">
        This also logs an expense under <strong>Savings</strong>.
      </p>
      <div>
        <label className={labelClass}>Amount ({symbol})</label>
        <input
          className={amountError ? inputErrorClass : inputClass}
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => { setAmount(e.target.value); setAmountError(''); }}
          autoFocus
        />
        {amountError && (
          <p className="text-rose-500 text-xs mt-1">{amountError}</p>
        )}
      </div>
      <div>
        <label className={labelClass}>Date</label>
        <input
          className={inputClass}
          type="date"
          max={format(new Date(), 'yyyy-MM-dd')}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </div>
      <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
        <Button type="submit">Add contribution</Button>
      </div>
    </form>
  );
}

// ── Goal card ────────────────────────────────────────────────────────────────

function GoalCard({
  goal,
  onContribute,
  onComplete,
  onDelete,
}: {
  goal: SavingsGoal;
  onContribute: () => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const { format: fmt } = useCurrency();

  const contributed = totalContributed(goal);
  const pct         = goal.targetAmount > 0 ? Math.min(contributed / goal.targetAmount, 1) : 0;
  const pctDisplay  = Math.round(pct * 100);
  const isComplete  = pct >= 1;
  const estimate    = useMemo(() => estimateCompletion(goal), [goal]);

  const targetDate   = goal.targetDate ? parseISO(goal.targetDate) : null;
  const daysLeft     = targetDate ? differenceInCalendarDays(targetDate, new Date()) : null;
  const targetPassed = targetDate ? isPast(targetDate) : false;

  const barGradient = isComplete
    ? 'from-emerald-400 to-emerald-500'
    : pct >= 0.75
    ? 'from-indigo-400 to-indigo-600'
    : pct >= 0.4
    ? 'from-indigo-300 to-indigo-500'
    : 'from-indigo-200 to-indigo-400';

  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col ${
      isComplete ? 'border-emerald-200' : 'border-gray-100'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            isComplete ? 'bg-emerald-50' : 'bg-indigo-50'
          }`}>
            {isComplete
              ? <Trophy size={18} className="text-emerald-600" />
              : <Target size={18} className="text-indigo-600" />
            }
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-gray-900 truncate">{goal.name}</h3>
            {targetDate && (
              <p className={`text-xs mt-0.5 font-medium ${
                targetPassed && !isComplete
                  ? 'text-rose-500'
                  : daysLeft !== null && daysLeft <= 30 && !isComplete
                  ? 'text-amber-500'
                  : 'text-gray-400'
              }`}>
                {targetPassed && !isComplete
                  ? `Overdue · was ${format(targetDate, 'MMM d, yyyy')}`
                  : daysLeft === 0
                  ? 'Due today'
                  : daysLeft !== null && daysLeft > 0
                  ? `${daysLeft}d left · ${format(targetDate, 'MMM d')}`
                  : format(targetDate, 'MMM d, yyyy')}
              </p>
            )}
          </div>
        </div>

        <button
          onClick={onDelete}
          className="p-1.5 rounded-lg text-gray-200 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
          title="Delete goal"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Progress */}
      <div className="mb-3 flex-1">
        <div className="flex items-end justify-between mb-2">
          <span className={`text-3xl font-bold tabular-nums ${isComplete ? 'text-emerald-600' : 'text-gray-900'}`}>
            {pctDisplay}%
          </span>
          <div className="text-right">
            <p className="text-xs text-gray-400">saved</p>
            <p className="text-sm font-bold text-gray-800 tabular-nums">{fmt(contributed)}</p>
          </div>
        </div>
        <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 bg-gradient-to-r ${barGradient}`}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
        <div className="flex justify-between mt-1.5">
          <span className="text-xs text-gray-400">
            {fmt(goal.targetAmount - contributed > 0 ? goal.targetAmount - contributed : 0)} to go
          </span>
          <span className="text-xs text-gray-400">Goal: {fmt(goal.targetAmount)}</span>
        </div>
      </div>

      {/* Status line */}
      {isComplete ? (
        <p className="text-xs text-emerald-600 flex items-center gap-1.5 mb-4 font-semibold">
          <CheckCircle2 size={13} /> Goal reached — well done!
        </p>
      ) : estimate ? (
        <p className="text-xs text-gray-400 flex items-center gap-1.5 mb-4">
          <CalendarClock size={12} />
          On track to finish {formatDistanceToNow(estimate, { addSuffix: true })}
        </p>
      ) : goal.contributions.length === 0 ? (
        <p className="text-xs text-gray-400 mb-4 flex items-center gap-1.5">
          <Sparkles size={12} />
          Add your first contribution to get started.
        </p>
      ) : (
        <p className="text-xs text-gray-400 mb-4">Add more contributions to see an ETA.</p>
      )}

      {/* Recent contributions */}
      {goal.contributions.length > 0 && (
        <div className="mb-4 bg-gray-50 rounded-xl px-3 py-2.5">
          <p className="text-xs font-semibold text-gray-500 mb-2">
            Recent contributions
          </p>
          <ul className="space-y-1.5">
            {[...goal.contributions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 3)
              .map((c) => (
                <li key={c.transactionId ?? c.date} className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">{format(parseISO(c.date), 'MMM d, yyyy')}</span>
                  <span className="font-semibold text-emerald-600 tabular-nums">+{fmt(c.amount)}</span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
        <Button size="sm" onClick={onContribute} className="flex-1 justify-center">
          <TrendingUp size={14} /> Contribute
        </Button>
        {isComplete && (
          <Button size="sm" variant="secondary" onClick={onComplete}>
            <CheckCircle2 size={14} /> Mark complete
          </Button>
        )}
      </div>
    </div>
  );
}

// ── Completed goal row ───────────────────────────────────────────────────────

function CompletedGoalRow({
  goal,
  onDelete,
}: {
  goal: SavingsGoal;
  onDelete: () => void;
}) {
  const { format: fmt } = useCurrency();
  const contributed = totalContributed(goal);

  return (
    <div className="flex items-center gap-3 px-5 py-3.5">
      <div className="w-8 h-8 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
        <Trophy size={14} className="text-emerald-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-700 truncate">{goal.name}</p>
        <p className="text-xs text-gray-400 mt-0.5">
          {fmt(contributed)} saved
          {goal.completedAt && ` · completed ${format(parseISO(goal.completedAt), 'MMM d, yyyy')}`}
        </p>
      </div>
      <button
        onClick={onDelete}
        className="p-1.5 rounded-lg text-gray-200 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export function GoalsPage() {
  const { goals, completeGoal, deleteGoal } = useStore();

  const [showNewGoal, setShowNewGoal]   = useState(false);
  const [contributing, setContributing] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [deleteMode, setDeleteMode]     = useState<'keep' | 'cancel' | 'move'>('keep');
  const [moveTargetId, setMoveTargetId] = useState('');

  const activeGoals    = useMemo(() => goals.filter((g) => !g.completedAt), [goals]);
  const completedGoals = useMemo(() => goals.filter((g) => !!g.completedAt)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')), [goals]);
  const otherActiveGoals = useMemo(
    () => deleteTarget ? activeGoals.filter((g) => g.id !== deleteTarget.id) : [],
    [activeGoals, deleteTarget]
  );

  function openDeleteModal(goal: SavingsGoal) {
    setDeleteTarget(goal);
    setDeleteMode('keep');
    setMoveTargetId('');
  }

  const { format: fmt } = useCurrency();
  const totalSaved = useMemo(() =>
    activeGoals.reduce((s, g) => s + totalContributed(g), 0),
    [activeGoals]
  );

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Savings Goals</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {activeGoals.length > 0
              ? `${activeGoals.length} active goal${activeGoals.length !== 1 ? 's' : ''} · ${fmt(totalSaved)} saved so far`
              : 'Define what you\'re saving toward'}
          </p>
        </div>
        <Button onClick={() => setShowNewGoal(true)}>
          <Plus size={15} /> New goal
        </Button>
      </div>

      {/* Active goals */}
      {activeGoals.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center py-16 text-center">
          <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
            <Target size={26} className="text-indigo-400" />
          </div>
          <p className="text-base font-bold text-gray-800 mb-1">No goals yet</p>
          <p className="text-sm text-gray-400 mb-6 max-w-xs">
            Create a savings goal to visualise your progress and stay motivated.
          </p>
          <Button onClick={() => setShowNewGoal(true)}>
            <Plus size={15} /> Create your first goal
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
          {activeGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onContribute={() => setContributing(goal)}
              onComplete={() => completeGoal(goal.id)}
              onDelete={() => openDeleteModal(goal)}
            />
          ))}
        </div>
      )}

      {/* Completed goals */}
      {completedGoals.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-2">
            <Trophy size={15} className="text-emerald-500" />
            <h2 className="text-sm font-bold text-gray-700">
              Completed goals ({completedGoals.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {completedGoals.map((goal) => (
              <CompletedGoalRow
                key={goal.id}
                goal={goal}
                onDelete={() => openDeleteModal(goal)}
              />
            ))}
          </div>
        </div>
      )}

      {showNewGoal && (
        <Modal title="New savings goal" onClose={() => setShowNewGoal(false)}>
          <GoalForm onDone={() => setShowNewGoal(false)} />
        </Modal>
      )}

      {contributing && (
        <Modal title={`Contribute to "${contributing.name}"`} onClose={() => setContributing(null)}>
          <ContributeForm goal={contributing} onDone={() => setContributing(null)} />
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Delete goal" onClose={() => { setDeleteTarget(null); setDeleteMode('keep'); setMoveTargetId(''); }}>
          {(() => {
            const total = totalContributed(deleteTarget);
            const hasContributions = deleteTarget.contributions.length > 0;
            return (
              <>
                <p className="text-sm text-gray-600 mb-4">
                  Delete <strong>{deleteTarget.name}</strong>
                  {hasContributions
                    ? ` — ${deleteTarget.contributions.length} contribution${deleteTarget.contributions.length !== 1 ? 's' : ''} totalling ${fmt(total)}`
                    : ''}
                  ?
                </p>

                {hasContributions && (
                  <div className="flex flex-col gap-2 mb-5">
                    <p className="text-xs font-semibold text-gray-500 mb-1">What should happen to the savings?</p>

                    <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 cursor-pointer has-[:checked]:border-indigo-400 has-[:checked]:bg-indigo-50/50 transition-colors">
                      <input
                        type="radio"
                        name="deleteMode"
                        value="keep"
                        checked={deleteMode === 'keep'}
                        onChange={() => setDeleteMode('keep')}
                        className="mt-0.5"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-700">Keep in savings</p>
                        <p className="text-xs text-gray-400 mt-0.5">Transactions stay in your ledger under the Savings category</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 cursor-pointer has-[:checked]:border-rose-400 has-[:checked]:bg-rose-50/50 transition-colors">
                      <input
                        type="radio"
                        name="deleteMode"
                        value="cancel"
                        checked={deleteMode === 'cancel'}
                        onChange={() => setDeleteMode('cancel')}
                        className="mt-0.5"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-700">Remove transactions</p>
                        <p className="text-xs text-gray-400 mt-0.5">Linked expense transactions will be permanently deleted</p>
                      </div>
                    </label>

                    {otherActiveGoals.length > 0 && (
                      <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 cursor-pointer has-[:checked]:border-indigo-400 has-[:checked]:bg-indigo-50/50 transition-colors">
                        <input
                          type="radio"
                          name="deleteMode"
                          value="move"
                          checked={deleteMode === 'move'}
                          onChange={() => { setDeleteMode('move'); setMoveTargetId(otherActiveGoals[0].id); }}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-700">Move to another goal</p>
                          <p className="text-xs text-gray-400 mt-0.5">Contributions are reassigned to a different goal</p>
                          {deleteMode === 'move' && (
                            <select
                              className="mt-2 w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 bg-white"
                              value={moveTargetId}
                              onChange={(e) => setMoveTargetId(e.target.value)}
                            >
                              {otherActiveGoals.map((g) => (
                                <option key={g.id} value={g.id}>{g.name}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </label>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
                  <Button
                    variant="danger"
                    disabled={deleteMode === 'move' && !moveTargetId}
                    onClick={() => {
                      deleteGoal(deleteTarget.id, {
                        cancelTransactions: deleteMode === 'cancel',
                        moveToGoalId: deleteMode === 'move' ? moveTargetId : undefined,
                      });
                      setDeleteTarget(null);
                    }}
                  >
                    Delete goal
                  </Button>
                </div>
              </>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
