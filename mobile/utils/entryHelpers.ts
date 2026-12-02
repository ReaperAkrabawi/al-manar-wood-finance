import type { Income, Purchase, Wage, Withdrawal } from '@/types';

export type EntryType = 'income' | 'purchase' | 'wage' | 'withdrawal';

export function getLastEntry<T extends { date: string }>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return [...items].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
}

export function uniqueStrings(values: (string | undefined)[]): string[] {
  const set = new Set<string>();
  for (const v of values) {
    const trimmed = v?.trim();
    if (trimmed) set.add(trimmed);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function getUniqueSuppliers(purchases: Purchase[]): string[] {
  return uniqueStrings(purchases.map(p => p.supplier));
}

export function getUniqueWorkers(wages: Wage[]): string[] {
  return uniqueStrings(wages.map(w => w.worker));
}

export interface WorkerWageGroup {
  worker: string;
  total: number;
  count: number;
  entries: Wage[];
}

export function groupWagesByWorker(wages: Wage[]): WorkerWageGroup[] {
  const map = new Map<string, Wage[]>();
  for (const w of wages) {
    const key = w.worker.trim();
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(w);
    map.set(key, list);
  }
  return [...map.entries()]
    .map(([worker, entries]) => ({
      worker,
      entries: [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
      total: entries.reduce((s, e) => s + e.amount, 0),
      count: entries.length,
    }))
    .sort((a, b) => b.total - a.total);
}

export function addRouteForType(type: EntryType): string {
  if (type === 'income') return '/add-income';
  if (type === 'purchase') return '/add-purchase';
  if (type === 'wage') return '/add-wage';
  return '/add-withdrawal';
}

export function todayIso(): string {
  return new Date().toISOString().split('T')[0]!;
}

export type RecentTransaction = {
  type: EntryType;
  id: string;
  title: string;
  subtitle?: string;
  amount: number;
  date: string;
  photo?: string;
  isRecurring?: boolean;
};

export function buildRecentTransactions(
  income: Income[],
  purchases: Purchase[],
  wages: Wage[],
  withdrawals: Withdrawal[],
  limit = 15,
): RecentTransaction[] {
  const items: RecentTransaction[] = [
    ...income.map(i => ({
      type: 'income' as const,
      id: i.id,
      title: i.desc,
      amount: i.amount,
      date: i.date,
      photo: i.photo,
    })),
    ...purchases.map(p => ({
      type: 'purchase' as const,
      id: p.id,
      title: p.name,
      subtitle: p.supplier,
      amount: p.amount,
      date: p.date,
      photo: p.photo,
    })),
    ...wages.map(w => ({
      type: 'wage' as const,
      id: w.id,
      title: w.worker,
      amount: w.amount,
      date: w.date,
      isRecurring: w.recurring,
    })),
    ...withdrawals.map(w => ({
      type: 'withdrawal' as const,
      id: w.id,
      title: w.desc,
      amount: w.amount,
      date: w.date,
    })),
  ];

  return items
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}
