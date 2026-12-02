import type { AppLanguage } from '@/types';

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
] as const;

function numberLocale(lang: AppLanguage): string {
  return lang === 'ar' ? 'ar-JO' : 'en-US';
}

/** Locale-aware digits; no thousand separators (٢٠٢٦ not ٢٬٠٢٦). */
export function formatNumber(
  value: number,
  lang: AppLanguage,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(numberLocale(lang), { useGrouping: false, ...options }).format(value);
}

function formatPadded2(value: number, lang: AppLanguage): string {
  return new Intl.NumberFormat(numberLocale(lang), {
    useGrouping: false,
    minimumIntegerDigits: 2,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateShort(date: Date | string, lang: AppLanguage): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${formatPadded2(d.getDate(), lang)}/${formatPadded2(d.getMonth() + 1, lang)}/${formatNumber(d.getFullYear(), lang, { maximumFractionDigits: 0 })}`;
}

export function formatDateTime(date: Date, lang: AppLanguage): string {
  return `${formatDateShort(date, lang)} ${formatPadded2(date.getHours(), lang)}:${formatPadded2(date.getMinutes(), lang)}`;
}

/** Chart / trend labels — Arabic month names, English short month. */
export function formatMonthShort(date: Date, lang: AppLanguage): string {
  if (lang === 'ar') {
    return AR_MONTHS[date.getMonth()] ?? AR_MONTHS[0];
  }
  return date.toLocaleString('en-US', { month: 'short' });
}

/** Monthly report period header — mm/yyyy */
export function formatMonthYear(date: Date, lang: AppLanguage): string {
  return `${formatPadded2(date.getMonth() + 1, lang)}/${formatNumber(date.getFullYear(), lang, { maximumFractionDigits: 0 })}`;
}

export function formatWeekRange(start: Date, end: Date, lang: AppLanguage): string {
  return `${formatDateShort(start, lang)} – ${formatDateShort(end, lang)}`;
}

export function formatCurrency(amount: number, lang: AppLanguage): string {
  return `JD ${formatNumber(amount, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** @deprecated Prefer formatDateShort; kept for CSV export timestamp if needed */
export function getLocale(lang: AppLanguage): string {
  return lang === 'ar' ? 'ar-JO' : 'en-US';
}
