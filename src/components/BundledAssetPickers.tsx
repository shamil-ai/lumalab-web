import { useMemo, useState } from 'react';
import { Check, Cloud, HardDrive, Loader2, Search } from 'lucide-react';
import { AssetManagerSnapshot, AssetPackManager, ManifestAssetItem, PackAssetType } from '../storage/AssetPackManager';

interface ItemWithPack {
  packId: string;
  item: ManifestAssetItem;
  isOffline: boolean;
}

function usePackItemsByType(snapshot: AssetManagerSnapshot, types: PackAssetType[]): ItemWithPack[] {
  return useMemo(() => {
    const packs = snapshot.manifest?.packs || [];
    const list: ItemWithPack[] = [];
    for (const p of packs) {
      if (!types.includes(p.type)) continue;
      const isOffline = snapshot.packStatuses[p.id] === 'downloaded';
      for (const item of p.items) {
        list.push({ packId: p.id, item, isOffline });
      }
    }
    return list;
  }, [snapshot.manifest, snapshot.packStatuses, types]);
}

interface StickerPickerProps {
  snapshot: AssetManagerSnapshot;
  onSelectSticker: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onOpenPacksModal: () => void;
}

export function StickerPicker({ snapshot, onSelectSticker, onOpenPacksModal }: StickerPickerProps) {
  const allStickers = usePackItemsByType(snapshot, ['sticker']);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    allStickers.forEach((s) => set.add(s.item.category));
    return Array.from(set);
  }, [allStickers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allStickers.filter((entry) => {
      if (cat !== 'All' && entry.item.category !== cat) return false;
      if (!q) return true;
      return (
        entry.item.title.toLowerCase().includes(q) ||
        entry.item.category.toLowerCase().includes(q) ||
        entry.item.tags.some((t) => t.includes(q))
      );
    });
  }, [allStickers, cat, query]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={13} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="text-input"
            style={{ paddingLeft: 28, fontSize: 12 }}
            placeholder={`Search ${allStickers.length} stickers & 3D elements...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button type="button" className="chip-btn" onClick={onOpenPacksModal} title="Offline Packs">
          <HardDrive size={13} />
        </button>
      </div>

      <div className="chip-scroll">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip-btn ${cat === c ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11 }}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: 8 }}>
          {snapshot.manifest ? 'No matching stickers.' : 'Loading pack manifest…'}
        </div>
      ) : (
        <div className="asset-grid">
          {filtered.map((entry) => {
            const busy = loadingId === entry.item.id;
            return (
              <div
                key={entry.item.id}
                className="asset-card"
                onContextMenu={(e) => e.preventDefault()}
                draggable={false}
                onClick={async () => {
                  if (busy) return;
                  setLoadingId(entry.item.id);
                  try {
                    await onSelectSticker(entry.packId, entry.item);
                  } finally {
                    setLoadingId(null);
                  }
                }}
              >
                {entry.item.thumbUrl && (
                  <img
                    src={entry.item.thumbUrl}
                    alt={entry.item.title}
                    className="asset-thumb"
                    loading="lazy"
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                )}
                <span className="asset-badge" title={entry.isOffline ? 'Cached Offline' : 'Tap to Download & Add'}>
                  {busy ? <Loader2 size={10} /> : entry.isOffline ? <Check size={10} /> : <Cloud size={10} />}
                </span>
                <span className="asset-title">{entry.item.title}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface BackgroundAssetPickerProps {
  snapshot: AssetManagerSnapshot;
  onSelectBg: (packId: string, item: ManifestAssetItem) => Promise<void>;
}

export function BackgroundAssetPicker({ snapshot, onSelectBg }: BackgroundAssetPickerProps) {
  const bgs = usePackItemsByType(snapshot, ['background']);
  const [cat, setCat] = useState('All');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    bgs.forEach((b) => set.add(b.item.category));
    return Array.from(set);
  }, [bgs]);

  const filtered = useMemo(
    () => (cat === 'All' ? bgs : bgs.filter((b) => b.item.category === cat)),
    [bgs, cat]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      <div className="field-label">
        <span>Studio Backgrounds ({bgs.length})</span>
      </div>
      <div className="chip-scroll">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip-btn ${cat === c ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', padding: '4px 9px', fontSize: 11 }}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="asset-grid">
        {filtered.map((entry) => {
          const busy = loadingId === entry.item.id;
          return (
            <div
              key={entry.item.id}
              className="asset-card"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
              onClick={async () => {
                if (busy) return;
                setLoadingId(entry.item.id);
                try {
                  await onSelectBg(entry.packId, entry.item);
                } finally {
                  setLoadingId(null);
                }
              }}
            >
              {entry.item.thumbUrl && (
                <img
                  src={entry.item.thumbUrl}
                  alt={entry.item.title}
                  className="asset-thumb"
                  style={{ objectFit: 'cover' }}
                  loading="lazy"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                />
              )}
              <span className="asset-badge">
                {busy ? <Loader2 size={10} /> : entry.isOffline ? <Check size={10} /> : <Cloud size={10} />}
              </span>
              <span className="asset-title">{entry.item.title}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface TexturePickerProps {
  snapshot: AssetManagerSnapshot;
  activeTextureUrl: string | null | undefined;
  onSelectTexture: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onClearTexture: () => void;
}

export function TexturePicker({ snapshot, activeTextureUrl, onSelectTexture, onClearTexture }: TexturePickerProps) {
  const textures = usePackItemsByType(snapshot, ['texture']);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="field-label">
        <span>Texture Fill ({textures.length})</span>
        {activeTextureUrl && (
          <button type="button" className="chip-btn" style={{ padding: '2px 7px', fontSize: 10 }} onClick={onClearTexture}>
            Clear Texture
          </button>
        )}
      </div>
      <div className="chip-scroll" style={{ gap: 6 }}>
        {textures.map((entry) => {
          const busy = loadingId === entry.item.id;
          return (
            <button
              key={entry.item.id}
              type="button"
              className="asset-card"
              style={{ minWidth: 64, width: 64, flexShrink: 0, padding: 4 }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={async () => {
                if (busy) return;
                setLoadingId(entry.item.id);
                try {
                  await onSelectTexture(entry.packId, entry.item);
                } finally {
                  setLoadingId(null);
                }
              }}
            >
              {entry.item.thumbUrl && (
                <img
                  src={entry.item.thumbUrl}
                  alt={entry.item.title}
                  className="asset-thumb"
                  style={{ objectFit: 'cover' }}
                  loading="lazy"
                  draggable={false}
                />
              )}
              <span className="asset-title">{busy ? '…' : entry.item.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface PresetsPickerProps {
  snapshot: AssetManagerSnapshot;
  onApplyPreset: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onApplyTextStyle: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onOpenPacksModal: () => void;
}

export function PresetsPicker({ snapshot, onApplyPreset, onApplyTextStyle, onOpenPacksModal }: PresetsPickerProps) {
  const presets = usePackItemsByType(snapshot, ['preset']);
  const textStyles = usePackItemsByType(snapshot, ['template']);
  const [subTab, setSubTab] = useState<'presets' | 'textstyles'>('presets');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const items = subTab === 'presets' ? presets : textStyles;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="control-row" style={{ justifyContent: 'space-between' }}>
        <div className="control-row">
          <button
            type="button"
            className={`chip-btn ${subTab === 'presets' ? 'active' : ''}`}
            onClick={() => setSubTab('presets')}
          >
            Presets ({presets.length})
          </button>
          <button
            type="button"
            className={`chip-btn ${subTab === 'textstyles' ? 'active' : ''}`}
            onClick={() => setSubTab('textstyles')}
          >
            Text Styles ({textStyles.length})
          </button>
        </div>
        <button type="button" className="chip-btn" onClick={onOpenPacksModal} title="Offline Packs">
          <HardDrive size={13} />
        </button>
      </div>

      {snapshot.downloadedCount < snapshot.totalPacks && snapshot.manifest && (
        <button
          type="button"
          className="chip-btn"
          style={{ fontSize: 11, textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          onClick={() => AssetPackManager.downloadAllPacks()}
        >
          <span>Offline Packs: {snapshot.downloadedCount} / {snapshot.totalPacks} ready</span>
          <span style={{ fontWeight: 700 }}>Download All</span>
        </button>
      )}

      <div className="asset-grid">
        {items.map((entry) => {
          const busy = loadingId === entry.item.id;
          return (
            <div
              key={entry.item.id}
              className="asset-card"
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
              onClick={async () => {
                if (busy) return;
                setLoadingId(entry.item.id);
                try {
                  if (subTab === 'presets') await onApplyPreset(entry.packId, entry.item);
                  else await onApplyTextStyle(entry.packId, entry.item);
                } finally {
                  setLoadingId(null);
                }
              }}
            >
              {entry.item.thumbUrl && (
                <img
                  src={entry.item.thumbUrl}
                  alt={entry.item.title}
                  className="asset-thumb"
                  style={{ objectFit: 'cover' }}
                  loading="lazy"
                  draggable={false}
                />
              )}
              <span className="asset-badge">
                {busy ? <Loader2 size={10} /> : entry.isOffline ? <Check size={10} /> : <Cloud size={10} />}
              </span>
              <span className="asset-title">{entry.item.title}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
