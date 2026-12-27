import { CustomFontRecord, ProjectDocument, SavedProjectSummary } from '../types/editor';

const DB_NAME = 'lumalab-web-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_FONTS = 'fonts';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'projectId' });
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveProjectToDb(doc: ProjectDocument, previewDataUrl: string): Promise<void> {
  try {
    const db = await openDb();
    const record: SavedProjectSummary = {
      projectId: doc.projectId,
      projectName: doc.projectName || 'Untitled LumaLab',
      updatedAt: Date.now(),
      previewDataUrl,
      document: { ...doc, updatedAt: Date.now() }
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op in restricted private browsing tabs
  }
}

export async function listProjectsFromDb(): Promise<SavedProjectSummary[]> {
  try {
    const db = await openDb();
    const items = await new Promise<SavedProjectSummary[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as SavedProjectSummary[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function saveCustomFontToDb(font: CustomFontRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readwrite');
      tx.objectStore(STORE_FONTS).put(font);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function listCustomFontsFromDb(): Promise<CustomFontRecord[]> {
  try {
    const db = await openDb();
    const items = await new Promise<CustomFontRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readonly');
      const req = tx.objectStore(STORE_FONTS).getAll();
      req.onsuccess = () => resolve((req.result as CustomFontRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => a.addedAt - b.addedAt);
  } catch {
    return [];
  }
}

export async function registerCustomFontFace(font: CustomFontRecord): Promise<boolean> {
  try {
    if (typeof FontFace === 'undefined') return false;
    const face = new FontFace(font.family, font.data.slice(0));
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    return false;
  }
}
