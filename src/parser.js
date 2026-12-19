// تبدیل جمله فارسی گفتاری/نوشتاری به فیلدهای خرید
// نمونه: «دو کیلو سیب از فروشگاه رفاه به قیمت پنجاه هزار تومان، درخواست خرید ۱۲۳۴»
import { todayISO, addDaysISO } from './jalali.js';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeFa(s) {
  return String(s || '')
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ًٌٍَُِّْ]/g, '')
    .replace(/\u200c/g, ' ')
    .replace(/[،؛,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUM_WORDS = {
  'صفر': 0, 'یک': 1, 'یه': 1, 'دو': 2, 'سه': 3, 'چهار': 4, 'پنج': 5, 'شش': 6, 'شیش': 6, 'هفت': 7,
  'هشت': 8, 'نه': 9, 'ده': 10, 'یازده': 11, 'دوازده': 12, 'سیزده': 13, 'چهارده': 14,
  'پانزده': 15, 'شانزده': 16, 'هفده': 17, 'هجده': 18, 'نوزده': 19, 'بیست': 20,
  'سی': 30, 'چهل': 40, 'پنجاه': 50, 'شصت': 60, 'هفتاد': 70, 'هشتاد': 80, 'نود': 90,
  'صد': 100, 'یکصد': 100, 'دویست': 200, 'سیصد': 300, 'چهارصد': 400, 'پانصد': 500,
  'ششصد': 600, 'هفتصد': 700, 'هشتصد': 800, 'نهصد': 900,
  'نیم': 0.5, 'ربع': 0.25,
};
const MULT = { 'هزار': 1e3, 'میلیون': 1e6, 'میلیارد': 1e9 };
const CURRENCY = new Set(['تومان', 'تومن', 'ریال', 'ت']);
const UNIT_ALIASES = {
  'کیلوگرم': 'کیلوگرم', 'کیلو': 'کیلو', 'کیلویی': 'کیلو', 'گرم': 'گرم', 'گرمی': 'گرم',
  'عدد': 'عدد', 'تا': 'عدد', 'دونه': 'عدد', 'دانه': 'عدد', 'بسته': 'بسته', 'پاکت': 'پاکت',
  'جلد': 'جلد', 'دستگاه': 'دستگاه', 'متر': 'متر', 'لیتر': 'لیتر', 'کارتن': 'کارتن',
  'جعبه': 'جعبه', 'شانه': 'شانه', 'حلقه': 'حلقه', 'جفت': 'جفت', 'دست': 'دست', 'رول': 'رول',
  'قوطی': 'قوطی', 'گونی': 'گونی', 'کیسه': 'کیسه', 'سری': 'سری', 'شاخه': 'شاخه', 'ورق': 'ورق',
  'تخته': 'تخته', 'بند': 'بند', 'بطری': 'بطری', 'قرص': 'قرص', 'نبشی': 'نبشی', 'میلگرد': 'میلگرد',
};
const UNITS = new Set(Object.keys(UNIT_ALIASES));
const STORE_WORDS = ['فروشگاه', 'مغازه', 'سوپرمارکت', 'هایپر', 'بازار', 'فروشنده', 'مول', 'پخش'];
const CODE_MARKERS = ['درخواست', 'کد', 'شماره', 'سفارش'];
const TAX_MARKERS = [['کد', 'ملی'], ['شماره', 'ملی'], ['کد', 'اقتصادی'], ['شماره', 'اقتصادی']];
const NOTE_MARKERS = ['توضیحات', 'توضیح', 'یادداشت'];
const DATE_HINTS = { 'امروز': 0, 'دیروز': -1, 'پریروز': -2 };

function isNumToken(t) { return /^\d+([.,]\d+)?$/.test(t); }
function isNumWord(t) { return (t in NUM_WORDS) || (t in MULT); }

function evalNumber(tokens) {
  let total = 0;
  let current = 0;
  let matched = false;
  for (const t of tokens) {
    if (isNumToken(t)) {
      current += parseFloat(t.replace(/,/g, ''));
      matched = true;
    } else if (t in NUM_WORDS) {
      current += NUM_WORDS[t];
      matched = true;
    } else if (t in MULT) {
      current = (current || 1) * MULT[t];
      total += current;
      current = 0;
      matched = true;
    } else {
      return null;
    }
  }
  return matched ? total + current : null;
}

function findNumberSpans(tokens) {
  const spans = [];
  let i = 0;
  while (i < tokens.length) {
    if (isNumToken(tokens[i]) || isNumWord(tokens[i])) {
      let j = i;
      while (j < tokens.length && (isNumToken(tokens[j]) || isNumWord(tokens[j]))) j += 1;
      const value = evalNumber(tokens.slice(i, j));
      if (value !== null) {
        spans.push({ start: i, end: j, value });
        i = j;
        continue;
      }
    }
    i += 1;
  }
  return spans;
}

function isPriceMarkerAt(tokens, i) {
  const t = tokens[i];
  if (!t) return false;
  if (t === 'قیمت' || t === 'مبلغ' || t === 'بابت') return true;
  if (t === 'به' && ['قیمت', 'مبلغ', 'ازای'].includes(tokens[i + 1])) return true;
  if (t === 'با' && tokens[i + 1] === 'قیمت') return true;
  return false;
}

function hasMultiplier(tokens, span) {
  for (let k = span.start; k < span.end; k += 1) {
    if (tokens[k] in MULT) return true;
  }
  return false;
}

function isUnitPriceContext(tokens, span) {
  const from = Math.max(0, span.start - 5);
  for (let k = from; k < span.start; k += 1) {
    if (tokens[k] === 'هر' && UNITS.has(tokens[k + 1])) return true;
    if (tokens[k] === 'واحد' && ['قیمت', 'نرخ'].includes(tokens[k - 1])) return true;
    if (['کیلویی', 'عددی'].includes(tokens[k]) && k === span.start - 1) return true;
  }
  return false;
}

function currencyFactor(token) {
  return token === 'ریال' ? 0.1 : 1;
}

function codeFromSpan(tokens, span) {
  const raw = tokens.slice(span.start, span.end);
  if (raw.length && raw.every(t => /^\d+$/.test(t))) return raw.join('');
  return String(span.value);
}

export function parsePurchase(text) {
  const norm = normalizeFa(text);
  const allTokens = norm.split(' ').filter(Boolean);
  const result = {
    name: '', qty: 1, unit: '', store: '', unitPrice: 0, total: 0,
    requestCode: '', taxId: '', note: '', date: '', raw: norm, unitPriceExplicit: false, totalExplicit: false,
  };
  if (!allTokens.length) return result;

  // ۰) تاریخ‌های ساده گفتاری
  for (const [word, offset] of Object.entries(DATE_HINTS)) {
    if (allTokens.includes(word)) {
      result.date = offset === 0 ? todayISO() : addDaysISO(todayISO(), offset);
      break;
    }
  }

  // ۰.۵) توضیحات: هرچه بعد از واژه توضیح/یادداشت آمده
  let tokens = allTokens;
  const noteIdx = allTokens.findIndex(t => NOTE_MARKERS.includes(t));
  if (noteIdx >= 0) {
    result.note = allTokens.slice(noteIdx + 1).join(' ').trim();
    tokens = allTokens.slice(0, noteIdx);
    while (tokens.length && ['با', 'و', 'به'].includes(tokens[tokens.length - 1])) tokens.pop();
  }
  tokens = tokens.filter(t => !(t in DATE_HINTS));
  tokens = tokens.flatMap(t => t.split(/[:：]/)).filter(Boolean);
  if (!tokens.length) return result;

  // ۰.۶) کد ملی / شماره اقتصادی
  for (let i = 0; i < tokens.length && !result.taxId; i += 1) {
    for (const [a, b] of TAX_MARKERS) {
      if (tokens[i] !== a || tokens[i + 1] !== b) continue;
      let j = i + 2;
      while (tokens[j] === ':' || tokens[j] === '-' || tokens[j] === 'و') j += 1;
      const parts = [];
      while (tokens[j] && /^\d+$/.test(tokens[j])) { parts.push(tokens[j]); j += 1; }
      const val = parts.join('');
      if (val && val.length >= 6) {
        result.taxId = val;
        tokens = [...tokens.slice(0, i), ...tokens.slice(j)];
      }
      break;
    }
  }
  if (!tokens.length) return result;

  const spans = findNumberSpans(tokens);
  const isUnit = token => UNITS.has(token);

  // ۱) شماره درخواست خرید
  let codeSpan = null;
  let codeMarkerIdx = -1;
  for (let i = 0; i < tokens.length; i += 1) {
    if (!CODE_MARKERS.includes(tokens[i])) continue;
    let j = i + 1;
    if (tokens[j] === 'خرید') j += 1;
    while (tokens[j] === ':' || tokens[j] === '-') j += 1;
    const span = spans.find(s => s.start === j);
    if (span) {
      result.requestCode = codeFromSpan(tokens, span);
      codeSpan = span;
      codeMarkerIdx = i;
      break;
    }
    const t = tokens[j];
    if (t && /[0-9a-z]/i.test(t) && !CURRENCY.has(t) && !isUnit(t) && t !== 'از' && !STORE_WORDS.includes(t)) {
      result.requestCode = t;
      codeSpan = { start: j, end: j + 1, value: 0 };
      codeMarkerIdx = i;
      break;
    }
  }

  // ۲) بازه‌های پولی (عددی که بعدش واحد پول آمده)
  const currencySpans = spans.filter(s => s !== codeSpan && tokens[s.end] && CURRENCY.has(tokens[s.end]));
  let unitPriceSpan = null;
  let totalSpan = null;
  for (const s of currencySpans) {
    if (isUnitPriceContext(tokens, s)) {
      if (!unitPriceSpan) unitPriceSpan = s;
    } else if (!totalSpan) {
      totalSpan = s;
    }
  }

  // ۳) مقدار و واحد
  let qtySpan = null;
  let qtyUnitIdx = -1;
  for (const s of spans) {
    if (s === codeSpan || currencySpans.includes(s)) continue;
    const next = tokens[s.end];
    if (next && isUnit(next)) {
      qtySpan = s;
      qtyUnitIdx = s.end;
      result.unit = UNIT_ALIASES[next];
      break;
    }
  }
  if (!qtySpan) {
    for (const s of spans) {
      if (s === codeSpan || currencySpans.includes(s)) continue;
      if (s.value > 0 && s.value < 1000) {
        qtySpan = s;
        break;
      }
    }
  }
  if (!qtySpan) {
    const u = tokens.find(t => isUnit(t));
    if (u && UNIT_ALIASES[u] !== 'عدد') result.unit = UNIT_ALIASES[u];
  }

  // ۴) قیمت‌های بدون واحد پول (مثل «پنجاه هزار» یا «50000»)
  if (!unitPriceSpan && !totalSpan) {
    const candidates = spans.filter(s =>
      s !== codeSpan && s !== qtySpan &&
      !(tokens[s.end] && isUnit(tokens[s.end])) &&
      (hasMultiplier(tokens, s) || s.value >= 1000)
    );
    for (const s of candidates) {
      if (isUnitPriceContext(tokens, s) && !unitPriceSpan) unitPriceSpan = s;
      else if (!totalSpan) totalSpan = s;
    }
  }

  // ۵) محاسبه قیمت‌ها
  if (unitPriceSpan) {
    const factor = currencyFactor(tokens[unitPriceSpan.end]);
    result.unitPrice = Math.round(unitPriceSpan.value * factor);
  }
  if (totalSpan) {
    const factor = currencyFactor(tokens[totalSpan.end]);
    result.total = Math.round(totalSpan.value * factor);
  }
  const qtyValue = qtySpan ? qtySpan.value : 1;
  result.qty = qtyValue > 0 ? qtyValue : 1;
  if (result.unitPrice && !result.total) {
    result.total = Math.round(result.unitPrice * result.qty);
  } else if (result.total && !result.unitPrice) {
    result.unitPrice = Math.round(result.total / result.qty);
  }

  const priceSpans = [unitPriceSpan, totalSpan].filter(Boolean);
  result.unitPriceExplicit = !!unitPriceSpan;
  result.totalExplicit = !!totalSpan;

  // ۶) فروشگاه: بعد از «از» یا بعد از واژه‌های فروشگاه
  let storeStart = -1;
  let storeEnd = tokens.length;
  const fromIdx = tokens.indexOf('از');
  if (fromIdx >= 0 && fromIdx + 1 < tokens.length) {
    storeStart = fromIdx + 1;
  } else {
    const sw = tokens.findIndex(t => STORE_WORDS.includes(t));
    if (sw >= 0) storeStart = sw + 1;
  }
  if (storeStart >= 0 && storeStart < tokens.length) {
    for (let j = storeStart; j < tokens.length; j += 1) {
      if (isPriceMarkerAt(tokens, j) || CODE_MARKERS.includes(tokens[j]) || CURRENCY.has(tokens[j])) {
        storeEnd = j;
        break;
      }
      const sp = spans.find(s => s.start === j);
      if (sp && (sp === qtySpan || sp === codeSpan || priceSpans.includes(sp))) {
        storeEnd = j;
        break;
      }
      if (isUnit(tokens[j]) && CODE_MARKERS.includes(tokens[j - 1])) {
        storeEnd = j;
        break;
      }
    }
    const rawStoreTokens = tokens.slice(storeStart, storeEnd).filter(t => t !== 'و' && !CURRENCY.has(t));
    let storeTokens = rawStoreTokens.filter(t => !STORE_WORDS.includes(t));
    if (!storeTokens.length) storeTokens = rawStoreTokens;
    result.store = storeTokens.join(' ').trim();
  } else {
    storeStart = -1;
  }

  // ۷) نام کالا: کلمه‌های قبل از «از» / فروشگاه / قیمت / کد درخواست
  let nameEnd = tokens.length;
  const storeIdx = tokens.findIndex(t => STORE_WORDS.includes(t));
  const priceIdx = tokens.findIndex((t, i) => isPriceMarkerAt(tokens, i));
  const firstPriceSpan = priceSpans.reduce((min, s) => (s.start < min ? s.start : min), tokens.length);
  const firstCodeIdx = codeMarkerIdx >= 0 ? codeMarkerIdx : tokens.findIndex(t => CODE_MARKERS.includes(t));
  [fromIdx, storeIdx, priceIdx, firstCodeIdx, firstPriceSpan].forEach(i => {
    if (i >= 0 && i < nameEnd) nameEnd = i;
  });

  const skip = new Set();
  if (qtySpan) for (let k = qtySpan.start; k < qtySpan.end; k += 1) skip.add(k);
  if (qtyUnitIdx >= 0 && qtyUnitIdx < nameEnd) skip.add(qtyUnitIdx);
  if (!qtySpan && result.unit) {
    const ui = tokens.findIndex(t => UNIT_ALIASES[t] === result.unit);
    if (ui >= 0 && ui < nameEnd) skip.add(ui);
  }
  if (codeSpan) for (let k = codeSpan.start; k < codeSpan.end; k += 1) skip.add(k);

  const nameTokens = [];
  for (let k = 0; k < nameEnd; k += 1) {
    if (skip.has(k)) continue;
    if (storeStart >= 0 && k >= storeStart && k < storeEnd) continue;
    if (k === fromIdx) continue;
    nameTokens.push(tokens[k]);
  }
  // حذف واژه‌های دستوری از ابتدا و انتهای نام
  while (nameTokens.length && ['و', 'خرید', 'ثبت', 'یک', 'لطفا', 'لطفاً'].includes(nameTokens[0])) nameTokens.shift();
  while (nameTokens.length && ['و', 'از', 'به', 'با'].includes(nameTokens[nameTokens.length - 1])) nameTokens.pop();
  result.name = nameTokens.join(' ').trim();

  // اگر نام خالی شد، از کل جمله تلاش کن
  if (!result.name) {
    const fallback = [];
    for (let k = 0; k < tokens.length; k += 1) {
      if (skip.has(k)) continue;
      if (storeStart >= 0 && k >= storeStart && k < storeEnd) continue;
      const t = tokens[k];
      if (CURRENCY.has(t) || CODE_MARKERS.includes(t) || STORE_WORDS.includes(t) || isUnit(t) || isPriceMarkerAt(tokens, k)) continue;
      if (spans.some(s => k >= s.start && k < s.end)) continue;
      if (['از', 'به', 'با', 'و', 'خرید', 'ثبت'].includes(t)) continue;
      fallback.push(t);
      if (fallback.length >= 4) break;
    }
    result.name = fallback.join(' ').trim();
  }

  return result;
}
