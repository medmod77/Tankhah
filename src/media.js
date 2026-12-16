// دوربین، فشرده‌سازی عکس و ذخیره/اشتراک فایل
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export function isNativePlatform() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isCancelError(err) {
  const m = String(err && err.message ? err.message : err || '').toLowerCase();
  return m.includes('cancel');
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(fr.error || new Error('خطا در خواندن فایل'));
    fr.readAsDataURL(blob);
  });
}

export async function blobToBase64(blob) {
  const dataUrl = await blobToDataURL(blob);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

export function dataURLToBlob(dataUrl) {
  const s = String(dataUrl || '');
  const comma = s.indexOf(',');
  const head = comma >= 0 ? s.slice(0, comma) : '';
  const mime = /data:([^;]+)/.exec(head);
  const bin = atob(comma >= 0 ? s.slice(comma + 1) : s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime ? mime[1] : 'image/jpeg' });
}

async function loadBitmap(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob);
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => { try { bmp.close(); } catch (e) { /* ignore */ } } };
    } catch (e) { /* fallback to Image */ }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('خواندن عکس ممکن نشد')); };
    img.src = url;
  });
}

// فشرده‌سازی عکس تا حداکثر بعد ۱۶۰۰ پیکسل و خروجی JPEG
export async function compressImage(blob, maxDim = 1600, quality = 0.78) {
  if (!blob || !blob.size) return blob;
  const loaded = await loadBitmap(blob);
  try {
    const { w, h } = loaded;
    if (!w || !h) return blob;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));
    if (blob.type === 'image/jpeg' && blob.size <= 350 * 1024 && scale === 1) return blob;
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(loaded.src, 0, 0, tw, th);
    const out = await new Promise(resolve => {
      canvas.toBlob(res => resolve(res), 'image/jpeg', quality);
    });
    return out || blob;
  } finally {
    loaded.close();
  }
}

// فقط در اندروید: گرفتن عکس با دوربین یا انتخاب چند عکس از گالری
export async function pickNativePhotos(source) {
  if (source === 'camera') {
    const photo = await Camera.getPhoto({
      quality: 82,
      width: 1600,
      correctOrientation: true,
      source: CameraSource.Camera,
      resultType: CameraResultType.DataUrl,
      saveToGallery: false,
    });
    if (!photo || !photo.dataUrl) return [];
    const res = await fetch(photo.dataUrl);
    return [await res.blob()];
  }
  const result = await Camera.pickImages({ quality: 82, width: 1600, limit: 0 });
  const blobs = [];
  for (const photo of (result.photos || [])) {
    try {
      const res = await fetch(photo.webPath);
      blobs.push(await res.blob());
    } catch (e) {
      console.warn('read photo failed', e);
    }
  }
  return blobs;
}

// ذخیره فایل: در مرورگر دانلود، در اندروید پنجره اشتراک/ذخیره
export async function saveBlobFile(blob, fileName, mime = blob.type || 'application/octet-stream') {
  if (isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    const written = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: fileName,
      text: fileName,
      url: written.uri,
      dialogTitle: 'ذخیره یا ارسال فایل',
    });
    return { shared: true, uri: written.uri };
  }
  const url = URL.createObjectURL(new Blob([blob], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { downloaded: true };
}
