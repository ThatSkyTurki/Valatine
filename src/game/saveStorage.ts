import type { SavedGameData } from './types';

export const SAVE_STORAGE_KEY = 'valatine_save_v1';
const IDB_NAME = 'valatine_persist_db';
const IDB_STORE = 'saves';
const CACHE_NAME = 'valatine-save-cache-v1';
const CACHE_URL = '/__valatine_save_v1.json';
const API_SAVE_URL = '/api/save';

export function isValidSavedGame(raw: unknown): raw is SavedGameData {
  if (!raw || typeof raw !== 'object') return false;
  const parsed = raw as Partial<SavedGameData>;
  return Boolean(
    parsed.version === 1 &&
      (parsed.phase === 'island' ||
        parsed.phase === 'open_world' ||
        parsed.phase === 'sailor_meadow' ||
        parsed.phase === 'whispering_forest') &&
      Array.isArray(parsed.playerPos) &&
      parsed.playerPos.length >= 3 &&
      Number.isFinite(parsed.playerPos[0]) &&
      Number.isFinite(parsed.playerPos[1]) &&
      Number.isFinite(parsed.playerPos[2]),
  );
}

export function readSyncSavedGame(): SavedGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidSavedGame(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocalStorage(json: string): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, json);
  } catch {
    // ignore storage quota errors
  }
}

function openSaveDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIndexedDB(json: string): Promise<void> {
  const db = await openSaveDB();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(json, SAVE_STORAGE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function readIndexedDB(): Promise<SavedGameData | null> {
  const db = await openSaveDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(SAVE_STORAGE_KEY);
      req.onsuccess = () => {
        const val = req.result;
        db.close();
        if (typeof val !== 'string') {
          resolve(null);
          return;
        }
        try {
          const parsed = JSON.parse(val);
          resolve(isValidSavedGame(parsed) ? parsed : null);
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeCacheStorage(json: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      CACHE_URL,
      new Response(json, { headers: { 'Content-Type': 'application/json' } }),
    );
  } catch {
    // ignore cache errors
  }
}

async function readCacheStorage(): Promise<SavedGameData | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(CACHE_URL);
    if (!res) return null;
    const parsed = await res.json();
    return isValidSavedGame(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeServerSave(json: string): Promise<void> {
  try {
    await fetch(API_SAVE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: json,
      keepalive: true,
    });
  } catch {
    // offline or static preview fallback: client durable stores remain intact
  }
}

async function readServerSave(): Promise<SavedGameData | null> {
  try {
    const res = await fetch(API_SAVE_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const body = (await res.json()) as { save?: unknown };
    return isValidSavedGame(body?.save) ? body.save : null;
  } catch {
    return null;
  }
}

export function persistSavedGame(payload: SavedGameData): void {
  const json = JSON.stringify(payload);
  writeLocalStorage(json);
  void Promise.allSettled([
    writeIndexedDB(json),
    writeCacheStorage(json),
    writeServerSave(json),
  ]);
}

export async function hydrateSavedGame(): Promise<SavedGameData | null> {
  const local = readSyncSavedGame();
  const [idb, cached, server] = await Promise.all([
    readIndexedDB(),
    readCacheStorage(),
    readServerSave(),
  ]);

  const candidates = [local, idb, cached, server].filter(
    (c): c is SavedGameData => c !== null,
  );
  if (candidates.length === 0) return null;

  let newest = candidates[0];
  let newestTs = typeof newest.savedAt === 'number' ? newest.savedAt : 0;
  for (let i = 1; i < candidates.length; i++) {
    const ts = typeof candidates[i].savedAt === 'number' ? candidates[i].savedAt : 0;
    if (ts > newestTs) {
      newest = candidates[i];
      newestTs = ts;
    }
  }

  const json = JSON.stringify(newest);
  writeLocalStorage(json);
  if (!idb || (typeof idb.savedAt === 'number' ? idb.savedAt : 0) < newestTs) {
    void writeIndexedDB(json);
  }
  if (!cached || (typeof cached.savedAt === 'number' ? cached.savedAt : 0) < newestTs) {
    void writeCacheStorage(json);
  }
  if (!server || (typeof server.savedAt === 'number' ? server.savedAt : 0) < newestTs) {
    void writeServerSave(json);
  }
  return newest;
}
