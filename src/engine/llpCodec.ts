import JSZip from 'jszip';
import {
  CanvasBackground,
  CanvasLayer,
  GradientConfig,
  ImageLayer,
  ProjectDocument,
  ShapeKind,
  ShapeLayer,
  TextAlign,
  TextLayer
} from '../types/editor';
import { argbIntToHex, hexToArgbInt } from './renderEngine';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const b64 = parts[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToDataUrl(bytes: Uint8Array, mime: string): string {
  let bin = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

function mimeFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

function serializeGradient(g: GradientConfig | null) {
  if (!g) return null;
  const sc = hexToArgbInt(g.startColor);
  const ec = hexToArgbInt(g.endColor);
  return {
    startColor: sc,
    endColor: ec,
    type: g.type,
    angleDegrees: g.angleDegrees,
    stops: [
      { pos: 0, color: sc },
      { pos: 1, color: ec }
    ]
  };
}

function deserializeGradient(raw: Record<string, unknown> | undefined | null): GradientConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const sc = typeof raw.startColor === 'number' ? argbIntToHex(raw.startColor) : '#262626';
  const ec = typeof raw.endColor === 'number' ? argbIntToHex(raw.endColor) : '#121212';
  const gType = String(raw.type || 'LINEAR').toUpperCase() === 'RADIAL' ? 'RADIAL' : 'LINEAR';
  const angle = typeof raw.angleDegrees === 'number' ? raw.angleDegrees : 135;
  return { startColor: sc, endColor: ec, type: gType, angleDegrees: angle };
}

export async function exportProjectToLlpBlob(
  doc: ProjectDocument,
  previewBlob: Blob | null
): Promise<Blob> {
  const zip = new JSZip();
  const assetsFolder = zip.folder('assets');

  let bgJson: Record<string, unknown>;
  if (doc.background.type === 'transparent') {
    bgJson = { type: 'transparent' };
  } else if (doc.background.type === 'solid') {
    bgJson = { type: 'solid', color: hexToArgbInt(doc.background.color) };
  } else if (doc.background.type === 'gradient') {
    bgJson = { type: 'gradient', gradient: serializeGradient(doc.background.gradient) };
  } else {
    const assetName = `bg_${doc.projectId}.png`;
    if (assetsFolder && doc.background.imageDataUrl.startsWith('data:')) {
      assetsFolder.file(assetName, dataUrlToUint8Array(doc.background.imageDataUrl));
    }
    bgJson = { type: 'image', imagePath: `assets/${assetName}` };
  }

  const serializedLayers = doc.layers.map((layer, index) => {
    const common = {
      id: layer.id,
      name: layer.name,
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height,
      scaleX: layer.scaleX,
      scaleY: layer.scaleY,
      rotation: layer.rotation,
      opacity: layer.opacity,
      isVisible: layer.isVisible,
      isLocked: layer.isLocked
    };

    if (layer.type === 'text') {
      return {
        ...common,
        type: 'text',
        text: layer.text,
        fontKey: 'system:sans',
        webFontFamily: layer.fontFamily,
        fontSize: layer.fontSize,
        color: hexToArgbInt(layer.color),
        gradient: serializeGradient(layer.gradient),
        isBold: layer.isBold,
        isItalic: layer.isItalic,
        alignment: layer.align.toUpperCase(),
        textDirection: layer.direction.toUpperCase(),
        kerningValue: layer.letterSpacing,
        lineSpacingMultiplier: layer.lineHeight,
        stroke: { enabled: layer.strokeWidth > 0, color: hexToArgbInt(layer.strokeColor), width: layer.strokeWidth },
        shadow: {
          enabled: layer.shadowBlur > 0,
          color: hexToArgbInt(layer.shadowColor),
          radius: layer.shadowBlur,
          dx: layer.shadowOffsetX,
          dy: layer.shadowOffsetY
        }
      };
    }

    if (layer.type === 'image') {
      const assetFile = `img_${index}_${layer.id.slice(0, 6)}.png`;
      if (assetsFolder && layer.imageDataUrl.startsWith('data:')) {
        assetsFolder.file(assetFile, dataUrlToUint8Array(layer.imageDataUrl));
      }
      return {
        ...common,
        type: 'image',
        imagePath: `assets/${assetFile}`,
        cornerRadius: layer.cornerRadius,
        cropRect: {
          left: layer.cropX,
          top: layer.cropY,
          right: layer.cropX + layer.cropW,
          bottom: layer.cropY + layer.cropH
        },
        adjustments: {
          brightness: layer.brightness,
          contrast: layer.contrast,
          saturation: layer.saturation
        }
      };
    }

    const shapeTypeMap: Record<ShapeKind, string> = {
      rect: 'RECTANGLE',
      rounded: 'ROUNDED_RECT',
      circle: 'CIRCLE',
      triangle: 'TRIANGLE',
      star: 'STAR',
      polygon: 'POLYGON',
      heart: 'HEART',
      arrow: 'ARROW',
      line: 'LINE',
      badge: 'BADGE',
      arch: 'ARCH',
      diamond: 'DIAMOND'
    };
    return {
      ...common,
      type: 'shape',
      shapeType: shapeTypeMap[layer.shapeKind],
      fillColor: hexToArgbInt(layer.fillColor),
      fillGradient: serializeGradient(layer.fillGradient),
      cornerRadius: layer.cornerRadius,
      stroke: { enabled: layer.strokeWidth > 0, color: hexToArgbInt(layer.strokeColor), width: layer.strokeWidth }
    };
  });

  const projectJson = {
    projectId: doc.projectId,
    projectName: doc.projectName,
    canvasWidth: doc.canvasWidth,
    canvasHeight: doc.canvasHeight,
    background: bgJson,
    layers: serializedLayers,
    selectedLayerId: doc.selectedLayerId,
    currentPageIndex: 0
  };

  zip.file('project.json', JSON.stringify(projectJson, null, 2));
  if (previewBlob) {
    zip.file('preview.png', previewBlob);
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function importProjectFromLlpFile(file: File): Promise<ProjectDocument> {
  const zip = await JSZip.loadAsync(file);
  const projectEntry = zip.file('project.json') || zip.file('lumalab.json');
  if (!projectEntry) {
    throw new Error('Invalid .llp file: missing project.json');
  }
  const rawJson = JSON.parse(await projectEntry.async('string')) as Record<string, unknown>;

  const resolveAssetDataUrl = async (assetPath: string): Promise<string> => {
    const clean = assetPath.replace(/^\/+/, '');
    const entry = zip.file(clean) || zip.file(`assets/${clean.split('/').pop()}`);
    if (!entry) return '';
    const bytes = await entry.async('uint8array');
    return uint8ArrayToDataUrl(bytes, mimeFromPath(clean));
  };

  let background: CanvasBackground = { type: 'solid', color: '#262626' };
  const rawBg = (rawJson.background || {}) as Record<string, unknown>;
  const bgType = String(rawBg.type || '').toLowerCase();
  if (bgType === 'transparent') {
    background = { type: 'transparent' };
  } else if (bgType === 'gradient') {
    const grad = deserializeGradient(rawBg.gradient as Record<string, unknown>);
    background = grad ? { type: 'gradient', gradient: grad } : { type: 'solid', color: '#262626' };
  } else if (bgType === 'image' && typeof rawBg.imagePath === 'string') {
    const url = await resolveAssetDataUrl(rawBg.imagePath);
    background = url ? { type: 'image', imageDataUrl: url, assetName: rawBg.imagePath } : { type: 'solid', color: '#262626' };
  } else if (typeof rawBg.color === 'number') {
    background = { type: 'solid', color: argbIntToHex(rawBg.color) };
  }

  const rawLayers = Array.isArray(rawJson.layers) ? (rawJson.layers as Record<string, unknown>[]) : [];
  const layers: CanvasLayer[] = [];

  for (const item of rawLayers) {
    const kind = String(item.type || '').toLowerCase();
    const base = {
      id: String(item.id || `layer_${Math.random().toString(36).slice(2, 9)}`),
      name: String(item.name || 'Layer'),
      x: Number(item.x ?? 540),
      y: Number(item.y ?? 540),
      width: Number(item.width ?? 400),
      height: Number(item.height ?? 160),
      scaleX: Number(item.scaleX ?? 1),
      scaleY: Number(item.scaleY ?? 1),
      rotation: Number(item.rotation ?? 0),
      opacity: Number(item.opacity ?? 1),
      isVisible: item.isVisible !== false,
      isLocked: item.isLocked === true
    };

    if (kind === 'text') {
      const strokeObj = (item.stroke || {}) as Record<string, unknown>;
      const shadowObj = (item.shadow || {}) as Record<string, unknown>;
      const rawAlign = String(item.alignment || 'CENTER').toLowerCase();
      const align: TextAlign = rawAlign === 'left' || rawAlign === 'right' ? rawAlign : 'center';
      const rawDir = String(item.textDirection || 'AUTO').toLowerCase();
      const direction = rawDir === 'rtl' || rawDir === 'ltr' ? rawDir : 'auto';
      const tl: TextLayer = {
        ...base,
        type: 'text',
        text: String(item.text || 'Text'),
        fontFamily: String(item.webFontFamily || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'),
        fontSize: Number(item.fontSize ?? 72),
        color: typeof item.color === 'number' ? argbIntToHex(item.color) : '#ffffff',
        gradient: deserializeGradient(item.gradient as Record<string, unknown>),
        align,
        direction,
        isBold: item.isBold !== false,
        isItalic: item.isItalic === true,
        strokeColor: typeof strokeObj.color === 'number' ? argbIntToHex(strokeObj.color) : '#000000',
        strokeWidth: strokeObj.enabled ? Number(strokeObj.width ?? 0) : 0,
        shadowColor: typeof shadowObj.color === 'number' ? argbIntToHex(shadowObj.color) : '#000000',
        shadowBlur: shadowObj.enabled ? Number(shadowObj.radius ?? 0) : 0,
        shadowOffsetX: Number(shadowObj.dx ?? 0),
        shadowOffsetY: Number(shadowObj.dy ?? 0),
        letterSpacing: Number(item.kerningValue ?? 0),
        lineHeight: Number(item.lineSpacingMultiplier ?? 1.25)
      };
      layers.push(tl);
    } else if (kind === 'image') {
      const dataUrl = typeof item.imagePath === 'string' ? await resolveAssetDataUrl(item.imagePath) : '';
      const cropObj = (item.cropRect || {}) as Record<string, unknown>;
      const adjObj = (item.adjustments || {}) as Record<string, unknown>;
      const cx = Number(cropObj.left ?? 0);
      const cy = Number(cropObj.top ?? 0);
      const il: ImageLayer = {
        ...base,
        type: 'image',
        imageDataUrl: dataUrl,
        assetName: String(item.imagePath || 'image.png'),
        cornerRadius: Number(item.cornerRadius ?? 0),
        cropX: cx,
        cropY: cy,
        cropW: Math.max(0.05, Number(cropObj.right ?? 1) - cx),
        cropH: Math.max(0.05, Number(cropObj.bottom ?? 1) - cy),
        brightness: Number(adjObj.brightness ?? 0),
        contrast: Number(adjObj.contrast ?? 0),
        saturation: Number(adjObj.saturation ?? 0)
      };
      layers.push(il);
    } else if (kind === 'shape') {
      const strokeObj = (item.stroke || {}) as Record<string, unknown>;
      const st = String(item.shapeType || 'ROUNDED_RECT').toUpperCase();
      const shapeMap: Record<string, ShapeKind> = {
        CIRCLE: 'circle',
        RECTANGLE: 'rect',
        TRIANGLE: 'triangle',
        STAR: 'star',
        POLYGON: 'polygon',
        HEART: 'heart',
        ARROW: 'arrow',
        LINE: 'line',
        BADGE: 'badge',
        ARCH: 'arch',
        DIAMOND: 'diamond',
        ROUNDED_RECT: 'rounded'
      };
      const shapeKind: ShapeKind = shapeMap[st] || 'rounded';
      const sl: ShapeLayer = {
        ...base,
        type: 'shape',
        shapeKind,
        fillColor: typeof item.fillColor === 'number' ? argbIntToHex(item.fillColor) : '#e5e5e5',
        fillGradient: deserializeGradient(item.fillGradient as Record<string, unknown>),
        strokeColor: typeof strokeObj.color === 'number' ? argbIntToHex(strokeObj.color) : '#ffffff',
        strokeWidth: strokeObj.enabled ? Number(strokeObj.width ?? 0) : 0,
        cornerRadius: Number(item.cornerRadius ?? 28)
      };
      layers.push(sl);
    }
  }

  return {
    projectId: String(rawJson.projectId || `proj_${Date.now()}`),
    projectName: String(rawJson.projectName || file.name.replace(/\.llp$/i, '')),
    canvasWidth: Math.max(100, Number(rawJson.canvasWidth ?? 1080)),
    canvasHeight: Math.max(100, Number(rawJson.canvasHeight ?? 1080)),
    background,
    layers,
    selectedLayerId: layers[layers.length - 1]?.id ?? null,
    updatedAt: Date.now()
  };
}
