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
  const depthPad = Math.max(0, layer.depth3d ?? 0) * 1.4;
  const strokePad = Math.max(0, layer.strokeWidth || 0) * 0.6;
  const boxW = Math.max(40, layer.width + padX * 2 + depthPad + strokePad);
  const lines = wrapTextLines(ctx, layer, Math.max(32, layer.width - 12));
  const lineH = Math.max(12, layer.fontSize * (layer.lineHeight || 1.25));
  const totalH = Math.max(lineH + 10, lines.length * lineH + 12 + depthPad + strokePad);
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
  wordSpacing: number,
  isStroke: boolean
) {
  if ((!letterSpacing || Math.abs(letterSpacing) < 0.05) && (!wordSpacing || Math.abs(wordSpacing) < 0.05)) {
    if (isStroke) ctx.strokeText(line, x, y);
    else ctx.fillText(line, x, y);
    return;
  }
  const chars = Array.from(line);
  const totalW =
    ctx.measureText(line).width +
    Math.max(0, chars.length - 1) * letterSpacing +
    chars.filter((c) => c === ' ').length * wordSpacing;
  let cursorX = x;
  if (ctx.textAlign === 'center') cursorX = x - totalW / 2;
  else if (ctx.textAlign === 'right') cursorX = x - totalW;

  const savedAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    if (isStroke) ctx.strokeText(ch, cursorX, y);
    else ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + letterSpacing + (ch === ' ' ? wordSpacing : 0);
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

function buildPolygonPoints(sides: number, rx: number, ry: number, offsetAngle = -Math.PI / 2): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < sides; i++) {
    const a = offsetAngle + (i * 2 * Math.PI) / sides;
    pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
  }
  return pts;
}

function drawShapePath(ctx: CanvasRenderingContext2D, layer: ShapeLayer) {
  const hw = layer.width / 2;
  const hh = layer.height / 2;
  ctx.beginPath();
  switch (layer.shapeKind) {
    case 'circle':
      ctx.ellipse(0, 0, Math.max(2, hw), Math.max(2, hh), 0, 0, Math.PI * 2);
      return;
    case 'triangle': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, hh);
      ctx.lineTo(-hw, hh);
      ctx.closePath();
      return;
    }
    case 'diamond': {
      ctx.moveTo(0, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();
      return;
    }
    case 'polygon': {
      const pts = buildPolygonPoints(6, hw, hh);
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      return;
    }
    case 'star': {
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / spikes;
        const rx = i % 2 === 0 ? hw : hw * 0.44;
        const ry = i % 2 === 0 ? hh : hh * 0.44;
        if (i === 0) ctx.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
        else ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
      }
      ctx.closePath();
      return;
    }
    case 'heart': {
      ctx.moveTo(0, hh * 0.85);
      ctx.bezierCurveTo(-hw * 1.15, hh * 0.15, -hw * 0.95, -hh * 0.95, 0, -hh * 0.35);
      ctx.bezierCurveTo(hw * 0.95, -hh * 0.95, hw * 1.15, hh * 0.15, 0, hh * 0.85);
      ctx.closePath();
      return;
    }
    case 'arrow': {
      const shaftH = hh * 0.38;
      const headX = hw * 0.28;
      ctx.moveTo(-hw, -shaftH);
      ctx.lineTo(headX, -shaftH);
      ctx.lineTo(headX, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(headX, hh);
      ctx.lineTo(headX, shaftH);
      ctx.lineTo(-hw, shaftH);
      ctx.closePath();
      return;
    }
    case 'arch': {
      ctx.moveTo(-hw, hh);
      ctx.lineTo(-hw, -hh * 0.1);
      ctx.arc(0, -hh * 0.1, hw, Math.PI, 0, false);
      ctx.lineTo(hw, hh);
      ctx.closePath();
      return;
    }
    case 'badge': {
      const spikes = 16;
      const outerR = Math.min(hw, hh);
      const innerR = outerR * 0.82;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = (i * Math.PI) / spikes;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = Math.cos(rad) * r;
        const py = Math.sin(rad) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    default: {
      const rad = layer.shapeKind === 'rect' ? 0 : layer.cornerRadius;
      drawRoundedRectPath(ctx, -hw, -hh, layer.width, layer.height, rad);
    }
  }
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

  if (layer.blurRadius && layer.blurRadius > 0 && 'filter' in ctx) {
    ctx.filter = `blur(${layer.blurRadius}px)`;
  }
  if (layer.shadowBlur && layer.shadowBlur > 0) {
    ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = layer.shadowBlur;
    ctx.shadowOffsetX = layer.shadowOffsetX || 0;
    ctx.shadowOffsetY = layer.shadowOffsetY || 0;
  }

  ctx.fillStyle = fill;
  ctx.strokeStyle = layer.strokeColor;
  ctx.lineWidth = layer.strokeWidth;

  if (layer.shapeKind === 'line') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw, 0);
    ctx.strokeStyle = layer.fillColor;
    ctx.lineWidth = Math.max(4, layer.strokeWidth || 8);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.filter = 'none';
    return;
  }

  drawShapePath(ctx, layer);
  ctx.fill();
  ctx.filter = 'none';

  if (layer.embossEnabled) {
    const rad = (((layer.embossAngle ?? 45) * Math.PI) / 180);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.translate(-Math.cos(rad) * 2.5, -Math.sin(rad) * 2.5);
    drawShapePath(ctx, layer);
    ctx.stroke();
    ctx.restore();
  }

  if (layer.innerShadowBlur && layer.innerShadowBlur > 0) {
    ctx.save();
    drawShapePath(ctx, layer);
    ctx.clip();
    ctx.strokeStyle = layer.innerShadowColor || 'rgba(0,0,0,0.65)';
    ctx.lineWidth = layer.innerShadowBlur;
    ctx.stroke();
    ctx.restore();
  }

  if (layer.strokeWidth > 0) {
    ctx.shadowBlur = 0;
    drawShapePath(ctx, layer);
    ctx.stroke();
  }
}

const chromaCache = new Map<string, HTMLCanvasElement>();

function getChromaKeyedImage(
  img: HTMLImageElement,
  url: string,
  targetHex: string,
  tolerance: number,
  smooth: number
): CanvasImageSource {
  const key = `${url}|${targetHex}|${tolerance}|${smooth}`;
  const hit = chromaCache.get(key);
  if (hit) return hit;

  const argb = hexToArgbInt(targetHex, 1);
  const tr = (argb >> 16) & 0xff;
  const tg = (argb >> 8) & 0xff;
  const tb = argb & 0xff;

  const maxW = Math.min(720, img.naturalWidth);
  const scale = maxW / Math.max(1, img.naturalWidth);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return img;
  octx.drawImage(img, 0, 0, w, h);
  const idata = octx.getImageData(0, 0, w, h);
  const d = idata.data;
  const tolDist = Math.max(8, tolerance * 3.8);
  const feather = Math.max(2, smooth * 2.5);

  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - tr;
    const dg = d[i + 1] - tg;
    const db = d[i + 2] - tb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist <= tolDist) {
      d[i + 3] = 0;
    } else if (dist < tolDist + feather) {
      d[i + 3] = Math.round(d[i + 3] * ((dist - tolDist) / feather));
    }
  }
  octx.putImageData(idata, 0, 0);
  if (chromaCache.size > 16) chromaCache.clear();
  chromaCache.set(key, off);
  return off;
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
    const h = layer.hue ?? 0;
    if ('filter' in ctx) {
      ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) hue-rotate(${h}deg)`;
    }
    if (layer.shadowBlur && layer.shadowBlur > 0) {
      ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = layer.shadowBlur;
      ctx.shadowOffsetX = layer.shadowOffsetX || 0;
      ctx.shadowOffsetY = layer.shadowOffsetY || 0;
    }
    const sourceEl: CanvasImageSource =
      layer.chromaKeyColor && (layer.chromaTolerance ?? 0) > 0
        ? getChromaKeyedImage(img, layer.imageDataUrl, layer.chromaKeyColor, layer.chromaTolerance!, layer.chromaSmooth ?? 6)
        : img;
    const sx = Math.max(0, Math.min(0.95, layer.cropX)) * img.naturalWidth;
    const sy = Math.max(0, Math.min(0.95, layer.cropY)) * img.naturalHeight;
    const sw = Math.max(1, Math.min(1 - layer.cropX, layer.cropW) * img.naturalWidth);
    const sh = Math.max(1, Math.min(1 - layer.cropY, layer.cropH) * img.naturalHeight);
    if (sourceEl === img) {
      ctx.drawImage(img, sx, sy, sw, sh, -hw, -hh, layer.width, layer.height);
    } else {
      const cEl = sourceEl as HTMLCanvasElement;
      const ratioX = cEl.width / Math.max(1, img.naturalWidth);
      const ratioY = cEl.height / Math.max(1, img.naturalHeight);
      ctx.drawImage(cEl, sx * ratioX, sy * ratioY, Math.max(1, sw * ratioX), Math.max(1, sh * ratioY), -hw, -hh, layer.width, layer.height);
    }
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
    const padL = layer.bgPadLeft ?? layer.bgPadding ?? 14;
    const padR = layer.bgPadRight ?? layer.bgPadding ?? 14;
    const padT = layer.bgPadTop ?? Math.round((layer.bgPadding ?? 14) * 0.6);
    const padB = layer.bgPadBottom ?? Math.round((layer.bgPadding ?? 14) * 0.6);
    drawRoundedRectPath(ctx, -hw - padL, -hh - padT, bounds.width + padL + padR, bounds.height + padT + padB, layer.bgRadius ?? 14);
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
  const wordSp = layer.wordSpacing ?? 0;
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

  // 3D Floor Shadow underneath extrusion
  if ((layer.shadow3dOpacity ?? 0) > 0.02) {
    ctx.save();
    ctx.globalAlpha *= Math.min(0.85, layer.shadow3dOpacity!);
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = layer.shadow3dBlur ?? 18;
    ctx.translate(0, hh + 14);
    ctx.scale(1, 0.28);
    for (let i = 0; i < lines.length; i++) {
      drawTrackedTextLine(ctx, lines[i], anchorX, (i - (lines.length - 1) / 2) * lineH, layer.letterSpacing, wordSp, false);
    }
    ctx.restore();
  }

  // 3D stepped extrusion layers underneath
  const depth3d = Math.max(0, Math.min(28, Math.round(layer.depth3d ?? 0)));
  if (depth3d > 0) {
    ctx.save();
    const ang = ((layer.depth3dAngle ?? 45) * Math.PI) / 180;
    const stepX = Math.cos(ang);
    const stepY = Math.sin(ang);
    const shade = Math.max(20, Math.round(90 - (layer.depth3dDarken ?? 40) * 0.7));
    ctx.fillStyle = layer.depth3dColor || `rgb(${shade},${shade},${shade})`;
    for (let d = depth3d; d >= 1; d--) {
      for (let i = 0; i < lines.length; i++) {
        drawTrackedTextLine(ctx, lines[i], anchorX + d * stepX * 0.85, startY + i * lineH + d * stepY * 0.85, layer.letterSpacing, wordSp, false);
      }
    }
    ctx.restore();
  }

  if (layer.shadowBlur > 0 || layer.shadowOffsetX !== 0 || layer.shadowOffsetY !== 0) {
    ctx.shadowColor = layer.shadowGlow ? (layer.color || '#ffffff') : layer.shadowColor;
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
      drawTrackedTextLine(ctx, lines[i], anchorX, yy, layer.letterSpacing, wordSp, true);
    }
    ctx.fillStyle = fillStyle;
    drawTrackedTextLine(ctx, lines[i], anchorX, yy, layer.letterSpacing, wordSp, false);

    if (layer.isUnderline) {
      const lw = ctx.measureText(lines[i]).width;
      const ulX = ctx.textAlign === 'center' ? anchorX - lw / 2 : ctx.textAlign === 'right' ? anchorX - lw : anchorX;
      ctx.fillRect(ulX, yy + layer.fontSize * 0.44, lw, Math.max(2, layer.fontSize * 0.06));
    }
  }

  // Emboss bevel highlight pass
  if (layer.embossEnabled) {
    ctx.save();
    ctx.shadowBlur = 0;
    const rad = ((layer.embossAngle ?? 45) * Math.PI) / 180;
    const intensity = Math.max(0.1, Math.min(0.85, (layer.embossIntensity ?? 60) / 100));
    ctx.globalAlpha *= intensity;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < lines.length; i++) {
      drawTrackedTextLine(ctx, lines[i], anchorX - Math.cos(rad) * 1.6, startY + i * lineH - Math.sin(rad) * 1.6, layer.letterSpacing, wordSp, false);
    }
    ctx.restore();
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
      drawTrackedTextLine(ctx, lines[i], anchorX, startY + i * lineH, layer.letterSpacing, wordSp, false);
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
    if (layer.perspectiveSkewX || layer.perspectiveSkewY) {
      ctx.transform(1, layer.perspectiveSkewY ?? 0, layer.perspectiveSkewX ?? 0, 1, 0, 0);
    }
    const tiltCosY = Math.cos(((layer.rotate3dY ?? 0) * Math.PI) / 180);
    const tiltCosX = Math.cos(((layer.rotate3dX ?? 0) * Math.PI) / 180);
    ctx.scale(layer.scaleX * Math.max(0.2, tiltCosY), layer.scaleY * Math.max(0.2, tiltCosX));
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
