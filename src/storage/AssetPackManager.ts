import JSZip from 'jszip';

export type PackAssetType = 'sticker' | 'font' | 'texture' | 'background' | 'preset' | 'template';

export interface ManifestAssetItem {
  id: string;
  title: string;
  category: string;
  tags: string[];
  zipPath: string;
  thumbUrl?: string;
  mime: string;
  sizeBytes: number;
  family?: string;
  displayFamily?: string;
  style?: string;
}

export interface PackDescriptor {
  id: string;
  type: PackAssetType;
  name: string;
  category: string;
  itemCount: number;
  sizeBytes: number;
  packUrl: string;
  items: ManifestAssetItem[];
}

export interface PackManifest {
  version: string;
  generatedAt: string;
  totalPacks: number;
  totalItems: number;
  totalPackBytes: number;
  counts: {
    stickers: number;
    backgrounds: number;
    textures: number;
    fonts: number;
    presets: number;
    textstyles: number;
  };
  packs: PackDescriptor[];
}

export type PackStatus = 'not_downloaded' | 'downloading' | 'downloaded' | 'error';

export interface AssetManagerSnapshot {
  manifest: PackManifest | null;
  packStatuses: Record<string, PackStatus>;
  autoDownloadEnabled: boolean;
  isPaused: boolean;
  activePackId: string | null;
  activePackProgress: number;
  downloadedCount: number;
  totalPacks: number;
  storageNotice: string | null;
  bundledFontsReady: ManifestAssetItem[];
}

const DB_NAME = 'lumalab_asset_packs_v1';
const DB_VERSION = 1;
const STORE_PACKS = 'packs';
const STORE_ASSETS = 'assets';
const STORE_META = 'meta';

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014;
}

function openPackDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PACKS)) {
        db.createObjectStore(STORE_PACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        const assets = db.createObjectStore(STORE_ASSETS, { keyPath: 'key' });
        assets.createIndex('byPack', 'packId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open asset DB'));
  });
}

class AssetPackManagerImpl {
  private snapshot: AssetManagerSnapshot = {
    manifest: null,
    packStatuses: {},
    autoDownloadEnabled: true,
    isPaused: false,
    activePackId: null,
    activePackProgress: 0,
    downloadedCount: 0,
    totalPacks: 0,
    storageNotice: null,
    bundledFontsReady: []
  };

  private listeners = new Set<(snap: AssetManagerSnapshot) => void>();
  private objectUrlCache = new Map<string, string>();
  private inFlightPackPromises = new Map<string, Promise<boolean>>();
  private bgLoopRunning = false;
  private initialized = false;
  private registeredFontFamilies = new Set<string>();

  subscribe(listener: (snap: AssetManagerSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const packs = this.snapshot.manifest?.packs || [];
    const downloadedCount = packs.filter((p) => this.snapshot.packStatuses[p.id] === 'downloaded').length;
    const snap: AssetManagerSnapshot = {
      ...this.snapshot,
      downloadedCount,
      totalPacks: packs.length
    };
    this.snapshot = snap;
    this.listeners.forEach((fn) => fn(snap));
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    try {
      const db = await openPackDb();
      const [savedAuto, cachedManifest, packRows] = await Promise.all([
        this.idbGet<{ key: string; value: boolean }>(db, STORE_META, 'autoDownload'),
        this.idbGet<{ key: string; value: PackManifest }>(db, STORE_META, 'manifest'),
        this.idbGetAll<{ id: string; status: PackStatus }>(db, STORE_PACKS)
      ]);
      db.close();

      if (savedAuto && typeof savedAuto.value === 'boolean') {
        this.snapshot.autoDownloadEnabled = savedAuto.value;
      }
      if (cachedManifest?.value) {
        this.snapshot.manifest = cachedManifest.value;
      }
      const statuses: Record<string, PackStatus> = {};
      for (const row of packRows) {
        if (row.status === 'downloaded') statuses[row.id] = 'downloaded';
      }
      this.snapshot.packStatuses = statuses;
      this.emit();
    } catch {
      // Continue cleanly even in restricted Safari Private mode
    }

    // Fetch tiny manifest.json asynchronously so canvas startup stays instant (< 2s)
    try {
      const res = await fetch('./packs/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const manifest = (await res.json()) as PackManifest;
        this.snapshot.manifest = manifest;
        const statuses = { ...this.snapshot.packStatuses };
        for (const p of manifest.packs) {
          if (!statuses[p.id]) statuses[p.id] = 'not_downloaded';
        }
        this.snapshot.packStatuses = statuses;
        this.emit();

        try {
          const db = await openPackDb();
          await this.idbPut(db, STORE_META, { key: 'manifest', value: manifest });
          db.close();
        } catch {
          // Ignore quota/storage error for manifest cache
        }
      }
    } catch {
      // Offline: rely on cached manifest from IndexedDB
    }

    // Register fonts already cached offline immediately
    await this.registerBundledFontsFromCache();

    // Start low-priority background auto-download if allowed
    if (this.shouldAutoDownload()) {
      this.runBackgroundQueue();
    }
  }

  private shouldAutoDownload(): boolean {
    if (!this.snapshot.autoDownloadEnabled || this.snapshot.isPaused) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return false;
    return true;
  }

  async setAutoDownload(enabled: boolean): Promise<void> {
    this.snapshot.autoDownloadEnabled = enabled;
    if (enabled) {
      this.snapshot.isPaused = false;
      this.snapshot.storageNotice = null;
    }
    this.emit();
    try {
      const db = await openPackDb();
      await this.idbPut(db, STORE_META, { key: 'autoDownload', value: enabled });
      db.close();
    } catch {
      // Ignore
    }
    if (enabled && this.shouldAutoDownload()) {
      this.runBackgroundQueue();
    }
  }

  pauseDownloads(): void {
    this.snapshot.isPaused = true;
    this.emit();
  }

  async downloadAllPacks(): Promise<void> {
    this.snapshot.isPaused = false;
    this.snapshot.storageNotice = null;
    this.emit();
    await this.runBackgroundQueue(true);
  }

  private async runBackgroundQueue(forceIgnoreSaveData = false): Promise<void> {
    if (this.bgLoopRunning) return;
    this.bgLoopRunning = true;
    try {
      const manifest = this.snapshot.manifest;
      if (!manifest) return;
      // Download lightweight metadata packs first (fonts, presets, textstyles, textures, backgrounds, then stickers)
      const orderPriority = ['fonts_bundled', 'presets_studio', 'textstyles_studio', 'textures_pack', 'backgrounds_studio'];
      const sorted = [...manifest.packs].sort((a, b) => {
        const ia = orderPriority.indexOf(a.id);
        const ib = orderPriority.indexOf(b.id);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

      for (const pack of sorted) {
        if (this.snapshot.isPaused) break;
        if (!forceIgnoreSaveData && !this.shouldAutoDownload()) break;
        if (this.snapshot.packStatuses[pack.id] === 'downloaded') continue;
        const ok = await this.ensurePackDownloaded(pack.id);
        if (!ok && this.snapshot.storageNotice) break; // Stop cleanly on QuotaExceededError
        // Yield between packs to keep UI/canvas interactions at 60 FPS on old devices
        await new Promise((r) => window.setTimeout(r, 250));
      }
    } finally {
      this.bgLoopRunning = false;
    }
  }

  async ensurePackDownloaded(packId: string): Promise<boolean> {
    if (this.snapshot.packStatuses[packId] === 'downloaded') return true;
    const existing = this.inFlightPackPromises.get(packId);
    if (existing) return existing;

    const promise = this.performPackDownload(packId).finally(() => {
      this.inFlightPackPromises.delete(packId);
    });
    this.inFlightPackPromises.set(packId, promise);
    return promise;
  }

  private async performPackDownload(packId: string): Promise<boolean> {
    const pack = this.snapshot.manifest?.packs.find((p) => p.id === packId);
    if (!pack) return false;

    this.snapshot.packStatuses = { ...this.snapshot.packStatuses, [packId]: 'downloading' };
    this.snapshot.activePackId = packId;
    this.snapshot.activePackProgress = 0.08;
    this.emit();

    try {
      const res = await fetch(pack.packUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      this.snapshot.activePackProgress = 0.55;
      this.emit();

      const zip = await JSZip.loadAsync(buf);
      const db = await openPackDb();

      const entriesToStore: { key: string; packId: string; zipPath: string; mime: string; data: ArrayBuffer }[] = [];
      for (const item of pack.items) {
        const entry = zip.file(item.zipPath);
        if (!entry) continue;
        const itemBuf = await entry.async('arraybuffer');
        entriesToStore.push({
          key: `${packId}::${item.zipPath}`,
          packId,
          zipPath: item.zipPath,
          mime: item.mime,
          data: itemBuf
        });
      }

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_ASSETS, STORE_PACKS], 'readwrite');
        const assetStore = tx.objectStore(STORE_ASSETS);
        const packStore = tx.objectStore(STORE_PACKS);
        for (const rec of entriesToStore) {
          assetStore.put(rec);
        }
        packStore.put({ id: packId, status: 'downloaded', downloadedAt: Date.now(), sizeBytes: pack.sizeBytes });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
      });
      db.close();

      this.snapshot.packStatuses = { ...this.snapshot.packStatuses, [packId]: 'downloaded' };
      this.snapshot.activePackId = null;
      this.snapshot.activePackProgress = 1;
      this.emit();

      if (pack.type === 'font') {
        await this.registerBundledFontsFromCache();
      }
      return true;
    } catch (err) {
      if (isQuotaError(err)) {
        this.snapshot.isPaused = true;
        this.snapshot.storageNotice = 'Device storage limit reached. Auto-download paused cleanly.';
      }
      this.snapshot.packStatuses = { ...this.snapshot.packStatuses, [packId]: 'error' };
      this.snapshot.activePackId = null;
      this.snapshot.activePackProgress = 0;
      this.emit();
      return false;
    }
  }

  async registerBundledFontsFromCache(): Promise<void> {
    const fontPacks = (this.snapshot.manifest?.packs || []).filter((p) => p.type === 'font');
    if (fontPacks.length === 0) return;

    const loadedItems: ManifestAssetItem[] = [];
    for (const fp of fontPacks) {
      if (this.snapshot.packStatuses[fp.id] !== 'downloaded') continue;
      for (const item of fp.items) {
        if (!item.family) continue;
        loadedItems.push(item);
        if (this.registeredFontFamilies.has(item.family)) continue;
        const buf = await this.readAssetBuffer(fp.id, item.zipPath);
        if (!buf) continue;
        try {
          if (typeof FontFace !== 'undefined') {
            const ff = new FontFace(item.family, buf.slice(0));
            const loaded = await ff.load();
            document.fonts.add(loaded);
            this.registeredFontFamilies.add(item.family);
          }
        } catch {
          // Ignore incompatible font binary on legacy browsers
        }
      }
    }
    this.snapshot.bundledFontsReady = loadedItems;
    this.emit();
  }

  async readAssetBuffer(packId: string, zipPath: string): Promise<ArrayBuffer | null> {
    try {
      const db = await openPackDb();
      const rec = await this.idbGet<{ data: ArrayBuffer }>(db, STORE_ASSETS, `${packId}::${zipPath}`);
      db.close();
      return rec?.data ?? null;
    } catch {
      return null;
    }
  }

  async getAssetObjectUrl(packId: string, item: ManifestAssetItem): Promise<string | null> {
    const key = `${packId}::${item.zipPath}`;
    const existing = this.objectUrlCache.get(key);
    if (existing) return existing;

    const ok = await this.ensurePackDownloaded(packId);
    if (!ok) return null;

    const buf = await this.readAssetBuffer(packId, item.zipPath);
    if (!buf) return null;
    const blob = new Blob([buf], { type: item.mime || 'image/png' });
    const url = URL.createObjectURL(blob);
    this.objectUrlCache.set(key, url);
    return url;
  }

  async getAssetDataUrl(packId: string, item: ManifestAssetItem): Promise<string | null> {
    const ok = await this.ensurePackDownloaded(packId);
    if (!ok) return null;
    const buf = await this.readAssetBuffer(packId, item.zipPath);
    if (!buf) return null;
    const blob = new Blob([buf], { type: item.mime || 'image/png' });
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  async getAssetJson<T>(packId: string, item: ManifestAssetItem): Promise<T | null> {
    const ok = await this.ensurePackDownloaded(packId);
    if (!ok) return null;
    const buf = await this.readAssetBuffer(packId, item.zipPath);
    if (!buf) return null;
    try {
      const txt = new TextDecoder('utf-8').decode(buf);
      return JSON.parse(txt) as T;
    } catch {
      return null;
    }
  }

  revokeAllObjectUrls(): void {
    this.objectUrlCache.forEach((url) => URL.revokeObjectURL(url));
    this.objectUrlCache.clear();
  }

  async clearPackCache(packId?: string): Promise<void> {
    this.revokeAllObjectUrls();
    try {
      const db = await openPackDb();
      if (!packId) {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction([STORE_ASSETS, STORE_PACKS], 'readwrite');
          tx.objectStore(STORE_ASSETS).clear();
          tx.objectStore(STORE_PACKS).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        const nextStatuses: Record<string, PackStatus> = {};
        for (const p of this.snapshot.manifest?.packs || []) nextStatuses[p.id] = 'not_downloaded';
        this.snapshot.packStatuses = nextStatuses;
        this.snapshot.bundledFontsReady = [];
      } else {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction([STORE_ASSETS, STORE_PACKS], 'readwrite');
          const assetStore = tx.objectStore(STORE_ASSETS);
          const idx = assetStore.index('byPack');
          const req = idx.openCursor(IDBKeyRange.only(packId));
          req.onsuccess = () => {
            const cur = req.result;
            if (cur) {
              cur.delete();
              cur.continue();
            }
          };
          tx.objectStore(STORE_PACKS).delete(packId);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        this.snapshot.packStatuses = { ...this.snapshot.packStatuses, [packId]: 'not_downloaded' };
      }
      this.snapshot.storageNotice = null;
      db.close();
      this.emit();
    } catch {
      // Ignore
    }
  }

  private idbGet<T>(db: IDBDatabase, store: string, key: string): Promise<T | undefined> {
    return new Promise((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    });
  }

  private idbGetAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
    return new Promise((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    });
  }

  private idbPut(db: IDBDatabase, store: string, val: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(val);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const AssetPackManager = new AssetPackManagerImpl();
