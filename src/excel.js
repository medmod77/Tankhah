// خواندن/نوشتن اکسل و ساخت پیش‌نمایش ورود
import { normalizeFa } from './parser.js';
import {
  toEnglishDigits, todayISO, jalaliToIso, formatJalali, isoFromParts, pad2, jalaliMonthLength,
} from './jalali.js';

function getXLSX() {
  const X = globalThis.XLSX;
  if (!X) throw new Error('کتابخانه اکسل بارگذاری نشده است.');
  return X;
}

function normHeader(v) {
  return normalizeFa(String(v == null ? '' : v))
    .replace(/تومان|تومن|ریال/g, ' ')
    .replace(/[()\[\]{}:：\-_/\\*•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const HEADER_ALIASES = {
  name: ['نام خرید', 'نام کالا', 'شرح کالا', 'کالا', 'عنوان کالا', 'عنوان', 'نام'],
  unit: ['واحد', 'واحد اندازه گیری', 'واحد سنجش', 'یکا'],
  code: ['کد درخواست خرید', 'شماره درخواست خرید', 'کد درخواست', 'شماره درخواست', 'درخواست خرید', 'کد سفارش', 'شماره سفارش', 'کد پیگیری'],
  qty: ['تعداد', 'مقدار'],
  store: ['فروشگاه خرید', 'نام فروشگاه', 'فروشگاه', 'فروشنده', 'مغازه', 'تامین کننده'],
  taxId: ['کد ملی شماره اقتصادی', 'کد ملی', 'شماره اقتصادی', 'کد اقتصادی'],
  unitPrice: ['قیمت واحد', 'قیمت هر واحد', 'نرخ واحد', 'نرخ', 'قیمت هر کیلو'],
  total: ['قیمت کل خرید', 'قیمت کل', 'قیمت خرید', 'مبلغ کل', 'مبلغ خرید', 'جمع کل', 'قیمت', 'مبلغ', 'جمع'],
  category: ['دسته بندی', 'دسته‌بندی', 'دسته', 'گروه', 'گروه خرید', 'دسته خرید'],
  note: ['توضیحات', 'توضیح', 'یادداشت', 'شرح'],
  date: ['تاریخ خرید', 'تاریخ شمسی', 'تاریخ'],
  status: ['وضعیت', 'وضعیت خرید', 'وضعیت تکمیل'],
};

const SOURCE_LABELS = {
  manual: 'دستی', voice: 'صوتی', photo: 'عکس', excel: 'اکسل', mixed: 'ترکیبی',
};

export function parseNumberCell(value) {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  let s = toEnglishDigits(String(value).trim())
    .replace(/[,\s٬،]/g, '')
    .replace(/[^\d.\-]/g, '');
  if (!s || s === '-' || s === '.') return 0;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

function validGregorian(gy, gm, gd) {
  if (!(gy >= 1900 && gy <= 2200 && gm >= 1 && gm <= 12 && gd >= 1 && gd <= 31)) return false;
  const d = new Date(Date.UTC(gy, gm - 1, gd));
  return d.getUTCFullYear() === gy && d.getUTCMonth() === gm - 1 && d.getUTCDate() === gd;
}

export function parseDateCell(value, fallback = todayISO()) {
  if (value == null || value === '') return fallback;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return isoFromParts(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // سریال تاریخ اکسل
    if (value > 20000 && value < 80000) {
      const ms = Math.round((value - 25569) * 86400 * 1000);
      const d = new Date(ms);
      return isoFromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    return fallback;
  }
  const raw = toEnglishDigits(String(value).trim())
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[.:]/g, '/')
    .replace(/-/g, '/');
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(raw);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y >= 1200 && y <= 1599) {
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= jalaliMonthLength(y, mo)) return jalaliToIso(y, mo, d);
      return fallback;
    }
    if (validGregorian(y, mo, d)) return isoFromParts(y, mo, d);
    return fallback;
  }
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(toEnglishDigits(String(value).trim()));
  if (compact) {
    const y = Number(compact[1]);
    const mo = Number(compact[2]);
    const d = Number(compact[3]);
    if (y >= 1200 && y <= 1599 && mo >= 1 && mo <= 12 && d >= 1 && d <= jalaliMonthLength(y, mo)) {
      return jalaliToIso(y, mo, d);
    }
    if (validGregorian(y, mo, d)) return isoFromParts(y, mo, d);
  }
  return fallback;
}

function cellText(v) {
  if (v == null) return '';
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return String(v);
    return String(v).replace(/\.0+$/, '');
  }
  return String(v).replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
}

function mapHeaders(headerRow) {
  const norm = headerRow.map(normHeader);
  const map = {};
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    const aliasNorms = aliases.map(normHeader);
    let idx = -1;
    for (const a of aliasNorms) {
      idx = norm.findIndex(h => h === a);
      if (idx >= 0) break;
    }
    if (idx < 0) {
      for (const a of aliasNorms) {
        idx = norm.findIndex(h => h.startsWith(a + ' ') || h.endsWith(' ' + a));
        if (idx >= 0) break;
      }
    }
    map[key] = idx;
  }
  return map;
}

function normalizeStatus(raw, total) {
  const s = normalizeFa(String(raw || '')).toLowerCase();
  const wantsPending = /انتظار|ناتمام|ناقص|تکمیل نشده|pending/.test(s);
  if (total <= 0) return 'pending';
  if (wantsPending) return 'pending';
  return 'done';
}

function duplicateKey(name, unit, code) {
  const c = normalizeFa(String(code || '')).toLowerCase();
  if (!c) return '';
  return normalizeFa(String(name || '')).toLowerCase() + '|' + normalizeFa(String(unit || '')).toLowerCase() + '|' + c;
}

export function parseImportRows(rows, existingPurchases = [], fallbackDate = todayISO()) {
  const X = getXLSX(); // فقط برای اطمینان از بارگذاری بودن کتابخانه
  void X;
  if (!Array.isArray(rows) || !rows.length) throw new Error('فایل خالی است یا داده‌ای ندارد.');

  // پیدا کردن ردیف سرستون‌ها در ۸ ردیف اول
  let headerRowIndex = -1;
  let columns = null;
  let bestScore = -1;
  for (let i = 0; i < Math.min(rows.length, 8); i += 1) {
    const r = Array.isArray(rows[i]) ? rows[i] : [];
    if (!r.some(c => cellText(c) !== '')) continue;
    const map = mapHeaders(r);
    if (map.name < 0) continue;
    const score = Object.values(map).filter(v => v >= 0).length;
    if (score > bestScore) {
      bestScore = score;
      headerRowIndex = i;
      columns = map;
    }
  }
  if (headerRowIndex < 0 || !columns || columns.name < 0) {
    throw new Error('ستون «نام خرید» پیدا نشد. سرستون‌های فایل را بررسی کنید.');
  }

  const existingKeys = new Set();
  for (const p of existingPurchases) {
    const k = duplicateKey(p.name, p.unit, p.requestCode);
    if (k) existingKeys.add(k);
  }
  const seenInFile = new Set();

  const valid = [];
  const duplicates = [];
  let invalidCount = 0;
  let totalRows = 0;

  const getCell = (row, key) => {
    const idx = columns[key];
    if (idx == null || idx < 0) return '';
    return row[idx];
  };

  for (let ri = headerRowIndex + 1; ri < rows.length; ri += 1) {
    const row = Array.isArray(rows[ri]) ? rows[ri] : [];
    if (!row.some(c => cellText(c) !== '')) continue;
    totalRows += 1;

    const name = cellText(getCell(row, 'name'));
    if (!name) {
      invalidCount += 1;
      continue;
    }
    const unit = cellText(getCell(row, 'unit'));
    const requestCode = cellText(getCell(row, 'code'));
    const store = cellText(getCell(row, 'store'));
    const taxId = toEnglishDigits(cellText(getCell(row, 'taxId'))).replace(/[\s-]/g, '');
    const note = cellText(getCell(row, 'note'));
    const category = cellText(getCell(row, 'category'));

    let qty = parseNumberCell(getCell(row, 'qty'));
    if (!(qty > 0)) qty = 1;

    let total = parseNumberCell(getCell(row, 'total'));
    let unitPrice = parseNumberCell(getCell(row, 'unitPrice'));
    if (!(total > 0) && unitPrice > 0) total = Math.round(unitPrice * qty);
    if (!(unitPrice > 0) && total > 0) unitPrice = Math.round(total / qty);
    if (total < 0) total = 0;
    if (unitPrice < 0) unitPrice = 0;

    const status = normalizeStatus(getCell(row, 'status'), total);
    const date = parseDateCell(getCell(row, 'date'), fallbackDate);

    const rec = {
      name, qty, unit, store, category, unitPrice, totalPrice: total, requestCode, taxId, note, date, status,
      source: 'excel', photoCount: 0,
    };
    const key = duplicateKey(name, unit, requestCode);
    const isDup = key && (existingKeys.has(key) || seenInFile.has(key));
    if (isDup) {
      duplicates.push(rec);
    } else {
      valid.push(rec);
      if (key) seenInFile.add(key);
    }
  }

  return { valid, duplicates, invalidCount, totalRows, headerRowIndex, columns };
}

export function readWorkbookRows(arrayBuffer, fileName = '') {
  const X = getXLSX();
  let wb;
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.csv')) {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(arrayBuffer);
    } catch (e) {
      try { text = new TextDecoder('windows-1256').decode(arrayBuffer); } catch (e2) {
        text = new TextDecoder('utf-8').decode(arrayBuffer);
      }
    }
    text = text.replace(/^\uFEFF/, '');
    wb = X.read(text, { type: 'string', raw: true });
  } else {
    wb = X.read(new Uint8Array(arrayBuffer), { type: 'array' });
  }
  if (!wb.SheetNames || !wb.SheetNames.length) throw new Error('شیتی در فایل اکسل پیدا نشد.');
  const ws = wb.Sheets[wb.SheetNames[0]];
  return X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true, blankrows: false });
}

function appendHelpSheet(wb, lines) {
  const X = getXLSX();
  const ws = X.utils.aoa_to_sheet(lines);
  ws['!cols'] = [{ wch: 90 }];
  X.utils.book_append_sheet(wb, ws, 'راهنما');
}

export function exportExcel(purchases) {
  const X = getXLSX();
  const headers = [
    'ردیف', 'نام خرید', 'دسته‌بندی', 'تعداد', 'واحد', 'فروشگاه', 'کد ملی / شماره اقتصادی',
    'قیمت واحد (تومان)', 'قیمت کل خرید (تومان)',
    'کد درخواست خرید', 'تاریخ خرید (شمسی)', 'تاریخ میلادی', 'توضیحات', 'وضعیت',
    'تعداد فاکتور و فیش', 'منبع ثبت', 'تاریخ ثبت',
  ];
  const sorted = [...purchases].sort((a, b) => {
    const d = String(a.date || '').localeCompare(String(b.date || ''));
    if (d !== 0) return d;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
  const rows = sorted.map((p, i) => [
    i + 1,
    p.name || '',
    p.category || '',
    Number(p.qty) || 0,
    p.unit || '',
    p.store || '',
    p.taxId || '',
    Number(p.unitPrice) || 0,
    Number(p.totalPrice) || 0,
    p.requestCode || '',
    p.date ? formatJalali(p.date, 'short') : '',
    p.date || '',
    p.note || '',
    p.status === 'pending' ? 'در انتظار تکمیل' : 'تکمیل‌شده',
    Number(p.photoCount) || 0,
    SOURCE_LABELS[p.source] || 'دستی',
    p.createdAt ? String(p.createdAt).replace('T', ' ').slice(0, 16) : '',
  ]);
  const ws = X.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = [
    { wch: 6 }, { wch: 24 }, { wch: 14 }, { wch: 8 }, { wch: 10 }, { wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 18 },
    { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 30 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 18 },
  ];
  ws['!autofilter'] = {
    ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: headers.length - 1 } }),
  };
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, 'خریدها');
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
}

export function buildImportTemplate() {
  const X = getXLSX();
  const headers = ['نام خرید', 'واحد', 'کد درخواست خرید', 'دسته‌بندی', 'تعداد', 'فروشگاه', 'کد ملی / شماره اقتصادی', 'قیمت واحد', 'قیمت کل خرید', 'تاریخ خرید', 'توضیحات'];
  const ws = X.utils.aoa_to_sheet([headers]);
  ws['!cols'] = [
    { wch: 24 }, { wch: 12 }, { wch: 18 }, { wch: 14 }, { wch: 8 }, { wch: 20 }, { wch: 24 }, { wch: 16 }, { wch: 18 }, { wch: 16 }, { wch: 30 },
  ];
  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, ws, 'ورود');
  appendHelpSheet(wb, [
    ['راهنمای فایل ورود اکسل - تنخواه من'],
    [''],
    ['ستون‌های اصلی: نام خرید، واحد، کد درخواست خرید'],
    ['ستون‌های اختیاری: دسته‌بندی، تعداد، فروشگاه، کد ملی / شماره اقتصادی، قیمت واحد، قیمت کل خرید، تاریخ خرید، توضیحات'],
    [''],
    ['۱) اطلاعات را در شیت «ورود» و زیر همین سرستون‌ها وارد کنید.'],
    ['۲) ردیف‌هایی که قیمت کل خرید آن‌ها خالی یا صفر باشد، «در انتظار تکمیل» ثبت می‌شوند.'],
    ['۳) بعد از خرید، با باز کردن هر ردیف در برنامه، فروشگاه، قیمت، تاریخ و عکس را اضافه کنید.'],
    ['۴) تاریخ خرید را می‌توانید شمسی (مثل ۱۴۰۵/۰۹/۲۴) یا میلادی (مثل 2026-12-15) وارد کنید.'],
    ['۵) اگر قیمت واحد بدهید و قیمت کل خالی باشد، قیمت کل خودکار محاسبه می‌شود.'],
    ['۶) ردیف‌های تکراری (نام خرید + واحد + کد درخواست خرید یکسان) هنگام ورود قابل رد کردن هستند.'],
    [''],
    ['نمونه ردیف برای درک بهتر (این ردیف‌ها را در شیت «ورود» وارد نکنید):'],
    ['نام خرید', 'واحد', 'کد درخواست خرید', 'دسته‌بندی', 'تعداد', 'فروشگاه', 'کد ملی / شماره اقتصادی', 'قیمت واحد', 'قیمت کل خرید', 'تاریخ خرید', 'توضیحات'],
    ['سیب درختی', 'کیلو', '1234', 'خوراکی', '2', 'فروشگاه رفاه', '1234567890', '25000', '50000', '۱۴۰۵/۰۹/۲۴', 'خرید هفتگی'],
    ['شیر', 'بسته', '1235', 'خوراکی', '', '', '', '', '', '', 'بعد از خرید تکمیل شود'],
  ]);
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
}
