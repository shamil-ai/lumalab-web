import React, { useEffect, useRef, useState } from 'react';
import {
  TabCanvasBgIcon,
  TabEffectsIcon,
  TabPresetsIcon,
  TabShapesIcon,
  TabTextIcon
} from './LumaIcons';

export type AndroidBottomTab = 'presets' | 'text' | 'elements' | 'background' | 'effects';

export interface ToolTileSpec {
  id: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

interface LiquidBottomDockProps {
  activeTab: AndroidBottomTab;
  onSelectTab: (tab: AndroidBottomTab) => void;
  toolTiles: ToolTileSpec[];
  hideToolStrip?: boolean;
}

const TABS: { id: AndroidBottomTab; title: string }[] = [
  { id: 'presets', title: 'Presets' },
  { id: 'text', title: 'Text' },
  { id: 'elements', title: 'Elements' },
  { id: 'background', title: 'Background' },
  { id: 'effects', title: 'Effects' }
];

function buildDropletPathD(
  left: number,
  right: number,
  top: number,
  bottom: number,
  centerY: number,
  r: number,
  lean: number
): string {
  const k = 0.55228 * r;
  return [
    `M ${(left + r).toFixed(2)} ${top.toFixed(2)}`,
    `L ${(right - r).toFixed(2)} ${top.toFixed(2)}`,
    `C ${(right - r + k + lean * 0.28).toFixed(2)} ${top.toFixed(2)}, ${(right + lean * 0.36).toFixed(2)} ${(centerY - k).toFixed(2)}, ${(right + lean * 0.24).toFixed(2)} ${centerY.toFixed(2)}`,
    `C ${(right + lean * 0.36).toFixed(2)} ${(centerY + k).toFixed(2)}, ${(right - r + k - lean * 0.14).toFixed(2)} ${bottom.toFixed(2)}, ${(right - r).toFixed(2)} ${bottom.toFixed(2)}`,
    `L ${(left + r).toFixed(2)} ${bottom.toFixed(2)}`,
    `C ${(left + r - k - lean * 0.14).toFixed(2)} ${bottom.toFixed(2)}, ${(left + lean * 0.36).toFixed(2)} ${(centerY + k).toFixed(2)}, ${(left + lean * 0.24).toFixed(2)} ${centerY.toFixed(2)}`,
    `C ${(left + lean * 0.36).toFixed(2)} ${(centerY - k).toFixed(2)}, ${(left + r - k + lean * 0.28).toFixed(2)} ${top.toFixed(2)}, ${(left + r).toFixed(2)} ${top.toFixed(2)}`,
    'Z'
  ].join(' ');
}

export function LiquidBottomDock({
  activeTab,
  onSelectTab,
  toolTiles,
  hideToolStrip = false
}: LiquidBottomDockProps) {
  const activeIdx = Math.max(0, TABS.findIndex((t) => t.id === activeTab));
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackSize, setTrackSize] = useState({ width: 340, height: 50 });

  // Refs for 60fps spring physics without allocating React state objects per frame except render frame sync
  const physRef = useRef({
    pos: activeIdx,
    velIdx: 0,
    targetIdx: activeIdx,
    scrubbing: false,
    pressed: false,
    pressSquash: 0,
    pressVel: 0,
    impactAmp: 0,
    impactTime: 0,
    sloshDir: 0,
    hitCooldown: 0,
    smoothedVelPx: 0,
    prevVelPx: 0,
    lastTime: 0
  });

  const dragMetaRef = useRef<{ pointerId: number | null; startX: number; dragged: boolean; lastEmittedIdx: number }>({
    pointerId: null,
    startX: 0,
    dragged: false,
    lastEmittedIdx: activeIdx
  });

  const [frame, setFrame] = useState({
    pos: activeIdx,
    velPx: 0,
    sloshWobble: 0,
    sloshDir: 0,
    pressSquash: 0
  });

  useEffect(() => {
    physRef.current.targetIdx = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => {
      setTrackSize({
        width: Math.max(200, el.clientWidth),
        height: Math.max(40, el.clientHeight)
      });
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Continuous 60fps spring + outer-contour liquid slosh & touch squash RAF loop (NO inner ripple)
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      const p = physRef.current;
      const dt = p.lastTime ? Math.min(0.04, Math.max(0.002, (now - p.lastTime) / 1000)) : 0.016;
      p.lastTime = now;
      if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);

      const tabW = Math.max(36, trackSize.width / TABS.length);
      const prevPos = p.pos;

      if (!p.scrubbing) {
        // Underdamped spring solver toward target tab index
        const stiffness = 310;
        const damping = 15.2;
        const force = (p.targetIdx - p.pos) * stiffness;
        const accel = force - p.velIdx * damping;
        p.velIdx += accel * dt;
        p.pos += p.velIdx * dt;
      }

      // Tactile water-drop touch-down squash & elastic rebound spring
      const pressTarget = p.pressed ? 1 : 0;
      const pressStiffness = p.pressed ? 620 : 360;
      const pressDamping = p.pressed ? 24 : 15;
      p.pressVel += ((pressTarget - p.pressSquash) * pressStiffness - p.pressVel * pressDamping) * dt;
      p.pressSquash += p.pressVel * dt;

      const rawVelPx = ((p.pos - prevPos) * tabW) / dt;
      p.smoothedVelPx = p.prevVelPx * 0.45 + rawVelPx * 0.55;
      const accelPx = (p.smoothedVelPx - p.prevVelPx) / dt;

      const atLeftCorner = p.pos <= 0.04 && p.smoothedVelPx < -45;
      const atRightCorner = p.pos >= TABS.length - 1 - 0.04 && p.smoothedVelPx > 45;

      if ((atLeftCorner || atRightCorner) && p.hitCooldown <= 0) {
        p.impactAmp = Math.min(0.54, Math.max(0.24, Math.abs(p.smoothedVelPx) * 0.0012));
        p.sloshDir = atRightCorner ? 1 : -1;
        p.impactTime = 0;
        p.hitCooldown = 0.14;
      } else if (
        Math.abs(p.smoothedVelPx) > 65 &&
        Math.abs(accelPx) > 850 &&
        Math.sign(accelPx) !== Math.sign(p.smoothedVelPx)
      ) {
        p.impactAmp = Math.min(0.46, p.impactAmp + Math.min(0.34, Math.abs(p.smoothedVelPx) * 0.00075));
        p.sloshDir = Math.sign(p.smoothedVelPx);
        p.impactTime = 0;
      } else if (Math.abs(p.prevVelPx) > 85 && Math.abs(p.smoothedVelPx) < 35 && p.impactAmp < 0.08) {
        p.impactAmp = 0.28;
        p.sloshDir = Math.sign(p.prevVelPx);
        p.impactTime = 0;
      }

      p.prevVelPx = p.smoothedVelPx;

      let sloshWobble = 0;
      if (p.impactAmp > 0.005) {
        p.impactTime += dt;
        const decay = Math.exp(-6.8 * p.impactTime);
        sloshWobble = p.impactAmp * Math.sin(p.impactTime * 25) * decay;
        if (decay < 0.015) {
          p.impactAmp = 0;
          sloshWobble = 0;
        }
      }

      const moving =
        Math.abs(p.pos - p.targetIdx) > 0.001 ||
        Math.abs(p.velIdx) > 0.002 ||
        Math.abs(p.pressSquash - pressTarget) > 0.002 ||
        Math.abs(p.pressVel) > 0.005 ||
        p.impactAmp > 0.005 ||
        p.scrubbing;

      if (moving) {
        setFrame({
          pos: p.pos,
          velPx: p.smoothedVelPx,
          sloshWobble,
          sloshDir: p.sloshDir,
          pressSquash: p.pressSquash
        });
      } else if (Math.abs(frame.pos - p.targetIdx) > 0.001 || Math.abs(frame.pressSquash) > 0.002) {
        p.pos = p.targetIdx;
        p.velIdx = 0;
        p.pressSquash = 0;
        p.pressVel = 0;
        setFrame({
          pos: p.targetIdx,
          velPx: 0,
          sloshWobble: 0,
          sloshDir: 0,
          pressSquash: 0
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [trackSize.width, frame.pos, frame.pressSquash]);

  const idxFromClientX = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return activeIdx;
    const relX = clientX - rect.left;
    const tabW = rect.width / TABS.length;
    return Math.max(0, Math.min(TABS.length - 1, Math.floor(relX / tabW)));
  };

  const triggerTick = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(6);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      dragged: false,
      lastEmittedIdx: activeIdx
    };
    physRef.current.pressed = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragMetaRef.current.pointerId !== e.pointerId) return;
    const dx = Math.abs(e.clientX - dragMetaRef.current.startX);
    if (dragMetaRef.current.dragged || dx > 2) {
      dragMetaRef.current.dragged = true;
      physRef.current.scrubbing = true;
      const rect = trackRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const tabW = rect.width / TABS.length;
        const rawIdx = (e.clientX - rect.left) / tabW - 0.5;
        const maxI = TABS.length - 1;
        // Elastic rubber-band squish at left/right capsule corners
        const bounded =
          rawIdx < 0
            ? Math.max(-0.24, rawIdx * 0.36)
            : rawIdx > maxI
            ? maxI + Math.min(0.24, (rawIdx - maxI) * 0.36)
            : rawIdx;
        const prev = physRef.current.pos;
        physRef.current.pos = bounded;
        physRef.current.velIdx = (bounded - prev) * 35;
      }
      const nextIdx = idxFromClientX(e.clientX);
      if (nextIdx !== dragMetaRef.current.lastEmittedIdx) {
        dragMetaRef.current.lastEmittedIdx = nextIdx;
        triggerTick();
        onSelectTab(TABS[nextIdx].id);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragMetaRef.current.pointerId !== e.pointerId) return;
    if (!dragMetaRef.current.dragged) {
      const tappedIdx = idxFromClientX(e.clientX);
      if (tappedIdx !== dragMetaRef.current.lastEmittedIdx) {
        triggerTick();
        onSelectTab(TABS[tappedIdx].id);
      }
    }
    dragMetaRef.current.pointerId = null;
    physRef.current.scrubbing = false;
    physRef.current.pressed = false;
  };

  // Compute pure water-droplet outer contour geometry (touch press squash + velocity stretch + corner slosh)
  const w = trackSize.width;
  const h = trackSize.height;
  const tabW = w / TABS.length;
  const curCenterX = (frame.pos + 0.5) * tabW;
  const centerY = h / 2;
  const cornerOver = Math.max(0, -frame.pos, frame.pos - (TABS.length - 1));
  const transitStretch = Math.min(0.42, Math.abs(frame.velPx) * 0.00044);
  const impactSquash = -Math.abs(frame.sloshWobble) * 0.28 - cornerOver * 0.55;
  const baseStretchX = Math.max(0.76, Math.min(1.44, 1 + transitStretch + impactSquash));
  const stretchX = Math.max(0.76, Math.min(1.48, baseStretchX + frame.pressSquash * 0.08));
  const squashY = Math.max(0.72, Math.min(1.18, (1 / Math.sqrt(baseStretchX)) * (1 - frame.pressSquash * 0.11)));

  const basePillW = Math.max(48, tabW * 0.90);
  const basePillH = Math.max(34, h * 0.86);
  const pillW = basePillW * stretchX;
  const pillH = Math.min(h * 0.96, basePillH * squashY);

  const lean =
    Math.max(-9, Math.min(9, frame.velPx * 0.0072)) +
    frame.sloshWobble * 13 * (frame.sloshDir === 0 ? 1 : frame.sloshDir);

  const left = Math.max(2, curCenterX - pillW / 2);
  const right = Math.min(w - 2, curCenterX + pillW / 2);
  const top = centerY - pillH / 2;
  const bottom = centerY + pillH / 2;
  const r = Math.min(pillH / 2, (right - left) * 0.48);

  const dropletD = buildDropletPathD(left, right, top, bottom, centerY, r, lean);
  const glintY = top + 2.2;
  const glintLeft = left + r * 0.72;
  const glintRight = right - (right - left) * 0.16 - r * 0.55;
  const glintMid = (left + right) * 0.42;
  const highlightD = `M ${glintLeft.toFixed(1)} ${(glintY + 1.4).toFixed(1)} Q ${glintMid.toFixed(1)} ${(glintY - 0.5).toFixed(1)} ${Math.max(glintLeft + 4, glintRight).toFixed(1)} ${(glintY + 1.0).toFixed(1)}`;

  return (
    <footer className="android-bottom-dock">
      {!hideToolStrip && (
        <>
          <div className="flat-h-divider" />
          {/* Horizontal Scrollable Dark Rounded-Square Tool Tile Strip */}
          <div className="tool-strip-scroll">
            {toolTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                className={`tool-tile-btn ${tile.active ? 'active' : ''}`}
                onClick={tile.onClick}
              >
                <div className="tool-tile-box">{tile.icon}</div>
                <span className="tool-tile-label">{tile.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="flat-h-divider" />

      {/* Floating 5-Tab Dark Glass Dock With Liquid Water-Droplet Physics */}
      <div className="liquid-dock-outer">
        <div
          ref={trackRef}
          className="liquid-dock-track"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* SVG Water-Droplet Glass Layer */}
          <svg
            width={w}
            height={h}
            viewBox={`0 0 ${w} ${h}`}
            className="liquid-droplet-svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="lumaDropFill" x1="0" y1={top} x2="0" y2={bottom} gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#3a3a3a" stopOpacity="0.66" />
                <stop offset="50%" stopColor="#242424" stopOpacity="0.56" />
                <stop offset="100%" stopColor="#303030" stopOpacity="0.64" />
              </linearGradient>
              <radialGradient
                id="lumaDropCaustic"
                cx={(left + right) * 0.5}
                cy={bottom - pillH * 0.24}
                r={Math.max(16, pillW * 0.55)}
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.11" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="lumaDropGlint" x1={glintLeft} y1={glintY} x2={glintRight} y2={glintY} gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
                <stop offset="55%" stopColor="#ffffff" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="lumaDropRim" x1="0" y1={top} x2="0" y2={bottom} gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
                <stop offset="50%" stopColor="#ffffff" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.26" />
              </linearGradient>
            </defs>

            {/* Crystal-clear translucent liquid lens body (zero inner ripple) */}
            <path d={dropletD} fill="url(#lumaDropFill)" />
            {/* Soft lower internal water depth */}
            <path d={dropletD} fill="url(#lumaDropCaustic)" />

            {/* Subtle static top-left specular surface water glint arc */}
            <path
              d={highlightD}
              fill="none"
              stroke="url(#lumaDropGlint)"
              strokeWidth="1.45"
              strokeLinecap="round"
            />

            {/* Delicate outer meniscus refraction rim */}
            <path d={dropletD} fill="none" stroke="url(#lumaDropRim)" strokeWidth="1.0" />
          </svg>

          {/* 5 Icon-Only Tab Buttons */}
          <div className="liquid-dock-icons">
            {TABS.map((t, idx) => {
              const focus = Math.max(0, Math.min(1, 1 - Math.abs(frame.pos - idx)));
              const scale = 1 + 0.14 * focus;
              const isSelected = t.id === activeTab;
              const tint = isSelected ? '#ffffff' : '#808080';
              return (
                <button
                  key={t.id}
                  type="button"
                  className="liquid-tab-btn"
                  title={t.title}
                  aria-label={t.title}
                >
                  <span style={{ transform: `scale(${scale.toFixed(3)})`, display: 'inline-flex' }}>
                    {t.id === 'presets' && <TabPresetsIcon size={20} color={tint} />}
                    {t.id === 'text' && <TabTextIcon size={20} color={tint} />}
                    {t.id === 'elements' && <TabShapesIcon size={20} color={tint} />}
                    {t.id === 'background' && <TabCanvasBgIcon size={20} color={tint} />}
                    {t.id === 'effects' && <TabEffectsIcon size={20} color={tint} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
