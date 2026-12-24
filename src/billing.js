// خرید اشتراک و خرید کامل از کافه‌بازار (Poolakey) و تعریف محصول‌ها
import { registerPlugin, Capacitor } from '@capacitor/core';

const NativeBilling = registerPlugin('TankhahBilling');

export const TRIAL_DAYS = 30;

// قیمت واقعی از پنل کافه‌بازار خوانده می‌شود. این مقادیر فقط وقتی نشان داده می‌شوند
// که قیمت از بازار در دسترس نباشد.
export const SUBSCRIPTION_PRODUCTS = {
  monthly: { id: 'tankhah_monthly', label: 'ماهانه', price: '۴۹٬۰۰۰ تومان', days: 30 },
  yearly: { id: 'tankhah_yearly', label: 'سالانه', price: '۳۹۹٬۰۰۰ تومان', days: 365 },
};

// محصول غیرمصرفی: یک بار خرید، برای همیشه
export const LIFETIME_PRODUCT = {
  id: 'tankhah_lifetime',
  label: 'خرید کامل برنامه',
  price: '',
};

export const PRODUCT_IDS = [
  SUBSCRIPTION_PRODUCTS.monthly.id,
  SUBSCRIPTION_PRODUCTS.yearly.id,
  LIFETIME_PRODUCT.id,
];

export function isNativeBilling() {
  return Capacitor.isNativePlatform();
}

export async function fetchBillingStatus() {
  if (!isNativeBilling()) return { active: false, lifetime: false, native: false, error: 'not_native' };
  try {
    const res = await NativeBilling.status();
    return { ...res, native: true };
  } catch (err) {
    return {
      active: false,
      lifetime: false,
      native: true,
      error: String((err && (err.code || err.message)) || 'unknown'),
    };
  }
}

export async function purchaseSubscription(productId) {
  if (!isNativeBilling()) {
    const e = new Error('not_native');
    e.code = 'not_native';
    throw e;
  }
  return NativeBilling.subscribe({ productId });
}

export async function purchaseLifetime(productId) {
  if (!isNativeBilling()) {
    const e = new Error('not_native');
    e.code = 'not_native';
    throw e;
  }
  return NativeBilling.purchase({ productId });
}
