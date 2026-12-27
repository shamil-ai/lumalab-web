import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiStudioSheet,
  FontDialogModal,
  ImageSizeModal,
  LayerSlideDrawer,
  QuotesPickerDialog,
  ShapesPickerModal
} from './components/AndroidDialogs';
import {
  BezierCurveModal,
  DrawCanvasModal,
  InteractiveEraserModal
} from './components/InteractiveToolOverlays';
import {
  BackgroundAssetPicker,
  PresetsPicker,
  StickerPicker
} from './components/BundledAssetPickers';
import { EditorCanvas } from './components/EditorCanvas';
import {
  BeforeInstallPromptEvent,
  InstallPromptModal,
  isStandalonePwa
} from './components/InstallPromptModal';
import {
  AndroidBottomTab,
  LiquidBottomDock,
  ToolTileSpec
} from './components/LiquidBottomDock';
import {
  ActiveToolDrawerKey,
  ToolEditorDrawer
} from './components/ToolEditorDrawer';
import {
  AddIcon,
  AlignIcon,
  ArrowIcon,
  BezierIcon,
  BgColorIcon,
  BlendingCirclesIcon,
  BrightnessIcon,
  CloseIcon,
  ColorDropIcon,
  ColorFiltersIcon,
  ContrastIcon,
  CopyIcon,
  CropIcon,
  CurveAbcIcon,
  DeleteIcon,
  DrawIcon,
  EditIcon,
  EmbossIcon,
  EraseColorIcon,
  EraseIcon,
  FontAbIcon,
  FormatBIcon,
  FromGalleryIcon,
  HueIcon,
  ImageSizeIcon,
  ImportIcon,
  InnerShadowIcon,
  LineSpacingIcon,
  MaskBezAIcon,
  NoiseIcon,
  OpacityHatchedIcon,
  PaddingIcon,
  PerspectiveIcon,
  PositionIcon,
  ProjectsSquareIcon,
  QuoteDocIcon,
  ReflectionIcon,
  RelPosIcon,
  Rotate3dIcon,
  RotateDualIcon,
  SaturationIcon,
  Shadow3dIcon,
  ShadowIcon,
  ShapesIcon,
  SizeIcon,
  SpacingIcon,
  StickersIcon,
  StripesIcon,
  StrokeIcon,
  StylesStarIcon,
  Text3dIcon,
  TextBgIcon,
  TextureStripesIcon,
  ToBackIcon,
  ToFrontIcon,
  TransparentCheckerIcon,
  VignetteIcon
} from './components/LumaIcons';
import { OfflinePacksModal } from './components/OfflinePacksModal';
import { TopToolbar } from './components/TopToolbar';
import { exportProjectToLlpBlob, importProjectFromLlpFile } from './engine/llpCodec';
import {
  clampRenderDimensions,
  downsampleImageFileToDataUrl,
  isLowMemoryOrIosDevice,
  preloadProjectImages,
  renderProjectToCanvas
} from './engine/renderEngine';
import {
  AssetManagerSnapshot,
  AssetPackManager,
  ManifestAssetItem
} from './storage/AssetPackManager';
import {
  deleteProjectFromDb,
  listCustomFontsFromDb,
  listProjectsFromDb,
  registerCustomFontFace,
  saveCustomFontToDb,
  saveProjectToDb
} from './storage/projectDb';
import {
  APP_VERSION,
  ASPECT_PRESETS,
  CanvasLayer,
  CustomFontRecord,
  GlobalEffects,
  GradientConfig,
  ImageLayer,
  ProjectDocument,
  SavedProjectSummary,
  ShapeKind,
  ShapeLayer,
  TextLayer
} from './types/editor';

type ActiveOverlayModal =
  | null
  | 'presets'
  | 'quotes'
  | 'stickers'
  | 'shapes'
  | 'font'
  | 'draw'
  | 'bezier'
  | 'interactive_eraser'
  | 'bg_gallery'
  | 'canvas_size'
  | 'layers'
  | 'projects'
  | 'export'
  | 'about'
  | 'ai_studio';

interface TextStylePayload {
  id: string;
  name: string;
  color: string;
  gradient: GradientConfig | null;
  fontId: string | null;
  fontFamily: string | null;
  isBold: boolean;
  isItalic: boolean;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  letterSpacing: number;
}

const MAX_HISTORY = 25;

function createInitialDoc(): ProjectDocument {
  const headlineId = 'layer_welcome_title';
  return {
    projectId: `proj_${Date.now()}`,
    projectName: 'Untitled Design',
    canvasWidth: 1080,
    canvasHeight: 1080,
    background: {
      type: 'gradient',
      gradient: { startColor: '#2c2c2c', endColor: '#141414', type: 'LINEAR', angleDegrees: 135 }
    },
    layers: [
      {
        id: headlineId,
        type: 'text',
        name: 'Text 1',
        x: 540,
        y: 540,
        width: 680,
        height: 160,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        opacity: 1,
        isVisible: true,
        isLocked: false,
        text: 'New Text',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: 88,
        color: '#ffffff',
        gradient: null,
        align: 'center',
        direction: 'auto',
        isBold: true,
        isItalic: false,
        strokeColor: '#000000',
        strokeWidth: 0,
        shadowColor: 'rgba(0,0,0,0.45)',
        shadowBlur: 12,
        shadowOffsetX: 0,
        shadowOffsetY: 4,
        letterSpacing: 0,
        lineHeight: 1.2
      }
    ],
    selectedLayerId: headlineId,
    updatedAt: Date.now()
  };
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function App() {
  const [doc, setDoc] = useState<ProjectDocument>(createInitialDoc);
  const [undoStack, setUndoStack] = useState<ProjectDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectDocument[]>([]);
  const [bottomTab, setBottomTab] = useState<AndroidBottomTab>('text');
  const [activeTool, setActiveTool] = useState<ActiveToolDrawerKey>(null);
  const toolSnapshotRef = useRef<ProjectDocument | null>(null);
  const [overlayModal, setOverlayModal] = useState<ActiveOverlayModal>(null);

  const [zoomEnabled, setZoomEnabled] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isGridEnabled, setIsGridEnabled] = useState(false);
  const [isMagnetEnabled, setIsMagnetEnabled] = useState(true);

  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [assetSnapshot, setAssetSnapshot] = useState<AssetManagerSnapshot>(() => ({
    manifest: null,
    packStatuses: {},
    autoDownloadEnabled: true,
    isPaused: false,
    activePackId: null,
    activePackProgress: 0,
    downloadedCount: 0,
    totalPacks: 0,
    storageNotice: null,
    bundledFontsReady: []
  }));
  const [packsModalOpen, setPacksModalOpen] = useState(false);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [exportTransparent, setExportTransparent] = useState(false);
  const [exportScale, setExportScale] = useState<1 | 2>(1);

  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedStandalone] = useState<boolean>(isStandalonePwa);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const bgGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const fontUploadRef = useRef<HTMLInputElement | null>(null);
  const llpOpenRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const unsub = AssetPackManager.subscribe(setAssetSnapshot);
    AssetPackManager.init();
    return () => {
      unsub();
      AssetPackManager.revokeAllObjectUrls();
    };
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  useEffect(() => {
    listProjectsFromDb().then(setSavedProjects);
    listCustomFontsFromDb().then(async (fonts) => {
      for (const f of fonts) await registerCustomFontFace(f);
      setCustomFonts(fonts);
    });
  }, []);

  const selectedLayer = doc.layers.find((l) => l.id === doc.selectedLayerId) || null;
  const selectedText = selectedLayer?.type === 'text' ? (selectedLayer as TextLayer) : null;
  const selectedImage = selectedLayer?.type === 'image' ? (selectedLayer as ImageLayer) : null;
  const selectedShape = selectedLayer?.type === 'shape' ? (selectedLayer as ShapeLayer) : null;

  const pushHistorySnapshot = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), doc]);
    setRedoStack([]);
  }, [doc]);

  const toggleToolDrawer = (key: Exclude<ActiveToolDrawerKey, null>) => {
    if (activeTool === key) {
      confirmToolDrawer();
      return;
    }
    if (!toolSnapshotRef.current) {
      toolSnapshotRef.current = doc;
    }
    setActiveTool(key);
  };

  const confirmToolDrawer = () => {
    if (toolSnapshotRef.current && toolSnapshotRef.current !== doc) {
      setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), toolSnapshotRef.current!]);
      setRedoStack([]);
    }
    toolSnapshotRef.current = null;
    setActiveTool(null);
  };

  const cancelToolDrawer = () => {
    if (toolSnapshotRef.current) {
      setDoc(toolSnapshotRef.current);
      toolSnapshotRef.current = null;
    }
    setActiveTool(null);
  };

  const updateGlobalEffects = (patch: Partial<GlobalEffects>) => {
    setDoc((prev) => ({
      ...prev,
      globalEffects: {
        vignette: 0,
        noise: 0,
        stripes: 0,
        brightness: 0,
        contrast: 0,
        hue: 0,
        saturation: 0,
        ...(prev.globalEffects || {}),
        ...patch
      }
    }));
  };

  const runOfflineAiPrompt = (rawPrompt: string, modelLabel: string): string => {
    const low = rawPrompt.toLowerCase();
    pushHistorySnapshot();

    const quoteMatch = rawPrompt.match(/["“”']([^"“”']+)["“”']/);
    const headingMatch = rawPrompt.match(/(?:add\s+heading|add\s+text|title|heading)\s*[:\-]?\s*(.+)/i);
    const extractedText = quoteMatch?.[1]?.trim() || headingMatch?.[1]?.trim();

    if (extractedText && extractedText.length > 0) {
      const id = `ai_txt_${Date.now()}`;
      const newLayer: TextLayer = {
        id,
        type: 'text',
        name: 'AI Headline',
        x: doc.canvasWidth / 2,
        y: doc.canvasHeight / 2,
        width: Math.min(840, doc.canvasWidth * 0.8),
        height: 180,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        opacity: 1,
        isVisible: true,
        isLocked: false,
        text: extractedText,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Malayalam", sans-serif',
        fontSize: 92,
        color: low.includes('gold') ? '#fbbf24' : '#ffffff',
        gradient: low.includes('gold') ? { startColor: '#fde047', endColor: '#d97706', type: 'LINEAR', angleDegrees: 90 } : null,
        align: 'center',
        direction: 'auto',
        isBold: true,
        isItalic: false,
        strokeColor: '#000000',
        strokeWidth: 0,
        shadowColor: 'rgba(0,0,0,0.55)',
        shadowBlur: 12,
        shadowOffsetX: 0,
        shadowOffsetY: 4,
        letterSpacing: 0,
        lineHeight: 1.2
      };
      setDoc((p) => ({ ...p, layers: [...p.layers, newLayer], selectedLayerId: id }));
      return `Added editable text layer "${extractedText}" via ${modelLabel}.`;
    }

    if (low.includes('16:9') || low.includes('youtube')) {
      setDoc((p) => ({ ...p, canvasWidth: 1920, canvasHeight: 1080 }));
      return 'Resized canvas to 16:9 (1920×1080).';
    }
    if (low.includes('4:5') || low.includes('portrait')) {
      setDoc((p) => ({ ...p, canvasWidth: 1080, canvasHeight: 1350 }));
      return 'Resized canvas to 4:5 (1080×1350).';
    }
    if (low.includes('9:16') || low.includes('story') || low.includes('reel')) {
      setDoc((p) => ({ ...p, canvasWidth: 1080, canvasHeight: 1920 }));
      return 'Resized canvas to 9:16 (1080×1920).';
    }
    if (low.includes('dark') || low.includes('black') || low.includes('monochrome')) {
      setDoc((p) => ({ ...p, background: { type: 'gradient', gradient: { startColor: '#262626', endColor: '#0e0e0e', type: 'LINEAR', angleDegrees: 135 } } }));
      return 'Applied dark studio monochrome gradient background.';
    }
    if (low.includes('gold')) {
      setDoc((p) => ({ ...p, background: { type: 'gradient', gradient: { startColor: '#2a210f', endColor: '#0b0906', type: 'RADIAL', angleDegrees: 135 } } }));
      return 'Applied dark luxury gold radial background.';
    }
    return 'Design assistant ready offline. Try "add heading Grand Opening", "dark monochrome background", or "resize to 16:9".';
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), doc]);
    setUndoStack((u) => u.slice(0, -1));
    setDoc(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), doc]);
    setRedoStack((r) => r.slice(0, -1));
    setDoc(next);
  };

  const updateLayer = (layerId: string, patch: Partial<CanvasLayer>, commitHistory = false) => {
    if (commitHistory) pushHistorySnapshot();
    setDoc((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === layerId ? ({ ...l, ...patch } as CanvasLayer) : l))
    }));
  };

  const addTextLayerWithText = (initialText = 'New Text') => {
    pushHistorySnapshot();
    const id = `txt_${Date.now()}`;
    const layer: TextLayer = {
      id,
      type: 'text',
      name: initialText.slice(0, 18) || `Text ${doc.layers.length + 1}`,
      x: doc.canvasWidth / 2,
      y: doc.canvasHeight / 2,
      width: Math.min(720, doc.canvasWidth * 0.72),
      height: 150,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      isVisible: true,
      isLocked: false,
      text: initialText,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Malayalam", "Noto Naskh Arabic", sans-serif',
      fontSize: 78,
      color: '#ffffff',
      gradient: null,
      align: 'center',
      direction: 'auto',
      isBold: true,
      isItalic: false,
      strokeColor: '#000000',
      strokeWidth: 0,
      shadowColor: 'rgba(0,0,0,0.45)',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      letterSpacing: 0,
      lineHeight: 1.25
    };
    setDoc((p) => ({ ...p, layers: [...p.layers, layer], selectedLayerId: id }));
    setBottomTab('text');
  };

  const addTextLayer = () => addTextLayerWithText('New Text');

  const commitOverlayDrawingLayer = (res: { dataUrl: string; width: number; height: number; x: number; y: number }, label: string) => {
    pushHistorySnapshot();
    const id = `drw_${Date.now()}`;
    const layer: ImageLayer = {
      id,
      type: 'image',
      name: label,
      x: res.x,
      y: res.y,
      width: res.width,
      height: res.height,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      isVisible: true,
      isLocked: false,
      imageDataUrl: res.dataUrl,
      assetName: `${label}.png`,
      cornerRadius: 0,
      cropX: 0,
      cropY: 0,
      cropW: 1,
      cropH: 1,
      brightness: 0,
      contrast: 0,
      saturation: 0
    };
    setDoc((p) => ({ ...p, layers: [...p.layers, layer], selectedLayerId: id }));
    setBottomTab('elements');
    setOverlayModal(null);
  };

  const importImageFile = async (file: File) => {
    try {
      const maxEdge = isLowMemoryOrIosDevice() ? 1280 : 1920;
      const dataUrl = await downsampleImageFileToDataUrl(file, maxEdge);
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const el = new Image();
        el.onload = () => res(el);
        el.onerror = () => rej(new Error('Image load failed'));
        el.src = dataUrl;
      });
      const ratio = (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1);
      const w = Math.min(doc.canvasWidth * 0.65, 680);
      const h = Math.max(60, w * ratio);
      pushHistorySnapshot();
      const id = `img_${Date.now()}`;
      const layer: ImageLayer = {
        id,
        type: 'image',
        name: file.name || 'Image',
        x: doc.canvasWidth / 2,
        y: doc.canvasHeight / 2,
        width: w,
        height: h,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        opacity: 1,
        isVisible: true,
        isLocked: false,
        imageDataUrl: dataUrl,
        assetName: file.name || 'image.png',
        cornerRadius: 0,
        cropX: 0,
        cropY: 0,
        cropW: 1,
        cropH: 1,
        brightness: 0,
        contrast: 0,
        saturation: 0
      };
      setDoc((p) => ({ ...p, layers: [...p.layers, layer], selectedLayerId: id }));
      setBottomTab('elements');
    } catch {
      showToast('Could not import image.');
    }
  };

  const addShapeLayer = (kind: ShapeKind) => {
    pushHistorySnapshot();
    const id = `shp_${Date.now()}`;
    const layer: ShapeLayer = {
      id,
      type: 'shape',
      name: `Shape ${kind}`,
      x: doc.canvasWidth / 2,
      y: doc.canvasHeight / 2,
      width: kind === 'line' ? 520 : 320,
      height: kind === 'line' ? 32 : 320,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      isVisible: true,
      isLocked: false,
      shapeKind: kind,
      fillColor: '#e5e5e5',
      fillGradient: null,
      strokeColor: '#ffffff',
      strokeWidth: 0,
      cornerRadius: kind === 'rounded' ? 36 : 0
    };
    setDoc((p) => ({ ...p, layers: [...p.layers, layer], selectedLayerId: id }));
    setBottomTab('elements');
    setOverlayModal(null);
  };

  const duplicateLayer = (layerId: string) => {
    const src = doc.layers.find((l) => l.id === layerId);
    if (!src) return;
    pushHistorySnapshot();
    const copyId = `${src.type}_${Date.now()}`;
    setDoc((p) => ({
      ...p,
      layers: [...p.layers, { ...src, id: copyId, name: `${src.name} Copy`, x: src.x + 32, y: src.y + 32 }],
      selectedLayerId: copyId
    }));
  };

  const deleteLayer = (layerId: string) => {
    pushHistorySnapshot();
    setDoc((p) => {
      const next = p.layers.filter((l) => l.id !== layerId);
      const nextSel = p.selectedLayerId === layerId ? next[next.length - 1]?.id ?? null : p.selectedLayerId;
      return { ...p, layers: next, selectedLayerId: nextSel };
    });
  };

  const moveLayerDepth = (layerId: string, toFront: boolean) => {
    const idx = doc.layers.findIndex((l) => l.id === layerId);
    if (idx < 0) return;
    pushHistorySnapshot();
    setDoc((p) => {
      const arr = [...p.layers];
      const [item] = arr.splice(idx, 1);
      if (toFront) arr.push(item);
      else arr.unshift(item);
      return { ...p, layers: arr };
    });
  };

  const handleSelectSticker = async (packId: string, item: ManifestAssetItem) => {
    const dataUrl = await AssetPackManager.getAssetDataUrl(packId, item);
    if (!dataUrl) {
      showToast('Failed to load sticker pack');
      return;
    }
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = () => rej(new Error('Sticker decode failed'));
      el.src = dataUrl;
    });
    const ratio = (img.naturalHeight || 1) / Math.max(1, img.naturalWidth || 1);
    const w = Math.min(doc.canvasWidth * 0.45, 420);
    const h = Math.max(50, w * ratio);
    pushHistorySnapshot();
    const id = `stk_${Date.now()}`;
    const layer: ImageLayer = {
      id,
      type: 'image',
      name: item.title,
      x: doc.canvasWidth / 2,
      y: doc.canvasHeight / 2,
      width: w,
      height: h,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      isVisible: true,
      isLocked: false,
      imageDataUrl: dataUrl,
      assetName: item.title,
      cornerRadius: 0,
      cropX: 0,
      cropY: 0,
      cropW: 1,
      cropH: 1,
      brightness: 0,
      contrast: 0,
      saturation: 0
    };
    setDoc((p) => ({ ...p, layers: [...p.layers, layer], selectedLayerId: id }));
    setOverlayModal(null);
    setBottomTab('elements');
    showToast(`Added: ${item.title}`);
  };

  const handleSelectBgAsset = async (packId: string, item: ManifestAssetItem) => {
    const dataUrl = await AssetPackManager.getAssetDataUrl(packId, item);
    if (!dataUrl) return;
    pushHistorySnapshot();
    setDoc((p) => ({ ...p, background: { type: 'image', imageDataUrl: dataUrl, assetName: item.title } }));
    setOverlayModal(null);
    showToast(`Background: ${item.title}`);
  };

  const handleSelectTextureAsset = async (packId: string, item: ManifestAssetItem) => {
    if (!selectedLayer || (selectedLayer.type !== 'text' && selectedLayer.type !== 'shape')) return;
    const dataUrl = await AssetPackManager.getAssetDataUrl(packId, item);
    if (!dataUrl) return;
    updateLayer(selectedLayer.id, { textureDataUrl: dataUrl, textureScale: 1 }, true);
    setOverlayModal(null);
    showToast(`Applied texture: ${item.title}`);
  };

  const handleApplyPreset = async (packId: string, item: ManifestAssetItem) => {
    const presetDoc = await AssetPackManager.getAssetJson<Partial<ProjectDocument>>(packId, item);
    if (!presetDoc) return;
    pushHistorySnapshot();
    const layers = Array.isArray(presetDoc.layers) ? (presetDoc.layers as CanvasLayer[]) : [];
    setDoc({
      projectId: `proj_${Date.now()}`,
      projectName: item.title,
      canvasWidth: presetDoc.canvasWidth || 1080,
      canvasHeight: presetDoc.canvasHeight || 1080,
      background: presetDoc.background || { type: 'solid', color: '#262626' },
      layers,
      selectedLayerId: layers[layers.length - 1]?.id ?? null,
      updatedAt: Date.now()
    });
    setOverlayModal(null);
    showToast(`Loaded preset: ${item.title}`);
  };

  const handleApplyTextStyle = async (packId: string, item: ManifestAssetItem) => {
    await AssetPackManager.ensurePackDownloaded('fonts_bundled');
    const styleDef = await AssetPackManager.getAssetJson<TextStylePayload>(packId, item);
    if (!styleDef) return;
    const patch: Partial<TextLayer> = {
      color: styleDef.color || '#ffffff',
      gradient: styleDef.gradient || null,
      isBold: styleDef.isBold,
      isItalic: styleDef.isItalic,
      strokeColor: styleDef.strokeColor || '#000000',
      strokeWidth: styleDef.strokeWidth || 0,
      shadowColor: styleDef.shadowColor || 'rgba(0,0,0,0.6)',
      shadowBlur: styleDef.shadowBlur || 0,
      shadowOffsetX: styleDef.shadowOffsetX || 0,
      shadowOffsetY: styleDef.shadowOffsetY || 0,
      letterSpacing: styleDef.letterSpacing || 0
    };
    if (styleDef.fontFamily) patch.fontFamily = styleDef.fontFamily;
    if (selectedText) updateLayer(selectedText.id, patch, true);
    setOverlayModal(null);
    showToast(`Applied style: ${item.title}`);
  };

  const renderExportBlob = async (
    mime: 'image/png' | 'image/jpeg' | 'image/webp',
    transparent: boolean,
    maxEdgeCap = isLowMemoryOrIosDevice() ? 1600 : 2048
  ): Promise<{ blob: Blob; dataUrl: string }> => {
    const dims = clampRenderDimensions(doc.canvasWidth, doc.canvasHeight, maxEdgeCap);
    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const imgCache = new Map<string, HTMLImageElement>();
    await preloadProjectImages(doc, imgCache);
    const renderDoc: ProjectDocument =
      transparent && mime !== 'image/jpeg' ? { ...doc, background: { type: 'transparent' } } : doc;

    ctx.save();
    ctx.scale(dims.scale, dims.scale);
    renderProjectToCanvas(ctx, renderDoc, imgCache, false);
    ctx.restore();

    const dataUrl = canvas.toDataURL(mime, 0.94);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), mime, 0.94);
    });
    return { blob, dataUrl };
  };

  const handleSaveOfflineProject = async () => {
    const { dataUrl } = await renderExportBlob('image/png', false, 480);
    await saveProjectToDb(doc, dataUrl);
    setSavedProjects(await listProjectsFromDb());
    showToast('Project saved offline');
  };

  const handleSaveAsLlp = async () => {
    const { blob: previewBlob } = await renderExportBlob('image/png', false, 640);
    const llpBlob = await exportProjectToLlpBlob(doc, previewBlob);
    const safeName = (doc.projectName || 'LumaLab').replace(/[^a-zA-Z0-9_-]+/g, '_');
    triggerBlobDownload(llpBlob, `${safeName}.llp`);
    showToast('Saved .llp project bundle');
  };

  const handleExportImage = async () => {
    try {
      const cap = isLowMemoryOrIosDevice() ? 1600 : exportScale === 2 ? 2560 : 2048;
      const { blob } = await renderExportBlob(exportFormat, exportTransparent, cap);
      const ext = exportFormat === 'image/jpeg' ? 'jpg' : exportFormat === 'image/webp' ? 'webp' : 'png';
      const safeName = (doc.projectName || 'LumaLab').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const fileName = `${safeName}.${ext}`;
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (typeof File !== 'undefined' && nav.share && nav.canShare) {
        const file = new File([blob], fileName, { type: exportFormat });
        if (nav.canShare({ files: [file] })) {
          await nav.share({ files: [file], title: fileName });
          setOverlayModal(null);
          return;
        }
      }
      triggerBlobDownload(blob, fileName);
      setOverlayModal(null);
      showToast(`Saved ${ext.toUpperCase()}`);
    } catch {
      showToast('Export cancelled');
    }
  };

  const handleUploadFont = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const familyName = `LumaCustom_${Date.now()}`;
      const record: CustomFontRecord = {
        id: familyName,
        name: file.name.replace(/\.(ttf|otf|woff2?)$/i, ''),
        family: familyName,
        data: buffer,
        addedAt: Date.now()
      };
      if (!(await registerCustomFontFace(record))) return showToast('Unsupported font');
      await saveCustomFontToDb(record);
      setCustomFonts((prev) => [...prev, record]);
      if (selectedText) updateLayer(selectedText.id, { fontFamily: familyName }, true);
      showToast(`Loaded ${record.name}`);
    } catch {
      showToast('Font upload failed');
    }
  };

  const editingTextLayer = doc.layers.find((l) => l.id === editingTextId && l.type === 'text') as TextLayer | undefined;

  const toolTiles: ToolTileSpec[] = useMemo(() => {
    if (bottomTab === 'presets') {
      return [
        { id: 'presets', label: 'presets', icon: <StylesStarIcon />, onClick: () => setOverlayModal('presets') },
        { id: 'templates', label: 'templates', icon: <QuoteDocIcon size={22} />, onClick: () => setOverlayModal('presets') },
        { id: 'projects', label: 'projects', icon: <ProjectsSquareIcon size={22} />, onClick: () => setOverlayModal('projects') },
        { id: 'open_llp', label: 'open .llp', icon: <ImportIcon />, onClick: () => llpOpenRef.current?.click() },
        { id: 'quotes', label: 'quotes', icon: <QuoteDocIcon size={22} />, onClick: () => setOverlayModal('quotes') },
        { id: 'img_size', label: 'image size', icon: <ImageSizeIcon />, onClick: () => setOverlayModal('canvas_size') },
        ...ASPECT_PRESETS.map((p) => ({
          id: `ar_${p.id}`,
          label: p.id,
          active: doc.canvasWidth === p.width && doc.canvasHeight === p.height,
          icon: <CropIcon />,
          onClick: () => {
            pushHistorySnapshot();
            setDoc((prev) => ({ ...prev, canvasWidth: p.width, canvasHeight: p.height }));
          }
        }))
      ];
    }

    if (bottomTab === 'text') {
      if (!selectedText) {
        return [
          { id: 'add_text', label: '+ Text', icon: <AddIcon size={22} />, onClick: addTextLayer },
          { id: 'quotes', label: 'Quotes', icon: <QuoteDocIcon size={22} />, onClick: () => setOverlayModal('quotes') },
          { id: 'styles', label: 'Styles', icon: <StylesStarIcon />, onClick: () => setOverlayModal('presets') }
        ];
      }
      return [
        { id: 'styles', label: 'styles', icon: <StylesStarIcon />, onClick: () => setOverlayModal('presets') },
        { id: 'edit', label: 'edit', icon: <EditIcon size={22} />, onClick: () => setEditingTextId(selectedText.id) },
        { id: 'delete', label: 'delete', icon: <DeleteIcon size={22} />, onClick: () => deleteLayer(selectedText.id) },
        { id: 'copy', label: 'copy', icon: <CopyIcon />, onClick: () => duplicateLayer(selectedText.id) },
        { id: 'front', label: 'to front', icon: <ToFrontIcon />, onClick: () => moveLayerDepth(selectedText.id, true) },
        { id: 'back', label: 'to back', icon: <ToBackIcon />, onClick: () => moveLayerDepth(selectedText.id, false) },
        { id: 'pos', label: 'position', active: activeTool === 'position', icon: <PositionIcon />, onClick: () => toggleToolDrawer('position') },
        { id: 'rel_pos', label: 'rel pos', active: activeTool === 'rel_pos', icon: <RelPosIcon />, onClick: () => toggleToolDrawer('rel_pos') },
        { id: 'size', label: 'size', icon: <SizeIcon />, active: activeTool === 'size', onClick: () => toggleToolDrawer('size') },
        { id: 'padding', label: 'padding', icon: <PaddingIcon />, active: activeTool === 'padding', onClick: () => toggleToolDrawer('padding') },
        { id: 'color', label: 'color', icon: <ColorDropIcon />, active: activeTool === 'color', onClick: () => toggleToolDrawer('color') },
        { id: 'texture', label: 'texture', active: activeTool === 'texture' || Boolean(selectedText.textureDataUrl), icon: <TextureStripesIcon />, onClick: () => toggleToolDrawer('texture') },
        { id: 'opacity', label: 'opacity', icon: <OpacityHatchedIcon />, active: activeTool === 'opacity', onClick: () => toggleToolDrawer('opacity') },
        { id: 'blending', label: 'blending', icon: <BlendingCirclesIcon />, active: activeTool === 'blending', onClick: () => toggleToolDrawer('blending') },
        { id: 'rotate', label: 'rotate', icon: <RotateDualIcon />, active: activeTool === 'rotate', onClick: () => toggleToolDrawer('rotate') },
        { id: 'mask', label: 'mask', icon: <MaskBezAIcon />, active: activeTool === 'mask' || Boolean(selectedText.maskCircle), onClick: () => toggleToolDrawer('mask') },
        { id: 'font', label: 'font', icon: <FontAbIcon />, onClick: () => setOverlayModal('font') },
        { id: 'format', label: 'format', active: activeTool === 'format' || selectedText.isBold || selectedText.isItalic || Boolean(selectedText.isUnderline), icon: <FormatBIcon />, onClick: () => toggleToolDrawer('format') },
        { id: 'curve', label: 'curve', icon: <CurveAbcIcon />, active: activeTool === 'curve' || Math.abs(selectedText.curveAngle ?? 0) >= 3, onClick: () => toggleToolDrawer('curve') },
        { id: 'bg', label: 'background', icon: <TextBgIcon />, active: activeTool === 'text_bg' || Boolean(selectedText.bgEnabled), onClick: () => toggleToolDrawer('text_bg') },
        { id: 'align', label: 'align', icon: <AlignIcon />, active: activeTool === 'align', onClick: () => toggleToolDrawer('align') },
        { id: 'spacing', label: 'spacing', icon: <SpacingIcon />, active: activeTool === 'spacing', onClick: () => toggleToolDrawer('spacing') },
        { id: 'line_sp', label: 'line spacing', icon: <LineSpacingIcon />, active: activeTool === 'line_sp', onClick: () => toggleToolDrawer('line_sp') },
        { id: 'stroke', label: 'stroke', active: activeTool === 'stroke' || selectedText.strokeWidth > 0, icon: <StrokeIcon />, onClick: () => toggleToolDrawer('stroke') },
        { id: 'shadow', label: 'shadow', active: activeTool === 'shadow' || selectedText.shadowBlur > 0, icon: <ShadowIcon />, onClick: () => toggleToolDrawer('shadow') },
        { id: 'inner_sh', label: 'inner shadow', active: activeTool === 'inner_sh' || (selectedText.innerShadowBlur ?? 0) > 0, icon: <InnerShadowIcon />, onClick: () => toggleToolDrawer('inner_sh') },
        { id: 'emboss', label: 'emboss', active: activeTool === 'emboss' || Boolean(selectedText.embossEnabled), icon: <EmbossIcon />, onClick: () => toggleToolDrawer('emboss') },
        { id: 'persp', label: 'perspective', active: activeTool === 'perspective' || Boolean(selectedText.perspectiveSkewX || selectedText.perspectiveSkewY), icon: <PerspectiveIcon />, onClick: () => toggleToolDrawer('perspective') },
        { id: '3d_rot', label: '3d rotate', active: activeTool === '3d_rot' || Math.abs(selectedText.rotate3dY ?? 0) > 0 || Math.abs(selectedText.rotate3dX ?? 0) > 0, icon: <Rotate3dIcon />, onClick: () => toggleToolDrawer('3d_rot') },
        { id: '3d_text', label: '3d text', active: activeTool === '3d_text' || (selectedText.depth3d ?? 0) > 0, icon: <Text3dIcon />, onClick: () => toggleToolDrawer('3d_text') },
        { id: '3d_shad', label: '3d shadow', active: activeTool === '3d_shadow' || (selectedText.shadow3dOpacity ?? 0) > 0, icon: <Shadow3dIcon />, onClick: () => toggleToolDrawer('3d_shadow') },
        { id: 'reflection', label: 'reflection', active: activeTool === 'reflection' || (selectedText.reflectionAlpha ?? 0) > 0, icon: <ReflectionIcon />, onClick: () => toggleToolDrawer('reflection') }
      ];
    }

    if (bottomTab === 'elements') {
      const base: ToolTileSpec[] = [
        { id: 'stickers', label: 'stickers', icon: <StickersIcon />, onClick: () => setOverlayModal('stickers') },
        { id: 'import', label: 'import', icon: <ImportIcon />, onClick: () => galleryInputRef.current?.click() },
        { id: 'draw', label: 'draw', icon: <DrawIcon />, onClick: () => setOverlayModal('draw') },
        { id: 'shapes', label: 'shapes', icon: <ShapesIcon />, onClick: () => setOverlayModal('shapes') },
        { id: 'bezier', label: 'bezier', icon: <BezierIcon />, onClick: () => setOverlayModal('bezier') },
        { id: 'arrows', label: 'arrows', icon: <ArrowIcon />, onClick: () => addShapeLayer('arrow') }
      ];
      if (selectedImage || selectedShape) {
        const target = selectedImage || selectedShape!;
        return [
          ...base,
          { id: 'el_edit', label: 'edit', icon: <EditIcon size={22} />, onClick: () => toggleToolDrawer(selectedShape ? 'shape_edit' : 'color_filters') },
          { id: 'el_del', label: 'delete', icon: <DeleteIcon size={22} />, onClick: () => deleteLayer(target.id) },
          { id: 'el_crop', label: 'crop', active: activeTool === 'crop', icon: <CropIcon />, onClick: () => toggleToolDrawer(selectedImage ? 'crop' : 'shape_edit') },
          { id: 'el_copy', label: 'copy', icon: <CopyIcon />, onClick: () => duplicateLayer(target.id) },
          { id: 'el_front', label: 'to front', icon: <ToFrontIcon />, onClick: () => moveLayerDepth(target.id, true) },
          { id: 'el_back', label: 'to back', icon: <ToBackIcon />, onClick: () => moveLayerDepth(target.id, false) },
          { id: 'el_pos', label: 'position', active: activeTool === 'position', icon: <PositionIcon />, onClick: () => toggleToolDrawer('position') },
          { id: 'el_relpos', label: 'rel pos', active: activeTool === 'rel_pos', icon: <RelPosIcon />, onClick: () => toggleToolDrawer('rel_pos') },
          { id: 'el_size', label: 'size', active: activeTool === 'size', icon: <SizeIcon />, onClick: () => toggleToolDrawer('size') },
          { id: 'el_color', label: 'color', active: activeTool === 'color', icon: <ColorDropIcon />, onClick: () => toggleToolDrawer('color') },
          { id: 'el_tex', label: 'texture', active: activeTool === 'texture', icon: <TextureStripesIcon />, onClick: () => toggleToolDrawer('texture') },
          { id: 'el_opac', label: 'opacity', active: activeTool === 'opacity', icon: <OpacityHatchedIcon />, onClick: () => toggleToolDrawer('opacity') },
          { id: 'el_blend', label: 'blending', active: activeTool === 'blending', icon: <BlendingCirclesIcon />, onClick: () => toggleToolDrawer('blending') },
          ...(selectedImage
            ? [
                { id: 'el_filters', label: 'color filters', active: activeTool === 'color_filters', icon: <ColorFiltersIcon />, onClick: () => toggleToolDrawer('color_filters') },
                { id: 'el_erase', label: 'eraser', icon: <EraseIcon />, onClick: () => setOverlayModal('interactive_eraser') },
                { id: 'el_rmcolor', label: 'erase color', active: activeTool === 'erase_color', icon: <EraseColorIcon />, onClick: () => toggleToolDrawer('erase_color') }
              ]
            : []),
          { id: 'el_stroke', label: 'stroke', active: activeTool === 'stroke', icon: <StrokeIcon />, onClick: () => toggleToolDrawer('stroke') },
          { id: 'el_mask', label: 'mask', active: activeTool === 'mask' || Boolean(target.maskCircle), icon: <MaskBezAIcon />, onClick: () => toggleToolDrawer('mask') },
          { id: 'el_rot', label: 'rotate', active: activeTool === 'rotate', icon: <RotateDualIcon />, onClick: () => toggleToolDrawer('rotate') },
          { id: 'el_persp', label: 'perspective', active: activeTool === 'perspective', icon: <PerspectiveIcon />, onClick: () => toggleToolDrawer('perspective') },
          { id: 'el_3drot', label: '3d rotate', active: activeTool === '3d_rot', icon: <Rotate3dIcon />, onClick: () => toggleToolDrawer('3d_rot') },
          { id: 'el_shadow', label: 'shadow', active: activeTool === 'shadow', icon: <ShadowIcon />, onClick: () => toggleToolDrawer('shadow') },
          { id: 'el_inner', label: 'inner shadow', active: activeTool === 'inner_sh', icon: <InnerShadowIcon />, onClick: () => toggleToolDrawer('inner_sh') },
          { id: 'el_emboss', label: 'emboss', active: activeTool === 'emboss', icon: <EmbossIcon />, onClick: () => toggleToolDrawer('emboss') }
        ];
      }
      return base;
    }

    if (bottomTab === 'background') {
      return [
        { id: 'bg_color', label: 'color', active: activeTool === 'color', icon: <BgColorIcon />, onClick: () => toggleToolDrawer('color') },
        {
          id: 'bg_trans',
          label: 'transparent',
          active: doc.background.type === 'transparent',
          icon: <TransparentCheckerIcon />,
          onClick: () => {
            pushHistorySnapshot();
            setDoc((p) => ({ ...p, background: { type: 'transparent' } }));
          }
        },
        { id: 'bg_size', label: 'image size', icon: <ImageSizeIcon />, onClick: () => setOverlayModal('canvas_size') },
        { id: 'bg_crop', label: 'crop', icon: <CropIcon />, onClick: () => setOverlayModal('canvas_size') },
        { id: 'bg_gal', label: 'from gallery', icon: <FromGalleryIcon />, onClick: () => bgGalleryInputRef.current?.click() },
        { id: 'bg_packs', label: 'backgrounds', icon: <ImportIcon />, onClick: () => setOverlayModal('bg_gallery') }
      ];
    }

    return [
      {
        id: 'fx_rot',
        label: 'rotate',
        icon: <RotateDualIcon />,
        onClick: () => {
          pushHistorySnapshot();
          setDoc((p) => ({ ...p, canvasWidth: p.canvasHeight, canvasHeight: p.canvasWidth }));
        }
      },
      { id: 'fx_vig', label: 'vignette', active: activeTool === 'fx_vignette', icon: <VignetteIcon />, onClick: () => toggleToolDrawer('fx_vignette') },
      { id: 'fx_noise', label: 'noise', active: activeTool === 'fx_noise', icon: <NoiseIcon />, onClick: () => toggleToolDrawer('fx_noise') },
      { id: 'fx_str', label: 'stripes', active: activeTool === 'fx_stripes', icon: <StripesIcon />, onClick: () => toggleToolDrawer('fx_stripes') },
      { id: 'fx_bri', label: 'brightness', active: activeTool === 'fx_brightness', icon: <BrightnessIcon />, onClick: () => toggleToolDrawer('fx_brightness') },
      { id: 'fx_con', label: 'contrast', active: activeTool === 'fx_contrast', icon: <ContrastIcon />, onClick: () => toggleToolDrawer('fx_contrast') },
      { id: 'fx_hue', label: 'hue', active: activeTool === 'fx_hue', icon: <HueIcon />, onClick: () => toggleToolDrawer('fx_hue') },
      { id: 'fx_sat', label: 'saturation', active: activeTool === 'fx_saturation', icon: <SaturationIcon />, onClick: () => toggleToolDrawer('fx_saturation') },
      { id: 'fx_adj', label: 'adjust', active: activeTool === 'fx_adjust', icon: <ColorFiltersIcon />, onClick: () => toggleToolDrawer('fx_adjust') }
    ];
  }, [activeTool, bottomTab, doc, selectedImage, selectedShape, selectedText, showToast]);

  return (
    <div className="app-shell">
      <TopToolbar
        hasSelection={Boolean(selectedLayer)}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        zoomEnabled={zoomEnabled}
        zoomPercent={Math.round(zoom * 100)}
        isGridEnabled={isGridEnabled}
        isMagnetEnabled={isMagnetEnabled}
        isLayersOpen={overlayModal === 'layers'}
        downloadedPacksCount={assetSnapshot.downloadedCount}
        totalPacksCount={assetSnapshot.totalPacks}
        isStandalone={installedStandalone}
        onAddText={addTextLayer}
        onAddDate={() => addTextLayerWithText(new Date().toLocaleDateString())}
        onOpenStickers={() => setOverlayModal('stickers')}
        onOpenShapes={() => setOverlayModal('shapes')}
        onPickGalleryImage={() => galleryInputRef.current?.click()}
        onOpenDraw={() => setOverlayModal('draw')}
        onImportLlp={() => llpOpenRef.current?.click()}
        onOpenPresetsModal={() => setOverlayModal('presets')}
        onOpenQuotesModal={() => setOverlayModal('quotes')}
        onUseBgFromGallery={() => bgGalleryInputRef.current?.click()}
        onSaveOfflineProject={handleSaveOfflineProject}
        onSaveAsLlp={handleSaveAsLlp}
        onOpenExportModal={() => setOverlayModal('export')}
        onOpenProjectsModal={() => setOverlayModal('projects')}
        onShareQuick={() => setOverlayModal('export')}
        onOpenAiInfo={() => setOverlayModal('ai_studio')}
        onOpenPacksModal={() => setPacksModalOpen(true)}
        onOpenInstallModal={() => setInstallModalOpen(true)}
        onOpenCanvasSizeModal={() => setOverlayModal('canvas_size')}
        onOpenAboutModal={() => setOverlayModal('about')}
        onQuickEdit={() => {
          if (selectedText) setEditingTextId(selectedText.id);
          else if (selectedShape) toggleToolDrawer('shape_edit');
          else if (selectedImage) toggleToolDrawer('color_filters');
        }}
        onQuickDelete={() => {
          if (selectedLayer) deleteLayer(selectedLayer.id);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleZoom={() => setZoomEnabled((z) => !z)}
        onResetZoom={() => {
          setZoom(1);
          setPanX(0);
          setPanY(0);
        }}
        onToggleGrid={() => setIsGridEnabled((g) => !g)}
        onToggleMagnet={() => setIsMagnetEnabled((m) => !m)}
        onToggleLayers={() => setOverlayModal((cur) => (cur === 'layers' ? null : 'layers'))}
      />

      <main className="main-workspace">
        <EditorCanvas
          doc={doc}
          zoomEnabled={zoomEnabled}
          zoom={zoom}
          panX={panX}
          panY={panY}
          isGridEnabled={isGridEnabled}
          isMagnetEnabled={isMagnetEnabled}
          onZoomPanChange={(nz, nx, ny) => {
            setZoom(nz);
            setPanX(nx);
            setPanY(ny);
          }}
          onSelectLayer={(id) => setDoc((p) => ({ ...p, selectedLayerId: id }))}
          onUpdateLayerLive={(id, patch) => updateLayer(id, patch, false)}
          onCommitHistorySnapshot={pushHistorySnapshot}
          onOpenTextEdit={(id) => {
            const target = doc.layers.find((x) => x.id === id);
            if (target?.type === 'text') setEditingTextId(target.id);
            else if (target) toggleToolDrawer('color');
          }}
          onDuplicateLayer={duplicateLayer}
          onDeleteLayer={deleteLayer}
        />

        <ToolEditorDrawer
          tool={activeTool}
          doc={doc}
          assetSnapshot={assetSnapshot}
          onUpdateLayer={(id, patch, rec) => updateLayer(id, patch, Boolean(rec))}
          onUpdateBackground={(bg) => setDoc((p) => ({ ...p, background: bg }))}
          onUpdateEffects={updateGlobalEffects}
          onSelectTextureAsset={handleSelectTextureAsset}
          onConfirm={confirmToolDrawer}
          onCancel={cancelToolDrawer}
        />

        <LiquidBottomDock
          activeTab={bottomTab}
          onSelectTab={(t) => {
            if (activeTool) confirmToolDrawer();
            setBottomTab(t);
          }}
          toolTiles={toolTiles}
          hideToolStrip={activeTool !== null}
        />
      </main>

      {/* Hidden inputs */}
      <input ref={galleryInputRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importImageFile(f); e.target.value = ''; }} />
      <input
        ref={bgGalleryInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const url = await downsampleImageFileToDataUrl(f, isLowMemoryOrIosDevice() ? 1280 : 1920);
            pushHistorySnapshot();
            setDoc((p) => ({ ...p, background: { type: 'image', imageDataUrl: url, assetName: f.name } }));
          }
          e.target.value = '';
        }}
      />
      <input ref={fontUploadRef} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadFont(f); e.target.value = ''; }} />
      <input
        ref={llpOpenRef}
        type="file"
        accept=".llp,.zip"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            try {
              const imported = await importProjectFromLlpFile(f);
              pushHistorySnapshot();
              setDoc(imported);
              showToast(`Opened ${imported.projectName}`);
            } catch {
              showToast('Invalid .llp file');
            }
          }
          e.target.value = '';
        }}
      />

      {/* Quick Text Edit Modal */}
      {editingTextLayer && (
        <div className="modal-backdrop" onClick={() => setEditingTextId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Edit Text</strong>
              <button type="button" className="icon-btn" onClick={() => setEditingTextId(null)}><CloseIcon /></button>
            </div>
            <textarea
              rows={4}
              autoFocus
              className="text-input"
              value={editingTextLayer.text}
              onChange={(e) => updateLayer(editingTextLayer.id, { text: e.target.value })}
            />
            <button type="button" className="chip-btn active" onClick={() => setEditingTextId(null)}>OK</button>
          </div>
        </div>
      )}

      {/* Modal sheets for Pickers / Controls */}
      {overlayModal === 'stickers' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Stickers &amp; 3D Elements</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <StickerPicker snapshot={assetSnapshot} onSelectSticker={handleSelectSticker} onOpenPacksModal={() => setPacksModalOpen(true)} />
          </div>
        </div>
      )}

      {overlayModal === 'presets' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Presets &amp; Text Styles</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <PresetsPicker snapshot={assetSnapshot} onApplyPreset={handleApplyPreset} onApplyTextStyle={handleApplyTextStyle} onOpenPacksModal={() => setPacksModalOpen(true)} />
          </div>
        </div>
      )}

      {overlayModal === 'bg_gallery' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Background Gallery</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <BackgroundAssetPicker snapshot={assetSnapshot} onSelectBg={handleSelectBgAsset} />
          </div>
        </div>
      )}

      <FontDialogModal
        open={overlayModal === 'font'}
        textLayer={selectedText}
        assetSnapshot={assetSnapshot}
        customFonts={customFonts}
        onUploadFontClick={() => fontUploadRef.current?.click()}
        onRefreshBundledFonts={() => AssetPackManager.ensurePackDownloaded('fonts_bundled')}
        onConfirmFont={(family) => {
          if (selectedText) updateLayer(selectedText.id, { fontFamily: family }, true);
          setOverlayModal(null);
        }}
        onDismiss={() => setOverlayModal(null)}
      />

      <LayerSlideDrawer
        open={overlayModal === 'layers'}
        layers={doc.layers}
        selectedLayerId={doc.selectedLayerId}
        onSelectLayer={(id) => setDoc((p) => ({ ...p, selectedLayerId: id }))}
        onToggleVisibility={(id) => {
          const t = doc.layers.find((x) => x.id === id);
          if (t) updateLayer(id, { isVisible: !t.isVisible }, true);
        }}
        onToggleLock={(id) => {
          const t = doc.layers.find((x) => x.id === id);
          if (t) updateLayer(id, { isLocked: !t.isLocked }, true);
        }}
        onQuickEditLayer={(id) => {
          const t = doc.layers.find((x) => x.id === id);
          setOverlayModal(null);
          if (t?.type === 'text') setEditingTextId(t.id);
          else if (t) toggleToolDrawer('color');
        }}
        onDuplicateLayer={duplicateLayer}
        onDeleteLayer={deleteLayer}
        onMoveLayer={(id, delta) => {
          const idx = doc.layers.findIndex((x) => x.id === id);
          if (idx < 0) return;
          const target = idx + delta;
          if (target < 0 || target >= doc.layers.length) return;
          pushHistorySnapshot();
          setDoc((p) => {
            const arr = [...p.layers];
            const [item] = arr.splice(idx, 1);
            arr.splice(target, 0, item);
            return { ...p, layers: arr };
          });
        }}
        onBatchDelete={(ids) => {
          pushHistorySnapshot();
          const set = new Set(ids);
          setDoc((p) => ({
            ...p,
            layers: p.layers.filter((l) => !set.has(l.id)),
            selectedLayerId: p.selectedLayerId && set.has(p.selectedLayerId) ? null : p.selectedLayerId
          }));
        }}
        onBatchDuplicate={(ids) => {
          pushHistorySnapshot();
          const copies = doc.layers
            .filter((l) => ids.includes(l.id))
            .map((l, i) => ({ ...l, id: `${l.type}_b_${Date.now()}_${i}`, name: `${l.name} Copy`, x: l.x + 28, y: l.y + 28 }));
          setDoc((p) => ({ ...p, layers: [...p.layers, ...copies] }));
        }}
        onClose={() => setOverlayModal(null)}
      />

      <AiStudioSheet
        open={overlayModal === 'ai_studio'}
        onRunPrompt={runOfflineAiPrompt}
        onClose={() => setOverlayModal(null)}
      />

      {overlayModal === 'projects' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>My Projects ({savedProjects.length})</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <button type="button" className="chip-btn active" onClick={() => llpOpenRef.current?.click()}>Open .llp File</button>
            {savedProjects.map((p) => (
              <div key={p.projectId} className="layer-card">
                <div style={{ flex: 1 }} onClick={() => { pushHistorySnapshot(); setDoc(p.document); setOverlayModal(null); }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>{p.projectName}</div>
                  <div style={{ fontSize: 10, color: '#999' }}>{new Date(p.updatedAt).toLocaleString()}</div>
                </div>
                <button type="button" className="chip-btn" onClick={async () => { await deleteProjectFromDb(p.projectId); setSavedProjects(await listProjectsFromDb()); }}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {overlayModal === 'export' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Export / Share</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <input type="text" className="text-input" value={doc.projectName} onChange={(e) => setDoc((p) => ({ ...p, projectName: e.target.value }))} />
            <div className="control-row">
              {(['image/png', 'image/jpeg', 'image/webp'] as const).map((fmt) => (
                <button key={fmt} type="button" className={`chip-btn ${exportFormat === fmt ? 'active' : ''}`} onClick={() => setExportFormat(fmt)}>
                  {fmt.split('/')[1].toUpperCase()}
                </button>
              ))}
            </div>
            <div className="control-row">
              {([1, 2] as const).map((s) => (
                <button key={s} type="button" className={`chip-btn ${exportScale === s ? 'active' : ''}`} onClick={() => setExportScale(s)}>
                  {s}x Resolution
                </button>
              ))}
            </div>
            {exportFormat !== 'image/jpeg' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <input type="checkbox" checked={exportTransparent} onChange={(e) => setExportTransparent(e.target.checked)} />
                <span>Transparent Background</span>
              </label>
            )}
            <button type="button" className="chip-btn active" onClick={handleExportImage}>Save as Image</button>
            <button type="button" className="chip-btn" onClick={handleSaveAsLlp}>Save as .llp Bundle</button>
          </div>
        </div>
      )}

      <QuotesPickerDialog
        open={overlayModal === 'quotes'}
        onPickQuote={(q) => addTextLayerWithText(q)}
        onDismiss={() => setOverlayModal(null)}
      />

      <ShapesPickerModal
        open={overlayModal === 'shapes'}
        onSelectShape={addShapeLayer}
        onClose={() => setOverlayModal(null)}
      />

      <ImageSizeModal
        open={overlayModal === 'canvas_size'}
        width={doc.canvasWidth}
        height={doc.canvasHeight}
        onApply={(nextW, nextH) => {
          pushHistorySnapshot();
          setDoc((prev) => ({ ...prev, canvasWidth: nextW, canvasHeight: nextH }));
        }}
        onClose={() => setOverlayModal(null)}
      />

      <DrawCanvasModal
        open={overlayModal === 'draw'}
        canvasWidth={doc.canvasWidth}
        canvasHeight={doc.canvasHeight}
        onCommit={(res) => commitOverlayDrawingLayer(res, 'Drawing')}
        onClose={() => setOverlayModal(null)}
      />

      <BezierCurveModal
        open={overlayModal === 'bezier'}
        canvasWidth={doc.canvasWidth}
        canvasHeight={doc.canvasHeight}
        onCommit={(res) => commitOverlayDrawingLayer(res, 'Bezier Curve')}
        onClose={() => setOverlayModal(null)}
      />

      <InteractiveEraserModal
        open={overlayModal === 'interactive_eraser'}
        layer={selectedImage}
        onCommitDataUrl={(nextDataUrl) => {
          if (selectedImage) updateLayer(selectedImage.id, { imageDataUrl: nextDataUrl }, true);
        }}
        onClose={() => setOverlayModal(null)}
      />

      {overlayModal === 'about' && (
        <div className="modal-backdrop" onClick={() => setOverlayModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>About LumaLab Web</strong>
              <button type="button" className="icon-btn" onClick={() => setOverlayModal(null)}><CloseIcon /></button>
            </div>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <strong>LumaLab Studio PWA v{APP_VERSION}</strong><br />
              Offline-first monochrome graphic design studio compatible with LumaLab Android `.llp` &amp; `.llpack` offline packs.
            </p>
          </div>
        </div>
      )}

      <OfflinePacksModal open={packsModalOpen} onClose={() => setPacksModalOpen(false)} snapshot={assetSnapshot} />
      <InstallPromptModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
        onTriggerNativeInstall={async () => {
          if (!deferredPrompt) return;
          await deferredPrompt.prompt();
          await deferredPrompt.userChoice;
          setDeferredPrompt(null);
        }}
      />

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}
