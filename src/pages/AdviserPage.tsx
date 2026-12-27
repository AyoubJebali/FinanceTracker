import { useState } from 'react';
import { Lightbulb, RefreshCw } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useApiKey } from '../hooks/useApiKey';
import { useCurrency } from '../hooks/useCurrency';
import {
  getSavingsCapacity,
  getMonthlyTotals,
  getLastNMonths,
} from '../lib/aggregations';
import {
  buildAdviserPrompt,
  streamAdvice,
  parseAllocation,
  parseAdvice,
  type RiskProfile,
  type AllocationItem,
  type AdviceItem,
} from '../lib/financialAdviser';
import { AllocationDonutChart } from '../components/charts/AllocationDonutChart';

type AdviceState = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

export function AdviserPage() {
  const { transactions, categories, goals, currency } = useStore();
  const apiKey = useApiKey();
  const { format } = useCurrency();

  const [riskProfile, setRiskProfile] = useState<RiskProfile>('moderate');
  const [adviceState, setAdviceState] = useState<AdviceState>('idle');
  const [rawText, setRawText] = useState('');
  const [allocation, setAllocation] = useState<AllocationItem[]>([]);
  const [adviceItems, setAdviceItems] = useState<AdviceItem[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  // Derived stats
  const capacity = getSavingsCapacity(transactions, 3);
  const allMonthly = getMonthlyTotals(transactions);
  const last3 = getLastNMonths(3);
  const avgSavingsRate = Math.max(
    0,
    Math.round(
      last3.reduce((s, m) => {
        const found = allMonthly.find((d) => d.month === m);
        return s + (found?.savingsRate ?? 0);
      }, 0) / 3,
    ),
  );
  const activeGoals = goals.filter((g) => !g.completedAt);
  const totalSaved = activeGoals
    .flatMap((g) => g.contributions)
    .reduce((s, c) => s + c.amount, 0);

  const handleGetAdvice = async () => {
    const key = apiKey.get();
    if (!key) {
      setAdviceState('error');
      setErrorMsg(
        'No API key configured. Add your Anthropic API key in Settings, or type "demo" there for a preview.',
      );
      return;
    }
    setAdviceState('loading');
    setRawText('');
    setAllocation([]);
    setAdviceItems([]);
    setErrorMsg('');

    const { system, user } = buildAdviserPrompt(
      transactions,
      categories,
      goals,
      currency,
      riskProfile,
    );

    let accumulated = '';
    await streamAdvice(
      key,
      system,
      user,
      (chunk) => {
        accumulated += chunk;
        setAdviceState('streaming');
        setRawText(accumulated);
      },
      () => {
        setAdviceState('done');
        setAllocation(parseAllocation(accumulated));
        setAdviceItems(parseAdvice(accumulated));
      },
      (msg) => {
        setAdviceState('error');
        setErrorMsg(msg);
      },
    );
  };

  const isRunning = adviceState === 'loading' || adviceState === 'streaming';
  const showChart = allocation.length > 0;
  const showCards = adviceItems.length > 0;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-900/60 flex items-center justify-center shrink-0">
            <Lightbulb size={20} className="text-emerald-400" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Financial Adviser</h1>
            <p className="text-sm text-slate-400">Personalized investment &amp; savings strategy</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="risk-profile" className="text-sm text-slate-400 whitespace-nowrap">
            Risk profile:
          </label>
          <select
            id="risk-profile"
            value={riskProfile}
            onChange={(e) => setRiskProfile(e.target.value as RiskProfile)}
            className="bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg px-3 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="conservative">Conservative</option>
            <option value="moderate">Moderate</option>
            <option value="aggressive">Aggressive</option>
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-1">Monthly Surplus</p>
          <p className="text-2xl font-bold text-emerald-400">{format(capacity.average)}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            avg. last 3 months
            {capacity.trendPct !== null && (
              <span className={capacity.trendPct >= 0 ? 'text-emerald-400 ml-1' : 'text-red-400 ml-1'}>
                ({capacity.trendPct >= 0 ? '+' : ''}{capacity.trendPct}%)
              </span>
            )}
          </p>
        </div>

        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-1">Total Saved</p>
          <p className="text-2xl font-bold text-indigo-400">{format(totalSaved)}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            across {activeGoals.length} active goal{activeGoals.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="bg-slate-800 rounded-xl p-4 border border-slate-700/50">
          <p className="text-xs text-slate-400 mb-1">Savings Rate</p>
          <p className="text-2xl font-bold text-amber-400">{avgSavingsRate}%</p>
          <p className="text-xs text-slate-500 mt-0.5">of monthly income</p>
        </div>
      </div>

      {/* Chart + advice layout (side-by-side when chart available) */}
      {(adviceState !== 'idle') && (
        <div className={`flex gap-4 ${showChart ? 'items-start' : ''}`}>
          {/* Donut chart (shows after stream completes) */}
          {(showChart || adviceState === 'done') && (
            <div className="bg-slate-800 rounded-xl border border-slate-700/50 p-4 w-52 shrink-0">
              <AllocationDonutChart data={allocation} />
            </div>
          )}

          {/* Advice panel */}
          <div className="bg-slate-800 rounded-xl border border-slate-700/50 p-5 flex-1 min-w-0">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">
                AI Investment Advice
              </h2>
              {adviceState === 'streaming' && (
                <span className="text-xs text-emerald-400 animate-pulse">Generating…</span>
              )}
            </div>

            {adviceState === 'loading' && (
              <div className="flex items-center justify-center py-8 gap-2 text-slate-400">
                <RefreshCw size={16} className="animate-spin" aria-hidden="true" />
                <span className="text-sm">Analysing your finances…</span>
              </div>
            )}

            {adviceState === 'streaming' && !showCards && (
              <pre className="whitespace-pre-wrap text-sm text-slate-200 font-sans leading-relaxed">
                {rawText}
                <span className="animate-pulse text-emerald-400" aria-hidden="true">▋</span>
              </pre>
            )}

            {/* Formatted recommendation cards (shown when parsing succeeds) */}
            {showCards && (
              <div className="flex flex-col gap-3">
                {adviceItems.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-lg p-3 bg-slate-900/60"
                    style={{ borderLeft: `3px solid ${item.color}` }}
                  >
                    <p className="text-sm font-semibold text-white mb-0.5">{item.title}</p>
                    <p className="text-sm text-slate-300 leading-relaxed">{item.body}</p>
                  </div>
                ))}
                {/* Fallback: if parsing produced nothing but we have raw text, show it */}
                {adviceItems.length === 0 && rawText && (
                  <pre className="whitespace-pre-wrap text-sm text-slate-200 font-sans leading-relaxed">
                    {rawText}
                  </pre>
                )}
              </div>
            )}

            {adviceState === 'error' && (
              <p className="text-red-400 text-sm py-4">{errorMsg}</p>
            )}
          </div>
        </div>
      )}

      {/* Idle state — full-width advice panel placeholder */}
      {adviceState === 'idle' && (
        <div className="bg-slate-800 rounded-xl border border-slate-700/50 p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">
            AI Investment Advice
          </h2>
          <p className="text-slate-500 text-sm text-center py-8">
            Click below to get personalized investment advice based on your actual financial data.
          </p>
        </div>
      )}

      {/* CTA */}
      <button
        onClick={() => void handleGetAdvice()}
        disabled={isRunning}
        className="w-full py-3 rounded-xl font-semibold text-sm bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        <Lightbulb size={16} aria-hidden="true" />
        {isRunning ? 'Generating advice…' : 'Get Personalized Investment Advice'}
      </button>

      {/* Demo hint */}
      {!apiKey.get() && (
        <p className="text-xs text-slate-600 text-center -mt-2">
          No API key set —{' '}
          <span className="text-slate-500">
            set key to <code className="font-mono">demo</code> in Settings for a mock preview
          </span>
        </p>
      )}

      {/* Disclaimer */}
      <p className="text-xs text-slate-600 text-center">
        AI-generated guidance for educational purposes only. Not professional financial advice.
        Consult a licensed financial adviser before making investment decisions.
      </p>
    </div>
  );
}
