// تنخواه من - منطق اصلی برنامه (کاملاً آفلاین)
import DB from './db.js';
import { parsePurchase, normalizeFa } from './parser.js';
import {
  toEnglishDigits, todayISO, formatJalali, isoToJalali, jalaliToIso, jalaliMonthName,
  jalaliMonthLength, monthFirstOffset, periodStartISO, periodEndISO, dateStamp,
} from './jalali.js';
import {
  parseImportRows, readWorkbookRows, exportExcel, buildImportTemplate,
} from './excel.js';
import {
  isNativePlatform, pickNativePhotos, compressImage, isCancelError, saveBlobFile,
  blobToDataURL, dataURLToBlob,
} from './media.js';
import {
  isSpeechSupported, setSpeechHandlers, prepareSpeech, startSpeech, stopSpeech,
} from './speech.js';
import {
  isOcrSupported, recognizeReceiptImage, extractReceiptInfo, extractReceiptItems,
} from './ocr.js';
import { normalizeCategories } from './categories.js';
import { updateHomeWidget } from './widget.js';
import { buildReportHtml, printReportPdf } from './pdf.js';
import {
  TRIAL_DAYS, SUBSCRIPTION_PRODUCTS, LIFETIME_PRODUCT, isNativeBilling,
  fetchBillingStatus, purchaseSubscription, purchaseLifetime,
} from './billing.js';

const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  purchases: [],
  settings: {
    budget: 0, periodStart: 'month', lastBackupAt: '',
    warnThreshold: 80, theme: 'system', categories: normalizeCategories(),
  },
  undo: { timer: null, onUndo: null },
  view: 'dashboard',
  returnView: 'dashboard',
  currentId: null,
  draftPhotos: [],
  formPhotosLoaded: true,
  formDirty: false,
  formSource: 'manual',
  priceMode: null,
  draftPhotoUrls: [],
  photoModalUrl: null,
  editingPhotoId: null,
  reportRange: 'month',
  pendingImport: null,
  datePicker: { jy: 1405, jm: 9 },
  listening: false,
  voiceBusy: false,
  voiceProcessing: false,
  formVoiceActive: false,
  voiceSession: 0,
  lastPartial: '',
  photoBusy: false,
  pendingPhotoKind: 'invoice',
  pendingPhotoSource: 'camera',
  ocrBusy: false,
  ocrSuggestion: null,
  ocrPhotoId: null,
  ocrRequestId: 0,
  dateTouched: false,
  confirmCallback: null,
  toastTimer: null,
  trialStartAt: '',
  sub: { active: false, productId: '', orderId: '', checkedAt: '' },
  lifetime: { active: false, productId: '', orderId: '', checkedAt: '' },
  prices: {},
  billingBusy: false,
};

const faNum = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

function fmtNum(n) {
  const v = Number(n);
  return faNum.format(Number.isFinite(v) ? v : 0);
}
function money(n) {
  return fmtNum(Math.round(Number(n) || 0)) + ' تومان';
}
function num(v) {
  const s = toEnglishDigits(String(v == null ? '' : v)).replace(/[,٬\s]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}
function inputNum(id) { return num($(id).value); }
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function cleanNum(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  return String(Math.round(v * 100) / 100);
}
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
function newId(prefix = 'p') {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return prefix + '_' + globalThis.crypto.randomUUID();
    }
  } catch (e) { /* ignore */ }
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}
function nowIso() { return new Date().toISOString(); }

function cleanTaxId(v) {
  return toEnglishDigits(String(v || '')).replace(/[\s-]/g, '');
}

function normalizePurchase(raw) {
  const q = Number(raw && raw.qty);
  const up = Number(raw && raw.unitPrice);
  const tp = Number(raw && raw.totalPrice);
  const now = nowIso();
  const source = ['manual', 'voice', 'photo', 'excel', 'mixed'].includes(raw && raw.source) ? raw.source : 'manual';
  return {
    id: raw && raw.id ? String(raw.id) : newId('p'),
    name: String((raw && raw.name) || '').trim() || 'بدون نام',
    qty: q > 0 ? q : 1,
    unit: String((raw && raw.unit) || '').trim(),
    store: String((raw && raw.store) || '').trim(),
    category: String((raw && raw.category) || '').trim(),
    unitPrice: Number.isFinite(up) && up > 0 ? round2(up) : 0,
    totalPrice: Number.isFinite(tp) && tp > 0 ? round2(tp) : 0,
    requestCode: String((raw && raw.requestCode) || '').trim(),
    taxId: cleanTaxId(raw && raw.taxId),
    note: String((raw && raw.note) || '').trim(),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String((raw && raw.date) || '')) ? raw.date : todayISO(),
    status: raw && raw.status === 'pending' ? 'pending' : 'done',
    source,
    photoCount: Math.max(0, Math.floor(Number(raw && raw.photoCount) || 0)),
    createdAt: (raw && raw.createdAt) || now,
    updatedAt: (raw && raw.updatedAt) || (raw && raw.createdAt) || now,
  };
}

function sortPurchases() {
  state.purchases.sort((a, b) => {
    const d = String(b.date || '').localeCompare(String(a.date || ''));
    if (d !== 0) return d;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

function openModal(id) {
  const el = typeof id === 'string' ? $(id) : id;
  if (el) el.classList.remove('hidden');
}

function closeModalEl(el) {
  if (!el) return;
  if (el.id === 'modal-photo') {
    if (state.photoModalUrl) {
      URL.revokeObjectURL(state.photoModalUrl);
      state.photoModalUrl = null;
    }
    state.editingPhotoId = null;
  }
  if (el.id === 'modal-confirm') state.confirmCallback = null;
  el.classList.add('hidden');
}

function openConfirm(title, body, okText, callback) {
  $('confirm-title').textContent = title;
  $('confirm-body').textContent = body;
  $('confirm-ok').textContent = okText || 'تایید';
  state.confirmCallback = callback;
  openModal('modal-confirm');
}

// ---------- header / dashboard ----------
function spentForPeriod(period) {
  const start = periodStartISO(period);
  const end = todayISO();
  return state.purchases.reduce((sum, p) => {
    if (start && p.date < start) return sum;
    if (p.date > end) return sum;
    return p.totalPrice > 0 ? sum + p.totalPrice : sum;
  }, 0);
}

function backupAgeDays() {
  const raw = state.settings && state.settings.lastBackupAt;
  if (!raw) return null;
  const t = new Date(raw).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}
function backupStatusText() {
  const raw = state.settings && state.settings.lastBackupAt;
  if (!raw || !Number.isFinite(new Date(raw).getTime())) return 'هنوز پشتیبان کامل نگرفته‌اید. داده‌ها و عکس‌ها فقط روی همین گوشی هستند.';
  return 'آخرین پشتیبان کامل: ' + formatJalali(String(raw).slice(0, 10), 'long');
}
function renderBackupAlert() {
  const el = $('backup-alert');
  if (!el) return;
  const age = backupAgeDays();
  const show = state.purchases.length > 0 && (age === null || age >= 30);
  el.classList.toggle('hidden', !show);
  if (!show) { el.innerHTML = ''; return; }
  el.innerHTML = (age === null
    ? '<span>⚠️ هنوز پشتیبان کامل نگرفته‌اید. اگر گوشی خراب شود یا برنامه حذف شود، داده‌ها از بین می‌روند.</span>'
    : `<span>⚠️ ${fmtNum(age)} روز از آخرین پشتیبان کامل گذشته است.</span>`)
    + '<button type="button" class="btn small primary backup-btn" data-action="export-json">پشتیبان بگیرید</button>';
}

function limitInfo() {
  const budget = Number(state.settings.budget) || 0;
  const spent = spentForPeriod(state.settings.periodStart);
  const remaining = budget - spent;
  const pct = budget > 0 ? (spent / budget) * 100 : 0;
  const rawT = Number(state.settings.warnThreshold);
  const warnPct = Number.isFinite(rawT) && rawT >= 0 ? rawT : 80;
  const over = budget > 0 && spent > budget;
  const near = budget > 0 && !over && warnPct > 0 && pct >= warnPct;
  return { budget, spent, remaining, pct, warnPct, over, near };
}

function renderLimitAlert() {
  const el = $('limit-alert');
  if (!el) return;
  const info = limitInfo();
  if (info.over) {
    el.className = 'limit-alert over';
    el.innerHTML = `<span>⛔ تنخواه دوره تمام شده و ${money(Math.abs(info.remaining))} بیشتر از سقف خرج شده است.</span>`;
  } else if (info.near) {
    el.className = 'limit-alert';
    el.innerHTML = `<span>⚠️ ${fmtNum(Math.round(info.pct))}٪ تنخواه دوره مصرف شده؛ ${money(info.remaining)} مانده است.</span>`;
  } else {
    el.className = 'limit-alert hidden';
    el.innerHTML = '';
  }
}

function syncWidget() {
  const info = limitInfo();
  const start = periodStartISO(state.settings.periodStart);
  const end = todayISO();
  const inPeriod = state.purchases.filter(p => (!start || p.date >= start) && p.date <= end);
  const pending = inPeriod.filter(p => p.status === 'pending').length;
  const todayList = state.purchases.filter(p => p.date === end);
  const todaySpent = todayList.reduce((s, p) => s + (p.totalPrice > 0 ? p.totalPrice : 0), 0);
  const last = state.purchases[0] || null;
  const pct = info.budget > 0 ? Math.round((info.spent / info.budget) * 100) : 0;
  const periodLabel = state.settings.periodStart === 'monthly'
    ? 'دوره: ماه میلادی' : state.settings.periodStart === 'all' ? 'دوره: کل خریدها' : 'دوره: ماه شمسی';
  let statusText = 'در محدوده تنخواه';
  if (!state.purchases.length) statusText = 'هنوز خریدی ثبت نشده';
  else if (info.over) statusText = 'بیش از سقف تنخواه';
  else if (info.budget <= 0) statusText = 'بدون سقف تنخواه';
  else if (info.near) statusText = 'نزدیک سقف تنخواه';
  updateHomeWidget({
    remaining: info.budget > 0 || state.purchases.length ? fmtNum(Math.round(info.remaining)) : '—',
    budget: info.budget > 0 ? fmtNum(Math.round(info.budget)) : '—',
    spent: fmtNum(Math.round(info.spent)),
    percent: String(Math.max(0, Math.min(100, pct))),
    percentText: info.budget > 0 ? fmtNum(Math.max(0, pct)) + '٪' : '—',
    over: info.over ? '1' : '0',
    count: fmtNum(inPeriod.length),
    pending: fmtNum(pending),
    today: fmtNum(todayList.length) + ' • ' + money(todaySpent),
    periodLabel,
    statusText,
    lastTitle: last ? last.name : '',
    lastPrice: last ? (last.totalPrice > 0 ? money(last.totalPrice) : 'بدون قیمت') : '',
    lastMeta: last ? [last.store, formatJalali(last.date, 'short')].filter(Boolean).join(' • ') : '',
  });
}

function renderHeader() {
  const info = limitInfo();
  const chip = $('balance-chip');
  if (!info.budget && !state.purchases.length) {
    chip.textContent = 'تنخواه: —';
    chip.title = 'مبلغ تنخواه را در تنظیمات وارد کنید';
  } else {
    chip.textContent = 'مانده: ' + money(info.remaining);
    chip.title = money(info.remaining);
  }
  chip.classList.toggle('warn', info.near || info.over);
  renderLimitAlert();
  syncWidget();
}

function refreshChrome() {
  renderHeader();
}

function renderCurrentView() {
  if (state.view === 'dashboard') renderDashboard();
  else if (state.view === 'list') renderList();
  else if (state.view === 'reports') renderReports();
  else if (state.view === 'settings') fillSettingsForm();
}

function purchaseCard(p) {
  const price = p.totalPrice > 0 ? money(p.totalPrice) : 'بدون قیمت';
  const meta = [];
  meta.push((fmtNum(p.qty) + ' ' + (p.unit || '')).trim());
  if (p.store) meta.push(esc(p.store));
  if (p.category) meta.push('🏷 ' + esc(p.category));
  if (p.requestCode) meta.push('کد ' + esc(p.requestCode));
  if (p.taxId) meta.push('کد ملی/اقتصادی ' + esc(p.taxId));
  meta.push(formatJalali(p.date, 'short'));
  const badges = [];
  if (p.status === 'pending') badges.push('<span class="badge pending">در انتظار تکمیل</span>');
  else badges.push('<span class="badge done">تکمیل‌شده</span>');
  if (p.photoCount > 0) badges.push('<span class="badge photo">📎 ' + fmtNum(p.photoCount) + ' مدرک</span>');
  return `<div class="p-card${p.status === 'pending' ? ' pending' : ''}" data-action="open-purchase" data-id="${esc(p.id)}">
    <div class="p-main">
      <div class="p-name">${esc(p.name)}</div>
      <div class="p-meta">${meta.map(m => `<span>${m}</span>`).join('')}</div>
      <div>${badges.join('')}</div>
    </div>
    <div class="p-side"><div class="p-price${p.totalPrice > 0 ? '' : ' empty'}">${price}</div>
      <div class="p-actions">
        ${p.status === 'pending' ? `<button type="button" class="mini-btn ok" data-action="complete-purchase" data-id="${esc(p.id)}">تکمیل ✓</button>` : ''}
        <button type="button" class="mini-btn" data-action="duplicate-purchase" data-id="${esc(p.id)}">تکرار خرید</button>
      </div>
    </div>
  </div>`;
}

function renderDashboard() {
  const budget = Number(state.settings.budget) || 0;
  const spent = spentForPeriod(state.settings.periodStart);
  const remaining = budget - spent;
  const remainingEl = $('dash-remaining');
  remainingEl.textContent = money(remaining);
  remainingEl.classList.toggle('negative', remaining < 0);
  $('dash-budget').textContent = money(budget);
  $('dash-spent').textContent = money(spent);
  const bar = $('dash-progress');
  const pct = budget > 0 ? Math.min(100, Math.max(0, (spent / budget) * 100)) : 0;
  bar.style.width = pct + '%';
  bar.classList.toggle('over', budget > 0 && spent > budget);

  const today = todayISO();
  $('dash-count').textContent = fmtNum(state.purchases.length);
  $('dash-pending').textContent = fmtNum(state.purchases.filter(p => p.status === 'pending').length);
  $('dash-today').textContent = fmtNum(state.purchases.filter(p => p.date === today).length);
  $('dash-photos').textContent = fmtNum(state.purchases.reduce((s, p) => s + (p.photoCount || 0), 0));

  const pending = state.purchases.filter(p => p.status === 'pending').slice(0, 5);
  $('dash-pending-list').innerHTML = pending.length
    ? pending.map(purchaseCard).join('')
    : '<div class="empty-state">خریدی در انتظار تکمیل نیست.</div>';
  const recent = state.purchases.slice(0, 5);
  $('dash-recent-list').innerHTML = recent.length
    ? recent.map(purchaseCard).join('')
    : '<div class="empty-state">هنوز خریدی ثبت نشده است. با دکمه‌های بالا شروع کنید.</div>';

  renderBackupAlert();
  renderSubscriptionUI();
  renderHeader();
}

// ---------- list ----------
function populateCategoryFilter() {
  const sel = $('filter-category');
  if (!sel) return;
  const cur = sel.value || 'all';
  const names = [];
  const seen = new Set();
  const add = n => { const v = String(n || '').trim(); if (!v || seen.has(v)) return; seen.add(v); names.push(v); };
  for (const c of state.settings.categories) add(c.name);
  for (const p of state.purchases) add(p.category);
  sel.innerHTML = '<option value="all">همه دسته‌ها</option>' +
    names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('') +
    '<option value="__none">بدون دسته</option>';
  sel.value = (cur === 'all' || cur === '__none' || names.includes(cur)) ? cur : 'all';
}

function filteredPurchases() {
  const q = normalizeFa($('search-input').value || '').toLowerCase();
  const status = $('filter-status').value || 'all';
  const cat = ($('filter-category') && $('filter-category').value) || 'all';
  return state.purchases.filter(p => {
    if (status !== 'all' && p.status !== status) return false;
    if (cat !== 'all') {
      if (cat === '__none') { if (p.category) return false; }
      else if ((p.category || '') !== cat) return false;
    }
    if (!q) return true;
    const hay = normalizeFa([p.name, p.store, p.category, p.requestCode, p.taxId, p.note, p.unit].join(' ')).toLowerCase();
    return hay.includes(q);
  });
}

function renderList() {
  populateCategoryFilter();
  const list = filteredPurchases();
  const total = list.reduce((s, p) => s + (p.totalPrice > 0 ? p.totalPrice : 0), 0);
  const noPrice = list.filter(p => !(p.totalPrice > 0)).length;
  $('list-summary').textContent = `${fmtNum(list.length)} خرید • مجموع قیمت‌ها: ${money(total)}` +
    (noPrice ? ` • ${fmtNum(noPrice)} خرید بدون قیمت` : '');
  $('purchase-list').innerHTML = list.length
    ? list.map(purchaseCard).join('')
    : '<div class="empty-state">خریدی با این فیلترها پیدا نشد.</div>';
}

// ---------- reports ----------
function renderBars(containerId, entries) {
  const el = $(containerId);
  if (!entries.length) {
    el.innerHTML = '<div class="empty-inline">داده‌ای برای نمایش نیست.</div>';
    return;
  }
  const sorted = entries.sort((a, b) => b.total - a.total).slice(0, 6);
  const max = Math.max(...sorted.map(e => e.total), 1);
  el.innerHTML = sorted.map(e => {
    const pct = Math.max(4, Math.round((e.total / max) * 100));
    return `<div class="bar-row">
      <div class="bar-top"><span title="${esc(e.label)}">${esc(e.label)}</span><b>${money(e.total)}</b></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
}

function groupSum(items, keyFn, labelFn) {
  const map = new Map();
  for (const p of items) {
    const key = keyFn(p);
    const row = map.get(key) || { label: labelFn(p), total: 0, count: 0 };
    row.total += p.totalPrice;
    row.count += 1;
    map.set(key, row);
  }
  return Array.from(map.values());
}

function renderDailyChart(priced, range) {
  const el = $('report-days');
  if (!priced.length) {
    el.innerHTML = '<div class="empty-inline" style="width:100%;align-self:center;">داده‌ای برای نمایش نیست.</div>';
    return;
  }
  let cols = [];
  if (range === 'today') {
    cols = [{ label: 'امروز', value: priced.reduce((s, p) => s + p.totalPrice, 0) }];
  } else if (range === 'month') {
    const j = isoToJalali(todayISO());
    const len = jalaliMonthLength(j.jy, j.jm);
    const vals = new Array(len).fill(0);
    for (const p of priced) {
      const pj = isoToJalali(p.date);
      if (pj && pj.jy === j.jy && pj.jm === j.jm) vals[pj.jd - 1] += p.totalPrice;
    }
    cols = vals.map((v, i) => {
      const showLabel = i === 0 || (i + 1) % 5 === 0 || i === len - 1;
      return { label: showLabel ? fmtNum(i + 1) : '\u00A0', value: v };
    });
  } else {
    const map = new Map();
    for (const p of priced) map.set(p.date, (map.get(p.date) || 0) + p.totalPrice);
    const dates = Array.from(map.keys()).sort().slice(-14);
    cols = dates.map(d => {
      const parts = String(d).split('-');
      return { label: fmtNum(parts[2]) + '/' + fmtNum(parts[1]), value: map.get(d) || 0 };
    });
  }
  const max = Math.max(...cols.map(c => c.value), 1);
  el.innerHTML = cols.map(c => {
    const px = c.value > 0 ? Math.max(3, Math.round((c.value / max) * 90)) : 0;
    return `<div class="col-wrap" title="${esc(fmtNum(c.value))} تومان">
      <div class="col" style="height:${px}px"></div>
      <div class="col-lbl">${esc(c.label)}</div>
    </div>`;
  }).join('');
}

function reportBounds(range) {
  if (range === 'today') {
    const d = todayISO();
    return { start: d, end: d, label: 'امروز (' + formatJalali(d, 'long') + ')' };
  }
  if (range === 'month') {
    const j = isoToJalali(todayISO());
    return {
      start: periodStartISO('month'),
      end: periodEndISO('month'),
      label: `${jalaliMonthName(j.jm)} ${fmtNum(j.jy)}`,
    };
  }
  return { start: null, end: null, label: 'همه خریدها' };
}

function categoryEntries(priced) {
  const budgets = new Map();
  for (const c of state.settings.categories) budgets.set(c.name, Number(c.budget) || 0);
  const map = new Map();
  for (const p of priced) {
    const key = p.category || '';
    const row = map.get(key) || { label: key || 'بدون دسته', total: 0, count: 0, budget: budgets.get(key) || 0 };
    row.total += p.totalPrice;
    row.count += 1;
    map.set(key, row);
  }
  for (const [name, budget] of budgets) {
    if (budget > 0 && !map.has(name)) map.set(name, { label: name, total: 0, count: 0, budget });
  }
  return Array.from(map.values()).filter(r => r.total > 0 || r.budget > 0).sort((a, b) => b.total - a.total);
}

function renderCategoryBars(priced) {
  const el = $('report-categories');
  if (!el) return;
  const rows = categoryEntries(priced);
  if (!rows.length) {
    el.innerHTML = '<div class="empty-inline">داده‌ای برای نمایش نیست.</div>';
    return;
  }
  const max = Math.max(...rows.map(r => r.total), 1);
  el.innerHTML = rows.map(r => {
    const base = r.budget > 0 ? r.budget : max;
    const pct = Math.max(4, Math.min(100, Math.round((r.total / base) * 100)));
    const over = r.budget > 0 && r.total > r.budget;
    let sub = '';
    if (r.budget > 0) {
      const left = r.budget - r.total;
      sub = `<div class="bar-sub">بودجه: ${money(r.budget)} • ${left >= 0 ? 'مانده: ' + money(left) : 'بیش از بودجه: ' + money(Math.abs(left))}</div>`;
    }
    return `<div class="bar-row">
      <div class="bar-top"><span title="${esc(r.label)}">${esc(r.label)}</span><b>${money(r.total)}</b></div>
      <div class="bar-track"><div class="bar-fill${over ? ' over' : ''}" style="width:${pct}%"></div></div>
      ${sub}
    </div>`;
  }).join('');
}

function renderReports() {
  $$('#report-range .seg-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.range === state.reportRange));
  const bounds = reportBounds(state.reportRange);
  const start = bounds.start;
  const end = bounds.end;
  const inRange = state.purchases.filter(p => {
    if (start && p.date < start) return false;
    if (end && p.date > end) return false;
    return true;
  });
  const priced = inRange.filter(p => p.totalPrice > 0);
  const total = priced.reduce((s, p) => s + p.totalPrice, 0);
  const avg = priced.length ? total / priced.length : 0;
  const noPrice = inRange.filter(p => !(p.totalPrice > 0)).length;

  $('report-summary').innerHTML = `
    <div class="stat-card"><div class="stat-num">${fmtNum(total)}</div><div class="stat-lbl">جمع هزینه (تومان)</div></div>
    <div class="stat-card"><div class="stat-num">${fmtNum(inRange.length)}</div><div class="stat-lbl">تعداد خرید</div></div>
    <div class="stat-card"><div class="stat-num">${fmtNum(avg)}</div><div class="stat-lbl">میانگین هر خرید (تومان)</div></div>`;
  $('report-note').textContent = noPrice
    ? `${fmtNum(noPrice)} خرید بدون قیمت (در انتظار تکمیل) در این بازه هست و در جمع هزینه حساب نشده است.`
    : '';

  renderCategoryBars(priced);
  renderBars('report-stores', groupSum(priced, p => normalizeFa(p.store || '').trim() || '__none', p => p.store || 'نامشخص'));
  renderBars('report-codes', groupSum(priced, p => normalizeFa(p.requestCode || '').trim() || '__none', p => p.requestCode ? 'کد ' + p.requestCode : 'بدون کد'));
  renderBars('report-items', groupSum(priced, p => normalizeFa(p.name).toLowerCase(), p => p.name));
  renderDailyChart(priced, state.reportRange);
}

// ---------- settings ----------
function resolveTheme(theme) {
  if (theme === 'dark' || theme === 'light') return theme;
  try {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch (e) { return 'light'; }
}

let themeMediaBound = false;
function applyTheme(theme) {
  state.settings.theme = theme;
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0b1220' : '#0f766e');
  if (!themeMediaBound && window.matchMedia) {
    themeMediaBound = true;
    try {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if ((state.settings.theme || 'system') === 'system') applyTheme('system');
      });
    } catch (e) { /* ignore */ }
  }
}

function renderCategoryRows(list) {
  const box = $('category-rows');
  if (!box) return;
  const cats = normalizeCategories(list);
  box.innerHTML = cats.map((c, i) => `<div class="cat-row" data-idx="${i}">
    <input class="input cat-name" value="${esc(c.name)}" placeholder="نام دسته">
    <input class="input cat-budget" type="number" inputmode="numeric" min="0" placeholder="بودجه (تومان)" value="${c.budget > 0 ? cleanNum(c.budget) : ''}">
    <button type="button" class="icon-btn danger-text cat-remove" data-action="remove-category" data-idx="${i}" aria-label="حذف دسته">✕</button>
  </div>`).join('');
}

function readCategoryRows() {
  const rows = $$('#category-rows .cat-row');
  const out = [];
  for (const row of rows) {
    const nameEl = row.querySelector('.cat-name');
    const budgetEl = row.querySelector('.cat-budget');
    const name = (nameEl && nameEl.value || '').trim();
    const budget = num(budgetEl && budgetEl.value || '');
    if (name) out.push({ name, budget: Math.max(0, Math.round(budget)) });
  }
  return normalizeCategories(out.length ? out : []);
}

function addCategoryRow() {
  const input = $('new-category');
  if (!input) return;
  const name = input.value.trim();
  if (!name) { showToast('نام دسته جدید را بنویسید.'); input.focus(); return; }
  const cats = readCategoryRows();
  if (cats.some(c => c.name === name)) { showToast('این دسته از قبل هست.'); return; }
  cats.push({ name, budget: 0 });
  renderCategoryRows(cats);
  input.value = '';
}

function removeCategoryRow(idx) {
  const cats = readCategoryRows();
  if (idx < 0 || idx >= cats.length) return;
  cats.splice(idx, 1);
  renderCategoryRows(cats);
}

function refreshCategorySelect(selected) {
  const sel = $('f-category');
  if (!sel) return;
  const names = [];
  const seen = new Set();
  const add = n => { const v = String(n || '').trim(); if (!v || seen.has(v)) return; seen.add(v); names.push(v); };
  for (const c of state.settings.categories) add(c.name);
  for (const p of state.purchases) add(p.category);
  add(selected);
  sel.innerHTML = '<option value="">بدون دسته</option>' + names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  sel.value = selected && names.includes(selected) ? selected : '';
}

function fillSettingsForm() {
  $('set-budget').value = state.settings.budget > 0 ? cleanNum(state.settings.budget) : '';
  $('set-period').value = state.settings.periodStart || 'month';
  const warnEl = $('set-warn');
  if (warnEl) warnEl.value = state.settings.warnThreshold > 0 ? String(state.settings.warnThreshold) : '0';
  const themeEl = $('set-theme');
  if (themeEl) themeEl.value = state.settings.theme || 'system';
  renderCategoryRows(state.settings.categories);
  const bs = $('backup-status');
  if (bs) bs.textContent = backupStatusText();
  renderSubscriptionUI();
}

async function saveSettings() {
  const raw = $('set-budget').value.trim();
  const budget = raw === '' ? 0 : num(raw);
  if (budget < 0) { showToast('مبلغ تنخواه نمی‌تواند منفی باشد.'); return; }
  const period = $('set-period').value;
  const allowed = ['month', 'monthly', 'all'];
  const periodStart = allowed.includes(period) ? period : 'month';
  const warnRaw = $('set-warn') ? $('set-warn').value.trim() : '';
  let warn = warnRaw === '' ? 80 : Math.round(num(warnRaw));
  if (!Number.isFinite(warn)) warn = 80;
  warn = Math.min(100, Math.max(0, warn));
  const themeEl = $('set-theme');
  const theme = themeEl && ['system', 'light', 'dark'].includes(themeEl.value) ? themeEl.value : 'system';
  const categories = readCategoryRows();
  await DB.setSetting('budget', Math.round(budget));
  await DB.setSetting('periodStart', periodStart);
  await DB.setSetting('warnThreshold', warn);
  await DB.setSetting('theme', theme);
  await DB.setSetting('categories', categories);
  state.settings = {
    ...state.settings,
    budget: Math.round(budget), periodStart, warnThreshold: warn, theme, categories,
    lastBackupAt: state.settings.lastBackupAt || '',
  };
  applyTheme(theme);
  renderHeader();
  showToast('تنظیمات ذخیره شد.');
}

// ---------- view switching ----------
const VIEW_SUBTITLES = {
  dashboard: 'ثبت لحظه‌ای خرید',
  list: 'همه خریدها',
  reports: 'گزارش هزینه‌ها',
  settings: 'تنظیمات',
  form: 'ثبت خرید',
};

function cleanupForm() {
  if (state.listening || state.voiceProcessing) {
    stopSpeech().catch(() => {});
  }
  state.voiceSession += 1;
  state.listening = false;
  state.voiceBusy = false;
  state.voiceProcessing = false;
  state.formVoiceActive = false;
  state.lastPartial = '';
  state.formDirty = false;
  state.currentId = null;
  state.draftPhotos = [];
  state.formPhotosLoaded = true;
  state.editingPhotoId = null;
  for (const u of state.draftPhotoUrls) URL.revokeObjectURL(u);
  state.draftPhotoUrls = [];
  if (state.photoModalUrl) {
    URL.revokeObjectURL(state.photoModalUrl);
    state.photoModalUrl = null;
  }
}

function switchView(view) {
  if (!$(('view-' + view))) return;
  if (state.view === 'form' && view !== 'form') cleanupForm();
  state.view = view;
  $$('.view').forEach(v => v.classList.add('hidden'));
  $('view-' + view).classList.remove('hidden');
  $$('#bottom-nav .nav-btn[data-nav]').forEach(btn => btn.classList.toggle('active', btn.dataset.nav === view));
  $('header-sub').textContent = VIEW_SUBTITLES[view] || '';
  if (view === 'dashboard') renderDashboard();
  else if (view === 'list') renderList();
  else if (view === 'reports') renderReports();
  else if (view === 'settings') fillSettingsForm();
  else if (view === 'form') $('header-sub').textContent = state.currentId ? 'ویرایش خرید' : 'ثبت خرید';
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

// ---------- form ----------
function setVal(id, v) { $(id).value = v == null ? '' : String(v); }
function markDirty() { state.formDirty = true; }

function updateDateButton() {
  const iso = $('f-date').value;
  $('f-date-btn').textContent = iso ? formatJalali(iso, 'long') : 'انتخاب تاریخ';
}
function setFormDate(iso) {
  $('f-date').value = iso;
  state.dateTouched = true;
  updateDateButton();
}

function resetVoiceUI() {
  const supported = isSpeechSupported();
  $('mic-btn').classList.remove('listening', 'loading');
  $('voice-title').textContent = 'برای ثبت صوتی بزنید';
  $('voice-hint').textContent = supported
    ? 'دکمه را بزنید، صحبت کنید و دوباره بزنید تا تمام شود. بدون اینترنت و روی گوشی.'
    : 'ثبت صوتی آفلاین در نسخه اندروید فعال است؛ در اینجا جمله را در کادر پایین بنویسید.';
  $('voice-transcript').classList.add('hidden');
  $('voice-transcript').innerHTML = '';
  $('voice-text').value = '';
}

function openForm(id, opts = {}) {
  const existing = id ? state.purchases.find(p => p.id === id) : null;
  const duplicate = !existing && opts.duplicate && typeof opts.duplicate === 'object' ? opts.duplicate : null;
  if (id && !existing) { showToast('خرید پیدا نشد.'); return; }
  if (!existing && !canAddPurchase()) {
    state.returnView = state.view || 'dashboard';
    openSubscriptionModal('locked');
    return;
  }
  if (state.view !== 'form') state.returnView = state.view || 'dashboard';
  state.currentId = existing ? existing.id : null;
  state.formDirty = false;
  state.formSource = existing ? existing.source : (duplicate ? (duplicate.source || 'manual') : 'manual');
  state.priceMode = null;
  state.voiceSession += 1;
  state.listening = false;
  state.voiceBusy = false;
  state.voiceProcessing = false;
  state.formVoiceActive = false;
  state.lastPartial = '';
  state.dateTouched = !!existing;
  resetOcrState();
  refreshSuggestions();

  const prefill = existing || duplicate;
  if (prefill) {
    setVal('f-name', prefill.name);
    setVal('f-qty', cleanNum(prefill.qty));
    setVal('f-unit', prefill.unit);
    setVal('f-store', prefill.store);
    refreshCategorySelect(prefill.category);
    setVal('f-unitprice', prefill.unitPrice > 0 ? cleanNum(prefill.unitPrice) : '');
    setVal('f-total', prefill.totalPrice > 0 ? cleanNum(prefill.totalPrice) : '');
    setVal('f-code', prefill.requestCode);
    setVal('f-taxid', prefill.taxId);
    setVal('f-note', prefill.note);
    setVal('f-date', existing ? (prefill.date || todayISO()) : todayISO());
    $('f-status').checked = prefill.status === 'done';
    if (prefill.unitPrice > 0) {
      state.priceMode = 'unit';
      if (!(prefill.totalPrice > 0)) {
        setVal('f-total', cleanNum(round2(prefill.unitPrice * prefill.qty)));
      }
    } else if (prefill.totalPrice > 0) {
      state.priceMode = 'total';
      setVal('f-unitprice', cleanNum(round2(prefill.totalPrice / prefill.qty)));
    }
  } else {
    setVal('f-name', '');
    setVal('f-qty', '1');
    setVal('f-unit', '');
    setVal('f-store', '');
    refreshCategorySelect('');
    setVal('f-unitprice', '');
    setVal('f-total', '');
    setVal('f-code', '');
    setVal('f-taxid', '');
    setVal('f-note', '');
    setVal('f-date', todayISO());
    $('f-status').checked = true;
  }
  $('form-title').textContent = existing ? 'ویرایش خرید' : (duplicate ? 'ثبت خرید تکراری' : 'ثبت خرید');
  $('form-delete').classList.toggle('hidden', !existing);
  state.draftPhotos = [];
  state.formPhotosLoaded = !existing;
  renderPhotos();
  resetVoiceUI();
  updateDateButton();
  switchView('form');
  if (existing) {
    ensureDraftPhotos().catch(err => console.warn('load photos', err));
  }
  if (opts.voice) startVoice();
  if (opts.photo) pickPhotosFlow('invoice', 'camera');
}

function openDuplicatePurchase(id) {
  const src = state.purchases.find(p => p.id === id);
  if (!src) { showToast('خرید پیدا نشد.'); return; }
  openForm(null, { duplicate: { ...src } });
}

function refreshSuggestions() {
  const fill = (listId, values) => {
    const el = $(listId);
    if (!el) return;
    el.innerHTML = values.map(v => `<option value="${esc(v)}"></option>`).join('');
  };
  const uniq = pick => {
    const seen = new Set();
    const out = [];
    for (const p of state.purchases) {
      const v = String(pick(p) || '').trim();
      const k = normalizeFa(v).toLowerCase();
      if (!v || seen.has(k)) continue;
      seen.add(k);
      out.push(v);
      if (out.length >= 30) break;
    }
    return out;
  };
  fill('store-list', uniq(p => p.store));
  fill('item-list', uniq(p => p.name));
}

async function completePurchase(id) {
  const p = state.purchases.find(x => x.id === id);
  if (!p || p.status !== 'pending') return;
  const rec = normalizePurchase({ ...p, status: 'done', updatedAt: nowIso() });
  await DB.put('purchases', rec);
  const idx = state.purchases.findIndex(x => x.id === id);
  if (idx >= 0) state.purchases[idx] = rec;
  showToast('خرید تکمیل شد.');
  if (state.view === 'dashboard') renderDashboard();
  else if (state.view === 'list') renderList();
  else if (state.view === 'reports') renderReports();
  refreshChrome();
}

function closeForm() {
  if (state.view !== 'form') return;
  if (state.formDirty) {
    openConfirm('دور ریختن تغییرات؟', 'تغییرات ذخیره‌نشده از بین می‌رود.', 'دور بریز', () => {
      state.formDirty = false;
      switchView(state.returnView || 'dashboard');
    });
  } else {
    switchView(state.returnView || 'dashboard');
  }
}

function onFormInput(e) {
  const id = e.target && e.target.id;
  markDirty();
  if (id === 'f-qty') onQtyChange();
  else if (id === 'f-unitprice') onUnitPriceInput();
  else if (id === 'f-total') onTotalInput();
}

function onQtyChange() {
  const qty = inputNum('f-qty');
  if (!(qty > 0)) return;
  const upRaw = $('f-unitprice').value;
  const totalRaw = $('f-total').value;
  if (state.priceMode === 'total' && totalRaw !== '') {
    $('f-unitprice').value = cleanNum(round2(num(totalRaw) / qty));
  } else if (state.priceMode === 'unit' && upRaw !== '') {
    $('f-total').value = cleanNum(round2(num(upRaw) * qty));
  } else if (upRaw !== '' && totalRaw === '') {
    $('f-total').value = cleanNum(round2(num(upRaw) * qty));
  } else if (totalRaw !== '' && upRaw === '') {
    $('f-unitprice').value = cleanNum(round2(num(totalRaw) / qty));
  }
}

function onUnitPriceInput() {
  const raw = $('f-unitprice').value;
  if (raw === '') {
    state.priceMode = $('f-total').value !== '' ? 'total' : null;
    return;
  }
  state.priceMode = 'unit';
  const qty = inputNum('f-qty');
  if (qty > 0) $('f-total').value = cleanNum(round2(num(raw) * qty));
}

function onTotalInput() {
  const raw = $('f-total').value;
  if (raw === '') {
    state.priceMode = $('f-unitprice').value !== '' ? 'unit' : null;
    return;
  }
  state.priceMode = 'total';
  const qty = inputNum('f-qty');
  if (qty > 0) $('f-unitprice').value = cleanNum(round2(num(raw) / qty));
}

async function ensureDraftPhotos() {
  if (state.formPhotosLoaded) return;
  const pid = state.currentId;
  if (!pid) { state.formPhotosLoaded = true; return; }
  const all = await DB.all('photos');
  if (state.currentId !== pid || state.view !== 'form') return;
  const loaded = all.filter(ph => ph.purchaseId === pid).map(ph => ({ ...ph, isNew: false }));
  const loadedIds = new Set(loaded.map(ph => ph.id));
  const newOnes = state.draftPhotos.filter(ph => ph.isNew && !loadedIds.has(ph.id));
  state.draftPhotos = [...loaded, ...newOnes];
  state.formPhotosLoaded = true;
  renderPhotos();
}

function revokeDraftPhotoUrls() {
  for (const u of state.draftPhotoUrls) URL.revokeObjectURL(u);
  state.draftPhotoUrls = [];
}

function renderPhotos() {
  revokeDraftPhotoUrls();
  const box = $('photo-preview');
  if (!state.draftPhotos.length) {
    box.innerHTML = '<div class="photo-empty">هنوز عکسی اضافه نشده است.</div>';
    return;
  }
  box.innerHTML = state.draftPhotos.map(ph => {
    const url = URL.createObjectURL(ph.blob);
    state.draftPhotoUrls.push(url);
    const label = ph.kind === 'receipt' ? 'فیش' : 'فاکتور';
    return `<div class="photo-thumb">
      <img src="${url}" alt="${label} خرید" data-action="open-photo" data-id="${esc(ph.id)}">
      <span class="kind-badge">${label}</span>
      <button type="button" class="rm" data-action="remove-photo" data-id="${esc(ph.id)}" aria-label="حذف عکس">✕</button>
    </div>`;
  }).join('');
}

function addDraftPhoto(kind, blob) {
  const ph = {
    id: newId('ph'), kind: kind === 'receipt' ? 'receipt' : 'invoice', blob, createdAt: nowIso(), isNew: true,
  };
  state.draftPhotos.push(ph);
  if (!state.currentId && state.formSource === 'manual') state.formSource = 'photo';
  markDirty();
  renderPhotos();
  return ph;
}

function removeDraftPhoto(id) {
  if (state.ocrPhotoId === id) resetOcrState();
  const before = state.draftPhotos.length;
  state.draftPhotos = state.draftPhotos.filter(ph => ph.id !== id);
  if (state.draftPhotos.length !== before) {
    renderPhotos();
    markDirty();
  }
}

// ---------- خواندن خودکار عکس (نیمه‌خودکار) ----------
function resetOcrState() {
  state.ocrRequestId += 1;
  state.ocrBusy = false;
  state.ocrSuggestion = null;
  state.ocrPhotoId = null;
  renderOcrCard();
}

function dismissOcr() {
  state.ocrRequestId += 1;
  state.ocrBusy = false;
  state.ocrSuggestion = null;
  state.ocrPhotoId = null;
  renderOcrCard();
}

function ocrConflicts(info) {
  const conflicts = [];
  const curTotal = inputNum('f-total');
  if (info.total > 0 && curTotal > 0 && Math.round(curTotal) !== Math.round(info.total)) conflicts.push('مبلغ');
  const curStore = $('f-store').value.trim();
  if (info.store && curStore && normalizeFa(curStore) !== normalizeFa(info.store)) conflicts.push('فروشگاه');
  const curDate = $('f-date').value;
  if (info.date && curDate && state.dateTouched && curDate !== info.date) conflicts.push('تاریخ');
  return conflicts;
}

function renderOcrCard() {
  const card = $('ocr-card');
  if (!card) return;
  if (!state.ocrBusy && !state.ocrSuggestion) {
    card.classList.add('hidden');
    card.innerHTML = '';
    return;
  }
  card.classList.remove('hidden');
  if (state.ocrBusy) {
    card.innerHTML = `<div class="ocr-head"><span>خواندن عکس</span></div>
      <div class="ocr-loading"><span class="spinner" aria-hidden="true"></span><span>در حال خواندن متن عکس... ممکن است چند ثانیه طول بکشد. می‌توانید فیلدها را دستی پر کنید.</span></div>`;
    return;
  }
  const info = state.ocrSuggestion;
  if (!info) { card.classList.add('hidden'); card.innerHTML = ''; return; }
  if (info.empty) {
    card.innerHTML = `<div class="ocr-head"><span>خواندن عکس نتیجه‌ای نداشت</span></div>
      <div class="ocr-note">${esc(info.error || 'مبلغ، فروشگاه یا تاریخی در این عکس تشخیص داده نشد. می‌توانید با نور بهتر دوباره عکس بگیرید یا فیلدها را دستی پر کنید.')}</div>
      <div class="ocr-actions"><button type="button" class="btn small" data-action="dismiss-ocr">بستن</button></div>`;
    return;
  }
  const rows = [];
  if (info.total > 0) rows.push(`<div class="ocr-row"><span class="lbl">مبلغ کل (تومان)</span><span class="val">${esc(fmtNum(info.total))} تومان</span></div>`);
  if (info.store) rows.push(`<div class="ocr-row"><span class="lbl">فروشگاه</span><span class="val">${esc(info.store)}</span></div>`);
  if (info.date) rows.push(`<div class="ocr-row"><span class="lbl">تاریخ خرید (شمسی)</span><span class="val">${esc(formatJalali(info.date, 'long'))}</span></div>`);
  const notes = [];
  if (info.rialConverted && info.total > 0) notes.push(`مبلغ در عکس ${esc(fmtNum(info.originalAmount))} ریال بود؛ به تومان تبدیل شد.`);
  if (info.dateNote) notes.push(esc(info.dateNote));
  if (info.amountLabel === 'بزرگ‌ترین مبلغ') notes.push('برچسب مبلغ در عکس پیدا نشد؛ بزرگ‌ترین عدد معتبر پیشنهاد شده است.');
  else if (info.amountLabel) notes.push(`برچسب مبلغ در عکس: «${esc(info.amountLabel)}»`);
  const conflicts = ocrConflicts(info);
  const hasHeader = info.total > 0 || !!info.store || !!info.date;
  const items = Array.isArray(info.items) ? info.items : [];
  const itemsHtml = items.length ? `<div class="ocr-items">
      <div class="ocr-items-head">اقلام خوانده‌شده از فاکتور (${fmtNum(items.length)} مورد) — هر کدام را خواستید انتخاب کنید و به‌عنوان خرید جداگانه ثبت کنید:</div>
      ${items.map((it, i) => `<label class="ocr-item">
        <input type="checkbox" class="ocr-item-check" data-idx="${i}" checked>
        <span class="ocr-item-name">${esc(it.name)}</span>
        <span class="ocr-item-meta">${esc(fmtNum(it.qty))}${it.unit ? ' ' + esc(it.unit) : ''} × ${esc(fmtNum(it.unitPrice))} = <b>${esc(money(it.totalPrice))}</b></span>
      </label>`).join('')}
      <div class="ocr-actions" style="margin-top:6px;">
        <button type="button" class="btn small" data-action="apply-ocr-items">ثبت اقلام انتخاب‌شده به‌عنوان خرید</button>
      </div>
    </div>` : '';
  card.innerHTML = `<div class="ocr-head"><span>پیشنهاد از عکس</span><span>📷</span></div>
    <div class="ocr-rows">${rows.join('')}</div>
    ${notes.length ? `<div class="ocr-note">${notes.join('<br>')}</div>` : ''}
    ${conflicts.length ? `<label class="ocr-replace"><input type="checkbox" id="ocr-replace"><span>جایگزینی مقادیر فعلی فرم (${esc(conflicts.join('، '))})</span></label>` : ''}
    ${hasHeader ? `<div class="ocr-actions">
      <button type="button" class="btn small primary" data-action="apply-ocr">اعمال در فرم</button>
      <button type="button" class="btn small" data-action="dismiss-ocr">نادیده گرفتن</button>
    </div>
    <div class="ocr-note">پس از اعمال، می‌توانید فیلدها را اصلاح کنید. خرید فقط با دکمه «ذخیره خرید» ثبت می‌شود.</div>` : ''}
    ${itemsHtml}
    ${info.rawText ? `<details class="ocr-raw"><summary>متن خوانده‌شده از عکس</summary><pre>${esc(info.rawText.slice(0, 1200))}</pre></details>` : ''}`;
}

async function readPhotoForSuggestion(photo) {
  state.ocrRequestId += 1;
  const requestId = state.ocrRequestId;
  state.ocrPhotoId = photo.id;
  state.ocrSuggestion = null;
  state.ocrBusy = true;
  renderOcrCard();
  if (!isOcrSupported()) {
    state.ocrBusy = false;
    state.ocrPhotoId = null;
    renderOcrCard();
    return;
  }
  try {
    const dataUrl = await blobToDataURL(photo.blob);
    const text = await recognizeReceiptImage(dataUrl);
    if (requestId !== state.ocrRequestId || state.view !== 'form') return;
    if (!state.draftPhotos.some(ph => ph.id === photo.id)) {
      state.ocrBusy = false;
      state.ocrSuggestion = null;
      renderOcrCard();
      return;
    }
    const info = extractReceiptInfo(text);
    const items = extractReceiptItems(text);
    const empty = !(info.total > 0) && !info.store && !info.date && !items.length;
    state.ocrBusy = false;
    state.ocrSuggestion = { ...info, items, empty, photoId: photo.id };
    renderOcrCard();
    const card = $('ocr-card');
    if (card && typeof card.scrollIntoView === 'function') {
      try { card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }
    if (empty) showToast('از این عکس مبلغ، فروشگاه یا تاریخ تشخیص داده نشد.');
  } catch (err) {
    if (requestId !== state.ocrRequestId || state.view !== 'form') return;
    state.ocrBusy = false;
    state.ocrSuggestion = {
      empty: true, photoId: photo.id, rawText: '',
      error: 'خواندن متن عکس ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'),
    };
    renderOcrCard();
  }
}

function applyOcrSuggestion() {
  const info = state.ocrSuggestion;
  if (!info || info.empty) return;
  const replaceBox = $('ocr-replace');
  const replace = !!(replaceBox && replaceBox.checked);
  let applied = 0;
  let skipped = 0;
  if (info.total > 0) {
    const cur = inputNum('f-total');
    if (replace || !(cur > 0)) {
      $('f-total').value = cleanNum(info.total);
      state.priceMode = 'total';
      onTotalInput();
      applied += 1;
    } else if (Math.round(cur) !== Math.round(info.total)) skipped += 1;
  }
  if (info.store) {
    const cur = $('f-store').value.trim();
    if (replace || !cur) {
      $('f-store').value = info.store;
      applied += 1;
    } else if (normalizeFa(cur) !== normalizeFa(info.store)) skipped += 1;
  }
  if (info.date) {
    const cur = $('f-date').value;
    if (replace || !state.dateTouched || !cur) {
      setFormDate(info.date);
      applied += 1;
    } else if (cur !== info.date) skipped += 1;
  }
  if (!applied && !skipped) { showToast('موردی برای اعمال نیست.'); return; }
  if (applied) markDirty();
  if (skipped > 0) {
    showToast(applied
      ? 'بخشی از پیشنهادها اعمال شد. برای جایگزینی مقادیر قبلی، گزینه جایگزینی را فعال کنید.'
      : 'فیلدهای مرتبط از قبل پر هستند. برای جایگزینی، گزینه جایگزینی را فعال کنید و دوباره اعمال کنید.');
    if (applied) renderOcrCard();
    return;
  }
  state.ocrSuggestion = null;
  state.ocrPhotoId = null;
  renderOcrCard();
  showToast('پیشنهادهای عکس در فرم قرار گرفت؛ لطفاً بررسی و در صورت نیاز اصلاح کنید.');
}

async function applyOcrItems() {
  const info = state.ocrSuggestion;
  if (!info || !Array.isArray(info.items) || !info.items.length) return;
  const chosen = [];
  $$('.ocr-item-check').forEach(box => {
    const idx = Number(box.dataset.idx);
    if (box.checked && info.items[idx]) chosen.push(info.items[idx]);
  });
  if (!chosen.length) { showToast('حداقل یک قلم را انتخاب کنید.'); return; }
  try {
    const now = nowIso();
    const editingExisting = !!state.currentId;
    const attachPhotos = !editingExisting && state.draftPhotos.length > 0;
    const photos = attachPhotos ? state.draftPhotos.map(ph => ({ ...ph })) : [];
    const store = info.store || ($('f-store') ? $('f-store').value.trim() : '');
    const date = info.date || ($('f-date') ? $('f-date').value : '') || todayISO();
    const category = $('f-category') ? $('f-category').value.trim() : '';
    const taxId = $('f-taxid') ? cleanTaxId($('f-taxid').value) : '';
    const status = $('f-status') && !$('f-status').checked ? 'pending' : 'done';
    const saved = [];
    for (let i = 0; i < chosen.length; i += 1) {
      const it = chosen[i];
      const rec = normalizePurchase({
        id: newId('p'),
        name: it.name,
        qty: it.qty,
        unit: it.unit || '',
        store,
        category,
        taxId,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
        date,
        status,
        source: 'photo',
        photoCount: i === 0 ? photos.length : 0,
        note: 'از اقلام فاکتور خوانده‌شده',
        createdAt: now,
        updatedAt: now,
      });
      await DB.put('purchases', rec);
      saved.push(rec);
    }
    if (photos.length) {
      const firstId = saved[0].id;
      for (const ph of photos) {
        await DB.put('photos', {
          id: ph.id,
          purchaseId: firstId,
          kind: ph.kind === 'receipt' ? 'receipt' : 'invoice',
          blob: ph.blob,
          createdAt: ph.createdAt || now,
        });
      }
    }
    state.purchases.push(...saved);
    sortPurchases();
    refreshSuggestions();
    resetOcrState();
    if (attachPhotos) {
      state.draftPhotos = [];
      renderPhotos();
    }
    refreshChrome();
    showToast(`${fmtNum(saved.length)} قلم به‌عنوان خرید ثبت شد.`);
    if (!editingExisting) {
      state.formDirty = false;
      state.draftPhotos = [];
      switchView('list');
    }
  } catch (err) {
    console.error('ocr items save failed', err);
    showToast('ثبت اقلام ممکن نشد.');
  }
}

function openPhotoModal(id) {
  const ph = state.draftPhotos.find(p => p.id === id);
  if (!ph) return;
  if (state.photoModalUrl) URL.revokeObjectURL(state.photoModalUrl);
  state.photoModalUrl = URL.createObjectURL(ph.blob);
  state.editingPhotoId = id;
  $('photo-modal-img').src = state.photoModalUrl;
  $('photo-kind-edit').value = ph.kind === 'receipt' ? 'receipt' : 'invoice';
  $('photo-modal-title').textContent = ph.kind === 'receipt' ? 'فیش خرید' : 'فاکتور خرید';
  openModal('modal-photo');
}

function onPhotoKindChange() {
  const ph = state.draftPhotos.find(p => p.id === state.editingPhotoId);
  if (!ph) return;
  ph.kind = $('photo-kind-edit').value === 'receipt' ? 'receipt' : 'invoice';
  $('photo-modal-title').textContent = ph.kind === 'receipt' ? 'فیش خرید' : 'فاکتور خرید';
  renderPhotos();
  markDirty();
}

function deletePhotoFromModal() {
  const id = state.editingPhotoId;
  if (id) removeDraftPhoto(id);
  closeModalEl($('modal-photo'));
}

async function pickPhotosFlow(kind, source) {
  const safeKind = kind === 'receipt' ? 'receipt' : 'invoice';
  if (!isNativePlatform()) {
    state.pendingPhotoKind = safeKind;
    state.pendingPhotoSource = source;
    const input = source === 'camera' ? $('file-camera') : $('file-gallery');
    input.value = '';
    input.click();
    return;
  }
  if (state.photoBusy) return;
  state.photoBusy = true;
  try {
    const blobs = await pickNativePhotos(source);
    let added = 0;
    let ocrTarget = null;
    for (const b of blobs) {
      try {
        const compressed = await compressImage(b);
        const ph = addDraftPhoto(safeKind, compressed);
        if (!ocrTarget) ocrTarget = ph;
        added += 1;
      } catch (err) {
        console.warn('compress photo failed', err);
      }
    }
    if (added) {
      showToast(`${fmtNum(added)} عکس اضافه شد.`);
      if (ocrTarget) readPhotoForSuggestion(ocrTarget);
    } else if (source === 'gallery') {
      showToast('عکسی انتخاب نشد.');
    }
  } catch (err) {
    if (!isCancelError(err)) showToast('گرفتن عکس انجام نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  } finally {
    state.photoBusy = false;
  }
}

async function onPhotoInputChange(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  let added = 0;
  for (const file of files) {
    if (!file.type || !file.type.startsWith('image/')) continue;
    try {
      const compressed = await compressImage(file);
      addDraftPhoto(state.pendingPhotoKind, compressed);
      added += 1;
    } catch (err) {
      console.warn('read photo failed', err);
    }
  }
  if (added) showToast(`${fmtNum(added)} عکس اضافه شد.`);
  else showToast('خواندن عکس ممکن نشد.');
}

// ---------- voice ----------
function updateVoiceUI(mode, title, hint) {
  const mic = $('mic-btn');
  mic.classList.toggle('listening', mode === 'listening');
  mic.classList.toggle('loading', mode === 'preparing' || mode === 'processing');
  if (title) $('voice-title').textContent = title;
  if (hint) $('voice-hint').textContent = hint;
}

function speechErrorMessage(err) {
  const raw = String(err && err.message ? err.message : err || '').trim();
  const low = raw.toLowerCase();
  if (low.includes('permission') || low.includes('denied') || low.includes('مجوز')) {
    return 'اجازه دسترسی به میکروفون داده نشد. در تنظیمات گوشی اجازه میکروفون را فعال کنید.';
  }
  return raw || 'خطای نامشخص';
}

const speechHandlers = {
  onPartial(text) {
    if (!state.formVoiceActive) return;
    state.lastPartial = text;
    const box = $('voice-transcript');
    box.classList.remove('hidden');
    box.innerHTML = '<b>شنیده شد:</b> ' + esc(text);
    if (state.listening) $('voice-title').textContent = 'در حال گوش دادن...';
  },
  onResult(text) {
    if (!state.formVoiceActive) return;
    finishVoice(text);
  },
  onError(message) {
    if (!state.formVoiceActive) return;
    state.listening = false;
    state.voiceBusy = false;
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    updateVoiceUI('idle', 'ثبت صوتی انجام نشد', 'دوباره امتحان کنید یا جمله را تایپ کنید.');
    showToast('خطای ثبت صوتی: ' + speechErrorMessage(message));
  },
};

async function toggleVoice() {
  if (state.listening) { await stopVoice(); return; }
  if (state.voiceBusy || state.voiceProcessing) return;
  await startVoice();
}

async function startVoice() {
  if (!isSpeechSupported()) {
    showToast('ثبت صوتی آفلاین فقط در نسخه اندروید فعال است. جمله را در کادر پایین تایپ کنید.');
    $('voice-text').focus();
    return;
  }
  if (state.listening || state.voiceBusy) return;
  const session = state.voiceSession;
  state.voiceBusy = true;
  state.formVoiceActive = true;
  state.lastPartial = '';
  $('voice-transcript').classList.add('hidden');
  $('voice-transcript').innerHTML = '';
  updateVoiceUI('preparing', 'در حال آماده‌سازی تشخیص گفتار آفلاین...', 'بار اول ممکن است چند ثانیه طول بکشد.');
  try {
    await prepareSpeech();
    if (session !== state.voiceSession || state.view !== 'form') { state.voiceBusy = false; return; }
    updateVoiceUI('preparing', 'در حال باز کردن میکروفون...', 'اگر اجازه خواسته شد، اجازه بدهید.');
    await startSpeech();
    if (session !== state.voiceSession || state.view !== 'form') {
      stopSpeech().catch(() => {});
      state.voiceBusy = false;
      return;
    }
    state.voiceBusy = false;
    state.listening = true;
    updateVoiceUI('listening', 'در حال گوش دادن...', 'صحبت کنید؛ برای پایان دوباره دکمه را بزنید.');
  } catch (err) {
    state.voiceBusy = false;
    state.listening = false;
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    const msg = speechErrorMessage(err);
    updateVoiceUI('idle', 'شروع ثبت صوتی ممکن نشد', msg);
    showToast('شروع ثبت صوتی ممکن نشد: ' + msg);
  }
}

async function stopVoice() {
  if (!state.listening) return;
  state.listening = false;
  state.voiceProcessing = true;
  updateVoiceUI('processing', 'در حال پردازش...', 'لحظه‌ای صبر کنید.');
  try {
    await stopSpeech();
  } catch (err) {
    state.voiceProcessing = false;
    state.formVoiceActive = false;
    updateVoiceUI('idle', 'پردازش صدا ممکن نشد', 'دوباره امتحان کنید یا جمله را تایپ کنید.');
    showToast('پردازش صدا ممکن نشد: ' + speechErrorMessage(err));
    return;
  }
  const session = state.voiceSession;
  setTimeout(() => {
    if (state.voiceProcessing && state.voiceSession === session && state.formVoiceActive) {
      finishVoice(state.lastPartial || '');
    }
  }, 5000);
}

function finishVoice(text) {
  const recognized = String(text || '').trim() || String(state.lastPartial || '').trim();
  state.listening = false;
  state.voiceBusy = false;
  state.voiceProcessing = false;
  state.formVoiceActive = false;
  $('mic-btn').classList.remove('listening', 'loading');
  if (!recognized) {
    updateVoiceUI('idle', 'صدایی تشخیص داده نشد', 'دوباره امتحان کنید یا جمله را تایپ کنید.');
    showToast('صدایی تشخیص داده نشد. دوباره امتحان کنید.');
    return;
  }
  const box = $('voice-transcript');
  box.classList.remove('hidden');
  box.innerHTML = '<b>متن تشخیص‌داده‌شده:</b> ' + esc(recognized);
  $('voice-text').value = recognized;
  const parsed = parsePurchase(recognized);
  const changed = applyParsed(parsed, true);
  updateVoiceUI('idle', 'ثبت صوتی تمام شد', 'دوباره بزنید تا جمله دیگری بگویید، یا فیلدها را ویرایش کنید.');
  if (changed) showToast('فیلدها از صدا پر شد؛ لطفاً بررسی و ذخیره کنید.');
  else showToast('از این جمله فیلدی تشخیص داده نشد؛ فیلدها را دستی پر کنید.');
}

function applyParsed(parsed, fromVoice) {
  let changed = false;
  if (parsed.name) { $('f-name').value = parsed.name; changed = true; }
  if (parsed.qty > 0) { $('f-qty').value = cleanNum(parsed.qty); changed = true; }
  if (parsed.unit) { $('f-unit').value = parsed.unit; changed = true; }
  if (parsed.store) { $('f-store').value = parsed.store; changed = true; }
  if (parsed.requestCode) { $('f-code').value = parsed.requestCode; changed = true; }
  if (parsed.taxId) { $('f-taxid').value = parsed.taxId; changed = true; }
  if (parsed.note) { $('f-note').value = parsed.note; changed = true; }
  if (parsed.date) { setFormDate(parsed.date); changed = true; }
  if (parsed.unitPrice > 0 || parsed.total > 0) {
    const qty = inputNum('f-qty') > 0 ? inputNum('f-qty') : 1;
    const up = parsed.unitPrice > 0 ? parsed.unitPrice : Math.round(parsed.total / qty);
    const total = parsed.total > 0 ? parsed.total : Math.round(up * qty);
    $('f-unitprice').value = cleanNum(up);
    $('f-total').value = cleanNum(total);
    state.priceMode = parsed.unitPriceExplicit ? 'unit' : 'total';
    changed = true;
  }
  if (changed) {
    if (fromVoice) state.formSource = 'voice';
    markDirty();
  }
  return changed;
}

function parseTyped() {
  const text = $('voice-text').value.trim();
  if (!text) { showToast('جمله‌ای بنویسید.'); return; }
  const parsed = parsePurchase(text);
  const box = $('voice-transcript');
  box.classList.remove('hidden');
  box.innerHTML = '<b>جمله:</b> ' + esc(text);
  const changed = applyParsed(parsed, false);
  if (changed) showToast('فیلدها پر شد؛ بررسی و ذخیره کنید.');
  else showToast('فیلدی از این جمله تشخیص داده نشد؛ لطفاً کامل‌تر بنویسید.');
}

// ---------- date picker ----------
function renderDatePicker() {
  const { jy, jm } = state.datePicker;
  $('date-title').textContent = jalaliMonthName(jm) + ' ' + fmtNum(jy);
  const sel = isoToJalali($('f-date').value);
  const len = jalaliMonthLength(jy, jm);
  const offset = monthFirstOffset(jy, jm);
  const today = todayISO();
  let html = '';
  for (let i = 0; i < offset; i += 1) html += '<button type="button" class="date-cell empty" tabindex="-1" aria-hidden="true"></button>';
  for (let d = 1; d <= len; d += 1) {
    const iso = jalaliToIso(jy, jm, d);
    const cls = ['date-cell'];
    if (sel && sel.jy === jy && sel.jm === jm && sel.jd === d) cls.push('selected');
    if (iso === today) cls.push('today');
    html += `<button type="button" class="${cls.join(' ')}" data-action="pick-date" data-day="${d}">${fmtNum(d)}</button>`;
  }
  $('date-grid').innerHTML = html;
}

function openDatePicker() {
  const j = isoToJalali($('f-date').value) || isoToJalali(todayISO());
  state.datePicker = { jy: j.jy, jm: j.jm };
  renderDatePicker();
  openModal('modal-date');
}

function moveDatePicker(delta) {
  let { jy, jm } = state.datePicker;
  jm += delta;
  if (jm < 1) { jm = 12; jy -= 1; }
  if (jm > 12) { jm = 1; jy += 1; }
  state.datePicker = { jy, jm };
  renderDatePicker();
}

function pickDate(day) {
  const { jy, jm } = state.datePicker;
  setFormDate(jalaliToIso(jy, jm, day));
  closeModalEl($('modal-date'));
  markDirty();
}

function pickToday() {
  setFormDate(todayISO());
  closeModalEl($('modal-date'));
  markDirty();
}

// ---------- save / delete purchase ----------
async function saveForm(e) {
  e.preventDefault();
  if (!state.currentId && !canAddPurchase()) {
    openSubscriptionModal('locked');
    return;
  }
  const name = $('f-name').value.trim();
  if (!name) { showToast('نام خرید را وارد کنید.'); $('f-name').focus(); return; }
  const taxId = cleanTaxId($('f-taxid').value);
  if ($('f-status').checked && !taxId) { showToast('کد ملی / شماره اقتصادی را وارد کنید.'); $('f-taxid').focus(); return; }
  try {
    await ensureDraftPhotos();
  } catch (err) {
    console.warn(err);
  }
  const existing = state.currentId ? state.purchases.find(p => p.id === state.currentId) : null;
  const now = nowIso();
  let qty = inputNum('f-qty');
  if (!(qty > 0)) qty = 1;
  let unitPrice = Math.max(0, round2(inputNum('f-unitprice')));
  let total = Math.max(0, round2(inputNum('f-total')));
  if (!(total > 0) && unitPrice > 0) total = round2(unitPrice * qty);
  if (!(unitPrice > 0) && total > 0) unitPrice = round2(total / qty);

  const rec = normalizePurchase({
    id: existing ? existing.id : newId('p'),
    name,
    qty,
    unit: $('f-unit').value.trim(),
    store: $('f-store').value.trim(),
    category: $('f-category') ? $('f-category').value.trim() : '',
    unitPrice,
    totalPrice: total,
    requestCode: $('f-code').value.trim(),
    taxId,
    note: $('f-note').value.trim(),
    date: $('f-date').value || todayISO(),
    status: $('f-status').checked ? 'done' : 'pending',
    source: existing ? existing.source : state.formSource,
    photoCount: state.draftPhotos.length,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  });
  rec.photoCount = state.draftPhotos.length;

  try {
    await DB.put('purchases', rec);
    const oldPhotos = await DB.all('photos');
    const keepIds = new Set(state.draftPhotos.map(ph => ph.id));
    for (const ph of oldPhotos) {
      if (ph.purchaseId === rec.id && !keepIds.has(ph.id)) await DB.del('photos', ph.id);
    }
    for (const ph of state.draftPhotos) {
      await DB.put('photos', {
        id: ph.id,
        purchaseId: rec.id,
        kind: ph.kind === 'receipt' ? 'receipt' : 'invoice',
        blob: ph.blob,
        createdAt: ph.createdAt || now,
      });
    }
    const idx = state.purchases.findIndex(p => p.id === rec.id);
    if (idx >= 0) state.purchases[idx] = rec;
    else state.purchases.push(rec);
    sortPurchases();
    refreshSuggestions();
    state.formDirty = false;
    state.currentId = null;
    resetOcrState();
    showToast(existing ? 'خرید ویرایش شد.' : 'خرید ذخیره شد.');
    switchView(state.returnView || 'dashboard');
    refreshChrome();
  } catch (err) {
    console.error('save purchase failed', err);
    showToast('ذخیره‌سازی ممکن نشد. ممکن است فضای گوشی پر باشد.');
  }
}

function hideUndoBar() {
  const bar = $('undo-bar');
  if (bar) bar.classList.add('hidden');
  if (state.undo.timer) { clearTimeout(state.undo.timer); state.undo.timer = null; }
  state.undo.onUndo = null;
}

function showUndoBar(text, onUndo) {
  const bar = $('undo-bar');
  if (!bar) return;
  if (state.undo.timer) clearTimeout(state.undo.timer);
  state.undo.onUndo = onUndo;
  const txt = $('undo-text');
  if (txt) txt.textContent = text;
  bar.classList.remove('hidden');
  state.undo.timer = setTimeout(hideUndoBar, 8000);
}

async function undoDelete() {
  const fn = state.undo.onUndo;
  hideUndoBar();
  if (fn) await fn();
}

function confirmDeleteCurrent() {
  const id = state.currentId;
  if (!id) return;
  openConfirm('حذف این خرید؟', 'این خرید و عکس‌های آن حذف می‌شود. تا چند ثانیه امکان برگرداندن دارید.', 'حذف', async () => {
    try {
      const rec = state.purchases.find(p => p.id === id);
      if (!rec) return;
      const allPhotos = await DB.all('photos');
      const removedPhotos = allPhotos.filter(ph => ph.purchaseId === id).map(ph => ({ ...ph }));
      await DB.del('purchases', id);
      for (const ph of removedPhotos) await DB.del('photos', ph.id);
      state.purchases = state.purchases.filter(p => p.id !== id);
      state.formDirty = false;
      state.currentId = null;
      state.draftPhotos = [];
      switchView(state.returnView || 'dashboard');
      refreshChrome();
      showUndoBar('خرید حذف شد.', async () => {
        try {
          await DB.put('purchases', rec);
          for (const ph of removedPhotos) await DB.put('photos', ph);
          if (!state.purchases.some(p => p.id === rec.id)) state.purchases.push(rec);
          sortPurchases();
          refreshSuggestions();
          renderCurrentView();
          refreshChrome();
          showToast('خرید برگردانده شد.');
        } catch (err2) {
          console.error(err2);
          showToast('برگرداندن خرید ممکن نشد.');
        }
      });
    } catch (err) {
      console.error(err);
      showToast('حذف خرید ممکن نشد.');
    }
  });
}

// ---------- Excel import / export ----------
function showImportModal() {
  if (!canAddPurchase()) { openSubscriptionModal('locked'); return; }
  state.pendingImport = null;
  $('excel-input').value = '';
  $('excel-input').disabled = false;
  $('import-preview').classList.add('hidden');
  $('import-preview').innerHTML = '';
  $('import-dupe-row').classList.add('hidden');
  $('import-skip-dupes').checked = true;
  const btn = $('import-main-btn');
  btn.disabled = false;
  btn.textContent = 'بررسی فایل';
  openModal('modal-import');
}

function onExcelInputChange() {
  state.pendingImport = null;
  $('import-preview').classList.add('hidden');
  $('import-preview').innerHTML = '';
  $('import-dupe-row').classList.add('hidden');
  const btn = $('import-main-btn');
  btn.disabled = false;
  btn.textContent = 'بررسی فایل';
}

function updateImportButton() {
  const btn = $('import-main-btn');
  const p = state.pendingImport;
  if (!p) { btn.disabled = false; btn.textContent = 'بررسی فایل'; return; }
  const skip = $('import-skip-dupes').checked;
  const count = p.valid.length + (skip ? 0 : p.duplicates.length);
  btn.disabled = count === 0;
  btn.textContent = count > 0 ? `ثبت ${fmtNum(count)} ردیف` : 'ردیفی برای ثبت نیست';
}

function importRowHtml(rec, isDup) {
  const price = rec.totalPrice > 0 ? money(rec.totalPrice) : 'بدون قیمت (در انتظار تکمیل)';
  const qty = fmtNum(rec.qty) + ' ' + (rec.unit || '');
  return `<div class="import-row">
    <span class="main">${isDup ? '↺ ' : ''}${esc(rec.name)} <small style="color:var(--muted)">${esc(qty.trim())}${rec.requestCode ? ' • کد ' + esc(rec.requestCode) : ''}</small></span>
    <span class="side">${isDup ? 'تکراری • ' : ''}${price}</span>
  </div>`;
}

function renderImportPreview(p) {
  const box = $('import-preview');
  box.classList.remove('hidden');
  const parts = [];
  parts.push(`<div class="import-stats">
    <span class="import-stat ok">سالم: ${fmtNum(p.valid.length)}</span>
    <span class="import-stat warn">تکراری: ${fmtNum(p.duplicates.length)}</span>
    <span class="import-stat bad">نامعتبر: ${fmtNum(p.invalidCount)}</span>
    <span class="import-stat" style="background:#e2e8f0;color:#334155;">کل ردیف‌ها: ${fmtNum(p.totalRows)}</span>
  </div>`);
  if (!p.totalRows) {
    parts.push('<div class="empty-inline">ردیف داده‌ای در فایل پیدا نشد. سرستون‌ها را بررسی کنید و داده‌ها را زیر آن‌ها وارد کنید.</div>');
  } else {
    for (const rec of p.valid.slice(0, 6)) parts.push(importRowHtml(rec, false));
    for (const rec of p.duplicates.slice(0, 3)) parts.push(importRowHtml(rec, true));
    if (p.valid.length + p.duplicates.length > 9) parts.push('<div class="empty-inline">فقط تعدادی از ردیف‌ها برای پیش‌نمایش نشان داده شده است.</div>');
    if (!p.valid.length && !p.duplicates.length) parts.push('<div class="empty-inline">ردیف قابل ثبتی وجود ندارد.</div>');
  }
  box.innerHTML = parts.join('');
  const dupeRow = $('import-dupe-row');
  dupeRow.classList.toggle('hidden', p.duplicates.length === 0);
  updateImportButton();
}

async function doImportClick() {
  if (state.pendingImport) { await commitImport(); return; }
  const file = $('excel-input').files && $('excel-input').files[0];
  if (!file) { showToast('اول فایل اکسل را انتخاب کنید.'); return; }
  const btn = $('import-main-btn');
  btn.disabled = true;
  btn.textContent = 'در حال خواندن...';
  try {
    const buf = await file.arrayBuffer();
    const rows = readWorkbookRows(buf, file.name);
    const preview = parseImportRows(rows, state.purchases, todayISO());
    preview.fileName = file.name;
    state.pendingImport = preview;
    renderImportPreview(preview);
  } catch (err) {
    console.error('excel read failed', err);
    state.pendingImport = null;
    $('import-preview').classList.add('hidden');
    $('import-dupe-row').classList.add('hidden');
    btn.disabled = false;
    btn.textContent = 'بررسی فایل';
    showToast('خواندن فایل ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function commitImport() {
  const p = state.pendingImport;
  if (!p) return;
  const skip = $('import-skip-dupes').checked;
  const recs = [...p.valid, ...(skip ? [] : p.duplicates)];
  if (!recs.length) { showToast('ردیفی برای ثبت نیست.'); return; }
  const btn = $('import-main-btn');
  btn.disabled = true;
  try {
    const now = nowIso();
    const saved = [];
    for (const r of recs) {
      const rec = normalizePurchase({ ...r, id: newId('p'), createdAt: now, updatedAt: now });
      await DB.put('purchases', rec);
      saved.push(rec);
    }
    state.purchases.push(...saved);
    sortPurchases();
    refreshChrome();
    const pendingCount = saved.filter(r => r.status === 'pending').length;
    state.pendingImport = null;
    closeModalEl($('modal-import'));
    $('search-input').value = '';
    $('filter-status').value = 'all';
    showToast(`${fmtNum(saved.length)} ردیف ثبت شد` +
      (pendingCount ? ` (${fmtNum(pendingCount)} در انتظار تکمیل)` : '') +
      (skip && p.duplicates.length ? `؛ ${fmtNum(p.duplicates.length)} تکراری رد شد` : '') + '.');
    switchView('list');
  } catch (err) {
    console.error('excel import failed', err);
    btn.disabled = false;
    showToast('ثبت ردیف‌ها ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function handleSaveBlob(blob, fileName, mime, okMessage) {
  try {
    await saveBlobFile(blob, fileName, mime);
    showToast(okMessage);
    return true;
  } catch (err) {
    if (isCancelError(err)) return false;
    console.error('save file failed', err);
    showToast('ساخت یا ذخیره فایل ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
    return false;
  }
}

async function exportExcelFlow() {
  if (!state.purchases.length) { showToast('هنوز خریدی برای خروجی گرفتن نیست.'); return; }
  try {
    const buf = exportExcel(state.purchases);
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const name = `tankhah-${dateStamp()}.xlsx`;
    await handleSaveBlob(blob, name, blob.type, isNativePlatform() ? 'فایل اکسل آماده شد؛ آن را ذخیره یا ارسال کنید.' : 'فایل اکسل دانلود شد.');
  } catch (err) {
    console.error('export excel failed', err);
    showToast('خروجی اکسل ساخته نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function exportFilteredFlow() {
  const list = filteredPurchases();
  if (!list.length) { showToast('خریدی با فیلتر فعلی نیست.'); return; }
  try {
    const buf = exportExcel(list);
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const name = `tankhah-list-${dateStamp()}.xlsx`;
    const saved = await handleSaveBlob(blob, name, blob.type, isNativePlatform() ? 'فایل اکسل فهرست فعلی آماده شد؛ آن را ذخیره یا ارسال کنید.' : 'فایل اکسل فهرست فعلی دانلود شد.');
    if (saved) showToast(`خروجی اکسل از ${fmtNum(list.length)} خرید ساخته شد.`);
  } catch (err) {
    console.error('export filtered excel failed', err);
    showToast('خروجی اکسل ساخته نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function exportPdfFlow() {
  const bounds = reportBounds(state.reportRange);
  const inRange = state.purchases.filter(p => {
    if (bounds.start && p.date < bounds.start) return false;
    if (bounds.end && p.date > bounds.end) return false;
    return true;
  });
  if (!inRange.length) { showToast('خریدی در این بازه برای گزارش نیست.'); return; }
  const priced = inRange.filter(p => p.totalPrice > 0);
  const total = priced.reduce((s, p) => s + p.totalPrice, 0);
  const avg = priced.length ? total / priced.length : 0;
  const noPrice = inRange.filter(p => !(p.totalPrice > 0)).length;
  const info = limitInfo();
  let periodLabel = '';
  if (info.budget > 0) {
    periodLabel = 'دوره تنخواه: ' + (state.settings.periodStart === 'monthly'
      ? 'ماه میلادی' : state.settings.periodStart === 'all' ? 'کل خریدها' : 'ماه شمسی');
  }
  const sorted = [...inRange].sort((a, b) =>
    String(a.date || '').localeCompare(String(b.date || '')) ||
    String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
  const html = buildReportHtml({
    rangeLabel: bounds.label,
    periodLabel,
    generatedAt: formatJalali(todayISO(), 'long'),
    total,
    count: inRange.length,
    avg,
    noPrice,
    budget: info.budget,
    spent: info.spent,
    remaining: info.remaining,
    categories: categoryEntries(priced),
    stores: groupSum(priced, p => normalizeFa(p.store || '').trim() || '__none', p => p.store || 'نامشخص')
      .sort((a, b) => b.total - a.total).slice(0, 8),
    purchases: sorted.map(p => ({ ...p, dateLabel: formatJalali(p.date, 'long') })),
  });
  try {
    showToast('در حال ساخت PDF...');
    const res = await printReportPdf(html, `tankhah-report-${dateStamp()}.pdf`);
    if (res && res.native) showToast('فایل PDF آماده شد؛ آن را ذخیره یا ارسال کنید.');
    else showToast('پنجره چاپ باز شد؛ «ذخیره به عنوان PDF» را انتخاب کنید.');
  } catch (err) {
    console.error('pdf export failed', err);
    showToast('ساخت PDF ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function templateFlow() {
  try {
    const buf = buildImportTemplate();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await handleSaveBlob(blob, 'tankhah-import-template.xlsx', blob.type, isNativePlatform() ? 'فایل نمونه آماده شد؛ آن را ذخیره یا ارسال کنید.' : 'فایل نمونه دانلود شد.');
  } catch (err) {
    console.error('template failed', err);
    showToast('ساخت فایل نمونه ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

// ---------- backup / restore ----------
async function exportJsonFlow() {
  try {
    const photos = await DB.all('photos');
    const backupPhotos = [];
    for (const ph of photos) {
      if (!ph.blob) continue;
      backupPhotos.push({
        id: ph.id,
        purchaseId: ph.purchaseId,
        kind: ph.kind === 'receipt' ? 'receipt' : 'invoice',
        createdAt: ph.createdAt || '',
        mime: ph.blob.type || 'image/jpeg',
        data: await blobToDataURL(ph.blob),
      });
    }
    const backup = {
      app: 'tankhah',
      version: 1,
      exportedAt: nowIso(),
      settings: { ...state.settings },
      purchases: state.purchases.map(p => ({ ...p, photoCount: backupPhotos.filter(ph => ph.purchaseId === p.id).length })),
      photos: backupPhotos,
    };
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    const saved = await handleSaveBlob(blob, `tankhah-backup-${dateStamp()}.json`, 'application/json', isNativePlatform() ? 'پشتیبان کامل آماده شد؛ آن را ذخیره یا ارسال کنید.' : 'فایل پشتیبان کامل دانلود شد.');
    if (saved) {
      const at = nowIso();
      state.settings = { ...state.settings, lastBackupAt: at };
      try { await DB.setSetting('lastBackupAt', at); } catch (e) { console.warn('save backup date failed', e); }
      renderBackupAlert();
      const bs = $('backup-status');
      if (bs) bs.textContent = backupStatusText();
    }
  } catch (err) {
    console.error('backup failed', err);
    showToast('ساخت پشتیبان ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function onJsonInputChange(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || data.app !== 'tankhah' || !Array.isArray(data.purchases)) {
      throw new Error('این فایل، پشتیبان معتبر تنخواه من نیست.');
    }
    const photoCount = Array.isArray(data.photos) ? data.photos.length : 0;
    openConfirm(
      'بازیابی پشتیبان',
      `${fmtNum(data.purchases.length)} خرید و ${fmtNum(photoCount)} عکس، جایگزین همه داده‌های فعلی می‌شود. ادامه می‌دهید؟`,
      'بازیابی',
      async () => { await applyBackupRestore(data); }
    );
  } catch (err) {
    console.error('restore read failed', err);
    showToast('خواندن فایل پشتیبان ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

async function applyBackupRestore(data) {
  try {
    const now = nowIso();
    const restoredPurchases = data.purchases.map(p => normalizePurchase({ ...p, id: p && p.id ? p.id : newId('p') }));
    const idSet = new Set(restoredPurchases.map(p => p.id));
    const restoredPhotos = [];
    for (const ph of (Array.isArray(data.photos) ? data.photos : [])) {
      if (!ph || !idSet.has(ph.purchaseId) || !ph.data) continue;
      let blob;
      try { blob = dataURLToBlob(ph.data); } catch (e) { continue; }
      restoredPhotos.push({
        id: ph.id || newId('ph'),
        purchaseId: ph.purchaseId,
        kind: ph.kind === 'receipt' ? 'receipt' : 'invoice',
        blob,
        createdAt: ph.createdAt || now,
      });
    }
    const counts = new Map();
    for (const ph of restoredPhotos) counts.set(ph.purchaseId, (counts.get(ph.purchaseId) || 0) + 1);
    for (const p of restoredPurchases) p.photoCount = counts.get(p.id) || 0;

    const keepTrialStartAt = state.trialStartAt;
    const keepSub = { ...state.sub };
    const keepLifetime = { ...state.lifetime };
    await DB.clear('purchases');
    await DB.clear('photos');
    await DB.clear('settings');
    if (keepTrialStartAt) await DB.setSetting('trialStartAt', keepTrialStartAt);
    await DB.setSetting('subActive', !!keepSub.active);
    await DB.setSetting('subProductId', keepSub.productId || '');
    await DB.setSetting('subOrderId', keepSub.orderId || '');
    await DB.setSetting('subCheckedAt', keepSub.checkedAt || '');
    await DB.setSetting('lifetimeActive', !!keepLifetime.active);
    await DB.setSetting('lifetimeProductId', keepLifetime.productId || '');
    await DB.setSetting('lifetimeOrderId', keepLifetime.orderId || '');
    await DB.setSetting('lifetimeCheckedAt', keepLifetime.checkedAt || '');
    for (const p of restoredPurchases) await DB.put('purchases', p);
    for (const ph of restoredPhotos) await DB.put('photos', ph);
    const budget = Math.max(0, Math.round(Number(data.settings && data.settings.budget) || 0));
    const rawPeriod = data.settings && data.settings.periodStart;
    const periodStart = ['month', 'monthly', 'all'].includes(rawPeriod) ? rawPeriod : 'month';
    const rawBackup = data.settings && data.settings.lastBackupAt;
    const lastBackupAt = rawBackup && Number.isFinite(new Date(rawBackup).getTime()) ? String(rawBackup) : '';
    const rawWarn = Number(data.settings && data.settings.warnThreshold);
    const warnThreshold = Number.isFinite(rawWarn) && rawWarn >= 0 && rawWarn <= 100 ? Math.round(rawWarn) : 80;
    const rawTheme = data.settings && data.settings.theme;
    const theme = ['system', 'light', 'dark'].includes(rawTheme) ? rawTheme : 'system';
    const categories = normalizeCategories(data.settings && data.settings.categories);
    await DB.setSetting('budget', budget);
    await DB.setSetting('periodStart', periodStart);
    await DB.setSetting('lastBackupAt', lastBackupAt);
    await DB.setSetting('warnThreshold', warnThreshold);
    await DB.setSetting('theme', theme);
    await DB.setSetting('categories', categories);
    state.settings = { budget, periodStart, lastBackupAt, warnThreshold, theme, categories };
    applyTheme(theme);
    state.purchases = restoredPurchases;
    sortPurchases();
    refreshSuggestions();
    showToast('پشتیبان با موفقیت بازیابی شد.');
    switchView('dashboard');
  } catch (err) {
    console.error('restore failed', err);
    showToast('بازیابی پشتیبان ممکن نشد: ' + (err && err.message ? err.message : 'خطای نامشخص'));
  }
}

function confirmClearAll() {
  if (!state.purchases.length && !state.settings.budget) {
    showToast('داده‌ای برای حذف نیست.');
    return;
  }
  openConfirm('حذف همه داده‌ها', 'همه خریدها، عکس‌ها و تنظیمات تنخواه حذف می‌شوند. این کار برگشت‌پذیر نیست.', 'حذف همه', async () => {
    try {
      const keepTrialStartAt = state.trialStartAt;
      const keepSub = { ...state.sub };
      const keepLifetime = { ...state.lifetime };
      await DB.clear('purchases');
      await DB.clear('photos');
      await DB.clear('settings');
      if (keepTrialStartAt) await DB.setSetting('trialStartAt', keepTrialStartAt);
      await DB.setSetting('subActive', !!keepSub.active);
      await DB.setSetting('subProductId', keepSub.productId || '');
      await DB.setSetting('subOrderId', keepSub.orderId || '');
      await DB.setSetting('subCheckedAt', keepSub.checkedAt || '');
      await DB.setSetting('lifetimeActive', !!keepLifetime.active);
      await DB.setSetting('lifetimeProductId', keepLifetime.productId || '');
      await DB.setSetting('lifetimeOrderId', keepLifetime.orderId || '');
      await DB.setSetting('lifetimeCheckedAt', keepLifetime.checkedAt || '');
      state.purchases = [];
      state.settings = {
        budget: 0, periodStart: 'month', lastBackupAt: '',
        warnThreshold: 80, theme: 'system', categories: normalizeCategories(),
      };
      applyTheme('system');
      fillSettingsForm();
      renderHeader();
      showToast('همه داده‌ها حذف شد.');
      switchView('dashboard');
    } catch (err) {
      console.error(err);
      showToast('حذف داده‌ها ممکن نشد.');
    }
  });
}

function showAbout() {
  $('about-title').textContent = 'راهنمای ثبت صوتی و برنامه';
  $('about-body').innerHTML = `
    <p><b>ثبت صوتی آفلاین (اندروید):</b> دکمه میکروفون را بزنید، جمله را بگویید و دوباره بزنید تا تمام شود. متن روی گوشی و بدون اینترنت به فیلدها تبدیل می‌شود. بار اول ممکن است چند ثانیه آماده‌سازی طول بکشد.</p>
    <div class="ex">دو کیلو سیب از فروشگاه رفاه به قیمت پنجاه هزار تومان درخواست خرید ۱۲۳۴</div>
    <div class="ex">سه بسته شیر از هایپر تست به قیمت هر بسته ۲۵ هزار تومان کد ۱۲۳۴</div>
    <div class="ex">پنج عدد دفتر از فروشگاه لوازم تحریر ۲۰۰ هزار تومان امروز کد ملی ۱۲۳۴۵۶۷۸۹۰ توضیحات برای دفتر مرکزی</div>
    <p><b>نکته:</b> «به قیمت ...» قیمت کل است و «هر کیلو ...» یا «قیمت واحد ...» قیمت واحد را مشخص می‌کند.</p>
    <p>در مرورگر کامپیوتر، ثبت صوتی فعال نیست؛ از کادر «جمله را تایپ کنید» استفاده کنید تا همان تبدیل را ببینید.</p>
    <p><b>خواندن خودکار عکس فاکتور و فیش (اندروید):</b> بعد از گرفتن عکس یا انتخاب از گالری، متن عکس روی گوشی و بدون اینترنت خوانده می‌شود و مبلغ، فروشگاه و تاریخ به‌صورت پیشنهاد نشان داده می‌شوند. این پیشنهادها خودکار ذخیره نمی‌شوند؛ با زدن «اعمال در فرم» در فرم قرار می‌گیرند و شما قبل از ذخیره می‌توانید آن‌ها را بررسی و اصلاح کنید. دقت خواندن به کیفیت و نور عکس بستگی دارد؛ اگر مبلغ در عکس ریال باشد، پیشنهاد به تومان تبدیل می‌شود.</p>
    <p><b>خواندن اقلام فاکتور:</b> بعد از خواندن عکس فاکتور، اگر نام کالاها و قیمت هر ردیف قابل تشخیص باشد، فهرست اقلام نشان داده می‌شود. هر قلمی را که خواستید انتخاب کنید و «ثبت اقلام انتخاب‌شده» را بزنید تا هر کدام به‌عنوان یک خرید جداگانه ثبت شود. دقت آن به کیفیت عکس بستگی دارد؛ همیشه فهرست را بررسی کنید.</p>
    <p><b>دسته‌بندی و بودجه هر دسته:</b> در فرم ثبت خرید می‌توانید دسته‌بندی را انتخاب کنید. در تنظیمات، دسته‌ها و بودجه هر دسته را تعیین کنید. در گزارش، هزینه هر دسته با بودجه‌اش مقایسه می‌شود.</p>
    <p><b>هشدار سقف تنخواه:</b> در تنظیمات تعیین کنید وقتی هزینه دوره به چند درصد تنخواه رسید هشدار نمایش داده شود (پیش‌فرض ۸۰٪). اگر عدد را ۰ بگذارید، هشدار خاموش می‌شود.</p>
    <p><b>خروجی PDF گزارش:</b> در صفحه گزارش، با دکمه «خروجی PDF گزارش دوره»، از بازه انتخاب‌شده (امروز، این ماه یا همه) یک فایل PDF با خلاصه، دسته‌ها، فروشگاه‌ها و فهرست خریدها ساخته می‌شود.</p>
    <p><b>برگرداندن حذف:</b> بعد از حذف یک خرید، تا ۸ ثانیه دکمه «برگرداندن» نمایش داده می‌شود و خرید و عکس‌های آن برمی‌گردند.</p>
    <p><b>کد ملی / شماره اقتصادی:</b> در فرم ثبت خرید، برای خرید تکمیل‌شده وارد کردن کد ملی یا شماره اقتصادی فروشنده لازم است. در ثبت صوتی و اکسل هم می‌توانید آن را وارد کنید.</p>
    <p><b>ویجت صفحه اصلی و حالت تیره:</b> در صفحه اصلی گوشی می‌توانید ویجت «تنخواه من» را اضافه کنید تا مانده، وضعیت، درصد مصرف، تنخواه و هزینه دوره، تعداد خریدهای دوره، خریدهای در انتظار، خرید امروز و آخرین خرید را ببینید. حالت نمایش (روشن، تیره یا هماهنگ با گوشی) در تنظیمات انتخاب می‌شود.</p>
    <p><b>اکسل:</b> فایل ورود باید ستون‌های «نام خرید»، «واحد» و «کد درخواست خرید» داشته باشد. ستون‌های اختیاری «دسته‌بندی» و «کد ملی / شماره اقتصادی» هم خوانده و در خروجی اکسل نوشته می‌شوند. ردیف‌های بدون قیمت در انتظار تکمیل ثبت می‌شوند.</p>
    <p><b>پشتیبان‌گیری:</b> داده‌ها و عکس‌ها فقط روی همین گوشی ذخیره می‌شوند. پیش از حذف برنامه یا تغییر گوشی، از «پشتیبان کامل» استفاده کنید.</p>`;
  openModal('modal-about');
}

// ---------- trial / subscription ----------
const DAY_MS = 24 * 60 * 60 * 1000;

function trialInfo() {
  const start = Date.parse(state.trialStartAt || '');
  const validStart = Number.isFinite(start) ? Math.min(start, Date.now()) : Date.now();
  const end = validStart + TRIAL_DAYS * DAY_MS;
  const msLeft = end - Date.now();
  const daysLeft = msLeft > 0 ? Math.ceil(msLeft / DAY_MS) : 0;
  return { active: daysLeft > 0, daysLeft, endAt: new Date(end).toISOString() };
}

function isLifetimeActive() {
  return !!(state.lifetime && state.lifetime.active);
}

function isPaid() {
  return isLifetimeActive() || !!state.sub.active;
}

function canAddPurchase() {
  return isPaid() || trialInfo().active;
}

function subStatusText() {
  if (isLifetimeActive()) {
    return 'خرید کامل برنامه فعال است — همه امکانات در دسترس است.';
  }
  if (state.sub.active) {
    const plan = Object.values(SUBSCRIPTION_PRODUCTS).find(p => p.id === state.sub.productId);
    return 'اشتراک فعال است' + (plan ? ' — پلن ' + plan.label : '');
  }
  const t = trialInfo();
  if (t.active) return `دوره آزمایشی: ${fmtNum(t.daysLeft)} روز از ${fmtNum(TRIAL_DAYS)} روز باقی مانده است.`;
  return 'دوره آزمایشی تمام شده است. برای ثبت خرید جدید اشتراک یا خرید کامل تهیه کنید.';
}

function renderTrialAlert() {
  const el = $('trial-alert');
  if (!el) return;
  if (isPaid()) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const t = trialInfo();
  const text = t.active
    ? `${fmtNum(t.daysLeft)} روز از دوره آزمایشی ${fmtNum(TRIAL_DAYS)} روزه باقی مانده است.`
    : 'دوره آزمایشی تمام شده است. برای ثبت خرید جدید اشتراک یا خرید کامل تهیه کنید.';
  el.innerHTML = `<span>${esc(text)}</span><button type="button" class="btn small primary backup-btn" data-action="show-subscription">اشتراک</button>`;
  el.classList.remove('hidden');
}

function priceTextFor(plan) {
  const fromBazaar = state.prices && state.prices[plan.id];
  return String(fromBazaar || plan.price || '').trim();
}

function renderPlanButtons() {
  const monthly = $('buy-monthly');
  if (monthly) {
    const price = priceTextFor(SUBSCRIPTION_PRODUCTS.monthly);
    monthly.textContent = 'خرید اشتراک ماهانه' + (price ? ' — ' + price : '');
  }
  const yearly = $('buy-yearly');
  if (yearly) {
    const price = priceTextFor(SUBSCRIPTION_PRODUCTS.yearly);
    yearly.textContent = 'خرید اشتراک سالانه' + (price ? ' — ' + price : '');
  }
  const lifetime = $('buy-lifetime');
  if (lifetime) {
    const price = priceTextFor(LIFETIME_PRODUCT);
    lifetime.textContent = price ? `${LIFETIME_PRODUCT.label} — ${price}` : LIFETIME_PRODUCT.label;
  }
}

function renderSubscriptionUI() {
  const el = $('sub-status');
  if (el) el.textContent = subStatusText();
  renderPlanButtons();
  const plans = $('sub-plans');
  if (plans) plans.classList.toggle('hidden', isPaid());
  renderTrialAlert();
}

// وقتی برنامه باز است هم پایان دوره آزمایشی و تغییر وضعیت اشتراک به‌روز شود
function startSubscriptionWatch() {
  setInterval(() => {
    if (!document.hidden) renderSubscriptionUI();
  }, 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    renderSubscriptionUI();
    if (isNativeBilling()) refreshBillingStatus({ silent: true }).catch(() => {});
  });
}

function setSubModalStatus(msg) {
  const el = $('sub-modal-status');
  if (el) el.textContent = msg || '';
}

function billingErrorText(err) {
  const raw = String((err && (err.code || err.message)) || err || '');
  const code = raw.toLowerCase();
  if (code.includes('not_configured')) return 'فروشگاه هنوز تنظیم نشده است. لطفاً بعداً دوباره امتحان کنید.';
  if (code.includes('canceled')) return 'خرید لغو شد.';
  if (code.includes('not_native')) return 'خرید فقط در نسخه اندروید ممکن است.';
  if (code.includes('busy')) return 'یک خرید در حال انجام است. کمی صبر کنید.';
  if (code.includes('bazaar') || code.includes('connection') || code.includes('poolakey')) {
    return 'اتصال به کافه‌بازار برقرار نشد. مطمئن شوید کافه‌بازار روی گوشی نصب است و برنامه از کافه‌بازار نصب شده است.';
  }
  return 'خرید انجام نشد. لطفاً دوباره امتحان کنید.';
}

function openSubscriptionModal(reason) {
  const t = trialInfo();
  const textEl = $('sub-modal-text');
  if (textEl) {
    if (isLifetimeActive()) {
      textEl.textContent = 'خرید کامل برنامه فعال است و همه امکانات برنامه برای همیشه در دسترس است.';
    } else if (state.sub.active) {
      textEl.textContent = 'اشتراک شما فعال است و همه امکانات برنامه در دسترس است.';
    } else if (t.active) {
      textEl.textContent = `${fmtNum(t.daysLeft)} روز از دوره آزمایشی ${fmtNum(TRIAL_DAYS)} روزه باقی مانده است. می‌توانید از همین حالا اشتراک تهیه کنید یا برنامه را کامل بخرید.`;
    } else if (reason === 'locked') {
      textEl.textContent = `دوره آزمایشی ${fmtNum(TRIAL_DAYS)} روزه تمام شده است. برای ثبت خرید جدید اشتراک تهیه کنید یا برنامه را کامل بخرید. دیدن خریدها، گزارش و پشتیبان‌گیری همچنان آزاد است.`;
    } else {
      textEl.textContent = `دوره آزمایشی ${fmtNum(TRIAL_DAYS)} روزه تمام شده است. برای ثبت خرید جدید اشتراک تهیه کنید یا برنامه را کامل بخرید.`;
    }
  }
  setSubModalStatus(isPaid() ? subStatusText() : '');
  openModal('modal-subscription');
}

async function saveSubState() {
  try {
    await DB.setSetting('subActive', !!state.sub.active);
    await DB.setSetting('subProductId', state.sub.productId || '');
    await DB.setSetting('subOrderId', state.sub.orderId || '');
    await DB.setSetting('subCheckedAt', state.sub.checkedAt || '');
    await DB.setSetting('lifetimeActive', !!state.lifetime.active);
    await DB.setSetting('lifetimeProductId', state.lifetime.productId || '');
    await DB.setSetting('lifetimeOrderId', state.lifetime.orderId || '');
    await DB.setSetting('lifetimeCheckedAt', state.lifetime.checkedAt || '');
  } catch (err) {
    console.warn('save subscription failed', err);
  }
}

async function initTrialAndSub() {
  try {
    let trialStartAt = await DB.getSetting('trialStartAt', '');
    if (!trialStartAt || !Number.isFinite(Date.parse(trialStartAt))) {
      trialStartAt = nowIso();
      await DB.setSetting('trialStartAt', trialStartAt);
    }
    state.trialStartAt = trialStartAt;
    state.sub = {
      active: !!(await DB.getSetting('subActive', false)),
      productId: await DB.getSetting('subProductId', ''),
      orderId: await DB.getSetting('subOrderId', ''),
      checkedAt: await DB.getSetting('subCheckedAt', ''),
    };
    state.lifetime = {
      active: !!(await DB.getSetting('lifetimeActive', false)),
      productId: await DB.getSetting('lifetimeProductId', ''),
      orderId: await DB.getSetting('lifetimeOrderId', ''),
      checkedAt: await DB.getSetting('lifetimeCheckedAt', ''),
    };
  } catch (err) {
    console.warn('init trial failed', err);
  }
  if (isNativeBilling()) {
    refreshBillingStatus({ silent: true }).catch(() => {});
  }
}

async function refreshBillingStatus({ silent } = {}) {
  const res = await fetchBillingStatus();
  if (res && res.verified) {
    const at = nowIso();
    const lifetime = !!res.lifetime;
    state.lifetime = {
      active: lifetime,
      productId: lifetime ? (res.productId || '') : '',
      orderId: lifetime ? (res.orderId || '') : '',
      checkedAt: at,
    };
    state.sub = {
      active: !!res.active && !lifetime,
      productId: lifetime ? '' : (res.productId || ''),
      orderId: lifetime ? '' : (res.orderId || ''),
      checkedAt: at,
    };
    if (res.prices && typeof res.prices === 'object') state.prices = res.prices;
    await saveSubState();
    renderSubscriptionUI();
    if (state.view === 'settings') fillSettingsForm();
    if (!silent) setSubModalStatus(res.active ? subStatusText() : 'اشتراک یا خرید فعالی پیدا نشد.');
    return res;
  }
  if (!silent && res && res.error) {
    const msg = billingErrorText(res.error);
    setSubModalStatus(msg);
    showToast(msg);
  }
  return res;
}

async function buySubscription(planKey) {
  const plan = SUBSCRIPTION_PRODUCTS[planKey];
  if (!plan) return;
  if (!isNativeBilling()) {
    setSubModalStatus('خرید فقط در نسخه اندروید ممکن است.');
    return;
  }
  if (state.billingBusy) return;
  state.billingBusy = true;
  setSubModalStatus('در حال اتصال به کافه‌بازار...');
  try {
    const res = await purchaseSubscription(plan.id);
    if (res && res.ok) {
      state.sub = {
        active: true,
        productId: res.productId || plan.id,
        orderId: res.orderId || '',
        checkedAt: nowIso(),
      };
      await saveSubState();
      setSubModalStatus('اشتراک با موفقیت فعال شد. از خرید شما سپاسگزاریم.');
      renderSubscriptionUI();
      showToast('اشتراک فعال شد.');
      closeModalEl($('modal-subscription'));
      if (state.view === 'settings') fillSettingsForm();
      if (state.view === 'dashboard') renderDashboard();
    } else {
      setSubModalStatus('خرید کامل نشد.');
    }
  } catch (err) {
    setSubModalStatus(billingErrorText(err));
  } finally {
    state.billingBusy = false;
  }
}

async function buyLifetime() {
  if (!isNativeBilling()) {
    setSubModalStatus('خرید فقط در نسخه اندروید ممکن است.');
    return;
  }
  if (state.billingBusy) return;
  state.billingBusy = true;
  setSubModalStatus('در حال اتصال به کافه‌بازار...');
  try {
    const res = await purchaseLifetime(LIFETIME_PRODUCT.id);
    if (res && res.ok) {
      state.lifetime = {
        active: true,
        productId: res.productId || LIFETIME_PRODUCT.id,
        orderId: res.orderId || '',
        checkedAt: nowIso(),
      };
      state.sub = { active: false, productId: '', orderId: '', checkedAt: nowIso() };
      await saveSubState();
      setSubModalStatus('خرید کامل با موفقیت انجام شد. از خرید شما سپاسگزاریم.');
      renderSubscriptionUI();
      showToast('خرید کامل برنامه فعال شد.');
      closeModalEl($('modal-subscription'));
      if (state.view === 'settings') fillSettingsForm();
      if (state.view === 'dashboard') renderDashboard();
    } else {
      setSubModalStatus('خرید کامل نشد.');
    }
  } catch (err) {
    setSubModalStatus(billingErrorText(err));
  } finally {
    state.billingBusy = false;
  }
}

// ---------- events ----------
async function onDocumentClick(e) {
  if (!(e.target instanceof Element)) return;
  const rangeBtn = e.target.closest('#report-range [data-range]');
  if (rangeBtn) {
    state.reportRange = rangeBtn.dataset.range;
    renderReports();
    return;
  }
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    const target = navBtn.dataset.nav;
    if (target === state.view) return;
    if (state.view === 'form' && state.formDirty) {
      openConfirm('دور ریختن تغییرات؟', 'تغییرات ذخیره‌نشده از بین می‌رود.', 'دور بریز', () => switchView(target));
      return;
    }
    switchView(target);
    return;
  }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  try {
    switch (action) {
      case 'new-voice': openForm(null, { voice: true }); break;
      case 'new-manual': openForm(null); break;
      case 'new-photo': openForm(null, { photo: true }); break;
      case 'show-import': showImportModal(); break;
      case 'filter-pending':
        $('search-input').value = '';
        $('filter-status').value = 'pending';
        switchView('list');
        break;
      case 'go-list':
        $('search-input').value = '';
        $('filter-status').value = 'all';
        switchView('list');
        break;
      case 'close-form': closeForm(); break;
      case 'save-settings': await saveSettings(); break;
      case 'add-category': addCategoryRow(); break;
      case 'remove-category': removeCategoryRow(Number(el.dataset.idx)); break;
      case 'export-pdf': await exportPdfFlow(); break;
      case 'undo-delete': await undoDelete(); break;
      case 'apply-ocr-items': await applyOcrItems(); break;
      case 'export-excel': await exportExcelFlow(); break;
      case 'show-template': await templateFlow(); break;
      case 'export-json': await exportJsonFlow(); break;
      case 'import-json': $('json-input').click(); break;
      case 'show-about': showAbout(); break;
      case 'show-subscription': openSubscriptionModal('info'); break;
      case 'buy-sub': await buySubscription(el.dataset.product); break;
      case 'buy-lifetime': await buyLifetime(); break;
      case 'refresh-sub': await refreshBillingStatus({ silent: false }); break;
      case 'clear-all': confirmClearAll(); break;
      case 'close-modal': closeModalEl(el.closest('.modal')); break;
      case 'do-import': await doImportClick(); break;
      case 'toggle-voice': await toggleVoice(); break;
      case 'parse-text': parseTyped(); break;
      case 'open-date-picker': openDatePicker(); break;
      case 'date-prev': moveDatePicker(-1); break;
      case 'date-next': moveDatePicker(1); break;
      case 'pick-date': pickDate(Number(el.dataset.day)); break;
      case 'pick-today': pickToday(); break;
      case 'pick-camera': await pickPhotosFlow(el.dataset.kind || 'invoice', 'camera'); break;
      case 'pick-gallery': await pickPhotosFlow(el.dataset.kind || 'invoice', 'gallery'); break;
      case 'duplicate-purchase': openDuplicatePurchase(el.dataset.id); break;
      case 'complete-purchase': await completePurchase(el.dataset.id); break;
      case 'export-filtered': await exportFilteredFlow(); break;
      case 'open-purchase': openForm(el.dataset.id); break;
      case 'open-photo': openPhotoModal(el.dataset.id); break;
      case 'remove-photo': removeDraftPhoto(el.dataset.id); break;
      case 'delete-photo': deletePhotoFromModal(); break;
      case 'apply-ocr': applyOcrSuggestion(); break;
      case 'dismiss-ocr': dismissOcr(); break;
      case 'delete-current': confirmDeleteCurrent(); break;
      case 'confirm-no': closeModalEl($('modal-confirm')); break;
      case 'confirm-yes': {
        const cb = state.confirmCallback;
        closeModalEl($('modal-confirm'));
        if (cb) await cb();
        break;
      }
      default: break;
    }
  } catch (err) {
    console.error('action failed', action, err);
    showToast(err && err.message ? err.message : 'خطایی رخ داد.');
  }
}

function onKeyDown(e) {
  if (e.key !== 'Escape') return;
  const modals = $$('.modal').filter(m => !m.classList.contains('hidden'));
  if (!modals.length) return;
  const top = modals[modals.length - 1];
  closeModalEl(top);
}

function bindEvents() {
  $('purchase-form').addEventListener('submit', saveForm);
  $('purchase-form').addEventListener('input', onFormInput);
  $('file-camera').addEventListener('change', onPhotoInputChange);
  $('file-gallery').addEventListener('change', onPhotoInputChange);
  $('excel-input').addEventListener('change', onExcelInputChange);
  $('import-skip-dupes').addEventListener('change', updateImportButton);
  $('photo-kind-edit').addEventListener('change', onPhotoKindChange);
  $('json-input').addEventListener('change', onJsonInputChange);
  $('search-input').addEventListener('input', renderList);
  $('filter-status').addEventListener('change', renderList);
  $('voice-text').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      parseTyped();
    }
  });
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeyDown);
}

function registerServiceWorker() {
  if (isNativePlatform()) return;
  if (!('serviceWorker' in navigator)) return;
  if (!['https:', 'http:'].includes(location.protocol)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registration failed', err));
  });
}

async function init() {
  try {
    const [purchases, budget, period, lastBackupAt, warnThreshold, theme, categories] = await Promise.all([
      DB.all('purchases'),
      DB.getSetting('budget', 0),
      DB.getSetting('periodStart', 'month'),
      DB.getSetting('lastBackupAt', ''),
      DB.getSetting('warnThreshold', 80),
      DB.getSetting('theme', 'system'),
      DB.getSetting('categories', null),
    ]);
    state.purchases = purchases.map(normalizePurchase);
    sortPurchases();
    const wt = Number(warnThreshold);
    state.settings = {
      budget: Math.max(0, Number(budget) || 0),
      periodStart: ['month', 'monthly', 'all'].includes(period) ? period : 'month',
      lastBackupAt: lastBackupAt && Number.isFinite(new Date(lastBackupAt).getTime()) ? String(lastBackupAt) : '',
      warnThreshold: Number.isFinite(wt) && wt >= 0 && wt <= 100 ? Math.round(wt) : 80,
      theme: ['system', 'light', 'dark'].includes(theme) ? theme : 'system',
      categories: normalizeCategories(categories),
    };
  } catch (err) {
    console.error('init db failed', err);
    showToast('خطا در باز کردن دیتابیس محلی.');
  }
  await initTrialAndSub();
  applyTheme(state.settings.theme || 'system');
  setSpeechHandlers(speechHandlers);
  bindEvents();
  switchView('dashboard');
  startSubscriptionWatch();
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    navigator.storage.persist().catch(() => {});
  }
  registerServiceWorker();
}

init();
