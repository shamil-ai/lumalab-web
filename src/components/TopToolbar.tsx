import { useEffect, useRef, useState } from 'react';
import {
  AddIcon,
  GridIcon,
  LayersStackIcon,
  LumaLabWordmark,
  MagnetIcon,
  MoreVertIcon,
  ProjectsSquareIcon,
  QuickDeleteTrashIcon,
  QuickEditPencilIcon,
  QuoteDocIcon,
  RedoIcon,
  SaveIcon,
  ShareNodesIcon,
  UndoIcon,
  ZoomIcon
} from './LumaIcons';

interface TopToolbarProps {
  hasSelection: boolean;
  canUndo: boolean;
  canRedo: boolean;
  zoomEnabled: boolean;
  zoomPercent: number;
  isGridEnabled: boolean;
  isMagnetEnabled: boolean;
  isLayersOpen: boolean;
  downloadedPacksCount: number;
  totalPacksCount: number;
  isStandalone: boolean;
  onAddText: () => void;
  onAddDate: () => void;
  onOpenStickers: () => void;
  onOpenShapes: () => void;
  onPickGalleryImage: () => void;
  onOpenDraw: () => void;
  onImportLlp: () => void;
  onOpenPresetsModal: () => void;
  onOpenQuotesModal: () => void;
  onUseBgFromGallery: () => void;
  onSaveOfflineProject: () => void;
  onSaveAsLlp: () => void;
  onOpenExportModal: () => void;
  onOpenProjectsModal: () => void;
  onShareQuick: () => void;
  onOpenAiInfo: () => void;
  onOpenPacksModal: () => void;
  onOpenInstallModal: () => void;
  onOpenCanvasSizeModal: () => void;
  onOpenAboutModal: () => void;
  onQuickEdit: () => void;
  onQuickDelete: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleZoom: () => void;
  onResetZoom: () => void;
  onToggleGrid: () => void;
  onToggleMagnet: () => void;
  onToggleLayers: () => void;
}

type OpenMenu = 'none' | 'add' | 'save' | 'more';

export function TopToolbar({
  hasSelection,
  canUndo,
  canRedo,
  zoomEnabled,
  zoomPercent,
  isGridEnabled,
  isMagnetEnabled,
  isLayersOpen,
  downloadedPacksCount,
  totalPacksCount,
  isStandalone,
  onAddText,
  onAddDate,
  onOpenStickers,
  onOpenShapes,
  onPickGalleryImage,
  onOpenDraw,
  onImportLlp,
  onOpenPresetsModal,
  onOpenQuotesModal,
  onUseBgFromGallery,
  onSaveOfflineProject,
  onSaveAsLlp,
  onOpenExportModal,
  onOpenProjectsModal,
  onShareQuick,
  onOpenAiInfo,
  onOpenPacksModal,
  onOpenInstallModal,
  onOpenCanvasSizeModal,
  onOpenAboutModal,
  onQuickEdit,
  onQuickDelete,
  onUndo,
  onRedo,
  onToggleZoom,
  onResetZoom,
  onToggleGrid,
  onToggleMagnet,
  onToggleLayers
}: TopToolbarProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>('none');
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenu === 'none') return;
    const onDocDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
    };
    window.addEventListener('pointerdown', onDocDown);
    return () => window.removeEventListener('pointerdown', onDocDown);
  }, [openMenu]);

  const toggleMenu = (m: OpenMenu) => setOpenMenu((cur) => (cur === m ? 'none' : m));

  return (
    <header ref={barRef} className="android-top-bar">
      {/* ROW 1: +, Save, Projects, Quote/Presets, Share, ✦ AI, ⋮ */}
      <div className="android-top-row1">
        <div className="top-menu-anchor">
          <button
            type="button"
            className={`top-flat-btn ${openMenu === 'add' ? 'active' : ''}`}
            onClick={() => toggleMenu('add')}
            title="Add"
          >
            <AddIcon size={20} />
          </button>
          {openMenu === 'add' && (
            <div className="top-dropdown" style={{ left: 0 }}>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onAddText(); }}>
                <span>Text</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onAddDate(); }}>
                <span>Current Date</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenStickers(); }}>
                <span>Stickers</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenShapes(); }}>
                <span>Shapes</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onPickGalleryImage(); }}>
                <span>From Gallery</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenDraw(); }}>
                <span>Draw</span>
              </button>
              <div className="flat-h-divider" />
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onImportLlp(); }}>
                <span>Open .llp File</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenQuotesModal(); }}>
                <span>Quotes</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenPresetsModal(); }}>
                <span>Presets &amp; Templates</span>
              </button>
            </div>
          )}
        </div>

        <div className="top-menu-anchor">
          <button
            type="button"
            className={`top-flat-btn ${openMenu === 'save' ? 'active' : ''}`}
            onClick={() => toggleMenu('save')}
            title="Save"
          >
            <SaveIcon size={20} />
          </button>
          {openMenu === 'save' && (
            <div className="top-dropdown" style={{ left: -24 }}>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onSaveOfflineProject(); }}>
                <span>Save</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onSaveOfflineProject(); }}>
                <span>Save as project</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenExportModal(); }}>
                <span>Save as image</span>
              </button>
              <div className="flat-h-divider" />
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onSaveAsLlp(); }}>
                <span>Save as .llp</span>
              </button>
            </div>
          )}
        </div>

        <button type="button" className="top-flat-btn" onClick={onOpenProjectsModal} title="My Projects">
          <ProjectsSquareIcon size={19} />
        </button>

        <button type="button" className="top-flat-btn" onClick={onOpenQuotesModal} title="Quotes Library">
          <QuoteDocIcon size={19} />
        </button>

        <button type="button" className="top-flat-btn" onClick={onShareQuick} title="Share / Export">
          <ShareNodesIcon size={19} />
        </button>

        <button type="button" className="top-ai-pill" onClick={onOpenAiInfo} title="AI Studio">
          ✦ AI
        </button>

        <div className="top-menu-anchor">
          <button
            type="button"
            className={`top-flat-btn ${openMenu === 'more' ? 'active' : ''}`}
            onClick={() => toggleMenu('more')}
            title="Menu"
          >
            <MoreVertIcon size={20} />
          </button>
          {openMenu === 'more' && (
            <div className="top-dropdown" style={{ right: 0 }}>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onUseBgFromGallery(); }}>
                <span>Use Image From Gallery</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenQuotesModal(); }}>
                <span>Quotes</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenExportModal(); }}>
                <span>Export Image</span>
              </button>
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenCanvasSizeModal(); }}>
                <span>Image Size</span>
              </button>
              <div className="flat-h-divider" />
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenPacksModal(); }}>
                <span>Offline Packs ({downloadedPacksCount}/{totalPacksCount})</span>
              </button>
              {!isStandalone && (
                <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenInstallModal(); }}>
                  <span>Install App (Offline)</span>
                </button>
              )}
              <div className="flat-h-divider" />
              <button type="button" className="top-drop-item" onClick={() => { setOpenMenu('none'); onOpenAboutModal(); }}>
                <span>About v1.1.0</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flat-h-divider" />

      {/* ROW 2: [Edit | Delete] pill + Center LumaLab wordmark + Undo, Redo, Zoom, Grid, Magnet, Layers */}
      <div className="android-top-row2">
        <div className="quick-edit-capsule">
          <button
            type="button"
            className="quick-capsule-btn"
            disabled={!hasSelection}
            onClick={onQuickEdit}
            title="Edit selected"
          >
            <QuickEditPencilIcon size={17} />
          </button>
          <span className="quick-capsule-sep" />
          <button
            type="button"
            className="quick-capsule-btn"
            disabled={!hasSelection}
            onClick={onQuickDelete}
            title="Delete selected"
          >
            <QuickDeleteTrashIcon size={16} />
          </button>
        </div>

        <LumaLabWordmark />

        <div className="row2-right-actions">
          <button type="button" className="row2-icon-btn" disabled={!canUndo} onClick={onUndo} title="Undo">
            <UndoIcon size={17} color={canUndo ? '#ffffff' : '#777777'} />
          </button>
          <button type="button" className="row2-icon-btn" disabled={!canRedo} onClick={onRedo} title="Redo">
            <RedoIcon size={17} color={canRedo ? '#ffffff' : '#777777'} />
          </button>

          <div className={`top-zoom-pill ${zoomEnabled ? 'on' : ''}`}>
            <button type="button" className="top-zoom-btn" onClick={onToggleZoom} title="Toggle Zoom Mode">
              <ZoomIcon size={16} color={zoomEnabled ? '#111111' : '#c4c8d0'} />
            </button>
            {(zoomEnabled || zoomPercent !== 100) && (
              <button type="button" className="top-zoom-pct" onClick={onResetZoom} title="Tap to reset 100%">
                {zoomPercent}%
              </button>
            )}
          </div>

          <button
            type="button"
            className={`row2-icon-btn ${isGridEnabled ? 'active' : ''}`}
            onClick={onToggleGrid}
            title="Grid"
          >
            <GridIcon size={17} />
          </button>
          <button
            type="button"
            className={`row2-icon-btn ${isMagnetEnabled ? 'active' : ''}`}
            onClick={onToggleMagnet}
            title="Magnet Snap"
          >
            <MagnetIcon size={17} />
          </button>
          <button
            type="button"
            className={`row2-icon-btn ${isLayersOpen ? 'active' : ''}`}
            onClick={onToggleLayers}
            title="Layers"
          >
            <LayersStackIcon size={18} />
          </button>
        </div>
      </div>

      <div className="flat-h-divider" />
    </header>
  );
}
