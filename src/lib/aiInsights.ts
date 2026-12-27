import type { Transaction, Category, SavingsGoal } from '../types';
import { getMonthlyTotals, getLastNMonths } from './aggregations';

export const DEMO_KEY = 'demo';

export const DEMO_CHUNKS = [
  '1. Your expenses increased 12% from last month to €1,240 — the biggest driver was Food & Dining at €380, up €90.',
  ' Consider setting a monthly cap there to bring it back in line.\n',
  '2. Your savings rate dropped to 8% this month from 22% in April — income stayed flat but discretionary spending rose.',
  ' Try earmarking a fixed percentage of each paycheck before spending.\n',
  '3. You have 3 active goals but only contributed to 1 this month.',
  ' A small recurring contribution to "Emergency Fund" would put you on track to hit the target by December.\n',
  '4. Transport costs have been consistent at ~€150/month for 3 months — this is a solid baseline.',
  ' Locking it in as a budget now will surface any future spikes immediately.',
];

async function mockStream(onChunk: (text: string) => void, onDone: () => void): Promise<void> {
  for (const chunk of DEMO_CHUNKS) {
    await new Promise<void>((r) => setTimeout(r, 80));
    onChunk(chunk);
  }
  onDone();
}

export function buildInsightPrompt(
  transactions: Transaction[],
  categories: Category[],
  goals: SavingsGoal[],
  currencyCode: string,
): { system: string; user: string } {
  const system =
    'You are a personal finance advisor. Analyze the user\'s spending data and provide exactly ' +
    '4 specific, numbered insights (1. 2. 3. 4.). Each insight must be 1-2 sentences, reference ' +
    'actual numbers from the data, and be actionable. Do not use markdown formatting, headers, or ' +
    'bullet points. Focus on: spending trends across months, categories that need attention, ' +
    'budget adherence, and goal progress.';

  const last3 = getLastNMonths(3);
  const allMonthly = getMonthlyTotals(transactions);
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const monthlyTotals = last3.map((m) => {
    const found = allMonthly.find((d) => d.month === m);
    return {
      month: m,
      income: Math.round((found?.income ?? 0) * 100) / 100,
      expenses: Math.round((found?.expenses ?? 0) * 100) / 100,
      savingsRate: `${found?.savingsRate ?? 0}%`,
    };
  });

  const topCategoriesByMonth = last3.map((month) => {
    const monthTx = transactions.filter(
      (t) => t.date.startsWith(month) && t.type === 'expense',
    );
    const totals: Record<string, number> = {};
    for (const tx of monthTx) {
      totals[tx.categoryId] = (totals[tx.categoryId] ?? 0) + tx.amount;
    }
    const top5 = Object.entries(totals)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([id, amount]) => ({ category: catMap[id] ?? 'Unknown', amount: Math.round(amount * 100) / 100 }));
    return { month, top5 };
  });

  const activeGoals = goals
    .filter((g) => !g.completedAt)
    .map((g) => {
      const saved = g.contributions.reduce((s, c) => s + c.amount, 0);
      const pct = g.targetAmount > 0 ? Math.round((saved / g.targetAmount) * 100) : 0;
      return {
        name: g.name,
        target: g.targetAmount,
        saved: Math.round(saved * 100) / 100,
        progress: `${pct}%`,
        ...(g.targetDate ? { targetDate: g.targetDate } : {}),
      };
    });

  const user =
    `Here is my financial data for the last 3 months:\n\n` +
    JSON.stringify({ currency: currencyCode, monthlyTotals, topCategoriesByMonth, activeGoals }, null, 2);

  return { system, user };
}

export async function streamInsights(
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
        max_tokens: 800,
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
      const body = await response.json() as { error?: { message?: string } };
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
          const event = JSON.parse(raw) as { type: string; delta?: { type: string; text: string } };
          if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
            onChunk(event.delta.text);
          }
        } catch { /* ignore malformed lines */ }
      }
    }
    onDone();
  } catch (err) {
    onError(err instanceof Error ? err.message : 'Stream interrupted.');
  } finally {
    reader.releaseLock();
  }
}
