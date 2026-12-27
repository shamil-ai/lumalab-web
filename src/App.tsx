import { useCallback, useEffect, useState } from 'react';
import {
  CloudDownload,
  Download,
  FileArchive,
  MoreVertical,
  Redo2,
  Save,
  Search,
  Smartphone,
  Undo2,
  X
} from 'lucide-react';
import { EditorCanvas } from './components/EditorCanvas';
import {
  BeforeInstallPromptEvent,
  InstallPromptModal,
  isStandalonePwa
} from './components/InstallPromptModal';
import { OfflinePacksModal } from './components/OfflinePacksModal';
import { ToolPanels } from './components/ToolPanels';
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
  CanvasLayer,
  CustomFontRecord,
  EditorTab,
  GradientConfig,
  ImageLayer,
  ProjectDocument,
  SavedProjectSummary,
  ShapeKind,
  ShapeLayer,
  TextLayer
} from './types/editor';

const MAX_HISTORY = 25;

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
        text: 'LumaLab Studio',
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
  const [activeTab, setActiveTab] = useState<EditorTab>('text');

  const [zoomEnabled, setZoomEnabled] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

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
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [exportTransparent, setExportTransparent] = useState(false);

  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedStandalone, setInstalledStandalone] = useState<boolean>(isStandalonePwa);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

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
    const onAppInstalled = () => {
      setInstalledStandalone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    listProjectsFromDb().then(setSavedProjects);
    listCustomFontsFromDb().then(async (fonts) => {
      for (const f of fonts) await registerCustomFontFace(f);
      setCustomFonts(fonts);
    });
  }, []);

  const pushHistorySnapshot = useCallback(() => {
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), doc]);
    setRedoStack([]);
  }, [doc]);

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

  const addTextLayer = () => {
    pushHistorySnapshot();
    const id = `txt_${Date.now()}`;
    const layer: TextLayer = {
      id,
      type: 'text',
      name: `Text ${doc.layers.length + 1}`,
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
      text: 'New Text',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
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
    setActiveTab('text');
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
      setActiveTab('image');
    } catch {
      showToast('Could not import image.');
    }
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
    showToast(`Added: ${item.title}`);
  };

  const handleSelectBgAsset = async (packId: string, item: ManifestAssetItem) => {
    const dataUrl = await AssetPackManager.getAssetDataUrl(packId, item);
    if (!dataUrl) {
      showToast('Failed to load background pack');
      return;
    }
    pushHistorySnapshot();
    setDoc((p) => ({
      ...p,
      background: { type: 'image', imageDataUrl: dataUrl, assetName: item.title }
    }));
    showToast(`Background: ${item.title}`);
  };

  const handleSelectTextureAsset = async (layerId: string, packId: string, item: ManifestAssetItem) => {
    const dataUrl = await AssetPackManager.getAssetDataUrl(packId, item);
    if (!dataUrl) {
      showToast('Failed to load texture pack');
      return;
    }
    updateLayer(layerId, { textureDataUrl: dataUrl, textureScale: 1 }, true);
    showToast(`Applied texture: ${item.title}`);
  };

  const handleApplyPreset = async (packId: string, item: ManifestAssetItem) => {
    const presetDoc = await AssetPackManager.getAssetJson<Partial<ProjectDocument>>(packId, item);
    if (!presetDoc) {
      showToast('Failed to load preset pack');
      return;
    }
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
    showToast(`Loaded preset: ${item.title}`);
  };

  const handleApplyTextStyle = async (packId: string, item: ManifestAssetItem) => {
    await AssetPackManager.ensurePackDownloaded('fonts_bundled');
    const styleDef = await AssetPackManager.getAssetJson<TextStylePayload>(packId, item);
    if (!styleDef) {
      showToast('Failed to load style pack');
      return;
    }
    const sel = doc.layers.find((l) => l.id === doc.selectedLayerId && l.type === 'text') as TextLayer | undefined;
    const stylePatch: Partial<TextLayer> = {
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
    if (styleDef.fontFamily) stylePatch.fontFamily = styleDef.fontFamily;

    if (sel) {
      updateLayer(sel.id, stylePatch, true);
    } else {
      pushHistorySnapshot();
      const id = `txt_${Date.now()}`;
      const newLayer: TextLayer = {
        id,
        type: 'text',
        name: item.title,
        x: doc.canvasWidth / 2,
        y: doc.canvasHeight / 2,
        width: 720,
        height: 180,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        opacity: 1,
        isVisible: true,
        isLocked: false,
        text: 'Styled Text',
        fontFamily: styleDef.fontFamily || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: 88,
        color: stylePatch.color || '#ffffff',
        gradient: stylePatch.gradient ?? null,
        align: 'center',
        direction: 'auto',
        isBold: stylePatch.isBold ?? true,
        isItalic: stylePatch.isItalic ?? false,
        strokeColor: stylePatch.strokeColor || '#000000',
        strokeWidth: stylePatch.strokeWidth ?? 0,
        shadowColor: stylePatch.shadowColor || '#000000',
        shadowBlur: stylePatch.shadowBlur ?? 0,
        shadowOffsetX: stylePatch.shadowOffsetX ?? 0,
        shadowOffsetY: stylePatch.shadowOffsetY ?? 0,
        letterSpacing: stylePatch.letterSpacing ?? 0,
        lineHeight: 1.25
      };
      setDoc((p) => ({ ...p, layers: [...p.layers, newLayer], selectedLayerId: id }));
    }
    showToast(`Applied style: ${item.title}`);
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
    setActiveTab('shape');
  };

  const duplicateLayer = (layerId: string) => {
    const src = doc.layers.find((l) => l.id === layerId);
    if (!src) return;
    pushHistorySnapshot();
    const copyId = `${src.type}_${Date.now()}`;
    const cloned: CanvasLayer = {
      ...src,
      id: copyId,
      name: `${src.name} Copy`,
      x: src.x + 32,
      y: src.y + 32
    };
    setDoc((p) => ({ ...p, layers: [...p.layers, cloned], selectedLayerId: copyId }));
  };

  const deleteLayer = (layerId: string) => {
    pushHistorySnapshot();
    setDoc((p) => {
      const next = p.layers.filter((l) => l.id !== layerId);
      const nextSel = p.selectedLayerId === layerId ? next[next.length - 1]?.id ?? null : p.selectedLayerId;
      return { ...p, layers: next, selectedLayerId: nextSel };
    });
  };

  const moveLayerOrder = (layerId: string, delta: -1 | 1) => {
    const idx = doc.layers.findIndex((l) => l.id === layerId);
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
    try {
      const { dataUrl } = await renderExportBlob('image/png', false, 480);
      await saveProjectToDb(doc, dataUrl);
      const list = await listProjectsFromDb();
      setSavedProjects(list);
      showToast('Saved offline in IndexedDB');
    } catch {
      showToast('Save failed');
    }
  };

  const handleSaveAsLlp = async () => {
    try {
      const { blob: previewBlob } = await renderExportBlob('image/png', false, 640);
      const llpBlob = await exportProjectToLlpBlob(doc, previewBlob);
      const safeName = (doc.projectName || 'LumaLab').replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerBlobDownload(llpBlob, `${safeName}.llp`);
      showToast('Downloaded .llp project bundle');
    } catch {
      showToast('Failed to export .llp');
    }
  };

  const handleExportImage = async () => {
    try {
      const { blob } = await renderExportBlob(exportFormat, exportTransparent);
      const ext = exportFormat === 'image/jpeg' ? 'jpg' : exportFormat === 'image/webp' ? 'webp' : 'png';
      const safeName = (doc.projectName || 'LumaLab').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const fileName = `${safeName}.${ext}`;

      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (isLowMemoryOrIosDevice() && typeof File !== 'undefined' && nav.share && nav.canShare) {
        const file = new File([blob], fileName, { type: exportFormat });
        if (nav.canShare({ files: [file] })) {
          await nav.share({ files: [file], title: fileName });
          setExportModalOpen(false);
          return;
        }
      }
      triggerBlobDownload(blob, fileName);
      setExportModalOpen(false);
      showToast(`Exported ${ext.toUpperCase()}`);
    } catch {
      showToast('Export cancelled or failed');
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
      const ok = await registerCustomFontFace(record);
      if (!ok) {
        showToast('Unsupported font file');
        return;
      }
      await saveCustomFontToDb(record);
      setCustomFonts((prev) => [...prev, record]);
      if (doc.selectedLayerId) {
        const sel = doc.layers.find((l) => l.id === doc.selectedLayerId);
        if (sel?.type === 'text') updateLayer(sel.id, { fontFamily: familyName }, true);
      }
      showToast(`Loaded font: ${record.name}`);
    } catch {
      showToast('Font upload failed');
    }
  };

  const handleOpenLayerEdit = (layerId: string) => {
    const l = doc.layers.find((x) => x.id === layerId);
    if (!l) return;
    if (l.type === 'text') setEditingTextId(l.id);
    else if (l.type === 'image') setActiveTab('image');
    else setActiveTab('shape');
  };

  const editingTextLayer = doc.layers.find((l) => l.id === editingTextId && l.type === 'text') as TextLayer | undefined;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-group">
          <img src="./icons/icon-192.png" alt="LumaLab" className="brand-logo" />
          <span className="brand-title">LumaLab</span>
          <span className="version-badge">v{APP_VERSION}</span>
        </div>

        <div className="toolbar-actions">
          <button type="button" className="icon-btn" onClick={handleUndo} disabled={undoStack.length === 0} title="Undo">
            <Undo2 size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={handleRedo} disabled={redoStack.length === 0} title="Redo">
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            className={`icon-btn ${zoomEnabled ? 'active' : ''}`}
            onClick={() => setZoomEnabled((z) => !z)}
            title="Toggle Zoom Mode"
          >
            <Search size={15} />
          </button>
          <button
            type="button"
            className="icon-btn pill-outline"
            onClick={() => setPacksModalOpen(true)}
            title="Offline Assets & Packs"
          >
            <CloudDownload size={14} />
            <span>
              {assetSnapshot.activePackId
                ? `${assetSnapshot.downloadedCount}/${assetSnapshot.totalPacks}…`
                : `${assetSnapshot.downloadedCount}/${assetSnapshot.totalPacks}`}
            </span>
          </button>
          <button type="button" className="icon-btn" onClick={handleSaveOfflineProject} title="Save Project Offline">
            <Save size={15} />
          </button>
          <button type="button" className="icon-btn pill-outline" onClick={handleSaveAsLlp} title="Save as .llp">
            <FileArchive size={14} />
            <span>.llp</span>
          </button>
          <button type="button" className="icon-btn active" onClick={() => setExportModalOpen(true)} title="Export Image">
            <Download size={14} />
            <span>Export</span>
          </button>
          {!installedStandalone && (
            <button
              type="button"
              className="icon-btn pill-outline"
              onClick={() => setInstallModalOpen(true)}
              title="Install App Offline"
            >
              <Smartphone size={14} />
              <span>Install App</span>
            </button>
          )}
          <button type="button" className="icon-btn" onClick={() => setPacksModalOpen(true)} title="Offline Asset Manager">
            <MoreVertical size={15} />
          </button>
        </div>
      </header>

      <div className="main-workspace">
        <EditorCanvas
          doc={doc}
          zoomEnabled={zoomEnabled}
          zoom={zoom}
          panX={panX}
          panY={panY}
          onZoomPanChange={(nz, nx, ny) => {
            setZoom(nz);
            setPanX(nx);
            setPanY(ny);
          }}
          onResetZoom={() => {
            setZoom(1);
            setPanX(0);
            setPanY(0);
          }}
          onSelectLayer={(id) => setDoc((p) => ({ ...p, selectedLayerId: id }))}
          onUpdateLayerLive={(id, patch) => updateLayer(id, patch, false)}
          onCommitHistorySnapshot={pushHistorySnapshot}
          onOpenTextEdit={handleOpenLayerEdit}
          onDuplicateLayer={duplicateLayer}
          onDeleteLayer={deleteLayer}
        />

        <ToolPanels
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          doc={doc}
          assetSnapshot={assetSnapshot}
          customFonts={customFonts}
          savedProjects={savedProjects}
          onAddText={addTextLayer}
          onImportImage={importImageFile}
          onAddShape={addShapeLayer}
          onSelectSticker={handleSelectSticker}
          onSelectBgAsset={handleSelectBgAsset}
          onSelectTextureAsset={handleSelectTextureAsset}
          onApplyPreset={handleApplyPreset}
          onApplyTextStyle={handleApplyTextStyle}
          onOpenPacksModal={() => setPacksModalOpen(true)}
          onUploadFont={handleUploadFont}
          onUpdateLayer={updateLayer}
          onUpdateBackground={(bg) => {
            pushHistorySnapshot();
            setDoc((p) => ({ ...p, background: bg }));
          }}
          onResizeCanvas={(width, height) => {
            pushHistorySnapshot();
            setDoc((p) => ({ ...p, canvasWidth: width, canvasHeight: height }));
          }}
          onMoveLayerOrder={moveLayerOrder}
          onDuplicateLayer={duplicateLayer}
          onDeleteLayer={deleteLayer}
          onSelectLayer={(id) => setDoc((p) => ({ ...p, selectedLayerId: id }))}
          onLoadSavedProject={(summary) => {
            pushHistorySnapshot();
            setDoc(summary.document);
            showToast(`Opened ${summary.projectName}`);
          }}
          onDeleteSavedProject={async (projectId) => {
            await deleteProjectFromDb(projectId);
            setSavedProjects(await listProjectsFromDb());
          }}
          onImportLlpFile={async (file) => {
            try {
              const imported = await importProjectFromLlpFile(file);
              pushHistorySnapshot();
              setDoc(imported);
              showToast(`Imported ${imported.projectName}`);
            } catch {
              showToast('Invalid or corrupted .llp file');
            }
          }}
        />
      </div>

      {/* Text quick-edit modal */}
      {editingTextLayer && (
        <div className="modal-backdrop" onClick={() => setEditingTextId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Edit Text</strong>
              <button type="button" className="icon-btn" onClick={() => setEditingTextId(null)}>
                <X size={16} />
              </button>
            </div>
            <textarea
              rows={4}
              autoFocus
              className="text-input"
              value={editingTextLayer.text}
              onChange={(e) => updateLayer(editingTextLayer.id, { text: e.target.value })}
            />
            <button type="button" className="chip-btn active" onClick={() => setEditingTextId(null)}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Export Image modal */}
      {exportModalOpen && (
        <div className="modal-backdrop" onClick={() => setExportModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Save / Export Artwork</strong>
              <button type="button" className="icon-btn" onClick={() => setExportModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="field-group">
              <div className="field-label"><span>Project Name</span></div>
              <input
                type="text"
                className="text-input"
                value={doc.projectName}
                onChange={(e) => setDoc((p) => ({ ...p, projectName: e.target.value }))}
              />
            </div>
            <div className="field-group">
              <div className="field-label"><span>Format</span></div>
              <div className="control-row">
                {[
                  { id: 'image/png', label: 'PNG' },
                  { id: 'image/jpeg', label: 'JPG' },
                  { id: 'image/webp', label: 'WEBP' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip-btn ${exportFormat === f.id ? 'active' : ''}`}
                    onClick={() => setExportFormat(f.id as typeof exportFormat)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            {exportFormat !== 'image/jpeg' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={exportTransparent}
                  onChange={(e) => setExportTransparent(e.target.checked)}
                />
                <span>Transparent Background</span>
              </label>
            )}
            <button type="button" className="chip-btn active" onClick={handleExportImage} style={{ padding: '10px 14px' }}>
              Save as Image
            </button>
            <button type="button" className="chip-btn" onClick={handleSaveAsLlp} style={{ padding: '9px 14px' }}>
              Save as .llp Bundle
            </button>
          </div>
        </div>
      )}

      <OfflinePacksModal
        open={packsModalOpen}
        onClose={() => setPacksModalOpen(false)}
        snapshot={assetSnapshot}
      />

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
