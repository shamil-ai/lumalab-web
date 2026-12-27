import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import {
  clampRenderDimensions,
  computeLayerLocalBounds,
  isLowMemoryOrIosDevice,
  preloadProjectImages,
  renderProjectToCanvas
} from '../engine/renderEngine';
import { CanvasLayer, ProjectDocument } from '../types/editor';

interface EditorCanvasProps {
  doc: ProjectDocument;
  zoomEnabled: boolean;
  zoom: number;
  panX: number;
  panY: number;
  isGridEnabled?: boolean;
  isMagnetEnabled?: boolean;
  onZoomPanChange: (nextZoom: number, nextPanX: number, nextPanY: number) => void;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayerLive: (layerId: string, patch: Partial<CanvasLayer>) => void;
  onCommitHistorySnapshot: () => void;
  onOpenTextEdit: (layerId: string) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
}

type DragMode =
  | { type: 'none' }
  | { type: 'pan'; startX: number; startY: number; basePanX: number; basePanY: number }
  | { type: 'move'; layerId: string; startX: number; startY: number; baseX: number; baseY: number; moved: boolean }
  | {
      type: 'scale';
      layerId: string;
      cx: number;
      cy: number;
      startDist: number;
      baseScaleX: number;
      baseScaleY: number;
    }
  | {
      type: 'wrap';
      layerId: string;
      rotationRad: number;
      scaleX: number;
      startClientX: number;
      startClientY: number;
      baseWidth: number;
      baseX: number;
    }
  | {
      type: 'rotate';
      layerId: string;
      cx: number;
      cy: number;
      startAngle: number;
      baseRotation: number;
    };

export function EditorCanvas({
  doc,
  zoomEnabled,
  zoom,
  panX,
  panY,
  isGridEnabled = false,
  isMagnetEnabled = true,
  onZoomPanChange,
  onSelectLayer,
  onUpdateLayerLive,
  onCommitHistorySnapshot,
  onOpenTextEdit,
  onDuplicateLayer,
  onDeleteLayer
}: EditorCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const dragRef = useRef<DragMode>({ type: 'none' });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number; panX: number; panY: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const [stageSize, setStageSize] = useState({ width: 360, height: 420 });
  const [renderTick, setRenderTick] = useState(0);
  const [contextMenu, setContextMenu] = useState<{ layerId: string; x: number; y: number } | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });

  const maxPreviewEdge = useMemo(() => (isLowMemoryOrIosDevice() ? 1280 : 1600), []);
  const previewDims = useMemo(
    () => clampRenderDimensions(doc.canvasWidth, doc.canvasHeight, maxPreviewEdge),
    [doc.canvasWidth, doc.canvasHeight, maxPreviewEdge]
  );

  // Measure container dynamically across portrait / landscape / tablet resize
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        width: Math.max(200, el.clientWidth),
        height: Math.max(200, el.clientHeight)
      });
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    let active = true;
    preloadProjectImages(doc, imageCacheRef.current).then(() => {
      if (active) setRenderTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [doc]);

  // Render artboard into HTML5 2D Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== previewDims.width || canvas.height !== previewDims.height) {
      canvas.width = previewDims.width;
      canvas.height = previewDims.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(previewDims.scale, previewDims.scale);
    renderProjectToCanvas(ctx, doc, imageCacheRef.current, true);
    ctx.restore();
  }, [doc, previewDims, renderTick]);

  // Exact single viewport transform used for BOTH overlay & hit testing
  const viewport = useMemo(() => {
    const pad = 28;
    const availW = Math.max(100, stageSize.width - pad);
    const availH = Math.max(100, stageSize.height - pad);
    const fitScale = Math.min(availW / doc.canvasWidth, availH / doc.canvasHeight);
    const totalScale = fitScale * zoom;
    const drawnW = doc.canvasWidth * totalScale;
    const drawnH = doc.canvasHeight * totalScale;
    const originX = (stageSize.width - drawnW) / 2 + panX;
    const originY = (stageSize.height - drawnH) / 2 + panY;
    return { fitScale, totalScale, originX, originY, drawnW, drawnH };
  }, [stageSize, doc.canvasWidth, doc.canvasHeight, zoom, panX, panY]);

  const measureBox = useCallback(
    (layer: CanvasLayer): { width: number; height: number } => {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return { width: layer.width, height: layer.height };
      return computeLayerLocalBounds(layer, ctx);
    },
    []
  );

  const selectedLayer = useMemo(
    () => doc.layers.find((l) => l.id === doc.selectedLayerId && l.isVisible) || null,
    [doc.layers, doc.selectedLayerId]
  );

  const selectedScreenBox = useMemo(() => {
    if (!selectedLayer) return null;
    const local = measureBox(selectedLayer);
    const cx = viewport.originX + selectedLayer.x * viewport.totalScale;
    const cy = viewport.originY + selectedLayer.y * viewport.totalScale;
    const w = Math.max(26, local.width * Math.abs(selectedLayer.scaleX) * viewport.totalScale);
    const h = Math.max(26, local.height * Math.abs(selectedLayer.scaleY) * viewport.totalScale);
    return { cx, cy, w, h, rotation: selectedLayer.rotation, layer: selectedLayer };
  }, [selectedLayer, viewport, measureBox]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const clientToStage = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { sx: clientX, sy: clientY };
    return { sx: clientX - rect.left, sy: clientY - rect.top };
  };

  const stageToCanvas = (sx: number, sy: number) => ({
    cx: (sx - viewport.originX) / viewport.totalScale,
    cy: (sy - viewport.originY) / viewport.totalScale
  });

  const hitTestLayerAtCanvas = (cx: number, cy: number): CanvasLayer | null => {
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const layer = doc.layers[i];
      if (!layer.isVisible) continue;
      const local = measureBox(layer);
      const dx = cx - layer.x;
      const dy = cy - layer.y;
      const rad = (-layer.rotation * Math.PI) / 180;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const hw = (local.width * Math.abs(layer.scaleX)) / 2 + 12 / viewport.totalScale;
      const hh = (local.height * Math.abs(layer.scaleY)) / 2 + 12 / viewport.totalScale;
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
        return layer;
      }
    }
    return null;
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (contextMenu) setContextMenu(null);
    const { sx, sy } = clientToStage(e.clientX, e.clientY);
    pointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (zoomEnabled) {
      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchStartRef.current = { dist: Math.max(10, dist), zoom, panX, panY };
        dragRef.current = { type: 'none' };
      } else if (pointersRef.current.size === 1) {
        dragRef.current = { type: 'pan', startX: sx, startY: sy, basePanX: panX, basePanY: panY };
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const { cx, cy } = stageToCanvas(sx, sy);
    const hit = hitTestLayerAtCanvas(cx, cy);
    onSelectLayer(hit ? hit.id : null);

    if (hit) {
      onCommitHistorySnapshot();
      dragRef.current = {
        type: 'move',
        layerId: hit.id,
        startX: cx,
        startY: cy,
        baseX: hit.x,
        baseY: hit.y,
        moved: false
      };
      clearLongPress();
      const menuX = Math.max(8, Math.min(stageSize.width - 210, sx - 90));
      const menuY = Math.max(8, sy - 58);
      longPressTimerRef.current = window.setTimeout(() => {
        if (dragRef.current.type === 'move' && !dragRef.current.moved) {
          setContextMenu({ layerId: hit.id, x: menuX, y: menuY });
          dragRef.current = { type: 'none' };
        }
      }, 480);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { sx, sy } = clientToStage(e.clientX, e.clientY);
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: sx, y: sy });
    }

    if (zoomEnabled && pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchStartRef.current.dist;
      const nextZoom = Math.max(1, Math.min(8, pinchStartRef.current.zoom * ratio));
      onZoomPanChange(nextZoom, pinchStartRef.current.panX, pinchStartRef.current.panY);
      return;
    }

    const mode = dragRef.current;
    if (mode.type === 'pan') {
      onZoomPanChange(zoom, mode.basePanX + (sx - mode.startX), mode.basePanY + (sy - mode.startY));
      return;
    }

    if (mode.type === 'move') {
      const { cx, cy } = stageToCanvas(sx, sy);
      const dx = cx - mode.startX;
      const dy = cy - mode.startY;
      if (Math.abs(dx) * viewport.totalScale > 5 || Math.abs(dy) * viewport.totalScale > 5) {
        mode.moved = true;
        clearLongPress();
      }
      const target = doc.layers.find((l) => l.id === mode.layerId);
      if (target && !target.isLocked && mode.moved) {
        let nextX = mode.baseX + dx;
        let nextY = mode.baseY + dy;
        let snapV = false;
        let snapH = false;
        if (isMagnetEnabled) {
          const snapThresh = 12 / viewport.totalScale;
          const cxMid = doc.canvasWidth / 2;
          const cyMid = doc.canvasHeight / 2;
          if (Math.abs(nextX - cxMid) < snapThresh) {
            nextX = cxMid;
            snapV = true;
          }
          if (Math.abs(nextY - cyMid) < snapThresh) {
            nextY = cyMid;
            snapH = true;
          }
        }
        setSnapGuides((cur) => (cur.v === snapV && cur.h === snapH ? cur : { v: snapV, h: snapH }));
        onUpdateLayerLive(mode.layerId, { x: nextX, y: nextY });
      }
      return;
    }

    if (mode.type === 'scale') {
      const dist = Math.max(8, Math.hypot(sx - mode.cx, sy - mode.cy));
      const factor = dist / Math.max(8, mode.startDist);
      onUpdateLayerLive(mode.layerId, {
        scaleX: Math.max(0.15, Math.min(8, mode.baseScaleX * factor)),
        scaleY: Math.max(0.15, Math.min(8, mode.baseScaleY * factor))
      });
      return;
    }

    if (mode.type === 'wrap') {
      const dx = sx - mode.startClientX;
      const dy = sy - mode.startClientY;
      const projectedPx = dx * Math.cos(mode.rotationRad) + dy * Math.sin(mode.rotationRad);
      const deltaCanvas = projectedPx / (viewport.totalScale * Math.max(0.1, mode.scaleX));
      const nextWidth = Math.max(44, mode.baseWidth + deltaCanvas);
      const shiftCanvas = ((nextWidth - mode.baseWidth) * mode.scaleX) / 2;
      onUpdateLayerLive(mode.layerId, {
        width: nextWidth,
        x: mode.baseX + shiftCanvas * Math.cos(mode.rotationRad)
      });
      return;
    }

    if (mode.type === 'rotate') {
      const ang = (Math.atan2(sy - mode.cy, sx - mode.cx) * 180) / Math.PI;
      onUpdateLayerLive(mode.layerId, { rotation: mode.baseRotation + (ang - mode.startAngle) });
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearLongPress();
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    dragRef.current = { type: 'none' };
    setSnapGuides({ v: false, h: false });
  };

  const startHandleDrag = (
    e: React.PointerEvent,
    kind: 'scale' | 'wrap' | 'rotate'
  ) => {
    e.stopPropagation();
    clearLongPress();
    setContextMenu(null);
    if (!selectedScreenBox || selectedScreenBox.layer.isLocked) return;

    const { sx, sy } = clientToStage(e.clientX, e.clientY);
    const l = selectedScreenBox.layer;
    onCommitHistorySnapshot();

    if (kind === 'scale') {
      dragRef.current = {
        type: 'scale',
        layerId: l.id,
        cx: selectedScreenBox.cx,
        cy: selectedScreenBox.cy,
        startDist: Math.max(10, Math.hypot(sx - selectedScreenBox.cx, sy - selectedScreenBox.cy)),
        baseScaleX: l.scaleX,
        baseScaleY: l.scaleY
      };
    } else if (kind === 'wrap') {
      dragRef.current = {
        type: 'wrap',
        layerId: l.id,
        rotationRad: (l.rotation * Math.PI) / 180,
        scaleX: l.scaleX,
        startClientX: sx,
        startClientY: sy,
        baseWidth: l.width,
        baseX: l.x
      };
    } else {
      dragRef.current = {
        type: 'rotate',
        layerId: l.id,
        cx: selectedScreenBox.cx,
        cy: selectedScreenBox.cy,
        startAngle: (Math.atan2(sy - selectedScreenBox.cy, sx - selectedScreenBox.cx) * 180) / Math.PI,
        baseRotation: l.rotation
      };
    }
    stageRef.current?.setPointerCapture(e.pointerId);
  };

  return (
    <div
      ref={stageRef}
      className="canvas-stage"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      onWheel={(e) => {
        if (!zoomEnabled) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const nextZoom = Math.max(1, Math.min(8, zoom * factor));
        onZoomPanChange(nextZoom, nextZoom === 1 ? 0 : panX, nextZoom === 1 ? 0 : panY);
      }}
    >
      {/* Artboard canvas */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          left: viewport.originX,
          top: viewport.originY,
          width: viewport.drawnW,
          height: viewport.drawnH,
          boxShadow: '0 8px 34px rgba(0,0,0,0.65)',
          border: '1px solid #444444',
          pointerEvents: 'none'
        }}
      />

      {/* Crisp Android-style Grid overlay */}
      {isGridEnabled && (
        <div
          style={{
            position: 'absolute',
            left: viewport.originX,
            top: viewport.originY,
            width: viewport.drawnW,
            height: viewport.drawnH,
            pointerEvents: 'none',
            zIndex: 6,
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: `${viewport.drawnW / 3}px ${viewport.drawnH / 3}px`
          }}
        />
      )}

      {/* Magnet center snap guide lines */}
      {snapGuides.v && (
        <div
          style={{
            position: 'absolute',
            left: viewport.originX + viewport.drawnW / 2,
            top: viewport.originY,
            width: 1,
            height: viewport.drawnH,
            background: '#ffffff',
            opacity: 0.72,
            pointerEvents: 'none',
            zIndex: 8
          }}
        />
      )}
      {snapGuides.h && (
        <div
          style={{
            position: 'absolute',
            left: viewport.originX,
            top: viewport.originY + viewport.drawnH / 2,
            width: viewport.drawnW,
            height: 1,
            background: '#ffffff',
            opacity: 0.72,
            pointerEvents: 'none',
            zIndex: 8
          }}
        />
      )}

      {/* PixelLab-Style Selection Box (crisp thin stroke, NO left pill) */}
      {!zoomEnabled && selectedScreenBox && (
        <div
          style={{
            position: 'absolute',
            left: selectedScreenBox.cx - selectedScreenBox.w / 2,
            top: selectedScreenBox.cy - selectedScreenBox.h / 2,
            width: selectedScreenBox.w,
            height: selectedScreenBox.h,
            transform: `rotate(${selectedScreenBox.rotation}deg)`,
            transformOrigin: 'center center',
            border: selectedScreenBox.layer.isLocked ? '1.5px solid #f59e0b' : '1.4px solid #e0e0e0',
            boxShadow: '0 0 0 1px rgba(0,0,0,0.65)',
            pointerEvents: 'none',
            zIndex: 10
          }}
        >
          {!selectedScreenBox.layer.isLocked && (
            <>
              {/* Bottom-left hollow/clean white scale circle handle */}
              <div
                onPointerDown={(e) => startHandleDrag(e, 'scale')}
                title="Drag to scale"
                style={{
                  position: 'absolute',
                  left: -7.5,
                  bottom: -7.5,
                  width: 15,
                  height: 15,
                  borderRadius: '50%',
                  background: '#ffffff',
                  border: '2px solid rgba(0,0,0,0.75)',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.6)',
                  pointerEvents: 'auto',
                  touchAction: 'none',
                  cursor: 'nesw-resize'
                }}
              />

              {/* Right-middle pill width / wrap handle (NO left handle!) */}
              <div
                onPointerDown={(e) => startHandleDrag(e, 'wrap')}
                title="Drag width / wrap lines"
                style={{
                  position: 'absolute',
                  right: -4.5,
                  top: '50%',
                  marginTop: -10,
                  width: 7,
                  height: 20,
                  borderRadius: 4,
                  background: '#ffffff',
                  border: '1.5px solid rgba(0,0,0,0.78)',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.6)',
                  pointerEvents: 'auto',
                  touchAction: 'none',
                  cursor: 'ew-resize'
                }}
              />

              {/* Bottom-center curved rotate handle */}
              <div
                onPointerDown={(e) => startHandleDrag(e, 'rotate')}
                title="Drag to rotate"
                style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: -28,
                  marginLeft: -12,
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: '#262626',
                  border: '1.4px solid #e0e0e0',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                  pointerEvents: 'auto',
                  touchAction: 'none',
                  cursor: 'grab'
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 10a7.5 7.5 0 0 1 13.2-3.2" />
                  <polyline points="18.8 3.6 18.6 7.4 14.8 7.1" />
                </svg>
              </div>
            </>
          )}
        </div>
      )}

      {/* Minimal 3-Action Gemini-Style Long-Press Context Menu */}
      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="context-menu-btn"
            onClick={() => {
              onOpenTextEdit(contextMenu.layerId);
              setContextMenu(null);
            }}
          >
            <Pencil size={13} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="context-menu-btn"
            onClick={() => {
              onDuplicateLayer(contextMenu.layerId);
              setContextMenu(null);
            }}
          >
            <Copy size={13} />
            <span>Copy</span>
          </button>
          <button
            type="button"
            className="context-menu-btn danger"
            onClick={() => {
              onDeleteLayer(contextMenu.layerId);
              setContextMenu(null);
            }}
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );
}
