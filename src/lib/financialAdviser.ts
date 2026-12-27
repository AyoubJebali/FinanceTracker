import type { Transaction, Category, SavingsGoal } from '../types';
import {
  getMonthlyTotals,
  getLastNMonths,
  getSavingsCapacity,
  getDiscretionarySpend,
} from './aggregations';

export type RiskProfile = 'conservative' | 'moderate' | 'aggressive';

export const DEMO_KEY = 'demo';

export const DEMO_ADVICE_CHUNKS = [
  'ALLOCATION:\nEmergency Fund: 60%\nIndex Funds: 30%\nBonds: 10%\n\n',
  'ADVICE:\n',
  '1. **Build Your Emergency Fund First** — ',
  "You're saving an average of $842/month. Allocate 60% ($505/mo) to your emergency fund until you have 6 months of expenses covered.",
  '\n2. **Start Dollar-Cost Averaging** — ',
  'With your moderate risk profile, invest $250/month in a broad market index fund (e.g., a total market ETF) for long-term compounding.',
  '\n3. **Reduce Your Top Expense Categories** — ',
  'Your top 3 expense categories account for most of your discretionary spend. Trimming 10% there frees up an extra $80+/month for investing.',
  '\n4. **Plan for Post-Goal Investing** — ',
  'Once your emergency fund is complete, redirect the full monthly surplus to your index fund allocation for accelerated wealth building.',
];

async function mockStream(onChunk: (text: string) => void, onDone: () => void): Promise<void> {
  for (const chunk of DEMO_ADVICE_CHUNKS) {
    await new Promise<void>((r) => setTimeout(r, 80));
    onChunk(chunk);
  }
  onDone();
}

// Strip newlines and limit length to prevent prompt injection from user-supplied strings.
function sanitize(s: string, maxLen = 60): string {
  return s.replace(/[\n\r]/g, ' ').trim().slice(0, maxLen);
}

const RISK_INSTRUCTIONS: Record<RiskProfile, string> = {
  conservative:
    'Prioritize capital preservation. Recommend building an emergency fund first, then allocate 40%+ to bonds. Avoid equities until savings goals are well-funded.',
  moderate:
    'Balance growth and safety. After the emergency fund, suggest roughly 60% broad-market stocks, 30% bonds, 10% flexible savings. Prefer low-cost index funds.',
  aggressive:
    'Maximize long-term returns. Suggest 80%+ equities (broad-market and growth index funds), minimal bonds. Acknowledge higher short-term volatility.',
};

export function buildAdviserPrompt(
  transactions: Transaction[],
  categories: Category[],
  goals: SavingsGoal[],
  currencyCode: string,
  riskProfile: RiskProfile = 'moderate',
): { system: string; user: string } {
  const system =
    `You are a personal financial adviser. The user has a ${riskProfile} risk tolerance. ` +
    RISK_INSTRUCTIONS[riskProfile] +
    ' Respond in this EXACT format with no deviation:\n\n' +
    'ALLOCATION:\n[label]: [number]%\n(2-4 lines total in this section)\n\n' +
    'ADVICE:\n1. **[Short Title]** — [1-2 sentences with specific amounts from the data]\n' +
    '2. **[Short Title]** — ...\n3. **[Short Title]** — ...\n4. **[Short Title]** — ...\n\n' +
    'Rules: Always reference actual numbers from the data. Do not recommend specific stock tickers or company names. ' +
    'Provide general asset class guidance only (e.g. "broad market index fund", "bonds", "emergency fund"). ' +
    'Keep all advice practical and actionable for an individual investor.';

  const capacity = getSavingsCapacity(transactions, 3);
  const discretionary = getDiscretionarySpend(transactions, categories, 3);
  const allMonthly = getMonthlyTotals(transactions);
  const last3 = getLastNMonths(3);

  const monthlyStats = last3.map((m) => {
    const found = allMonthly.find((d) => d.month === m);
    return {
      month: m,
      income: Math.round((found?.income ?? 0) * 100) / 100,
      expenses: Math.round((found?.expenses ?? 0) * 100) / 100,
      savingsRate: `${found?.savingsRate ?? 0}%`,
    };
  });

  const activeGoals = goals
    .filter((g) => !g.completedAt)
    .map((g) => {
      const saved = g.contributions.reduce((s, c) => s + c.amount, 0);
      const pct = g.targetAmount > 0 ? Math.round((saved / g.targetAmount) * 100) : 0;
      const recent = g.contributions.slice(-3);
      const monthlyRate =
        recent.length > 0
          ? Math.round((recent.reduce((s, c) => s + c.amount, 0) / 3) * 100) / 100
          : 0;
      return {
        name: sanitize(g.name),
        target: Math.round(g.targetAmount * 100) / 100,
        saved: Math.round(saved * 100) / 100,
        progress: `${pct}%`,
        monthlyRate,
        ...(g.targetDate ? { targetDate: g.targetDate } : {}),
      };
    });

  const topExpenses = discretionary.slice(0, 6).map((d) => ({
    category: sanitize(d.categoryName),
    totalLast3Mo: d.totalAmount,
    monthlyAvg: d.monthlyAvg,
  }));

  const totalSaved = Math.round(
    goals
      .filter((g) => !g.completedAt)
      .flatMap((g) => g.contributions)
      .reduce((s, c) => s + c.amount, 0) * 100,
  ) / 100;

  const user =
    'Here is my financial data. Please provide investment and savings advice.\n\n' +
    JSON.stringify(
      {
        currency: currencyCode,
        riskProfile,
        savingsCapacity: {
          averageMonthly: capacity.average,
          trendVsPriorPeriod:
            capacity.trendPct !== null
              ? `${capacity.trendPct >= 0 ? '+' : ''}${capacity.trendPct}%`
              : 'n/a',
          months: capacity.months,
        },
        totalSavedInGoals: totalSaved,
        monthlyStats,
        activeGoals,
        topExpenseCategories: topExpenses,
      },
      null,
      2,
    );

  return { system, user };
}

// ---------------------------------------------------------------------------
// Output parsing
// ---------------------------------------------------------------------------

export interface AllocationItem {
  label: string;
  percentage: number;
  color: string;
}

const ALLOCATION_COLORS = ['#10b981', '#818cf8', '#fbbf24', '#f87171', '#60a5fa', '#e879f9'];

export function parseAllocation(text: string): AllocationItem[] {
  const match = text.match(/ALLOCATION:\n([\s\S]*?)(?:\n\n|$)/);
  if (!match) return [];
  return match[1]
    .trim()
    .split('\n')
    .flatMap((line, i) => {
      const m = line.match(/^(.+?):\s*(\d+)%/);
      if (!m) return [];
      const pct = parseInt(m[2], 10);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) return [];
      return [{ label: m[1].trim().slice(0, 60), percentage: pct, color: ALLOCATION_COLORS[i % ALLOCATION_COLORS.length] }];
    });
}

export interface AdviceItem {
  title: string;
  body: string;
  color: string;
}

const ADVICE_COLORS = ['#10b981', '#818cf8', '#fbbf24', '#f87171'];

export function parseAdvice(text: string): AdviceItem[] {
  const match = text.match(/ADVICE:\n([\s\S]*)$/);
  if (!match) return [];
  const items: AdviceItem[] = [];
  const regex = /\d+\.\s+\*\*(.+?)\*\*\s*[—–-]\s*([\s\S]+?)(?=\n\d+\.\s|\s*$)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(match[1])) !== null) {
    items.push({
      title: m[1].trim().slice(0, 80),
      body: m[2].trim(),
      color: ADVICE_COLORS[items.length % ADVICE_COLORS.length],
    });
  }
  return items;
}

export async function streamAdvice(
  apiKey: string,
  system: string,
  user: string,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): Promise<void> {
  if (apiKey === DEMO_KEY) { await mockStream(onChunk, onDone); return; }

  let response: Response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        stream: true,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Network error — check your connection.');
    return;
  }

  if (!response.ok) {
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      onError(body.error?.message ?? `API error ${response.status}`);
    } catch {
      onError(`API error ${response.status}`);
    }
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) { onError('No response body.'); return; }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const raw = line.slice(6).trim();
        if (!raw || raw === '[DONE]') continue;
        try {
          const event = JSON.parse(raw) as {
            type: string;
            delta?: { type: string; text: string };
          };
          if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
            onChunk(event.delta.text);
          }
        } catch { /* ignore malformed SSE lines */ }
      }
    }
    onDone();
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Stream interrupted.');
  } finally {
    reader.releaseLock();
  }
}
