// دسته‌بندی‌های خرید و بودجه هر دسته
export const DEFAULT_CATEGORIES = ['خوراکی', 'حمل‌ونقل', 'اداری', 'نظافت', 'مهمانی', 'تعمیرات', 'سایر'];

export function normalizeCategories(raw) {
  const list = [];
  const seen = new Set();
  const add = (name, budget) => {
    const n = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!n) return;
    const key = n.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const b = Number(budget);
    list.push({ name: n, budget: Number.isFinite(b) && b > 0 ? Math.round(b) : 0 });
  };
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') add(item, 0);
      else if (item && typeof item === 'object') add(item.name, item.budget);
    }
  }
  if (!list.length) {
    for (const n of DEFAULT_CATEGORIES) add(n, 0);
  }
  return list;
}

export function categoryNames(categories) {
  return normalizeCategories(categories).map(c => c.name);
}
