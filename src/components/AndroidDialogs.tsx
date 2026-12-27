import { useEffect, useMemo, useState } from 'react';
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
import { ASPECT_PRESETS, BUILTIN_FONTS, CanvasLayer, CustomFontRecord, ShapeKind, TextLayer } from '../types/editor';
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

  useEffect(() => {
    if (open && textLayer?.fontFamily) {
      setWorkingFamily(textLayer.fontFamily);
      setSelStart(0);
      setSelEnd(Math.max(1, textLayer.text.length));
    }
  }, [open, textLayer?.id, textLayer?.fontFamily, textLayer?.text]);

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

// ============================================================================
// 4. EXACT ANDROID MULTILINGUAL QUOTES PICKER DIALOG
// ============================================================================

const QUOTES_LIBRARY: { text: string; author: string; language: string; category: string }[] = [
  { text: 'Design is intelligence made visible.', author: 'Alina Wheeler', language: 'English', category: 'Motivation' },
  { text: 'Create with clarity, craft with precision.', author: 'LumaLab', language: 'English', category: 'Inspiration' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci', language: 'English', category: 'Inspiration' },
  { text: 'Success is the sum of small efforts repeated day in and day out.', author: 'Robert Collier', language: 'English', category: 'Success' },
  { text: 'A true friend is someone who is there for you when they would rather be anywhere else.', author: 'Len Wein', language: 'English', category: 'Friendship' },
  { text: 'Happiness is not something ready made. It comes from your own actions.', author: 'Dalai Lama', language: 'English', category: 'Happiness' },
  { text: 'Positive anything is better than negative nothing.', author: 'Elbert Hubbard', language: 'English', category: 'Positivity' },
  { text: 'Make it simple, but significant.', author: 'Don Draper', language: 'English', category: 'Success' },
  { text: 'Every pixel tells a story.', author: 'LumaLab', language: 'English', category: 'Motivation' },
  { text: 'Dream big, start small, act now.', author: 'Robin Sharma', language: 'English', category: 'Motivation' },
  { text: 'സ്വപ്നങ്ങൾ യാഥാർത്ഥ്യമാക്കാൻ കഠിനാധ്വാനം ചെയ്യുക.', author: 'Malayalam', language: 'Malayalam', category: 'Motivation' },
  { text: 'വിജയം എന്നത് നിരന്തരമായ പരിശ്രമത്തിന്റെ ഫലമാണ്.', author: 'Malayalam', language: 'Malayalam', category: 'Success' },
  { text: 'സന്തോഷം നമ്മുടെ ഉള്ളിൽ തന്നെയാണ്.', author: 'Malayalam', language: 'Malayalam', category: 'Happiness' },
  { text: 'നല്ല സൗഹൃദം ജീവിതത്തിലെ ഏറ്റവും വലിയ സമ്പത്താണ്.', author: 'Malayalam', language: 'Malayalam', category: 'Friendship' },
  { text: 'നല്ല ചിന്തകൾ നല്ല നാളേയ്ക്ക് വഴികാട്ടിയാകും.', author: 'Malayalam', language: 'Malayalam', category: 'Positivity' },
  { text: 'الإبداع هو الذكاء وهو يستمتع.', author: 'أينشتاين', language: 'Arabic', category: 'Inspiration' },
  { text: 'النجاح لا يأتي صدفة بل بالعمل المستمر.', author: 'حكمة عربية', language: 'Arabic', category: 'Success' },
  { text: 'السعادة قرار ينبع من الداخل.', author: 'حكمة عربية', language: 'Arabic', category: 'Happiness' },
  { text: 'الصداقة الحقيقية كنز لا يفنى.', author: 'حكمة عربية', language: 'Arabic', category: 'Friendship' },
  { text: 'تفاءلوا بالخير تجدوه.', author: 'حكمة عربية', language: 'Arabic', category: 'Positivity' },
  { text: 'सफलता हमेशा छोटे प्रयासों से शुरू होती है।', author: 'Hindi', language: 'Hindi', category: 'Success' },
  { text: 'मुस्कुराहट सबसे खूबसूरत आभूषण है।', author: 'Hindi', language: 'Hindi', category: 'Happiness' },
  { text: 'सकारात्मक सोच जीवन को बदल देती है।', author: 'Hindi', language: 'Hindi', category: 'Positivity' }
];

export function QuotesPickerDialog({
  open,
  onPickQuote,
  onDismiss
}: {
  open: boolean;
  onPickQuote: (quoteText: string) => void;
  onDismiss: () => void;
}) {
  const [lang, setLang] = useState('English');
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');

  if (!open) return null;

  const languages = ['English', 'Malayalam', 'Arabic', 'Hindi'];
  const categories = ['All', 'Motivation', 'Success', 'Friendship', 'Happiness', 'Inspiration', 'Positivity'];
  const filtered = QUOTES_LIBRARY.filter(
    (q) =>
      q.language === lang &&
      (cat === 'All' || q.category === cat) &&
      (!query.trim() || q.text.toLowerCase().includes(query.trim().toLowerCase()))
  );

  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div className="android-full-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="pl-redcap-header">
          <span className="pl-redcap-dot" />
          <span className="pl-redcap-line" />
          <span className="pl-redcap-title">Quotes</span>
          <span className="pl-redcap-line" />
          <button type="button" className="icon-btn" onClick={onDismiss}><X size={16} /></button>
        </div>

        <div className="chip-scroll" style={{ padding: '6px 12px' }}>
          {languages.map((l) => (
            <button key={l} type="button" className={`chip-btn ${lang === l ? 'active' : ''}`} onClick={() => setLang(l)}>
              {l}
            </button>
          ))}
        </div>

        <div style={{ padding: '0 12px 6px' }}>
          <input
            type="text"
            className="text-input"
            style={{ width: '100%', fontSize: 12 }}
            placeholder="Search quotes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="chip-scroll" style={{ padding: '0 12px 6px' }}>
          {categories.map((c) => (
            <button key={c} type="button" className={`chip-btn ${cat === c ? 'active' : ''}`} style={{ fontSize: 10.5 }} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>

        <div className="flat-h-divider" />
        <div className="font-list-scroll">
          {filtered.map((q, idx) => (
            <div
              key={idx}
              className="font-row-card"
              onClick={() => {
                onPickQuote(q.text);
                onDismiss();
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: '#fff', lineHeight: 1.4 }}>{q.text}</div>
                <div style={{ fontSize: 10, color: '#888', marginTop: 3 }}>— {q.author} · {q.category}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. FULL 12-SHAPE ANDROID PICKER MODAL & CUSTOM W×H IMAGE SIZE MODAL
// ============================================================================

const SHAPE_OPTIONS: { kind: ShapeKind; label: string; d: string }[] = [
  { kind: 'rect', label: 'Square', d: 'M4 4h16v16H4z' },
  { kind: 'rounded', label: 'Rounded', d: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z' },
  { kind: 'circle', label: 'Circle', d: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16z' },
  { kind: 'triangle', label: 'Triangle', d: 'M12 4l8 16H4z' },
  { kind: 'star', label: 'Star', d: 'M12 3l2.6 5.6 6.2.8-4.5 4.3 1.1 6.2L12 16.9 6.6 19.9l1.1-6.2L3.2 9.4l6.2-.8z' },
  { kind: 'polygon', label: 'Hexagon', d: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z' },
  { kind: 'heart', label: 'Heart', d: 'M12 20s-7-4.5-8.5-9.2C2.3 7 5 4 8.2 4c1.9 0 3.2 1 3.8 2.2C12.6 5 13.9 4 15.8 4 19 4 21.7 7 20.5 10.8 19 15.5 12 20 12 20z' },
  { kind: 'arrow', label: 'Arrow', d: 'M3 9h10V5l8 7-8 7v-4H3z' },
  { kind: 'line', label: 'Line', d: 'M3 10.5h18v3H3z' },
  { kind: 'badge', label: 'Badge', d: 'M12 3l2.2 2.2L17 4l.8 2.8L20.5 8l-.8 3L21 14l-2.5 2-.5 3-3 .5L12 21l-3-1.5-3-.5-.5-3L3 14l1.3-3-.8-3L6.2 6.8 7 4l2.8 1.2z' },
  { kind: 'arch', label: 'Arch', d: 'M5 20V11a7 7 0 0 1 14 0v9z' },
  { kind: 'diamond', label: 'Diamond', d: 'M12 3l8 9-8 9-8-9z' }
];

export function ShapesPickerModal({
  open,
  onSelectShape,
  onClose
}: {
  open: boolean;
  onSelectShape: (kind: ShapeKind) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Shapes ({SHAPE_OPTIONS.length})</strong>
          <button type="button" className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="shape-picker-grid">
          {SHAPE_OPTIONS.map((s) => (
            <button key={s.kind} type="button" className="shape-picker-card" onClick={() => onSelectShape(s.kind)}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="#e5e5e5">
                <path d={s.d} />
              </svg>
              <span style={{ fontSize: 10, color: '#ccc' }}>{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ImageSizeModal({
  open,
  width,
  height,
  onApply,
  onClose
}: {
  open: boolean;
  width: number;
  height: number;
  onApply: (nextW: number, nextH: number) => void;
  onClose: () => void;
}) {
  const [wInput, setWInput] = useState(width);
  const [hInput, setHInput] = useState(height);

  useEffect(() => {
    if (open) {
      setWInput(width);
      setHInput(height);
    }
  }, [open, width, height]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Image Size</strong>
          <button type="button" className="icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="control-row" style={{ alignItems: 'center' }}>
          <label style={{ flex: 1, fontSize: 11 }}>
            Width
            <input type="number" className="text-input" min={128} max={4096} value={wInput} onChange={(e) => setWInput(Math.max(128, Number(e.target.value) || 1080))} />
          </label>
          <button type="button" className="chip-btn" style={{ marginTop: 14 }} onClick={() => { setWInput(hInput); setHInput(wInput); }}>
            ⇄
          </button>
          <label style={{ flex: 1, fontSize: 11 }}>
            Height
            <input type="number" className="text-input" min={128} max={4096} value={hInput} onChange={(e) => setHInput(Math.max(128, Number(e.target.value) || 1080))} />
          </label>
        </div>
        <div className="control-row">
          {ASPECT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip-btn ${wInput === p.width && hInput === p.height ? 'active' : ''}`}
              onClick={() => { setWInput(p.width); setHInput(p.height); }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="control-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="chip-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="chip-btn active" onClick={() => { onApply(wInput, hInput); onClose(); }}>OK</button>
        </div>
      </div>
    </div>
  );
}
