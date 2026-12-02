import type { Purchase, Wage } from '@/types';
import { formatCurrency, formatDateShort, formatDateTime } from '@/utils/format';
import { resolvePhotoUri } from '@/utils/photoUri';
import type { ItemReportData } from './itemReport';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function photoBlock(photo: string | undefined, unavailableLabel: string): string {
  const uri = resolvePhotoUri(photo);
  if (!uri) return '';
  return `
    <div class="photo-wrap">
      <img src="${uri}" alt="" class="photo" onerror="this.outerHTML='<p class=\\'photo-missing\\'>${escapeHtml(unavailableLabel)}</p>'" />
    </div>`;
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

function isPurchase(item: Purchase | Wage): item is Purchase {
  return 'name' in item && 'category' in item;
}

export function buildItemReportHtml(data: ItemReportData): string {
  const { labels, lang, isRTL, workspaceName, generatedAt, periodDisplay } = data;
  const dir = isRTL ? 'rtl' : 'ltr';
  const generatedLabel = formatDateTime(generatedAt, lang);
  const accent = data.kind === 'purchases' ? '#dc2626' : '#ca8a04';

  const hasEntries =
    data.sections.some(s => s.items.length > 0) || data.otherItems.length > 0;

  const sectionHtml = data.sections.map(sec => {
    const rows = sec.items.map(item => {
      if (isPurchase(item)) {
        const photo = photoBlock(item.photo, labels.photoUnavailable);
        return entryRow([
          formatCurrency(item.amount, lang),
          formatDateShort(item.date, lang),
          item.supplier ? escapeHtml(item.supplier) : '—',
          item.note ? escapeHtml(item.note) : '—',
          photo,
        ]);
      }
      return entryRow([
        formatCurrency(item.amount, lang),
        formatDateShort(item.date, lang),
        item.note ? escapeHtml(item.note) : '—',
      ]);
    });
    const headers = data.kind === 'purchases'
      ? [labels.amount, labels.date, labels.supplier, labels.note, labels.photo]
      : [labels.amount, labels.date, labels.note];
    return `
      <section>
        <h2>${escapeHtml(sec.title)} <span class="sec-total" style="color:${accent}">${formatCurrency(sec.total, lang)}</span></h2>
        ${sectionTable(headers, rows)}
      </section>`;
  }).join('');

  let otherHtml = '';
  if (data.otherItems.length > 0) {
    const rows = data.otherItems.map(item => {
      if (isPurchase(item)) {
        return entryRow([
          escapeHtml(item.name),
          formatCurrency(item.amount, lang),
          formatDateShort(item.date, lang),
          item.note ? escapeHtml(item.note) : '—',
        ]);
      }
      return entryRow([
        escapeHtml(item.worker),
        formatCurrency(item.amount, lang),
        formatDateShort(item.date, lang),
        item.note ? escapeHtml(item.note) : '—',
      ]);
    });
    otherHtml = `
      <section>
        <h2>${escapeHtml(labels.otherItems)} <span class="sec-total" style="color:${accent}">${formatCurrency(data.otherTotal, lang)}</span></h2>
        ${sectionTable([labels.description, labels.amount, labels.date, labels.note], rows)}
      </section>`;
  }

  let categoryHtml = '';
  if (data.categoryBreakdown.length > 0) {
    const rows = data.categoryBreakdown.map(c => entryRow([
      escapeHtml(c.categoryLabel),
      formatCurrency(c.total, lang),
    ]));
    categoryHtml = `
      <section>
        <h2>${escapeHtml(labels.categoryBreakdown)}</h2>
        ${sectionTable([labels.category, labels.amount], rows)}
      </section>`;
  }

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
    .meta { color: #666; margin-bottom: 20px; font-size: 11px; }
    h2 {
      font-size: 14px;
      margin: 24px 0 8px;
      padding-bottom: 4px;
      border-bottom: 1px solid #ddd;
      color: #333;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
    }
    .sec-total { font-size: 13px; font-weight: 700; }
    .summary-card {
      border: 1px solid #e5e5e5;
      border-radius: 8px;
      padding: 10px 12px;
      background: #fafafa;
      display: inline-block;
      min-width: 160px;
    }
    .summary-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; opacity: 0.75; }
    .summary-value { font-size: 16px; font-weight: 700; margin-top: 4px; color: ${accent}; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    th, td { border: 1px solid #e5e5e5; padding: 6px 8px; text-align: ${isRTL ? 'right' : 'left'}; vertical-align: top; }
    th { background: #f5f5f5; font-size: 10px; text-transform: uppercase; }
    .photo-wrap { margin-top: 4px; }
    .photo { max-width: 100px; max-height: 100px; border-radius: 4px; object-fit: cover; }
    .photo-missing { color: #888; font-style: italic; font-size: 10px; margin: 0; }
    .empty { color: #888; font-style: italic; padding: 16px 0; }
  </style>
</head>
<body>
  <h1>${escapeHtml(labels.title)}</h1>
  <div class="meta">
    <div>${escapeHtml(labels.appName)} · ${escapeHtml(workspaceName)}</div>
    <div>${escapeHtml(labels.period)}: ${escapeHtml(periodDisplay)}</div>
    <div>${escapeHtml(labels.generatedAt)}: ${escapeHtml(generatedLabel)}</div>
  </div>

  <section>
    <h2>${escapeHtml(labels.summary)}</h2>
    <div class="summary-card">
      <div class="summary-label">${escapeHtml(labels.total)}</div>
      <div class="summary-value">${formatCurrency(data.grandTotal, lang)}</div>
    </div>
  </section>

  ${!hasEntries ? `<p class="empty">${escapeHtml(labels.empty)}</p>` : ''}
  ${sectionHtml}
  ${otherHtml}
  ${categoryHtml}
</body>
</html>`;
}
