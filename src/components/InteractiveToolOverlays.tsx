import React, { useEffect, useRef, useState } from 'react';
import { ImageLayer } from '../types/editor';
import { CheckIcon, CloseIcon, UndoIcon } from './LumaIcons';
import { PixelLabSlider } from './ToolEditorDrawer';

const DRAW_PALETTE = ['#ffffff', '#000000', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];

function cropCanvasToOpaqueBounds(
  src: HTMLCanvasElement
): { dataUrl: string; width: number; height: number; offsetX: number; offsetY: number } | null {
  const ctx = src.getContext('2d');
  if (!ctx) return null;
  const w = src.width;
  const h = src.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 6) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const pad = 8;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const cw = Math.max(16, maxX - minX + 1);
  const ch = Math.max(16, maxY - minY + 1);
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  out.getContext('2d')?.drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
  return { dataUrl: out.toDataURL('image/png'), width: cw, height: ch, offsetX: minX, offsetY: minY };
}

// ============================================================================
// 1. FREEHAND DRAW CANVAS OVERLAY (Pen Color, Size, Blur, Dashed, Fill, Undo)
// ============================================================================

interface DrawStroke {
  points: { x: number; y: number }[];
  color: string;
  size: number;
  blur: number;
  dashed: boolean;
  fillInside: boolean;
  eraser: boolean;
}

export function DrawCanvasModal({
  open,
  canvasWidth,
  canvasHeight,
  onCommit,
  onClose
}: {
  open: boolean;
  canvasWidth: number;
  canvasHeight: number;
  onCommit: (result: { dataUrl: string; width: number; height: number; x: number; y: number }) => void;
  onClose: () => void;
}) {
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const [color, setColor] = useState('#ffffff');
  const [size, setSize] = useState(12);
  const [blur, setBlur] = useState(0);
  const [dashed, setDashed] = useState(false);
  const [fillInside, setFillInside] = useState(false);
  const [isEraser, setIsEraser] = useState(false);

  const renderStrokes = (list: DrawStroke[], live?: DrawStroke | null) => {
    const c = padRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const all = live ? [...list, live] : list;
    for (const s of all) {
      if (s.points.length === 0) continue;
      ctx.save();
      ctx.globalCompositeOperation = s.eraser ? 'destination-out' : 'source-over';
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(s.dashed ? [s.size * 1.8, s.size * 1.3] : []);
      if (s.blur > 0) {
        ctx.shadowColor = s.color;
        ctx.shadowBlur = s.blur;
      }
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      if (s.points.length === 1) {
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (s.fillInside && !s.eraser) {
          ctx.closePath();
          ctx.fill();
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    if (open) {
      setStrokes([]);
      renderStrokes([]);
    }
  }, [open]);

  useEffect(() => {
    renderStrokes(strokes);
  }, [strokes]);

  if (!open) return null;

  const toLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * c.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * c.height
    };
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Draw</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setStrokes((s) => s.slice(0, -1))}
              disabled={strokes.length === 0}
              title="Undo stroke"
            >
              <UndoIcon size={14} />
            </button>
            <button type="button" className="chip-btn" onClick={() => setStrokes([])}>Clear</button>
            <button type="button" className="icon-btn" onClick={onClose}><CloseIcon size={16} /></button>
          </div>
        </div>

        <div className="interactive-canvas-box">
          <canvas
            ref={padRef}
            width={720}
            height={720}
            style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const pt = toLocal(e);
              const s: DrawStroke = {
                points: [pt],
                color,
                size,
                blur,
                dashed,
                fillInside,
                eraser: isEraser
              };
              activeStrokeRef.current = s;
              renderStrokes(strokes, s);
            }}
            onPointerMove={(e) => {
              if (!activeStrokeRef.current) return;
              activeStrokeRef.current.points.push(toLocal(e));
              renderStrokes(strokes, activeStrokeRef.current);
            }}
            onPointerUp={() => {
              if (!activeStrokeRef.current) return;
              const finished = activeStrokeRef.current;
              activeStrokeRef.current = null;
              setStrokes((prev) => [...prev, finished]);
            }}
          />
        </div>

        <div className="pl-swatch-strip">
          {DRAW_PALETTE.map((hex) => (
            <button
              key={hex}
              type="button"
              className={`pl-circle-swatch ${!isEraser && color === hex ? 'active' : ''}`}
              style={{ background: hex }}
              onClick={() => { setIsEraser(false); setColor(hex); }}
            />
          ))}
          <label className="pl-plus-swatch" title="Custom Color">
            +
            <input type="color" hidden value={color} onChange={(e) => { setIsEraser(false); setColor(e.target.value); }} />
          </label>
        </div>

        <div className="control-row">
          <button type="button" className={`chip-btn ${!isEraser ? 'active' : ''}`} onClick={() => setIsEraser(false)}>Pen</button>
          <button type="button" className={`chip-btn ${isEraser ? 'active' : ''}`} onClick={() => setIsEraser(true)}>Eraser</button>
          <button type="button" className={`chip-btn ${dashed ? 'active' : ''}`} onClick={() => setDashed((d) => !d)}>Dashed</button>
          <button type="button" className={`chip-btn ${fillInside ? 'active' : ''}`} onClick={() => setFillInside((f) => !f)}>Fill</button>
        </div>

        <PixelLabSlider label="Pen Size" value={size} min={2} max={48} onChange={setSize} />
        <PixelLabSlider label="Blur Radius" value={blur} min={0} max={20} onChange={setBlur} />

        <div className="control-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="chip-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="chip-btn active"
            onClick={() => {
              const c = padRef.current;
              if (!c) return;
              const cropped = cropCanvasToOpaqueBounds(c);
              if (!cropped) {
                onClose();
                return;
              }
              const scaleW = canvasWidth / c.width;
              const scaleH = canvasHeight / c.height;
              onCommit({
                dataUrl: cropped.dataUrl,
                width: Math.max(40, cropped.width * scaleW),
                height: Math.max(40, cropped.height * scaleH),
                x: (cropped.offsetX + cropped.width / 2) * scaleW,
                y: (cropped.offsetY + cropped.height / 2) * scaleH
              });
            }}
          >
            <CheckIcon size={14} /> Apply
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. INTERACTIVE BEZIER CURVE TOOL OVERLAY
// ============================================================================

export function BezierCurveModal({
  open,
  canvasWidth,
  canvasHeight,
  onCommit,
  onClose
}: {
  open: boolean;
  canvasWidth: number;
  canvasHeight: number;
  onCommit: (result: { dataUrl: string; width: number; height: number; x: number; y: number }) => void;
  onClose: () => void;
}) {
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const [pts, setPts] = useState<{ x: number; y: number }[]>([
    { x: 180, y: 460 },
    { x: 360, y: 200 },
    { x: 540, y: 460 }
  ]);
  const dragIdxRef = useRef<number | null>(null);
  const [closed, setClosed] = useState(false);
  const [strokeColor, setStrokeColor] = useState('#ffffff');
  const [fillColor, setFillColor] = useState('#3b82f6');
  const [strokeWidth, setStrokeWidth] = useState(8);

  const drawCurveCanvas = (drawHandles: boolean) => {
    const c = padRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);

    if (pts.length >= 2) {
      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.fillStyle = fillColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const midX = (prev.x + cur.x) / 2;
        const midY = (prev.y + cur.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      if (closed) {
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
      ctx.restore();
    }

    if (drawHandles) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      pts.forEach((p, idx) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = idx === 0 ? '#ffffff' : '#262626';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      });
    }
  };

  useEffect(() => {
    if (open) drawCurveCanvas(true);
  }, [open, pts, closed, strokeColor, fillColor, strokeWidth]);

  if (!open) return null;

  const toLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * c.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * c.height
    };
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Bezier Tool</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="chip-btn" onClick={() => setPts((p) => p.slice(0, -1))} disabled={pts.length <= 2}>Del Pt</button>
            <button type="button" className="icon-btn" onClick={onClose}><CloseIcon size={16} /></button>
          </div>
        </div>
        <div style={{ fontSize: 11, color: '#999' }}>Tap to add nodes · Drag nodes to bend curve</div>
        <div className="interactive-canvas-box">
          <canvas
            ref={padRef}
            width={720}
            height={720}
            style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const pt = toLocal(e);
              const hitIdx = pts.findIndex((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 32);
              if (hitIdx >= 0) {
                dragIdxRef.current = hitIdx;
              } else {
                const nextIdx = pts.length;
                setPts((prev) => [...prev, pt]);
                dragIdxRef.current = nextIdx;
              }
            }}
            onPointerMove={(e) => {
              if (dragIdxRef.current === null) return;
              const idx = dragIdxRef.current;
              const pt = toLocal(e);
              setPts((prev) => prev.map((p, i) => (i === idx ? pt : p)));
            }}
            onPointerUp={() => {
              dragIdxRef.current = null;
            }}
          />
        </div>

        <div className="control-row">
          <button type="button" className={`chip-btn ${closed ? 'active' : ''}`} onClick={() => setClosed((c) => !c)}>
            {closed ? 'Closed Fill' : 'Open Stroke'}
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
            Stroke <input type="color" value={strokeColor} onChange={(e) => setStrokeColor(e.target.value)} />
          </label>
          {closed && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
              Fill <input type="color" value={fillColor} onChange={(e) => setFillColor(e.target.value)} />
            </label>
          )}
        </div>

        <PixelLabSlider label="Stroke Width" value={strokeWidth} min={2} max={32} onChange={setStrokeWidth} />

        <div className="control-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="chip-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="chip-btn active"
            onClick={() => {
              drawCurveCanvas(false);
              const c = padRef.current;
              if (!c) return;
              const cropped = cropCanvasToOpaqueBounds(c);
              drawCurveCanvas(true);
              if (!cropped) return onClose();
              const scaleW = canvasWidth / c.width;
              const scaleH = canvasHeight / c.height;
              onCommit({
                dataUrl: cropped.dataUrl,
                width: Math.max(40, cropped.width * scaleW),
                height: Math.max(40, cropped.height * scaleH),
                x: (cropped.offsetX + cropped.width / 2) * scaleW,
                y: (cropped.offsetY + cropped.height / 2) * scaleH
              });
            }}
          >
            <CheckIcon size={14} /> Apply
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. INTERACTIVE IMAGE BRUSH ERASER MODAL
// ============================================================================

export function InteractiveEraserModal({
  open,
  layer,
  onCommitDataUrl,
  onClose
}: {
  open: boolean;
  layer: ImageLayer | null;
  onCommitDataUrl: (nextDataUrl: string) => void;
  onClose: () => void;
}) {
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const snapshotsRef = useRef<ImageData[]>([]);
  const [brushSize, setBrushSize] = useState(28);
  const [restoreMode, setRestoreMode] = useState(false);

  useEffect(() => {
    if (!open || !layer) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const c = padRef.current;
      if (!c) return;
      const maxEdge = 720;
      const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
      c.width = maxEdge;
      c.height = Math.max(64, Math.round(maxEdge * ratio));
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      snapshotsRef.current = [ctx.getImageData(0, 0, c.width, c.height)];
    };
    img.src = layer.imageDataUrl;
  }, [open, layer]);

  if (!open || !layer) return null;

  const paintAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = padRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * c.width;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * c.height;
    ctx.save();
    if (restoreMode && imgRef.current) {
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(imgRef.current, 0, 0, c.width, c.height);
    } else {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Eraser</strong>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                const c = padRef.current;
                const ctx = c?.getContext('2d');
                if (!c || !ctx || snapshotsRef.current.length <= 1) return;
                snapshotsRef.current.pop();
                ctx.putImageData(snapshotsRef.current[snapshotsRef.current.length - 1], 0, 0);
              }}
            >
              <UndoIcon size={14} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose}><CloseIcon size={16} /></button>
          </div>
        </div>

        <div className="interactive-canvas-box">
          <canvas
            ref={padRef}
            style={{ width: '100%', height: '100%', objectFit: 'contain', touchAction: 'none', display: 'block' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              paintAt(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch') paintAt(e);
            }}
            onPointerUp={() => {
              const c = padRef.current;
              const ctx = c?.getContext('2d');
              if (c && ctx) {
                if (snapshotsRef.current.length > 12) snapshotsRef.current.shift();
                snapshotsRef.current.push(ctx.getImageData(0, 0, c.width, c.height));
              }
            }}
          />
        </div>

        <div className="control-row">
          <button type="button" className={`chip-btn ${!restoreMode ? 'active' : ''}`} onClick={() => setRestoreMode(false)}>Erase</button>
          <button type="button" className={`chip-btn ${restoreMode ? 'active' : ''}`} onClick={() => setRestoreMode(true)}>Restore</button>
        </div>
        <PixelLabSlider label="Brush Size" value={brushSize} min={8} max={96} onChange={setBrushSize} />

        <div className="control-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="chip-btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="chip-btn active"
            onClick={() => {
              const c = padRef.current;
              if (c) onCommitDataUrl(c.toDataURL('image/png'));
              onClose();
            }}
          >
            <CheckIcon size={14} /> Apply
          </button>
        </div>
      </div>
    </div>
  );
}
