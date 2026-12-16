// به‌روزرسانی ویجت صفحه اصلی اندروید (فقط در نسخه اندروید)
import { registerPlugin, Capacitor } from '@capacitor/core';

const TankhahWidget = registerPlugin('TankhahWidget');

export function isWidgetSupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function updateHomeWidget(data) {
  if (!isWidgetSupported()) return;
  try {
    await TankhahWidget.update(data || {});
  } catch (err) {
    console.warn('widget update failed', err);
  }
}
