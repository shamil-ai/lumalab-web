import { useMemo, useRef, useState } from 'react';
import { wrapTextLines } from '../engine/renderEngine';
import { AssetManagerSnapshot, ManifestAssetItem } from '../storage/AssetPackManager';
import {
  CanvasLayer,
  GlobalEffects,
  GradientConfig,
  ImageLayer,
  ProjectDocument,
  ShapeLayer,
  TextLayer
} from '../types/editor';
import { TexturePicker } from './BundledAssetPickers';
import { CheckIcon, CloseIcon } from './LumaIcons';

export type ActiveToolDrawerKey =
  | null
  | 'color'
  | 'size'
  | 'padding'
  | 'texture'
  | 'opacity'
  | 'blending'
  | 'rotate'
  | 'mask'
  | 'format'
  | 'curve'
  | 'text_bg'
  | 'spacing'
  | 'line_sp'
  | 'stroke'
  | 'shadow'
  | 'inner_sh'
  | '3d_rot'
  | '3d_text'
  | 'reflection'
  | 'position'
  | 'rel_pos'
  | 'crop'
  | 'erase'
  | 'fx_vignette'
  | 'fx_noise'
  | 'fx_stripes'
  | 'fx_brightness'
  | 'fx_contrast'
  | 'fx_hue'
  | 'fx_saturation'
  | 'fx_adjust';

const LUMA_PALETTE = [
  '#ffffff',
  '#000000',
  '#bdbdbd',
  '#616161',
  '#2196f3',
  '#2962ff',
  '#00bcd4',
  '#009688',
  '#4caf50',
  '#8bc34a',
  '#ffeb3b',
  '#ffc107',
  '#ff9800',
  '#ff5722',
  '#f44336',
  '#e91e63',
  '#9c27b0',
  '#673ab7'
];

const LUMA_GRADIENTS: GradientConfig[] = [
  { startColor: '#2962ff', endColor: '#00bcd4', type: 'LINEAR', angleDegrees: 90 },
  { startColor: '#e91e63', endColor: '#673ab7', type: 'LINEAR', angleDegrees: 135 },
  { startColor: '#ffc107', endColor: '#f44336', type: 'LINEAR', angleDegrees: 135 },
  { startColor: '#4caf50', endColor: '#00bcd4', type: 'LINEAR', angleDegrees: 90 },
  { startColor: '#ffffff', endColor: '#757575', type: 'LINEAR', angleDegrees: 90 },
  { startColor: '#0f172a', endColor: '#1e3a8a', type: 'RADIAL', angleDegrees: 0 },
  { startColor: '#1f1032', endColor: '#000000', type: 'LINEAR', angleDegrees: 160 },
  { startColor: '#ffeb3b', endColor: '#ff9800', type: 'LINEAR', angleDegrees: 90 }
];

const BLEND_MODES: { id: GlobalCompositeOperation; label: string }[] = [
  { id: 'source-over', label: 'Normal' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'screen', label: 'Screen' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'darken', label: 'Darken' },
  { id: 'lighten', label: 'Lighten' },
  { id: 'color-dodge', label: 'Dodge' }
];

export function PixelLabSlider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (next: number) => void;
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="pl-slider-wrap">
      <div className="pl-slider-label-row">
        <span>{label} : {display ?? Math.round(value)}</span>
      </div>
      <div className="pl-slider-row">
        <button type="button" className="pl-step-btn" onClick={() => onChange(clamp(value - step))} aria-label={`Decrease ${label}`}>
          −
        </button>
        <input
          type="range"
          className="pl-range-input"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <button type="button" className="pl-step-btn" onClick={() => onChange(clamp(value + step))} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

/**
 * Shared Fixed-Height Scrollable Multi-Line Text Selection Preview
 * (Mirrors canvas wrapped lines + teardrop start/end handles + auto-scroll)
 */
export function MultiLineSelectionBox({
  textLayer,
  fallbackText = 'New Text',
  selStart,
  selEnd,
  previewFontFamily,
  onRangeChange
}: {
  textLayer: TextLayer | null;
  fallbackText?: string;
  selStart: number;
  selEnd: number;
  previewFontFamily?: string;
  onRangeChange: (start: number, end: number) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rawText = textLayer?.text || fallbackText || 'New Text';

  const wrappedLines = useMemo(() => {
    if (!textLayer || typeof document === 'undefined') return rawText.split('\n');
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    if (!ctx) return rawText.split('\n');
    return wrapTextLines(ctx, textLayer, Math.max(32, textLayer.width - 12));
  }, [textLayer, rawText]);

  const len = Math.max(1, rawText.length);
  const safeS = Math.max(0, Math.min(len - 1, selStart));
  const safeE = Math.max(safeS + 1, Math.min(len, selEnd));
  const isPartial = safeS > 0 || safeE < len;

  const updateStart = (next: number) => {
    const clamped = Math.max(0, Math.min(safeE - 1, next));
    onRangeChange(clamped, safeE);
    const box = scrollRef.current;
    if (box) {
      const ratio = clamped / Math.max(1, len);
      const targetY = ratio * box.scrollHeight - box.clientHeight * 0.4;
      box.scrollTop = Math.max(0, targetY);
    }
  };

  const updateEnd = (next: number) => {
    const clamped = Math.max(safeS + 1, Math.min(len, next));
    onRangeChange(safeS, clamped);
    const box = scrollRef.current;
    if (box) {
      const ratio = clamped / Math.max(1, len);
      const targetY = ratio * box.scrollHeight - box.clientHeight * 0.65;
      box.scrollTop = Math.max(0, targetY);
    }
  };

  return (
    <div className="pl-selection-box-wrap">
      <div className="pl-selection-header">
        <span style={{ color: isPartial ? '#ffffff' : '#cccccc' }}>
          {isPartial ? `Selection (${safeS + 1}..${safeE} / ${len})` : `Selection: All (${len})`}
        </span>
        <button type="button" className="pl-all-pill" onClick={() => onRangeChange(0, len)}>
          All
        </button>
      </div>

      {/* Strict fixed-height scrollable wrapped preview */}
      <div
        ref={scrollRef}
        className="pl-selection-preview-scroll"
        style={{ fontFamily: previewFontFamily || textLayer?.fontFamily || 'inherit' }}
      >
        {wrappedLines.map((line, i) => (
          <div key={i} className="pl-selection-line">
            {line || '\u00A0'}
          </div>
        ))}
      </div>

      {/* White teardrop character range scrub handles */}
      <div className="pl-teardrop-track-row">
        <span className="pl-teardrop-handle" title="Start Handle" />
        <input
          type="range"
          className="pl-range-input"
          min={0}
          max={Math.max(0, len - 1)}
          value={safeS}
          onChange={(e) => updateStart(Number(e.target.value))}
          aria-label="Selection start handle"
        />
        <input
          type="range"
          className="pl-range-input"
          min={1}
          max={len}
          value={safeE}
          onChange={(e) => updateEnd(Number(e.target.value))}
          aria-label="Selection end handle"
        />
        <span className="pl-teardrop-handle" title="End Handle" />
      </div>
    </div>
  );
}

interface ToolEditorDrawerProps {
  tool: ActiveToolDrawerKey;
  doc: ProjectDocument;
  assetSnapshot: AssetManagerSnapshot;
  onUpdateLayer: (layerId: string, patch: Partial<CanvasLayer>, recordHistory?: boolean) => void;
  onUpdateBackground: (bg: ProjectDocument['background']) => void;
  onUpdateEffects: (patch: Partial<GlobalEffects>) => void;
  onSelectTextureAsset: (packId: string, item: ManifestAssetItem) => Promise<void>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ToolEditorDrawer({
  tool,
  doc,
  assetSnapshot,
  onUpdateLayer,
  onUpdateBackground,
  onUpdateEffects,
  onSelectTextureAsset,
  onConfirm,
  onCancel
}: ToolEditorDrawerProps) {
  const [colorMode, setColorMode] = useState<'solid' | 'gradient'>('solid');
  const [selStart, setSelStart] = useState(0);
  const [selEnd, setSelEnd] = useState(999);

  if (!tool) return null;

  const selectedLayer = doc.layers.find((l) => l.id === doc.selectedLayerId) || null;
  const textLayer = selectedLayer?.type === 'text' ? (selectedLayer as TextLayer) : null;
  const imageLayer = selectedLayer?.type === 'image' ? (selectedLayer as ImageLayer) : null;
  const shapeLayer = selectedLayer?.type === 'shape' ? (selectedLayer as ShapeLayer) : null;
  const fx: GlobalEffects = doc.globalEffects || {
    vignette: 0,
    noise: 0,
    stripes: 0,
    brightness: 0,
    contrast: 0,
    hue: 0,
    saturation: 0
  };

  const applySolidColor = (hex: string) => {
    if (textLayer) onUpdateLayer(textLayer.id, { color: hex, gradient: null, textureDataUrl: null });
    else if (shapeLayer) onUpdateLayer(shapeLayer.id, { fillColor: hex, fillGradient: null, textureDataUrl: null });
    else if (imageLayer) onUpdateLayer(imageLayer.id, { tintColor: hex, tintAlpha: imageLayer.tintAlpha || 0.65 });
    else onUpdateBackground({ type: 'solid', color: hex });
  };

  const applyGradient = (grad: GradientConfig) => {
    if (textLayer) onUpdateLayer(textLayer.id, { gradient: grad, textureDataUrl: null });
    else if (shapeLayer) onUpdateLayer(shapeLayer.id, { fillGradient: grad, textureDataUrl: null });
    else if (!selectedLayer) onUpdateBackground({ type: 'gradient', gradient: grad });
  };

  const currentColor =
    textLayer?.color ??
    shapeLayer?.fillColor ??
    imageLayer?.tintColor ??
    (doc.background.type === 'solid' ? doc.background.color : '#262626');

  const currentGrad =
    textLayer?.gradient ??
    shapeLayer?.fillGradient ??
    (doc.background.type === 'gradient' ? doc.background.gradient : null);

  return (
    <div className="tool-editor-drawer">
      <div className="flat-h-divider" />
      <div className="tool-editor-body">
        <div className="tool-editor-left">
          {tool === 'color' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {textLayer && (
                <MultiLineSelectionBox
                  textLayer={textLayer}
                  selStart={selStart}
                  selEnd={Math.min(selEnd, textLayer.text.length)}
                  onRangeChange={(s, e) => {
                    setSelStart(s);
                    setSelEnd(e);
                  }}
                />
              )}
              <div className="pl-seg-tabs">
                <button
                  type="button"
                  className={`pl-seg-btn ${colorMode === 'solid' ? 'active' : ''}`}
                  onClick={() => setColorMode('solid')}
                >
                  Color
                </button>
                <span className="pl-seg-sep" />
                <button
                  type="button"
                  className={`pl-seg-btn ${colorMode === 'gradient' ? 'active' : ''}`}
                  onClick={() => setColorMode('gradient')}
                >
                  Gradient
                </button>
              </div>
              <div className="pl-swatch-strip">
                {colorMode === 'solid'
                  ? LUMA_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`pl-circle-swatch ${currentGrad == null && currentColor.toLowerCase() === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        onClick={() => applySolidColor(hex)}
                      />
                    ))
                  : LUMA_GRADIENTS.map((g, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="pl-circle-swatch"
                        style={{
                          background:
                            g.type === 'RADIAL'
                              ? `radial-gradient(${g.startColor}, ${g.endColor})`
                              : `linear-gradient(${g.angleDegrees}deg, ${g.startColor}, ${g.endColor})`
                        }}
                        onClick={() => applyGradient(g)}
                      />
                    ))}
                <label className="pl-plus-swatch" title="Custom Color">
                  +
                  <input
                    type="color"
                    hidden
                    value={currentColor}
                    onChange={(e) => applySolidColor(e.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          {tool === 'size' && (
            textLayer ? (
              <PixelLabSlider
                label="size"
                value={textLayer.fontSize}
                min={14}
                max={240}
                onChange={(v) => onUpdateLayer(textLayer.id, { fontSize: v })}
              />
            ) : selectedLayer ? (
              <PixelLabSlider
                label="scale"
                value={Math.round(selectedLayer.scaleX * 100)}
                min={20}
                max={400}
                display={`${Math.round(selectedLayer.scaleX * 100)}%`}
                onChange={(v) => onUpdateLayer(selectedLayer.id, { scaleX: v / 100, scaleY: v / 100 })}
              />
            ) : null
          )}

          {tool === 'padding' && textLayer && (
            <PixelLabSlider
              label="padding"
              value={textLayer.paddingX ?? 0}
              min={0}
              max={120}
              onChange={(v) => onUpdateLayer(textLayer.id, { paddingX: v })}
            />
          )}

          {tool === 'texture' && selectedLayer && (textLayer || shapeLayer) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <TexturePicker
                snapshot={assetSnapshot}
                activeTextureUrl={textLayer?.textureDataUrl ?? shapeLayer?.textureDataUrl}
                onSelectTexture={onSelectTextureAsset}
                onClearTexture={() => onUpdateLayer(selectedLayer.id, { textureDataUrl: null })}
              />
              {(textLayer?.textureDataUrl || shapeLayer?.textureDataUrl) && (
                <PixelLabSlider
                  label="scale"
                  value={Math.round(((textLayer?.textureScale ?? shapeLayer?.textureScale) ?? 1) * 100)}
                  min={25}
                  max={300}
                  display={`${(((textLayer?.textureScale ?? shapeLayer?.textureScale) ?? 1) * 100).toFixed(0)}%`}
                  onChange={(v) => onUpdateLayer(selectedLayer.id, { textureScale: v / 100 } as Partial<CanvasLayer>)}
                />
              )}
            </div>
          )}

          {tool === 'opacity' && selectedLayer && (
            <PixelLabSlider
              label="opacity"
              value={Math.round(selectedLayer.opacity * 100)}
              min={5}
              max={100}
              display={`${Math.round(selectedLayer.opacity * 100)}%`}
              onChange={(v) => onUpdateLayer(selectedLayer.id, { opacity: v / 100 })}
            />
          )}

          {tool === 'blending' && selectedLayer && (
            <div className="chip-scroll">
              {BLEND_MODES.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  className={`chip-btn ${(selectedLayer.blendMode || 'source-over') === bm.id ? 'active' : ''}`}
                  onClick={() => onUpdateLayer(selectedLayer.id, { blendMode: bm.id })}
                >
                  {bm.label}
                </button>
              ))}
            </div>
          )}

          {tool === 'rotate' && selectedLayer && (
            <PixelLabSlider
              label="angle"
              value={Math.round(selectedLayer.rotation)}
              min={-180}
              max={180}
              display={`${Math.round(selectedLayer.rotation)}°`}
              onChange={(v) => onUpdateLayer(selectedLayer.id, { rotation: v })}
            />
          )}

          {tool === 'mask' && selectedLayer && (
            <div className="control-row">
              <button
                type="button"
                className={`chip-btn ${selectedLayer.maskCircle ? 'active' : ''}`}
                onClick={() => onUpdateLayer(selectedLayer.id, { maskCircle: !selectedLayer.maskCircle })}
              >
                {selectedLayer.maskCircle ? 'Circle Mask: ON' : 'Enable Circle Mask'}
              </button>
            </div>
          )}

          {tool === 'format' && textLayer && (
            <div className="control-row">
              <button
                type="button"
                className={`chip-btn ${textLayer.isBold ? 'active' : ''}`}
                onClick={() => onUpdateLayer(textLayer.id, { isBold: !textLayer.isBold })}
              >
                B (Bold)
              </button>
              <button
                type="button"
                className={`chip-btn ${textLayer.isItalic ? 'active' : ''}`}
                onClick={() => onUpdateLayer(textLayer.id, { isItalic: !textLayer.isItalic })}
              >
                I (Italic)
              </button>
              {(['left', 'center', 'right'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`chip-btn ${textLayer.align === a ? 'active' : ''}`}
                  onClick={() => onUpdateLayer(textLayer.id, { align: a })}
                >
                  {a}
                </button>
              ))}
            </div>
          )}

          {tool === 'curve' && textLayer && (
            <PixelLabSlider
              label="bending"
              value={textLayer.curveAngle ?? 0}
              min={-180}
              max={180}
              display={`${Math.round(textLayer.curveAngle ?? 0)}°`}
              onChange={(v) => onUpdateLayer(textLayer.id, { curveAngle: v })}
            />
          )}

          {tool === 'text_bg' && textLayer && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="control-row">
                <button
                  type="button"
                  className={`chip-btn ${textLayer.bgEnabled ? 'active' : ''}`}
                  onClick={() => onUpdateLayer(textLayer.id, { bgEnabled: !textLayer.bgEnabled })}
                >
                  {textLayer.bgEnabled ? 'Enabled' : 'Enable Background'}
                </button>
                <input
                  type="color"
                  value={textLayer.bgColor || '#000000'}
                  onChange={(e) => onUpdateLayer(textLayer.id, { bgEnabled: true, bgColor: e.target.value })}
                />
              </div>
              {textLayer.bgEnabled && (
                <PixelLabSlider
                  label="radius"
                  value={textLayer.bgRadius ?? 14}
                  min={0}
                  max={60}
                  onChange={(v) => onUpdateLayer(textLayer.id, { bgRadius: v })}
                />
              )}
            </div>
          )}

          {tool === 'spacing' && textLayer && (
            <PixelLabSlider
              label="spacing"
              value={textLayer.letterSpacing}
              min={-5}
              max={40}
              onChange={(v) => onUpdateLayer(textLayer.id, { letterSpacing: v })}
            />
          )}

          {tool === 'line_sp' && textLayer && (
            <PixelLabSlider
              label="line spacing"
              value={Math.round(textLayer.lineHeight * 100)}
              min={85}
              max={240}
              step={5}
              display={(textLayer.lineHeight).toFixed(2)}
              onChange={(v) => onUpdateLayer(textLayer.id, { lineHeight: v / 100 })}
            />
          )}

          {tool === 'stroke' && (textLayer || shapeLayer) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="pl-swatch-strip">
                {LUMA_PALETTE.slice(0, 10).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className="pl-circle-swatch"
                    style={{ background: hex }}
                    onClick={() => onUpdateLayer(selectedLayer!.id, { strokeColor: hex } as Partial<CanvasLayer>)}
                  />
                ))}
              </div>
              <PixelLabSlider
                label="stroke width"
                value={textLayer?.strokeWidth ?? shapeLayer?.strokeWidth ?? 0}
                min={0}
                max={24}
                onChange={(v) => onUpdateLayer(selectedLayer!.id, { strokeWidth: v } as Partial<CanvasLayer>)}
              />
            </div>
          )}

          {tool === 'shadow' && (textLayer || imageLayer) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <PixelLabSlider
                label="blur radius"
                value={textLayer ? textLayer.shadowBlur : (imageLayer?.shadowBlur ?? 0)}
                min={0}
                max={40}
                onChange={(v) =>
                  onUpdateLayer(selectedLayer!.id, {
                    shadowColor: 'rgba(0,0,0,0.65)',
                    shadowBlur: v,
                    ...(textLayer ? { shadowOffsetY: v > 0 ? 4 : 0 } : {})
                  } as Partial<CanvasLayer>)
                }
              />
            </div>
          )}

          {tool === 'inner_sh' && textLayer && (
            <PixelLabSlider
              label="inner glow/shadow"
              value={textLayer.innerShadowBlur ?? 0}
              min={0}
              max={24}
              onChange={(v) => onUpdateLayer(textLayer.id, { innerShadowBlur: v, innerShadowColor: 'rgba(0,0,0,0.6)' })}
            />
          )}

          {tool === '3d_rot' && selectedLayer && (
            <PixelLabSlider
              label="y-axis tilt"
              value={selectedLayer.rotate3dY ?? 0}
              min={-65}
              max={65}
              display={`${Math.round(selectedLayer.rotate3dY ?? 0)}°`}
              onChange={(v) => onUpdateLayer(selectedLayer.id, { rotate3dY: v })}
            />
          )}

          {tool === '3d_text' && textLayer && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <PixelLabSlider
                label="3d depth"
                value={textLayer.depth3d ?? 0}
                min={0}
                max={24}
                onChange={(v) => onUpdateLayer(textLayer.id, { depth3d: v })}
              />
            </div>
          )}

          {tool === 'reflection' && textLayer && (
            <PixelLabSlider
              label="reflection"
              value={Math.round((textLayer.reflectionAlpha ?? 0) * 100)}
              min={0}
              max={75}
              display={`${Math.round((textLayer.reflectionAlpha ?? 0) * 100)}%`}
              onChange={(v) => onUpdateLayer(textLayer.id, { reflectionAlpha: v / 100 })}
            />
          )}

          {tool === 'position' && selectedLayer && (
            <div className="control-row">
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { x: selectedLayer.x - 10 })}>← 10px</button>
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { x: selectedLayer.x + 10 })}>10px →</button>
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { y: selectedLayer.y - 10 })}>↑ 10px</button>
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { y: selectedLayer.y + 10 })}>↓ 10px</button>
            </div>
          )}

          {tool === 'rel_pos' && selectedLayer && (
            <div className="control-row">
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { x: doc.canvasWidth / 2 })}>Center H</button>
              <button type="button" className="chip-btn" onClick={() => onUpdateLayer(selectedLayer.id, { y: doc.canvasHeight / 2 })}>Center V</button>
              <button type="button" className="chip-btn active" onClick={() => onUpdateLayer(selectedLayer.id, { x: doc.canvasWidth / 2, y: doc.canvasHeight / 2 })}>Center Both</button>
            </div>
          )}

          {tool === 'crop' && imageLayer && (
            <PixelLabSlider
              label="crop inset"
              value={Math.round(imageLayer.cropX * 100)}
              min={0}
              max={40}
              step={2}
              display={`${Math.round(imageLayer.cropX * 100)}%`}
              onChange={(v) => {
                const cx = v / 100;
                onUpdateLayer(imageLayer.id, { cropX: cx, cropW: Math.max(0.2, 1 - cx * 2) });
              }}
            />
          )}

          {tool === 'erase' && imageLayer && (
            <PixelLabSlider
              label="sticker tint fade"
              value={Math.round((imageLayer.tintAlpha ?? 0) * 100)}
              min={0}
              max={100}
              display={`${Math.round((imageLayer.tintAlpha ?? 0) * 100)}%`}
              onChange={(v) => onUpdateLayer(imageLayer.id, { tintColor: imageLayer.tintColor || '#ffffff', tintAlpha: v / 100 })}
            />
          )}

          {tool === 'fx_vignette' && (
            <PixelLabSlider label="vignette" value={Math.round(fx.vignette * 100)} min={0} max={100} onChange={(v) => onUpdateEffects({ vignette: v / 100 })} />
          )}
          {tool === 'fx_noise' && (
            <PixelLabSlider label="noise" value={Math.round(fx.noise * 100)} min={0} max={100} onChange={(v) => onUpdateEffects({ noise: v / 100 })} />
          )}
          {tool === 'fx_stripes' && (
            <PixelLabSlider label="stripes" value={Math.round(fx.stripes * 100)} min={0} max={100} onChange={(v) => onUpdateEffects({ stripes: v / 100 })} />
          )}
          {tool === 'fx_brightness' && (
            <PixelLabSlider label="brightness" value={fx.brightness} min={-70} max={70} onChange={(v) => onUpdateEffects({ brightness: v })} />
          )}
          {tool === 'fx_contrast' && (
            <PixelLabSlider label="contrast" value={fx.contrast} min={-70} max={70} onChange={(v) => onUpdateEffects({ contrast: v })} />
          )}
          {tool === 'fx_hue' && (
            <PixelLabSlider label="hue" value={fx.hue} min={-180} max={180} display={`${fx.hue}°`} onChange={(v) => onUpdateEffects({ hue: v })} />
          )}
          {tool === 'fx_saturation' && (
            <PixelLabSlider label="saturation" value={fx.saturation} min={-100} max={100} onChange={(v) => onUpdateEffects({ saturation: v })} />
          )}
          {tool === 'fx_adjust' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <PixelLabSlider label="brightness" value={fx.brightness} min={-70} max={70} onChange={(v) => onUpdateEffects({ brightness: v })} />
              <PixelLabSlider label="contrast" value={fx.contrast} min={-70} max={70} onChange={(v) => onUpdateEffects({ contrast: v })} />
              <PixelLabSlider label="saturation" value={fx.saturation} min={-100} max={100} onChange={(v) => onUpdateEffects({ saturation: v })} />
            </div>
          )}
        </div>

        <div className="tool-editor-divider" />
        <div className="tool-editor-confirm-col">
          <button type="button" className="tool-confirm-btn" onClick={onConfirm} aria-label="Apply" title="Apply">
            <CheckIcon size={21} />
          </button>
          <button type="button" className="tool-confirm-btn" onClick={onCancel} aria-label="Cancel" title="Cancel">
            <CloseIcon size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}
