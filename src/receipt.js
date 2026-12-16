// استخراج پیشنهادی مبلغ، فروشگاه و تاریخ از متن خام فاکتور یا فیش
// این توابع کاملاً محلی هستند و به خروجی موتور OCR اندروید وابسته‌اند.
import {
  toEnglishDigits, jalaliToIso, jalaliMonthLength, jalaliMonthName, pad2,
} from './jalali.js';

const RLM_RE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
const NUMBER_RE = /(?<![\d])(?:\d{1,3}(?:[,\u066c\u060c.\u066b]\d{3})+(?:[.,]\d{1,2})?|\d{1,3}(?:[ \u00a0]\d{3}){1,}(?:[.,]\d{1,2})?|\d{4,15}(?:[.,]\d{1,2})?|\d{1,3})(?![\d])/g;
const CURRENCY_RE = /(?:ریال|IRR|RLS|Rials?|تومان|تومن|IRT|Toman)/i;
const RIAL_RE = /^(?:ریال|IRR|RLS|Rials?)$/i;

const ID_BEFORE_RE = /(?:شماره|کد|تلفن|موبایل|ترمینال|مرجع|پیگیری|درخواست|سفارش|صندوق|شناسه|اقتصادی|پستی|ملی|حساب|سریال|مشتری)(?:\s+[^\d:：]{1,14})?\s*[:：\-–]?\s*$/;
const AMOUNT_BEFORE_RE = /(?:مبلغ|جمع|قابل\s+پرداخت|بدهی|پرداختی|نقدی|مانده)\s*(?:[^\d:：]{0,12})\s*[:：\-–]?\s*$/;

const KEYWORD_GROUPS = [
  {
    re: /(?:مبلغ\s+قابل\s+پرداخت|قابل\s+پرداخت|مبلغ\s+نهایی|جمع\s+نهایی|مبلغ\s+پرداختی|پرداختی\s+نهایی)/g,
    score: 140,
  },
  {
    re: /(?:جمع\s+کل|مبلغ\s+کل|مبلغ\s+فاکتور|جمع\s+فاکتور|مجموع\s+کل|جمع\s+خرید|مبلغ\s+خرید)/g,
    score: 120,
  },
  {
    re: /(?:مبلغ\s+بدهی|بدهی|مانده\s+حساب)/g,
    score: 100,
  },
  {
    re: /(?:^|\s)(جمع)(?=\s|:|$)/g,
    score: 60,
    group: 1,
  },
  {
    re: /(?:مبلغ|نقدی|کارت|تراکنش|پرداخت|خرید|افزایش\s+موجودی)/g,
    score: 40,
  },
];

const DOC_TITLES_RE = /^(?:فاکتور(?:\s+فروش|\s+خرید|\s+الکترونیکی|\s+رسمی|\s+ساده)?|صورت\s*حساب(?:\s+فروش)?|صورتحساب(?:\s+فروش)?|رسید(?:\s+خرید|\s+فروش|\s+بانکی|\s+فروشگاهی)?|فیش(?:\s+خرید)?|قبض|invoice(?:\s+receipt)?|receipt|خرید)$/i;
const STORE_WORD_RE = /(?:فروشگاه|هایپر|سوپرمارکت|مغازه|بازار|رستوران|داروخانه|نانوایی|قصابی|شرکت|پخش|نمایندگی|شعبه|فروشنده)/;
const STORE_COLON_RE = /^((?:نام\s+)?(?:فروشگاه(?:\s+زنجیره[‌ ]ای)?|فروشنده|هایپر(?:\s*مارکت)?|سوپرمارکت|مغازه|بازار|شرکت|رستوران|داروخانه|نانوایی|قصابی|نمایندگی|پخش|شعبه))\s*[:：\-–]\s*(.+)$/u;
const STORE_SPACE_RE = /^((?:نام\s+)?(?:فروشگاه(?:\s+زنجیره[‌ ]ای)?|فروشنده|هایپر(?:\s*مارکت)?|سوپرمارکت|مغازه|بازار|شرکت|رستوران|داروخانه|نانوایی|قصابی|نمایندگی|پخش|شعبه))\s+(.+)$/u;
const STORE_GENERIC_RE = /^(?:فروشگاه|فروشنده|شرکت|مغازه|بازار|هایپر|سوپرمارکت|نام\s+فروشگاه|نام\s+فروشنده)$/;
const STORE_BAD_RE = /(?:تومان|تومن|ریال|IRR|IRT|تخفیف|مالیات|جمع|مبلغ|قیمت|فاکتور|رسید|فیش|تاریخ|ساعت|تلفن|آدرس|خیابان|بلوار|کوچه|پلاک|طبقه|واحد|کدپستی|شناسه|اقتصادی|وبسایت|www\.|@|اینستاگرام|تلگرام|شماره)/i;
const STORE_HEADER_BAD_START_RE = /^(?:تاریخ|شماره|کد|تلفن|موبایل|آدرس|خریدار|مشتری|کد\s*اقتصادی|شناسه|مالیات|جمع|مبلغ|قیمت|تفکیک|توضیحات|شعبه|صندوق|تعداد|ردیف|شرح|کالا|اقلام|جزئیات|مشخصات|ساعت|پیگیری|مرجع|حساب|کارت|نقدی|تخفیف|عوارض|کرایه|اجرت|مشتری\s+گرامی|خریدار\s+گرامی|به\s+نام\s+خدا|بسم\s+الله|بسمه\s+تعالی)/;

const MONTHS = [];
for (let m = 1; m <= 12; m += 1) MONTHS.push({ name: jalaliMonthName(m), idx: m });

function cleanLine(line) {
  return String(line || '')
    .replace(RLM_RE, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u00a0\t]/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

function normalizeLines(raw) {
  let s = toEnglishDigits(String(raw || ''));
  s = s
    .replace(RLM_RE, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u00a0/g, ' ')
    .replace(/(?<=\d)[Oo](?=\d)/g, '0')
    .replace(/(?<=\d)[lI|](?=\d)/g, '1');
  return s.split(/\r?\n/).map(cleanLine).filter(Boolean);
}

function maskNonAmount(line) {
  const mask = m => ' '.repeat(m.length);
  return line
    .replace(/(?<!\d)\d{1,4}\s*[\/\-.]\s*\d{1,2}\s*[\/\-.]\s*\d{1,4}(?!\d)/g, mask)
    .replace(/(?<!\d)\d{1,2}:\d{2}(?::\d{2})?(?!\d)/g, mask)
    .replace(/(?:\+?98|0)\s?9\d{2}[\s-]?\d{3}[\s-]?\d{4}/g, mask)
    .replace(/(?<!\d)(?:\d{4}[\s-]?){3}\d{4}(?!\d)/g, mask)
    .replace(/(?<!\d)\d{16}(?!\d)/g, mask);
}

function parseAmountToken(raw) {
  let s = String(raw).replace(/[\u00a0 ]/g, '');
  let dec = '';
  const m = /^(.*?)[.,](\d{1,2})$/.exec(s);
  if (m && /\d/.test(m[1])) {
    dec = m[2];
    s = m[1];
  }
  s = s.replace(/[,\u066c\u060c\u066b.]/g, '');
  if (!s) return null;
  const val = Number(s + (dec ? '.' + dec : ''));
  return Number.isFinite(val) ? val : null;
}

function hasGroupSeparator(raw) {
  return /[,\u066c\u060c.\u066b \u00a0]/.test(String(raw));
}

function detectCurrency(line, cand) {
  const after = line.slice(cand.end, cand.end + 18);
  const before = line.slice(Math.max(0, cand.start - 18), cand.start);
  const mAfter = CURRENCY_RE.exec(after);
  const mBefore = CURRENCY_RE.exec(before);
  const word = mAfter ? mAfter[0] : (mBefore ? mBefore[0] : '');
  if (!word) return { unit: '', word: '', factor: 1 };
  if (RIAL_RE.test(word)) return { unit: 'rial', word, factor: 0.1 };
  return { unit: 'toman', word, factor: 1 };
}

function isIdBefore(line, cand) {
  const before = line.slice(Math.max(0, cand.start - 34), cand.start);
  if (!ID_BEFORE_RE.test(before)) return false;
  if (AMOUNT_BEFORE_RE.test(before)) return false;
  return true;
}

function isYearLike(cand) {
  if (!Number.isInteger(cand.value) || hasGroupSeparator(cand.raw)) return false;
  return (cand.value >= 1300 && cand.value <= 1500) || (cand.value >= 2000 && cand.value <= 2100);
}

function findAmounts(line, displayLine) {
  const out = [];
  const text = maskNonAmount(line);
  NUMBER_RE.lastIndex = 0;
  let m;
  while ((m = NUMBER_RE.exec(text)) !== null) {
    const raw = m[0];
    const value = parseAmountToken(raw);
    if (!(value > 0)) continue;
    const cand = { raw, value, start: m.index, end: m.index + raw.length, line: displayLine };
    const currency = detectCurrency(displayLine, cand);
    cand.currency = currency;
    if (isIdBefore(displayLine, cand)) continue;
    out.push(cand);
  }
  return out;
}

function isValueOnlyLine(line) {
  return /^[\d\s,،٬.\-+/]+(?:تومان|تومن|ریال|IRR|IRT|Tomans?)?\s*$/i.test(line.trim());
}

function extractAmount(lines) {
  let best = null;
  for (let li = 0; li < lines.length; li += 1) {
    const line = lines[li];
    const cands = findAmounts(line, line);
    for (const group of KEYWORD_GROUPS) {
      group.re.lastIndex = 0;
      let m;
      while ((m = group.re.exec(line)) !== null) {
        const label = group.group ? (m[group.group] || '').trim() : m[0].trim().replace(/\s+/g, ' ');
        const kwStart = m.index;
        const kwEnd = m.index + m[0].length;
        const valid = cands.filter(c => c.value >= 100 && c.value <= 1e12);
        let pick = null;
        let pickLine = line;
        let usedNextLine = false;
        const after = valid.filter(c => c.start >= kwEnd).sort((a, b) => a.start - b.start);
        if (after.length) pick = after[0];
        if (!pick) {
          const before = valid.filter(c => c.end <= kwStart).sort((a, b) => b.end - a.end);
          if (before.length) pick = before[0];
        }
        if (!pick) {
          for (let k = li + 1; k < Math.min(lines.length, li + 3); k += 1) {
            const t = lines[k].trim();
            if (!t) continue;
            if (isValueOnlyLine(t)) {
              const nc = findAmounts(lines[k], lines[k]).filter(c => c.value >= 100 && c.value <= 1e12);
              if (nc.length) {
                pick = nc[0];
                pickLine = lines[k];
                usedNextLine = true;
              }
            }
            break;
          }
        }
        if (!pick) continue;
        if (isYearLike(pick) && !pick.currency.unit && /(?:^|\s)تاریخ(?:\s|:|$)/.test(line)) continue;
        let score = group.score;
        if (pick.currency.unit) score += 20;
        if (hasGroupSeparator(pick.raw)) score += 5;
        if (usedNextLine) score -= 15;
        score += Math.min(li, 60) * 0.05;
        if (!best || score >= best.score) {
          best = { score, pick, pickLine, keyword: label, usedNextLine };
        }
      }
    }
  }

  if (!best) {
    // اگر برچسب مبلغ پیدا نشد، بزرگ‌ترین عدد معتبر (به تومان) را پیشنهاد بده
    let fallback = null;
    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li];
      const cands = findAmounts(line, line);
      for (const c of cands) {
        if (c.value < 1000 || c.value > 1e12) continue;
        if (isYearLike(c)) continue;
        if (c.currency.unit === '' && c.raw.length >= 10) continue;
        const tomanValue = c.value * c.currency.factor;
        const score = tomanValue + (c.currency.unit ? 0.5 : 0) + li * 0.001;
        if (!fallback || score >= fallback.score) fallback = { score, pick: c, pickLine: line };
      }
    }
    if (fallback) best = { ...fallback, keyword: 'بزرگ‌ترین مبلغ' };
  }

  if (!best) {
    return { total: 0, originalAmount: 0, originalCurrency: '', rialConverted: false, amountLabel: '' };
  }

  const c = best.pick;
  const unit = c.currency.unit;
  const rialConverted = unit === 'rial';
  const total = Math.round(c.value * c.currency.factor);
  return {
    total: total > 0 && total <= 1e12 ? total : 0,
    originalAmount: c.value,
    originalCurrency: unit,
    rialConverted,
    amountLabel: best.keyword || '',
    amountRaw: c.raw,
  };
}

function gregorianToIso(y, m, d) {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function validJalali(jy, jm, jd) {
  if (jy < 1390 || jy > 1425 || jm < 1 || jm > 12 || jd < 1) return false;
  return jd <= jalaliMonthLength(jy, jm);
}

function extractDate(lines) {
  const candidates = [];
  const add = (iso, text, lineIdx, source) => {
    if (!iso) return;
    const line = lines[lineIdx] || '';
    let score = 10 - lineIdx * 0.5;
    if (source === 'jalali') score += 5;
    if (/(?:^|\s)تاریخ(?:\s|:|$)/.test(line) || /date/i.test(line)) score += 25;
    if (/(?:تاریخ\s*(?:خرید|فاکتور|فیش|رسید|ثبت|صدور|صورتحساب))/.test(line)) score += 10;
    if (/(?:چاپ|انقضا|اعتبار|انقضاء)/.test(line)) score -= 12;
    candidates.push({ iso, text, source, score, lineIdx });
  };

  lines.forEach((line, li) => {
    let m;
    const jalRe = /(?<!\d)(1[34]\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g;
    while ((m = jalRe.exec(line)) !== null) {
      const jy = Number(m[1]);
      const jm = Number(m[2]);
      const jd = Number(m[3]);
      if (!validJalali(jy, jm, jd)) continue;
      add(jalaliToIso(jy, jm, jd), m[0], li, 'jalali');
    }

    for (const month of MONTHS) {
      const escaped = month.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dm = new RegExp(`(\\d{1,2})\\s*(?:ماه\\s+)?${escaped}\\s*(\\d{2,4})`, 'g');
      while ((m = dm.exec(line)) !== null) {
        let jy = Number(m[2]);
        if (jy < 100) jy += jy < 50 ? 1400 : 1300;
        const jd = Number(m[1]);
        if (!validJalali(jy, month.idx, jd)) continue;
        add(jalaliToIso(jy, month.idx, jd), m[0], li, 'jalali');
      }
      const md = new RegExp(`${escaped}\\s*(\\d{1,2})\\s*(?:ماه\\s*)?(\\d{4})`, 'g');
      while ((m = md.exec(line)) !== null) {
        const jy = Number(m[2]);
        const jd = Number(m[1]);
        if (!validJalali(jy, month.idx, jd)) continue;
        add(jalaliToIso(jy, month.idx, jd), m[0], li, 'jalali');
      }
    }

    const gregYmd = /(?<!\d)(20\d{2}|19\d{2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g;
    while ((m = gregYmd.exec(line)) !== null) {
      const iso = gregorianToIso(Number(m[1]), Number(m[2]), Number(m[3]));
      if (iso) add(iso, m[0], li, 'gregorian');
    }
    const gregDmy = /(?<!\d)(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(20\d{2}|19\d{2})(?!\d)/g;
    while ((m = gregDmy.exec(line)) !== null) {
      const iso = gregorianToIso(Number(m[3]), Number(m[2]), Number(m[1]));
      if (iso) add(iso, m[0], li, 'gregorian');
    }
  });

  if (!candidates.length) return { date: '', dateSource: '', dateNote: '' };
  candidates.sort((a, b) => (b.score - a.score) || (a.lineIdx - b.lineIdx));
  const best = candidates[0];
  return {
    date: best.iso,
    dateSource: best.source,
    dateNote: best.source === 'gregorian' ? 'تاریخ میلادی عکس به شمسی تبدیل شد.' : '',
  };
}

function cleanStoreValue(raw) {
  let v = cleanLine(raw)
    .replace(/^[\s:：\-–—•*]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const cut = v.search(/\s+(?:تلفن|شماره|کد|تاریخ|ساعت|آدرس|فکس|موبایل|پیگیری|مرجع|فاکتور|رسید|صندوق)\s*[:：\-]?/);
  if (cut > 0) v = v.slice(0, cut);
  v = v.replace(/[\s,،:：\-–—|]+$/g, '').trim();
  if (v.length > 60) v = v.slice(0, 60).trim();
  return v;
}

function isStoreValueOk(value) {
  if (!value || value.length < 3 || value.length > 60) return false;
  if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(value)) return false;
  if (STORE_GENERIC_RE.test(value)) return false;
  if (DOC_TITLES_RE.test(value)) return false;
  if (STORE_BAD_RE.test(value)) return false;
  return true;
}

function storeFromLabel(line) {
  let m = STORE_COLON_RE.exec(line);
  if (m) {
    const label = m[1].trim();
    let value = cleanStoreValue(m[2]);
    if (!isStoreValueOk(value)) return '';
    if (/^فروشگاه/.test(label) && !/^فروشگاه/.test(value)) value = 'فروشگاه ' + value;
    return value;
  }
  m = STORE_SPACE_RE.exec(line);
  if (m) {
    const label = m[1].trim();
    const rest = cleanStoreValue(m[2]);
    if (!rest || STORE_GENERIC_RE.test(rest) || STORE_HEADER_BAD_START_RE.test(rest)) return '';
    const value = /^فروشنده$/.test(label) ? cleanStoreValue(rest) : cleanStoreValue(line);
    return isStoreValueOk(value) ? value : '';
  }
  return '';
}

function isHeaderStoreCandidate(line) {
  if (!line || line.length < 3 || line.length > 55) return false;
  if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(line)) return false;
  if (DOC_TITLES_RE.test(line)) return false;
  if (STORE_HEADER_BAD_START_RE.test(line)) return false;
  if (STORE_BAD_RE.test(line)) return false;
  if (/\d{1,4}\s*[\/\-.]\s*\d{1,2}/.test(line)) return false;
  if (/\d{1,2}:\d{2}/.test(line)) return false;
  if (/(?:\d[,\u066c\u060c.\u066b]\d{3}|\d{5,})/.test(line)) return false;
  return true;
}

function extractStore(lines) {
  const candidates = [];
  for (let li = 0; li < lines.length; li += 1) {
    const line = lines[li];
    const labeled = storeFromLabel(line);
    if (labeled) {
      candidates.push({ value: labeled, score: 80 - Math.min(li, 40) });
      continue;
    }
    if (li >= 12) continue;
    const cleaned = cleanStoreValue(line);
    if (!isHeaderStoreCandidate(cleaned)) continue;
    let score = 30 - li * 1.5;
    if (STORE_WORD_RE.test(cleaned)) score += 25;
    if (cleaned.length > 38) score -= 5;
    candidates.push({ value: cleaned, score });
  }
  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].value;
}

export function extractReceiptInfo(rawText) {
  const original = String(rawText || '').trim();
  const lines = normalizeLines(original);
  if (!lines.length) {
    return {
      total: 0, originalAmount: 0, originalCurrency: '', rialConverted: false,
      amountLabel: '', store: '', date: '', dateSource: '', dateNote: '', rawText: original,
    };
  }
  const amount = extractAmount(lines);
  const date = extractDate(lines);
  const store = extractStore(lines);
  return {
    ...amount,
    store,
    ...date,
    rawText: original,
  };
}

// ---------- خواندن اقلام ردیفی فاکتور ----------
const ITEM_SKIP_RE = /(?:جمع|مبلغ|قابل\s+پرداخت|پرداخت|بدهی|مانده|تخفیف|مالیات|عوارض|کرایه|اجرت|نقدی|کارت|تراکنش|موجودی|فاکتور|رسید|فیش|صورت\s*حساب|صورتحساب|تاریخ|ساعت|تلفن|موبایل|آدرس|شعبه|صندوق|شماره|\bکد\b|شناسه|اقتصادی|پستی|خریدار|مشتری|فروشنده|فروشگاه|ایمیل|www|اینستاگرام|تلگرام|بانک|حساب|سفارش|پیگیری|مرجع|ردیف|شرح\s+کالا|نام\s+کالا|قیمت\s+واحد|قیمت\s+کل|تعداد|واحد|کالا|اقلام|جزئیات|مشخصات|پذیرنده|پایانه|عابربانک)/i;
const ITEM_HEADER_RE = /^(?:ردیف|شرح|نام\s+کالا|کالا|تعداد|واحد|قیمت|مبلغ|جمع|اقلام|جزئیات)/;
const ITEM_UNIT_RE = /(کیلوگرم|کیلو|گرم|عدد|بسته|لیتر|متر|کارتن|جعبه|دستگاه|جلد|شانه|بطری|قوطی|کیسه|حلقه|ورق|تخته|جفت|عددی)/;

function itemKey(name, total) {
  return cleanLine(name).replace(/\s+/g, ' ').toLowerCase() + '|' + Math.round(total);
}

export function extractReceiptItems(rawText) {
  const lines = normalizeLines(String(rawText || ''));
  const items = [];
  const seen = new Set();
  if (!lines.length) return items;

  const numbersOf = (lineText) => {
    const out = [];
    const masked = maskNonAmount(lineText);
    NUMBER_RE.lastIndex = 0;
    let m;
    while ((m = NUMBER_RE.exec(masked)) !== null) {
      const raw = m[0];
      const val = parseAmountToken(raw);
      if (!(val > 0)) continue;
      const start = m.index;
      const end = start + raw.length;
      const before = lineText.slice(Math.max(0, start - 14), start);
      const after = lineText.slice(end, end + 14);
      const wordB = (before.match(CURRENCY_RE) || [''])[0];
      const wordA = (after.match(CURRENCY_RE) || [''])[0];
      const isRial = RIAL_RE.test(wordB) || RIAL_RE.test(wordA);
      out.push({ raw, val, start, end, toman: isRial ? val * 0.1 : val });
    }
    return out;
  };

  const addItem = (nameRaw, nums, lineForUnit) => {
    if (items.length >= 25) return;
    let name = cleanLine(nameRaw)
      .replace(/^[\d\s.\-–—•*#|]+/, '')
      .replace(/[:：\-–—|]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!name || name.length < 2 || name.length > 60) return;
    if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(name)) return;
    if (ITEM_SKIP_RE.test(name)) return;
    if (DOC_TITLES_RE.test(name)) return;

    const vals = nums.filter(n => n.toman >= 100 && n.toman <= 1e12);
    if (!vals.length) return;
    let qty = 1;
    let total = 0;
    let unitPrice = 0;
    const isSmallInt = (n) => Number.isInteger(n.val) && n.val >= 1 && n.val <= 1000 && !hasGroupSeparator(n.raw);

    if (vals.length === 1) {
      total = vals[0].toman;
    } else if (vals.length === 2) {
      const [a, b] = vals;
      if (isSmallInt(a) && a.val * 1000 <= b.toman) {
        qty = a.val; total = b.toman; unitPrice = total / qty;
      } else if (isSmallInt(b) && b.val * 1000 <= a.toman) {
        qty = b.val; total = a.toman * b.val; unitPrice = a.toman;
      } else {
        total = b.toman;
        if (a.toman > 0 && a.toman < total) unitPrice = a.toman;
      }
    } else {
      total = vals[vals.length - 1].toman;
      for (const c of vals.slice(0, -1)) {
        if (isSmallInt(c) && c.toman * 1000 <= total * 1.05) { qty = c.val; break; }
      }
      unitPrice = qty > 0 ? total / qty : total;
    }
    total = Math.round(total);
    if (!(total >= 100) || total > 1e12) return;
    if (!(qty > 0)) qty = 1;
    if (!(unitPrice > 0)) unitPrice = total / qty;
    unitPrice = Math.round(unitPrice * 100) / 100;

    const unitMatch = ITEM_UNIT_RE.exec(lineForUnit || '');
    const unit = unitMatch ? unitMatch[1] : '';
    const key = itemKey(name, total);
    if (seen.has(key)) return;
    seen.add(key);
    items.push({
      name: name.slice(0, 60),
      qty,
      unit,
      unitPrice,
      totalPrice: total,
    });
  };

  for (let li = 0; li < lines.length; li += 1) {
    const line = lines[li];
    if (!line || line.length < 3) continue;
    if (ITEM_HEADER_RE.test(line) && !/\d{3,}/.test(line)) continue;
    if (ITEM_SKIP_RE.test(line)) continue;

    let nums = numbersOf(line);
    let nameSource = line;
    let unitLine = line;
    if (!nums.length) {
      if (!/[\u0600-\u06FFA-Za-z]{2,}/.test(line)) continue;
      const next = lines[li + 1];
      if (!next || !isValueOnlyLine(next)) continue;
      const nextNums = numbersOf(next);
      if (!nextNums.length) continue;
      nums = nextNums;
      nameSource = line;
      unitLine = line + ' ' + next;
    }
    if (!nums.length) continue;
    const cut = nums[0].start;
    let name = nameSource.slice(0, cut).trim();
    if (!name || !/[\u0600-\u06FFA-Za-z]{2,}/.test(name)) {
      name = nameSource
        .replace(NUMBER_RE, ' ')
        .replace(/(?:ریال|تومان|تومن|IRR|IRT)/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    // اگر نام فقط شامل کلمه واحد باشد، فاکتور قبول نشود
    if (name && ITEM_UNIT_RE.test(name) && name.replace(ITEM_UNIT_RE, '').replace(/\s+/g, '').length < 2) continue;
    addItem(name, nums, unitLine);
  }

  return items;
}
