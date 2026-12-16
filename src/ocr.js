// پل ارتباطی با موتور آفلاین خواندن متن عکس (Tesseract) در اندروید
import { registerPlugin, Capacitor } from '@capacitor/core';
import { extractReceiptInfo, extractReceiptItems } from './receipt.js';

export { extractReceiptInfo, extractReceiptItems };

const ReceiptOcr = registerPlugin('ReceiptOcr');

export function isOcrSupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function recognizeReceiptImage(dataUrl) {
  if (!isOcrSupported()) throw new Error('خواندن خودکار عکس فقط در نسخه اندروید فعال است.');
  const res = await ReceiptOcr.recognize({ dataUrl });
  return String((res && res.text) || '');
}
