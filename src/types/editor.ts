export const APP_VERSION = '1.1.0';
export const PWA_CACHE_VERSION = 'lumalab-pwa-v1.1.0';
export const ANDROID_RELEASE_URL = 'https://github.com/shamil-ai/LumaLab/releases/latest';

export type GradientType = 'LINEAR' | 'RADIAL';

export interface GradientConfig {
  startColor: string;
  endColor: string;
  type: GradientType;
  angleDegrees: number;
}

export type CanvasBackground =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; gradient: GradientConfig }
  | { type: 'transparent' }
  | { type: 'image'; imageDataUrl: string; assetName?: string };

export type TextAlign = 'left' | 'center' | 'right';
export type TextDirection = 'auto' | 'ltr' | 'rtl';
export type ShapeKind =
  | 'rect'
  | 'rounded'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'polygon'
  | 'heart'
  | 'arrow'
  | 'line'
  | 'badge'
  | 'arch'
  | 'diamond';

export interface BaseLayer {
  id: string;
  type: 'text' | 'image' | 'shape';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  isVisible: boolean;
  isLocked: boolean;
  blendMode?: GlobalCompositeOperation;
  rotate3dX?: number; // -65..65 deg
  rotate3dY?: number; // -65..65 deg
  perspectiveSkewX?: number; // -0.7..0.7
  perspectiveSkewY?: number; // -0.7..0.7
  maskCircle?: boolean;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  gradient: GradientConfig | null;
  align: TextAlign;
  direction: TextDirection;
  isBold: boolean;
  isItalic: boolean;
  isUnderline?: boolean;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowGlow?: boolean;
  letterSpacing: number;
  wordSpacing?: number;
  lineHeight: number;
  paddingX?: number;
  bgEnabled?: boolean;
  bgColor?: string;
  bgPadding?: number;
  bgPadLeft?: number;
  bgPadRight?: number;
  bgPadTop?: number;
  bgPadBottom?: number;
  bgRadius?: number;
  curveAngle?: number; // -180..180 deg
  innerShadowBlur?: number;
  innerShadowColor?: string;
  embossEnabled?: boolean;
  embossAngle?: number;
  embossIntensity?: number;
  depth3d?: number;
  depth3dColor?: string;
  depth3dAngle?: number;
  depth3dDarken?: number;
  shadow3dOpacity?: number;
  shadow3dBlur?: number;
  reflectionAlpha?: number;
  textureDataUrl?: string | null;
  textureScale?: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  imageDataUrl: string;
  assetName: string;
  cornerRadius: number;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  brightness: number; // -100..100
  contrast: number;   // -100..100
  saturation: number; // -100..100
  hue?: number;       // -180..180
  tintColor?: string | null;
  tintAlpha?: number;
  chromaKeyColor?: string | null;
  chromaTolerance?: number; // 0..100
  chromaSmooth?: number;    // 0..40
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  innerShadowBlur?: number;
  innerShadowColor?: string;
  embossEnabled?: boolean;
  embossAngle?: number;
  borderColor?: string;
  borderWidth?: number;
}

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeKind: ShapeKind;
  fillColor: string;
  fillGradient: GradientConfig | null;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
  blurRadius?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  innerShadowBlur?: number;
  innerShadowColor?: string;
  embossEnabled?: boolean;
  embossAngle?: number;
  textureDataUrl?: string | null;
  textureScale?: number;
}

export type CanvasLayer = TextLayer | ImageLayer | ShapeLayer;

export interface AspectPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080 },
  { id: '4:5', label: '4:5 Portrait', width: 1080, height: 1350 },
  { id: '9:16', label: '9:16 Story', width: 1080, height: 1920 },
  { id: '16:9', label: '16:9 Wide', width: 1920, height: 1080 },
  { id: 'A4', label: 'A4 Print', width: 1240, height: 1754 }
];

export interface GlobalEffects {
  vignette: number;   // 0..1
  noise: number;      // 0..1
  stripes: number;    // 0..1
  brightness: number; // -100..100
  contrast: number;   // -100..100
  hue: number;        // -180..180
  saturation: number; // -100..100
}

export interface ProjectDocument {
  projectId: string;
  projectName: string;
  canvasWidth: number;
  canvasHeight: number;
  background: CanvasBackground;
  layers: CanvasLayer[];
  selectedLayerId: string | null;
  globalEffects?: GlobalEffects;
  updatedAt: number;
}

export interface SavedProjectSummary {
  projectId: string;
  projectName: string;
  updatedAt: number;
  previewDataUrl: string;
  document: ProjectDocument;
}

export interface CustomFontRecord {
  id: string;
  name: string;
  family: string;
  data: ArrayBuffer;
  addedAt: number;
}

export type EditorTab = 'presets' | 'text' | 'image' | 'shape' | 'bg' | 'layers' | 'projects';

export const BUILTIN_FONTS: { label: string; family: string }[] = [
  { label: 'System Sans', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { label: 'Noto Sans Malayalam', family: '"Noto Sans Malayalam", sans-serif' },
  { label: 'Noto Naskh Arabic / Urdu', family: '"Noto Naskh Arabic", Tahoma, sans-serif' },
  { label: 'Serif Editorial', family: 'Georgia, "Times New Roman", serif' },
  { label: 'Mono Code', family: '"Courier New", Courier, monospace' },
  { label: 'Impact Display', family: 'Impact, "Arial Black", sans-serif' }
];
