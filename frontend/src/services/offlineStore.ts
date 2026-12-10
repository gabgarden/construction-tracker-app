import { openDB, IDBPDatabase } from 'idb';

export interface OfflineMutation {
  id?: number;
  url: string;
  method: 'POST' | 'PUT';
  bodyJson: string;
  createdAt: number;
}

const DB_NAME = 'obratrack-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveCache<T>(key: string, value: T): Promise<void> {
  const db = await getDb();
  await db.put('cache', value, key);
}

export async function loadCache<T>(key: string): Promise<T | null> {
  const db = await getDb();
  return ((await db.get('cache', key)) as T | undefined) ?? null;
}

export async function enqueueMutation(mutation: Omit<OfflineMutation, 'id' | 'createdAt'>): Promise<void> {
  const db = await getDb();
  await db.add('outbox', { ...mutation, createdAt: Date.now() });
}

export async function getOutboxMutations(): Promise<OfflineMutation[]> {
  const db = await getDb();
  return db.getAll('outbox');
}

export async function removeOutboxMutation(id: number): Promise<void> {
  const db = await getDb();
  await db.delete('outbox', id);
}

/**
 * Compresses an image file in the browser before upload/offline storage
 * to preserve mobile data and IndexedDB quota.
 */
export async function compressImage(file: File, maxDimension = 1280): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : resolve(file)),
        'image/jpeg',
        0.8
      );
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(objectUrl);
      reject(e);
    };
    img.src = objectUrl;
  });
}
