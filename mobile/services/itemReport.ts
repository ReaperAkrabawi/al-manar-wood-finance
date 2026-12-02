import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { AppLanguage, Purchase, PurchaseCategory, Wage } from '@/types';
import { CATEGORY_KEYS, translations, type TranslationKey } from '@/locales';
import { filterByDateRange } from '@/utils/dateRange';
import { buildItemReportHtml } from './itemReportHtml';

export type ItemReportKind = 'purchases' | 'wages';

export interface ItemReportSection<T> {
  title: string;
  items: T[];
  total: number;
}

export interface ItemReportLabels {
  appName: string;
  title: string;
  summary: string;
  total: string;
  amount: string;
  date: string;
  note: string;
  description: string;
  supplier: string;
  worker: string;
  category: string;
  photo: string;
  photoUnavailable: string;
  categoryBreakdown: string;
  otherItems: string;
  period: string;
  empty: string;
  generatedAt: string;
}

export interface ItemReportData {
  kind: ItemReportKind;
  range: { start: Date; end: Date };
  periodDisplay: string;
  workspaceName: string;
  generatedAt: Date;
  sections: ItemReportSection<Purchase | Wage>[];
  otherItems: (Purchase | Wage)[];
  otherTotal: number;
  categoryBreakdown: { category: PurchaseCategory; categoryLabel: string; total: number }[];
  grandTotal: number;
  labels: ItemReportLabels;
  lang: AppLanguage;
  isRTL: boolean;
}

function t(lang: AppLanguage, key: TranslationKey): string {
  return translations[lang][key] ?? translations.en[key] ?? key;
}

function categoryLabel(lang: AppLanguage, category: PurchaseCategory): string {
  return t(lang, CATEGORY_KEYS[category]);
}

function resolveActiveNames(selectedNames: string[], listNames: string[]): string[] {
  if (selectedNames.length === 0) return [...listNames];
  const allowed = new Set(listNames);
  return selectedNames.filter(n => allowed.has(n));
}

export function buildItemReportData(options: {
  kind: ItemReportKind;
  selectedNames: string[];
  listNames: string[];
  range: { start: Date; end: Date };
  periodDisplay: string;
  purchases: Purchase[];
  wages: Wage[];
  workspaceName: string;
  lang: AppLanguage;
  isRTL: boolean;
}): ItemReportData {
  const { kind, range, periodDisplay, lang, isRTL } = options;
  const activeNames = resolveActiveNames(options.selectedNames, options.listNames);
  /** When the user picks specific list items, only those appear — no "other" bucket. */
  const includeOtherItems = options.selectedNames.length === 0;

  const labels: ItemReportLabels = {
    appName: t(lang, 'home.brandName'),
    title: kind === 'purchases'
      ? t(lang, 'stats.reportByItemPurchasesTitle')
      : t(lang, 'stats.reportByItemWagesTitle'),
    summary: t(lang, 'report.summary'),
    total: t(lang, 'report.amount'),
    amount: t(lang, 'report.amount'),
    date: t(lang, 'common.date'),
    note: t(lang, 'common.note'),
    description: t(lang, 'common.description'),
    supplier: t(lang, 'report.supplier'),
    worker: t(lang, 'report.worker'),
    category: t(lang, 'report.category'),
    photo: t(lang, 'common.photo'),
    photoUnavailable: t(lang, 'report.photoUnavailable'),
    categoryBreakdown: t(lang, 'report.categoryBreakdown'),
    otherItems: t(lang, 'stats.reportOtherItems'),
    period: t(lang, 'stats.reportPeriod'),
    empty: t(lang, 'stats.reportEmpty'),
    generatedAt: t(lang, 'report.generatedAt'),
  };

  if (kind === 'purchases') {
    const inRange = filterByDateRange(options.purchases, range).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    const sections: ItemReportSection<Purchase>[] = activeNames
      .map(name => {
        const items = inRange.filter(p => p.name === name);
        const total = items.reduce((s, p) => s + p.amount, 0);
        return { title: name, items, total };
      })
      .filter(sec => sec.items.length > 0);

    // Legacy entries whose name is not in the workspace purchase list (full report only).
    const other = includeOtherItems
      ? inRange.filter(p => !options.listNames.includes(p.name))
      : [];
    const otherTotal = other.reduce((s, p) => s + p.amount, 0);

    const included = [...sections.flatMap(s => s.items), ...other];
    const catMap: Partial<Record<PurchaseCategory, number>> = {};
    for (const p of included) {
      catMap[p.category] = (catMap[p.category] ?? 0) + p.amount;
    }
    const categoryBreakdown = Object.entries(catMap)
      .map(([category, total]) => ({
        category: category as PurchaseCategory,
        categoryLabel: categoryLabel(lang, category as PurchaseCategory),
        total: total as number,
      }))
      .sort((a, b) => b.total - a.total);

    const grandTotal = sections.reduce((s, sec) => s + sec.total, 0) + otherTotal;

    return {
      kind,
      range,
      periodDisplay,
      workspaceName: options.workspaceName,
      generatedAt: new Date(),
      sections,
      otherItems: other,
      otherTotal,
      categoryBreakdown,
      grandTotal,
      labels,
      lang,
      isRTL,
    };
  }

  const inRange = filterByDateRange(options.wages, range).sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const sections: ItemReportSection<Wage>[] = activeNames
    .map(name => {
      const items = inRange.filter(w => w.worker === name);
      const total = items.reduce((s, w) => s + w.amount, 0);
      return { title: name, items, total };
    })
    .filter(sec => sec.items.length > 0);

  const other = includeOtherItems
    ? inRange.filter(w => !options.listNames.includes(w.worker))
    : [];
  const otherTotal = other.reduce((s, w) => s + w.amount, 0);
  const grandTotal = sections.reduce((s, sec) => s + sec.total, 0) + otherTotal;

  return {
    kind,
    range,
    periodDisplay,
    workspaceName: options.workspaceName,
    generatedAt: new Date(),
    sections,
    otherItems: other,
    otherTotal,
    categoryBreakdown: [],
    grandTotal,
    labels,
    lang,
    isRTL,
  };
}

export async function generateItemReportPdf(data: ItemReportData): Promise<string> {
  const html = buildItemReportHtml(data);
  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function shareItemReportPdf(uri: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Item Report',
  });
}
