import type { AppLanguage } from '@/types';
import { formatCurrency, formatDateShort, formatDateTime, formatMonthYear, formatWeekRange } from '@/utils/format';
import type { WageReportData, WageReportLabels } from './wageReport';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function entryRow(cells: string[]): string {
  return `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
}

function sectionTable(headers: string[], rows: string[]): string {
  if (rows.length === 0) return '';
  return `
    <table>
      <thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
}

function periodLabel(data: WageReportData): string {
  const { range, period, labels, lang } = data;
  if (period === 'all') return labels.periodAll;
  if (period === 'month') return formatMonthYear(range.start, lang);
  if (period === 'week') return formatWeekRange(range.start, range.end, lang);
  return formatWeekRange(range.start, range.end, lang);
}

function buildEmployeeSummarySection(
  data: WageReportData,
  labels: WageReportLabels,
  lang: AppLanguage,
): string {
  if (data.employees.length === 0) return '';
  const rows = data.employees.map(emp => entryRow([
    escapeHtml(emp.worker),
    String(emp.count),
    formatCurrency(emp.total, lang),
  ]));
  return `
    <section>
      <h2>${escapeHtml(labels.allEmployees)}</h2>
      ${sectionTable([labels.worker, labels.payments, labels.amount], rows)}
    </section>`;
}

function buildEmployeeDetailSections(
  data: WageReportData,
  labels: WageReportLabels,
  lang: AppLanguage,
): string {
  const maxDetail = 20;
  if (data.employees.length > maxDetail) {
    return `<p class="note">${escapeHtml(labels.detailsNote)}</p>`;
  }
  return data.employees.map(emp => {
    const rows = emp.entries.map(item => entryRow([
      formatDateShort(item.date, lang),
      formatCurrency(item.amount, lang),
      item.note ? escapeHtml(item.note) : '—',
    ]));
    return `
      <section class="employee-detail">
        <h3>${escapeHtml(emp.worker)} · ${formatCurrency(emp.total, lang)}</h3>
        ${sectionTable([labels.date, labels.amount, labels.note], rows)}
      </section>`;
  }).join('');
}

function buildSingleEmployeeSection(
  data: WageReportData,
  labels: WageReportLabels,
  lang: AppLanguage,
): string {
  const emp = data.employees[0];
  if (!emp) return '';
  const rows = emp.entries.map(item => entryRow([
    formatDateShort(item.date, lang),
    formatCurrency(item.amount, lang),
    item.note ? escapeHtml(item.note) : '—',
  ]));
  return `
    <section>
      <h2>${escapeHtml(labels.payments)}</h2>
      ${sectionTable([labels.date, labels.amount, labels.note], rows)}
    </section>`;
}

export function buildWageReportHtml(data: WageReportData): string {
  const { labels, lang, isRTL, workspaceName, generatedAt, totals, scope } = data;
  const dir = isRTL ? 'rtl' : 'ltr';
  const title = scope === 'single' && data.selectedWorker
    ? labels.singleTitle
    : labels.title;
  const periodStr = periodLabel(data);
  const generatedLabel = formatDateTime(generatedAt, lang);

  const summaryRows = [
    { label: labels.totalWages, value: totals.amount, color: '#ca8a04' },
    { label: labels.paymentCount, value: totals.count, color: '#333', isCount: true },
    ...(scope === 'all'
      ? [{ label: labels.employeeCount, value: totals.employeeCount, color: '#2563eb', isCount: true }]
      : []),
  ];

  const hasEntries = totals.count > 0;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #1a1a1a;
      margin: 0;
      padding: 24px;
      font-size: 12px;
      line-height: 1.4;
    }
    h1 { font-size: 20px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 24px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #ddd; color: #333; }
    h3 { font-size: 13px; margin: 16px 0 6px; color: #444; }
    .meta { color: #666; margin-bottom: 20px; font-size: 11px; }
    .summary-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 8px; }
    .summary-card { flex: 1 1 140px; border: 1px solid #e5e5e5; border-radius: 8px; padding: 10px 12px; background: #fafafa; }
    .summary-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; opacity: 0.75; }
    .summary-value { font-size: 16px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    th, td { border: 1px solid #e5e5e5; padding: 6px 8px; text-align: ${isRTL ? 'right' : 'left'}; vertical-align: top; }
    th { background: #f5f5f5; font-size: 10px; text-transform: uppercase; }
    .empty { color: #888; font-style: italic; padding: 16px 0; }
    .note { color: #666; font-size: 11px; font-style: italic; }
    .employee-detail { page-break-inside: avoid; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">
    <div>${escapeHtml(labels.appName)} · ${escapeHtml(workspaceName)}</div>
    <div>${escapeHtml(labels.periodOf)}: ${escapeHtml(periodStr)}</div>
    <div>${escapeHtml(labels.generatedAt)}: ${escapeHtml(generatedLabel)}</div>
  </div>

  <section>
    <h2>${escapeHtml(labels.summary)}</h2>
    <div class="summary-grid">
      ${summaryRows.map(r => `
        <div class="summary-card">
          <div class="summary-label">${escapeHtml(r.label)}</div>
          <div class="summary-value" style="color:${r.color}">
            ${'isCount' in r && r.isCount ? String(r.value) : formatCurrency(r.value as number, lang)}
          </div>
        </div>`).join('')}
    </div>
  </section>

  ${!hasEntries ? `<p class="empty">${escapeHtml(labels.empty)}</p>` : ''}
  ${scope === 'all' && hasEntries ? buildEmployeeSummarySection(data, labels, lang) : ''}
  ${scope === 'all' && hasEntries ? buildEmployeeDetailSections(data, labels, lang) : ''}
  ${scope === 'single' && hasEntries ? buildSingleEmployeeSection(data, labels, lang) : ''}
</body>
</html>`;
}
