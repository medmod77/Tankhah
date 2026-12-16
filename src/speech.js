// پل ارتباطی با افزونه بومی تشخیص گفتار آفلاین (Vosk) در اندروید
import { Capacitor, registerPlugin } from '@capacitor/core';

const OfflineSpeech = registerPlugin('OfflineSpeech');
let handlers = {};
let attached = false;

export function isSpeechSupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

async function attach() {
  if (attached || !isSpeechSupported()) return;
  attached = true;
  await OfflineSpeech.addListener('partial', e => {
    if (handlers.onPartial) handlers.onPartial(String((e && e.text) || ''));
  });
  await OfflineSpeech.addListener('result', e => {
    if (handlers.onResult) handlers.onResult(String((e && e.text) || ''));
  });
  await OfflineSpeech.addListener('error', e => {
    if (handlers.onError) handlers.onError(String((e && e.message) || 'خطای تشخیص گفتار'));
  });
}

export function setSpeechHandlers(h) {
  handlers = h || {};
  if (isSpeechSupported()) attach().catch(err => console.warn('speech listener', err));
}

export async function prepareSpeech() {
  if (!isSpeechSupported()) throw new Error('ثبت صوتی آفلاین فقط در نسخه اندروید فعال است.');
  await attach();
  await OfflineSpeech.prepare();
}

export async function startSpeech() {
  if (!isSpeechSupported()) throw new Error('ثبت صوتی آفلاین فقط در نسخه اندروید فعال است.');
  await attach();
  await OfflineSpeech.start();
}

export async function stopSpeech() {
  if (!isSpeechSupported()) return;
  await OfflineSpeech.stop();
}
