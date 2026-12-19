// ساخت گزارش HTML و خروجی PDF (در اندروید با چاپگر داخلی WebView، در مرورگر با پنجره چاپ)
import { registerPlugin } from '@capacitor/core';
import { isNativePlatform, saveBlobFile, dataURLToBlob } from './media.js';

const ReportPdf = registerPlugin('ReportPdf');
const faNum = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

function fmt(n) {
  const v = Math.round(Number(n) || 0);
  return faNum.format(Number.isFinite(v) ? v : 0);
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function barRows(rows, showBudget) {
  if (!rows.length) return '<div class="empty">داده‌ای برای نمایش نیست.</div>';
  const max = Math.max(...rows.map(r => r.total), 1);
  return rows.map(r => {
    const pct = Math.max(3, Math.min(100, Math.round((r.total / max) * 100)));
    const over = showBudget && r.budget > 0 && r.total > r.budget;
    let sub = '';
    if (showBudget && r.budget > 0) {
      const left = r.budget - r.total;
      sub = `<div class="sub">بودجه: ${fmt(r.budget)} تومان • ${left >= 0 ? 'مانده: ' + fmt(left) : 'بیش از بودجه: ' + fmt(Math.abs(left))} تومان</div>`;
    }
    return `<div class="bar">
      <div class="bar-top"><span>${esc(r.label)}</span><b>${fmt(r.total)} تومان</b></div>
      <div class="track"><div class="fill${over ? ' over' : ''}" style="width:${pct}%"></div></div>
      ${sub}
    </div>`;
  }).join('');
}

// data: { rangeLabel, periodLabel, generatedAt, total, count, avg, noPrice, budget, spent, remaining, categories, stores, purchases }
export function buildReportHtml(data) {
  const rows = data.purchases.map((p, i) => `<tr>
    <td>${fmt(i + 1)}</td>
    <td>${esc(p.name)}</td>
    <td>${esc(p.category || 'بدون دسته')}</td>
    <td>${fmt(p.qty)} ${esc(p.unit || '')}</td>
    <td>${esc(p.store || '—')}</td>
    <td>${esc(p.taxId || '—')}</td>
    <td>${esc(p.dateLabel || '')}</td>
    <td class="num">${p.totalPrice > 0 ? fmt(p.totalPrice) : '—'}</td>
  </tr>`).join('');
  const budgetLine = data.budget > 0
    ? `<div class="budget">
        <span>تنخواه دوره: <b>${fmt(data.budget)} تومان</b></span>
        <span>هزینه دوره: <b>${fmt(data.spent)} تومان</b></span>
        <span>مانده تنخواه: <b>${fmt(data.remaining)} تومان</b></span>
      </div>`
    : '';
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>گزارش تنخواه من</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Tahoma, "Vazirmatn", "Segoe UI", sans-serif; direction: rtl; color: #0f172a; font-size: 11px; line-height: 1.7; margin: 0; }
  h1 { font-size: 18px; margin: 0 0 2px; color: #0f766e; }
  .head { border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
  .head .meta { font-size: 10px; color: #475569; }
  h2 { font-size: 13px; margin: 14px 0 6px; color: #0f766e; border-right: 3px solid #0f766e; padding-right: 6px; }
  .cards { display: flex; gap: 8px; }
  .card { flex: 1; border: 1px solid #dbe3ea; border-radius: 8px; padding: 7px 9px; background: #f8fafc; }
  .card .n { font-size: 14px; font-weight: bold; }
  .card .l { font-size: 9px; color: #64748b; }
  .budget { display: flex; gap: 14px; flex-wrap: wrap; border: 1px solid #dbe3ea; border-radius: 8px; padding: 7px 9px; margin-top: 8px; background: #f0fdfa; }
  .bar { margin-bottom: 7px; }
  .bar-top { display: flex; justify-content: space-between; gap: 8px; font-size: 10px; }
  .track { height: 6px; background: #e2e8f0; border-radius: 99px; overflow: hidden; margin-top: 2px; }
  .fill { height: 100%; background: #0f766e; border-radius: 99px; }
  .fill.over { background: #dc2626; }
  .sub { font-size: 9px; color: #64748b; margin-top: 2px; }
  .empty { color: #64748b; font-size: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { border: 1px solid #dbe3ea; padding: 4px 5px; text-align: right; font-size: 10px; }
  th { background: #0f766e; color: #fff; font-weight: bold; }
  tr:nth-child(even) td { background: #f8fafc; }
  td.num { text-align: left; direction: ltr; white-space: nowrap; }
  .note { font-size: 9px; color: #64748b; margin-top: 6px; }
  .foot { margin-top: 10px; font-size: 9px; color: #64748b; border-top: 1px solid #dbe3ea; padding-top: 5px; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>گزارش هزینه‌های تنخواه</h1>
      <div class="meta">بازه: ${esc(data.rangeLabel)}${data.periodLabel ? ' — ' + esc(data.periodLabel) : ''}</div>
    </div>
    <div class="meta">تنخواه من • ${esc(data.generatedAt)}</div>
  </div>

  <div class="cards">
    <div class="card"><div class="n">${fmt(data.total)}</div><div class="l">جمع هزینه (تومان)</div></div>
    <div class="card"><div class="n">${fmt(data.count)}</div><div class="l">تعداد خرید</div></div>
    <div class="card"><div class="n">${fmt(data.avg)}</div><div class="l">میانگین هر خرید (تومان)</div></div>
  </div>
  ${budgetLine}

  <h2>هزینه بر اساس دسته‌بندی</h2>
  ${barRows([...data.categories], true)}

  <h2>هزینه بر اساس فروشگاه</h2>
  ${barRows([...data.stores], false)}

  <h2>فهرست خریدها</h2>
  ${data.purchases.length ? `<table>
    <thead><tr><th>ردیف</th><th>نام خرید</th><th>دسته‌بندی</th><th>تعداد</th><th>فروشگاه</th><th>کد ملی/اقتصادی</th><th>تاریخ</th><th>قیمت (تومان)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>` : '<div class="empty">خریدی در این بازه نیست.</div>'}
  ${data.noPrice > 0 ? `<div class="note">${fmt(data.noPrice)} خرید بدون قیمت (در انتظار تکمیل) در این بازه هست و در جمع هزینه حساب نشده است.</div>` : ''}
  <div class="foot">این گزارش کاملاً آفلاین و روی همین گوشی ساخته شده است.</div>
</body>
</html>`;
}

export async function printReportPdf(html, fileName) {
  if (isNativePlatform()) {
    const res = await ReportPdf.printHtml({ html, fileName });
    if (res && res.base64) {
      const blob = dataURLToBlob('data:application/pdf;base64,' + res.base64);
      await saveBlobFile(blob, fileName, 'application/pdf');
      return { native: true };
    }
    return { printed: true };
  }
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  await new Promise(r => setTimeout(r, 350));
  try {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  } finally {
    setTimeout(() => iframe.remove(), 60000);
  }
  return { printed: true };
}
