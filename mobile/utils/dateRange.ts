import type { Period } from '@/types';

export function getDateRange(period: Period): { start: Date; end: Date } | null {
  if (period === 'all') return null;
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  let start: Date;
  if (period === 'week') {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start = new Date(now);
    start.setDate(now.getDate() - diff);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    start = new Date(now.getFullYear(), 0, 1);
  }
  return { start, end };
}

/** Full calendar week Mon–Sun; weekOffset 0 = current week, -1 = previous, etc. */
export function getWeekRange(weekOffset = 0): { start: Date; end: Date } {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  const start = new Date(now);
  start.setDate(now.getDate() - diffToMonday + weekOffset * 7);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

/** Calendar month; monthOffset 0 = current month, -1 = previous, etc. */
export function getMonthRange(monthOffset = 0): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export function filterByDateRange<T extends { date: string }>(
  items: T[],
  range: { start: Date; end: Date },
): T[] {
  return items.filter(item => {
    const d = new Date(item.date);
    return d >= range.start && d <= range.end;
  });
}

export function isInDateRange(dateStr: string, range: { start: Date; end: Date }): boolean {
  const d = new Date(dateStr);
  return d >= range.start && d <= range.end;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export function isValidIsoDate(iso: string): boolean {
  if (!ISO_DATE_RE.test(iso)) return false;
  const d = parseIsoDate(iso);
  return !Number.isNaN(d.getTime());
}

export function getCustomDateRange(fromIso: string, toIso: string): { start: Date; end: Date } {
  const start = parseIsoDate(fromIso);
  start.setHours(0, 0, 0, 0);
  const end = parseIsoDate(toIso);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export function isValidDateRange(fromIso: string, toIso: string): boolean {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return false;
  return parseIsoDate(fromIso) <= parseIsoDate(toIso);
}

const YM_RE = /^\d{4}-\d{2}$/;

export function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function parseYearMonth(ym: string): { year: number; month: number } | null {
  if (!YM_RE.test(ym)) return null;
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return null;
  return { year: y, month: m };
}

/** From first day of fromYm through last day of toYm (or current month if toYm null/empty). */
export function getMonthSpanRange(
  fromYm: string,
  toYm?: string | null,
): { start: Date; end: Date; effectiveToYm: string; valid: boolean } {
  const from = parseYearMonth(fromYm);
  const effectiveToYm = toYm && parseYearMonth(toYm) ? toYm : currentYearMonth();
  const to = parseYearMonth(effectiveToYm);
  if (!from || !to) {
    const now = new Date();
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
      effectiveToYm: currentYearMonth(),
      valid: false,
    };
  }
  const start = new Date(from.year, from.month - 1, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to.year, to.month, 0);
  end.setHours(23, 59, 59, 999);
  const valid = start <= end;
  return { start, end, effectiveToYm, valid };
}

/** Jan 1 of fromYear through Dec 31 of toYear (or current year if toYear null). */
export function getYearSpanRange(
  fromYear: number,
  toYear?: number | null,
): { start: Date; end: Date; effectiveToYear: number; valid: boolean } {
  const current = new Date().getFullYear();
  const effectiveToYear = toYear ?? current;
  const start = new Date(fromYear, 0, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(effectiveToYear, 11, 31);
  end.setHours(23, 59, 59, 999);
  const valid = Number.isFinite(fromYear) && Number.isFinite(effectiveToYear) && start <= end;
  return { start, end, effectiveToYear, valid };
}

/** From start of fromIso day through end of toIso day (or today if toIso null/empty). */
export function getCustomDaySpanRange(
  fromIso: string,
  toIso?: string | null,
): { start: Date; end: Date; effectiveToIso: string; valid: boolean } {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const effectiveToIso = toIso && isValidIsoDate(toIso) ? toIso : todayStr;
  if (!isValidIsoDate(fromIso)) {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    start.setHours(0, 0, 0, 0);
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    end.setHours(23, 59, 59, 999);
    return { start, end, effectiveToIso: todayStr, valid: false };
  }
  const start = parseIsoDate(fromIso);
  start.setHours(0, 0, 0, 0);
  const end = parseIsoDate(effectiveToIso);
  end.setHours(23, 59, 59, 999);
  return { start, end, effectiveToIso, valid: start <= end };
}
