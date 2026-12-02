import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { AppLanguage, Wage } from '@/types';
import { translations, type TranslationKey } from '@/locales';
import { groupWagesByWorker, type WorkerWageGroup } from '@/utils/entryHelpers';
import {
  filterByDateRange,
  getCustomDateRange,
  getMonthRange,
  getWeekRange,
  isValidDateRange,
} from '@/utils/dateRange';
import { buildWageReportHtml } from './wageReportHtml';

export type WageReportPeriod = 'week' | 'month' | 'custom' | 'all';
export type WageReportScope = 'all' | 'single';

export interface WageReportLabels {
  appName: string;
  title: string;
  singleTitle: string;
  summary: string;
  worker: string;
  amount: string;
  date: string;
  note: string;
  totalWages: string;
  paymentCount: string;
  employeeCount: string;
  payments: string;
  periodOf: string;
  generatedAt: string;
  empty: string;
  allEmployees: string;
  detailsNote: string;
  periodAll: string;
}

export interface WageReportData {
  period: WageReportPeriod;
  range: { start: Date; end: Date };
  scope: WageReportScope;
  selectedWorker?: string;
  workspaceName: string;
  generatedAt: Date;
  employees: WorkerWageGroup[];
  totals: { amount: number; count: number; employeeCount: number };
  labels: WageReportLabels;
  lang: AppLanguage;
  isRTL: boolean;
}

function t(lang: AppLanguage, key: TranslationKey, params?: Record<string, string>): string {
  let text = translations[lang][key] ?? translations.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(`{{${k}}}`, v);
    }
  }
  return text;
}

export function buildWageReportLabels(lang: AppLanguage): WageReportLabels {
  return {
    appName: t(lang, 'home.brandName'),
    title: t(lang, 'wageReport.title'),
    singleTitle: t(lang, 'wageReport.singleTitle', { worker: '{{worker}}' }),
    summary: t(lang, 'report.summary'),
    worker: t(lang, 'report.worker'),
    amount: t(lang, 'report.amount'),
    date: t(lang, 'common.date'),
    note: t(lang, 'common.note'),
    totalWages: t(lang, 'wageReport.totalWages'),
    paymentCount: t(lang, 'wageReport.paymentCount'),
    employeeCount: t(lang, 'wageReport.employeeCount'),
    payments: t(lang, 'wageReport.payments'),
    periodOf: t(lang, 'wageReport.periodOf'),
    generatedAt: t(lang, 'report.generatedAt'),
    empty: t(lang, 'wageReport.empty'),
    allEmployees: t(lang, 'wageReport.allEmployees'),
    detailsNote: t(lang, 'wageReport.detailsNote'),
    periodAll: t(lang, 'periods.all'),
  };
}

function computeWageDateRange(wages: Wage[]): { start: Date; end: Date } {
  if (wages.length === 0) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(today);
    end.setHours(23, 59, 59, 999);
    return { start: today, end };
  }
  let min = new Date(wages[0]!.date);
  let max = new Date(wages[0]!.date);
  for (const w of wages) {
    const d = new Date(w.date);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  const start = new Date(min);
  start.setHours(0, 0, 0, 0);
  const end = new Date(max);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export function buildWageReportRange(
  period: WageReportPeriod,
  options: { periodOffset?: number; fromIso?: string; toIso?: string },
): { start: Date; end: Date } {
  if (period === 'custom' && options.fromIso && options.toIso) {
    return getCustomDateRange(options.fromIso, options.toIso);
  }
  if (period === 'all') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(today);
    end.setHours(23, 59, 59, 999);
    return { start: today, end };
  }
  const offset = options.periodOffset ?? 0;
  return period === 'month' ? getMonthRange(offset) : getWeekRange(offset);
}

export function buildWageReportData(params: {
  period: WageReportPeriod;
  periodOffset?: number;
  fromIso?: string;
  toIso?: string;
  scope: WageReportScope;
  selectedWorker?: string;
  wages: Wage[];
  workspaceName: string;
  lang: AppLanguage;
  isRTL: boolean;
}): WageReportData {
  let filtered = params.period === 'all'
    ? params.wages
    : filterByDateRange(
      params.wages,
      buildWageReportRange(params.period, {
        periodOffset: params.periodOffset,
        fromIso: params.fromIso,
        toIso: params.toIso,
      }),
    );

  if (params.scope === 'single' && params.selectedWorker) {
    filtered = filtered.filter(w => w.worker.trim() === params.selectedWorker);
  }

  const range = params.period === 'all'
    ? computeWageDateRange(filtered)
    : buildWageReportRange(params.period, {
      periodOffset: params.periodOffset,
      fromIso: params.fromIso,
      toIso: params.toIso,
    });

  const employees = groupWagesByWorker(filtered);
  const amount = filtered.reduce((s, w) => s + w.amount, 0);

  const labels = buildWageReportLabels(params.lang);
  if (params.scope === 'single' && params.selectedWorker) {
    labels.singleTitle = t(params.lang, 'wageReport.singleTitle', { worker: params.selectedWorker });
  }

  return {
    period: params.period,
    range,
    scope: params.scope,
    selectedWorker: params.selectedWorker,
    workspaceName: params.workspaceName,
    generatedAt: new Date(),
    employees,
    totals: {
      amount,
      count: filtered.length,
      employeeCount: employees.length,
    },
    labels,
    lang: params.lang,
    isRTL: params.isRTL,
  };
}

export function isCustomRangeValid(fromIso: string, toIso: string): boolean {
  return isValidDateRange(fromIso, toIso);
}

export async function generateWageReportPdf(data: WageReportData): Promise<string> {
  const html = buildWageReportHtml(data);
  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function shareWageReportPdf(uri: string, dialogTitle?: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: dialogTitle ?? 'Wage Report',
  });
}
