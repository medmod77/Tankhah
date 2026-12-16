// ذخیره‌سازی محلی روی گوشی (IndexedDB) - بدون نیاز به اینترنت
const DB_NAME = 'pettycash-db';
const DB_VERSION = 1;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('purchases')) {
        const s = db.createObjectStore('purchases', { keyPath: 'id' });
        s.createIndex('date', 'date');
        s.createIndex('requestCode', 'requestCode');
      }
      if (!db.objectStoreNames.contains('photos')) {
        db.createObjectStore('photos', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    const req = fn(s);
    if (req) req.onsuccess = () => { result = req.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const DB = {
  async all(store) { return (await tx(store, 'readonly', s => s.getAll())) || []; },
  async get(store, key) { return await tx(store, 'readonly', s => s.get(key)); },
  async put(store, val) { return await tx(store, 'readwrite', s => s.put(val)); },
  async del(store, key) { return await tx(store, 'readwrite', s => s.delete(key)); },
  async clear(store) { return await tx(store, 'readwrite', s => s.clear()); },

  async getSetting(key, def) {
    const row = await this.get('settings', key);
    return row ? row.value : def;
  },
  async setSetting(key, value) {
    return this.put('settings', { key, value });
  },
};

export default DB;
