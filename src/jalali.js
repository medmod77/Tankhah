// تبدیل و قالب‌بندی تاریخ شمسی (الگوریتم استاندارد جلالی)
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const MONTHS = ['', 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

function div(a, b) { return Math.trunc(a / b); }
function mod(a, b) { return a - Math.trunc(a / b) * b; }

function jalCal(jy, withoutLeap) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm = 0;
  let jump = 0;
  let leap = 0;
  let i;
  for (i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (!withoutLeap) {
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
  }
  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd) {
  const r = jalCal(jy, true);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 622;
  const r = jalCal(jy, false);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy: jy + 1, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy: jy + 1, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function toJalaali(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }
export function toGregorian(jy, jm, jd) { return d2g(j2d(jy, jm, jd)); }

export function toEnglishDigits(value) {
  return String(value == null ? '' : value)
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)));
}

export function toPersianDigits(value) {
  return String(value == null ? '' : value).replace(/\d/g, d => FA_DIGITS[Number(d)]);
}

export function pad2(n) { return String(n).padStart(2, '0'); }
export function isoFromParts(y, m, d) { return `${y}-${pad2(m)}-${pad2(d)}`; }

export function isJalaliLeap(jy) { return jalCal(jy, false).leap === 0; }

export function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

export function jalaliMonthName(jm) { return MONTHS[jm] || ''; }

export function isoToJalali(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  const j = toJalaali(Number(m[1]), Number(m[2]), Number(m[3]));
  return { jy: j.jy, jm: j.jm, jd: j.jd };
}

export function jalaliToIso(jy, jm, jd) {
  const g = toGregorian(Number(jy), Number(jm), Number(jd));
  return isoFromParts(g.gy, g.gm, g.gd);
}

export function todayISO() {
  const d = new Date();
  return isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function addDaysISO(iso, days) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(days || 0)));
  return isoFromParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function compareISO(a, b) { return String(a || '').localeCompare(String(b || '')); }

export function formatJalali(iso, style = 'long') {
  const j = isoToJalali(iso);
  if (!j) return '';
  if (style === 'short') return toPersianDigits(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`);
  if (style === 'dayMonth') return toPersianDigits(j.jd) + ' ' + MONTHS[j.jm];
  return toPersianDigits(j.jd) + ' ' + MONTHS[j.jm] + ' ' + toPersianDigits(j.jy);
}

export function jalaliWeekday(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'][dt.getUTCDay()];
}

// ستون‌های خالی اول ماه (هفته از شنبه شروع می‌شود)
export function monthFirstOffset(jy, jm) {
  const g = toGregorian(jy, jm, 1);
  const jsDay = new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay();
  return (jsDay + 1) % 7;
}

export function gregorianMonthStartISO(now = new Date()) {
  return isoFromParts(now.getFullYear(), now.getMonth() + 1, 1);
}

// شروع دوره تنخواه/گزارش. all یعنی بدون محدودیت.
export function periodStartISO(period, now = new Date()) {
  if (period === 'all') return null;
  if (period === 'monthly') return gregorianMonthStartISO(now);
  const isoToday = isoFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const j = isoToJalali(isoToday);
  return jalaliToIso(j.jy, j.jm, 1);
}

export function periodEndISO(period, now = new Date()) {
  if (period === 'all') return null;
  if (period === 'monthly') {
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return isoFromParts(last.getFullYear(), last.getMonth() + 1, last.getDate());
  }
  const isoToday = isoFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const j = isoToJalali(isoToday);
  return jalaliToIso(j.jy, j.jm, jalaliMonthLength(j.jy, j.jm));
}

export function dateStamp(now = new Date()) {
  return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
}
