import {
  CanvasBackground,
  CanvasLayer,
  GradientConfig,
  ImageLayer,
  ProjectDocument,
  ShapeLayer,
  TextLayer
} from '../types/editor';

export function isLowMemoryOrIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return isIos || (typeof devMem === 'number' && devMem <= 3);
}

export function clampRenderDimensions(w: number, h: number, maxEdge: number): { width: number; height: number; scale: number } {
  const safeW = Math.max(1, Math.round(w));
  const safeH = Math.max(1, Math.round(h));
  const longest = Math.max(safeW, safeH);
  if (longest <= maxEdge) return { width: safeW, height: safeH, scale: 1 };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
    scale
  };
}

export function hexToArgbInt(hex: string, alpha = 1): number {
  const clean = hex.replace('#', '').trim();
  let r = 255;
  let g = 255;
  let b = 255;
  let a = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
  if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16) || 0;
    g = parseInt(clean.slice(2, 4), 16) || 0;
    b = parseInt(clean.slice(4, 6), 16) || 0;
  } else if (clean.length === 8) {
    a = parseInt(clean.slice(0, 2), 16) || 255;
    r = parseInt(clean.slice(2, 4), 16) || 0;
    g = parseInt(clean.slice(4, 6), 16) || 0;
    b = parseInt(clean.slice(6, 8), 16) || 0;
  }
  return ((a & 0xff) << 24) | ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
}

export function argbIntToHex(argb: number): string {
  const r = (argb >> 16) & 0xff;
  const g = (argb >> 8) & 0xff;
  const b = argb & 0xff;
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function detectIsRtl(text: string, mode: 'auto' | 'ltr' | 'rtl'): boolean {
  if (mode === 'rtl') return true;
  if (mode === 'ltr') return false;
  return /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/.test(text);
}

function measureTrackedWidth(ctx: CanvasRenderingContext2D, text: string, letterSpacing: number): number {
  if (!text) return 0;
  const base = ctx.measureText(text).width;
  if (!letterSpacing) return base;
  const chars = Array.from(text);
  return base + Math.max(0, chars.length - 1) * letterSpacing;
}

export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  maxWidthPx: number
): string[] {
  const safeMax = Math.max(layer.fontSize * 0.65, maxWidthPx);
  const weight = layer.isBold ? '700' : '400';
  const style = layer.isItalic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${layer.fontSize}px ${layer.fontFamily}`;

  const paragraphs = (layer.text || ' ').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.length === 0) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';

    const pushCharWrapped = (word: string) => {
      const units = Array.from(word);
      let chunk = '';
      for (const ch of units) {
        const next = chunk + ch;
        if (chunk && measureTrackedWidth(ctx, next, layer.letterSpacing) > safeMax) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk = next;
        }
      }
      if (chunk) current = chunk;
    };

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = current ? `${current} ${word}` : word;
      if (measureTrackedWidth(ctx, candidate, layer.letterSpacing) <= safeMax) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        if (measureTrackedWidth(ctx, word, layer.letterSpacing) > safeMax) {
          pushCharWrapped(word);
        } else {
          current = word;
        }
      }
    }
    if (current || para === '') lines.push(current);
  }
  return lines.length > 0 ? lines : [' '];
}

export function computeLayerLocalBounds(
  layer: CanvasLayer,
  ctx: CanvasRenderingContext2D
): { width: number; height: number; lines?: string[]; lineHeightPx?: number } {
  if (layer.type !== 'text') {
    return { width: Math.max(20, layer.width), height: Math.max(20, layer.height) };
  }
  const padX = Math.max(0, layer.paddingX ?? 0);
  const boxW = Math.max(40, layer.width + padX * 2);
  const lines = wrapTextLines(ctx, layer, Math.max(32, layer.width - 12));
  const lineH = Math.max(12, layer.fontSize * (layer.lineHeight || 1.25));
  const totalH = Math.max(lineH + 10, lines.length * lineH + 12);
  return { width: boxW, height: totalH, lines, lineHeightPx: lineH };
}

function createCanvasGradient(
  ctx: CanvasRenderingContext2D,
  grad: GradientConfig,
  x: number,
  y: number,
  w: number,
  h: number
): CanvasGradient {
  if (grad.type === 'RADIAL') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.max(w, h) * 0.6;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
    g.addColorStop(0, grad.startColor);
    g.addColorStop(1, grad.endColor);
    return g;
  }
  const rad = ((grad.angleDegrees || 0) * Math.PI) / 180;
  const dx = Math.cos(rad) * (w / 2);
  const dy = Math.sin(rad) * (h / 2);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  g.addColorStop(0, grad.startColor);
  g.addColorStop(1, grad.endColor);
  return g;
}

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTrackedTextLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  letterSpacing: number,
  isStroke: boolean
) {
  if (!letterSpacing || Math.abs(letterSpacing) < 0.05) {
    if (isStroke) ctx.strokeText(line, x, y);
    else ctx.fillText(line, x, y);
    return;
  }
  const totalW = measureTrackedWidth(ctx, line, letterSpacing);
  let cursorX = x;
  if (ctx.textAlign === 'center') cursorX = x - totalW / 2;
  else if (ctx.textAlign === 'right') cursorX = x - totalW;

  const savedAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of Array.from(line)) {
    if (isStroke) ctx.strokeText(ch, cursorX, y);
    else ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + letterSpacing;
  }
  ctx.textAlign = savedAlign;
}

function renderBackground(
  ctx: CanvasRenderingContext2D,
  bg: CanvasBackground,
  w: number,
  h: number,
  imageCache: Map<string, HTMLImageElement>,
  showCheckerboardForTransparent: boolean
) {
  ctx.clearRect(0, 0, w, h);
  if (bg.type === 'transparent') {
    if (showCheckerboardForTransparent) {
      const tile = 24;
      for (let yy = 0; yy < h; yy += tile) {
        for (let xx = 0; xx < w; xx += tile) {
          ctx.fillStyle = ((xx / tile + yy / tile) % 2 === 0) ? '#2b2b2b' : '#202020';
          ctx.fillRect(xx, yy, tile, tile);
        }
      }
    }
    return;
  }
  if (bg.type === 'solid') {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (bg.type === 'gradient') {
    ctx.fillStyle = createCanvasGradient(ctx, bg.gradient, 0, 0, w, h);
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (bg.type === 'image') {
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, 0, w, h);
    const img = imageCache.get(bg.imageDataUrl);
    if (img && img.complete && img.naturalWidth > 0) {
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
  }
}

function createTexturePatternFill(
  ctx: CanvasRenderingContext2D,
  textureUrl: string | null | undefined,
  textureScale: number | undefined,
  imageCache: Map<string, HTMLImageElement>
): CanvasPattern | null {
  if (!textureUrl) return null;
  const img = imageCache.get(textureUrl);
  if (!img || !img.complete || img.naturalWidth <= 0) return null;
  const pat = ctx.createPattern(img, 'repeat');
  if (!pat) return null;
  const s = Math.max(0.2, Math.min(4, textureScale ?? 1));
  if (typeof DOMMatrix !== 'undefined' && 'setTransform' in pat) {
    pat.setTransform(new DOMMatrix().scale(s, s));
  }
  return pat;
}

function drawShapeLayer(
  ctx: CanvasRenderingContext2D,
  layer: ShapeLayer,
  imageCache: Map<string, HTMLImageElement>
) {
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  const texPat = createTexturePatternFill(ctx, layer.textureDataUrl, layer.textureScale, imageCache);
  const fill: string | CanvasGradient | CanvasPattern = texPat
    ? texPat
    : layer.fillGradient
    ? createCanvasGradient(ctx, layer.fillGradient, -hw, -hh, layer.width, layer.height)
    : layer.fillColor;

  ctx.fillStyle = fill;
  ctx.strokeStyle = layer.strokeColor;
  ctx.lineWidth = layer.strokeWidth;

  if (layer.shapeKind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, hw), Math.max(2, hh), 0, 0, Math.PI * 2);
    ctx.fill();
    if (layer.strokeWidth > 0) ctx.stroke();
    return;
  }
  if (layer.shapeKind === 'line') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw, 0);
    ctx.strokeStyle = layer.fillColor;
    ctx.lineWidth = Math.max(4, layer.strokeWidth || 8);
    ctx.lineCap = 'round';
    ctx.stroke();
    return;
  }
  if (layer.shapeKind === 'badge') {
    const spikes = 16;
    const outerR = Math.min(hw, hh);
    const innerR = outerR * 0.82;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const rad = (i * Math.PI) / spikes;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(rad) * r;
      const py = Math.sin(rad) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (layer.strokeWidth > 0) ctx.stroke();
    return;
  }
  const rad = layer.shapeKind === 'rect' ? 0 : layer.cornerRadius;
  drawRoundedRectPath(ctx, -hw, -hh, layer.width, layer.height, rad);
  ctx.fill();
  if (layer.strokeWidth > 0) ctx.stroke();
}

function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: ImageLayer,
  imageCache: Map<string, HTMLImageElement>
) {
  const img = imageCache.get(layer.imageDataUrl);
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  ctx.save();
  drawRoundedRectPath(ctx, -hw, -hh, layer.width, layer.height, layer.cornerRadius);
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const b = 100 + layer.brightness;
    const c = 100 + layer.contrast;
    const s = 100 + layer.saturation;
    if ('filter' in ctx) {
      ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
    }
    if (layer.shadowBlur && layer.shadowBlur > 0) {
      ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = layer.shadowBlur;
    }
    const sx = Math.max(0, Math.min(0.95, layer.cropX)) * img.naturalWidth;
    const sy = Math.max(0, Math.min(0.95, layer.cropY)) * img.naturalHeight;
    const sw = Math.max(1, Math.min(1 - layer.cropX, layer.cropW) * img.naturalWidth);
    const sh = Math.max(1, Math.min(1 - layer.cropY, layer.cropH) * img.naturalHeight);
    ctx.drawImage(img, sx, sy, sw, sh, -hw, -hh, layer.width, layer.height);
    ctx.filter = 'none';
    if (layer.tintColor && (layer.tintAlpha ?? 0) > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.tintAlpha ?? 0.5));
      ctx.fillStyle = layer.tintColor;
      ctx.fillRect(-hw, -hh, layer.width, layer.height);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#333333';
    ctx.fillRect(-hw, -hh, layer.width, layer.height);
  }
  ctx.restore();
  if (layer.borderWidth && layer.borderWidth > 0) {
    ctx.save();
    drawRoundedRectPath(ctx, -hw, -hh, layer.width, layer.height, layer.cornerRadius);
    ctx.strokeStyle = layer.borderColor || '#ffffff';
    ctx.lineWidth = layer.borderWidth;
    ctx.stroke();
    ctx.restore();
  }
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  curveAngleDeg: number,
  fontSize: number,
  letterSpacing: number,
  fillStyle: string | CanvasGradient | CanvasPattern,
  strokeWidth: number,
  strokeColor: string
) {
  const chars = Array.from(text.replace(/\n+/g, ' '));
  if (chars.length === 0) return;
  const totalW = measureTrackedWidth(ctx, chars.join(''), letterSpacing);
  const totalRad = (Math.max(-320, Math.min(320, curveAngleDeg)) * Math.PI) / 180;
  if (Math.abs(totalRad) < 0.04) return;
  const radius = Math.max(fontSize * 1.4, Math.abs(totalW / totalRad));
  const dir = totalRad > 0 ? 1 : -1;
  let angle = -totalRad / 2;

  for (const ch of chars) {
    const cw = ctx.measureText(ch).width + letterSpacing;
    const step = (cw / Math.max(1, totalW)) * totalRad;
    const midAngle = angle + step / 2;
    ctx.save();
    ctx.translate(Math.sin(midAngle) * radius, dir * (radius - Math.cos(midAngle) * radius));
    ctx.rotate(midAngle * dir);
    if (strokeWidth > 0) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = 'round';
      ctx.strokeText(ch, 0, 0);
    }
    ctx.fillStyle = fillStyle;
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    angle += step;
  }
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  imageCache: Map<string, HTMLImageElement>
) {
  const bounds = computeLayerLocalBounds(layer, ctx);
  const lines = bounds.lines || [layer.text];
  const lineH = bounds.lineHeightPx || layer.fontSize * 1.25;
  const hw = bounds.width / 2;
  const hh = bounds.height / 2;

  if (layer.bgEnabled) {
    const pad = layer.bgPadding ?? 14;
    drawRoundedRectPath(ctx, -hw - pad, -hh - pad * 0.6, bounds.width + pad * 2, bounds.height + pad * 1.2, layer.bgRadius ?? 14);
    ctx.fillStyle = layer.bgColor || 'rgba(0,0,0,0.65)';
    ctx.fill();
  }

  const weight = layer.isBold ? '700' : '400';
  const style = layer.isItalic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${layer.fontSize}px ${layer.fontFamily}`;
  ctx.textBaseline = 'middle';

  const isRtl = detectIsRtl(layer.text, layer.direction);
  if ('direction' in ctx) {
    (ctx as CanvasRenderingContext2D & { direction: string }).direction = isRtl ? 'rtl' : 'ltr';
  }

  let anchorX = 0;
  if (layer.align === 'left') {
    ctx.textAlign = isRtl ? 'right' : 'left';
    anchorX = isRtl ? hw - 6 : -hw + 6;
  } else if (layer.align === 'right') {
    ctx.textAlign = isRtl ? 'left' : 'right';
    anchorX = isRtl ? -hw + 6 : hw - 6;
  } else {
    ctx.textAlign = 'center';
    anchorX = 0;
  }

  const startY = -((lines.length - 1) * lineH) / 2;
  const texPat = createTexturePatternFill(ctx, layer.textureDataUrl, layer.textureScale, imageCache);
  const fillStyle: string | CanvasGradient | CanvasPattern = texPat
    ? texPat
    : layer.gradient
    ? createCanvasGradient(ctx, layer.gradient, -hw, -hh, bounds.width, bounds.height)
    : layer.color;

  if ((layer.curveAngle ?? 0) !== 0 && Math.abs(layer.curveAngle ?? 0) >= 3) {
    ctx.textAlign = 'center';
    if (layer.shadowBlur > 0) {
      ctx.shadowColor = layer.shadowColor;
      ctx.shadowBlur = layer.shadowBlur;
      ctx.shadowOffsetX = layer.shadowOffsetX;
      ctx.shadowOffsetY = layer.shadowOffsetY;
    }
    drawCurvedText(ctx, layer.text, layer.curveAngle!, layer.fontSize, layer.letterSpacing, fillStyle, layer.strokeWidth, layer.strokeColor);
    return;
  }

  // 3D stepped extrusion layers underneath
  const depth3d = Math.max(0, Math.min(28, Math.round(layer.depth3d ?? 0)));
  if (depth3d > 0) {
    ctx.save();
    ctx.fillStyle = layer.depth3dColor || '#383838';
    for (let d = depth3d; d >= 1; d--) {
      for (let i = 0; i < lines.length; i++) {
        drawTrackedTextLine(ctx, lines[i], anchorX + d * 0.7, startY + i * lineH + d * 0.9, layer.letterSpacing, false);
      }
    }
    ctx.restore();
  }

  if (layer.shadowBlur > 0 || layer.shadowOffsetX !== 0 || layer.shadowOffsetY !== 0) {
    ctx.shadowColor = layer.shadowColor;
    ctx.shadowBlur = layer.shadowBlur;
    ctx.shadowOffsetX = layer.shadowOffsetX;
    ctx.shadowOffsetY = layer.shadowOffsetY;
  } else if ((layer.innerShadowBlur ?? 0) > 0) {
    ctx.shadowColor = layer.innerShadowColor || 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = layer.innerShadowBlur!;
  }

  for (let i = 0; i < lines.length; i++) {
    const yy = startY + i * lineH;
    if (layer.strokeWidth > 0) {
      ctx.strokeStyle = layer.strokeColor;
      ctx.lineWidth = layer.strokeWidth;
      ctx.lineJoin = 'round';
      drawTrackedTextLine(ctx, lines[i], anchorX, yy, layer.letterSpacing, true);
    }
    ctx.fillStyle = fillStyle;
    drawTrackedTextLine(ctx, lines[i], anchorX, yy, layer.letterSpacing, false);
  }

  // Soft downward reflection pass
  if ((layer.reflectionAlpha ?? 0) > 0.02) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.globalAlpha *= Math.min(0.75, layer.reflectionAlpha!);
    ctx.translate(0, bounds.height * 0.92);
    ctx.scale(1, -0.78);
    ctx.fillStyle = fillStyle;
    for (let i = 0; i < lines.length; i++) {
      drawTrackedTextLine(ctx, lines[i], anchorX, startY + i * lineH, layer.letterSpacing, false);
    }
    ctx.restore();
  }
}

function drawGlobalEffects(ctx: CanvasRenderingContext2D, doc: ProjectDocument) {
  const fx = doc.globalEffects;
  if (!fx) return;
  const w = doc.canvasWidth;
  const h = doc.canvasHeight;

  if (fx.vignette > 0.01) {
    const rad = Math.max(w, h) * 0.72;
    const grad = ctx.createRadialGradient(w / 2, h / 2, rad * 0.3, w / 2, h / 2, rad);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, fx.vignette * 0.85)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (fx.stripes > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.45, fx.stripes * 0.35)})`;
    const step = 18;
    for (let y = 0; y < h; y += step) {
      ctx.fillRect(0, y, w, 4);
    }
    ctx.restore();
  }

  if (fx.noise > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.22, fx.noise * 0.16)})`;
    const count = Math.min(900, Math.round(fx.noise * 800));
    for (let i = 0; i < count; i++) {
      const rx = ((i * 7919) % 1000) * (w / 1000);
      const ry = ((i * 6271) % 1000) * (h / 1000);
      ctx.fillRect(rx, ry, 2, 2);
    }
    ctx.restore();
  }
}

export function renderProjectToCanvas(
  ctx: CanvasRenderingContext2D,
  doc: ProjectDocument,
  imageCache: Map<string, HTMLImageElement>,
  showCheckerboardForTransparent = false
) {
  const fx = doc.globalEffects;
  const hasGlobalFilter =
    fx && (fx.brightness !== 0 || fx.contrast !== 0 || fx.hue !== 0 || fx.saturation !== 0);

  ctx.save();
  if (hasGlobalFilter && 'filter' in ctx) {
    ctx.filter = `brightness(${100 + fx!.brightness}%) contrast(${100 + fx!.contrast}%) hue-rotate(${fx!.hue}deg) saturate(${100 + fx!.saturation}%)`;
  }
  renderBackground(ctx, doc.background, doc.canvasWidth, doc.canvasHeight, imageCache, showCheckerboardForTransparent);
  for (const layer of doc.layers) {
    if (!layer.isVisible) continue;
    ctx.save();
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    const tiltCos = Math.cos(((layer.rotate3dY ?? 0) * Math.PI) / 180);
    ctx.scale(layer.scaleX * Math.max(0.2, tiltCos), layer.scaleY);
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    if (layer.blendMode) ctx.globalCompositeOperation = layer.blendMode;

    if (layer.maskCircle) {
      const bounds = computeLayerLocalBounds(layer, ctx);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(12, bounds.width / 2), Math.max(12, bounds.height / 2), 0, 0, Math.PI * 2);
      ctx.clip();
    }

    if (layer.type === 'shape') drawShapeLayer(ctx, layer, imageCache);
    else if (layer.type === 'image') drawImageLayer(ctx, layer, imageCache);
    else drawTextLayer(ctx, layer, imageCache);

    ctx.restore();
  }
  ctx.filter = 'none';
  drawGlobalEffects(ctx, doc);
  ctx.restore();
}

export async function preloadProjectImages(
  doc: ProjectDocument,
  imageCache: Map<string, HTMLImageElement>
): Promise<void> {
  const urls = new Set<string>();
  if (doc.background.type === 'image' && doc.background.imageDataUrl) {
    urls.add(doc.background.imageDataUrl);
  }
  for (const l of doc.layers) {
    if (l.type === 'image' && l.imageDataUrl) urls.add(l.imageDataUrl);
    if ((l.type === 'text' || l.type === 'shape') && l.textureDataUrl) urls.add(l.textureDataUrl);
  }
  const tasks: Promise<void>[] = [];
  urls.forEach((url) => {
    const existing = imageCache.get(url);
    if (existing && existing.complete) return;
    tasks.push(
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          imageCache.set(url, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = url;
      })
    );
  });
  if (tasks.length > 0) await Promise.all(tasks);
}

export async function downsampleImageFileToDataUrl(file: File, maxEdge: number): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file'));
    el.src = rawUrl;
  });
  const dims = clampRenderDimensions(img.naturalWidth || 1, img.naturalHeight || 1, maxEdge);
  if (dims.scale >= 1 && rawUrl.length < 1_500_000) return rawUrl;
  const c = document.createElement('canvas');
  c.width = dims.width;
  c.height = dims.height;
  const ctx = c.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, dims.width, dims.height);
  return c.toDataURL('image/png');
}
