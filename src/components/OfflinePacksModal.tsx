import { CheckCircle2, CloudDownload, HardDrive, Pause, Trash2, X } from 'lucide-react';
import { AssetManagerSnapshot, AssetPackManager } from '../storage/AssetPackManager';

interface OfflinePacksModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: AssetManagerSnapshot;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OfflinePacksModal({ open, onClose, snapshot }: OfflinePacksModalProps) {
  if (!open) return null;

  const packs = snapshot.manifest?.packs || [];
  const totalBytes = packs.reduce((a, p) => a + p.sizeBytes, 0);
  const cachedBytes = packs
    .filter((p) => snapshot.packStatuses[p.id] === 'downloaded')
    .reduce((a, p) => a + p.sizeBytes, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HardDrive size={18} />
            <strong style={{ fontSize: 15 }}>Offline Assets &amp; Packs</strong>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close packs drawer">
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            background: '#1a1a1a',
            border: '1px solid var(--border-subtle)',
            borderRadius: 10,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span>
              Cached: <strong>{snapshot.downloadedCount} / {snapshot.totalPacks} packs</strong> ({formatBytes(cachedBytes)} / {formatBytes(totalBytes)})
            </span>
            {snapshot.activePackId && (
              <span style={{ color: '#d4d4d4', fontWeight: 700 }}>Downloading…</span>
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, cursor: 'pointer' }}>
            <span>Auto-Download All Assets for Offline</span>
            <input
              type="checkbox"
              checked={snapshot.autoDownloadEnabled}
              onChange={(e) => AssetPackManager.setAutoDownload(e.target.checked)}
            />
          </label>

          {snapshot.storageNotice && (
            <div style={{ fontSize: 11, color: '#ff8a8a', background: 'rgba(224,82,82,0.12)', padding: 8, borderRadius: 6 }}>
              {snapshot.storageNotice}
            </div>
          )}

          <div className="control-row">
            <button
              type="button"
              className="chip-btn active"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={() => AssetPackManager.downloadAllPacks()}
            >
              <CloudDownload size={14} />
              <span>Download All for Offline</span>
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => AssetPackManager.pauseDownloads()}
              title="Pause Downloads"
            >
              <Pause size={14} />
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => AssetPackManager.clearPackCache()}
              title="Clear All Cached Packs"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {packs.map((pack) => {
            const st = snapshot.packStatuses[pack.id] || 'not_downloaded';
            return (
              <div key={pack.id} className="layer-card" style={{ justifyContent: 'space-between' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pack.name}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                    {pack.itemCount} items · {formatBytes(pack.sizeBytes)}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {st === 'downloaded' ? (
                    <>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#d4d4d4', padding: '0 6px' }}>
                        <CheckCircle2 size={13} />
                        <span>Offline</span>
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => AssetPackManager.clearPackCache(pack.id)}
                        title="Remove cached pack"
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : st === 'downloading' ? (
                    <span style={{ fontSize: 11, color: '#ffffff', fontWeight: 700, padding: '0 8px' }}>Syncing…</span>
                  ) : (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => AssetPackManager.ensurePackDownloaded(pack.id)}
                    >
                      Download
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4 }}>
          Bundled stickers, textures, presets, and fonts are proprietary LumaLab creative assets cached locally in IndexedDB for offline canvas editing only.
        </div>
      </div>
    </div>
  );
}
