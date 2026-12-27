import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  Plus,
  Shapes,
  Trash2,
  Type,
  Unlock,
  Upload
} from 'lucide-react';
import { downsampleImageFileToDataUrl, isLowMemoryOrIosDevice } from '../engine/renderEngine';
import { AssetManagerSnapshot, AssetPackManager, ManifestAssetItem } from '../storage/AssetPackManager';
import {
  ASPECT_PRESETS,
  BUILTIN_FONTS,
  CanvasLayer,
  CustomFontRecord,
  EditorTab,
  ImageLayer,
  ProjectDocument,
  SavedProjectSummary,
  ShapeKind,
  ShapeLayer,
  TextLayer
} from '../types/editor';
import {
  BackgroundAssetPicker,
  PresetsPicker,
  StickerPicker,
  TexturePicker
} from './BundledAssetPickers';

const SWATCHES = ['#ffffff', '#000000', '#262626', '#d4d4d4', '#f59e0b', '#ef4444', '#3b82f6', '#10b981'];

interface ToolPanelsProps {
  activeTab: EditorTab;
  onChangeTab: (tab: EditorTab) => void;
  doc: ProjectDocument;
  assetSnapshot: AssetManagerSnapshot;
  customFonts: CustomFontRecord[];
  savedProjects: SavedProjectSummary[];
  onAddText: () => void;
  onImportImage: (file: File) => void;
  onAddShape: (kind: ShapeKind) => void;
  onSelectSticker: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onSelectBgAsset: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onSelectTextureAsset: (layerId: string, packId: string, item: ManifestAssetItem) => Promise<void>;
  onApplyPreset: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onApplyTextStyle: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onOpenPacksModal: () => void;
  onUploadFont: (file: File) => void;
  onUpdateLayer: (layerId: string, patch: Partial<CanvasLayer>, commitHistory?: boolean) => void;
  onUpdateBackground: (bg: ProjectDocument['background']) => void;
  onResizeCanvas: (width: number, height: number) => void;
  onMoveLayerOrder: (layerId: string, delta: -1 | 1) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onSelectLayer: (layerId: string) => void;
  onLoadSavedProject: (summary: SavedProjectSummary) => void;
  onDeleteSavedProject: (projectId: string) => void;
  onImportLlpFile: (file: File) => void;
}

export function ToolPanels({
  activeTab,
  onChangeTab,
  doc,
  assetSnapshot,
  customFonts,
  savedProjects,
  onAddText,
  onImportImage,
  onAddShape,
  onSelectSticker,
  onSelectBgAsset,
  onSelectTextureAsset,
  onApplyPreset,
  onApplyTextStyle,
  onOpenPacksModal,
  onUploadFont,
  onUpdateLayer,
  onUpdateBackground,
  onResizeCanvas,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
  onSelectLayer,
  onLoadSavedProject,
  onDeleteSavedProject,
  onImportLlpFile
}: ToolPanelsProps) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const bgImageInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const llpInputRef = useRef<HTMLInputElement | null>(null);
  const [elementsMode, setElementsMode] = useState<'stickers' | 'shapes'>('stickers');

  const selected = doc.layers.find((l) => l.id === doc.selectedLayerId) || null;
  const textLayer = selected?.type === 'text' ? (selected as TextLayer) : null;
  const imageLayer = selected?.type === 'image' ? (selected as ImageLayer) : null;
  const shapeLayer = selected?.type === 'shape' ? (selected as ShapeLayer) : null;
  const bgGradient = doc.background.type === 'gradient' ? doc.background.gradient : null;

  const fontsReady = assetSnapshot.packStatuses['fonts_bundled'] === 'downloaded';

  return (
    <aside className="side-dock">
      <div className="panel-scroll">
        {activeTab === 'presets' && (
          <PresetsPicker
            snapshot={assetSnapshot}
            onApplyPreset={onApplyPreset}
            onApplyTextStyle={onApplyTextStyle}
            onOpenPacksModal={onOpenPacksModal}
          />
        )}

        {activeTab === 'text' && (
          <>
            <button
              type="button"
              className="chip-btn active"
              onClick={onAddText}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Plus size={15} />
              <span>Add New Text</span>
            </button>

            {textLayer ? (
              <>
                <div className="field-group">
                  <div className="field-label">
                    <span>Content (EN / മലയാളം / العربية)</span>
                  </div>
                  <textarea
                    rows={2}
                    className="text-input"
                    value={textLayer.text}
                    onChange={(e) => onUpdateLayer(textLayer.id, { text: e.target.value })}
                  />
                </div>

                <div className="field-group">
                  <div className="field-label">
                    <span>Font ({BUILTIN_FONTS.length + assetSnapshot.bundledFontsReady.length + customFonts.length})</span>
                    <div className="control-row">
                      {!fontsReady && (
                        <button
                          type="button"
                          className="chip-btn"
                          style={{ padding: '2px 7px', fontSize: 10 }}
                          onClick={() => AssetPackManager.ensurePackDownloaded('fonts_bundled')}
                        >
                          Sync Bundled Fonts
                        </button>
                      )}
                      <button
                        type="button"
                        className="chip-btn"
                        style={{ padding: '2px 7px', fontSize: 10 }}
                        onClick={() => fontInputRef.current?.click()}
                      >
                        + .ttf/.otf
                      </button>
                    </div>
                  </div>
                  <select
                    className="select-input"
                    value={textLayer.fontFamily}
                    onChange={(e) => onUpdateLayer(textLayer.id, { fontFamily: e.target.value }, true)}
                  >
                    <optgroup label="Built-in & Multilingual">
                      {BUILTIN_FONTS.map((f) => (
                        <option key={f.label} value={f.family}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                    {assetSnapshot.bundledFontsReady.length > 0 && (
                      <optgroup label="LumaLab Bundled Studio Fonts">
                        {assetSnapshot.bundledFontsReady.map((bf) => (
                          <option key={bf.id} value={bf.family || bf.title}>
                            {bf.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {customFonts.length > 0 && (
                      <optgroup label="Uploaded Custom Fonts">
                        {customFonts.map((cf) => (
                          <option key={cf.id} value={cf.family}>
                            {cf.name} (Custom)
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="field-group">
                  <div className="field-label">
                    <span>Size: {Math.round(textLayer.fontSize)}px</span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    min={16}
                    max={220}
                    value={textLayer.fontSize}
                    onChange={(e) => onUpdateLayer(textLayer.id, { fontSize: Number(e.target.value) })}
                  />
                </div>

                <div className="control-row">
                  <button
                    type="button"
                    className={`chip-btn ${textLayer.isBold ? 'active' : ''}`}
                    onClick={() => onUpdateLayer(textLayer.id, { isBold: !textLayer.isBold }, true)}
                  >
                    Bold
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${textLayer.isItalic ? 'active' : ''}`}
                    onClick={() => onUpdateLayer(textLayer.id, { isItalic: !textLayer.isItalic }, true)}
                  >
                    Italic
                  </button>
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      className={`chip-btn ${textLayer.align === al ? 'active' : ''}`}
                      onClick={() => onUpdateLayer(textLayer.id, { align: al }, true)}
                    >
                      {al[0].toUpperCase() + al.slice(1)}
                    </button>
                  ))}
                  {(['auto', 'ltr', 'rtl'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      className={`chip-btn ${textLayer.direction === dir ? 'active' : ''}`}
                      onClick={() => onUpdateLayer(textLayer.id, { direction: dir }, true)}
                    >
                      {dir.toUpperCase()}
                    </button>
                  ))}
                </div>

                <div className="field-group">
                  <div className="field-label">
                    <span>Fill: Solid or Gradient</span>
                    <button
                      type="button"
                      className={`chip-btn ${textLayer.gradient ? 'active' : ''}`}
                      style={{ padding: '2px 7px', fontSize: 10 }}
                      onClick={() =>
                        onUpdateLayer(
                          textLayer.id,
                          {
                            textureDataUrl: null,
                            gradient: textLayer.gradient
                              ? null
                              : { startColor: '#ffffff', endColor: '#8c8c8c', type: 'LINEAR', angleDegrees: 135 }
                          },
                          true
                        )
                      }
                    >
                      {textLayer.gradient ? 'Gradient On' : 'Use Gradient'}
                    </button>
                  </div>
                  {textLayer.gradient ? (
                    <div className="control-row">
                      <input
                        type="color"
                        value={textLayer.gradient.startColor}
                        onChange={(e) =>
                          onUpdateLayer(textLayer.id, {
                            gradient: { ...textLayer.gradient!, startColor: e.target.value }
                          })
                        }
                      />
                      <input
                        type="color"
                        value={textLayer.gradient.endColor}
                        onChange={(e) =>
                          onUpdateLayer(textLayer.id, {
                            gradient: { ...textLayer.gradient!, endColor: e.target.value }
                          })
                        }
                      />
                      <input
                        type="range"
                        className="range-input"
                        style={{ flex: 1 }}
                        min={0}
                        max={360}
                        value={textLayer.gradient.angleDegrees}
                        onChange={(e) =>
                          onUpdateLayer(textLayer.id, {
                            gradient: { ...textLayer.gradient!, angleDegrees: Number(e.target.value) }
                          })
                        }
                      />
                    </div>
                  ) : (
                    <div className="color-swatch-row">
                      <input
                        type="color"
                        value={textLayer.color}
                        onChange={(e) => onUpdateLayer(textLayer.id, { color: e.target.value, textureDataUrl: null })}
                      />
                      {SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`swatch ${textLayer.color === c ? 'active' : ''}`}
                          style={{ background: c }}
                          onClick={() => onUpdateLayer(textLayer.id, { color: c, textureDataUrl: null }, true)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <TexturePicker
                  snapshot={assetSnapshot}
                  activeTextureUrl={textLayer.textureDataUrl}
                  onSelectTexture={(pid, item) => onSelectTextureAsset(textLayer.id, pid, item)}
                  onClearTexture={() => onUpdateLayer(textLayer.id, { textureDataUrl: null }, true)}
                />
                {textLayer.textureDataUrl && (
                  <div className="field-group">
                    <div className="field-label">
                      <span>Texture Scale: {(textLayer.textureScale ?? 1).toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      className="range-input"
                      min={0.25}
                      max={3}
                      step={0.05}
                      value={textLayer.textureScale ?? 1}
                      onChange={(e) => onUpdateLayer(textLayer.id, { textureScale: Number(e.target.value) })}
                    />
                  </div>
                )}

                <div className="field-group">
                  <div className="field-label">
                    <span>Stroke ({textLayer.strokeWidth}px) &amp; Shadow ({textLayer.shadowBlur}px)</span>
                  </div>
                  <div className="control-row">
                    <input
                      type="color"
                      value={textLayer.strokeColor}
                      onChange={(e) => onUpdateLayer(textLayer.id, { strokeColor: e.target.value })}
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0}
                      max={18}
                      value={textLayer.strokeWidth}
                      onChange={(e) => onUpdateLayer(textLayer.id, { strokeWidth: Number(e.target.value) })}
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0}
                      max={30}
                      value={textLayer.shadowBlur}
                      onChange={(e) =>
                        onUpdateLayer(textLayer.id, {
                          shadowBlur: Number(e.target.value),
                          shadowOffsetY: Number(e.target.value) > 0 ? 4 : 0
                        })
                      }
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label">
                    <span>Letter Spacing: {textLayer.letterSpacing}px · Line Height: {textLayer.lineHeight.toFixed(2)}</span>
                  </div>
                  <div className="control-row">
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={-4}
                      max={28}
                      value={textLayer.letterSpacing}
                      onChange={(e) => onUpdateLayer(textLayer.id, { letterSpacing: Number(e.target.value) })}
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0.9}
                      max={2.2}
                      step={0.05}
                      value={textLayer.lineHeight}
                      onChange={(e) => onUpdateLayer(textLayer.id, { lineHeight: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label">
                    <span>Opacity: {Math.round(textLayer.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={textLayer.opacity}
                    onChange={(e) => onUpdateLayer(textLayer.id, { opacity: Number(e.target.value) })}
                  />
                </div>
              </>
            ) : (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
                Tap a text layer on canvas or press <strong>Add New Text</strong>.
              </p>
            )}
          </>
        )}

        {activeTab === 'image' && (
          <>
            <button
              type="button"
              className="chip-btn active"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={() => imageInputRef.current?.click()}
            >
              <ImagePlus size={15} />
              <span>Import Photo from Gallery / Files</span>
            </button>

            {imageLayer ? (
              <>
                <div className="field-group">
                  <div className="field-label"><span>Corner Radius: {Math.round(imageLayer.cornerRadius)}px</span></div>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={220}
                    value={imageLayer.cornerRadius}
                    onChange={(e) => onUpdateLayer(imageLayer.id, { cornerRadius: Number(e.target.value) })}
                  />
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Sticker / Image Tint ({Math.round((imageLayer.tintAlpha ?? 0) * 100)}%)</span>
                  </div>
                  <div className="control-row">
                    <input
                      type="color"
                      value={imageLayer.tintColor || '#ffffff'}
                      onChange={(e) =>
                        onUpdateLayer(imageLayer.id, {
                          tintColor: e.target.value,
                          tintAlpha: imageLayer.tintAlpha && imageLayer.tintAlpha > 0 ? imageLayer.tintAlpha : 0.65
                        })
                      }
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0}
                      max={1}
                      step={0.05}
                      value={imageLayer.tintAlpha ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(imageLayer.id, {
                          tintColor: imageLayer.tintColor || '#ffffff',
                          tintAlpha: Number(e.target.value)
                        })
                      }
                    />
                    {(imageLayer.tintAlpha ?? 0) > 0 && (
                      <button
                        type="button"
                        className="chip-btn"
                        style={{ fontSize: 10 }}
                        onClick={() => onUpdateLayer(imageLayer.id, { tintColor: null, tintAlpha: 0 }, true)}
                      >
                        Off
                      </button>
                    )}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label">
                    <span>Shadow ({Math.round(imageLayer.shadowBlur ?? 0)}px) &amp; Border ({Math.round(imageLayer.borderWidth ?? 0)}px)</span>
                  </div>
                  <div className="control-row">
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0}
                      max={35}
                      value={imageLayer.shadowBlur ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(imageLayer.id, {
                          shadowColor: 'rgba(0,0,0,0.65)',
                          shadowBlur: Number(e.target.value)
                        })
                      }
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={0}
                      max={20}
                      value={imageLayer.borderWidth ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(imageLayer.id, {
                          borderColor: imageLayer.borderColor || '#ffffff',
                          borderWidth: Number(e.target.value)
                        })
                      }
                    />
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label"><span>Crop Inset X ({Math.round(imageLayer.cropX * 100)}%)</span></div>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={0.4}
                    step={0.02}
                    value={imageLayer.cropX}
                    onChange={(e) => {
                      const cx = Number(e.target.value);
                      onUpdateLayer(imageLayer.id, { cropX: cx, cropW: Math.max(0.2, 1 - cx * 2) });
                    }}
                  />
                </div>
                <div className="field-group">
                  <div className="field-label"><span>Opacity: {Math.round(imageLayer.opacity * 100)}%</span></div>
                  <input
                    type="range"
                    className="range-input"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={imageLayer.opacity}
                    onChange={(e) => onUpdateLayer(imageLayer.id, { opacity: Number(e.target.value) })}
                  />
                </div>
                <div className="field-group">
                  <div className="field-label"><span>Brightness ({imageLayer.brightness}) · Contrast ({imageLayer.contrast}) · Saturation ({imageLayer.saturation})</span></div>
                  <div className="control-row">
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={-70}
                      max={70}
                      value={imageLayer.brightness}
                      onChange={(e) => onUpdateLayer(imageLayer.id, { brightness: Number(e.target.value) })}
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={-70}
                      max={70}
                      value={imageLayer.contrast}
                      onChange={(e) => onUpdateLayer(imageLayer.id, { contrast: Number(e.target.value) })}
                    />
                    <input
                      type="range"
                      className="range-input"
                      style={{ flex: 1 }}
                      min={-100}
                      max={100}
                      value={imageLayer.saturation}
                      onChange={(e) => onUpdateLayer(imageLayer.id, { saturation: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </>
            ) : (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
                Import a photo or select any sticker on canvas to tint, crop, shadow, or filter.
              </p>
            )}
          </>
        )}

        {activeTab === 'shape' && (
          <>
            <div className="control-row">
              <button
                type="button"
                className={`chip-btn ${elementsMode === 'stickers' ? 'active' : ''}`}
                onClick={() => setElementsMode('stickers')}
              >
                Stickers ({assetSnapshot.manifest?.counts.stickers ?? 169})
              </button>
              <button
                type="button"
                className={`chip-btn ${elementsMode === 'shapes' ? 'active' : ''}`}
                onClick={() => setElementsMode('shapes')}
              >
                Vector Shapes
              </button>
            </div>

            {elementsMode === 'stickers' ? (
              <StickerPicker
                snapshot={assetSnapshot}
                onSelectSticker={onSelectSticker}
                onOpenPacksModal={onOpenPacksModal}
              />
            ) : (
              <>
                <div className="control-row">
                  {(['rect', 'rounded', 'circle', 'line', 'badge'] as ShapeKind[]).map((kind) => (
                    <button key={kind} type="button" className="chip-btn" onClick={() => onAddShape(kind)}>
                      + {kind[0].toUpperCase() + kind.slice(1)}
                    </button>
                  ))}
                </div>
                {shapeLayer && (
                  <>
                    <div className="field-group">
                      <div className="field-label">
                        <span>Fill Color</span>
                        <button
                          type="button"
                          className={`chip-btn ${shapeLayer.fillGradient ? 'active' : ''}`}
                          style={{ padding: '2px 7px', fontSize: 10 }}
                          onClick={() =>
                            onUpdateLayer(
                              shapeLayer.id,
                              {
                                textureDataUrl: null,
                                fillGradient: shapeLayer.fillGradient
                                  ? null
                                  : { startColor: '#e5e5e5', endColor: '#404040', type: 'LINEAR', angleDegrees: 135 }
                              },
                              true
                            )
                          }
                        >
                          {shapeLayer.fillGradient ? 'Gradient On' : 'Use Gradient'}
                        </button>
                      </div>
                      <div className="color-swatch-row">
                        <input
                          type="color"
                          value={shapeLayer.fillColor}
                          onChange={(e) => onUpdateLayer(shapeLayer.id, { fillColor: e.target.value, fillGradient: null, textureDataUrl: null })}
                        />
                        {SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`swatch ${shapeLayer.fillColor === c ? 'active' : ''}`}
                            style={{ background: c }}
                            onClick={() => onUpdateLayer(shapeLayer.id, { fillColor: c, fillGradient: null, textureDataUrl: null }, true)}
                          />
                        ))}
                      </div>
                    </div>

                    <TexturePicker
                      snapshot={assetSnapshot}
                      activeTextureUrl={shapeLayer.textureDataUrl}
                      onSelectTexture={(pid, item) => onSelectTextureAsset(shapeLayer.id, pid, item)}
                      onClearTexture={() => onUpdateLayer(shapeLayer.id, { textureDataUrl: null }, true)}
                    />

                    <div className="field-group">
                      <div className="field-label"><span>Corner Radius ({Math.round(shapeLayer.cornerRadius)}px) &amp; Stroke ({shapeLayer.strokeWidth}px)</span></div>
                      <div className="control-row">
                        <input
                          type="range"
                          className="range-input"
                          style={{ flex: 1 }}
                          min={0}
                          max={160}
                          value={shapeLayer.cornerRadius}
                          onChange={(e) => onUpdateLayer(shapeLayer.id, { cornerRadius: Number(e.target.value) })}
                        />
                        <input
                          type="range"
                          className="range-input"
                          style={{ flex: 1 }}
                          min={0}
                          max={24}
                          value={shapeLayer.strokeWidth}
                          onChange={(e) => onUpdateLayer(shapeLayer.id, { strokeWidth: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                    <div className="field-group">
                      <div className="field-label"><span>Opacity: {Math.round(shapeLayer.opacity * 100)}%</span></div>
                      <input
                        type="range"
                        className="range-input"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={shapeLayer.opacity}
                        onChange={(e) => onUpdateLayer(shapeLayer.id, { opacity: Number(e.target.value) })}
                      />
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}

        {activeTab === 'bg' && (
          <>
            <div className="field-group">
              <div className="field-label"><span>Canvas Aspect Ratio</span></div>
              <div className="control-row">
                {ASPECT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip-btn ${doc.canvasWidth === p.width && doc.canvasHeight === p.height ? 'active' : ''}`}
                    onClick={() => onResizeCanvas(p.width, p.height)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <div className="field-label"><span>Background Mode</span></div>
              <div className="control-row">
                <button
                  type="button"
                  className={`chip-btn ${doc.background.type === 'solid' ? 'active' : ''}`}
                  onClick={() => onUpdateBackground({ type: 'solid', color: '#262626' })}
                >
                  Solid
                </button>
                <button
                  type="button"
                  className={`chip-btn ${doc.background.type === 'gradient' ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateBackground({
                      type: 'gradient',
                      gradient: { startColor: '#2c2c2c', endColor: '#121212', type: 'LINEAR', angleDegrees: 135 }
                    })
                  }
                >
                  Gradient
                </button>
                <button
                  type="button"
                  className={`chip-btn ${doc.background.type === 'transparent' ? 'active' : ''}`}
                  onClick={() => onUpdateBackground({ type: 'transparent' })}
                >
                  Transparent
                </button>
                <button type="button" className="chip-btn" onClick={() => bgImageInputRef.current?.click()}>
                  Gallery Image
                </button>
              </div>
            </div>

            {doc.background.type === 'solid' && (
              <div className="color-swatch-row">
                <input
                  type="color"
                  value={doc.background.color}
                  onChange={(e) => onUpdateBackground({ type: 'solid', color: e.target.value })}
                />
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch ${doc.background.type === 'solid' && doc.background.color === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => onUpdateBackground({ type: 'solid', color: c })}
                  />
                ))}
              </div>
            )}

            {bgGradient && (
              <div className="control-row">
                <input
                  type="color"
                  value={bgGradient.startColor}
                  onChange={(e) =>
                    onUpdateBackground({
                      type: 'gradient',
                      gradient: { ...bgGradient, startColor: e.target.value }
                    })
                  }
                />
                <input
                  type="color"
                  value={bgGradient.endColor}
                  onChange={(e) =>
                    onUpdateBackground({
                      type: 'gradient',
                      gradient: { ...bgGradient, endColor: e.target.value }
                    })
                  }
                />
                <input
                  type="range"
                  className="range-input"
                  style={{ flex: 1 }}
                  min={0}
                  max={360}
                  value={bgGradient.angleDegrees}
                  onChange={(e) =>
                    onUpdateBackground({
                      type: 'gradient',
                      gradient: { ...bgGradient, angleDegrees: Number(e.target.value) }
                    })
                  }
                />
              </div>
            )}

            <BackgroundAssetPicker snapshot={assetSnapshot} onSelectBg={onSelectBgAsset} />
          </>
        )}

        {activeTab === 'layers' && (
          <>
            {doc.layers.length === 0 ? (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>No layers yet.</p>
            ) : (
              [...doc.layers].reverse().map((l) => (
                <div
                  key={l.id}
                  className={`layer-card ${l.id === doc.selectedLayerId ? 'selected' : ''}`}
                  onClick={() => onSelectLayer(l.id)}
                >
                  <span style={{ flex: 1, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {l.type === 'text' ? (l as TextLayer).text : l.name}
                  </span>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onMoveLayerOrder(l.id, 1); }} title="Bring Forward">
                    <ArrowUp size={13} />
                  </button>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onMoveLayerOrder(l.id, -1); }} title="Send Backward">
                    <ArrowDown size={13} />
                  </button>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onUpdateLayer(l.id, { isVisible: !l.isVisible }, true); }}>
                    {l.isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onUpdateLayer(l.id, { isLocked: !l.isLocked }, true); }}>
                    {l.isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                  </button>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onDuplicateLayer(l.id); }}>
                    <Copy size={13} />
                  </button>
                  <button type="button" className="icon-btn" onClick={(e) => { e.stopPropagation(); onDeleteLayer(l.id); }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'projects' && (
          <>
            <button
              type="button"
              className="chip-btn active"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={() => llpInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>Open .llp Project File</span>
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={onOpenPacksModal}
            >
              Offline Asset Packs ({assetSnapshot.downloadedCount} / {assetSnapshot.totalPacks})
            </button>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Saved Offline Projects ({savedProjects.length})
            </div>
            {savedProjects.map((p) => (
              <div key={p.projectId} className="layer-card" style={{ gap: 8 }}>
                {p.previewDataUrl && (
                  <img
                    src={p.previewDataUrl}
                    alt={p.projectName}
                    style={{ width: 38, height: 38, objectFit: 'cover', borderRadius: 6, background: '#181818' }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0 }} onClick={() => onLoadSavedProject(p)}>
                  <div style={{ fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.projectName}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                    {new Date(p.updatedAt).toLocaleString()}
                  </div>
                </div>
                <button type="button" className="icon-btn" onClick={() => onDeleteSavedProject(p.projectId)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Hidden inputs for files */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportImage(f);
          e.target.value = '';
        }}
      />
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            try {
              const cap = isLowMemoryOrIosDevice() ? 1280 : 1920;
              const url = await downsampleImageFileToDataUrl(f, cap);
              onUpdateBackground({ type: 'image', imageDataUrl: url, assetName: f.name });
            } catch {
              // Ignore invalid file
            }
          }
          e.target.value = '';
        }}
      />
      <input
        ref={fontInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadFont(f);
          e.target.value = '';
        }}
      />
      <input
        ref={llpInputRef}
        type="file"
        accept=".llp,.zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportLlpFile(f);
          e.target.value = '';
        }}
      />

      <nav className="bottom-nav">
        {[
          { id: 'presets', label: 'Presets', Icon: LayoutTemplate },
          { id: 'text', label: 'Text', Icon: Type },
          { id: 'image', label: 'Image', Icon: ImagePlus },
          { id: 'shape', label: 'Stickers', Icon: Shapes },
          { id: 'bg', label: 'BG', Icon: Palette },
          { id: 'layers', label: 'Layers', Icon: Layers },
          { id: 'projects', label: 'Saved', Icon: FolderOpen }
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-tab ${activeTab === id ? 'active' : ''}`}
            onClick={() => onChangeTab(id as EditorTab)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
