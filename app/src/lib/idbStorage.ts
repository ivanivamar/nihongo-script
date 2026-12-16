/**
 * A tiny key-value store on IndexedDB for the persisted app state. localStorage caps at
 * about 5 MB, which months of class ink would outgrow; IndexedDB has room to spare.
 */
import type { StateStorage } from 'zustand/middleware';

const DB = 'nihongo-script';
const STORE = 'kv';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbp)
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const idbStorage: StateStorage = {
  getItem: async (k) => (await run<string | undefined>('readonly', (s) => s.get(k))) ?? null,
  setItem: (k, v) => run('readwrite', (s) => s.put(v, k)).then(() => undefined),
  removeItem: (k) => run('readwrite', (s) => s.delete(k)).then(() => undefined),
};
