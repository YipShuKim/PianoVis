import type { ImportedMidiRecord } from './midiImport';

const DB_NAME = 'pianovis_imported_midi_v1';
const DB_VERSION = 1;
const STORE_NAME = 'songs';

const memoryFallback = new Map<string, ImportedMidiRecord>();

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadImportedSongs(): Promise<ImportedMidiRecord[]> {
  const db = await openDatabase();
  if (!db) {
    return Array.from(memoryFallback.values()).sort((a, b) => b.importedAt - a.importedAt);
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as ImportedMidiRecord[]) ?? [];
        rows.sort((a, b) => b.importedAt - a.importedAt);
        resolve(rows);
      };
      req.onerror = () => resolve(Array.from(memoryFallback.values()));
    } catch {
      resolve(Array.from(memoryFallback.values()));
    }
  });
}

export async function saveImportedSong(record: ImportedMidiRecord): Promise<void> {
  memoryFallback.set(record.id, record);
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteImportedSong(id: string): Promise<void> {
  memoryFallback.delete(id);
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
