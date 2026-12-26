/** کتابخانه رسانه — ذخیره‌سازی واقعی فایل‌ها در IndexedDB مرورگر */

export interface MediaItem {
  id: string;
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
  category: string;
  createdAt: string;
  blob: Blob;
}

const DB_NAME = 'fastbite_media';
const DB_VERSION = 1;
const STORE = 'files';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const st = db.createObjectStore(STORE, { keyPath: 'id' });
        st.createIndex('name', 'name');
        st.createIndex('category', 'category');
        st.createIndex('createdAt', 'createdAt');
        st.createIndex('mime', 'mime');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error('باز کردن پایگاه‌داده مرورگر (IndexedDB) ناموفق بود'));
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('خطای IndexedDB'));
      }),
  );
}

export const mediaAll = (): Promise<MediaItem[]> =>
  tx<MediaItem[]>('readonly', (s) => s.getAll() as IDBRequest<MediaItem[]>);

export const mediaGet = (id: string): Promise<MediaItem | undefined> =>
  tx<MediaItem | undefined>('readonly', (s) => s.get(id) as IDBRequest<MediaItem | undefined>);

export const mediaPut = (item: MediaItem): Promise<IDBValidKey> =>
  tx('readwrite', (s) => s.put(item));

export const mediaDelete = (id: string): Promise<undefined> =>
  tx('readwrite', (s) => s.delete(id) as unknown as IDBRequest<undefined>);

export const mediaDeleteMany = (ids: string[]): Promise<void> =>
  openDB().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const t = db.transaction(STORE, 'readwrite');
        const st = t.objectStore(STORE);
        ids.forEach((id) => st.delete(id));
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error ?? new Error('خطای حذف گروهی'));
      }),
  );

/** فضای مصرفی مرورگر */
export async function storageEstimate(): Promise<{ usage: number; quota: number }> {
  if (navigator.storage?.estimate) {
    const e = await navigator.storage.estimate();
    return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
  }
  return { usage: 0, quota: 0 };
}

/** حداکثر حجم هر فایل: ۵ مگابایت */
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** فرمت‌های مجاز */
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf'];
