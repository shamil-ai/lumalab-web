import React, { useState } from 'react';

export interface LumaIconProps {
  size?: number;
  color?: string;
  className?: string;
}

const baseSvg = (
  size: number,
  color: string,
  children: React.ReactNode,
  className?: string
) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: 'block', flexShrink: 0 }}
  >
    {children}
  </svg>
);

const fillSvg = (
  size: number,
  color: string,
  children: React.ReactNode,
  className?: string
) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    className={className}
    style={{ display: 'block', flexShrink: 0 }}
  >
    {children}
  </svg>
);

// ============================================================================
// 1. TOP BAR ROW 1 ICONS (+, Save, Projects/Layers-Sq, Quote, Share, AI, Menu)
// ============================================================================

export const AddIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </>,
    className
  );

export const SaveIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M5 4h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M8 4v5h7V4" />
      <path d="M8 20v-6h8v6" />
    </>,
    className
  );

export const ProjectsSquareIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="11" height="11" rx="2" />
      <path d="M9 19h10V9" />
      <path d="M12 19V9" strokeOpacity="0" />
    </>,
    className
  );

export const QuoteDocIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 12.5c0-1.1.8-2 1.8-2h.4v2H9.6v1.8h1.4v2H9z" fill={color} stroke="none" />
      <path d="M12.8 12.5c0-1.1.8-2 1.8-2h.4v2h-1.6v1.8h1.4v2h-2z" fill={color} stroke="none" />
    </>,
    className
  );

export const ShareNodesIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="17.5" cy="5.5" r="2.2" />
      <circle cx="6.5" cy="12" r="2.2" />
      <circle cx="17.5" cy="18.5" r="2.2" />
      <line x1="8.4" y1="10.9" x2="15.6" y2="6.6" />
      <line x1="8.4" y1="13.1" x2="15.6" y2="17.4" />
    </>,
    className
  );

export const MoreVertIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} className={className} style={{ display: 'block', flexShrink: 0 }}>
    <circle cx="12" cy="5.5" r="1.65" />
    <circle cx="12" cy="12" r="1.65" />
    <circle cx="12" cy="18.5" r="1.65" />
  </svg>
);

// ============================================================================
// 2. TOP BAR ROW 2 ICONS (Edit, Delete, Undo, Redo, Zoom, Grid, Magnet, Layers)
// ============================================================================

export const QuickEditPencilIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5z" />
      <path d="M13.5 6.5l4 4" />
    </>,
    className
  );

export const QuickDeleteTrashIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M5 7h14" />
      <path d="M9 7V4.5h6V7" />
      <path d="M7 7l1 13h8l1-13" />
    </>,
    className
  );

export const UndoIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polyline points="9 14 4 9 9 4" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>,
    className
  );

export const RedoIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polyline points="15 14 20 9 15 4" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </>,
    className
  );

export const ZoomIcon = ({ size = 17, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <line x1="15.2" y1="15.2" x2="20" y2="20" />
      <line x1="8.2" y1="10.5" x2="12.8" y2="10.5" />
      <line x1="10.5" y1="8.2" x2="10.5" y2="12.8" />
    </>,
    className
  );

export const GridIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="16" height="16" rx="1" />
      <line x1="9.3" y1="4" x2="9.3" y2="20" />
      <line x1="14.7" y1="4" x2="14.7" y2="20" />
      <line x1="4" y1="9.3" x2="20" y2="9.3" />
      <line x1="4" y1="14.7" x2="20" y2="14.7" />
    </>,
    className
  );

export const MagnetIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M6 5v7a6 6 0 0 0 12 0V5" />
      <line x1="6" y1="8.5" x2="9.5" y2="8.5" />
      <line x1="14.5" y1="8.5" x2="18" y2="8.5" />
      <line x1="9.5" y1="5" x2="9.5" y2="12" />
      <line x1="14.5" y1="5" x2="14.5" y2="12" />
      <path d="M9.5 12a2.5 2.5 0 0 0 5 0" />
    </>,
    className
  );

export const LayersStackIcon = ({ size = 19, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polygon points="12 4 21 9 12 14 3 9 12 4" />
      <polyline points="3 13 12 18 21 13" />
      <polyline points="3 17 12 22 21 17" />
    </>,
    className
  );

export const LumaLabWordmark = () => {
  const [videoFailed, setVideoFailed] = useState(false);
  if (videoFailed) {
    return (
      <div className="luma-wordmark-wrap" aria-label="LumaLab">
        <span className="luma-wordmark-dot" />
        <span className="luma-wordmark-text">LumaLab</span>
      </div>
    );
  }
  return (
    <div className="luma-wordmark-wrap" aria-label="LumaLab">
      <video
        src="./media/logo_toolbar_loop.mp4"
        autoPlay
        loop
        muted
        playsInline
        disablePictureInPicture
        className="luma-toolbar-video"
        onError={() => setVideoFailed(true)}
      />
    </div>
  );
};

// ============================================================================
// 3. BOTTOM 5-TAB ICONS (Exact Android Shapes, Icon-Only)
// ============================================================================

/** 1. Three overlapping circles (Presets / Themes) */
export const TabPresetsIcon = ({ size = 21, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="12" cy="7.8" r="4.3" />
      <circle cx="8.2" cy="14.6" r="4.3" />
      <circle cx="15.8" cy="14.6" r="4.3" />
    </>,
    className
  );

/** 2. Crisp capital A (Text) */
export const TabTextIcon = ({ size = 21, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ display: 'block', flexShrink: 0 }}>
    <path d="M12 4L5.2 20h2.7l1.55-3.8h5.1L16.1 20h2.7L12 4zm-1.65 9.8L12 9.4l1.65 4.4h-3.3z" fill={color} />
  </svg>
);

/** 3. Hexagon with inner circle (Shapes / Stickers / Elements) */
export const TabShapesIcon = ({ size = 21, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5" />
      <circle cx="12" cy="12" r="3.6" />
    </>,
    className
  );

/** 4. Overlapping squares (Canvas / Background) */
export const TabCanvasBgIcon = ({ size = 21, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="11" height="11" rx="1.2" />
      <rect x="9" y="9" width="11" height="11" rx="1.2" fill="#000" fillOpacity="0.85" />
    </>,
    className
  );

/** 5. Magic wand with sparkles (Adjust / Effects) */
export const TabEffectsIcon = ({ size = 21, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="4" y1="20" x2="15" y2="9" strokeWidth={2.2} />
      <path d="M16.5 3.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill={color} stroke="none" />
      <path d="M8.5 4.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" fill={color} stroke="none" />
      <path d="M19.5 12.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" fill={color} stroke="none" />
    </>,
    className
  );

// ============================================================================
// 4. ALL INNER TOOL TILE ICONS (1:1 Android PixelLab / LumaLab Shapes)
// ============================================================================

export const TextureStripesIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.8" />
      <line x1="4" y1="10" x2="10" y2="4" />
      <line x1="4" y1="16" x2="16" y2="4" />
      <line x1="6" y1="20" x2="20" y2="6" />
      <line x1="12" y1="20" x2="20" y2="12" />
    </>,
    className
  );

export const OpacityHatchedIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill={color} fillOpacity="0.28" stroke="none" />
      <line x1="12" y1="4.5" x2="12" y2="19.5" />
      <line x1="12" y1="8.5" x2="17.8" y2="8.5" />
      <line x1="12" y1="12" x2="19.5" y2="12" />
      <line x1="12" y1="15.5" x2="17.8" y2="15.5" />
    </>,
    className
  );

export const BlendingCirclesIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="9.5" cy="10" r="5" />
      <circle cx="14.5" cy="14" r="5" />
    </>,
    className
  );

export const RotateDualIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M5 10a7.5 7.5 0 0 1 13.2-3.2" />
      <polyline points="18.8 3.6 18.6 7.4 14.8 7.1" />
      <path d="M19 14a7.5 7.5 0 0 1-13.2 3.2" />
      <polyline points="5.2 20.4 5.4 16.6 9.2 16.9" />
    </>,
    className
  );

export const MaskBezAIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M8 16l4-10 4 10" />
      <line x1="9.2" y1="13.2" x2="14.8" y2="13.2" />
      <path d="M3.5 18.5c3.5-4 13.5-4 17 0" strokeDasharray="2 2" />
      <rect x="2.5" y="17.5" width="3" height="3" fill={color} />
      <rect x="18.5" y="17.5" width="3" height="3" fill={color} />
    </>,
    className
  );

export const FontAbIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ display: 'block', flexShrink: 0 }}>
    <text x="2.5" y="17.5" fill={color} fontSize="13.5" fontWeight="800" fontFamily="serif">Ab</text>
  </svg>
);

export const FormatBIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ display: 'block', flexShrink: 0 }}>
    <text x="6.5" y="18" fill={color} fontSize="16" fontWeight="900" fontFamily="sans-serif">B</text>
    <line x1="5.5" y1="20.2" x2="18.5" y2="20.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const CurveAbcIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M4 16.5c4-6 12-6 16 0" strokeDasharray="2.2 2" />
      <text x="4.5" y="11" fill={color} stroke="none" fontSize="8" fontWeight="700">a</text>
      <text x="10.2" y="8.8" fill={color} stroke="none" fontSize="8" fontWeight="700">b</text>
      <text x="15.8" y="11" fill={color} stroke="none" fontSize="8" fontWeight="700">c</text>
    </>,
    className
  );

export const EditIcon = QuickEditPencilIcon;
export const DeleteIcon = QuickDeleteTrashIcon;

export const CopyIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="8" y="8" width="11" height="11" rx="1.2" />
      <path d="M5 15V5h10" />
    </>,
    className
  );

export const ToFrontIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="9" width="9" height="9" fill={color} fillOpacity="0.22" />
      <polyline points="10 9 10 5 19 5 19 14 13 14" />
    </>,
    className
  );

export const ToBackIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="11" y="11" width="9" height="9" />
      <polyline points="4 13 4 4 13 4 13 11" />
      <line x1="4" y1="13" x2="11" y2="13" />
    </>,
    className
  );

export const PositionIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="12" y1="3" x2="12" y2="21" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <polyline points="9.5 5.5 12 3 14.5 5.5" />
      <polyline points="9.5 18.5 12 21 14.5 18.5" />
      <polyline points="5.5 9.5 3 12 5.5 14.5" />
      <polyline points="18.5 9.5 21 12 18.5 14.5" />
    </>,
    className
  );

export const RelPosIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.4" />
      <rect x="9" y="9.5" width="6" height="5" fill={color} />
    </>,
    className
  );

export const SizeIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <text x="3" y="18" fill={color} stroke="none" fontSize="11" fontWeight="700">T</text>
      <text x="11" y="18" fill={color} stroke="none" fontSize="17" fontWeight="800">T</text>
    </>,
    className
  );

export const PaddingIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="4" y1="5" x2="4" y2="19" />
      <line x1="20" y1="5" x2="20" y2="19" />
      <line x1="7" y1="12" x2="17" y2="12" />
      <polyline points="9.5 9.5 7 12 9.5 14.5" />
      <polyline points="14.5 9.5 17 12 14.5 14.5" />
    </>,
    className
  );

export const ColorDropIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M12 3.2l5.2 6.2a7 7 0 1 1-10.4 0z" />
      <path d="M8.5 14.2a3.5 3.5 0 0 0 3.5 3.3" />
    </>,
    className
  );

export const AlignIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="7" y1="10" x2="17" y2="10" />
      <line x1="4" y1="14" x2="20" y2="14" />
      <line x1="7" y1="18" x2="17" y2="18" />
    </>,
    className
  );

export const SpacingIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <text x="3.5" y="13.5" fill={color} stroke="none" fontSize="10" fontWeight="700">A</text>
      <text x="14.5" y="13.5" fill={color} stroke="none" fontSize="10" fontWeight="700">B</text>
      <line x1="5" y1="18" x2="19" y2="18" />
      <polyline points="7.5 16 5 18 7.5 20" />
      <polyline points="16.5 16 19 18 16.5 20" />
    </>,
    className
  );

export const LineSpacingIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="10" y1="6.5" x2="20" y2="6.5" />
      <line x1="10" y1="12" x2="20" y2="12" />
      <line x1="10" y1="17.5" x2="20" y2="17.5" />
      <line x1="5.5" y1="6" x2="5.5" y2="18" />
      <polyline points="3.5 8 5.5 5.5 7.5 8" />
      <polyline points="3.5 16 5.5 18.5 7.5 16" />
    </>,
    className
  );

export const StrokeIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="12" cy="12" r="7.5" strokeWidth={2.5} />
      <circle cx="12" cy="12" r="4" strokeWidth={1.3} />
    </>,
    className
  );

export const ShadowIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="13.5" cy="13.5" r="5.5" strokeDasharray="2 2" strokeOpacity="0.65" />
      <circle cx="10.2" cy="10.2" r="5.5" fill={color} fillOpacity="0.2" />
    </>,
    className
  );

export const InnerShadowIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M7.5 14a5.5 5.5 0 0 1 6.5-6.5" strokeWidth={2.2} />
    </>,
    className
  );

export const Text3dIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ display: 'block', flexShrink: 0 }}>
    <text x="5" y="18.5" fill={color} fillOpacity="0.32" fontSize="12" fontWeight="900">3D</text>
    <text x="3.5" y="16.8" fill={color} fontSize="12" fontWeight="900">3D</text>
  </svg>
);

export const Rotate3dIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <ellipse cx="12" cy="12" rx="8.5" ry="3.8" />
      <line x1="12" y1="3.5" x2="12" y2="20.5" strokeDasharray="2 2" />
    </>,
    className
  );

export const EmbossIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polygon points="12 4 20 8.5 20 15.5 12 20 4 15.5 4 8.5" />
      <polyline points="4 8.5 12 13 20 8.5" />
      <line x1="12" y1="13" x2="12" y2="20" />
    </>,
    className
  );

export const PerspectiveIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polygon points="6.5 5 17.5 5 20 19 4 19" />
      <line x1="8" y1="11.5" x2="16" y2="11.5" />
    </>,
    className
  );

export const ReflectionIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <polygon points="6.5 4.5 17.5 4.5 15.5 10.5 8.5 10.5" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" />
      <polygon points="8.5 13.5 15.5 13.5 17.5 19.5 6.5 19.5" strokeOpacity="0.48" />
    </>,
    className
  );

export const StickersIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="9.3" cy="10" r="1" fill={color} stroke="none" />
      <circle cx="14.7" cy="10" r="1" fill={color} stroke="none" />
      <path d="M8.8 13.8c.9 1.3 2 2 3.2 2s2.3-.7 3.2-2" />
    </>,
    className
  );

export const ImportIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.6" />
      <circle cx="8.5" cy="9.5" r="1.2" fill={color} stroke="none" />
      <polyline points="5 17 10 12 13.5 15 16.5 12.2 19.5 16" />
    </>,
    className
  );

export const DrawIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M16 4l4 4-9.5 9.5L5 19l1.5-5.5z" />
      <path d="M4 20c3-1.5 6 1.5 9 0" strokeOpacity="0.55" />
    </>,
    className
  );

export const ShapesIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="10" width="9" height="9" rx="1" />
      <circle cx="15.5" cy="8.5" r="4.5" />
    </>,
    className
  );

export const BezierIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M5 17C5 9 19 15 19 7" />
      <rect x="3.2" y="15.2" width="3.6" height="3.6" fill={color} />
      <rect x="17.2" y="5.2" width="3.6" height="3.6" fill={color} />
      <circle cx="12" cy="11" r="1.8" />
    </>,
    className
  );

export const ArrowIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="5" y1="19" x2="19" y2="5" />
      <polyline points="11 5 19 5 19 13" />
    </>,
    className
  );

export const CropIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M7 3v14h14" />
      <path d="M3 7h14v14" />
    </>,
    className
  );

/** Exact Android res/drawable/ic_modern_erase.xml */
export const EraseIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M17.73,12.02 L19.71,10.04 C21.27,8.48 21.27,5.95 19.71,4.39 C18.15,2.83 15.62,2.83 14.06,4.39 L12.08,6.37 L17.73,12.02 Z M10.67,7.78 L4.49,13.96 C2.93,15.52 2.93,18.05 4.49,19.61 C6.05,21.17 8.58,21.17 10.14,19.61 L16.32,13.43 L10.67,7.78 Z M11.5,14.5 C10.95,14.5 10.5,14.05 10.5,13.5 C10.5,12.95 10.95,12.5 11.5,12.5 C12.05,12.5 12.5,12.95 12.5,13.5 C12.5,14.05 12.05,14.5 11.5,14.5 Z M13.5,12.5 C12.95,12.5 12.5,12.05 12.5,11.5 C12.5,10.95 12.95,10.5 13.5,10.5 C14.05,10.5 14.5,10.95 14.5,11.5 C14.5,12.05 14.05,12.5 13.5,12.5 Z M9.5,16.5 C8.95,16.5 8.5,16.05 8.5,15.5 C8.5,14.95 8.95,14.5 9.5,14.5 C10.05,14.5 10.5,14.95 10.5,15.5 C10.5,16.05 10.05,16.5 9.5,16.5 Z" />,
    className
  );

/** Exact Android LumaLabIcons.Adjust */
export const ColorFiltersIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
      <line x1="9" y1="5" x2="9" y2="9" strokeWidth={2.2} />
      <line x1="15" y1="10" x2="15" y2="14" strokeWidth={2.2} />
      <line x1="11" y1="15" x2="11" y2="19" strokeWidth={2.2} />
    </>,
    className
  );

export const BgColorIcon = ColorDropIcon;

export const TransparentCheckerIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <rect x="4" y="4" width="4" height="4" fill={color} stroke="none" />
      <rect x="12" y="4" width="4" height="4" fill={color} stroke="none" />
      <rect x="8" y="8" width="4" height="4" fill={color} stroke="none" />
      <rect x="16" y="8" width="4" height="4" fill={color} stroke="none" />
      <rect x="4" y="12" width="4" height="4" fill={color} stroke="none" />
      <rect x="12" y="12" width="4" height="4" fill={color} stroke="none" />
      <rect x="8" y="16" width="4" height="4" fill={color} stroke="none" />
      <rect x="16" y="16" width="4" height="4" fill={color} stroke="none" />
    </>,
    className
  );

export const ImageSizeIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <polyline points="14 8 17 8 17 11" />
      <polyline points="10 16 7 16 7 13" />
    </>,
    className
  );

export const FromGalleryIcon = ImportIcon;

/** Exact Android res/drawable/pl_controls_brightness.xml */
export const BrightnessIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M12,7c-2.76,0 -5,2.24 -5,5s2.24,5 5,5 5,-2.24 5,-5 -2.24,-5 -5,-5zM2,13h2c0.55,0 1,-0.45 1,-1s-0.45,-1 -1,-1L2,11c-0.55,0 -1,0.45 -1,1s0.45,1 1,1zM20,13h2c0.55,0 1,-0.45 1,-1s-0.45,-1 -1,-1h-2c-0.55,0 -1,0.45 -1,1s0.45,1 1,1zM11,2v2c0,0.55 0.45,1 1,1s1,-0.45 1,-1L13,2c0,-0.55 -0.45,-1 -1,-1s-1,0.45 -1,1zM11,20v2c0,0.55 0.45,1 1,1s1,-0.45 1,-1v-2c0,-0.55 -0.45,-1 -1,-1s-1,0.45 -1,1zM5.99,4.58c-0.39,-0.39 -1.03,-0.39 -1.41,0 -0.39,0.39 -0.39,1.03 0,1.41l1.06,1.06c0.39,0.39 1.03,0.39 1.41,0s0.39,-1.03 0,-1.41L5.99,4.58zM18.36,16.95c-0.39,-0.39 -1.03,-0.39 -1.41,0 -0.39,0.39 -0.39,1.03 0,1.41l1.06,1.06c0.39,0.39 1.03,0.39 1.41,0 0.39,-0.39 0.39,-1.03 0,-1.41l-1.06,-1.06zM19.42,5.99c0.39,-0.39 0.39,-1.03 0,-1.41 -0.39,-0.39 -1.03,-0.39 -1.41,0l-1.06,1.06c-0.39,0.39 -0.39,1.03 0,1.41s1.03,0.39 1.41,0l1.06,-1.06zM7.05,18.36c0.39,-0.39 0.39,-1.03 0,-1.41 -0.39,-0.39 -1.03,-0.39 -1.41,0l-1.06,1.06c-0.39,0.39 -0.39,1.03 0,1.41s1.03,0.39 1.41,0l1.06,-1.06z" />,
    className
  );

/** Exact Android res/drawable/pl_controls_contrast.xml */
export const ContrastIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM13,19.93c-3.95,-0.49 -7,-3.85 -7,-7.93 0,-4.08 3.05,-7.44 7,-7.93v15.86z" />,
    className
  );

/** Exact Android res/drawable/pl_controls_hue.xml */
export const HueIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM12,20L12,4c4.41,0 8,3.59 8,8s-3.59,8 -8,8z" />,
    className
  );

/** Exact Android res/drawable/pl_controls_saturation.xml */
export const SaturationIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M12,2.69l5.66,5.66c3.12,3.12 3.12,8.19 0,11.31 -1.56,1.56 -3.61,2.34 -5.66,2.34s-4.1,-0.78 -5.66,-2.34c-3.12,-3.12 -3.12,-8.19 0,-11.31L12,2.69zM12,18c2.21,0 4,-1.79 4,-4h-8c0,2.21 1.79,4 4,4z" />,
    className
  );

/** Exact Android res/drawable/ic_pipette.xml */
export const PipetteIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <path d="M19.35,4.65 C18.18,3.48 16.28,3.48 15.11,4.65 L12.99,6.77 L11.58,5.36 L10.17,6.77 L11.58,8.18 L4.16,15.6 C3.79,15.97 3.55,16.45 3.49,16.97 L3.04,20.06 C2.97,20.57 3.43,21.03 3.94,20.96 L7.03,20.51 C7.55,20.45 8.03,20.21 8.4,19.84 L15.82,12.42 L17.23,13.83 L18.64,12.42 L17.23,11.01 L19.35,8.89 C20.52,7.72 20.52,5.82 19.35,4.65 Z M7.0,18.42 L5.15,18.85 L5.58,17.0 L13.0,9.58 L14.42,11.0 L7.0,18.42 Z" />,
    className
  );

/** Exact Android res/drawable/ic_paint_bucket.xml */
export const PaintBucketIcon = ({ size = 20, color = '#fff', className }: LumaIconProps) =>
  fillSvg(
    size,
    color,
    <>
      <path d="M16.56,8.94 L7.62,0 L6.21,1.41 L8.59,3.79 L3.44,8.94 C2.85,9.53 2.85,10.48 3.44,11.06 L8.94,16.56 C9.23,16.85 9.61,17 10,17 C10.39,17 10.77,16.85 11.06,16.56 L16.56,11.06 C17.15,10.48 17.15,9.53 16.56,8.94 Z M5.21,10 L10,5.21 L14.79,10 H5.21 Z M19,11.5 C19,11.5 17,13.67 17,15 C17,16.1 17.9,17 19,17 C20.1,17 21,16.1 21,15 C21,13.67 19,11.5 19,11.5 Z" />
      <path d="M2,20 H22 V23 H2 Z" />
    </>,
    className
  );

export const Shadow3dIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M6 12h12" />
      <ellipse cx="12" cy="17.5" rx="7.5" ry="2.2" fill={color} fillOpacity="0.32" />
      <text x="6" y="10.5" fill={color} stroke="none" fontSize="9.5" fontWeight="900">3D</text>
    </>,
    className
  );

export const VignetteIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.6" />
      <ellipse cx="12" cy="12" rx="5.2" ry="5.2" strokeDasharray="2 2" />
    </>,
    className
  );

export const NoiseIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} className={className} style={{ display: 'block', flexShrink: 0 }}>
    <rect x="4" y="4" width="16" height="16" rx="1.6" fill="none" stroke={color} strokeWidth="1.85" />
    <circle cx="8" cy="8.5" r="1" />
    <circle cx="14" cy="8" r="1" />
    <circle cx="11.5" cy="11.5" r="1" />
    <circle cx="16.2" cy="12.5" r="1" />
    <circle cx="8.2" cy="14.5" r="1" />
    <circle cx="13.8" cy="16" r="1" />
  </svg>
);

export const StripesIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="4" y="4" width="16" height="16" rx="1.6" />
      <line x1="4" y1="8.5" x2="20" y2="8.5" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="15.5" x2="20" y2="15.5" />
    </>,
    className
  );

export const StylesStarIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={{ display: 'block', flexShrink: 0 }}>
    <text x="4" y="18" fill={color} fontSize="13.5" fontWeight="800" fontStyle="italic">S</text>
    <path d="M16.5 4.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill={color} />
  </svg>
);

export const TextBgIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill={color} fillOpacity="0.22" />
      <path d="M9.5 15l2.5-6.5L14.5 15" />
      <line x1="10.2" y1="13" x2="13.8" y2="13" />
    </>,
    className
  );

export const FromCameraIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <path d="M4 7.5h3.5l1.5-2h6l1.5 2H20v11H4z" />
      <circle cx="12" cy="13" r="3" />
    </>,
    className
  );

export const EraseColorIcon = ({ size = 22, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <circle cx="10.5" cy="12" r="6" />
      <line x1="15.5" y1="7" x2="19.5" y2="17" strokeWidth={2} />
      <line x1="19.5" y1="7" x2="15.5" y2="17" strokeWidth={2} />
    </>,
    className
  );

export const CheckIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(size, color, <polyline points="5 12.5 10 17.5 19 7" />, className);

export const CloseIcon = ({ size = 18, color = '#fff', className }: LumaIconProps) =>
  baseSvg(
    size,
    color,
    <>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </>,
    className
  );
