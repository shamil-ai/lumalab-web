import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  Lock,
  Menu,
  Pencil,
  RefreshCw,
  Send,
  Star,
  Trash2,
  Unlock,
  X
} from 'lucide-react';
import { AssetManagerSnapshot, AssetPackManager } from '../storage/AssetPackManager';
import { BUILTIN_FONTS, CanvasLayer, CustomFontRecord, TextLayer } from '../types/editor';
import { ImportIcon, ShapesIcon, TabTextIcon } from './LumaIcons';
import { MultiLineSelectionBox } from './ToolEditorDrawer';

// ============================================================================
// 1. EXACT ANDROID FONT DIALOG (Red-accent header, preview, ★ | MY FONTS | RECENT, pills, CANCEL | OK)
// ============================================================================

interface FontEntryWeb {
  id: string;
  title: string;
  family: string;
  language: string;
  style: string;
  sourceLabel: string;
}

const FONT_LANG_FILTERS = ['All', 'English', 'Malayalam', 'Arabic', 'Bold / Display', 'Sans-Serif', 'Serif'];

export function FontDialogModal({
  open,
  textLayer,
  assetSnapshot,
  customFonts,
  onUploadFontClick,
  onRefreshBundledFonts,
  onConfirmFont,
  onDismiss
}: {
  open: boolean;
  textLayer: TextLayer | null;
  assetSnapshot: AssetManagerSnapshot;
  customFonts: CustomFontRecord[];
  onUploadFontClick: () => void;
  onRefreshBundledFonts: () => void;
  onConfirmFont: (fontFamily: string) => void;
  onDismiss: () => void;
}) {
  const [tab, setTab] = useState<'fav' | 'my' | 'recent'>('my');
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('All');
  const [workingFamily, setWorkingFamily] = useState<string>(textLayer?.fontFamily || BUILTIN_FONTS[0].family);
  const [selStart, setSelStart] = useState(0);
  const [selEnd, setSelEnd] = useState(999);
  const [favSet, setFavSet] = useState<Set<string>>(() => new Set());
  const [recentFamilies, setRecentFamilies] = useState<string[]>([]);

  const allFonts = useMemo<FontEntryWeb[]>(() => {
    const out: FontEntryWeb[] = [];
    const seen = new Set<string>();

    const add = (e: FontEntryWeb) => {
      const k = e.title.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      out.push(e);
    };

    for (const bf of assetSnapshot.bundledFontsReady) {
      add({
        id: bf.id,
        title: bf.title,
        family: bf.family || bf.title,
        language: 'English',
        style: bf.style || 'Bold / Display',
        sourceLabel: 'Bundled Studio'
      });
    }

    for (const cf of customFonts) {
      const low = cf.name.toLowerCase();
      const lang = low.includes('mal') || low.includes('fml') ? 'Malayalam' : low.includes('arab') || low.includes('naskh') ? 'Arabic' : 'English';
      const style = low.includes('serif') ? 'Serif' : low.includes('bold') ? 'Bold / Display' : 'Sans-Serif';
      add({
        id: cf.id,
        title: cf.name,
        family: cf.family,
        language: lang,
        style,
        sourceLabel: 'Imported'
      });
    }

    for (const bi of BUILTIN_FONTS) {
      const lang = bi.label.includes('Malayalam') ? 'Malayalam' : bi.label.includes('Arabic') ? 'Arabic' : 'English';
      const style = bi.label.includes('Serif') ? 'Serif' : bi.label.includes('Display') ? 'Bold / Display' : 'Sans-Serif';
      add({
        id: `bi_${bi.label}`,
        title: bi.label,
        family: bi.family,
        language: lang,
        style,
        sourceLabel: 'Built-in'
      });
    }

    return out;
  }, [assetSnapshot.bundledFontsReady, customFonts]);

  if (!open) return null;

  const baseList =
    tab === 'fav'
      ? allFonts.filter((f) => favSet.has(f.family))
      : tab === 'recent'
      ? allFonts.filter((f) => recentFamilies.includes(f.family))
      : allFonts;

  const filtered = baseList.filter((f) => {
    if (chip !== 'All') {
      if (chip === 'English' || chip === 'Malayalam' || chip === 'Arabic') {
        if (f.language !== chip) return false;
      } else if (!f.style.toLowerCase().includes(chip.toLowerCase())) {
        return false;
      }
    }
    if (!query.trim()) return true;
    return f.title.toLowerCase().includes(query.trim().toLowerCase());
  });

  const fontsPackStatus = assetSnapshot.packStatuses['fonts_bundled'];

  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div className="android-full-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Android PixelLabRedCapHeader */}
        <div className="pl-redcap-header">
          <span className="pl-redcap-dot" />
          <span className="pl-redcap-line" />
          <span className="pl-redcap-title">Font Dialog</span>
          <span className="pl-redcap-line" />
        </div>

        {/* Fixed-height Selection Preview Box */}
        <div style={{ padding: '4px 12px' }}>
          <MultiLineSelectionBox
            textLayer={textLayer}
            fallbackText="New Text"
            selStart={selStart}
            selEnd={selEnd}
            previewFontFamily={workingFamily}
            onRangeChange={(s, e) => {
              setSelStart(s);
              setSelEnd(e);
            }}
          />
        </div>

        <div className="flat-h-divider" />

        {/* ★ | MY FONTS (N) | RECENT tabs */}
        <div className="font-tabs-row">
          <button type="button" className={`font-tab-btn ${tab === 'fav' ? 'active star' : ''}`} onClick={() => setTab('fav')}>
            ★ {favSet.size > 0 ? favSet.size : ''}
          </button>
          <button type="button" className={`font-tab-btn ${tab === 'my' ? 'active' : ''}`} onClick={() => setTab('my')}>
            MY FONTS ({allFonts.length})
          </button>
          <button type="button" className={`font-tab-btn ${tab === 'recent' ? 'active' : ''}`} onClick={() => setTab('recent')}>
            RECENT
          </button>
        </div>
        <div className="flat-h-divider" />

        {/* Search + Refresh / +T / +Folder bar */}
        <div className="font-search-bar">
          <input
            type="text"
            className="text-input"
            style={{ flex: 1, fontSize: 12 }}
            placeholder="search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="font-action-sq" onClick={onRefreshBundledFonts} title="Refresh Fonts">
            <RefreshCw size={15} />
          </button>
          <button type="button" className="font-action-sq" onClick={onUploadFontClick} title="+T Import .ttf/.otf/.woff">
            <span style={{ fontSize: 11, fontWeight: 800 }}>+T</span>
          </button>
          <button type="button" className="font-action-sq" onClick={onUploadFontClick} title="Add Font File/Folder">
            <FolderPlus size={15} />
          </button>
        </div>

        {/* Script & Style pills */}
        <div className="chip-scroll" style={{ padding: '0 12px 6px' }}>
          {FONT_LANG_FILTERS.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-btn ${chip === c ? 'active' : ''}`}
              style={{ fontSize: 10.5, padding: '4px 9px', whiteSpace: 'nowrap' }}
              onClick={() => setChip(c)}
            >
              {c}
            </button>
          ))}
        </div>

        {fontsPackStatus !== 'downloaded' && (
          <div style={{ padding: '0 12px 6px' }}>
            <button
              type="button"
              className="chip-btn active"
              style={{ width: '100%', fontSize: 11 }}
              onClick={() => AssetPackManager.ensurePackDownloaded('fonts_bundled')}
            >
              {fontsPackStatus === 'downloading'
                ? 'Downloading Bundled Studio Fonts…'
                : 'Sync Offline Bundled Display Fonts (271 KB)'}
            </button>
          </div>
        )}

        <div className="flat-h-divider" />

        {/* Font Cards List */}
        <div className="font-list-scroll">
          {filtered.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: '#777777' }}>
              No fonts match. Tap +T to upload .ttf / .otf / .woff.
            </div>
          ) : (
            filtered.map((font) => {
              const selected = workingFamily === font.family;
              const isFav = favSet.has(font.family);
              return (
                <div
                  key={font.id}
                  className={`font-row-card ${selected ? 'selected' : ''}`}
                  onClick={() => setWorkingFamily(font.family)}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontFamily: font.family,
                        fontSize: 16,
                        color: '#ffffff',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {textLayer?.text?.slice(0, 28) || font.title}
                    </div>
                    <div style={{ fontSize: 10, color: '#888888' }}>
                      {font.title} · {font.sourceLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFavSet((prev) => {
                        const n = new Set(prev);
                        if (n.has(font.family)) n.delete(font.family);
                        else n.add(font.family);
                        return n;
                      });
                    }}
                    aria-label="Favorite font"
                  >
                    <Star size={14} color={isFav ? '#facc15' : '#666666'} fill={isFav ? '#facc15' : 'none'} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flat-h-divider" />
        {/* Bottom CANCEL | OK bar */}
        <div className="font-dialog-footer">
          <button type="button" className="font-footer-btn" style={{ color: '#cccccc' }} onClick={onDismiss}>
            CANCEL
          </button>
          <span className="pl-seg-sep" />
          <button
            type="button"
            className="font-footer-btn"
            style={{ color: '#ffffff' }}
            onClick={() => {
              setRecentFamilies((r) => [workingFamily, ...r.filter((x) => x !== workingFamily)].slice(0, 25));
              onConfirmFont(workingFamily);
            }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. EXACT ANDROID SLIDE-OVER LAYERS DRAWER
// ============================================================================

export function LayerSlideDrawer({
  open,
  layers,
  selectedLayerId,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
  onQuickEditLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayer,
  onBatchDelete,
  onBatchDuplicate,
  onClose
}: {
  open: boolean;
  layers: CanvasLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onQuickEditLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayer: (id: string, delta: -1 | 1) => void;
  onBatchDelete: (ids: string[]) => void;
  onBatchDuplicate: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [multiMode, setMultiMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  if (!open) return null;

  const reversed = [...layers].reverse();

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="android-layer-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="layer-drawer-header">
          <strong style={{ fontSize: 13 }}>Layers ({layers.length})</strong>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className={`chip-btn ${multiMode ? 'active' : ''}`}
              style={{ fontSize: 10, padding: '3px 7px' }}
              onClick={() => {
                setMultiMode((m) => !m);
                setSelectedIds(new Set());
              }}
            >
              {multiMode ? 'Done' : 'Select'}
            </button>
            <button type="button" className="icon-btn" onClick={onClose}>
              <X size={15} />
            </button>
          </div>
        </div>

        {multiMode && selectedIds.size > 0 && (
          <div className="control-row" style={{ padding: '6px 8px', borderBottom: '1px solid #262626' }}>
            <button
              type="button"
              className="chip-btn"
              style={{ fontSize: 11 }}
              onClick={() => {
                onBatchDuplicate(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
            >
              Duplicate ({selectedIds.size})
            </button>
            <button
              type="button"
              className="chip-btn"
              style={{ fontSize: 11, color: '#f87171' }}
              onClick={() => {
                onBatchDelete(Array.from(selectedIds));
                setSelectedIds(new Set());
              }}
            >
              Delete ({selectedIds.size})
            </button>
          </div>
        )}

        <div className="layer-drawer-list">
          {reversed.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: '#777777' }}>No layers yet.</div>
          ) : (
            reversed.map((l) => {
              const active = l.id === selectedLayerId;
              const checked = selectedIds.has(l.id);
              return (
                <div
                  key={l.id}
                  className={`layer-drawer-row ${active ? 'selected' : ''}`}
                  onClick={() => {
                    if (multiMode) {
                      setSelectedIds((prev) => {
                        const n = new Set(prev);
                        if (n.has(l.id)) n.delete(l.id);
                        else n.add(l.id);
                        return n;
                      });
                    } else {
                      onSelectLayer(l.id);
                    }
                  }}
                >
                  {multiMode && (
                    <span className={`layer-check ${checked ? 'on' : ''}`}>
                      {checked && <Check size={10} />}
                    </span>
                  )}

                  <div className="layer-mini-thumb">
                    {l.type === 'text' ? (
                      <TabTextIcon size={14} color="#ffffff" />
                    ) : l.type === 'shape' ? (
                      <ShapesIcon size={14} color="#ffffff" />
                    ) : (
                      <ImportIcon size={14} color="#ffffff" />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {l.type === 'text' ? (l as TextLayer).text : l.name}
                    </div>
                    <div style={{ fontSize: 9.5, color: '#777777' }}>{l.type.toUpperCase()}</div>
                  </div>

                  <div className="layer-row-actions" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="layer-act-btn" onClick={() => onMoveLayer(l.id, 1)} title="Move Up">
                      <ChevronUp size={13} />
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onMoveLayer(l.id, -1)} title="Move Down">
                      <ChevronDown size={13} />
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onToggleVisibility(l.id)} title="Visibility">
                      {l.isVisible ? <Eye size={13} /> : <EyeOff size={13} color="#666" />}
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onToggleLock(l.id)} title="Lock">
                      {l.isLocked ? <Lock size={13} color="#f59e0b" /> : <Unlock size={13} />}
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onQuickEditLayer(l.id)} title="Edit">
                      <Pencil size={12} />
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onDuplicateLayer(l.id)} title="Duplicate">
                      <Copy size={12} />
                    </button>
                    <button type="button" className="layer-act-btn" onClick={() => onDeleteLayer(l.id)} title="Delete">
                      <Trash2 size={12} color="#f87171" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}

// ============================================================================
// 3. EXACT ANDROID AI STUDIO SHEET (History, Free/Paid model picker, New Chat, Close + Zero-chip Composer)
// ============================================================================

const FREE_AI_MODELS = ['Auto Chain (Offline Design)', 'Gemma 4 E2B (LiteRT)', 'Gemini 2.5 Flash'];
const PAID_AI_MODELS = ['GPT-5.2', 'Claude Sonnet 4.5', 'Gemini 2.5 Pro'];

export function AiStudioSheet({
  open,
  onRunPrompt,
  onClose
}: {
  open: boolean;
  onRunPrompt: (prompt: string, modelLabel: string) => string;
  onClose: () => void;
}) {
  const [billingTab, setBillingTab] = useState<'Free' | 'Paid'>('Free');
  const [selectedModel, setSelectedModel] = useState(FREE_AI_MODELS[0]);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string; executedBy?: string }[]>([]);
  const [historyItems, setHistoryItems] = useState<string[]>([]);

  if (!open) return null;

  const submitPrompt = () => {
    const clean = prompt.trim();
    if (!clean) return;
    const reply = onRunPrompt(clean, `${selectedModel} (${billingTab})`);
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: clean },
      { role: 'assistant', text: reply, executedBy: `${selectedModel} • ${billingTab}` }
    ]);
    setHistoryItems((h) => [clean, ...h.filter((x) => x !== clean)].slice(0, 15));
    setPrompt('');
  };

  return (
    <div className="modal-backdrop" style={{ alignItems: 'flex-end', padding: 0 }} onClick={onClose}>
      <div className="ai-studio-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ai-drag-pill" />
        <div className="ai-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
            <button type="button" className="icon-btn" onClick={() => setShowHistory((s) => !s)} title="Chat History">
              <Menu size={17} />
            </button>
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="chip-btn"
                style={{ fontSize: 12, padding: '4px 9px', display: 'flex', alignItems: 'center', gap: 4 }}
                onClick={() => setShowModelMenu((m) => !m)}
              >
                <span style={{ maxWidth: 165, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedModel} · {billingTab}
                </span>
                <span>▾</span>
              </button>
              {showModelMenu && (
                <div className="top-dropdown" style={{ left: 0, width: 230 }}>
                  <div className="pl-seg-tabs" style={{ margin: '4px 8px' }}>
                    <button
                      type="button"
                      className={`pl-seg-btn ${billingTab === 'Free' ? 'active' : ''}`}
                      onClick={() => {
                        setBillingTab('Free');
                        setSelectedModel(FREE_AI_MODELS[0]);
                      }}
                    >
                      Free
                    </button>
                    <span className="pl-seg-sep" />
                    <button
                      type="button"
                      className={`pl-seg-btn ${billingTab === 'Paid' ? 'active' : ''}`}
                      onClick={() => {
                        setBillingTab('Paid');
                        setSelectedModel(PAID_AI_MODELS[0]);
                      }}
                    >
                      Paid
                    </button>
                  </div>
                  {(billingTab === 'Free' ? FREE_AI_MODELS : PAID_AI_MODELS).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="top-drop-item"
                      onClick={() => {
                        setSelectedModel(m);
                        setShowModelMenu(false);
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className="icon-btn"
              title="New Chat"
              onClick={() => setMessages([])}
            >
              <Pencil size={15} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} title="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flat-h-divider" />

        {showHistory && (
          <div style={{ background: '#161616', padding: 10, borderBottom: '1px solid #262626', maxHeight: 120, overflowY: 'auto' }}>
            <div style={{ fontSize: 10.5, color: '#888', marginBottom: 4 }}>Recent Chats</div>
            {historyItems.length === 0 ? (
              <div style={{ fontSize: 11, color: '#666' }}>No previous prompts yet.</div>
            ) : (
              historyItems.map((h, i) => (
                <button key={i} type="button" className="top-drop-item" style={{ padding: '4px 6px', fontSize: 11.5 }} onClick={() => { setPrompt(h); setShowHistory(false); }}>
                  {h}
                </button>
              ))
            )}
          </div>
        )}

        <div className="ai-messages-scroll">
          {messages.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#999999', padding: '18px 8px', lineHeight: 1.5 }}>
              Ask naturally in English, Malayalam, Hindi, Arabic, or Urdu — e.g. <em>&quot;add heading Ramadan Kareem&quot;</em>, <em>&quot;dark gold background&quot;</em>, or <em>&quot;resize to 16:9&quot;</em>.
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`ai-msg-bubble ${m.role}`}>
                <div>{m.text}</div>
                {m.executedBy && (
                  <div style={{ fontSize: 9.5, color: '#888888', marginTop: 4 }}>Executed by: {m.executedBy}</div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="ai-composer-bar">
          <textarea
            rows={1}
            className="text-input"
            style={{ flex: 1, resize: 'none', minHeight: 36 }}
            placeholder="Describe any edit or poster..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitPrompt();
              }
            }}
          />
          <button type="button" className="chip-btn active" style={{ height: 36, padding: '0 12px' }} onClick={submitPrompt}>
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
