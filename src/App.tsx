import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BezierPoint,
  BrushSettings,
  ClipboardData,
  CloneStampSettings,
  CodeStylePreset,
  ColorHSL,
  CropRect,
  DEFAULT_EFFECTS,
  DEFAULT_TRANSFORM_3D,
  EditorLayer,
  EditorPage,
  EffectLayer,
  EffectMaskShape,
  ExtractedSwatch,
  FillMode,
  GradientConfig,
  LayerEffects,
  LibraryImageItem,
  PatternBrushSettings,
  RasterLayer,
  SelectionActionId,
  SelectionBooleanMode,
  ShapeBooleanOp,
  StrokePoint,
  SVG_MASK_PRESETS,
  ToolId,
  Transform3D,
  UITheme,
  VectorPenSettings,
  VectorPointRef,
  VectorStrokeMeta,
  WebImageResult,
  WorkspaceModeTab,
} from './types/editor';
import {
  applyGradientToCanvas,
  applySelectionErase,
  buildFilterString,
  cloneCanvas,
  combineSelectionMasks,
  createBackgroundSelectionMask,
  createBezierSelectionMask,
  createCanvas,
  createFullSelectionMask,
  createPolygonSelectionMask,
  cropCanvasToRect,
  fillSelectionOnCanvas,
  floodFillByColorOnCanvas,
  getContentBounds,
  hasActive3DTransform,
  invertMaskCanvas,
  isMaskNonEmpty,
  removeBackgroundFromCanvas,
  renderComposite,
  separateSelectionFromCanvas,
  sliceCanvasByLine,
  sliceCanvasByPolygon,
} from './utils/canvasOps';
import {
  applyAdvancedColorGradingToCanvas,
  hasAdvancedPixelEffects,
  replaceColorOnCanvas,
  swapPaletteColorsOnCanvas,
} from './utils/colorFilters';
import { ColorEditorSubTab } from './components/ImageColorEditorPanel';
import {
  applyCodeStyleToRasterLayer,
  buildLayersFromCodeStyleSvg,
  SvgShapePreset,
} from './utils/codeStyleEngine';
import {
  ARABIC_CALLIGRAPHY_BRUSHES,
  buildVectorSvgDocument,
  DEFAULT_ROTATION_PROFILE,
  estimateRotationProfileFromPath,
  renderCalligraphyStrokeOnCanvas,
  resampleAndSmoothPath,
} from './utils/calligraphyVector';
import { extractPaletteFromCanvas, hexToHsl, hslToHex } from './utils/color';
import {
  cloneLayer,
  clonePage,
  createBlankPage,
  createBlankRasterLayer,
  createEffectLayer,
  createFrostedGlassWindowEffectLayer,
  createGlassBlurWindowsPage,
  createStarterPages,
} from './utils/starterScene';
import { ColorStudioPanel } from './components/ColorStudioPanel';
import { TopToolbar } from './components/TopToolbar';
import { WorkspaceModeTabsBar } from './components/WorkspaceModeTabsBar';
import { WebCodePanel } from './components/WebCodePanel';
import { BlendShapesPanel } from './components/BlendShapesPanel';
import { BottomInspectorBar } from './components/BottomInspectorBar';
import { RightLayersSidebar } from './components/RightLayersSidebar';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { PageFilmstripBar } from './components/PageFilmstripBar';
import { MobilePicsArtDock } from './components/MobilePicsArtDock';
import { RadialPieMenus } from './components/RadialPieMenus';
import { SplitWebBrowserPane } from './components/SplitWebBrowserPane';
import { MaterialForgePanel } from './components/MaterialForgePanel';
import { Leather3DStudioPanel } from './components/Leather3DStudioPanel';
import { GuideModalTab, StudioGuideModal } from './components/StudioGuideModal';
import { CalligraphyStudioControls } from './components/CalligraphyStudioControls';
import { VectorShapesPanel } from './components/VectorShapesPanel';
import {
  ReadyHtmlExportModal,
  ReadyHtmlSourceItem,
} from './components/ReadyHtmlExportModal';
import { GitHubPublishModal } from './components/GitHubPublishModal';
import { WebHtmlEditorModal } from './components/WebHtmlEditorModal';
import {
  DEFAULT_PROCEDURAL_TEXTURE_CONFIG,
  ProceduralVectorTextureConfig,
} from './utils/proceduralVectorTextures';
import { ProfilePoint2D } from './utils/revolve3DSvg';
import {
  buildVectorPenSvgDocument,
  buildVectorPenSvgPath,
  joinOrMergeVectorPaths,
  renderVectorPenToCanvas,
  splitVectorPolygonByLine,
} from './utils/vectorPenMath';
import {
  addPointOnSegment,
  cutSegmentAfter,
  isPointCurved,
  PathBreak,
  separateAtPoint,
  setCornerState,
} from './utils/vectorPointOps';
import { extractSvgShapesFromText, pathDToBezierSubpaths } from './utils/svgBulkImport';
import {
  booleanDivideCanvases,
  booleanIntersectCanvas,
  booleanSubtractCanvas,
  booleanUniteCanvases,
  renderLayerToPageCanvas,
} from './utils/shapeBooleanOps';
import { extractSource as extractBlendSource, renderBlend as renderShapeBlend } from './utils/shapeBlend';
import { buildSingleVectorShapeSvg, VectorizeResult } from './utils/imageToVector';
import {
  buildStarterPatternDataUrl,
  getCachedPatternImage,
  renderPatternAlongPolyline,
  sampleBezierPointsToPolyline,
  trimImageToPatternDataUrl,
} from './utils/patternPathEngine';
import {
  buildShapeSvgMarkup,
  resolveShapePaths,
  VectorShapeItem,
} from './utils/vectorShapesLibrary';
import { playMechanicalKeyDown, playMechanicalKeyUp } from './utils/keyboardSound';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Download,
  Layers,
  Magnet,
  Palette,
  PenTool,
  Shapes,
  X,
} from 'lucide-react';

const MAX_HISTORY = 24;

export default function App() {
  // UI Theme: '1' = Emerald & Cream Light (واحد), '2' = Adobe Dark (اثنين)
  const [theme, setTheme] = useState<UITheme>('1');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Global App Font Scale (controlled by small A / large A inside File menu)
  const [uiFontScale, setUiFontScale] = useState<number>(1);

  // User-Controllable Global UI Density (Default: 10px text, 10px icons, 12px buttons, 12px line-height; Keyboard exempt!)
  const [uiSizing, setUiSizing] = useState<{
    textPx: number;
    iconPx: number;
    btnH: number;
    lineH: number;
  }>(() => {
    try {
      const raw = window.localStorage.getItem('lama_ui_sizing_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.textPx === 'number') {
          return {
            textPx: Math.max(8, Math.min(18, parsed.textPx)),
            iconPx: Math.max(8, Math.min(22, parsed.iconPx ?? 10)),
            btnH: Math.max(12, Math.min(36, parsed.btnH ?? 12)),
            lineH: Math.max(10, Math.min(28, parsed.lineH ?? 12)),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { textPx: 10, iconPx: 10, btnH: 12, lineH: 12 };
  });

  // 5 Top Workspace Mode Tabs (Vector/SVG | Live Effects/Masks | Photo Processing | 3D & Materials | All)
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceModeTab>('all');

  // User-Resizable Panel Dimensions ("حرية تمديد الأشرطة" + Split-Screen Web Browser!)
  const [leftPanelWidth, setLeftPanelWidth] = useState<number>(284);
  const [handMode, setHandMode] = useState<boolean>(false);
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [workspaceView, setWorkspaceView] = useState<'design' | 'code'>('design');
  const [leftPanelTab, setLeftPanelTab] = useState<'color' | 'calligraphy' | 'shapes'>('color');
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(310);
  const [bottomPanelHeight, setBottomPanelHeight] = useState<number | null>(null);
  const [isSplitBrowserOpen, setIsSplitBrowserOpen] = useState<boolean>(false);
  const [splitBrowserWidth, setSplitBrowserWidth] = useState<number>(430);
  const [isMaterialForgeOpen, setIsMaterialForgeOpen] = useState<boolean>(false);
  const [materialForgeWidth, setMaterialForgeWidth] = useState<number>(700);
  const [isLeather3DOpen, setIsLeather3DOpen] = useState<boolean>(false);
  const [leather3DWidth, setLeather3DWidth] = useState<number>(740);
  const [activeResizer, setActiveResizer] = useState<
    'left' | 'right' | 'bottom' | 'split-browser' | 'material-forge' | 'leather-3d' | null
  >(null);
  const resizeDragRef = useRef<{
    edge: 'left' | 'right' | 'bottom' | 'split-browser' | 'material-forge' | 'leather-3d';
    startX: number;
    startY: number;
    startSize: number;
  } | null>(null);

  // Built-in Image Library (populated instantly by pressing Ctrl in Split Web Browser or local upload)
  const [imageLibrary, setImageLibrary] = useState<LibraryImageItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('lama_image_library_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item): item is LibraryImageItem =>
            Boolean(item && typeof item.id === 'string' && typeof item.src === 'string') &&
            (item.src.startsWith('/api/web-images/proxy?') ||
              item.src.startsWith('data:image/') ||
              /^https?:\/\//i.test(item.src))
        )
        .slice(0, 48);
    } catch {
      return [];
    }
  });
  const [ctrlPressPulse, setCtrlPressPulse] = useState<number>(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        'lama_image_library_v1',
        JSON.stringify(imageLibrary.slice(0, 40))
      );
    } catch {
      // ignore storage quota errors gracefully
    }
  }, [imageLibrary]);

  // Sync theme with <html class="dark">
  useEffect(() => {
    const root = document.documentElement;
    if (theme === '2') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Sync global UI font scale & density sizing CSS variables
  useEffect(() => {
    document.documentElement.style.setProperty('--ui-font-scale', uiFontScale.toFixed(3));
  }, [uiFontScale]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--ui-text-px', `${uiSizing.textPx}px`);
    root.style.setProperty('--ui-icon-px', `${uiSizing.iconPx}px`);
    root.style.setProperty('--ui-btn-h', `${uiSizing.btnH}px`);
    root.style.setProperty('--ui-line-h', `${uiSizing.lineH}px`);
    try {
      window.localStorage.setItem('lama_ui_sizing_v1', JSON.stringify(uiSizing));
    } catch {
      // ignore storage errors
    }
  }, [uiSizing]);

  const handleChangeUiSizing = useCallback(
    (patch: Partial<{ textPx: number; iconPx: number; btnH: number; lineH: number }>) => {
      setUiSizing((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleResetUiSizing = useCallback(() => {
    setUiSizing({ textPx: 10, iconPx: 10, btnH: 12, lineH: 12 });
    setToast('تم ضبط المقاسات الافتراضية: خط 10px · أيقونات 10px · أزرار 12px · أسطر 12px');
  }, []);

  const handleDecreaseFontScale = useCallback(() => {
    setUiFontScale((prev) => Math.max(0.72, Number((prev - 0.07).toFixed(2))));
  }, []);

  const handleIncreaseFontScale = useCallback(() => {
    setUiFontScale((prev) => Math.min(1.42, Number((prev + 0.07).toFixed(2))));
  }, []);

  const handleResetFontScale = useCallback(() => {
    setUiFontScale(1);
  }, []);

  const startPanelResize = useCallback(
    (
      edge: 'left' | 'right' | 'bottom' | 'split-browser' | 'material-forge' | 'leather-3d',
      e: React.PointerEvent<HTMLDivElement>
    ) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const startSize =
        edge === 'left'
          ? leftPanelWidth
          : edge === 'right'
            ? rightPanelWidth
            : edge === 'split-browser'
              ? splitBrowserWidth
              : edge === 'material-forge'
                ? materialForgeWidth
                : edge === 'leather-3d'
                  ? leather3DWidth
                  : bottomPanelHeight ?? 88;
      resizeDragRef.current = {
        edge,
        startX: e.clientX,
        startY: e.clientY,
        startSize,
      };
      setActiveResizer(edge);
    },
    [
      leftPanelWidth,
      rightPanelWidth,
      splitBrowserWidth,
      materialForgeWidth,
      leather3DWidth,
      bottomPanelHeight,
    ]
  );

  const movePanelResize = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeDragRef.current;
    if (!drag) return;
    e.preventDefault();
    if (drag.edge === 'left') {
      const next = Math.round(
        Math.max(150, Math.min(Math.round(window.innerWidth * 0.6), drag.startSize + (e.clientX - drag.startX)))
      );
      setLeftPanelWidth(next);
    } else if (drag.edge === 'right') {
      const next = Math.round(
        Math.max(200, Math.min(Math.round(window.innerWidth * 0.6), drag.startSize - (e.clientX - drag.startX)))
      );
      setRightPanelWidth(next);
    } else if (drag.edge === 'split-browser') {
      const maxSplit = Math.max(420, Math.round(window.innerWidth * 0.82));
      const next = Math.round(
        Math.max(270, Math.min(maxSplit, drag.startSize - (e.clientX - drag.startX)))
      );
      setSplitBrowserWidth(next);
    } else if (drag.edge === 'material-forge') {
      const maxForge = Math.max(520, Math.round(window.innerWidth * 0.88));
      const next = Math.round(
        Math.max(360, Math.min(maxForge, drag.startSize - (e.clientX - drag.startX)))
      );
      setMaterialForgeWidth(next);
    } else if (drag.edge === 'leather-3d') {
      const maxLeather = Math.max(540, Math.round(window.innerWidth * 0.88));
      const next = Math.round(
        Math.max(380, Math.min(maxLeather, drag.startSize - (e.clientX - drag.startX)))
      );
      setLeather3DWidth(next);
    } else if (drag.edge === 'bottom') {
      const next = Math.round(
        Math.max(48, Math.min(Math.round(window.innerHeight * 0.7), drag.startSize - (e.clientY - drag.startY)))
      );
      setBottomPanelHeight(next);
    }
  }, []);

  const endPanelResize = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeDragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resizeDragRef.current = null;
    setActiveResizer(null);
  }, []);

  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Listen to native & WebKit (iPad Safari) fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(active);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // منع تكبير/تصغير صفحة المتصفح نفسها دائماً (قرص آيباد، النقر المزدوج، Ctrl+عجلة، Ctrl +/-)
  // تكبير مساحة الرسم يبقى يعمل لأنه داخل التطبيق
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault();
    };
    document.addEventListener('gesturestart', stop, { passive: false });
    document.addEventListener('gesturechange', stop, { passive: false });
    document.addEventListener('gestureend', stop, { passive: false });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('gesturechange', stop);
      document.removeEventListener('gestureend', stop);
      document.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Lock viewport against accidental Safari pinch-zoom & screen sleep while in Fullscreen Lock mode
  useEffect(() => {
    if (!isFullscreen) {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      const nav = navigator as Navigator & { keyboard?: { unlock?: () => void } };
      try {
        nav.keyboard?.unlock?.();
      } catch {
        // ignore
      }
      return;
    }

    const preventGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });

    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      keyboard?: { lock?: (keys?: string[]) => Promise<void> };
    };
    nav.wakeLock?.request('screen').then((sentinel) => {
      wakeLockRef.current = sentinel;
    }).catch(() => {});
    nav.keyboard?.lock?.(['Escape']).catch(() => {});

    return () => {
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    const currentlyFs = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
    try {
      if (!currentlyFs && !isFullscreen) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
        setIsFullscreen(true);
        setToast('تم التقييد في وضع ملء الشاشة');
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        setIsFullscreen(false);
        setToast('تم إلغاء التقييد في وضع ملء الشاشة');
      }
    } catch {
      // Graceful fallback on iPad Safari or restricted iframe: lock/constrain viewport cleanly
      setIsFullscreen((v) => {
        const next = !v;
        setToast(next ? 'تم التقييد في وضع ملء الشاشة' : 'تم إلغاء التقييد في وضع ملء الشاشة');
        return next;
      });
    }
  }, [isFullscreen]);

  // Multi-page document state (Page 6: Live Moving Blur Mask + Multi-FX + Clipped Heart Container Demo is active by default!)
  const [pages, setPages] = useState<EditorPage[]>(() => createStarterPages(960, 620));
  const [pageIndex, setPageIndex] = useState<number>(5);
  const [revision, setRevision] = useState<number>(1);
  const [rightDrawerTab, setRightDrawerTab] = useState<'layers' | 'effects' | '3d' | 'code'>('layers');
  const [colorEditorSubTab, setColorEditorSubTab] = useState<ColorEditorSubTab>('filters');
  const [isPickingReplaceSource, setIsPickingReplaceSource] = useState<boolean>(false);
  const [pickedReplaceSourceColor, setPickedReplaceSourceColor] = useState<string | null>(null);

  // Undo / Redo history snapshots
  const historyRef = useRef<{ pages: EditorPage[]; pageIndex: number }[]>([]);
  const redoRef = useRef<{ pages: EditorPage[]; pageIndex: number }[]>([]);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  // Active tool, color, 6-mode gradient, fill mode & brush parameters
  const [activeTool, setActiveTool] = useState<ToolId>('move');
  const [fillMode, setFillMode] = useState<FillMode>('selection');
  const [color, setColor] = useState<ColorHSL>({ h: 167, s: 30, l: 17, a: 100 });
  const [gradient, setGradient] = useState<GradientConfig>({
    mode: 'linear',
    stops: [
      { id: 's1', color: '#2580b3', offset: 0, x: 0.2, y: 0.24 },
      { id: 's2', color: '#e07a5f', offset: 0.55, x: 0.52, y: 0.48 },
      { id: 's3', color: '#f43f5e', offset: 1, x: 0.82, y: 0.78 },
    ],
    startX: 0.16,
    startY: 0.2,
    endX: 0.84,
    endY: 0.8,
    intensity: 65,
    opacity: 100,
  });

  const [brush, setBrush] = useState<BrushSettings>({
    preset: 'soft-round',
    calligraphyId: null,
    size: 20,
    opacity: 100,
    tapering: 35,
    cap: 'round',
    join: 'round',
    hardness: 75,
    nibAngle: -38,
    rotationEnabled: true,
    rotationProfile: [...DEFAULT_ROTATION_PROFILE],
  });
  const [lastBrushStroke, setLastBrushStroke] = useState<StrokePoint[]>([]);
  const [cloneSettings, setCloneSettings] = useState<CloneStampSettings>({
    sourcePoint: null,
    pickSourceMode: false,
    flipH: false,
    flipV: false,
    rotation: 0,
    aligned: true,
  });
  const [tolerance, setTolerance] = useState<number>(34);
  const [wandContiguous, setWandContiguous] = useState<boolean>(true);
  const [cropByColorKeepMatched, setCropByColorKeepMatched] = useState<boolean>(false);
  const [selectionMode, setSelectionMode] = useState<SelectionBooleanMode>('replace');
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);

  // Precision Arrow Key Nudge step (default 0.1px, editable in box above arrows, accelerates when held!)
  const [nudgeStep, setNudgeStep] = useState<number>(0.1);
  const arrowHoldCountRef = useRef<{ key: string; count: number }>({ key: '', count: 0 });

  // Selection, Bezier Pen, Polygon Selection, Polygon Slice, Rect Crop & Dual Radial Pie Menu states
  const [selectionMask, setSelectionMask] = useState<HTMLCanvasElement | null>(null);
  const [selectionRevision, setSelectionRevision] = useState<number>(0);
  const [bezierPoints, setBezierPoints] = useState<BezierPoint[]>([]);
  const [vectorPenPoints, setVectorPenPoints] = useState<BezierPoint[]>([]);
  const [editingVectorLayerId, setEditingVectorLayerId] = useState<string | null>(null);
  const [selectedVectorPointIdx, setSelectedVectorPointIdx] = useState<number | null>(null);
  const [joinPointSelection, setJoinPointSelection] = useState<VectorPointRef[]>([]);
  const [vectorPen, setVectorPen] = useState<VectorPenSettings>({
    cornerStyle: 'round',
    cornerRadius: 18,
    strokeWidth: 6,
    strokeColor: '#111827',
    fillColor: '#2563eb',
    fillEnabled: false,
    strokeEnabled: true,
    closed: false,
    pullMode: false,
    editCornersMode: false,
    joinPointsMode: false,
    touchOffsetX: 0,
    touchOffsetY: -60,
  });
  const commitVectorPenRef = useRef<() => void>(() => {});
  const [patternBrush, setPatternBrush] = useState<PatternBrushSettings>({
    imageDataUrl: null,
    imageName: 'زخرفة جاهزة',
    size: 42,
    spacing: 95,
    followPathRotation: true,
    bendAlongCurve: true,
    angleOffset: 0,
    flipAlternate: false,
    opacity: 100,
  });
  const [proceduralTexture, setProceduralTexture] = useState<ProceduralVectorTextureConfig>(
    DEFAULT_PROCEDURAL_TEXTURE_CONFIG
  );
  const [vectorSubTabRequest, setVectorSubTabRequest] = useState<
    'pen' | 'pattern' | 'revolve3d' | 'trace' | 'brushes' | undefined
  >(undefined);
  const [readyHtmlState, setReadyHtmlState] = useState<{
    open: boolean;
    sources: ReadyHtmlSourceItem[];
    initialId?: ReadyHtmlSourceItem['id'];
  }>({ open: false, sources: [] });
  const [polygonSelectPoints, setPolygonSelectPoints] = useState<{ x: number; y: number }[]>([]);
  const [polygonSlicePoints, setPolygonSlicePoints] = useState<{ x: number; y: number }[]>([]);
  const [pendingCropRect, setPendingCropRect] = useState<CropRect | null>(null);
  const [showRadialMenus, setShowRadialMenus] = useState<boolean>(true);
  const [armedAction, setArmedAction] = useState<SelectionActionId | null>(null);
  const [rectCornerRadius, setRectCornerRadius] = useState<number>(0);
  const [selectionBorderThickness, setSelectionBorderThickness] = useState<number>(2);

  // Palette & Extractor state
  const [extractedPalette, setExtractedPalette] = useState<ExtractedSwatch[]>([]);
  const [customSwatches, setCustomSwatches] = useState<string[]>([]);

  // Clipboard & Keyboard Chords
  const [clipboard, setClipboard] = useState<ClipboardData | null>(null);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const [virtualCtrl, setVirtualCtrl] = useState<boolean>(false);
  const [virtualShift, setVirtualShift] = useState<boolean>(false);
  const [dupChordArmed, setDupChordArmed] = useState<boolean>(false);
  const virtualCtrlSourcesRef = useRef<Set<string>>(new Set());
  const virtualCtrlRef = useRef<boolean>(false);
  const virtualShiftRef = useRef<boolean>(false);
  const dupChordHeldRef = useRef<boolean>(false);
  const dupChordTimer = useRef<number | null>(null);

  // Status banner & Export modal
  const [toast, setToast] = useState<string>(
    'Lama | Quick Design Studio · التحكم بالزوايا 3D + الأنماط الكودية للـ SVG + الدوائر العائمة'
  );
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [showGitHubPublishModal, setShowGitHubPublishModal] = useState<boolean>(false);
  const [showWebHtmlEditor, setShowWebHtmlEditor] = useState<boolean>(false);
  const [exportResolution, setExportResolution] = useState<number>(0); // 0 = original, 1024 = 1K, 2048 = 2K, 3072 = 3K, 4096 = 4K
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [guideInitialTab, setGuideInitialTab] = useState<GuideModalTab>('tools');
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [canvasZoom, setCanvasZoom] = useState<number>(1);

  const currentPage = pages[pageIndex] ?? pages[0];
  const activeLayer = useMemo(
    () => currentPage.layers.find((l) => l.id === currentPage.activeLayerId) ?? null,
    [currentPage]
  );

  const activeColorHex = useMemo(() => hslToHex(color), [color]);

  // Compute live pixel dimensions of whatever is currently grabbed/selected (Crop box, Selection, Effect Lens, or Active Layer!)
  const selectedItemBounds = useMemo(() => {
    if (activeTool === 'crop-rect' && pendingCropRect) {
      return {
        label: 'Crop',
        width: pendingCropRect.width,
        height: pendingCropRect.height,
        x: pendingCropRect.x,
        y: pendingCropRect.y,
      };
    }
    if (selectionMask) {
      const sb = getContentBounds(selectionMask);
      if (sb) {
        return {
          label: 'Selection',
          width: sb.width,
          height: sb.height,
          x: sb.x,
          y: sb.y,
        };
      }
    }
    if (activeLayer) {
      if (activeLayer.type === 'effect') {
        return {
          label: 'FX',
          width: activeLayer.mask.width * activeLayer.scaleX,
          height: activeLayer.mask.height * activeLayer.scaleY,
          x: activeLayer.mask.x + activeLayer.x,
          y: activeLayer.mask.y + activeLayer.y,
        };
      }
      const b = getContentBounds(activeLayer.canvas);
      if (b) {
        return {
          label: 'Layer',
          width: b.width * activeLayer.scaleX,
          height: b.height * activeLayer.scaleY,
          x: activeLayer.x + b.x * activeLayer.scaleX,
          y: activeLayer.y + b.y * activeLayer.scaleY,
        };
      }
    }
    return null;
    // revision triggers recompute when raster pixels or transforms change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool, pendingCropRect, selectionMask, selectionRevision, activeLayer, revision]);

  const snapshotPages = (srcPages: EditorPage[]): EditorPage[] =>
    srcPages.map((p) => ({
      ...p,
      layers: p.layers.map((l) => cloneLayer(l, '')),
    }));

  const pushHistory = useCallback(
    (label?: string) => {
      historyRef.current.push({
        pages: snapshotPages(pages),
        pageIndex,
      });
      if (historyRef.current.length > MAX_HISTORY) {
        historyRef.current.shift();
      }
      redoRef.current = [];
      setHistoryMeta({
        canUndo: historyRef.current.length > 0,
        canRedo: false,
      });
      if (label) setToast(label);
    },
    [pages, pageIndex]
  );

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) return;
    redoRef.current.push({
      pages: snapshotPages(pages),
      pageIndex,
    });
    setPages(prev.pages);
    setPageIndex(Math.min(prev.pageIndex, prev.pages.length - 1));
    setRevision((r) => r + 1);
    setHistoryMeta({
      canUndo: historyRef.current.length > 0,
      canRedo: redoRef.current.length > 0,
    });
    setToast('Undid last change');
  }, [pages, pageIndex]);

  const handleRedo = useCallback(() => {
    const next = redoRef.current.pop();
    if (!next) return;
    historyRef.current.push({
      pages: snapshotPages(pages),
      pageIndex,
    });
    setPages(next.pages);
    setPageIndex(Math.min(next.pageIndex, next.pages.length - 1));
    setRevision((r) => r + 1);
    setHistoryMeta({
      canUndo: historyRef.current.length > 0,
      canRedo: redoRef.current.length > 0,
    });
    setToast('Redid change');
  }, [pages, pageIndex]);

  const mutateCurrentPage = useCallback(
    (updater: (p: EditorPage) => EditorPage) => {
      setPages((prev) =>
        prev.map((p, idx) => (idx === pageIndex ? updater(p) : p))
      );
      setRevision((r) => r + 1);
    },
    [pageIndex]
  );

  // Extract initial palette once on load
  useEffect(() => {
    const comp = createCanvas(currentPage.width, currentPage.height);
    renderComposite(comp, currentPage.layers, currentPage.width, currentPage.height);
    setExtractedPalette(extractPaletteFromCanvas(comp, 10));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Execute Circle 2 Selection Actions (Separate / Delete / Mask / Duplicate / Keep on New Layer)
  const executeSelectionAction = useCallback(
    (action: SelectionActionId, maskOverride?: HTMLCanvasElement | null) => {
      const mask = maskOverride ?? selectionMask;
      if (!mask || !activeLayer || activeLayer.type !== 'raster') {
        setToast('اختر طبقة رسم وارسم تحديداً أولاً لتنفيذ الأمر');
        return;
      }

      if (action === 'separate') {
        if (activeLayer.locked) {
          setToast('الطبقة مقفلة — قم بفك القفل أولاً');
          return;
        }
        pushHistory('Separate Selection (فصل)');
        const { detached, remainder } = separateSelectionFromCanvas(
          activeLayer.canvas,
          mask,
          activeLayer.x,
          activeLayer.y
        );
        const piece = createBlankRasterLayer(
          activeLayer.canvas.width,
          activeLayer.canvas.height,
          `${activeLayer.name} (مفصول)`
        );
        piece.canvas = detached;
        piece.originalCanvas = cloneCanvas(detached);
        piece.x = activeLayer.x + 14;
        piece.y = activeLayer.y - 10;
        piece.scaleX = activeLayer.scaleX;
        piece.scaleY = activeLayer.scaleY;
        piece.opacity = activeLayer.opacity;
        piece.blendMode = activeLayer.blendMode;
        piece.effects = { ...activeLayer.effects };
        piece.transform3d = activeLayer.transform3d
          ? { ...activeLayer.transform3d }
          : { ...DEFAULT_TRANSFORM_3D };

        mutateCurrentPage((p) => {
          const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
          const next = [...p.layers];
          next[idx] = { ...activeLayer, canvas: remainder };
          next.splice(idx, 0, piece);
          return { ...p, layers: next, activeLayerId: piece.id };
        });
        setSelectionMask(null);
        setSelectionRevision((r) => r + 1);
        setToast('تم فصل الجزء المحدد في طبقة مستقلة');
      } else if (action === 'delete') {
        if (activeLayer.locked) {
          setToast('الطبقة مقفلة — قم بفك القفل أولاً');
          return;
        }
        pushHistory('Delete Selection (حذف)');
        const nextCanvas = applySelectionErase(
          activeLayer.canvas,
          mask,
          false,
          activeLayer.x,
          activeLayer.y
        );
        mutateCurrentPage((p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === activeLayer.id && l.type === 'raster'
              ? { ...l, canvas: nextCanvas }
              : l
          ),
        }));
        setSelectionMask(null);
        setSelectionRevision((r) => r + 1);
        setToast('تم حذف المنطقة المحددة');
      } else if (action === 'mask') {
        pushHistory('Convert Selection to Mask (تحويل لماسك)');
        const localMask = createCanvas(activeLayer.canvas.width, activeLayer.canvas.height);
        const ctx = localMask.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(1 / activeLayer.scaleX, 1 / activeLayer.scaleY);
          ctx.translate(-activeLayer.x, -activeLayer.y);
          ctx.drawImage(mask, 0, 0);
          ctx.restore();
        }
        mutateCurrentPage((p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === activeLayer.id && l.type === 'raster'
              ? { ...l, maskCanvas: localMask, maskEnabled: true, maskInverted: false }
              : l
          ),
        }));
        setSelectionMask(null);
        setSelectionRevision((r) => r + 1);
        setToast('تم تحويل التحديد إلى ماسك غير متلف');
      } else if (action === 'duplicate') {
        pushHistory('Duplicate Selection (دبل / تكرار)');
        const extracted = applySelectionErase(
          activeLayer.canvas,
          mask,
          true,
          activeLayer.x,
          activeLayer.y
        );
        const dup = createBlankRasterLayer(
          activeLayer.canvas.width,
          activeLayer.canvas.height,
          `${activeLayer.name} (مكرر)`
        );
        dup.canvas = extracted;
        dup.originalCanvas = cloneCanvas(extracted);
        dup.x = activeLayer.x + 24;
        dup.y = activeLayer.y + 14;
        dup.scaleX = activeLayer.scaleX;
        dup.scaleY = activeLayer.scaleY;
        dup.opacity = activeLayer.opacity;
        dup.blendMode = activeLayer.blendMode;
        dup.effects = { ...activeLayer.effects };
        dup.transform3d = activeLayer.transform3d
          ? { ...activeLayer.transform3d }
          : { ...DEFAULT_TRANSFORM_3D };
        mutateCurrentPage((p) => ({
          ...p,
          layers: [dup, ...p.layers],
          activeLayerId: dup.id,
        }));
        setSelectionMask(null);
        setSelectionRevision((r) => r + 1);
        setToast('تم تكرار الجزء المحدد في طبقة جديدة');
      } else if (action === 'keep-new-layer') {
        pushHistory('Keep Selection on New Layer');
        const extracted = applySelectionErase(
          activeLayer.canvas,
          mask,
          true,
          activeLayer.x,
          activeLayer.y
        );
        const nl = createBlankRasterLayer(
          activeLayer.canvas.width,
          activeLayer.canvas.height,
          `${activeLayer.name} (مع التحديد)`
        );
        nl.canvas = extracted;
        nl.originalCanvas = cloneCanvas(extracted);
        nl.x = activeLayer.x;
        nl.y = activeLayer.y;
        nl.scaleX = activeLayer.scaleX;
        nl.scaleY = activeLayer.scaleY;
        nl.opacity = activeLayer.opacity;
        nl.blendMode = activeLayer.blendMode;
        nl.effects = { ...activeLayer.effects };
        nl.transform3d = activeLayer.transform3d
          ? { ...activeLayer.transform3d }
          : { ...DEFAULT_TRANSFORM_3D };
        mutateCurrentPage((p) => ({
          ...p,
          layers: [nl, ...p.layers],
          activeLayerId: nl.id,
        }));
        setSelectionMask(mask);
        setSelectionRevision((r) => r + 1);
        setToast('تم نقل الجزء لطبقة جديدة مع الاحتفاظ بالتحديد نشطاً');
      }
    },
    [selectionMask, activeLayer, pushHistory, mutateCurrentPage]
  );

  const handleSetSelectionMask = useCallback(
    (mask: HTMLCanvasElement | null, autoAction = false) => {
      setSelectionMask(mask);
      setSelectionRevision((r) => r + 1);
      if (autoAction && mask && armedAction) {
        const pending = armedAction;
        setArmedAction(null);
        executeSelectionAction(pending, mask);
      }
    },
    [armedAction, executeSelectionAction]
  );

  const handleTriggerSelectionAction = useCallback(
    (action: SelectionActionId) => {
      if (selectionMask) {
        setArmedAction(null);
        executeSelectionAction(action, selectionMask);
      } else {
        setArmedAction((prev) => {
          const next = prev === action ? null : action;
          setToast(
            next
              ? `وضع الأمر أولاً مفعّل (${next}) — ارسم التحديد الآن لتنفيذه فوراً!`
              : 'تم إلغاء وضع الأمر أولاً'
          );
          return next;
        });
      }
    },
    [selectionMask, executeSelectionAction]
  );

  const handleSelectBackground = useCallback(() => {
    let srcCanvas: HTMLCanvasElement;
    if (activeLayer && activeLayer.type === 'raster') {
      srcCanvas = createCanvas(currentPage.width, currentPage.height);
      const ctx = srcCanvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.translate(activeLayer.x, activeLayer.y);
        ctx.scale(activeLayer.scaleX, activeLayer.scaleY);
        ctx.drawImage(activeLayer.canvas, 0, 0);
        ctx.restore();
      }
    } else {
      srcCanvas = createCanvas(currentPage.width, currentPage.height);
      renderComposite(srcCanvas, currentPage.layers, currentPage.width, currentPage.height);
    }
    const bgMask = createBackgroundSelectionMask(srcCanvas, tolerance);
    handleSetSelectionMask(bgMask, true);
    setToast('تم تحديد الخلفية تلقائياً');
  }, [activeLayer, currentPage, tolerance, handleSetSelectionMask]);

  const handleFinalizePolygonSelect = useCallback(() => {
    if (polygonSelectPoints.length < 3) return;
    const polyMask = createPolygonSelectionMask(
      currentPage.width,
      currentPage.height,
      polygonSelectPoints
    );
    const combined = combineSelectionMasks(
      selectionMask,
      polyMask,
      selectionMode,
      currentPage.width,
      currentPage.height
    );
    setPolygonSelectPoints([]);
    handleSetSelectionMask(combined, true);
    setToast('تم إغلاق المضلع وتحويله إلى تحديد');
  }, [
    polygonSelectPoints,
    currentPage.width,
    currentPage.height,
    selectionMask,
    selectionMode,
    handleSetSelectionMask,
  ]);

  const handleClearSelection = useCallback(() => {
    setSelectionMask(null);
    setBezierPoints([]);
    setPolygonSelectPoints([]);
    setArmedAction(null);
    setSelectionRevision((r) => r + 1);
    setToast('Selection cleared');
  }, []);

  const handleInvertSelection = useCallback(() => {
    if (!selectionMask) {
      const full = createFullSelectionMask(currentPage.width, currentPage.height);
      handleSetSelectionMask(full);
      setToast('Selected entire canvas');
      return;
    }
    const inv = invertMaskCanvas(selectionMask);
    handleSetSelectionMask(inv);
    setToast('Selection inverted (Ctrl + Shift)');
  }, [selectionMask, currentPage.width, currentPage.height, handleSetSelectionMask]);

  const handleSelectAll = useCallback(() => {
    const full = createFullSelectionMask(currentPage.width, currentPage.height);
    handleSetSelectionMask(full);
    setToast('Selected entire canvas (Ctrl + A)');
  }, [currentPage.width, currentPage.height, handleSetSelectionMask]);

  // Apply 6-mode Gradient to active raster layer (or clipped to active selection)
  const handleApplyGradient = useCallback(() => {
    if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) {
      setToast('Select an unlocked raster layer to apply gradient');
      return;
    }
    pushHistory(`Apply ${gradient.mode} gradient`);
    const nextCanvas = applyGradientToCanvas(
      activeLayer.canvas,
      gradient,
      selectionMask,
      activeLayer.x,
      activeLayer.y
    );
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === activeLayer.id && l.type === 'raster'
          ? { ...l, canvas: nextCanvas }
          : l
      ),
    }));
    setToast(`Applied gradient (${gradient.mode})`);
  }, [activeLayer, gradient, selectionMask, pushHistory, mutateCurrentPage]);

  // Precision Sub-Pixel Nudge (default 0.1px, accelerates on continuous hold!)
  const handleNudgeActiveLayer = useCallback(
    (dxSign: number, dySign: number, multiplier = 1) => {
      if (!activeLayer || activeLayer.locked) return;
      const deltaX = +(dxSign * nudgeStep * multiplier).toFixed(3);
      const deltaY = +(dySign * nudgeStep * multiplier).toFixed(3);
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === activeLayer.id
            ? {
                ...l,
                x: +(l.x + deltaX).toFixed(3),
                y: +(l.y + deltaY).toFixed(3),
              }
            : l
        ),
      }));
      setToast(
        `Nudged ${activeLayer.name} by ${deltaX !== 0 ? `${deltaX > 0 ? '+' : ''}${deltaX}` : '0'}, ${
          deltaY !== 0 ? `${deltaY > 0 ? '+' : ''}${deltaY}` : '0'
        } px`
      );
    },
    [activeLayer, nudgeStep, mutateCurrentPage]
  );

  // Finalize Bezier Vector Pen selection on Enter
  const handleFinalizeBezier = useCallback(() => {
    if (bezierPoints.length < 2) return;
    const bezMask = createBezierSelectionMask(
      currentPage.width,
      currentPage.height,
      bezierPoints
    );
    const combined = combineSelectionMasks(
      selectionMask,
      bezMask,
      selectionMode,
      currentPage.width,
      currentPage.height
    );
    handleSetSelectionMask(combined);
    setBezierPoints([]);
    setToast('Bezier vector path closed and converted to selection');
  }, [
    bezierPoints,
    currentPage.width,
    currentPage.height,
    selectionMask,
    selectionMode,
    handleSetSelectionMask,
  ]);

  // Copy (Ctrl + C)
  const handleCopy = useCallback(() => {
    if (selectionMask && activeLayer && activeLayer.type === 'raster') {
      const extracted = applySelectionErase(
        activeLayer.canvas,
        selectionMask,
        true,
        activeLayer.x,
        activeLayer.y
      );
      setClipboard({
        type: 'selection',
        name: `${activeLayer.name} (Selection)`,
        canvas: extracted,
        x: activeLayer.x,
        y: activeLayer.y,
      });
      setToast('Copied active selection area (Ctrl + C)');
      return;
    }
    if (activeLayer) {
      if (activeLayer.type === 'raster') {
        setClipboard({
          type: 'layer',
          name: activeLayer.name,
          canvas: cloneCanvas(activeLayer.canvas),
          x: activeLayer.x,
          y: activeLayer.y,
        });
      } else {
        setClipboard({
          type: 'layer',
          name: activeLayer.name,
          effectLayer: cloneLayer(activeLayer, '') as EffectLayer,
          x: activeLayer.x,
          y: activeLayer.y,
        });
      }
      setToast(`Copied "${activeLayer.name}" (Ctrl + C)`);
    }
  }, [selectionMask, activeLayer]);

  // Paste (Ctrl + V)
  const handlePaste = useCallback(() => {
    if (!clipboard) {
      setToast('Clipboard is empty — press Ctrl + C first');
      return;
    }
    pushHistory('Paste onto new layer');
    if (clipboard.effectLayer) {
      const nl = cloneLayer(clipboard.effectLayer, ' Pasted') as EffectLayer;
      nl.x += 24;
      nl.y += 24;
      mutateCurrentPage((p) => ({
        ...p,
        layers: [nl, ...p.layers],
        activeLayerId: nl.id,
      }));
      setToast(`Pasted "${nl.name}" into new layer (Ctrl + V)`);
      return;
    }
    if (clipboard.canvas) {
      const nl = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        `${clipboard.name} Pasted`
      );
      nl.canvas = cloneCanvas(clipboard.canvas);
      nl.originalCanvas = cloneCanvas(clipboard.canvas);
      nl.x = clipboard.x + 24;
      nl.y = clipboard.y + 24;
      mutateCurrentPage((p) => ({
        ...p,
        layers: [nl, ...p.layers],
        activeLayerId: nl.id,
      }));
      setToast('Pasted into new layer (Ctrl + V)');
    }
  }, [clipboard, currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]);

  // Insert an image pasted directly from Google / Web URL or data URL onto a centered new layer
  const handleInsertPastedImageFromUrl = useCallback(
    (rawUrl: string, label = 'صورة ملصوقة من الإنترنت') => {
      const cleaned = rawUrl.trim();
      if (!cleaned) return;
      const isStaticHost =
        window.location.protocol === 'file:' ||
        window.location.hostname.endsWith('.github.io') ||
        Boolean((window as unknown as { __LAMA_STANDALONE__?: boolean }).__LAMA_STANDALONE__);

      const loadAndInsert = (srcUrl: string, fallbackUrl?: string) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = createCanvas(currentPage.width, currentPage.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const scale = Math.min(
              (currentPage.width * 0.84) / Math.max(1, img.width),
              (currentPage.height * 0.84) / Math.max(1, img.height),
              1
            );
            const dw = Math.max(16, Math.round(img.width * scale));
            const dh = Math.max(16, Math.round(img.height * scale));
            ctx.drawImage(
              img,
              Math.round((currentPage.width - dw) / 2),
              Math.round((currentPage.height - dh) / 2),
              dw,
              dh
            );
          }
          pushHistory('Paste Image from Clipboard');
          const layer = createBlankRasterLayer(currentPage.width, currentPage.height, label);
          layer.canvas = canvas;
          layer.originalCanvas = cloneCanvas(canvas);
          mutateCurrentPage((p) => ({
            ...p,
            layers: [layer, ...p.layers],
            activeLayerId: layer.id,
          }));
          setActiveTool('move');
          setToast('تم لصق الصورة من الحافظة مباشرة في طبقة جديدة ✓');
        };
        img.onerror = () => {
          if (fallbackUrl && fallbackUrl !== srcUrl) {
            loadAndInsert(fallbackUrl);
          } else {
            setToast('تعذر لصق رابط الصورة — جرّب «نسخ الصورة» (Copy Image) من قوقل ثم Ctrl+V');
          }
        };
        img.src = srcUrl;
      };

      if (cleaned.startsWith('data:image/')) {
        loadAndInsert(cleaned);
      } else if (!isStaticHost && /^https?:\/\//i.test(cleaned)) {
        loadAndInsert(`/api/web-images/proxy?url=${encodeURIComponent(cleaned)}`, cleaned);
      } else {
        loadAndInsert(cleaned);
      }
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  // Eyedropper: Pick any color from any visible image/layer in the workspace
  const handlePickEyedropperColor = useCallback(
    (hex: string) => {
      if (isPickingReplaceSource) {
        setPickedReplaceSourceColor(hex);
        setIsPickingReplaceSource(false);
        setRightDrawerTab('effects');
        setColorEditorSubTab('replace');
        setActiveTool('move');
        setToast(`تم سحب اللون ${hex} لاستبداله من الصورة ✓`);
        return;
      }
      const hsl = hexToHsl(hex, 100);
      if (!hsl) return;
      setColor(hsl);
      setToast(`تم سحب اللون ${hex} من العمل ✓`);
    },
    [isPickingReplaceSource]
  );

  // Fill Entire Active Selection (or full active layer if no selection)
  const handleFillSelection = useCallback(() => {
    const targetIsEditableRaster =
      activeLayer && activeLayer.type === 'raster' && !activeLayer.locked;

    if (targetIsEditableRaster) {
      pushHistory(selectionMask ? 'Fill Selection' : 'Fill Layer');
      fillSelectionOnCanvas(
        activeLayer.canvas,
        activeColorHex,
        brush.opacity,
        selectionMask,
        activeLayer.x,
        activeLayer.y,
        activeLayer.scaleX,
        activeLayer.scaleY
      );
      setRevision((r) => r + 1);
      setToast(
        selectionMask
          ? `تمت تعبئة كل المحدد باللون ${activeColorHex} ✓`
          : `تمت تعبئة الطبقة باللون ${activeColorHex} ✓`
      );
      return;
    }

    // If active layer is locked or an EffectLayer, create a fresh RasterLayer for the fill!
    pushHistory(selectionMask ? 'Fill Selection on New Layer' : 'Fill New Layer');
    const nl = createBlankRasterLayer(
      currentPage.width,
      currentPage.height,
      selectionMask ? `تعبئة المحدد (${activeColorHex})` : `تعبئة لون (${activeColorHex})`
    );
    fillSelectionOnCanvas(nl.canvas, activeColorHex, brush.opacity, selectionMask, 0, 0, 1, 1);
    nl.originalCanvas = cloneCanvas(nl.canvas);
    mutateCurrentPage((p) => ({
      ...p,
      layers: [nl, ...p.layers],
      activeLayerId: nl.id,
    }));
    setToast(`تمت تعبئة اللون ${activeColorHex} في طبقة جديدة ✓`);
  }, [
    activeLayer,
    activeColorHex,
    brush.opacity,
    selectionMask,
    currentPage.width,
    currentPage.height,
    pushHistory,
    mutateCurrentPage,
  ]);

  // Flood-Fill by Clicked Color (Contiguous or Global Color Match, respecting Selection Mask)
  const handleFloodFillAtPoint = useCallback(
    (pageX: number, pageY: number, sampleSource: HTMLCanvasElement) => {
      const targetIsEditableRaster =
        activeLayer && activeLayer.type === 'raster' && !activeLayer.locked;

      if (targetIsEditableRaster) {
        pushHistory('Flood Fill by Color');
        floodFillByColorOnCanvas(
          activeLayer.canvas,
          sampleSource,
          pageX,
          pageY,
          activeColorHex,
          tolerance,
          wandContiguous,
          brush.opacity,
          selectionMask,
          activeLayer.x,
          activeLayer.y,
          activeLayer.scaleX,
          activeLayer.scaleY
        );
        setRevision((r) => r + 1);
        setToast(
          `تمت التعبئة حسب اللون (${wandContiguous ? 'متصل' : 'كل الألوان المشابهة'} · تسامح ${tolerance}) ✓`
        );
        return;
      }

      pushHistory('Flood Fill by Color on New Layer');
      const nl = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        `تعبئة حسب اللون (${activeColorHex})`
      );
      floodFillByColorOnCanvas(
        nl.canvas,
        sampleSource,
        pageX,
        pageY,
        activeColorHex,
        tolerance,
        wandContiguous,
        brush.opacity,
        selectionMask,
        0,
        0,
        1,
        1
      );
      nl.originalCanvas = cloneCanvas(nl.canvas);
      mutateCurrentPage((p) => ({
        ...p,
        layers: [nl, ...p.layers],
        activeLayerId: nl.id,
      }));
      setToast(`تمت التعبئة حسب اللون ${activeColorHex} في طبقة جديدة ✓`);
    },
    [
      activeLayer,
      activeColorHex,
      tolerance,
      wandContiguous,
      brush.opacity,
      selectionMask,
      currentPage.width,
      currentPage.height,
      pushHistory,
      mutateCurrentPage,
    ]
  );

  // Multi-Page Navigation (Ctrl + ArrowLeft / ArrowRight)
  const handleNavigatePage = useCallback(
    (dir: 'left' | 'right') => {
      if (dir === 'right') {
        if (pageIndex < pages.length - 1) {
          setPageIndex(pageIndex + 1);
          setSelectionMask(null);
          setToast(`Switched to Page ${pageIndex + 2}`);
        } else {
          pushHistory();
          const newPage = createBlankPage(
            `Page ${pages.length + 1}`,
            currentPage.width,
            currentPage.height
          );
          setPages((prev) => [...prev, newPage]);
          setPageIndex(pages.length);
          setSelectionMask(null);
          setToast('Created & opened new page on the right (Ctrl + →)');
        }
      } else {
        if (pageIndex > 0) {
          setPageIndex(pageIndex - 1);
          setSelectionMask(null);
          setToast(`Switched to Page ${pageIndex}`);
        } else {
          pushHistory();
          const newPage = createBlankPage(
            'Page 0',
            currentPage.width,
            currentPage.height
          );
          setPages((prev) => [newPage, ...prev]);
          setPageIndex(0);
          setSelectionMask(null);
          setToast('Created & opened new page on the left (Ctrl + ←)');
        }
      }
    },
    [pageIndex, pages.length, currentPage.width, currentPage.height, pushHistory]
  );

  // Smart Duplication (Ctrl + D + ArrowRight / ArrowLeft)
  const handleSmartDuplicateDirection = useCallback(
    (dir: 'left' | 'right') => {
      pushHistory();
      if (activeLayer) {
        const dup = cloneLayer(activeLayer, dir === 'right' ? ' Right' : ' Left');
        let offset = 140;
        if (activeLayer.type === 'raster') {
          const b = getContentBounds(activeLayer.canvas);
          if (b) offset = Math.min(340, Math.round(b.width * activeLayer.scaleX + 20));
        } else {
          offset = Math.round(activeLayer.mask.width * activeLayer.scaleX + 20);
        }
        dup.x = activeLayer.x + (dir === 'right' ? offset : -offset);
        mutateCurrentPage((p) => ({
          ...p,
          layers: [dup, ...p.layers],
          activeLayerId: dup.id,
        }));
        setToast(
          `Duplicated "${activeLayer.name}" to the ${dir} (Ctrl + D + ${
            dir === 'right' ? '→' : '←'
          })`
        );
      } else {
        const newPage = clonePage(
          currentPage,
          `${currentPage.name} (${dir === 'right' ? 'Right' : 'Left'})`
        );
        const insertAt = dir === 'right' ? pageIndex + 1 : pageIndex;
        setPages((prev) => {
          const copy = [...prev];
          copy.splice(insertAt, 0, newPage);
          return copy;
        });
        setPageIndex(insertAt);
        setToast(
          `Duplicated entire page to the ${dir} (Ctrl + D + ${
            dir === 'right' ? '→' : '←'
          })`
        );
      }
      if (!dupChordHeldRef.current) {
        setDupChordArmed(false);
      }
    },
    [activeLayer, currentPage, pageIndex, pushHistory, mutateCurrentPage]
  );

  // Instant in-place duplicate when dragging a layer on canvas while holding Ctrl+D (iPad two-hand workflow)
  const handleDuplicateActiveLayerInPlace = useCallback(() => {
    if (!activeLayer || activeLayer.locked) return;
    pushHistory('Hold Ctrl+D Drag Duplicate');
    const dup = cloneLayer(activeLayer, ' Copy');
    mutateCurrentPage((p) => {
      const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
      const next = [...p.layers];
      next.splice(Math.max(0, idx), 0, dup);
      return { ...p, layers: next, activeLayerId: dup.id };
    });
    setToast('تم تكرار العنصر مع السحب (Ctrl + D)');
  }, [activeLayer, pushHistory, mutateCurrentPage]);

  // Cropping & Masking Operations
  const handleSaveSelectionToLayer = useCallback(
    (eraseOutside: boolean) => {
      if (!selectionMask || !activeLayer || activeLayer.type !== 'raster') {
        setToast('Select a raster layer and make a selection first');
        return;
      }
      pushHistory('Save selection to new layer');
      const extracted = applySelectionErase(
        activeLayer.canvas,
        selectionMask,
        eraseOutside,
        activeLayer.x,
        activeLayer.y
      );
      const nl = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        `${activeLayer.name} (${eraseOutside ? 'Inside Sel' : 'Outside Sel'})`
      );
      nl.canvas = extracted;
      nl.originalCanvas = cloneCanvas(extracted);
      nl.x = activeLayer.x;
      nl.y = activeLayer.y;
      nl.scaleX = activeLayer.scaleX;
      nl.scaleY = activeLayer.scaleY;
      mutateCurrentPage((p) => ({
        ...p,
        layers: [nl, ...p.layers],
        activeLayerId: nl.id,
      }));
      setToast(
        eraseOutside
          ? 'Opened selection in new layer (erased outside)'
          : 'Opened selection in new layer (erased inside)'
      );
    },
    [
      selectionMask,
      activeLayer,
      currentPage.width,
      currentPage.height,
      pushHistory,
      mutateCurrentPage,
    ]
  );

  const handleSelectionToLayerMask = useCallback(() => {
    if (!selectionMask || !activeLayer || activeLayer.type !== 'raster') {
      setToast('Select a raster layer with an active selection');
      return;
    }
    pushHistory('Convert selection to layer mask');
    const localMask = createCanvas(activeLayer.canvas.width, activeLayer.canvas.height);
    const ctx = localMask.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.scale(1 / activeLayer.scaleX, 1 / activeLayer.scaleY);
      ctx.translate(-activeLayer.x, -activeLayer.y);
      ctx.drawImage(selectionMask, 0, 0);
      ctx.restore();
    }
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === activeLayer.id && l.type === 'raster'
          ? { ...l, maskCanvas: localMask, maskEnabled: true, maskInverted: false }
          : l
      ),
    }));
    setSelectionMask(null);
    setToast('Converted selection into non-destructive Layer Mask');
  }, [selectionMask, activeLayer, pushHistory, mutateCurrentPage]);

  const handleSelectionToEffectLayer = useCallback(() => {
    if (!selectionMask) {
      setToast('Create a selection first to build a custom Effect Layer mask');
      return;
    }
    pushHistory('Selection to Independent Effect Layer');
    const fx = createEffectLayer(
      currentPage.width,
      currentPage.height,
      'Custom Mask FX Layer',
      'custom-selection',
      selectionMask
    );
    mutateCurrentPage((p) => ({
      ...p,
      layers: [fx, ...p.layers],
      activeLayerId: fx.id,
    }));
    setSelectionMask(null);
    setToast('Created Independent Effect Layer bounded by your custom selection');
  }, [selectionMask, currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]);

  const handleEraseWithSelection = useCallback(
    (eraseOutside: boolean) => {
      if (!selectionMask || !activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) {
        return;
      }
      pushHistory(eraseOutside ? 'Crop to selection' : 'Erase inside selection');
      const nextCanvas = applySelectionErase(
        activeLayer.canvas,
        selectionMask,
        eraseOutside,
        activeLayer.x,
        activeLayer.y
      );
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === activeLayer.id && l.type === 'raster'
            ? { ...l, canvas: nextCanvas }
            : l
        ),
      }));
      setToast(
        eraseOutside ? 'Cropped layer to active selection' : 'Erased inside active selection'
      );
    },
    [selectionMask, activeLayer, pushHistory, mutateCurrentPage]
  );

  const handleBackgroundRemoveCrop = useCallback(() => {
    if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) {
      setToast('Select an unlocked raster layer for background removal');
      return;
    }
    pushHistory('Background Removal Crop');
    const cleaned = removeBackgroundFromCanvas(activeLayer.canvas, tolerance + 6);
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === activeLayer.id && l.type === 'raster' ? { ...l, canvas: cleaned } : l
      ),
    }));
    setToast('Removed outer background from active layer');
  }, [activeLayer, tolerance, pushHistory, mutateCurrentPage]);

  const handleApplyRectCrop = useCallback(() => {
    if (!pendingCropRect || pendingCropRect.width < 16 || pendingCropRect.height < 16) return;
    pushHistory('Rectangular Crop');
    mutateCurrentPage((p) => ({
      ...p,
      width: pendingCropRect.width,
      height: pendingCropRect.height,
      layers: p.layers.map((l) => {
        if (l.type === 'raster') {
          const baked = createCanvas(p.width, p.height);
          const bCtx = baked.getContext('2d');
          if (bCtx) {
            bCtx.save();
            bCtx.translate(l.x, l.y);
            bCtx.scale(l.scaleX, l.scaleY);
            bCtx.drawImage(l.canvas, 0, 0);
            bCtx.restore();
          }
          const cropped = cropCanvasToRect(baked, pendingCropRect);
          return {
            ...l,
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            canvas: cropped,
            originalCanvas: cloneCanvas(cropped),
            maskCanvas: l.maskCanvas ? cropCanvasToRect(l.maskCanvas, pendingCropRect) : null,
          };
        }
        return {
          ...l,
          x: l.x - pendingCropRect.x,
          y: l.y - pendingCropRect.y,
        };
      }),
    }));
    setPendingCropRect(null);
    setSelectionMask(null);
    setActiveTool('move');
    setToast(`Cropped canvas to ${pendingCropRect.width} × ${pendingCropRect.height}px`);
  }, [pendingCropRect, pushHistory, mutateCurrentPage]);

  // Direct Page Width & Height Editing from Top Bar (centers existing artwork & EffectLayers cleanly!)
  const handleResizePage = useCallback(
    (nextWidth: number, nextHeight: number) => {
      // بدون سقف جودة: أقصى ما يسمح به المتصفح للوحة الرسم
      const w = Math.max(16, Math.min(16384, Math.round(nextWidth)));
      const h = Math.max(16, Math.min(16384, Math.round(nextHeight)));
      if (w === currentPage.width && h === currentPage.height) return;

      pushHistory('Resize Page');
      mutateCurrentPage((p) => {
        const dx = Math.round((w - p.width) / 2);
        const dy = Math.round((h - p.height) / 2);
        return {
          ...p,
          width: w,
          height: h,
          layers: p.layers.map((l) => {
            if (l.type === 'raster') {
              const resized = createCanvas(w, h);
              const rCtx = resized.getContext('2d');
              if (rCtx) {
                rCtx.drawImage(l.canvas, dx, dy);
              }
              let resizedMask: HTMLCanvasElement | null = null;
              if (l.maskCanvas) {
                resizedMask = createCanvas(w, h);
                const mCtx = resizedMask.getContext('2d');
                if (mCtx) {
                  mCtx.drawImage(l.maskCanvas, dx, dy);
                }
              }
              return {
                ...l,
                canvas: resized,
                originalCanvas: cloneCanvas(resized),
                maskCanvas: resizedMask,
              };
            }
            return {
              ...l,
              mask: {
                ...l.mask,
                x: l.mask.x + dx,
                y: l.mask.y + dy,
              },
            };
          }),
        };
      });
      setSelectionMask(null);
      setPendingCropRect(null);
      setToast(`تم تغيير مقاس الصفحة إلى ${w} × ${h} بكسل`);
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  const handleApplyLineSlice = useCallback(
    (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
      // Helper to build a committed editable Vector Layer from a closed BezierPoint polygon
      const buildSplitVectorLayer = (
        pts: BezierPoint[],
        settings: VectorPenSettings,
        name: string,
        offsetX: number,
        offsetY: number,
        sourceLayer?: RasterLayer
      ): RasterLayer => {
        const closedSettings: VectorPenSettings = {
          ...settings,
          closed: true,
          editCornersMode: false,
          pullMode: false,
          joinPointsMode: false,
        };
        const pathD = buildVectorPenSvgPath(
          pts,
          true,
          closedSettings.cornerStyle,
          closedSettings.cornerRadius
        );
        const primaryColor = closedSettings.fillEnabled
          ? closedSettings.fillColor || activeColorHex
          : closedSettings.strokeColor || activeColorHex;
        const svgMarkup = buildVectorPenSvgDocument(
          pathD,
          currentPage.width,
          currentPage.height,
          primaryColor,
          closedSettings
        );
        const canvas = createCanvas(currentPage.width, currentPage.height);
        const ctx = canvas.getContext('2d');
        if (ctx) renderVectorPenToCanvas(ctx, pathD, primaryColor, closedSettings);

        const layer = createBlankRasterLayer(currentPage.width, currentPage.height, name);
        layer.canvas = canvas;
        layer.originalCanvas = cloneCanvas(canvas);
        layer.x = Math.round(offsetX);
        layer.y = Math.round(offsetY);
        if (sourceLayer) {
          layer.blendMode = sourceLayer.blendMode;
          layer.opacity = sourceLayer.opacity;
          layer.effects = { ...sourceLayer.effects };
        }
        layer.vectorStrokeMeta = {
          kind: 'shape',
          points: [],
          svgPathD: pathD,
          svgMarkup,
          color: primaryColor,
          brushSnapshot: { ...brush },
          bezierPoints: pts.map((pt) => ({ ...pt })),
          vectorPenSettings: closedSettings,
        };
        return layer;
      };

      // 1. If a live closed vector shape is currently on canvas, split it directly into 2 editable vector shapes!
      if (vectorPenPoints.length >= 3 && vectorPen.closed) {
        const vecSplit = splitVectorPolygonByLine(vectorPenPoints, p1, p2);
        if (vecSplit) {
          pushHistory('Vector Line Split');
          const partA = buildSplitVectorLayer(
            vecSplit.polyA,
            vectorPen,
            'شكل فيكتور (جزء 1)',
            vecSplit.normal.x * 8,
            vecSplit.normal.y * 8
          );
          const partB = buildSplitVectorLayer(
            vecSplit.polyB,
            vectorPen,
            'شكل فيكتور (جزء 2)',
            -vecSplit.normal.x * 8,
            -vecSplit.normal.y * 8
          );
          mutateCurrentPage((p) => {
            if (editingVectorLayerId) {
              const idx = p.layers.findIndex((l) => l.id === editingVectorLayerId);
              if (idx !== -1) {
                const nextLayers = [...p.layers];
                nextLayers.splice(idx, 1, partA, partB);
                return { ...p, layers: nextLayers, activeLayerId: partA.id };
              }
            }
            return { ...p, layers: [partA, partB, ...p.layers], activeLayerId: partA.id };
          });
          setVectorPenPoints([]);
          setEditingVectorLayerId(null);
          setSelectedVectorPointIdx(null);
          setActiveTool('move');
          setToast('تم تقسيم شكل الفيكتور بالخط المستقيم إلى شكلين قابلين للتحرير');
          return;
        }
      }

      if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) {
        setToast('اختر طبقة غير مقفلة لتقسيمها بالخط المستقيم');
        return;
      }

      // 2. If active layer is a closed straight-edged vector layer, preserve editable vector corners on BOTH halves!
      const meta = activeLayer.vectorStrokeMeta;
      if (
        meta?.bezierPoints &&
        meta.bezierPoints.length >= 3 &&
        meta.vectorPenSettings?.closed
      ) {
        const sx = activeLayer.scaleX || 1;
        const sy = activeLayer.scaleY || 1;
        const ox = activeLayer.x || 0;
        const oy = activeLayer.y || 0;
        const worldPts: BezierPoint[] = meta.bezierPoints.map((pt) => ({
          ...pt,
          x: ox + pt.x * sx,
          y: oy + pt.y * sy,
          inX: ox + pt.inX * sx,
          inY: oy + pt.inY * sy,
          outX: ox + pt.outX * sx,
          outY: oy + pt.outY * sy,
        }));
        const vecSplit = splitVectorPolygonByLine(worldPts, p1, p2);
        if (vecSplit) {
          pushHistory('Vector Line Split');
          const partA = buildSplitVectorLayer(
            vecSplit.polyA,
            meta.vectorPenSettings,
            `${activeLayer.name} (جزء 1)`,
            vecSplit.normal.x * 9,
            vecSplit.normal.y * 9,
            activeLayer
          );
          const partB = buildSplitVectorLayer(
            vecSplit.polyB,
            meta.vectorPenSettings,
            `${activeLayer.name} (جزء 2)`,
            -vecSplit.normal.x * 9,
            -vecSplit.normal.y * 9,
            activeLayer
          );
          mutateCurrentPage((p) => {
            const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
            const nextLayers = [...p.layers];
            nextLayers.splice(idx, 1, partA, partB);
            return { ...p, layers: nextLayers, activeLayerId: partA.id };
          });
          setActiveTool('move');
          setToast('تم تقسيم شكل الفيكتور بالخط المستقيم إلى شكلين فيكتور مستقلين');
          return;
        }
      }

      // 3. Universal pixel-exact straight-line split (works on curved vectors, brushed shapes, photos, and any layer!)
      pushHistory('Line Slice');
      const lp1 = {
        x: (p1.x - activeLayer.x) / activeLayer.scaleX,
        y: (p1.y - activeLayer.y) / activeLayer.scaleY,
      };
      const lp2 = {
        x: (p2.x - activeLayer.x) / activeLayer.scaleX,
        y: (p2.y - activeLayer.y) / activeLayer.scaleY,
      };
      const { sideA, sideB, normal } = sliceCanvasByLine(activeLayer.canvas, lp1, lp2);
      if (!isMaskNonEmpty(sideA) || !isMaskNonEmpty(sideB)) {
        setToast('الخط المستقيم لم يقطع الشكل — اسحب الخط عابراً الشكل بالكامل');
        return;
      }

      const partA = createBlankRasterLayer(
        activeLayer.canvas.width,
        activeLayer.canvas.height,
        `${activeLayer.name} (جزء 1)`
      );
      partA.canvas = sideA;
      partA.originalCanvas = cloneCanvas(sideA);
      partA.x = Math.round(activeLayer.x + normal.x * 10);
      partA.y = Math.round(activeLayer.y + normal.y * 10);
      partA.scaleX = activeLayer.scaleX;
      partA.scaleY = activeLayer.scaleY;
      partA.blendMode = activeLayer.blendMode;
      partA.opacity = activeLayer.opacity;
      partA.effects = { ...activeLayer.effects };

      const partB = createBlankRasterLayer(
        activeLayer.canvas.width,
        activeLayer.canvas.height,
        `${activeLayer.name} (جزء 2)`
      );
      partB.canvas = sideB;
      partB.originalCanvas = cloneCanvas(sideB);
      partB.x = Math.round(activeLayer.x - normal.x * 10);
      partB.y = Math.round(activeLayer.y - normal.y * 10);
      partB.scaleX = activeLayer.scaleX;
      partB.scaleY = activeLayer.scaleY;
      partB.blendMode = activeLayer.blendMode;
      partB.opacity = activeLayer.opacity;
      partB.effects = { ...activeLayer.effects };

      mutateCurrentPage((p) => {
        const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
        const nextLayers = [...p.layers];
        nextLayers.splice(idx, 1, partA, partB);
        return { ...p, layers: nextLayers, activeLayerId: partA.id };
      });
      setActiveTool('move');
      setToast('تم تقسيم الشكل بالخط المستقيم إلى طبقتين مستقلتين');
    },
    [
      activeLayer,
      vectorPenPoints,
      vectorPen,
      editingVectorLayerId,
      currentPage.width,
      currentPage.height,
      activeColorHex,
      brush,
      pushHistory,
      mutateCurrentPage,
    ]
  );

  const handleFinalizePolygonSlice = useCallback(() => {
    if (polygonSlicePoints.length < 3) return;
    if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) {
      setPolygonSlicePoints([]);
      setToast('Select an unlocked raster layer to polygon-slice');
      return;
    }
    pushHistory('Polygon Slice');
    const localPts = polygonSlicePoints.map((pt) => ({
      x: (pt.x - activeLayer.x) / activeLayer.scaleX,
      y: (pt.y - activeLayer.y) / activeLayer.scaleY,
    }));
    const { inside, remainder } = sliceCanvasByPolygon(activeLayer.canvas, localPts);

    const cutLayer = createBlankRasterLayer(
      activeLayer.canvas.width,
      activeLayer.canvas.height,
      `${activeLayer.name} (Polygon Cut)`
    );
    cutLayer.canvas = inside;
    cutLayer.originalCanvas = cloneCanvas(inside);
    cutLayer.x = activeLayer.x + 14;
    cutLayer.y = activeLayer.y - 14;
    cutLayer.scaleX = activeLayer.scaleX;
    cutLayer.scaleY = activeLayer.scaleY;
    cutLayer.blendMode = activeLayer.blendMode;
    cutLayer.opacity = activeLayer.opacity;
    cutLayer.effects = { ...activeLayer.effects };

    mutateCurrentPage((p) => {
      const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
      const updatedOrig: RasterLayer = {
        ...activeLayer,
        canvas: remainder,
      };
      const nextLayers = [...p.layers];
      nextLayers.splice(idx, 1, cutLayer, updatedOrig);
      return { ...p, layers: nextLayers, activeLayerId: cutLayer.id };
    });
    setPolygonSlicePoints([]);
    setActiveTool('move');
    setToast('Separated polygon cutout into a new movable layer');
  }, [polygonSlicePoints, activeLayer, pushHistory, mutateCurrentPage]);

  // Open (فتح): Opens the image at its exact original full pixel size in a separate new page
  const handleOpenImageAsNewPage = useCallback(
    (file: File) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const origW = Math.max(1, Math.round(img.naturalWidth || img.width || 960));
        const origH = Math.max(1, Math.round(img.naturalHeight || img.height || 620));
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'صورة مفتوحة';

        pushHistory('Open Image as New Page');

        const newPage = createBlankPage(baseName, origW, origH);
        const imgLayer = createBlankRasterLayer(origW, origH, baseName);
        const ctx = imgLayer.canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, origW, origH);
        }
        imgLayer.originalCanvas = cloneCanvas(imgLayer.canvas);
        newPage.layers = [imgLayer];
        newPage.activeLayerId = imgLayer.id;

        setPages((prev) => {
          const next = [...prev, newPage];
          setPageIndex(next.length - 1);
          return next;
        });
        setSelectionMask(null);
        setExtractedPalette(extractPaletteFromCanvas(imgLayer.canvas, 10));

        // Auto-fit viewport zoom for large original photos while preserving exact pixel size
        if (origW > 960 || origH > 620) {
          const fitZoom = Math.min(1, Math.max(0.15, Math.min(860 / origW, 560 / origH)));
          setCanvasZoom(Number(fitZoom.toFixed(2)));
        } else {
          setCanvasZoom(1);
        }

        setRevision((r) => r + 1);
        setToast(`تم فتح «${baseName}» بحجمها الأصلي (${origW}×${origH}px) في صفحة جديدة ✓`);
        URL.revokeObjectURL(url);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setToast('تعذر فتح الصورة — تأكد من أن الملف صورة صالحة');
      };
      img.src = url;
    },
    [pushHistory]
  );

  // Import (استيراد): Adds the image as a new layer into the current active page
  const handleUploadImage = useCallback(
    (file: File) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        pushHistory('Import Image');
        // الصورة تُحفظ بدقتها الأصلية كاملة، وتُصغَّر للعرض فقط عبر مقياس الطبقة (بدون فقد جودة)
        const natW = Math.max(1, img.naturalWidth || img.width);
        const natH = Math.max(1, img.naturalHeight || img.height);
        const nl = createBlankRasterLayer(
          natW,
          natH,
          file.name.replace(/\.[^.]+$/, '') || 'Imported Image'
        );
        const scale = Math.min(currentPage.width / natW, currentPage.height / natH, 1);
        const dw = natW * scale;
        const dh = natH * scale;
        const ctx = nl.canvas.getContext('2d');
        if (ctx) ctx.drawImage(img, 0, 0, natW, natH);
        nl.x = Math.round((currentPage.width - dw) / 2);
        nl.y = Math.round((currentPage.height - dh) / 2);
        nl.scaleX = scale;
        nl.scaleY = scale;
        nl.originalCanvas = cloneCanvas(nl.canvas);
        mutateCurrentPage((p) => ({
          ...p,
          layers: [nl, ...p.layers],
          activeLayerId: nl.id,
        }));
        setExtractedPalette(extractPaletteFromCanvas(nl.canvas, 10));
        setToast(`تمت إضافة «${nl.name}» إلى الصفحة الحالية كطبقة جديدة ✓`);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  // Virtual Ctrl+V button: try reading system clipboard image first, else fallback to internal layer paste
  const handlePasteWithSystemClipboard = useCallback(async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const ext = imgType.split('/')[1] || 'png';
            const file = new File([blob], `pasted-image.${ext}`, { type: imgType });
            handleUploadImage(file);
            return;
          }
        }
      }
    } catch {
      // Clipboard read permission denied or unavailable -> fall back to internal layer paste
    }
    handlePaste();
  }, [handleUploadImage, handlePaste]);

  // Split-Screen Web Browser: Instant Ctrl Capture -> Built-in Image Library
  const handleCaptureWebImageToLibrary = useCallback((webImg: WebImageResult) => {
    const itemId = `lib_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const isStaticHost =
      window.location.protocol === 'file:' ||
      window.location.hostname.endsWith('.github.io') ||
      Boolean((window as unknown as { __LAMA_STANDALONE__?: boolean }).__LAMA_STANDALONE__);
    const previewSrc = isStaticHost
      ? webImg.thumbUrl || webImg.url
      : `/api/web-images/proxy?url=${encodeURIComponent(webImg.thumbUrl || webImg.url)}`;

    setImageLibrary((prev) => {
      const existing = prev.find((x) => x.originalUrl === webImg.url);
      if (existing) {
        return [existing, ...prev.filter((x) => x.id !== existing.id)];
      }
      const nextItem: LibraryImageItem = {
        id: itemId,
        title: webImg.title || 'صورة من الإنترنت',
        src: previewSrc,
        originalUrl: webImg.url,
        source: webImg.source,
        addedAt: Date.now(),
        width: webImg.width,
        height: webImg.height,
      };
      return [nextItem, ...prev].slice(0, 48);
    });
    setToast(`تم نقل "${webImg.title || 'الصورة'}" إلى مكتبة الصور ✓`);
  }, []);

  const handleUploadImageToLibrary = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const newItem: LibraryImageItem = {
        id: `lib_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: file.name.replace(/\.[^.]+$/, '') || 'صورة محلية',
        src: reader.result,
        source: 'جهازي',
        addedAt: Date.now(),
      };
      setImageLibrary((prev) => [newItem, ...prev].slice(0, 48));
      setToast(`تمت إضافة "${newItem.title}" إلى مكتبة الصور`);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleAddGeneratedToLibrary = useCallback((title: string, dataUrl: string) => {
    const newItem: LibraryImageItem = {
      id: `lib_forge_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || 'خامة مولّدة',
      src: dataUrl,
      source: 'مولد الخامات',
      addedAt: Date.now(),
    };
    setImageLibrary((prev) => [newItem, ...prev].slice(0, 48));
    setToast(`تم نقل "${newItem.title}" إلى مكتبة الاستديو ✓`);
  }, []);

  const handleToggleExpandSplit = useCallback(() => {
    setSplitBrowserWidth((prev) => {
      const expandedWidth = Math.max(760, Math.min(980, Math.round(window.innerWidth * 0.72)));
      return prev >= 740 ? 430 : expandedWidth;
    });
  }, []);

  const handleToggleExpandMaterialForge = useCallback(() => {
    setMaterialForgeWidth((prev) => {
      const expandedWidth = Math.max(820, Math.round(window.innerWidth * 0.82));
      return prev >= 800 ? Math.min(700, Math.round(window.innerWidth * 0.54)) : expandedWidth;
    });
  }, []);

  const handleToggleExpandLeather3D = useCallback(() => {
    setLeather3DWidth((prev) => {
      const expandedWidth = Math.max(840, Math.round(window.innerWidth * 0.84));
      return prev >= 820 ? Math.min(740, Math.round(window.innerWidth * 0.56)) : expandedWidth;
    });
  }, []);

  const handleInsertImageDataUrlToCanvas = useCallback(
    (dataUrl: string, label: string) => {
      const img = new Image();
      img.onload = () => {
        pushHistory(`إدراج خامة 3D (${label})`);
        const nl = createBlankRasterLayer(
          currentPage.width,
          currentPage.height,
          label.slice(0, 30) || 'خامة جلد 3D'
        );
        const scale = Math.min(
          (currentPage.width * 0.88) / Math.max(1, img.width),
          (currentPage.height * 0.88) / Math.max(1, img.height),
          1
        );
        const dw = Math.max(24, Math.round(img.width * scale));
        const dh = Math.max(24, Math.round(img.height * scale));
        const dx = Math.round((currentPage.width - dw) / 2);
        const dy = Math.round((currentPage.height - dh) / 2);
        const ctx = nl.canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, dx, dy, dw, dh);
        }
        nl.originalCanvas = cloneCanvas(nl.canvas);
        mutateCurrentPage((p) => ({
          ...p,
          layers: [nl, ...p.layers],
          activeLayerId: nl.id,
        }));
        setActiveTool('move');
        setToast(`تم إرسال "${label}" إلى لوحة العمل ✓`);
      };
      img.src = dataUrl;
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  const handleDeleteLibraryImage = useCallback((id: string) => {
    setImageLibrary((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleInsertLibraryImageToCanvas = useCallback(
    (item: LibraryImageItem) => {
      const loadAndInsert = (srcUrl: string, fallbackUrl?: string) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          pushHistory(`إدراج صورة من المكتبة (${item.title})`);
          const nl = createBlankRasterLayer(
            currentPage.width,
            currentPage.height,
            item.title.slice(0, 26) || 'صورة من المكتبة'
          );
          const scale = Math.min(
            (currentPage.width * 0.78) / Math.max(1, img.width),
            (currentPage.height * 0.78) / Math.max(1, img.height),
            1
          );
          const dw = Math.max(24, Math.round(img.width * scale));
          const dh = Math.max(24, Math.round(img.height * scale));
          const dx = Math.round((currentPage.width - dw) / 2);
          const dy = Math.round((currentPage.height - dh) / 2);
          const ctx = nl.canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, dx, dy, dw, dh);
          }
          nl.originalCanvas = cloneCanvas(nl.canvas);
          mutateCurrentPage((p) => ({
            ...p,
            layers: [nl, ...p.layers],
            activeLayerId: nl.id,
          }));
          setActiveTool('move');
          setToast(`تم إدراج "${item.title}" في لوحة العمل`);
        };
        img.onerror = () => {
          if (fallbackUrl && fallbackUrl !== srcUrl) {
            loadAndInsert(fallbackUrl);
          } else {
            setToast('تعذر إدراج الصورة — جرب صورة أخرى من المكتبة');
          }
        };
        img.src = srcUrl;
      };

      const isStaticHost =
        window.location.protocol === 'file:' ||
        window.location.hostname.endsWith('.github.io') ||
        Boolean((window as unknown as { __LAMA_STANDALONE__?: boolean }).__LAMA_STANDALONE__);
      if (item.src.startsWith('data:image/')) {
        loadAndInsert(item.src);
      } else if (!isStaticHost && item.originalUrl) {
        loadAndInsert(
          `/api/web-images/proxy?url=${encodeURIComponent(item.originalUrl)}`,
          item.src
        );
      } else {
        loadAndInsert(item.originalUrl || item.src, item.src);
      }
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  const handleExtractPalette = useCallback(
    (source: 'layer' | 'composite') => {
      let targetCanvas: HTMLCanvasElement;
      if (source === 'layer' && activeLayer && activeLayer.type === 'raster') {
        targetCanvas = activeLayer.canvas;
      } else {
        targetCanvas = createCanvas(currentPage.width, currentPage.height);
        renderComposite(targetCanvas, currentPage.layers, currentPage.width, currentPage.height);
      }
      const swatches = extractPaletteFromCanvas(targetCanvas, 12);
      setExtractedPalette(swatches);
      setToast(`Extracted ${swatches.length} dominant colors into palette library`);
    },
    [activeLayer, currentPage]
  );

  const handleAlignLayer = useCallback(
    (align: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
      if (!activeLayer || activeLayer.locked) return;
      pushHistory('Align Layer');
      let box: { x: number; y: number; width: number; height: number } | null = null;
      if (activeLayer.type === 'raster') {
        const b = getContentBounds(activeLayer.canvas);
        if (b) {
          box = {
            x: activeLayer.x + b.x * activeLayer.scaleX,
            y: activeLayer.y + b.y * activeLayer.scaleY,
            width: b.width * activeLayer.scaleX,
            height: b.height * activeLayer.scaleY,
          };
        }
      } else {
        box = {
          x: activeLayer.mask.x + activeLayer.x,
          y: activeLayer.mask.y + activeLayer.y,
          width: activeLayer.mask.width * activeLayer.scaleX,
          height: activeLayer.mask.height * activeLayer.scaleY,
        };
      }
      if (!box) return;

      let dx = 0;
      let dy = 0;
      if (align === 'left') dx = -box.x;
      if (align === 'center-h') dx = (currentPage.width - box.width) / 2 - box.x;
      if (align === 'right') dx = currentPage.width - box.width - box.x;
      if (align === 'top') dy = -box.y;
      if (align === 'center-v') dy = (currentPage.height - box.height) / 2 - box.y;
      if (align === 'bottom') dy = currentPage.height - box.height - box.y;

      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === activeLayer.id
            ? { ...l, x: +(l.x + dx).toFixed(1), y: +(l.y + dy).toFixed(1) }
            : l
        ),
      }));
    },
    [activeLayer, currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  // Live H / W / X / Y Geometry Input Handler (Bottom-Left Panel below Colors)
  const handleSetLayerBoxMetric = useCallback(
    (field: 'h' | 'w' | 'x' | 'y', val: number) => {
      if (!activeLayer || activeLayer.locked || !isFinite(val)) return;
      if (activeLayer.type === 'effect') {
        if (field === 'w') {
          const nextW = Math.max(8, val / Math.max(0.05, activeLayer.scaleX));
          handleUpdateEffectMask(activeLayer.id, { width: +nextW.toFixed(1) });
        } else if (field === 'h') {
          const nextH = Math.max(8, val / Math.max(0.05, activeLayer.scaleY));
          handleUpdateEffectMask(activeLayer.id, { height: +nextH.toFixed(1) });
        } else if (field === 'x') {
          handleUpdateLayer(activeLayer.id, { x: +(val - activeLayer.mask.x).toFixed(1) });
        } else if (field === 'y') {
          handleUpdateLayer(activeLayer.id, { y: +(val - activeLayer.mask.y).toFixed(1) });
        }
        return;
      }

      const b = getContentBounds(activeLayer.canvas);
      const baseW = b ? Math.max(1, b.width) : activeLayer.canvas.width;
      const baseH = b ? Math.max(1, b.height) : activeLayer.canvas.height;
      const baseX = b ? b.x : 0;
      const baseY = b ? b.y : 0;

      if (field === 'w') {
        const nextScaleX = Math.max(0.05, Math.min(8, val / baseW));
        handleUpdateLayer(activeLayer.id, { scaleX: +nextScaleX.toFixed(4) });
      } else if (field === 'h') {
        const nextScaleY = Math.max(0.05, Math.min(8, val / baseH));
        handleUpdateLayer(activeLayer.id, { scaleY: +nextScaleY.toFixed(4) });
      } else if (field === 'x') {
        handleUpdateLayer(activeLayer.id, {
          x: +(val - baseX * activeLayer.scaleX).toFixed(1),
        });
      } else if (field === 'y') {
        handleUpdateLayer(activeLayer.id, {
          y: +(val - baseY * activeLayer.scaleY).toFixed(1),
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeLayer]
  );

  const armDuplicateChord = useCallback(() => {
    setDupChordArmed(true);
    if (activeTool === 'vector-pen') {
      setToast('وضعية الشد لصنع الميلان مفعّلة (Ctrl+D) — اسحب فوق الكانفاس لتحريك ذراع الانحناء');
    } else {
      setToast('Smart Duplicate armed — press ← or → to duplicate element or page');
    }
    if (dupChordTimer.current) window.clearTimeout(dupChordTimer.current);
    dupChordTimer.current = window.setTimeout(() => {
      if (!dupChordHeldRef.current) {
        setDupChordArmed(false);
      }
    }, activeTool === 'vector-pen' ? 6000 : 3500);
  }, [activeTool]);

  // Momentary iPad Press-and-Hold Virtual Modifier Controllers (supports simultaneous Left CTR + Right Ctrl + Shift + Ctrl+D!)
  const handleSetVirtualCtrlSource = useCallback(
    (source: 'left-ctr' | 'right-ctrl', active: boolean) => {
      const prevActive = virtualCtrlRef.current;
      if (active) {
        virtualCtrlSourcesRef.current.add(source);
      } else {
        virtualCtrlSourcesRef.current.delete(source);
      }
      const nextActive = virtualCtrlSourcesRef.current.size > 0;
      virtualCtrlRef.current = nextActive;
      setVirtualCtrl(nextActive);
      // Instant pulse for Split Web Browser Ctrl-to-Library capture on iPad!
      if (!prevActive && nextActive) {
        setCtrlPressPulse((p) => p + 1);
      }
      // Two-finger iPad chord: Holding Shift + pressing Ctrl inverts selection immediately!
      if (!prevActive && nextActive && virtualShiftRef.current) {
        handleInvertSelection();
      }
    },
    [handleInvertSelection]
  );

  const handleSetVirtualShift = useCallback(
    (active: boolean) => {
      const prevActive = virtualShiftRef.current;
      virtualShiftRef.current = active;
      setVirtualShift(active);
      // Two-finger iPad chord: Holding Ctrl + pressing Shift inverts selection immediately!
      if (!prevActive && active && virtualCtrlRef.current) {
        handleInvertSelection();
      }
    },
    [handleInvertSelection]
  );

  const handleSetDupChordHeld = useCallback(
    (active: boolean) => {
      dupChordHeldRef.current = active;
      if (dupChordTimer.current) {
        window.clearTimeout(dupChordTimer.current);
        dupChordTimer.current = null;
      }
      setDupChordArmed(active);
      if (active) {
        if (activeTool === 'vector-pen') {
          setToast('وضعية الشد لصنع الميلان مفعّلة (Ctrl+D) — اسحب فوق الكانفاس لتقويس المسار');
        } else {
          setToast('Ctrl+D مضغوط — اضغط ← أو → أو اسحب أي عنصر للتكرار');
        }
      }
    },
    [activeTool]
  );

  // Live Brush Updater — automatically activates Brush tool when picking a calligraphy brush and re-renders active Vector layer live!
  const handleChangeBrushLive = useCallback(
    (patch: Partial<BrushSettings>) => {
      const nextBrush: BrushSettings = { ...brush, ...patch };
      setBrush(nextBrush);

      if (
        (patch.calligraphyId !== undefined && patch.calligraphyId !== null) ||
        patch.preset === 'calligraphy'
      ) {
        if (activeTool !== 'brush') {
          setActiveTool('brush');
        }
      }

      if (
        activeLayer &&
        activeLayer.type === 'raster' &&
        activeLayer.vectorStrokeMeta &&
        !activeLayer.locked
      ) {
        const meta = activeLayer.vectorStrokeMeta;
        const { pathD, svgMarkup } = buildVectorSvgDocument(
          meta.kind,
          meta.points,
          activeLayer.canvas.width,
          activeLayer.canvas.height,
          activeColorHex,
          nextBrush
        );
        const nextMeta: VectorStrokeMeta = {
          ...meta,
          svgPathD: pathD,
          svgMarkup,
          color: activeColorHex,
          brushSnapshot: {
            ...nextBrush,
            rotationProfile: [...nextBrush.rotationProfile],
          },
        };

        const nextCanvas = createCanvas(activeLayer.canvas.width, activeLayer.canvas.height);
        renderCalligraphyStrokeOnCanvas(
          nextCanvas,
          nextMeta.points,
          nextBrush,
          activeColorHex,
          nextMeta.kind
        );

        mutateCurrentPage((p) => ({
          ...p,
          layers: p.layers.map((l) =>
            l.id === activeLayer.id && l.type === 'raster'
              ? {
                  ...l,
                  canvas: nextCanvas,
                  originalCanvas: cloneCanvas(nextCanvas),
                  vectorStrokeMeta: nextMeta,
                }
              : l
          ),
        }));
      }
    },
    [brush, activeTool, activeLayer, activeColorHex, mutateCurrentPage]
  );

  // Global Physical Keyboard Shortcut Engine (Works in Arabic & English layouts via e.code + live mechanical feedback!)
  useEffect(() => {
    const isTextEntryElement = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const inputType = ((el as HTMLInputElement).type || 'text').toLowerCase();
        // Allow physical keyboard shortcuts when a slider, checkbox, radio, color picker, or button has focus!
        if (
          inputType === 'range' ||
          inputType === 'checkbox' ||
          inputType === 'radio' ||
          inputType === 'color' ||
          inputType === 'button' ||
          inputType === 'submit'
        ) {
          return false;
        }
        return true;
      }
      return false;
    };

    const normalizePhysicalKey = (e: KeyboardEvent): string => {
      switch (e.code) {
        case 'KeyA':
          return 'a';
        case 'KeyB':
          return 'b';
        case 'KeyC':
          return 'c';
        case 'KeyD':
          return 'd';
        case 'KeyE':
          return 'e';
        case 'KeyG':
          return 'g';
        case 'KeyI':
          return 'i';
        case 'KeyL':
          return 'l';
        case 'KeyM':
          return 'm';
        case 'KeyP':
          return 'p';
        case 'KeyV':
          return 'v';
        case 'KeyW':
          return 'w';
        case 'KeyX':
          return 'x';
        case 'KeyY':
          return 'y';
        case 'KeyZ':
          return 'z';
        case 'BracketLeft':
          return '[';
        case 'BracketRight':
          return ']';
        case 'ControlLeft':
        case 'ControlRight':
        case 'MetaLeft':
        case 'MetaRight':
          return 'control';
        case 'ShiftLeft':
        case 'ShiftRight':
          return 'shift';
        case 'ArrowUp':
          return 'arrowup';
        case 'ArrowDown':
          return 'arrowdown';
        case 'ArrowLeft':
          return 'arrowleft';
        case 'ArrowRight':
          return 'arrowright';
        case 'Escape':
          return 'escape';
        case 'Delete':
        case 'Backspace':
          return 'delete';
        default:
          return e.key.toLowerCase();
      }
    };

    const getSoundVariant = (normKey: string): 'standard' | 'modifier' | 'arrow' => {
      if (normKey === 'control' || normKey === 'shift' || normKey === 'escape' || normKey === 'delete') {
        return 'modifier';
      }
      if (normKey.startsWith('arrow')) return 'arrow';
      return 'standard';
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (isTextEntryElement(target)) {
        return;
      }

      const key = normalizePhysicalKey(e);
      if ((key === 'control' || e.key === 'Control' || e.key === 'Meta') && !e.repeat) {
        setCtrlPressPulse((p) => p + 1);
      }

      if (!e.repeat) {
        playMechanicalKeyDown(getSoundVariant(key), 0.72);
      }

      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        if (e.key) next.add(e.key.toLowerCase());
        return next;
      });

      const ctrl = e.ctrlKey || e.metaKey || virtualCtrl;
      const shift = e.shiftKey || virtualShift;
      const alt = e.altKey;

      if (e.key === 'Enter' || e.code === 'Enter') {
        if (activeTool === 'vector-pen' && vectorPenPoints.length >= 2) {
          e.preventDefault();
          commitVectorPenRef.current();
          return;
        }
        if (activeTool === 'pen-bezier' && bezierPoints.length >= 2) {
          e.preventDefault();
          handleFinalizeBezier();
          return;
        }
        if (activeTool === 'select-polygon' && polygonSelectPoints.length >= 3) {
          e.preventDefault();
          handleFinalizePolygonSelect();
          return;
        }
        if (activeTool === 'slice-polygon' && polygonSlicePoints.length >= 3) {
          e.preventDefault();
          handleFinalizePolygonSlice();
          return;
        }
        if (activeTool === 'crop-rect' && pendingCropRect) {
          e.preventDefault();
          handleApplyRectCrop();
          return;
        }
      }

      if (key === 'escape') {
        e.preventDefault();
        exitToArrowRef.current();
        return;
      }

      // Alt + Backspace/Delete -> Instant Fill Selection with Active Color (Photoshop standard!)
      if (alt && key === 'delete') {
        e.preventDefault();
        handleFillSelection();
        return;
      }

      if (key === 'delete') {
        e.preventDefault();
        if (activeTool === 'vector-pen' && vectorPenPoints.length > 0) {
          if (
            vectorPen.editCornersMode &&
            selectedVectorPointIdx !== null &&
            vectorPenPoints.length > 2
          ) {
            setVectorPenPoints((prev) =>
              prev.filter((_, idx) => idx !== selectedVectorPointIdx)
            );
            setSelectedVectorPointIdx(null);
          } else {
            setVectorPenPoints((prev) => prev.slice(0, -1));
          }
          return;
        }
        deleteActiveRef.current();
        return;
      }

      if (ctrl && key === 'z' && !shift) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((ctrl && key === 'y') || (ctrl && shift && key === 'z')) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Ctrl + Shift: Invert Selection
      if (
        (key === 'shift' && (e.ctrlKey || e.metaKey)) ||
        (key === 'control' && e.shiftKey) ||
        (ctrl && shift && key === 'i')
      ) {
        e.preventDefault();
        handleInvertSelection();
        return;
      }

      if (ctrl && key === 'a') {
        e.preventDefault();
        handleSelectAll();
        return;
      }
      if (ctrl && key === 'c') {
        e.preventDefault();
        handleCopy();
        return;
      }
      if (ctrl && key === 'x') {
        e.preventDefault();
        handleCopy();
        deleteActiveRef.current();
        setToast('تم القص (Ctrl + X)');
        return;
      }
      // IMPORTANT: For physical laptop Ctrl+V / Cmd+V, do NOT preventDefault so the browser's
      // native 'paste' event fires — allowing direct paste of images copied from Google Images!
      if (ctrl && key === 'v') {
        if (virtualCtrl && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          void handlePasteWithSystemClipboard();
        }
        return;
      }
      if (ctrl && key === 'd') {
        e.preventDefault();
        if (activeTool === 'vector-pen') {
          // Hold Ctrl+D during Vector Pen drawing to activate Curve Pull Mode (وضعية الشد لصنع الميلان)
          dupChordHeldRef.current = true;
          setDupChordArmed(true);
          if (!e.repeat) {
            setToast('وضعية الشد لصنع الميلان مفعّلة (Ctrl+D) — اسحب على الكانفاس لتقويس النقطة');
          }
        } else {
          armDuplicateChord();
        }
        return;
      }

      // Single-key Laptop Tool Shortcuts (works with BOTH Arabic & English keyboard layouts via e.code!)
      if (!ctrl && !alt) {
        if (key === 'v') {
          setActiveTool('move');
          setToast('أداة التحريك (V)');
          return;
        }
        if (key === 'b') {
          setActiveTool('brush');
          setToast('أداة الفرشاة (B)');
          return;
        }
        if (key === 'e') {
          setActiveTool('eraser');
          setToast('أداة الممحاة (E)');
          return;
        }
        if (key === 'g') {
          setActiveTool('fill');
          setToast('أداة التعبئة (G) — اختر تعبئة كل المحدد أو حسب اللون');
          return;
        }
        if (key === 'i') {
          setActiveTool('eyedropper');
          setToast('قطارة سحب اللون (I) — اضغط على أي صورة داخل العمل لسحب لونها');
          return;
        }
        if (key === 'w') {
          setActiveTool('magic-wand');
          setToast('تحديد حسب اللون (W)');
          return;
        }
        if (key === 'm') {
          setActiveTool('select-rect');
          setToast('تحديد مستطيل / زاوية (M)');
          return;
        }
        if (key === 'l') {
          setActiveTool('lasso');
          setToast('تحديد حر (L)');
          return;
        }
        if (key === 'p') {
          setActiveTool('vector-pen');
          setToast('قلم الفيكتور (P)');
          return;
        }
        if (key === '[') {
          e.preventDefault();
          handleChangeBrushLive({ size: Math.max(1, Number((brush.size - 3).toFixed(1))) });
          return;
        }
        if (key === ']') {
          e.preventDefault();
          handleChangeBrushLive({ size: Math.min(120, Number((brush.size + 3).toFixed(1))) });
          return;
        }
      }

      // Arrow keys:
      // - With Ctrl+D armed: Smart Duplicate Left/Right
      // - With Ctrl: ArrowUp=Line Slice, ArrowDown=Polygon Slice, ArrowLeft/Right=Page Navigation
      // - Plain Arrow keys: Sub-pixel nudge with progressive acceleration (Shift = 10x fast nudge!)
      if (
        key === 'arrowright' ||
        key === 'arrowleft' ||
        key === 'arrowup' ||
        key === 'arrowdown'
      ) {
        e.preventDefault();

        if (key === 'arrowright' && (dupChordArmed || (ctrl && pressedKeys.has('d')))) {
          handleSmartDuplicateDirection('right');
          return;
        }
        if (key === 'arrowleft' && (dupChordArmed || (ctrl && pressedKeys.has('d')))) {
          handleSmartDuplicateDirection('left');
          return;
        }

        if (ctrl) {
          if (key === 'arrowup') {
            setActiveTool('slice-line');
            setToast('Line Slice Mode active (Ctrl + ↑) — drag across shape to split');
          } else if (key === 'arrowdown') {
            setActiveTool('slice-polygon');
            setPolygonSlicePoints([]);
            setToast('Polygon Slice Mode active (Ctrl + ↓) — click vertices, press Enter');
          } else if (key === 'arrowright') {
            handleNavigatePage('right');
          } else if (key === 'arrowleft') {
            handleNavigatePage('left');
          }
          return;
        }

        // Plain arrow key: progressive acceleration while held (Shift boosts 10x!)
        if (e.repeat && arrowHoldCountRef.current.key === key) {
          arrowHoldCountRef.current.count += 1;
        } else {
          arrowHoldCountRef.current = { key, count: 1 };
        }
        const c = arrowHoldCountRef.current.count;
        const baseAccel =
          c < 4 ? 1 : c < 9 ? 3 : c < 16 ? 8 : c < 25 ? 18 : 35;
        const accel = shift ? baseAccel * 10 : baseAccel;

        if (key === 'arrowright') handleNudgeActiveLayer(1, 0, accel);
        else if (key === 'arrowleft') handleNudgeActiveLayer(-1, 0, accel);
        else if (key === 'arrowup') handleNudgeActiveLayer(0, -1, accel);
        else if (key === 'arrowdown') handleNudgeActiveLayer(0, 1, accel);
      }
    };

    // Native Laptop Ctrl+V Paste Listener: Paste images copied from Google, screenshots, or internal layers!
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (isTextEntryElement(target)) {
        return;
      }

      const items = e.clipboardData?.items;
      if (items && items.length > 0) {
        for (let i = 0; i < items.length; i += 1) {
          const item = items[i];
          if (item.kind === 'file' && item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              handleUploadImage(file);
              return;
            }
          }
        }
      }

      // Check for HTML <img src="..."> copied from Google Images or browsers
      const html = e.clipboardData?.getData('text/html') || '';
      if (html) {
        const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgMatch && imgMatch[1]) {
          e.preventDefault();
          handleInsertPastedImageFromUrl(imgMatch[1].replace(/&amp;/g, '&'), 'صورة من قوقل');
          return;
        }
      }

      // Check for direct image URL or data:image pasted as plain text
      const text = (e.clipboardData?.getData('text/plain') || '').trim();
      if (
        text &&
        (text.startsWith('data:image/') ||
          /^https?:\/\/[^\s]+\.(?:png|jpe?g|webp|gif|avif|bmp|svg)(?:\?[^\s]*)?$/i.test(text) ||
          /^https?:\/\/encrypted-tbn\d*\.gstatic\.com\/images/i.test(text))
      ) {
        e.preventDefault();
        handleInsertPastedImageFromUrl(text, 'صورة من رابط');
        return;
      }

      // Otherwise fallback cleanly to internal copied layer/selection paste
      if (clipboard) {
        e.preventDefault();
        handlePaste();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = normalizePhysicalKey(e);
      playMechanicalKeyUp(getSoundVariant(key), 0.55);
      if (arrowHoldCountRef.current.key === key) {
        arrowHoldCountRef.current = { key: '', count: 0 };
      }
      if (activeTool === 'vector-pen' && (key === 'd' || key === 'control')) {
        dupChordHeldRef.current = false;
        setDupChordArmed(false);
      }
      setPressedKeys((prev) => {
        if (!prev.has(key) && !prev.has(e.key.toLowerCase())) return prev;
        const next = new Set(prev);
        next.delete(key);
        next.delete(e.key.toLowerCase());
        return next;
      });
    };

    const onBlur = () => {
      dupChordHeldRef.current = false;
      setDupChordArmed(false);
      setPressedKeys(new Set());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    activeTool,
    brush.size,
    clipboard,
    bezierPoints.length,
    vectorPenPoints.length,
    polygonSelectPoints.length,
    polygonSlicePoints.length,
    pendingCropRect,
    virtualCtrl,
    virtualShift,
    dupChordArmed,
    pressedKeys,
    handleChangeBrushLive,
    handleFillSelection,
    handleFinalizeBezier,
    handleFinalizePolygonSelect,
    handleFinalizePolygonSlice,
    handleApplyRectCrop,
    handleUndo,
    handleRedo,
    handleInvertSelection,
    handleSelectAll,
    handleCopy,
    handlePaste,
    handlePasteWithSystemClipboard,
    handleUploadImage,
    handleInsertPastedImageFromUrl,
    armDuplicateChord,
    handleSmartDuplicateDirection,
    handleNavigatePage,
    handleNudgeActiveLayer,
  ]);

  // Exit ANY active tool/mode/crop/bezier/selection-action and immediately return to Move/Select Arrow
  const handleExitAllModesToArrow = useCallback(() => {
    setBezierPoints([]);
    setVectorPenPoints([]);
    setPolygonSelectPoints([]);
    setPolygonSlicePoints([]);
    setPendingCropRect(null);
    setDupChordArmed(false);
    setArmedAction(null);
    setActiveTool('move');
    if (activeLayer && activeLayer.type === 'raster' && activeLayer.editMaskMode) {
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === activeLayer.id && l.type === 'raster'
            ? { ...l, editMaskMode: false }
            : l
        ),
      }));
    }
    setToast('تم الخروج من الوضع والعودة لأداة السهم');
  }, [activeLayer, mutateCurrentPage]);

  // Delete selected pixels (if a selection exists) OR delete active layer
  const handleDeleteActiveOrSelection = useCallback(() => {
    if (selectionMask) {
      handleEraseWithSelection(false);
      return;
    }
    if (activeLayer) {
      handleDeleteLayer(activeLayer.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionMask, activeLayer]);

  const exitToArrowRef = useRef<() => void>(() => {});
  exitToArrowRef.current = handleExitAllModesToArrow;
  const deleteActiveRef = useRef<() => void>(() => {});
  deleteActiveRef.current = handleDeleteActiveOrSelection;

  // Auto-estimate 16-station brush rotation curve from the active vector path or last drawn stroke
  const handleAutoEstimateRotation = useCallback(() => {
    const sourcePts =
      activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
        ? activeLayer.vectorStrokeMeta.points
        : lastBrushStroke;
    if (!sourcePts || sourcePts.length < 2) {
      setToast('ارسم خطاً بالفرشاة أولاً ليتم تقدير الالتفاتات آلياً');
      return;
    }
    const smooth = resampleAndSmoothPath(sourcePts, 52);
    const estimated = estimateRotationProfileFromPath(smooth, brush.nibAngle);
    handleChangeBrushLive({
      rotationEnabled: true,
      rotationProfile: estimated,
    });
    setToast('تم تقدير نسبة التفاتات الفرشة آلياً من مسار الخط الأساسي على الرسم البياني');
  }, [activeLayer, lastBrushStroke, brush.nibAngle, handleChangeBrushLive]);

  // Convert basic drawn stroke into an editable Vector Path (auto-estimating rotation) or closed Vector Shape
  const handleConvertStrokeToVector = useCallback(
    (kind: 'path' | 'shape') => {
      const existingVector =
        activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
          ? activeLayer.vectorStrokeMeta
          : null;
      const rawPoints = existingVector ? existingVector.points : lastBrushStroke;
      if (!rawPoints || rawPoints.length < 2) {
        setToast('ارسم خطاً بالفرشاة أولاً ثم اضغط للتحويل إلى فيكتور');
        return;
      }

      const smoothPts = resampleAndSmoothPath(rawPoints, 56);
      const effectiveCalligId = brush.calligraphyId ?? ARABIC_CALLIGRAPHY_BRUSHES[0].id;
      const estimatedProfile =
        kind === 'path'
          ? estimateRotationProfileFromPath(smoothPts, brush.nibAngle)
          : [...brush.rotationProfile];

      const effectiveBrush: BrushSettings = {
        ...brush,
        preset: 'calligraphy',
        calligraphyId: effectiveCalligId,
        size: Math.max(8, brush.size),
        rotationEnabled: kind === 'path' ? true : brush.rotationEnabled,
        rotationProfile: estimatedProfile,
      };

      if (kind === 'path') {
        setBrush(effectiveBrush);
      }

      const { pathD, svgMarkup } = buildVectorSvgDocument(
        kind,
        smoothPts,
        currentPage.width,
        currentPage.height,
        activeColorHex,
        effectiveBrush
      );

      const meta: VectorStrokeMeta = {
        kind,
        points: smoothPts,
        svgPathD: pathD,
        svgMarkup,
        color: activeColorHex,
        brushSnapshot: {
          ...effectiveBrush,
          rotationProfile: [...effectiveBrush.rotationProfile],
        },
      };

      pushHistory(
        kind === 'path' ? 'Convert Stroke to Vector Path' : 'Convert Stroke to Vector Shape'
      );

      const presetName =
        ARABIC_CALLIGRAPHY_BRUSHES.find((b) => b.id === effectiveCalligId)?.nameAr ?? 'خط عربي';
      const canvas = createCanvas(currentPage.width, currentPage.height);
      renderCalligraphyStrokeOnCanvas(canvas, smoothPts, effectiveBrush, activeColorHex, kind);

      const newLayer = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        kind === 'path' ? `مسار فيكتور · ${presetName}` : `شكل فيكتور · ${presetName}`
      );
      newLayer.canvas = canvas;
      newLayer.originalCanvas = cloneCanvas(canvas);
      newLayer.vectorStrokeMeta = meta;

      mutateCurrentPage((p) => ({
        ...p,
        layers: [newLayer, ...p.layers],
        activeLayerId: newLayer.id,
      }));
      setToast(
        kind === 'path'
          ? 'تم تحويل الخط إلى مسار فيكتور وتقدير رسم الالتفاتات آلياً!'
          : 'تم تحويل الخط إلى شكل فيكتور مغلق (SVG) — يمكنك تعديل الالتفاتات أو تنزيله!'
      );
    },
    [
      activeLayer,
      lastBrushStroke,
      brush,
      activeColorHex,
      currentPage.width,
      currentPage.height,
      pushHistory,
      mutateCurrentPage,
    ]
  );

  const handleDownloadActiveVectorSvg = useCallback(() => {
    if (!activeLayer || activeLayer.type !== 'raster' || !activeLayer.vectorStrokeMeta) {
      setToast('اختر طبقة فيكتور أولاً لتنزيل ملف SVG');
      return;
    }
    const meta = activeLayer.vectorStrokeMeta;
    const svgMarkup =
      meta.points.length > 0
        ? buildVectorSvgDocument(
            meta.kind,
            meta.points,
            currentPage.width,
            currentPage.height,
            meta.color,
            meta.brushSnapshot
          ).svgMarkup
        : meta.svgMarkup;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-vector-${meta.kind}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast('تم تنزيل ملف الفيكتور بصيغة SVG');
  }, [activeLayer, currentPage.width, currentPage.height]);

  // Ensure drawing with Brush ALWAYS succeeds even if an Effect or locked layer is selected
  const handleEnsureDrawableLayer = useCallback((): RasterLayer | null => {
    if (activeLayer && activeLayer.type === 'raster' && !activeLayer.locked) {
      return activeLayer;
    }
    pushHistory('New Drawing Layer');
    const newLayer = createBlankRasterLayer(
      currentPage.width,
      currentPage.height,
      'طبقة رسم'
    );
    mutateCurrentPage((p) => ({
      ...p,
      layers: [newLayer, ...p.layers],
      activeLayerId: newLayer.id,
    }));
    return newLayer;
  }, [activeLayer, currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]);

  // Clear active vector pen session (cancel drawing or post-drawing corner edit)
  // Centralized VectorPen updater: automatically converts an open line into a filled closed shape when `closed` becomes true!
  const handleChangeVectorPen = useCallback(
    (patch: Partial<VectorPenSettings>) => {
      setVectorPen((prev) => {
        const next: VectorPenSettings = { ...prev, ...patch };
        if (patch.closed === true && !prev.closed) {
          if (patch.fillEnabled === undefined && !prev.fillEnabled) {
            next.fillEnabled = true;
            if (!next.fillColor) {
              next.fillColor = prev.strokeColor || activeColorHex;
            }
          }
          setToast('تحوّل الخط تلقائياً إلى شكل مغلق معبأ');
        }
        return next;
      });
    },
    [activeColorHex]
  );

  const handleClearVectorPen = useCallback(() => {
    setVectorPenPoints([]);
    setEditingVectorLayerId(null);
    setSelectedVectorPointIdx(null);
    setJoinPointSelection([]);
    setVectorPen((prev) => ({
      ...prev,
      pullMode: false,
      editCornersMode: false,
      joinPointsMode: false,
    }));
  }, []);

  // Enter Cross-Shape Point Join / Merge Mode
  const handleToggleJoinPointsMode = useCallback(() => {
    setActiveTool('vector-pen');
    setLeftPanelTab('calligraphy');
    setVectorSubTabRequest('pen');
    setJoinPointSelection([]);
    setVectorPen((prev) => {
      const nextJoin = !prev.joinPointsMode;
      if (nextJoin) {
        setToast('اختر نقطة أولى ثم نقطة ثانية في نفس الشكل أو في شكل آخر للدمج أو التوصيل');
      }
      return {
        ...prev,
        joinPointsMode: nextJoin,
        editCornersMode: false,
        pullMode: false,
      };
    });
  }, []);

  // Execute Connect (توصيل) or Merge/Weld (دمج) between 2 selected points (same shape OR across 2 shapes!)
  const handleExecuteJoinOrMergePoints = useCallback(
    (mode: 'connect' | 'merge') => {
      if (joinPointSelection.length !== 2) {
        setToast('اختر نقطتين أولاً (نقطة في الشكل الأول ونقطة في الشكل الثاني أو نفس المسار)');
        return;
      }
      const [refA, refB] = joinPointSelection;

      const resolveSource = (
        ref: VectorPointRef
      ): {
        pts: BezierPoint[];
        settings: VectorPenSettings;
        layer: RasterLayer | null;
      } | null => {
        if (ref.source === 'live') {
          if (vectorPenPoints.length === 0) return null;
          return { pts: vectorPenPoints, settings: vectorPen, layer: null };
        }
        const found = currentPage.layers.find(
          (l) => l.id === ref.layerId && l.type === 'raster'
        ) as RasterLayer | undefined;
        const metaPts = found?.vectorStrokeMeta?.bezierPoints;
        if (!found || !metaPts || metaPts.length === 0) return null;
        const sx = found.scaleX || 1;
        const sy = found.scaleY || 1;
        const ox = found.x || 0;
        const oy = found.y || 0;
        const worldPts: BezierPoint[] = metaPts.map((pt) => ({
          ...pt,
          x: ox + pt.x * sx,
          y: oy + pt.y * sy,
          inX: ox + pt.inX * sx,
          inY: oy + pt.inY * sy,
          outX: ox + pt.outX * sx,
          outY: oy + pt.outY * sy,
        }));
        return {
          pts: worldPts,
          settings: found.vectorStrokeMeta?.vectorPenSettings || vectorPen,
          layer: found,
        };
      };

      const srcA = resolveSource(refA);
      const srcB = resolveSource(refB);
      if (!srcA || !srcB) {
        setToast('تعذّر قراءة نقاط أحد الشكلين — أعد اختيار النقطتين');
        setJoinPointSelection([]);
        return;
      }

      const samePath =
        (refA.source === 'live' && refB.source === 'live') ||
        (refA.source === 'layer' && refB.source === 'layer' && refA.layerId === refB.layerId);

      const { points: combinedPts, closed: becameClosed } = joinOrMergeVectorPaths(
        srcA.pts,
        refA.pointIdx,
        srcB.pts,
        refB.pointIdx,
        mode,
        samePath
      );

      if (combinedPts.length < 2) return;

      const baseSettings = refA.source === 'live' ? vectorPen : srcA.settings;
      const nextClosed = becameClosed || (samePath && combinedPts.length >= 3);
      const nextFillEnabled = nextClosed ? true : baseSettings.fillEnabled;
      const nextFillColor =
        baseSettings.fillColor || baseSettings.strokeColor || activeColorHex;

      const nextSettings: VectorPenSettings = {
        ...baseSettings,
        closed: nextClosed,
        fillEnabled: nextFillEnabled,
        fillColor: nextFillColor,
        pullMode: false,
        editCornersMode: nextClosed,
        joinPointsMode: !nextClosed,
      };

      // Determine surviving layer (if joining committed layers) and absorbed secondary layer to remove
      const survivingLayerId =
        refA.source === 'live'
          ? editingVectorLayerId
          : refA.layerId ?? null;
      const absorbedLayerId =
        !samePath && refB.source === 'layer' && refB.layerId !== survivingLayerId
          ? refB.layerId ?? null
          : !samePath &&
              refA.source === 'layer' &&
              refB.source === 'live' &&
              refA.layerId !== editingVectorLayerId
            ? refA.layerId ?? null
            : null;

      pushHistory(mode === 'merge' ? 'Merge Vector Points' : 'Connect Vector Points');

      if (survivingLayerId || absorbedLayerId) {
        const pathD = buildVectorPenSvgPath(
          combinedPts,
          nextSettings.closed,
          nextSettings.cornerStyle,
          nextSettings.cornerRadius
        );
        const primaryColor = nextSettings.strokeEnabled
          ? nextSettings.strokeColor
          : nextSettings.fillColor || activeColorHex;
        const svgMarkup = buildVectorPenSvgDocument(
          pathD,
          currentPage.width,
          currentPage.height,
          primaryColor,
          nextSettings
        );
        const canvas = createCanvas(currentPage.width, currentPage.height);
        const ctx = canvas.getContext('2d');
        if (ctx) renderVectorPenToCanvas(ctx, pathD, primaryColor, nextSettings);

        const updatedMeta: VectorStrokeMeta = {
          kind: nextSettings.closed || nextSettings.fillEnabled ? 'shape' : 'path',
          points: [],
          svgPathD: pathD,
          svgMarkup,
          color: primaryColor,
          brushSnapshot: { ...brush },
          bezierPoints: combinedPts.map((pt) => ({ ...pt })),
          vectorPenSettings: {
            ...nextSettings,
            editCornersMode: false,
            pullMode: false,
            joinPointsMode: false,
          },
        };

        mutateCurrentPage((p) => {
          const filtered = absorbedLayerId
            ? p.layers.filter((l) => l.id !== absorbedLayerId)
            : p.layers;
          const updated = survivingLayerId
            ? filtered.map((l) =>
                l.id === survivingLayerId && l.type === 'raster'
                  ? {
                      ...l,
                      name: nextSettings.closed ? 'شكل فيكتور مدمج' : l.name,
                      x: 0,
                      y: 0,
                      scaleX: 1,
                      scaleY: 1,
                      canvas,
                      originalCanvas: cloneCanvas(canvas),
                      vectorStrokeMeta: updatedMeta,
                    }
                  : l
              )
            : filtered;
          return {
            ...p,
            layers: updated,
            activeLayerId: survivingLayerId ?? p.activeLayerId,
          };
        });
      }

      setVectorPenPoints(combinedPts);
      setEditingVectorLayerId(survivingLayerId);
      setVectorPen(nextSettings);
      setJoinPointSelection([]);
      setSelectedVectorPointIdx(0);
      setActiveTool('vector-pen');

      if (nextClosed) {
        setToast(
          mode === 'merge'
            ? 'تم دمج النقطتين وإغلاق المسار — تحوّل الخط تلقائياً إلى شكل مغلق معبأ!'
            : 'تم توصيل النقطتين وإغلاق المسار — تحوّل الخط تلقائياً إلى شكل مغلق معبأ!'
        );
      } else {
        setToast(
          mode === 'merge'
            ? 'تم دمج النقطتين في نقطة واحدة — يمكنك توصيل الطرف الآخر لإغلاقه وتحويله لشكل'
            : 'تم توصيل النقطتين بخط واحد — يمكنك توصيل الطرف الآخر لإغلاقه وتحويله لشكل'
        );
      }
    },
    [
      joinPointSelection,
      vectorPenPoints,
      vectorPen,
      currentPage.layers,
      currentPage.width,
      currentPage.height,
      editingVectorLayerId,
      activeColorHex,
      brush,
      pushHistory,
      mutateCurrentPage,
    ]
  );

  // Shape-from-Shape Boolean Operations: Subtract (قطع شكل من شكل), Divide (تقسيم شكل من شكل), Intersect, Unite
  const handleShapeBooleanOp = useCallback(
    (op: ShapeBooleanOp, explicitTargetLayerId?: string) => {
      const rasterLayers = currentPage.layers.filter(
        (l): l is RasterLayer => l.type === 'raster' && l.visible && !l.locked
      );
      if (rasterLayers.length < 2) {
        setToast('تحتاج إلى شكلين (طبقتين) على الأقل لتنفيذ القطع أو التقسيم بين الأشكال');
        return;
      }

      const activeIdx = currentPage.layers.findIndex((l) => l.id === currentPage.activeLayerId);
      const cutterLayer: RasterLayer =
        activeLayer && activeLayer.type === 'raster' && !activeLayer.locked
          ? activeLayer
          : rasterLayers[rasterLayers.length - 1];

      let targetLayer: RasterLayer | undefined;
      if (explicitTargetLayerId && explicitTargetLayerId !== cutterLayer.id) {
        targetLayer = rasterLayers.find((l) => l.id === explicitTargetLayerId);
      }
      if (!targetLayer) {
        // Default: nearest visible unlocked raster layer underneath the active/cutter layer
        const cutterFullIdx = currentPage.layers.findIndex((l) => l.id === cutterLayer.id);
        for (let i = cutterFullIdx - 1; i >= 0; i--) {
          const cand = currentPage.layers[i];
          if (cand.type === 'raster' && cand.visible && !cand.locked) {
            targetLayer = cand;
            break;
          }
        }
        // Fallback: if cutter is at the very bottom, pick the raster layer directly above it
        if (!targetLayer) {
          targetLayer = rasterLayers.find((l) => l.id !== cutterLayer.id);
        }
      }

      if (!targetLayer || targetLayer.id === cutterLayer.id) {
        setToast('اختر طبقة شكل أخرى لتنفيذ القطع أو التقسيم');
        return;
      }

      const w = currentPage.width;
      const h = currentPage.height;
      const targetPageCanvas = renderLayerToPageCanvas(targetLayer, w, h);
      const cutterPageCanvas = renderLayerToPageCanvas(cutterLayer, w, h);

      const labels: Record<ShapeBooleanOp, string> = {
        subtract: 'قطع شكل من شكل',
        divide: 'تقسيم شكل من شكل',
        intersect: 'تقاطع شكلين',
        unite: 'توحيد شكلين',
      };

      if (op === 'subtract') {
        const carved = booleanSubtractCanvas(targetPageCanvas, cutterPageCanvas);
        if (!isMaskNonEmpty(carved)) {
          setToast('الشكل العلوي يغطي الشكل السفلي بالكامل — حرّكه قليلاً لترك جزء مقطوع');
          return;
        }
        pushHistory('Shape Subtract');
        const nextLayer = createBlankRasterLayer(w, h, `${targetLayer.name} (مقطوع)`);
        nextLayer.canvas = carved;
        nextLayer.originalCanvas = cloneCanvas(carved);
        nextLayer.blendMode = targetLayer.blendMode;
        nextLayer.opacity = targetLayer.opacity;
        nextLayer.effects = { ...targetLayer.effects };

        mutateCurrentPage((p) => {
          const withoutCutter = p.layers.filter((l) => l.id !== cutterLayer.id);
          const idx = withoutCutter.findIndex((l) => l.id === targetLayer!.id);
          const nextLayers = [...withoutCutter];
          if (idx !== -1) nextLayers.splice(idx, 1, nextLayer);
          else nextLayers.push(nextLayer);
          return { ...p, layers: nextLayers, activeLayerId: nextLayer.id };
        });
        setActiveTool('move');
        setToast(`تم ${labels[op]} بنجاح`);
        return;
      }

      if (op === 'divide') {
        const { onlyBase, overlap, onlyTop } = booleanDivideCanvases(
          targetPageCanvas,
          cutterPageCanvas
        );
        const created: RasterLayer[] = [];
        if (onlyBase) {
          const l1 = createBlankRasterLayer(w, h, `${targetLayer.name} (قسم 1)`);
          l1.canvas = onlyBase;
          l1.originalCanvas = cloneCanvas(onlyBase);
          l1.blendMode = targetLayer.blendMode;
          l1.opacity = targetLayer.opacity;
          l1.effects = { ...targetLayer.effects };
          created.push(l1);
        }
        if (overlap) {
          const l2 = createBlankRasterLayer(w, h, `تقاطع (${targetLayer.name})`);
          l2.canvas = overlap;
          l2.originalCanvas = cloneCanvas(overlap);
          l2.blendMode = cutterLayer.blendMode;
          l2.opacity = cutterLayer.opacity;
          created.push(l2);
        }
        if (onlyTop) {
          const l3 = createBlankRasterLayer(w, h, `${cutterLayer.name} (قسم 2)`);
          l3.canvas = onlyTop;
          l3.originalCanvas = cloneCanvas(onlyTop);
          l3.blendMode = cutterLayer.blendMode;
          l3.opacity = cutterLayer.opacity;
          l3.effects = { ...cutterLayer.effects };
          created.push(l3);
        }
        if (created.length < 2) {
          setToast('يجب أن يتقاطع الشكلان لتقسيمهما إلى أجزاء مستقلة');
          return;
        }
        pushHistory('Shape Divide');
        mutateCurrentPage((p) => {
          const insertAt = Math.max(
            0,
            Math.min(
              p.layers.findIndex((l) => l.id === targetLayer!.id),
              activeIdx === -1 ? p.layers.length : activeIdx
            )
          );
          const remaining = p.layers.filter(
            (l) => l.id !== targetLayer!.id && l.id !== cutterLayer.id
          );
          remaining.splice(Math.min(insertAt, remaining.length), 0, ...created);
          return {
            ...p,
            layers: remaining,
            activeLayerId: created[created.length - 1].id,
          };
        });
        setActiveTool('move');
        setToast(`تم تقسيم الشكلين إلى ${created.length} أجزاء مستقلة قابلة للتحريك`);
        return;
      }

      if (op === 'intersect') {
        const inter = booleanIntersectCanvas(targetPageCanvas, cutterPageCanvas);
        if (!isMaskNonEmpty(inter)) {
          setToast('لا يوجد تقاطع بين الشكلين — قرّبهما من بعضهما أولاً');
          return;
        }
        pushHistory('Shape Intersect');
        const nextLayer = createBlankRasterLayer(w, h, `تقاطع (${targetLayer.name})`);
        nextLayer.canvas = inter;
        nextLayer.originalCanvas = cloneCanvas(inter);
        nextLayer.blendMode = targetLayer.blendMode;
        nextLayer.opacity = targetLayer.opacity;
        mutateCurrentPage((p) => {
          const idx = p.layers.findIndex((l) => l.id === targetLayer!.id);
          const remaining = p.layers.filter(
            (l) => l.id !== targetLayer!.id && l.id !== cutterLayer.id
          );
          remaining.splice(Math.max(0, Math.min(idx, remaining.length)), 0, nextLayer);
          return { ...p, layers: remaining, activeLayerId: nextLayer.id };
        });
        setActiveTool('move');
        setToast('تم استخراج منطقة التقاطع بين الشكلين');
        return;
      }

      if (op === 'unite') {
        const united = booleanUniteCanvases(targetPageCanvas, cutterPageCanvas);
        pushHistory('Shape Unite');
        const nextLayer = createBlankRasterLayer(w, h, `${targetLayer.name} + ${cutterLayer.name}`);
        nextLayer.canvas = united;
        nextLayer.originalCanvas = cloneCanvas(united);
        nextLayer.blendMode = targetLayer.blendMode;
        nextLayer.opacity = targetLayer.opacity;
        mutateCurrentPage((p) => {
          const idx = p.layers.findIndex((l) => l.id === targetLayer!.id);
          const remaining = p.layers.filter(
            (l) => l.id !== targetLayer!.id && l.id !== cutterLayer.id
          );
          remaining.splice(Math.max(0, Math.min(idx, remaining.length)), 0, nextLayer);
          return { ...p, layers: remaining, activeLayerId: nextLayer.id };
        });
        setActiveTool('move');
        setToast('تم توحيد الشكلين في شكل واحد');
      }
    },
    [currentPage.layers, currentPage.activeLayerId, currentPage.width, currentPage.height, activeLayer, pushHistory, mutateCurrentPage]
  );

  // مزج شكلين (Blend) — مثل Illustrator: خطوات وسيطة يتحوّل فيها الشكل السفلي تدريجياً إلى الشكل العلوي
  const handleShapeBlend = useCallback(
    (opts: { steps: number; smooth: boolean; separateLayers: boolean }, explicitTargetLayerId?: string) => {
      const rasterLayers = currentPage.layers.filter(
        (l): l is RasterLayer => l.type === 'raster' && l.visible && !l.locked
      );
      if (rasterLayers.length < 2) {
        setToast('تحتاج إلى شكلين (طبقتين) على الأقل لعمل المزج');
        return;
      }
      // الشكل الثاني = الطبقة النشطة (أو العلوية)، والشكل الأول = المستهدف أو الطبقة التي تحته
      const topLayer: RasterLayer =
        activeLayer && activeLayer.type === 'raster' && !activeLayer.locked
          ? activeLayer
          : rasterLayers[rasterLayers.length - 1];
      let baseLayer: RasterLayer | undefined;
      if (explicitTargetLayerId && explicitTargetLayerId !== topLayer.id) {
        baseLayer = rasterLayers.find((l) => l.id === explicitTargetLayerId);
      }
      if (!baseLayer) {
        const topIdx = currentPage.layers.findIndex((l) => l.id === topLayer.id);
        for (let i = topIdx - 1; i >= 0; i--) {
          const cand = currentPage.layers[i];
          if (cand.type === 'raster' && cand.visible && !cand.locked) { baseLayer = cand; break; }
        }
        if (!baseLayer) baseLayer = rasterLayers.find((l) => l.id !== topLayer.id);
      }
      if (!baseLayer || baseLayer.id === topLayer.id) {
        setToast('اختر شكلاً ثانياً للمزج');
        return;
      }
      const w = currentPage.width;
      const h = currentPage.height;
      const a = extractBlendSource(renderLayerToPageCanvas(baseLayer, w, h));
      const b = extractBlendSource(renderLayerToPageCanvas(topLayer, w, h));
      if (!a || !b) {
        setToast('أحد الشكلين فارغ — لا يوجد ما يُمزج');
        return;
      }
      const { canvases, steps } = renderShapeBlend(a, b, w, h, opts);
      if (!canvases.length) return;
      pushHistory('Shape Blend');
      const created = canvases.map((c, i) => {
        const l = createBlankRasterLayer(
          w,
          h,
          opts.separateLayers ? `مزج ${i + 1}/${steps}` : `مزج (${baseLayer!.name} ← ${topLayer.name}) · ${steps} خطوة`
        );
        l.canvas = c;
        l.originalCanvas = cloneCanvas(c);
        return l;
      });
      mutateCurrentPage((p) => {
        const layers = [...p.layers];
        const bi = layers.findIndex((l) => l.id === baseLayer!.id);
        const ti = layers.findIndex((l) => l.id === topLayer.id);
        // الخطوات تُوضع بين الشكلين: فوق الشكل السفلي مباشرة وتحت الشكل العلوي
        const at = Math.min(bi, ti) + 1;
        layers.splice(at, 0, ...created);
        return { ...p, layers, activeLayerId: created[created.length - 1].id };
      });
      setActiveTool('move');
      setToast(`تم المزج بين الشكلين — ${steps} خطوة`);
    },
    [currentPage.layers, currentPage.width, currentPage.height, activeLayer, pushHistory, mutateCurrentPage]
  );

  // Enter Post-Drawing Corner/Angle Editing on either the live path OR the selected committed Vector Layer!
  const handleEditVectorCorners = useCallback(() => {
    setJoinPointSelection([]);
    if (vectorPenPoints.length >= 2) {
      setActiveTool('vector-pen');
      setVectorPen((prev) => ({
        ...prev,
        editCornersMode: true,
        pullMode: false,
        joinPointsMode: false,
      }));
      setToast('وضع تحرير الزوايا نشط — اسحب أي زاوية أو مقبض منحنى، أو انقر مزدوجاً لتحويلها لمنحنى');
      return;
    }
    if (
      activeLayer &&
      activeLayer.type === 'raster' &&
      activeLayer.vectorStrokeMeta?.bezierPoints &&
      activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
    ) {
      const meta = activeLayer.vectorStrokeMeta;
      const sx = activeLayer.scaleX || 1;
      const sy = activeLayer.scaleY || 1;
      const ox = activeLayer.x || 0;
      const oy = activeLayer.y || 0;
      const loadedPts: BezierPoint[] = meta.bezierPoints!.map((pt) => ({
        ...pt,
        x: ox + pt.x * sx,
        y: oy + pt.y * sy,
        inX: ox + pt.inX * sx,
        inY: oy + pt.inY * sy,
        outX: ox + pt.outX * sx,
        outY: oy + pt.outY * sy,
      }));
      setVectorPenPoints(loadedPts);
      if (meta.vectorPenSettings) {
        setVectorPen({
          ...meta.vectorPenSettings,
          editCornersMode: true,
          pullMode: false,
          joinPointsMode: false,
        });
      } else {
        setVectorPen((prev) => ({
          ...prev,
          strokeColor: meta.color || prev.strokeColor,
          editCornersMode: true,
          pullMode: false,
          joinPointsMode: false,
        }));
      }
      setEditingVectorLayerId(activeLayer.id);
      setSelectedVectorPointIdx(0);
      setActiveTool('vector-pen');
      setLeftPanelTab('calligraphy');
      setVectorSubTabRequest('pen');
      setToast('تم فتح زوايا الطبقة للتحرير — عدّل الزوايا ثم اضغط حفظ التعديل');
    }
  }, [vectorPenPoints.length, activeLayer]);

  // ===== تحرير نقاط أي شكل (حتى المستورد SVG) + تصفير الشكل + تلوين بلون واحد =====
  const buildEditableVector = useCallback(
    (layer: EditorLayer): { points: BezierPoint[]; settings: VectorPenSettings } | null => {
      if (layer.type !== 'raster') return null;
      const meta = layer.vectorStrokeMeta;
      if (!meta) return null;
      const baseSettings: VectorPenSettings = {
        ...vectorPen,
        ...(meta.vectorPenSettings ?? {}),
        editCornersMode: false,
        pullMode: false,
        joinPointsMode: false,
      };
      if (meta.bezierPoints && meta.bezierPoints.length >= 2) {
        return { points: meta.bezierPoints.map((p) => ({ ...p })), settings: baseSettings };
      }
      let srcD = meta.svgPathD;
      if (!srcD && meta.svgMarkup) {
        try {
          srcD = extractSvgShapesFromText(meta.svgMarkup, 'svg', false)[0]?.paths[0] ?? '';
        } catch {
          srcD = '';
        }
      }
      if (!srcD) return null;
      let transform: (x: number, y: number) => [number, number];
      if (meta.shapeMatrix && meta.svgPathD) {
        const [a, b, c, d, e, f] = meta.shapeMatrix;
        transform = (x, y) => [a * x + c * y + e, b * x + d * y + f];
      } else {
        // مطابقة حدود المسار مع حدود رسم الطبقة
        const raw = pathDToBezierSubpaths(srcD);
        let pminX = Infinity, pminY = Infinity, pmaxX = -Infinity, pmaxY = -Infinity;
        raw.flat().forEach((p) => {
          pminX = Math.min(pminX, p.x); pmaxX = Math.max(pmaxX, p.x);
          pminY = Math.min(pminY, p.y); pmaxY = Math.max(pmaxY, p.y);
        });
        const cv = layer.canvas;
        const cctx = cv.getContext('2d');
        if (!cctx || !isFinite(pminX)) return null;
        const data = cctx.getImageData(0, 0, cv.width, cv.height).data;
        let aminX = cv.width, aminY = cv.height, amaxX = -1, amaxY = -1;
        for (let yy = 0; yy < cv.height; yy++) {
          for (let xx = 0; xx < cv.width; xx++) {
            if (data[(yy * cv.width + xx) * 4 + 3] > 8) {
              if (xx < aminX) aminX = xx;
              if (xx > amaxX) amaxX = xx;
              if (yy < aminY) aminY = yy;
              if (yy > amaxY) amaxY = yy;
            }
          }
        }
        if (amaxX < 0) return null;
        const kx = (amaxX - aminX) / Math.max(1e-6, pmaxX - pminX);
        const ky = (amaxY - aminY) / Math.max(1e-6, pmaxY - pminY);
        transform = (x, y) => [aminX + (x - pminX) * kx, aminY + (y - pminY) * ky];
      }
      const subs = pathDToBezierSubpaths(srcD, transform);
      if (!subs.length) return null;
      // أكبر مسار فرعي (الحدود الخارجية للشكل)
      const area = (pts: BezierPoint[]) => {
        let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
        pts.forEach((p) => {
          mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x);
          mny = Math.min(mny, p.y); mxy = Math.max(mxy, p.y);
        });
        return (mxx - mnx) * (mxy - mny);
      };
      const main = subs.reduce((best, cur) => (area(cur) > area(best) ? cur : best), subs[0]);
      const markup = meta.svgMarkup || '';
      const filled = !/fill="none"/.test(markup) || /fill="#/.test(markup);
      const stroked = /stroke="#/.test(markup);
      return {
        points: main,
        settings: {
          ...baseSettings,
          closed: true,
          cornerStyle: 'sharp',
          cornerRadius: 0,
          fillEnabled: filled,
          fillColor: meta.color || baseSettings.fillColor,
          strokeEnabled: stroked || !filled,
          strokeColor: meta.color || baseSettings.strokeColor,
        },
      };
    },
    [vectorPen]
  );

  const openLayerPointsEditor = useCallback(
    (layerId: string, settingsPatch?: Partial<VectorPenSettings>) => {
      const layer = currentPage.layers.find((l) => l.id === layerId);
      if (!layer || layer.type !== 'raster') return false;
      const built = buildEditableVector(layer);
      if (!built) {
        setToast('هذه الطبقة ليست شكلاً له نقاط قابلة للتحرير');
        return false;
      }
      const settings: VectorPenSettings = { ...built.settings, ...(settingsPatch ?? {}) };
      const sx = layer.scaleX || 1;
      const sy = layer.scaleY || 1;
      const ox = layer.x || 0;
      const oy = layer.y || 0;
      const loaded: BezierPoint[] = built.points.map((pt) => ({
        ...pt,
        x: ox + pt.x * sx,
        y: oy + pt.y * sy,
        inX: ox + pt.inX * sx,
        inY: oy + pt.inY * sy,
        outX: ox + pt.outX * sx,
        outY: oy + pt.outY * sy,
      }));
      setJoinPointSelection([]);
      setVectorPenPoints(loaded);
      setVectorPen({ ...settings, editCornersMode: true, pullMode: false, joinPointsMode: false });
      setEditingVectorLayerId(layer.id);
      setSelectedVectorPointIdx(0);
      setActiveTool('vector-pen');
      setHandMode(false);
      mutateCurrentPage((p) => ({ ...p, activeLayerId: layer.id }));
      setToast(`تحرير نقاط الشكل (${loaded.length} نقطة) — اسحب أي نقطة، ثم اضغط السهم أو Enter للحفظ`);
      return true;
    },
    [currentPage.layers, buildEditableVector, mutateCurrentPage]
  );

  // تصفير الشكل: بلا لون (حدود رفيعة فقط) + فتح كل نقاطه للتحرير
  const handleResetShapeToOutline = useCallback(
    (layerId?: string) => {
      const id = layerId ?? currentPage.activeLayerId;
      if (!id) return;
      const layer = currentPage.layers.find((l) => l.id === id);
      if (!layer || layer.type !== 'raster') return;
      const built = buildEditableVector(layer);
      if (!built) {
        setToast('اختر شكلاً (SVG أو فيكتور) أولاً');
        return;
      }
      const settings: VectorPenSettings = {
        ...built.settings,
        fillEnabled: false,
        strokeEnabled: true,
        strokeWidth: 2,
        strokeColor: '#64748B',
        closed: true,
      };
      const pathD = buildVectorPenSvgPath(built.points, true, settings.cornerStyle, settings.cornerRadius);
      const canvas = createCanvas(layer.canvas.width, layer.canvas.height);
      const ctx = canvas.getContext('2d');
      if (ctx) renderVectorPenToCanvas(ctx, pathD, settings.strokeColor, settings);
      pushHistory('Reset Shape');
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === id && l.type === 'raster'
            ? {
                ...l,
                canvas,
                originalCanvas: cloneCanvas(canvas),
                vectorStrokeMeta: {
                  ...(l.vectorStrokeMeta ?? {
                    kind: 'shape' as const,
                    points: [],
                    svgMarkup: '',
                    color: settings.strokeColor,
                    brushSnapshot: { ...brush },
                  }),
                  svgPathD: pathD,
                  bezierPoints: built.points.map((pt) => ({ ...pt })),
                  vectorPenSettings: settings,
                },
              }
            : l
        ),
        activeLayerId: id,
      }));
      setRevision((r) => r + 1);
      window.setTimeout(() => openLayerPointsEditor(id, settings), 0);
    },
    [currentPage.activeLayerId, currentPage.layers, buildEditableVector, pushHistory, mutateCurrentPage, brush, openLayerPointsEditor]
  );

  // لون واحد: يلوّن الطبقة كلها بلون واحد (مع الحفاظ على شكلها). hex=null → بلا لون (تصفير)
  const recolorLayer = useCallback(
    (layerId: string, hex: string | null) => {
      if (hex === null) {
        handleResetShapeToOutline(layerId);
        return;
      }
      const layer = currentPage.layers.find((l) => l.id === layerId);
      if (!layer || layer.type !== 'raster') return;
      const canvas = cloneCanvas(layer.canvas);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      pushHistory('Single Color');
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === layerId && l.type === 'raster'
            ? {
                ...l,
                canvas,
                originalCanvas: cloneCanvas(canvas),
                vectorStrokeMeta: l.vectorStrokeMeta
                  ? {
                      ...l.vectorStrokeMeta,
                      color: hex,
                      vectorPenSettings: l.vectorStrokeMeta.vectorPenSettings
                        ? { ...l.vectorStrokeMeta.vectorPenSettings, fillColor: hex, strokeColor: hex }
                        : undefined,
                    }
                  : l.vectorStrokeMeta,
              }
            : l
        ),
      }));
      setRevision((r) => r + 1);
    },
    [currentPage.layers, handleResetShapeToOutline, pushHistory, mutateCurrentPage]
  );

  // ===== مزج شكلين (Blend مثل إليستريتور): أشكال وسيطة تتحول تدريجياً من الأول إلى الثاني =====
  const blendableLayers = useMemo(
    () =>
      currentPage.layers.filter(
        (l) =>
          l.type === 'raster' &&
          l.vectorStrokeMeta &&
          ((l.vectorStrokeMeta.bezierPoints?.length ?? 0) >= 2 || l.vectorStrokeMeta.svgPathD || l.vectorStrokeMeta.svgMarkup)
      ),
    [currentPage.layers]
  );

  const handleBlendShapes = useCallback(
    (idA: string, idB: string, steps: number) => {
      const la = currentPage.layers.find((l) => l.id === idA);
      const lb = currentPage.layers.find((l) => l.id === idB);
      if (!la || !lb || la.type !== 'raster' || lb.type !== 'raster' || idA === idB) {
        setToast('اختر شكلين مختلفين للمزج');
        return;
      }
      const ea = buildEditableVector(la);
      const eb = buildEditableVector(lb);
      if (!ea || !eb) {
        setToast('أحد الطبقتين ليس شكلاً فيكتور قابلاً للمزج');
        return;
      }
      type P = { x: number; y: number };
      const toPage = (l: typeof la, p: P): P => ({ x: (l.x || 0) + p.x * (l.scaleX || 1), y: (l.y || 0) + p.y * (l.scaleY || 1) });
      const flatten = (pts: BezierPoint[], l: typeof la): P[] => {
        const out: P[] = [];
        const n = pts.length;
        for (let i = 0; i < n; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % n];
          const straight = a.outX === a.x && a.outY === a.y && b.inX === b.x && b.inY === b.y;
          const seg = straight ? 1 : 24;
          for (let k = 0; k < seg; k++) {
            const t = k / seg;
            const u = 1 - t;
            const x = u * u * u * a.x + 3 * u * u * t * a.outX + 3 * u * t * t * b.inX + t * t * t * b.x;
            const y = u * u * u * a.y + 3 * u * u * t * a.outY + 3 * u * t * t * b.inY + t * t * t * b.y;
            out.push(toPage(l, { x, y }));
          }
        }
        return out;
      };
      const resample = (poly: P[], N: number): P[] => {
        const pts = [...poly, poly[0]];
        const seg: number[] = [];
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
          seg.push(d);
          total += d;
        }
        const out: P[] = [];
        let i = 0;
        let acc = 0;
        for (let k = 0; k < N; k++) {
          const target = (k / N) * total;
          while (i < seg.length - 1 && acc + seg[i] < target) {
            acc += seg[i];
            i++;
          }
          const t = seg[i] ? (target - acc) / seg[i] : 0;
          out.push({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t });
        }
        return out;
      };
      const area = (poly: P[]) => {
        let a = 0;
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i];
          const q = poly[(i + 1) % poly.length];
          a += p.x * q.y - q.x * p.y;
        }
        return a / 2;
      };
      const N = 240;
      const A = resample(flatten(ea.points, la), N);
      let B = resample(flatten(eb.points, lb), N);
      if (Math.sign(area(A)) !== Math.sign(area(B))) B = B.reverse();
      // محاذاة نقطة البداية لأقل التواء
      let best = 0;
      let bestCost = Infinity;
      for (let off = 0; off < N; off += 2) {
        let c = 0;
        for (let i = 0; i < N; i += 4) {
          const b = B[(i + off) % N];
          c += Math.hypot(A[i].x - b.x, A[i].y - b.y);
        }
        if (c < bestCost) {
          bestCost = c;
          best = off;
        }
      }
      B = B.map((_, i) => B[(i + best) % N]);

      const layerColor = (l: typeof la, e: { settings: VectorPenSettings }) => {
        const m = l.vectorStrokeMeta;
        if (e.settings.fillEnabled) return e.settings.fillColor || m?.color || '#000000';
        return e.settings.strokeColor || m?.color || '#000000';
      };
      const hexToRgb = (h: string) => {
        const v = h.replace('#', '');
        const f = v.length === 3 ? v.split('').map((c) => c + c).join('') : v.slice(0, 6);
        const n = parseInt(f, 16) || 0;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      };
      const ca = hexToRgb(layerColor(la, ea));
      const cb = hexToRgb(layerColor(lb, eb));
      const filled = ea.settings.fillEnabled || eb.settings.fillEnabled;
      const wA = ea.settings.strokeWidth || 2;
      const wB = eb.settings.strokeWidth || 2;
      const count = Math.max(1, Math.min(500, Math.round(steps)));

      const canvas = createCanvas(currentPage.width, currentPage.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.lineJoin = 'round';
      for (let k = 1; k <= count; k++) {
        const t = k / (count + 1);
        const col = `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const x = A[i].x + (B[i].x - A[i].x) * t;
          const y = A[i].y + (B[i].y - A[i].y) * t;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        if (filled) {
          ctx.fillStyle = col;
          ctx.fill();
        } else {
          ctx.strokeStyle = col;
          ctx.lineWidth = wA + (wB - wA) * t;
          ctx.stroke();
        }
      }
      pushHistory('Blend Shapes');
      const layer = createBlankRasterLayer(currentPage.width, currentPage.height, `مزج (${count} خطوة)`);
      layer.canvas = canvas;
      layer.originalCanvas = cloneCanvas(canvas);
      // طبقة المزج بين الشكلين في الترتيب
      mutateCurrentPage((p) => {
        const ia = p.layers.findIndex((l) => l.id === idA);
        const ib = p.layers.findIndex((l) => l.id === idB);
        const pos = Math.max(ia, ib);
        const next = [...p.layers];
        next.splice(pos < 0 ? 0 : pos, 0, layer);
        return { ...p, layers: next, activeLayerId: layer.id };
      });
      setRevision((r) => r + 1);
      setToast(`تم المزج: ${count} شكل وسيط بين الشكلين`);
    },
    [currentPage.layers, currentPage.width, currentPage.height, buildEditableVector, pushHistory, mutateCurrentPage]
  );

  const [shapeColorPopup, setShapeColorPopup] = useState<{ layerId: string; x: number; y: number } | null>(null);

  const handleUpdateSelectedVectorCorner = useCallback(
    (patch: { cornerStyle?: VectorPenSettings['cornerStyle']; cornerRadius?: number }) => {
      if (selectedVectorPointIdx === null) return;
      setVectorPenPoints((prev) => {
        if (selectedVectorPointIdx < 0 || selectedVectorPointIdx >= prev.length) return prev;
        const next = [...prev];
        next[selectedVectorPointIdx] = {
          ...next[selectedVectorPointIdx],
          ...patch,
        };
        return next;
      });
    },
    [selectedVectorPointIdx]
  );

  const handleToggleSelectedCornerSmooth = useCallback(() => {
    if (selectedVectorPointIdx === null) return;
    setVectorPenPoints((prev) => {
      const idx = selectedVectorPointIdx;
      if (idx < 0 || idx >= prev.length) return prev;
      const next = [...prev];
      const pt = next[idx];
      const isCurved =
        Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 2 ||
        Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 2;
      if (isCurved) {
        next[idx] = { ...pt, inX: pt.x, inY: pt.y, outX: pt.x, outY: pt.y };
      } else {
        const n = prev.length;
        const prevPt = prev[(idx - 1 + n) % n];
        const nextPt = prev[(idx + 1) % n];
        const tx = (nextPt.x - prevPt.x) * 0.22;
        const ty = (nextPt.y - prevPt.y) * 0.22;
        next[idx] = {
          ...pt,
          inX: pt.x - tx,
          inY: pt.y - ty,
          outX: pt.x + tx,
          outY: pt.y + ty,
        };
      }
      return next;
    });
  }, [selectedVectorPointIdx]);

  const handleDeleteSelectedVectorPoint = useCallback(() => {
    if (selectedVectorPointIdx === null) return;
    setVectorPenPoints((prev) => {
      if (prev.length <= 2 || selectedVectorPointIdx >= prev.length) return prev;
      return prev.filter((_, i) => i !== selectedVectorPointIdx);
    });
    setSelectedVectorPointIdx(null);
  }, [selectedVectorPointIdx]);

  // ===== أدوات النقاط في شريط الفيكتور =====
  const enterPointEdit = () => {
    setActiveTool('vector-pen');
    setJoinPointSelection([]);
    setVectorPen((prev) => ({ ...prev, editCornersMode: true, pullMode: false, joinPointsMode: false }));
  };

  const handleAddVectorPoint = () => {
    const res = addPointOnSegment(vectorPenPoints, vectorPen.closed, selectedVectorPointIdx);
    if (!res) return;
    enterPointEdit();
    setVectorPenPoints(res.points);
    setSelectedVectorPointIdx(res.index);
    setToast('تمت إضافة نقطة');
  };

  const handleRemoveVectorPoint = () => {
    const idx = selectedVectorPointIdx;
    if (idx === null || idx >= vectorPenPoints.length || vectorPenPoints.length <= 2) return;
    const next = vectorPenPoints.filter((_, i) => i !== idx);
    enterPointEdit();
    setVectorPenPoints(next);
    if (next.length < 3) setVectorPen((prev) => ({ ...prev, closed: false }));
    setSelectedVectorPointIdx(Math.min(idx, next.length - 1));
    setToast('تمت إزالة النقطة');
  };

  const handleSetCornerState = (state: 'sharp' | 'smooth') => {
    const idx = selectedVectorPointIdx;
    if (idx === null || !vectorPenPoints[idx]) return;
    enterPointEdit();
    setVectorPenPoints(
      setCornerState(vectorPenPoints, vectorPen.closed, idx, state, vectorPen.cornerStyle)
    );
    setToast(state === 'sharp' ? 'الزاوية حادة' : 'الزاوية منحنية');
  };

  // بعد الفصل أو القطع: الجزء الأول يبقى قيد التحرير، والثاني (إن وجد) يصير طبقة جديدة في الأعلى
  const applyPathBreak = (res: PathBreak, message: string) => {
    const settings: VectorPenSettings = {
      ...vectorPen,
      closed: false,
      fillEnabled: false,
      strokeEnabled: true,
      strokeColor: vectorPen.strokeEnabled
        ? vectorPen.strokeColor
        : vectorPen.fillColor || activeColorHex,
      editCornersMode: true,
      pullMode: false,
      joinPointsMode: false,
    };
    if (res.extra) {
      const saved: VectorPenSettings = { ...settings, editCornersMode: false };
      const pathD = buildVectorPenSvgPath(res.extra, false, saved.cornerStyle, saved.cornerRadius);
      const canvas = createCanvas(currentPage.width, currentPage.height);
      const ctx = canvas.getContext('2d');
      if (ctx) renderVectorPenToCanvas(ctx, pathD, saved.strokeColor, saved);
      const layer = createBlankRasterLayer(currentPage.width, currentPage.height, 'خط فيكتور (جزء مفصول)');
      layer.canvas = canvas;
      layer.originalCanvas = cloneCanvas(canvas);
      layer.vectorStrokeMeta = {
        kind: 'path',
        points: [],
        svgPathD: pathD,
        svgMarkup: buildVectorPenSvgDocument(
          pathD,
          currentPage.width,
          currentPage.height,
          saved.strokeColor,
          saved
        ),
        color: saved.strokeColor,
        brushSnapshot: { ...brush },
        bezierPoints: res.extra.map((pt) => ({ ...pt })),
        vectorPenSettings: saved,
      };
      pushHistory('Split Vector Path');
      mutateCurrentPage((p) => ({ ...p, layers: [layer, ...p.layers] }));
    }
    setActiveTool('vector-pen');
    setJoinPointSelection([]);
    setVectorPenPoints(res.main);
    setVectorPen(settings);
    setSelectedVectorPointIdx(0);
    setToast(message);
  };

  const handleSeparateVectorPoint = () => {
    if (selectedVectorPointIdx === null) return;
    const res = separateAtPoint(
      vectorPenPoints,
      vectorPen.closed,
      selectedVectorPointIdx,
      18 / canvasZoom
    );
    if (!res) {
      setToast('هذه نقطة طرفية — اختر نقطة في وسط الخط لفصلها');
      return;
    }
    applyPathBreak(res, 'تم فصل النقطة — اسحب أحد الطرفين');
  };

  const handleCutVectorSegment = () => {
    if (selectedVectorPointIdx === null) return;
    const res = cutSegmentAfter(vectorPenPoints, vectorPen.closed, selectedVectorPointIdx);
    if (!res) {
      setToast('لا يمكن قطع الخط الوحيد');
      return;
    }
    applyPathBreak(res, 'تم قطع الخط');
  };

  // Vector Pen Drawing: Commit live path (preserving full editable corners for post-drawing editing!)
  const handleCommitVectorPen = useCallback(() => {
    if (vectorPenPoints.length < 2) {
      setToast('ارسم نقطتين على الأقل بقلم الفيكتور أولاً');
      return;
    }
    const pathD = buildVectorPenSvgPath(
      vectorPenPoints,
      vectorPen.closed,
      vectorPen.cornerStyle,
      vectorPen.cornerRadius
    );
    const primaryColor = vectorPen.strokeEnabled
      ? vectorPen.strokeColor
      : vectorPen.fillColor || activeColorHex;
    const svgMarkup = buildVectorPenSvgDocument(
      pathD,
      currentPage.width,
      currentPage.height,
      primaryColor,
      vectorPen
    );

    const canvas = createCanvas(currentPage.width, currentPage.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderVectorPenToCanvas(ctx, pathD, primaryColor, vectorPen);
    }

    const cornerNames: Record<VectorPenSettings['cornerStyle'], string> = {
      sharp: 'حادة',
      round: 'دائرية',
      bevel: 'مشطوفة',
      scallop: 'مقوّسة',
    };

    const isShape = Boolean(vectorPen.closed || vectorPen.fillEnabled);
    const preservedMeta = {
      kind: (isShape ? 'shape' : 'path') as 'path' | 'shape',
      points: [],
      svgPathD: pathD,
      svgMarkup,
      color: primaryColor,
      brushSnapshot: { ...brush },
      bezierPoints: vectorPenPoints.map((pt) => ({ ...pt })),
      vectorPenSettings: {
        ...vectorPen,
        editCornersMode: false,
        pullMode: false,
        joinPointsMode: false,
      },
    };

    pushHistory(editingVectorLayerId ? 'Edit Vector Corners' : 'Vector Pen Shape');

    if (editingVectorLayerId) {
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === editingVectorLayerId && l.type === 'raster'
            ? {
                ...l,
                name: isShape ? `شكل فيكتور (${cornerNames[vectorPen.cornerStyle]})` : l.name,
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                canvas,
                originalCanvas: cloneCanvas(canvas),
                vectorStrokeMeta: preservedMeta,
              }
            : l
        ),
        activeLayerId: editingVectorLayerId,
      }));
      setToast('تم حفظ تعديل الفيكتور على الطبقة');
    } else {
      const newLayer = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        isShape
          ? `شكل فيكتور (${cornerNames[vectorPen.cornerStyle]})`
          : `خط فيكتور (${cornerNames[vectorPen.cornerStyle]})`
      );
      newLayer.canvas = canvas;
      newLayer.originalCanvas = cloneCanvas(canvas);
      newLayer.vectorStrokeMeta = preservedMeta;

      mutateCurrentPage((p) => ({
        ...p,
        layers: [newLayer, ...p.layers],
        activeLayerId: newLayer.id,
      }));
      setToast(
        isShape
          ? 'تم تثبيت شكل الفيكتور المغلق — انقر مزدوجاً لتعديل زواياه بأي وقت'
          : 'تم تثبيت خط الفيكتور — يمكنك توصيل أطرافه لتحويله إلى شكل مغلق'
      );
    }

    setVectorPenPoints([]);
    setEditingVectorLayerId(null);
    setSelectedVectorPointIdx(null);
    setJoinPointSelection([]);
    setVectorPen((prev) => ({
      ...prev,
      pullMode: false,
      editCornersMode: false,
      joinPointsMode: false,
    }));
    setDupChordArmed(false);
    setActiveTool('move');
  }, [
    vectorPenPoints,
    vectorPen,
    editingVectorLayerId,
    currentPage.width,
    currentPage.height,
    activeColorHex,
    brush,
    pushHistory,
    mutateCurrentPage,
  ]);
  commitVectorPenRef.current = handleCommitVectorPen;

  const handleDownloadVectorPenSvg = useCallback(() => {
    if (vectorPenPoints.length < 2) return;
    const pathD = buildVectorPenSvgPath(
      vectorPenPoints,
      vectorPen.closed,
      vectorPen.cornerStyle,
      vectorPen.cornerRadius
    );
    const svgMarkup = buildVectorPenSvgDocument(
      pathD,
      currentPage.width,
      currentPage.height,
      activeColorHex,
      vectorPen
    );
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-vector-pen-${vectorPen.cornerStyle}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast('تم تنزيل مسار قلم الفيكتور بصيغة SVG');
  }, [vectorPenPoints, vectorPen, currentPage.width, currentPage.height, activeColorHex]);

  // Image-to-Vector Studio: Capture active raster layer (or composite canvas) for live tracing
  const handleCaptureActiveLayerForVectorize = useCallback((): HTMLCanvasElement | null => {
    if (activeLayer && activeLayer.type === 'raster') {
      const bounds = getContentBounds(activeLayer.canvas);
      if (bounds && bounds.width > 4 && bounds.height > 4) {
        const crop = createCanvas(bounds.width, bounds.height);
        const ctx = crop.getContext('2d');
        if (ctx) {
          ctx.drawImage(
            activeLayer.canvas,
            bounds.x,
            bounds.y,
            bounds.width,
            bounds.height,
            0,
            0,
            bounds.width,
            bounds.height
          );
          return crop;
        }
      }
    }
    const comp = createCanvas(currentPage.width, currentPage.height);
    renderComposite(comp, currentPage.layers, currentPage.width, currentPage.height);
    return comp;
  }, [activeLayer, currentPage]);

  // Pattern Brush & Pattern Path Studio handlers
  const handleChangePatternBrush = useCallback((patch: Partial<PatternBrushSettings>) => {
    setPatternBrush((prev) => ({ ...prev, ...patch }));
  }, []);

  const ensurePatternTileUrl = useCallback((): string | null => {
    if (patternBrush.imageDataUrl) return patternBrush.imageDataUrl;
    const starter = buildStarterPatternDataUrl('arabesque', activeColorHex || '#c8a96a');
    if (starter) {
      setPatternBrush((prev) => ({ ...prev, imageDataUrl: starter, imageName: 'زخرفة جاهزة' }));
      getCachedPatternImage(starter);
    }
    return starter;
  }, [patternBrush.imageDataUrl, activeColorHex]);

  const handleActivatePatternBrush = useCallback(() => {
    ensurePatternTileUrl();
    setActiveTool('pattern-brush');
    setToast('فرشاة النمط نشطة — ارسم بحرية على اللوحة لتكرار الصورة وتدويرها مع المنحنى');
  }, [ensurePatternTileUrl]);

  const handleDrawNewPatternPath = useCallback(() => {
    ensurePatternTileUrl();
    setVectorPen((prev) => ({
      ...prev,
      editCornersMode: false,
      joinPointsMode: false,
      pullMode: false,
    }));
    setActiveTool('vector-pen');
    setToast('ارسم مساراً بقلم الفيكتور ثم اضغط «تحويل المسار لمسار نمط»');
  }, [ensurePatternTileUrl]);

  const handleCaptureActiveLayerAsPattern = useCallback(() => {
    const src = handleCaptureActiveLayerForVectorize();
    if (!src) {
      setToast('لا توجد طبقة صالحة لالتقاط النمط منها');
      return;
    }
    const dataUrl = trimImageToPatternDataUrl(src, 220);
    if (!dataUrl) {
      setToast('الطبقة الحالية فارغة — اختر طبقة تحتوي على صورة أو شكل');
      return;
    }
    const label = activeLayer?.name || 'الطبقة الحالية';
    getCachedPatternImage(dataUrl);
    setPatternBrush((prev) => ({
      ...prev,
      imageDataUrl: dataUrl,
      imageName: label,
    }));
    setToast(`تم التقاط «${label}» كنمط جاهز للفرشاة والمسار`);
  }, [handleCaptureActiveLayerForVectorize, activeLayer]);

  const canApplyPatternToPath =
    vectorPenPoints.length >= 2 ||
    Boolean(
      activeLayer &&
        activeLayer.type === 'raster' &&
        activeLayer.vectorStrokeMeta?.bezierPoints &&
        activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
    );

  const handleApplyPatternToPath = useCallback(() => {
    let sourcePts: BezierPoint[] = [];
    let isClosed = false;
    let fromLivePen = false;

    if (vectorPenPoints.length >= 2) {
      sourcePts = vectorPenPoints;
      isClosed = vectorPen.closed;
      fromLivePen = true;
    } else if (
      activeLayer &&
      activeLayer.type === 'raster' &&
      activeLayer.vectorStrokeMeta?.bezierPoints &&
      activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
    ) {
      const sx = activeLayer.scaleX;
      const sy = activeLayer.scaleY;
      const ox = activeLayer.x;
      const oy = activeLayer.y;
      sourcePts = activeLayer.vectorStrokeMeta.bezierPoints.map((pt) => ({
        ...pt,
        x: ox + pt.x * sx,
        y: oy + pt.y * sy,
        inX: ox + pt.inX * sx,
        inY: oy + pt.inY * sy,
        outX: ox + pt.outX * sx,
        outY: oy + pt.outY * sy,
      }));
      isClosed = Boolean(activeLayer.vectorStrokeMeta.vectorPenSettings?.closed);
    }

    if (sourcePts.length < 2) {
      setToast('ارسم مساراً بقلم الفيكتور أو حدد طبقة فيكتور أولاً لتحويلها لمسار نمط');
      return;
    }

    const tileUrl = ensurePatternTileUrl();
    if (!tileUrl) {
      setToast('اختر صورة للنمط أولاً');
      return;
    }

    const polyline = sampleBezierPointsToPolyline(sourcePts, isClosed, 3);
    if (polyline.length < 2) return;

    const finalizePatternPath = (tileImg: HTMLImageElement) => {
      const canvas = createCanvas(currentPage.width, currentPage.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderPatternAlongPolyline(ctx, tileImg, polyline, patternBrush, isClosed);
      }

      pushHistory('Pattern Path');
      const layer = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        `مسار النمط: ${patternBrush.imageName || 'نمط'}`
      );
      layer.canvas = canvas;
      layer.originalCanvas = cloneCanvas(canvas);
      mutateCurrentPage((p) => ({
        ...p,
        layers: [layer, ...p.layers],
        activeLayerId: layer.id,
      }));
      if (fromLivePen) {
        setVectorPenPoints([]);
        setEditingVectorLayerId(null);
        setSelectedVectorPointIdx(null);
      }
      setActiveTool('move');
      setToast(
        patternBrush.followPathRotation
          ? 'تم تحويل المسار إلى مسار نمط مع مراعاة الدوران على المنحنى'
          : 'تم تحويل المسار إلى مسار نمط'
      );
    };

    const cached = getCachedPatternImage(tileUrl);
    if (cached) {
      finalizePatternPath(cached);
    } else {
      const img = new Image();
      img.onload = () => finalizePatternPath(img);
      img.onerror = () => setToast('تعذر تحميل صورة النمط');
      img.src = tileUrl;
    }
  }, [
    vectorPenPoints,
    vectorPen.closed,
    activeLayer,
    ensurePatternTileUrl,
    currentPage.width,
    currentPage.height,
    patternBrush,
    pushHistory,
    mutateCurrentPage,
  ]);

  // Image-to-Vector Studio: Insert traced & gradient-fitted SVG cleanly onto canvas (single or separate shape layers)
  const handleInsertVectorizedSvg = useCallback(
    (result: VectorizeResult, label: string, separateLayers = false) => {
      const targetMaxW = Math.round(currentPage.width * 0.72);
      const targetMaxH = Math.round(currentPage.height * 0.72);
      const scale = Math.min(
        targetMaxW / Math.max(1, result.width),
        targetMaxH / Math.max(1, result.height)
      );
      const drawW = Math.max(24, Math.round(result.width * scale));
      const drawH = Math.max(24, Math.round(result.height * scale));
      const ox = Math.round((currentPage.width - drawW) / 2);
      const oy = Math.round((currentPage.height - drawH) / 2);

      const loadSvgImage = (svgMarkup: string): Promise<HTMLImageElement> =>
        new Promise((resolve, reject) => {
          const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = (err) => {
            URL.revokeObjectURL(url);
            reject(err);
          };
          img.src = url;
        });

      if (separateLayers && result.paths.length > 1) {
        Promise.all(
          result.paths.map(async (pathLayer, idx) => {
            const singleSvg = buildSingleVectorShapeSvg(pathLayer, result.width, result.height);
            const img = await loadSvgImage(singleSvg);
            const canvas = createCanvas(currentPage.width, currentPage.height);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, ox, oy, drawW, drawH);
            }
            const layer = createBlankRasterLayer(
              currentPage.width,
              currentPage.height,
              `${label} · شكل ${idx + 1} (${pathLayer.gradient ? 'تدرج' : pathLayer.color})`
            );
            layer.canvas = canvas;
            layer.originalCanvas = cloneCanvas(canvas);
            layer.vectorStrokeMeta = {
              kind: 'shape',
              points: [],
              svgPathD: pathLayer.d,
              svgMarkup: singleSvg,
              color: pathLayer.color || activeColorHex,
              brushSnapshot: { ...brush },
            };
            return layer;
          })
        )
          .then((newLayers) => {
            if (newLayers.length === 0) return;
            pushHistory('Image to Vector Shapes');
            mutateCurrentPage((p) => ({
              ...p,
              layers: [...[...newLayers].reverse(), ...p.layers],
              activeLayerId: newLayers[newLayers.length - 1].id,
            }));
            setActiveTool('move');
            setToast(
              result.gradientCount > 0
                ? `تم إدراج ${newLayers.length} أشكال فيكتور منفصلة (${result.gradientCount} بتدرج لوني ذكي)`
                : `تم إدراج ${newLayers.length} أشكال فيكتور منفصلة`
            );
          })
          .catch(() => {
            setToast('تعذر إدراج الأشكال الفيكتور المنفصلة');
          });
        return;
      }

      loadSvgImage(result.svgMarkup)
        .then((img) => {
          const canvas = createCanvas(currentPage.width, currentPage.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, ox, oy, drawW, drawH);
          }

          pushHistory('Image to Vector');
          const layer = createBlankRasterLayer(
            currentPage.width,
            currentPage.height,
            result.gradientCount > 0
              ? `فيكتور تدرجي: ${label} (${result.paths.length} أشكال)`
              : `فيكتور: ${label} (${result.reducedVertexCount} نقطة)`
          );
          layer.canvas = canvas;
          layer.originalCanvas = cloneCanvas(canvas);
          layer.vectorStrokeMeta = {
            kind: 'shape',
            points: [],
            svgPathD: result.paths.map((p) => p.d).join(' '),
            svgMarkup: result.svgMarkup,
            color: result.palette[0] || activeColorHex,
            brushSnapshot: { ...brush },
          };
          mutateCurrentPage((p) => ({
            ...p,
            layers: [layer, ...p.layers],
            activeLayerId: layer.id,
          }));
          setActiveTool('move');
          setToast(
            result.gradientCount > 0
              ? `تم تحويل الصورة إلى ${result.paths.length} أشكال فيكتور مع ${result.gradientCount} تدرجات لونية ذكية`
              : `تم تحويل الصورة إلى فيكتور بتقليل بوليجونز ذكي (${result.reductionPercent}% توفير)`
          );
        })
        .catch(() => {
          setToast('تعذر إدراج الشكل الفيكتور');
        });
    },
    [currentPage.width, currentPage.height, activeColorHex, brush, pushHistory, mutateCurrentPage]
  );

  // Vector Shapes & Famous Icons Library: Insert any SVG shape onto canvas as a Vector Layer
  const handleInsertVectorShape = useCallback(
    (
      item: VectorShapeItem,
      options: {
        style: 'fill' | 'stroke' | 'both';
        size: number;
        strokeWidth: number;
        color: string;
        rotationDeg?: number;
        cornerRoundness?: number;
      }
    ) => {
      const rotationDeg = options.rotationDeg ?? 0;
      const cornerRoundness = options.cornerRoundness ?? 0;
      const resolvedPaths = resolveShapePaths(item, cornerRoundness);
      const svgMarkup = buildShapeSvgMarkup(
        item,
        options.color,
        options.style,
        options.strokeWidth,
        options.size,
        rotationDeg,
        cornerRoundness
      );

      const canvas = createCanvas(currentPage.width, currentPage.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const size = Math.max(32, Math.min(Math.min(currentPage.width, currentPage.height) - 24, options.size));
        const ox = (currentPage.width - size) / 2;
        const oy = (currentPage.height - size) / 2;
        const s = size / 100;

        ctx.save();
        ctx.translate(ox + size / 2, oy + size / 2);
        if (rotationDeg) {
          ctx.rotate((rotationDeg * Math.PI) / 180);
        }
        ctx.scale(s, s);
        ctx.translate(-50, -50);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        for (const d of resolvedPaths) {
          const p2d = new Path2D(d);
          if (options.style === 'fill' || options.style === 'both') {
            ctx.fillStyle = options.color;
            ctx.fill(p2d, 'evenodd');
          }
          if (options.style === 'stroke' || options.style === 'both') {
            ctx.strokeStyle = options.color;
            ctx.lineWidth = Math.max(1.5, options.strokeWidth);
            ctx.stroke(p2d);
          }
        }

        if (item.innerText) {
          ctx.fillStyle = options.style === 'fill' ? '#ffffff' : options.color;
          ctx.font = '700 44px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.innerText, 50, 52);
        }
        ctx.restore();
      }

      pushHistory(`Add Shape: ${item.arName}`);
      const layer = createBlankRasterLayer(
        currentPage.width,
        currentPage.height,
        `شكل · ${item.arName}`
      );
      layer.canvas = canvas;
      layer.originalCanvas = cloneCanvas(canvas);
      {
        const size = Math.max(32, Math.min(Math.min(currentPage.width, currentPage.height) - 24, options.size));
        const s = size / 100;
        const r = (rotationDeg * Math.PI) / 180;
        const cx = (currentPage.width - size) / 2 + size / 2;
        const cy = (currentPage.height - size) / 2 + size / 2;
        const ca = Math.cos(r) * s;
        const sa = Math.sin(r) * s;
        layer.vectorStrokeMeta = {
          kind: 'shape',
          points: [],
          svgPathD: resolvedPaths.join(' '),
          svgMarkup,
          color: options.color,
          brushSnapshot: { ...brush },
          // p → R·s·(p − 50) + c
          shapeMatrix: [ca, sa, -sa, ca, cx - 50 * ca + 50 * sa, cy - 50 * sa - 50 * ca],
        };
      }

      mutateCurrentPage((p) => ({
        ...p,
        layers: [layer, ...p.layers],
        activeLayerId: layer.id,
      }));
      setActiveTool('move');
      setToast(item.arName ? `تم إضافة الشكل "${item.arName}" كطبقة فيكتور` : 'تم إضافة الشكل كطبقة فيكتور');
    },
    [currentPage.width, currentPage.height, brush, pushHistory, mutateCurrentPage]
  );

  // Vector Shapes Library: Insert any shape directly as a Live Blur Window (EffectLayer FX)!
  const handleInsertShapeAsBlurWindow = useCallback(
    (item: VectorShapeItem, size: number) => {
      pushHistory(`Add Blur Window: ${item.arName}`);
      const boxSize = Math.max(80, Math.min(Math.min(currentPage.width, currentPage.height) - 40, size));
      const fx = createEffectLayer(
        currentPage.width,
        currentPage.height,
        `بلر FX · ${item.arName}`
      );
      fx.mask = {
        ...fx.mask,
        shape: 'svg',
        svgPath: item.paths.join(' '),
        x: Math.round((currentPage.width - boxSize) / 2),
        y: Math.round((currentPage.height - boxSize) / 2),
        width: Math.round(boxSize),
        height: Math.round(boxSize),
        feather: 0,
      };
      fx.effects = {
        ...fx.effects,
        blur: 22,
        brightness: 92,
        contrast: 106,
        saturate: 124,
        tintColor: '#1f1a17',
        tintAmount: 36,
      };
      mutateCurrentPage((p) => ({
        ...p,
        layers: [fx, ...p.layers],
        activeLayerId: fx.id,
      }));
      setActiveTool('move');
      setToast(`تم إضافة "${item.arName}" كطبقة مؤثرات بلر حيّة — حرّكها فوق أي طبقة!`);
    },
    [currentPage.width, currentPage.height, pushHistory, mutateCurrentPage]
  );

  // Insert any pure SVG markup (3D Revolve SVG or 3-Layer Procedural Vector Texture) as a crisp Vector Layer
  const handleInsertSvgMarkupToCanvas = useCallback(
    (svgMarkup: string, label: string) => {
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const natW = img.naturalWidth || 440;
        const natH = img.naturalHeight || 440;
        const maxW = Math.round(currentPage.width * 0.72);
        const maxH = Math.round(currentPage.height * 0.72);
        const scale = Math.min(maxW / Math.max(1, natW), maxH / Math.max(1, natH));
        const drawW = Math.max(48, Math.round(natW * scale));
        const drawH = Math.max(48, Math.round(natH * scale));
        const ox = Math.round((currentPage.width - drawW) / 2);
        const oy = Math.round((currentPage.height - drawH) / 2);

        const canvas = createCanvas(currentPage.width, currentPage.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, ox, oy, drawW, drawH);
        }
        URL.revokeObjectURL(url);

        pushHistory(label);
        const layer = createBlankRasterLayer(currentPage.width, currentPage.height, label);
        layer.canvas = canvas;
        layer.originalCanvas = cloneCanvas(canvas);
        layer.vectorStrokeMeta = {
          kind: 'shape',
          points: [],
          svgPathD: '',
          svgMarkup,
          color: activeColorHex,
          brushSnapshot: { ...brush },
        };
        mutateCurrentPage((p) => ({
          ...p,
          layers: [layer, ...p.layers],
          activeLayerId: layer.id,
        }));
        setActiveTool('move');
        setToast(`تم إدراج "${label}" في الكانفاس كطبقة SVG فيكتور`);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setToast('تعذر إدراج ملف SVG في الكانفاس');
      };
      img.src = url;
    },
    [currentPage.width, currentPage.height, activeColorHex, brush, pushHistory, mutateCurrentPage]
  );

  // Insert all 3 extracted SVG material layers separately (1. Polygons, 2. Gradients, 3. Black Outlines)
  const handleInsertThreeLayersSvgToCanvas = useCallback(
    (items: { label: string; svgMarkup: string }[]) => {
      if (!items.length) return;
      const loadSvgImage = (svgMarkup: string): Promise<HTMLImageElement> =>
        new Promise((resolve, reject) => {
          const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('SVG load error'));
          };
          img.src = url;
        });

      Promise.all(items.map((item) => loadSvgImage(item.svgMarkup)))
        .then((images) => {
          const baseImg = images[0];
          const natW = baseImg?.naturalWidth || 440;
          const natH = baseImg?.naturalHeight || 440;
          const maxW = Math.round(currentPage.width * 0.72);
          const maxH = Math.round(currentPage.height * 0.72);
          const scale = Math.min(maxW / Math.max(1, natW), maxH / Math.max(1, natH));
          const drawW = Math.max(48, Math.round(natW * scale));
          const drawH = Math.max(48, Math.round(natH * scale));
          const ox = Math.round((currentPage.width - drawW) / 2);
          const oy = Math.round((currentPage.height - drawH) / 2);

          const createdLayers = items.map((item, idx) => {
            const canvas = createCanvas(currentPage.width, currentPage.height);
            const ctx = canvas.getContext('2d');
            if (ctx && images[idx]) {
              ctx.drawImage(images[idx], ox, oy, drawW, drawH);
            }
            const layer = createBlankRasterLayer(
              currentPage.width,
              currentPage.height,
              item.label
            );
            layer.canvas = canvas;
            layer.originalCanvas = cloneCanvas(canvas);
            layer.vectorStrokeMeta = {
              kind: 'shape',
              points: [],
              svgPathD: '',
              svgMarkup: item.svgMarkup,
              color: activeColorHex,
              brushSnapshot: { ...brush },
            };
            return layer;
          });

          pushHistory('Insert 3-Layer SVG Material');
          mutateCurrentPage((p) => ({
            ...p,
            layers: [...[...createdLayers].reverse(), ...p.layers],
            activeLayerId: createdLayers[createdLayers.length - 1].id,
          }));
          setActiveTool('move');
          setToast(
            'تم إدراج الـ 3 طبقات منفصلة (المضلعات + التدرجات + الحدود السوداء) في الكانفاس'
          );
        })
        .catch(() => {
          setToast('تعذر إدراج طبقات المتيريال SVG في الكانفاس');
        });
    },
    [currentPage.width, currentPage.height, activeColorHex, brush, pushHistory, mutateCurrentPage]
  );

  // Convert active Vector Pen path into a half-profile silhouette for 3D Revolve SVG
  const handleImportVectorPenTo3D = useCallback((): ProfilePoint2D[] | null => {
    if (vectorPenPoints.length < 2) {
      setToast('ارسم نقطتين على الأقل بقلم الفيكتور أولاً لسحب المسار إلى تدوير 3D');
      return null;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of vectorPenPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spanX = Math.max(12, maxX - minX);
    const spanY = Math.max(12, maxY - minY);
    const pts: ProfilePoint2D[] = vectorPenPoints.map((p) => ({
      r: Number(Math.max(0, Math.min(0.85, ((p.x - minX) / spanX) * 0.72)).toFixed(3)),
      y: Number(Math.max(0.06, Math.min(0.94, 0.08 + ((p.y - minY) / spanY) * 0.84)).toFixed(3)),
    }));
    setToast('تم استيراد مسار قلم الفيكتور وتدويره 360° إلى SVG 3D');
    return pts;
  }, [vectorPenPoints]);

  // Open Ready HTML Code Export Modal (from File menu, 3D Revolve Studio, or Material Forge!)
  const handleOpenReadyHtmlModal = useCallback(
    (customSvgMarkup?: string, customTitle?: string) => {
      const sources: ReadyHtmlSourceItem[] = [];

      if (customSvgMarkup) {
        sources.push({
          id: 'custom',
          label: customTitle || 'كود SVG المحدّد',
          description: 'كود HTML5 جاهز ومستقل يحتوي على الـ SVG النقي بدقة لا نهائية',
          markup: customSvgMarkup,
          title: customTitle || 'Lama SVG 3D Export',
        });
      }

      if (activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta?.svgMarkup) {
        sources.push({
          id: 'active-vector',
          label: `الطبقة النشطة: ${activeLayer.name}`,
          description: 'تصدير طبقة الفيكتور / SVG 3D النشطة مباشرة ككود HTML جاهز',
          markup: activeLayer.vectorStrokeMeta.svgMarkup,
          title: activeLayer.name,
        });
      }

      // Full Page composite HTML export (clean responsive SVG wrapper embedding the rendered page)
      const comp = createCanvas(currentPage.width, currentPage.height);
      renderComposite(comp, currentPage.layers, currentPage.width, currentPage.height);
      const dataUrl = comp.toDataURL('image/png');
      const fullPageSvg = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${currentPage.width} ${currentPage.height}" width="${currentPage.width}" height="${currentPage.height}">`,
        `  <image href="${dataUrl}" width="${currentPage.width}" height="${currentPage.height}" preserveAspectRatio="xMidYMid meet" />`,
        `</svg>`,
      ].join('\n');

      sources.push({
        id: 'full-page',
        label: `الصفحة الحالية بالكامل (${currentPage.name})`,
        description: 'تصدير التصميم الكامل للصفحة الحالية داخل ملف HTML مستقل وجاهز للعرض',
        markup: fullPageSvg,
        title: `Lama Studio — ${currentPage.name}`,
      });

      setReadyHtmlState({
        open: true,
        sources,
        initialId: sources[0].id,
      });
    },
    [activeLayer, currentPage]
  );

  // Apply Procedural Vector Texture from Material Forge directly onto 3D Revolve SVG
  const handleApplyProceduralTo3D = useCallback((cfg: ProceduralVectorTextureConfig) => {
    setProceduralTexture(cfg);
    setLeftPanelTab('calligraphy');
    setVectorSubTabRequest('revolve3d');
    setIsMaterialForgeOpen(false);
    setToast('تم تطبيق الخامة المتجهة على مجسم 3D SVG بنجاح');
  }, []);

  // Interactive Keycap Pad Handler (reads live refs for instant iPad multi-touch chording!)
  const handleKeycapCommand = (
    cmd:
      | 'copy'
      | 'paste'
      | 'duplicate-arm'
      | 'select-all'
      | 'escape-to-arrow'
      | 'delete'
      | 'arrow-up'
      | 'arrow-down'
      | 'arrow-left'
      | 'arrow-right',
    multiplier = 1
  ) => {
    const isCtrlHeld = virtualCtrlRef.current || virtualCtrl;
    const isDupHeld = dupChordHeldRef.current || dupChordArmed;
    if (cmd === 'copy') handleCopy();
    else if (cmd === 'paste') void handlePasteWithSystemClipboard();
    else if (cmd === 'select-all') handleSelectAll();
    else if (cmd === 'duplicate-arm') armDuplicateChord();
    else if (cmd === 'escape-to-arrow') handleExitAllModesToArrow();
    else if (cmd === 'delete') handleDeleteActiveOrSelection();
    else if (cmd === 'arrow-up') {
      if (isCtrlHeld) {
        setActiveTool('slice-line');
        setToast('Line Slice Mode active (Ctrl + ↑)');
      } else {
        handleNudgeActiveLayer(0, -1, multiplier);
      }
    } else if (cmd === 'arrow-down') {
      if (isCtrlHeld) {
        setActiveTool('slice-polygon');
        setPolygonSlicePoints([]);
        setToast('Polygon Slice Mode active (Ctrl + ↓)');
      } else {
        handleNudgeActiveLayer(0, 1, multiplier);
      }
    } else if (cmd === 'arrow-left') {
      if (isDupHeld) handleSmartDuplicateDirection('left');
      else if (isCtrlHeld) handleNavigatePage('left');
      else handleNudgeActiveLayer(-1, 0, multiplier);
    } else if (cmd === 'arrow-right') {
      if (isDupHeld) handleSmartDuplicateDirection('right');
      else if (isCtrlHeld) handleNavigatePage('right');
      else handleNudgeActiveLayer(1, 0, multiplier);
    }
  };

  // Layer Stack Mutations
  const handleAddRasterLayer = () => {
    pushHistory('Add Raster Layer');
    const nl = createBlankRasterLayer(
      currentPage.width,
      currentPage.height,
      `Layer ${currentPage.layers.length + 1}`
    );
    mutateCurrentPage((p) => ({
      ...p,
      layers: [nl, ...p.layers],
      activeLayerId: nl.id,
    }));
  };

  const handleAddEffectLayer = (shape: EffectMaskShape) => {
    pushHistory('Add Independent Effect Layer');
    const fx = createEffectLayer(
      currentPage.width,
      currentPage.height,
      `Effect Layer ${currentPage.layers.length + 1}`,
      shape,
      shape === 'custom-selection' ? selectionMask : null
    );
    mutateCurrentPage((p) => ({
      ...p,
      layers: [fx, ...p.layers],
      activeLayerId: fx.id,
    }));
    setToast('تمت إضافة طبقة مؤثرات حية مستقلة — اسحبها فوق أي شكل قديم أو جديد');
  };

  const handleAddMovingBlurLens = (shape: EffectMaskShape = 'circle') => {
    pushHistory('إضافة عدسة ضبابية متحركة');
    const fx = createEffectLayer(
      currentPage.width,
      currentPage.height,
      shape === 'circle'
        ? 'عدسة ضبابية دائرية حية'
        : shape === 'svg'
        ? 'ماسك ضبابية قلب حي'
        : 'نافذة ضبابية بلورية حية',
      shape,
      shape === 'custom-selection' ? selectionMask : null
    );
    fx.effects = { ...DEFAULT_EFFECTS, blur: 0 };
    fx.effectStack = [
      {
        id: `fx-frost-${Date.now()}`,
        kind: 'frosted-glass',
        label: 'زجاج بلوري (Frosted)',
        enabled: true,
        intensity: 18,
        color: '#ffffff',
      },
      {
        id: `fx-contrast-${Date.now() + 1}`,
        kind: 'contrast-punch',
        label: 'تباين حاد (Contrast)',
        enabled: true,
        intensity: 14,
      },
    ];
    if (shape === 'rect') {
      fx.mask.borderRadius = 28;
      fx.mask.width = 270;
      fx.mask.height = 200;
    } else if (shape === 'svg') {
      fx.mask.svgPath = SVG_MASK_PRESETS[0].path;
      fx.mask.svgPresetName = SVG_MASK_PRESETS[0].name;
      fx.mask.width = 240;
      fx.mask.height = 225;
    } else {
      fx.mask.width = 240;
      fx.mask.height = 240;
    }
    fx.mask.x = Math.round((currentPage.width - fx.mask.width) / 2);
    fx.mask.y = Math.round((currentPage.height - fx.mask.height) / 2);
    mutateCurrentPage((p) => ({
      ...p,
      layers: [fx, ...p.layers],
      activeLayerId: fx.id,
    }));
    setActiveTool('move');
    setRightDrawerTab('effects');
    setToast('تمت إضافة طبقة ضبابية متحركة حية — اسحبها فوق أي شكل جديد أو قديم لتطبيق الضبابية فوراً');
  };

  const handleAddMultiEffectStackLayer = () => {
    pushHistory('إضافة طبقة مجموعة مؤثرات (Multi-FX)');
    const fx = createEffectLayer(
      currentPage.width,
      currentPage.height,
      'مجموعة مؤثرات متعددة (Multi-FX)',
      'circle',
      null
    );
    fx.effects = { ...DEFAULT_EFFECTS, blur: 0 };
    fx.effectStack = [
      { id: `fx-b-${Date.now()}`, kind: 'blur', label: 'ضبابية حية (Blur)', enabled: true, intensity: 12 },
      { id: `fx-g-${Date.now() + 1}`, kind: 'glow', label: 'توهج (Glow)', enabled: true, intensity: 40 },
      { id: `fx-h-${Date.now() + 2}`, kind: 'hue-shift', label: 'تدوير ألوان (Hue)', enabled: true, intensity: 95 },
    ];
    fx.mask.width = 250;
    fx.mask.height = 250;
    fx.mask.x = Math.round((currentPage.width - 250) / 2);
    fx.mask.y = Math.round((currentPage.height - 250) / 2);
    mutateCurrentPage((p) => ({
      ...p,
      layers: [fx, ...p.layers],
      activeLayerId: fx.id,
    }));
    setActiveTool('move');
    setRightDrawerTab('effects');
    setToast('تمت إضافة طبقة مجموعة مؤثرات (ضبابية + توهج + تدوير ألوان) — يمكنك تعديلها أو قصها داخل أي شكل');
  };

  const handleAddContainerMaskShape = (shape: 'heart' | 'circle' | 'rounded') => {
    pushHistory('إضافة طبقة ماسك حاوي مع طبقة مقصوصة داخله');
    const base = createBlankRasterLayer(
      currentPage.width,
      currentPage.height,
      shape === 'heart'
        ? 'طبقة ماسك حاوي · قلب'
        : shape === 'circle'
        ? 'طبقة ماسك حاوي · دائرة'
        : 'طبقة ماسك حاوي · بطاقة'
    );
    const ctx = base.canvas.getContext('2d');
    if (ctx) {
      const cx = currentPage.width * 0.5;
      const cy = currentPage.height * 0.5;
      ctx.save();
      const grad = ctx.createLinearGradient(cx - 120, cy - 120, cx + 120, cy + 120);
      grad.addColorStop(0, '#ec4899');
      grad.addColorStop(1, '#7c3aed');
      ctx.fillStyle = grad;
      if (shape === 'heart') {
        ctx.translate(cx - 115, cy - 108);
        ctx.scale(2.3, 2.2);
        ctx.fill(new Path2D(SVG_MASK_PRESETS[0].path));
      } else if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(cx, cy, 115, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.roundRect(cx - 135, cy - 105, 270, 210, 34);
        ctx.fill();
      }
      ctx.restore();
    }
    base.originalCanvas = cloneCanvas(base.canvas);

    const clippedFx = createEffectLayer(
      currentPage.width,
      currentPage.height,
      'مؤثر مقصوص داخل الشكل ↳',
      'rect',
      null
    );
    clippedFx.clipToBelow = true;
    clippedFx.effects = { ...DEFAULT_EFFECTS, blur: 0 };
    clippedFx.effectStack = [
      { id: `fx-clip-b-${Date.now()}`, kind: 'frosted-glass', label: 'زجاج بلوري (Frosted)', enabled: true, intensity: 14, color: '#38bdf8' },
      { id: `fx-clip-g-${Date.now() + 1}`, kind: 'glow', label: 'توهج (Glow)', enabled: true, intensity: 48 },
    ];
    clippedFx.mask.x = 0;
    clippedFx.mask.y = 0;
    clippedFx.mask.width = currentPage.width;
    clippedFx.mask.height = currentPage.height;

    mutateCurrentPage((p) => ({
      ...p,
      layers: [clippedFx, base, ...p.layers],
      activeLayerId: clippedFx.id,
    }));
    setRightDrawerTab('layers');
    setToast('تم إنشاء ماسك حاوي + طبقة مؤثرات مقصوصة بداخله (↳) — كل ما داخلها يُحصر داخل الشكل فقط');
  };

  const handleSelectWorkspaceTab = (tab: WorkspaceModeTab) => {
    setWorkspaceTab(tab);
    if (tab === 'vector') {
      setLeftPanelTab('calligraphy');
      setVectorSubTabRequest('pen');
      setActiveTool('vector-pen');
      setVectorPen((prev) => ({ ...prev, editCornersMode: false, pullMode: false }));
    } else if (tab === 'effects') {
      setRightDrawerTab('effects');
    } else if (tab === 'photo') {
      setRightDrawerTab('layers');
    } else if (tab === 'materials3d') {
      setRightDrawerTab('3d');
    }
  };

  const handleDeleteLayer = (id: string) => {
    if (currentPage.layers.length <= 1) {
      setToast('Cannot delete the last remaining layer');
      return;
    }
    pushHistory('Delete Layer');
    mutateCurrentPage((p) => {
      const nextLayers = p.layers.filter((l) => l.id !== id);
      return {
        ...p,
        layers: nextLayers,
        activeLayerId:
          p.activeLayerId === id ? nextLayers[0]?.id ?? null : p.activeLayerId,
      };
    });
  };

  const handleDuplicateLayer = (id: string) => {
    const target = currentPage.layers.find((l) => l.id === id);
    if (!target) return;
    pushHistory('Duplicate Layer');
    const dup = cloneLayer(target);
    dup.x += 18;
    dup.y += 18;
    mutateCurrentPage((p) => {
      const idx = p.layers.findIndex((l) => l.id === id);
      const next = [...p.layers];
      next.splice(idx, 0, dup);
      return { ...p, layers: next, activeLayerId: dup.id };
    });
  };

  const handleMoveLayerOrder = (id: string, dir: 'up' | 'down') => {
    const idx = currentPage.layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentPage.layers.length) return;
    pushHistory('Reorder Layer');
    mutateCurrentPage((p) => {
      const next = [...p.layers];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return { ...p, layers: next };
    });
  };

  // سحب وإفلات لترتيب الطبقات: نقل الطبقة إلى موضع معيّن
  const handleMoveLayerTo = (id: string, toIndex: number) => {
    const from = currentPage.layers.findIndex((l) => l.id === id);
    if (from === -1) return;
    const target = Math.max(0, Math.min(currentPage.layers.length - 1, toIndex));
    if (target === from) return;
    pushHistory('Reorder Layer');
    mutateCurrentPage((p) => {
      const next = [...p.layers];
      const [moved] = next.splice(from, 1);
      next.splice(target, 0, moved);
      return { ...p, layers: next };
    });
  };

  const handleUpdateLayer = (id: string, patch: Partial<EditorLayer>) => {
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as EditorLayer) : l)),
    }));
  };

  const handleUpdateLayerEffects = (id: string, patch: Partial<LayerEffects>) => {
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === id ? { ...l, effects: { ...l.effects, ...patch } } : l
      ),
    }));
  };

  // Bake all active color filters, grading, duotone & tint permanently onto the raster layer
  const handleBakeLayerEffects = (id: string) => {
    const target = currentPage.layers.find((l) => l.id === id);
    if (!target || target.type !== 'raster') return;
    pushHistory('Bake Color Filters');
    const out = createCanvas(target.canvas.width, target.canvas.height);
    const ctx = out.getContext('2d');
    if (ctx) {
      const filterStr = buildFilterString(target.effects);
      ctx.save();
      if (filterStr !== 'none') ctx.filter = filterStr;
      ctx.drawImage(target.canvas, 0, 0);
      ctx.restore();

      if (hasAdvancedPixelEffects(target.effects)) {
        applyAdvancedColorGradingToCanvas(out, target.effects);
      }
      if (target.effects.tintAmount > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = Math.max(0, Math.min(100, target.effects.tintAmount)) / 100;
        ctx.fillStyle = target.effects.tintColor;
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.restore();
      }
    }
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === id && l.type === 'raster'
          ? { ...l, canvas: out, effects: { ...DEFAULT_EFFECTS } }
          : l
      ),
    }));
    setRevision((r) => r + 1);
    setToast('تم تثبيت فلاتر وتعديلات الألوان على الطبقة بنجاح ✓');
  };

  // Smart Color Replacement on active raster layer (selection-aware + undoable)
  const handleReplaceLayerColor = (
    id: string,
    opts: {
      fromColor: string;
      toColor: string;
      tolerance: number;
      softness: number;
      preserveLuminance: boolean;
    }
  ) => {
    const target = currentPage.layers.find((l) => l.id === id);
    if (!target || target.type !== 'raster') return;
    if (target.locked) {
      setToast('الطبقة مقفلة — افتح القفل أولاً لتعديل ألوانها');
      return;
    }
    pushHistory('Replace Image Color');
    const changed = replaceColorOnCanvas(target.canvas, {
      ...opts,
      selectionMask,
      layerX: target.x,
      layerY: target.y,
      scaleX: target.scaleX,
      scaleY: target.scaleY,
    });
    if (changed > 0) {
      setRevision((r) => r + 1);
      setToast(`تم استبدال اللون ${opts.fromColor} ← ${opts.toColor} بنجاح ✓`);
    } else {
      setToast('لم يتم العثور على بكسلات مطابقة — جرّب رفع «التسامح اللوني» أو سحب اللون بالقطارة');
    }
  };

  // Multi-Color Palette Swapper
  const handleSwapLayerPalette = (
    id: string,
    pairs: { from: string; to: string }[],
    opts: { tolerance: number; preserveLuminance: boolean }
  ) => {
    const target = currentPage.layers.find((l) => l.id === id);
    if (!target || target.type !== 'raster') return;
    if (target.locked) {
      setToast('الطبقة مقفلة — افتح القفل أولاً لتبديل ألوانها');
      return;
    }
    pushHistory('Swap Image Palette Colors');
    const changed = swapPaletteColorsOnCanvas(target.canvas, pairs, {
      ...opts,
      selectionMask,
      layerX: target.x,
      layerY: target.y,
      scaleX: target.scaleX,
      scaleY: target.scaleY,
    });
    if (changed > 0) {
      setRevision((r) => r + 1);
      setToast(`تم تبديل ${pairs.length} ألوان في الصورة دفعة واحدة ✓`);
    } else {
      setToast('لم يتم تبديل أي لون — جرّب زيادة التسامح اللوني');
    }
  };

  // Restore Original Image pixels & reset color effects
  const handleRestoreOriginalLayer = (id: string) => {
    const target = currentPage.layers.find((l) => l.id === id);
    if (!target || target.type !== 'raster') return;
    pushHistory('Restore Original Layer Colors');
    const restored = cloneCanvas(target.originalCanvas);
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === id && l.type === 'raster'
          ? { ...l, canvas: restored, effects: { ...DEFAULT_EFFECTS } }
          : l
      ),
    }));
    setRevision((r) => r + 1);
    setToast('تمت استعادة ألوان الصورة الأصلية بنجاح ✓');
  };

  // 3D Angles Manager Mutations
  const handleUpdateLayer3D = (id: string, patch: Partial<Transform3D>) => {
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === id
          ? {
              ...l,
              transform3d: {
                ...(l.transform3d ?? DEFAULT_TRANSFORM_3D),
                ...patch,
              },
            }
          : l
      ),
    }));
  };

  const handleResetLayer3D = (id: string) => {
    pushHistory('Reset 3D Angles');
    handleUpdateLayer3D(id, { ...DEFAULT_TRANSFORM_3D });
    setToast('تم تصفير الزوايا ثلاثية الأبعاد للطبقة');
  };

  const handleApply3DToAllCards = (t3d: Transform3D) => {
    pushHistory('Apply 3D Angle to All Cards');
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l, idx) => {
        // Keep bottom background layer flat; apply 3D angle to all foreground/card raster layers
        if (l.type !== 'raster' || idx === p.layers.length - 1) return l;
        if (!hasActive3DTransform(l.transform3d) && l.id !== p.activeLayerId) return l;
        return { ...l, transform3d: { ...t3d } };
      }),
    }));
    setToast('تم تطبيق زاوية الـ 3D على جميع البطاقات في الصفحة');
  };

  // Reusable Code-Driven Style Engine Handlers (for ANY Shape, SVG, or Active Layer!)
  const handleApplyCodeStyleSvg = (
    preset: CodeStylePreset,
    svgInput: string,
    options: { separateLayers: boolean; targetSize: number; fallbackPreset?: SvgShapePreset }
  ) => {
    pushHistory(`Apply Code Style (${preset.arabicName})`);
    const generated = buildLayersFromCodeStyleSvg(
      preset,
      svgInput,
      currentPage.width,
      currentPage.height,
      {
        separateLayers: options.separateLayers,
        targetSize: options.targetSize,
        fallbackPreset: options.fallbackPreset,
      }
    );
    if (generated.length === 0) {
      setToast('تعذر قراءة مسار SVG — تأكد من صحة الكود');
      return;
    }
    mutateCurrentPage((p) => ({
      ...p,
      layers: [...generated, ...p.layers],
      activeLayerId: generated[0].id,
    }));
    setToast(
      options.separateLayers
        ? `تم إنشاء ${generated.length} طبقات بالنمط الكودي (${preset.arabicName})`
        : `تم تطبيق النمط الكودي (${preset.arabicName}) كطبقة واحدة`
    );
  };

  const handleApplyCodeStyleToActiveLayer = (
    preset: CodeStylePreset,
    separateLayers: boolean
  ) => {
    if (!activeLayer || activeLayer.type !== 'raster') {
      setToast('اختر طبقة رسم أولاً لتطبيق النمط الكودي عليها');
      return;
    }
    pushHistory(`Style Layer with ${preset.arabicName}`);
    const generated = applyCodeStyleToRasterLayer(
      preset,
      activeLayer,
      currentPage.width,
      currentPage.height,
      separateLayers
    );
    if (generated.length === 0) {
      setToast('الطبقة الحالية فارغة — ارسم شكلاً أو اختر بطاقة أولاً');
      return;
    }
    mutateCurrentPage((p) => {
      const idx = p.layers.findIndex((l) => l.id === activeLayer.id);
      const next = [...p.layers];
      next.splice(Math.max(0, idx), 0, ...generated);
      return { ...p, layers: next, activeLayerId: generated[0].id };
    });
    setToast(`تم تطبيق النمط الكودي (${preset.arabicName}) على شكل الطبقة الحالية!`);
  };

  const handleUpdateEffectMask = (
    id: string,
    patch: Partial<{
      shape: EffectMaskShape;
      x: number;
      y: number;
      width: number;
      height: number;
      borderRadius: number;
      svgPath: string;
      svgPresetName: string;
      feather: number;
      invertMask: boolean;
    }>
  ) => {
    mutateCurrentPage((p) => ({
      ...p,
      layers: p.layers.map((l) =>
        l.id === id && l.type === 'effect'
          ? {
              ...l,
              mask: {
                ...l.mask,
                ...patch,
                customMaskCanvas:
                  patch.shape === 'custom-selection' && !l.mask.customMaskCanvas && selectionMask
                    ? cloneCanvas(selectionMask)
                    : l.mask.customMaskCanvas,
              },
            }
          : l
      ),
    }));
  };

  // Filmstrip Page Actions
  const handleAddPage = () => {
    pushHistory('Add New Page');
    const newPage = createBlankPage(
      `Page ${pages.length + 1}`,
      currentPage.width,
      currentPage.height
    );
    setPages((prev) => [...prev, newPage]);
    setPageIndex(pages.length);
    setSelectionMask(null);
  };

  const handleDuplicatePageAt = (idx: number) => {
    pushHistory('Duplicate Page');
    const copy = clonePage(pages[idx], `${pages[idx].name} Copy`);
    setPages((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setPageIndex(idx + 1);
    setSelectionMask(null);
  };

  const handleDeletePageAt = (idx: number) => {
    if (pages.length <= 1) return;
    pushHistory('Delete Page');
    setPages((prev) => prev.filter((_, i) => i !== idx));
    setPageIndex((curr) => Math.max(0, curr >= idx ? curr - 1 : curr));
    setSelectionMask(null);
  };

  const toolHint = useMemo(() => {
    switch (activeTool) {
      case 'move':
        return `Move · Arrows nudge ${nudgeStep}px (hold to accelerate) · Shift locks X/Y or Resize ratio · Magnetic Snap`;
      case 'gradient':
        return `Gradient Tool (${gradient.mode}) · Drag start → end vector across canvas to paint gradient`;
      case 'pen-bezier':
        return `Bezier Pen (${bezierPoints.length} anchors) · Click & drag handles · Press Enter to close`;
      case 'vector-pen':
        return dupChordArmed || vectorPen.pullMode
          ? `قلم الفيكتور · وضعية الشد لصنع الميلان (Ctrl+D) نشطة — اسحب لتقويس الزاوية · Enter للتثبيت`
          : `قلم الفيكتور (${vectorPenPoints.length} نقطة) · انقر لإضافة نقطة · اضغط Ctrl+D للشد والميلان · Enter للتثبيت`;
      case 'magic-wand':
        return 'Magic Wand · Click color region · Shift+Click adds · Ctrl+Click subtracts';
      case 'select-brush':
        return 'Select by Brush · Paint selection · Hold Ctrl to subtract';
      case 'lasso':
        return 'Freehand Lasso · Draw contour · Shift adds · Ctrl subtracts';
      case 'select-rect':
        return `Rectangle Selection (زاوية ${rectCornerRadius}px) · Drag to select`;
      case 'select-circle':
        return 'Circle Selection · Drag to select ellipse';
      case 'select-polygon':
        return `Polygonal Selection (${polygonSelectPoints.length} نقاط) · Click vertices & press Enter`;
      case 'select-split-line':
        return 'Split-Line Selection · Drag dividing line across shape to select one side';
      case 'brush':
        return `Brush (${brush.preset}, ${brush.size.toFixed(1)}px, Taper ${brush.tapering}%) · Alt+Click لسحب اللون`;
      case 'pattern-brush':
        return `فرشاة النمط (${patternBrush.imageName}, حجم ${patternBrush.size}px) · اسحب على اللوحة لتكرار الصورة مع الدوران والانحناء`;
      case 'fill':
        return fillMode === 'selection'
          ? 'أداة التعبئة (G) · وضع «كل المحدد» — اضغط الكانفاس لتعبئة المساحة المحددة باللون النشط'
          : `أداة التعبئة (G) · وضع «حسب اللون» (تسامح ${tolerance}) — اضغط على أي لون داخل العمل لتعبئته`;
      case 'eyedropper':
        return 'قطارة سحب اللون (I) · حرّك واضغط على أي صورة داخل العمل لسحب لونها فوراً';
      case 'eraser':
        return 'Erase Brush · Erases layer pixels or Layer Mask';
      case 'healing-brush':
        return 'فرشة الإخفاء الذكي · امسح فوق أي عنصر لإخفائه ودمجه تلقائياً مع الخلفية المحيطة';
      case 'clone-stamp':
        return cloneSettings.sourcePoint && !cloneSettings.pickSourceMode
          ? `فرشة النسخ · اسحب للنسخ (${cloneSettings.flipH ? 'معكوس أفقي ' : ''}${cloneSettings.flipV ? 'معكوس عمودي ' : ''}${cloneSettings.rotation}°) · Alt+Click لتغيير المصدر`
          : 'فرشة النسخ · اضغط على المكان المراد النسخ منه أولاً (أو Alt + Click)';
      case 'restore':
        return 'Restore Brush · Restores original pixels from snapshot';
      case 'crop-rect':
        return 'Rectangular Crop · Drag frame and click Apply Crop';
      case 'crop-color':
        return `Crop by Color · Click color to ${cropByColorKeepMatched ? 'keep' : 'remove'}`;
      case 'slice-line':
        return 'Line Slice (Ctrl + ↑) · Drag across shape to split into 2 layers';
      case 'slice-polygon':
        return `Polygon Slice (Ctrl + ↓) · Click vertices (${polygonSlicePoints.length}) · Press Enter`;
      default:
        return toast;
    }
  }, [
    activeTool,
    nudgeStep,
    gradient.mode,
    bezierPoints.length,
    vectorPenPoints.length,
    vectorPen.pullMode,
    dupChordArmed,
    rectCornerRadius,
    polygonSelectPoints.length,
    brush.preset,
    brush.size,
    brush.tapering,
    patternBrush.imageName,
    patternBrush.size,
    cloneSettings.sourcePoint,
    cloneSettings.pickSourceMode,
    cloneSettings.flipH,
    cloneSettings.flipV,
    cloneSettings.rotation,
    cropByColorKeepMatched,
    polygonSlicePoints.length,
    toast,
  ]);

  const getExportDimensions = (targetLongEdge: number): { width: number; height: number } => {
    if (!targetLongEdge || targetLongEdge <= 0) {
      return { width: currentPage.width, height: currentPage.height };
    }
    const maxDim = Math.max(1, currentPage.width, currentPage.height);
    const scale = targetLongEdge / maxDim;
    return {
      width: Math.max(1, Math.round(currentPage.width * scale)),
      height: Math.max(1, Math.round(currentPage.height * scale)),
    };
  };

  const handleDownloadPng = (targetLongEdge = 0) => {
    const comp = createCanvas(currentPage.width, currentPage.height);
    renderComposite(comp, currentPage.layers, currentPage.width, currentPage.height);

    const { width: outW, height: outH } = getExportDimensions(targetLongEdge);
    let outputCanvas = comp;
    if (outW !== currentPage.width || outH !== currentPage.height) {
      outputCanvas = createCanvas(outW, outH);
      const octx = outputCanvas.getContext('2d');
      if (octx) {
        octx.imageSmoothingEnabled = true;
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(comp, 0, 0, outW, outH);
      }
    }

    const resTag =
      targetLongEdge >= 4096
        ? '-4K'
        : targetLongEdge >= 3072
          ? '-3K'
          : targetLongEdge >= 2048
            ? '-2K'
            : targetLongEdge >= 1024
              ? '-1K'
              : '';
    const a = document.createElement('a');
    a.href = outputCanvas.toDataURL('image/png');
    a.download = `${currentPage.name.toLowerCase().replace(/\s+/g, '-')}${resTag}.png`;
    a.click();
    setToast(
      `تم تصدير PNG بدقة ${outW}×${outH}px${resTag ? ` (${resTag.slice(1)})` : ''}`
    );
  };

  const sharedRightProps = {
    handMode,
    onSelectArrowTool: () => {
      // زر السهم: يخرج من أي وضع (رسم/تعديل/شد/زوايا/ماسك/قص) ويرجع لتحديد الشكل عادي
      if (activeTool === 'vector-pen' && vectorPenPoints.length >= 2 && !editingVectorLayerId) {
        handleCommitVectorPen(); // لا يضيع الرسم الجاري: يُثبَّت كشكل ثم نخرج
      }
      exitToArrowRef.current();
      setHandMode(false);
      setEditingVectorLayerId(null);
      setSelectedVectorPointIdx(null);
      setJoinPointSelection([]);
      setVectorPen((prev) => ({ ...prev, pullMode: false, editCornersMode: false, joinPointsMode: false }));
    },
    onToggleHandMode: () => setHandMode((v) => !v),
    layers: currentPage.layers,
    activeLayerId: currentPage.activeLayerId,
    revision,
    onSelectLayer: (id: string | null) =>
      mutateCurrentPage((p) => ({ ...p, activeLayerId: id })),
    onAddRasterLayer: handleAddRasterLayer,
    onAddEffectLayer: handleAddEffectLayer,
    onDeleteLayer: handleDeleteLayer,
    onDuplicateLayer: handleDuplicateLayer,
    onMoveLayerOrder: handleMoveLayerOrder,
    onMoveLayerTo: handleMoveLayerTo,
    onUpdateLayer: handleUpdateLayer,
    onUpdateLayerEffects: handleUpdateLayerEffects,
    onUpdateEffectMask: handleUpdateEffectMask,
    onToggleMaskEdit: (id: string) => {
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === id && l.type === 'raster'
            ? { ...l, editMaskMode: !l.editMaskMode }
            : l
        ),
      }));
    },
    onClearLayerMask: (id: string) => {
      pushHistory('Remove Layer Mask');
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === id && l.type === 'raster'
            ? { ...l, maskCanvas: null, editMaskMode: false }
            : l
        ),
      }));
    },
    onInvertLayerMask: (id: string) => {
      pushHistory('Invert Layer Mask');
      mutateCurrentPage((p) => ({
        ...p,
        layers: p.layers.map((l) =>
          l.id === id && l.type === 'raster'
            ? { ...l, maskInverted: !l.maskInverted }
            : l
        ),
      }));
    },
    onUpdateLayer3D: handleUpdateLayer3D,
    onResetLayer3D: handleResetLayer3D,
    onApply3DToAllCards: handleApply3DToAllCards,
    onApplyCodeStyleSvg: handleApplyCodeStyleSvg,
    onApplyCodeStyleToActiveLayer: handleApplyCodeStyleToActiveLayer,
    nudgeStep,
    onChangeNudgeStep: setNudgeStep,
    pressedKeys,
    virtualCtrl,
    virtualShift,
    dupChordArmed,
    onSetVirtualCtrl: (active: boolean) => handleSetVirtualCtrlSource('right-ctrl', active),
    onSetVirtualShift: handleSetVirtualShift,
    onSetDupChordHeld: handleSetDupChordHeld,
    onKeyCommand: handleKeycapCommand,
    activeTool,
    activeColorHex,
    hasSelection: Boolean(selectionMask),
    colorEditorSubTab,
    externalPickedSourceColor: pickedReplaceSourceColor,
    isPickingReplaceSource,
    onBakeLayerEffects: handleBakeLayerEffects,
    onReplaceLayerColor: handleReplaceLayerColor,
    onSwapLayerPalette: handleSwapLayerPalette,
    onRestoreOriginalLayer: handleRestoreOriginalLayer,
    onStartEyedropperForReplace: () => {
      setIsPickingReplaceSource(true);
      setActiveTool('eyedropper');
      setToast('انقر على أي لون داخل الصورة لاختياره كمصدر للاستبدال');
    },
    onOpenLeather3D: () => {
      setIsSplitBrowserOpen(false);
      setIsMaterialForgeOpen(false);
      setLeather3DWidth(
        Math.max(440, Math.min(780, Math.round(window.innerWidth * 0.56)))
      );
      setIsLeather3DOpen(true);
      setToast('تم فتح تبويب خامات 3D للكتب (لون + قمة/قاع + شعر)');
    },
  };

  const sharedColorProps = {
    onApplySingleColor: () => {
      if (currentPage.activeLayerId) recolorLayer(currentPage.activeLayerId, activeColorHex);
    },
    color,
    onChangeColor: setColor,
    brush,
    onChangeBrush: handleChangeBrushLive,
    gradient,
    onChangeGradient: setGradient,
    onApplyGradient: handleApplyGradient,
    onActivateGradientTool: () => setActiveTool('gradient'),
    isGradientToolActive: activeTool === 'gradient',
    isEyedropperActive: activeTool === 'eyedropper',
    onActivateEyedropper: () => {
      setActiveTool('eyedropper');
      setToast('قطارة سحب اللون (I) — اضغط على أي صورة داخل العمل لسحب لونها');
    },
    isFillToolActive: activeTool === 'fill',
    onActivateFillTool: () => {
      setActiveTool('fill');
      setToast('أداة التعبئة (G) — اختر تعبئة كل المحدد أو حسب اللون');
    },
    extractedPalette,
    customSwatches,
    onAddCustomSwatch: (hex: string) => {
      setCustomSwatches((prev) =>
        prev.includes(hex) ? prev : [hex, ...prev].slice(0, 20)
      );
      setToast(`Saved ${hex} to swatch library`);
    },
    onDeleteSwatch: (hex: string) => {
      const target = hex.toLowerCase();
      setCustomSwatches((prev) => prev.filter((c) => c.toLowerCase() !== target));
      setExtractedPalette((prev) => prev.filter((e) => e.hex.toLowerCase() !== target));
      setToast(`Removed ${hex} from swatches`);
    },
    onExtractPalette: handleExtractPalette,
  };

  const handleSelectTool = (t: ToolId) => {
    setActiveTool(t);
    setHandMode(false);
    if (t !== 'pen-bezier') setBezierPoints([]);
    if (t !== 'select-polygon') setPolygonSelectPoints([]);
    if (t !== 'slice-polygon') setPolygonSlicePoints([]);
    if (t !== 'crop-rect') setPendingCropRect(null);
  };

  const selectedVectorPoint =
    selectedVectorPointIdx !== null ? vectorPenPoints[selectedVectorPointIdx] : undefined;
  const vectorPointTools = {
    vectorPenPointCount: vectorPenPoints.length,
    selectedPointCurved: selectedVectorPoint ? isPointCurved(selectedVectorPoint) : null,
    selectedPointSharp: Boolean(
      selectedVectorPoint &&
        !isPointCurved(selectedVectorPoint) &&
        (selectedVectorPoint.cornerStyle ?? vectorPen.cornerStyle) === 'sharp'
    ),
    onAddVectorPoint: handleAddVectorPoint,
    onRemoveVectorPoint: handleRemoveVectorPoint,
    onSetCornerState: handleSetCornerState,
    onSeparateVectorPoint: handleSeparateVectorPoint,
    onCutVectorSegment: handleCutVectorSegment,
  };

  return (
    <div
      className={`${
        isFullscreen ? 'fixed inset-0 z-40 overscroll-none' : 'h-[100dvh] w-screen'
      } pt-[40px] pr-[50px] flex flex-col bg-[var(--studio-bg)] text-[var(--studio-text)] overflow-hidden`}
    >
      {shapeColorPopup && (
        <div className="fixed inset-0 z-[80]" onPointerDown={() => setShapeColorPopup(null)}>
          <div
            dir="rtl"
            data-preserve-size="true"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: Math.min(shapeColorPopup.x + 8, window.innerWidth - 236),
              top: Math.min(shapeColorPopup.y + 8, window.innerHeight - 176),
            }}
            className="w-[228px] rounded-xl bg-white border border-[#e2e2e2] shadow-2xl p-2.5 flex flex-col gap-2 text-[11px] text-[#1f1f1f]"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold">لون الشكل</span>
              <button type="button" className="px-1.5 rounded hover:bg-black/5" onClick={() => setShapeColorPopup(null)}>
                ✕
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                defaultValue={activeColorHex}
                onChange={(e) => recolorLayer(shapeColorPopup.layerId, e.target.value)}
                className="w-12 h-9 p-0 border border-[#e2e2e2] rounded cursor-pointer bg-transparent"
              />
              <button
                type="button"
                onClick={() => recolorLayer(shapeColorPopup.layerId, activeColorHex)}
                className="flex-1 h-9 rounded border border-[#e2e2e2] flex items-center justify-center gap-1.5 hover:border-[#1f1f1f]"
              >
                <span className="w-4 h-4 rounded" style={{ backgroundColor: activeColorHex }} />
                اللون الحالي
              </button>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {['#000000', '#ffffff', '#ef4444', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#64748b', '#156082', '#15574f', '#92b144', '#c8a96a', '#7c2d12'].map((hx) => (
                <button
                  key={hx}
                  type="button"
                  onClick={() => recolorLayer(shapeColorPopup.layerId, hx)}
                  className="w-full aspect-square rounded border border-black/10"
                  style={{ backgroundColor: hx }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const id = shapeColorPopup.layerId;
                setShapeColorPopup(null);
                recolorLayer(id, null);
              }}
              className="h-8 rounded border border-[#e2e2e2] hover:border-rose-400 text-rose-600 font-bold"
            >
              بلا لون (تصفير الشكل)
            </button>
          </div>
        </div>
      )}

      <TopToolbar
        isLeftPanelOpen={leftPanelOpen}
        isRightPanelOpen={rightPanelOpen}
        onToggleLeftPanel={() => setLeftPanelOpen((v) => !v)}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
        theme={theme}
        onChangeTheme={(next) => {
          setTheme(next);
          setToast(
            next === '1'
              ? 'الوضع الفاتح · Light Mode (#1F1F1F)'
              : 'الوضع الداكن · Dark Mode'
          );
        }}
        lang={lang}
        onToggleLang={() => {
          setLang((prev) => {
            const next = prev === 'en' ? 'ar' : 'en';
            setToast(next === 'ar' ? 'تم التبديل إلى اللغة العربية (ع)' : 'Switched to English (E)');
            return next;
          });
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        uiFontScale={uiFontScale}
        onDecreaseFontScale={handleDecreaseFontScale}
        onIncreaseFontScale={handleIncreaseFontScale}
        onResetFontScale={handleResetFontScale}
        uiTextPx={uiSizing.textPx}
        uiIconPx={uiSizing.iconPx}
        uiBtnH={uiSizing.btnH}
        uiLineH={uiSizing.lineH}
        onChangeUiSizing={handleChangeUiSizing}
        onResetUiSizing={handleResetUiSizing}
        isSplitBrowserOpen={isSplitBrowserOpen}
        onToggleSplitBrowser={() => {
          setIsSplitBrowserOpen((prev) => {
            const next = !prev;
            if (next) {
              setIsMaterialForgeOpen(false);
              setIsLeather3DOpen(false);
              setSplitBrowserWidth((w) =>
                Math.min(w, Math.max(340, Math.round(window.innerWidth * 0.44)))
              );
              setToast('تم فتح باينترست واكسبلور والمكتبة الذكية');
            }
            return next;
          });
        }}
        isMaterialForgeOpen={isMaterialForgeOpen}
        onToggleMaterialForge={() => {
          setIsMaterialForgeOpen((prev) => {
            const next = !prev;
            if (next) {
              setIsSplitBrowserOpen(false);
              setIsLeather3DOpen(false);
              setMaterialForgeWidth(
                Math.max(420, Math.min(760, Math.round(window.innerWidth * 0.54)))
              );
              setToast('تم فتح صانع المتيريال (مولد الخامات) في مساحة مستقلة');
            }
            return next;
          });
        }}
        isLeather3DOpen={isLeather3DOpen}
        onToggleLeather3D={() => {
          setIsLeather3DOpen((prev) => {
            const next = !prev;
            if (next) {
              setIsSplitBrowserOpen(false);
              setIsMaterialForgeOpen(false);
              setLeather3DWidth(
                Math.max(440, Math.min(780, Math.round(window.innerWidth * 0.56)))
              );
              setToast('تم فتح تبويب خامات 3D · جلد الحيوانات للكتب');
            }
            return next;
          });
        }}
        isColorFiltersOpen={rightDrawerTab === 'effects'}
        onOpenColorFilters={() => {
          setRightDrawerTab((prev) => (prev === 'effects' ? 'layers' : 'effects'));
          setColorEditorSubTab('filters');
          setToast('تم فتح فلاتر وتحرير واستبدال ألوان الصورة ✓');
        }}
        libraryCount={imageLibrary.length}
        onNotify={setToast}
        pageWidth={currentPage.width}
        pageHeight={currentPage.height}
        onResizePage={handleResizePage}
        selectedItemBounds={selectedItemBounds}
        onNewPage={handleAddPage}
        onOpenImage={handleOpenImageAsNewPage}
        onUploadImage={handleUploadImage}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        onOpenExportModal={() => setShowExportModal(true)}
        onOpenReadyHtmlModal={() => handleOpenReadyHtmlModal()}
        onOpenGitHubPublish={() => setShowGitHubPublishModal(true)}
        isWebHtmlEditorOpen={showWebHtmlEditor}
        onOpenWebHtmlEditor={() => setShowWebHtmlEditor(true)}
        isGuideOpen={showGuideModal}
        onOpenGuide={() => {
          setGuideInitialTab('tools');
          setShowGuideModal((v) => !v);
        }}
        showRadialMenus={showRadialMenus}
        onToggleRadialMenus={() => setShowRadialMenus((v) => !v)}
      />

      {/* 5 Top Workspace Mode Tabs Bar (Vector/SVG | Live Effects/Masks | Photo Processing | 3D/Materials | View All) */}
      <WorkspaceModeTabsBar
        activeTab={workspaceTab}
        onSelectTab={handleSelectWorkspaceTab}
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        onOpenVectorShapes={() => setLeftPanelTab('shapes')}
        onOpenVectorBrushes={() => {
          setLeftPanelTab('calligraphy');
          setVectorSubTabRequest('brushes');
        }}
        onOpenPatternBrush={() => {
          setLeftPanelTab('calligraphy');
          setVectorSubTabRequest('pattern');
          handleActivatePatternBrush();
        }}
        onApplyPatternToPath={handleApplyPatternToPath}
        canApplyPatternToPath={canApplyPatternToPath}
        onOpenRevolve3D={() => {
          setLeftPanelTab('calligraphy');
          setVectorSubTabRequest('revolve3d');
        }}
        onOpenImageToVector={() => {
          setLeftPanelTab('calligraphy');
          setVectorSubTabRequest('trace');
        }}
        onExportVectorSvg={handleDownloadActiveVectorSvg}
        onAddMovingBlurLens={handleAddMovingBlurLens}
        onAddMultiEffectStackLayer={handleAddMultiEffectStackLayer}
        onAddContainerMaskShape={handleAddContainerMaskShape}
        canToggleClipToBelow={Boolean(
          activeLayer &&
            currentPage.layers.findIndex((l) => l.id === activeLayer.id) <
              currentPage.layers.length - 1
        )}
        isClippedToBelow={Boolean(activeLayer?.clipToBelow)}
        onToggleClipToBelow={() => {
          if (activeLayer) {
            handleUpdateLayer(activeLayer.id, { clipToBelow: !activeLayer.clipToBelow });
            setToast(
              !activeLayer.clipToBelow
                ? 'تم قص الطبقة داخل شكل الماسك أسفلها (ماسك حاوي ↳)'
                : 'تم فك قص الطبقة عن الماسك أسفلها'
            );
          }
        }}
        hasSelection={Boolean(selectionMask)}
        onSelectionToMask={() => executeSelectionAction('mask')}
        onBackgroundRemove={handleBackgroundRemoveCrop}
        onOpenColorFilters={() => {
          setRightDrawerTab('effects');
          setColorEditorSubTab('filters');
        }}
        isLeather3DOpen={isLeather3DOpen}
        onToggleLeather3D={() => {
          setIsLeather3DOpen((prev) => {
            const next = !prev;
            if (next) {
              setIsSplitBrowserOpen(false);
              setIsMaterialForgeOpen(false);
              setLeather3DWidth(
                Math.max(440, Math.min(780, Math.round(window.innerWidth * 0.56)))
              );
            }
            return next;
          });
        }}
        isMaterialForgeOpen={isMaterialForgeOpen}
        onToggleMaterialForge={() => {
          setIsMaterialForgeOpen((prev) => {
            const next = !prev;
            if (next) {
              setIsSplitBrowserOpen(false);
              setIsLeather3DOpen(false);
              setMaterialForgeWidth(
                Math.max(420, Math.min(760, Math.round(window.innerWidth * 0.54)))
              );
            }
            return next;
          });
        }}
        onOpen3DAnglesDrawer={() => setRightDrawerTab('3d')}
        onOpenCodeStyleDrawer={() => setRightDrawerTab('code')}
        vectorPen={vectorPen}
        onChangeVectorPen={handleChangeVectorPen}
        vectorPenPointCount={vectorPenPoints.length}
        canEditActiveVectorCorners={Boolean(
          activeLayer &&
            activeLayer.type === 'raster' &&
            activeLayer.vectorStrokeMeta?.bezierPoints &&
            activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
        )}
        onEditVectorCorners={handleEditVectorCorners}
        onToggleJoinPointsMode={handleToggleJoinPointsMode}
        {...vectorPointTools}
        showPointChipsOnDesktop={!rightPanelOpen}
        onShapeBooleanOp={handleShapeBooleanOp}
                    onShapeBlend={handleShapeBlend}
        canBooleanShapes={
          currentPage.layers.filter((l) => l.type === 'raster' && l.visible && !l.locked).length >=
          2
        }
        onCommitVectorPen={handleCommitVectorPen}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left + Center Wrapper so BottomInspectorBar spans cleanly across both, right up to the Dark Right Sidebar */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Desktop Left Column: 2 Tabs at Top (الألوان + الخط والفيكتور 10) — Freely Resizable! */}
            <div
              style={{ width: `${leftPanelWidth}px` }}
              className={`${leftPanelOpen ? 'hidden md:flex' : 'hidden'} left-panel-plus1 flex-col shrink-0 border-r border-[var(--studio-border)] bg-[var(--studio-panel-alt)] overflow-hidden`}
            >
              {/* Left Panel Top Tab Strip: الألوان | الفيكتور | الأشكال */}
              <div
                dir="rtl"
                className="grid grid-cols-3 gap-1 px-1.5 pt-1.5 pb-1 border-b border-[var(--studio-border)] bg-[var(--studio-panel)] shrink-0 select-none"
              >
                <button
                  type="button"
                  onClick={() => setLeftPanelTab('color')}
                  className={`px-1 py-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    leftPanelTab === 'color'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] border border-[var(--studio-border)] shadow-xs'
                      : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] border border-transparent'
                  }`}
                >
                  <Palette className="w-3 h-3 shrink-0" />
                  <span>{lang === 'ar' ? 'الألوان' : 'Colors'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLeftPanelTab('calligraphy');
                    if (activeTool === 'move') setActiveTool('vector-pen');
                  }}
                  className={`px-1 py-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    leftPanelTab === 'calligraphy'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] border border-[var(--studio-border)] shadow-xs'
                      : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] border border-transparent'
                  }`}
                >
                  <PenTool className="w-3 h-3 shrink-0" />
                  <span className="truncate">الفيكتور</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftPanelTab('shapes')}
                  className={`px-1 py-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    leftPanelTab === 'shapes'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] border border-[var(--studio-border)] shadow-xs'
                      : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] border border-transparent'
                  }`}
                >
                  <Shapes className="w-3 h-3 shrink-0" />
                  <span className="truncate">الأشكال</span>
                </button>
              </div>

              <div className="flex-1 flex flex-col min-h-0 overflow-y-auto studio-scrollbar">
                {leftPanelTab === 'calligraphy' ? (
                  <>
                  <BlendShapesPanel
                    layers={blendableLayers}
                    activeLayerId={currentPage.activeLayerId}
                    onBlend={handleBlendShapes}
                  />
                  <CalligraphyStudioControls
                    onResetShape={() => handleResetShapeToOutline()}
                    layout="sidebar"
                    brush={brush}
                    onChangeBrush={handleChangeBrushLive}
                    hasCapturedStroke={lastBrushStroke.length >= 2}
                    hasActiveVectorLayer={Boolean(
                      activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
                    )}
                    activeVectorKind={
                      activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
                        ? activeLayer.vectorStrokeMeta.kind
                        : null
                    }
                    onConvertStrokeToVector={handleConvertStrokeToVector}
                    onAutoEstimateRotation={handleAutoEstimateRotation}
                    onDownloadVectorSvg={handleDownloadActiveVectorSvg}
                    isVectorPenActive={activeTool === 'vector-pen'}
                    onActivateVectorPen={() => {
                      setActiveTool('vector-pen');
                      setToast('قلم الرسم بالفيكتور نشط — انقر لإضافة نقاط واضغط Ctrl+D لوضعية الشد والميلان');
                    }}
                    vectorPen={vectorPen}
                    onChangeVectorPen={handleChangeVectorPen}
                    vectorPenPointCount={vectorPenPoints.length}
                    isPullModeActive={Boolean(dupChordArmed || vectorPen.pullMode)}
                    onUndoVectorPenPoint={() =>
                      setVectorPenPoints((prev) => prev.slice(0, -1))
                    }
                    onClearVectorPen={handleClearVectorPen}
                    onCommitVectorPen={handleCommitVectorPen}
                    onDownloadVectorPenSvg={handleDownloadVectorPenSvg}
                    canEditActiveVectorCorners={Boolean(
                      activeLayer &&
                        activeLayer.type === 'raster' &&
                        activeLayer.vectorStrokeMeta?.bezierPoints &&
                        activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
                    )}
                    onEditVectorCorners={handleEditVectorCorners}
                    editingVectorLayerId={editingVectorLayerId}
                    selectedVectorPointIdx={selectedVectorPointIdx}
                    selectedVectorCornerStyle={
                      selectedVectorPointIdx !== null
                        ? vectorPenPoints[selectedVectorPointIdx]?.cornerStyle
                        : undefined
                    }
                    selectedVectorCornerRadius={
                      selectedVectorPointIdx !== null
                        ? vectorPenPoints[selectedVectorPointIdx]?.cornerRadius
                        : undefined
                    }
                    onUpdateSelectedVectorCorner={handleUpdateSelectedVectorCorner}
                    onToggleSelectedCornerSmooth={handleToggleSelectedCornerSmooth}
                    onDeleteSelectedVectorPoint={handleDeleteSelectedVectorPoint}
                    onToggleJoinPointsMode={handleToggleJoinPointsMode}
                    joinPointSelectionCount={joinPointSelection.length}
                    onExecuteJoinOrMergePoints={handleExecuteJoinOrMergePoints}
                    onClearJoinPointSelection={() => setJoinPointSelection([])}
                    onShapeBooleanOp={handleShapeBooleanOp}
                    onShapeBlend={handleShapeBlend}
                    onActivateStraightLineSplit={() => {
                      setActiveTool('slice-line');
                      setToast('التقسيم بخط مستقيم نشط — اسحب خطاً عبر الشكل (اضغط Shift لخط أفقي/عمودي)');
                    }}
                    isStraightLineSplitActive={activeTool === 'slice-line'}
                    availableShapeLayers={currentPage.layers
                      .filter(
                        (l): l is RasterLayer =>
                          l.type === 'raster' && l.visible && !l.locked && l.id !== currentPage.activeLayerId
                      )
                      .map((l) => ({ id: l.id, name: l.name }))}
                    activeColorHex={activeColorHex}
                    onCaptureActiveLayerCanvas={handleCaptureActiveLayerForVectorize}
                    onInsertVectorizedSvg={handleInsertVectorizedSvg}
                    patternBrush={patternBrush}
                    onChangePatternBrush={handleChangePatternBrush}
                    isPatternBrushActive={activeTool === 'pattern-brush'}
                    onActivatePatternBrush={handleActivatePatternBrush}
                    onDrawNewPatternPath={handleDrawNewPatternPath}
                    onApplyPatternToPath={handleApplyPatternToPath}
                    canApplyPatternToPath={canApplyPatternToPath}
                    onCaptureActiveLayerAsPattern={handleCaptureActiveLayerAsPattern}
                    proceduralTexture={proceduralTexture}
                    onChangeProceduralTexture={setProceduralTexture}
                    onInsertRevolveSvg={handleInsertSvgMarkupToCanvas}
                    onExportHtmlCode={(svg, title) => handleOpenReadyHtmlModal(svg, title)}
                    onImportFromVectorPenTo3D={handleImportVectorPenTo3D}
                    onOpenMaterialForgeSvg={() => {
                      setIsSplitBrowserOpen(false);
                      setIsMaterialForgeOpen(true);
                    }}
                    initialSubTab={vectorSubTabRequest}
                  />
                  </>
                ) : leftPanelTab === 'shapes' ? (
                  <VectorShapesPanel
                    activeColorHex={activeColorHex}
                    onInsertVectorShape={handleInsertVectorShape}
                    onInsertShapeAsBlurWindow={handleInsertShapeAsBlurWindow}
                  />
                ) : (
                  <>
                    <ColorStudioPanel {...sharedColorProps} />

              {/* Compact H / W / X / Y Geometry Inputs + 6 Alignment Icons directly below Colors */}
              <div className="px-2 py-2 flex flex-col gap-2 bg-[var(--studio-panel-alt)] shrink-0 select-none">
                <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px]">
                  <label className="flex items-center gap-1.5">
                    <span className="font-semibold text-[var(--studio-text)] w-3 text-center">H</span>
                    <input
                      type="number"
                      disabled={!activeLayer || activeLayer.locked}
                      value={selectedItemBounds ? Math.round(selectedItemBounds.height) : ''}
                      onChange={(e) => handleSetLayerBoxMetric('h', parseFloat(e.target.value))}
                      placeholder="--"
                      className="w-full min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--studio-text)] tabular-nums focus:outline-none focus:border-[var(--studio-accent)] disabled:opacity-40"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="number"
                      disabled={!activeLayer || activeLayer.locked}
                      value={selectedItemBounds ? Math.round(selectedItemBounds.width) : ''}
                      onChange={(e) => handleSetLayerBoxMetric('w', parseFloat(e.target.value))}
                      placeholder="--"
                      className="w-full min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--studio-text)] tabular-nums focus:outline-none focus:border-[var(--studio-accent)] disabled:opacity-40"
                    />
                    <span className="font-semibold text-[var(--studio-text)] w-3.5 text-center">W</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="font-semibold text-[var(--studio-text)] w-3 text-center">X</span>
                    <input
                      type="number"
                      disabled={!activeLayer || activeLayer.locked}
                      value={selectedItemBounds ? Math.round(selectedItemBounds.x) : ''}
                      onChange={(e) => handleSetLayerBoxMetric('x', parseFloat(e.target.value))}
                      placeholder="--"
                      className="w-full min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--studio-text)] tabular-nums focus:outline-none focus:border-[var(--studio-accent)] disabled:opacity-40"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="number"
                      disabled={!activeLayer || activeLayer.locked}
                      value={selectedItemBounds ? Math.round(selectedItemBounds.y) : ''}
                      onChange={(e) => handleSetLayerBoxMetric('y', parseFloat(e.target.value))}
                      placeholder="--"
                      className="w-full min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--studio-text)] tabular-nums focus:outline-none focus:border-[var(--studio-accent)] disabled:opacity-40"
                    />
                    <span className="font-semibold text-[var(--studio-text)] w-3.5 text-center">Y</span>
                  </label>
                </div>

                {/* 6 Alignment Buttons + Compact Snap Toggle */}
                <div className="flex items-center justify-between pt-0.5 border-t border-[var(--studio-border-subtle)]">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('left')}
                      title="Align Left"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignStartVertical className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('center-h')}
                      title="Align Horizontal Center"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignCenterVertical className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('right')}
                      title="Align Right"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignEndVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-px h-4 bg-[var(--studio-border)]" />

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('top')}
                      title="Align Top"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignStartHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('center-v')}
                      title="Align Vertical Center"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignCenterHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlignLayer('bottom')}
                      title="Align Bottom"
                      className="p-1 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors"
                    >
                      <AlignEndHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-px h-4 bg-[var(--studio-border)]" />

                  <button
                    type="button"
                    onClick={() => setSnapEnabled((s) => !s)}
                    title={snapEnabled ? 'Magnetic Snap ON' : 'Magnetic Snap OFF'}
                    className={`p-1 rounded transition-colors ${
                      snapEnabled
                        ? 'bg-[var(--studio-accent)] text-white'
                        : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                    }`}
                  >
                    <Magnet className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
                  </>
                )}
              </div>
            </div>

            {/* Draggable Left Sidebar Resizer Handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              title="اسحب لتوسيع أو تصغير الشريط الجانبي (نقر مزدوج للإعادة)"
              data-dragging={activeResizer === 'left' ? 'true' : undefined}
              onPointerDown={(e) => startPanelResize('left', e)}
              onPointerMove={movePanelResize}
              onPointerUp={endPanelResize}
              onPointerCancel={endPanelResize}
              onDoubleClick={() => setLeftPanelWidth(244)}
              className={`${leftPanelOpen ? 'hidden md:block' : 'hidden'} panel-resizer-x`}
            />

            {/* Center Viewport + Horizontal Pages Filmstrip */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              {/* تبويبا مساحة العمل: الرسم | كود HTML */}
              <div dir="rtl" className="shrink-0 flex items-center gap-1 px-2 pt-1 bg-[var(--studio-panel-alt)] border-b border-[var(--studio-border)]">
                {(
                  [
                    { id: 'design', label: 'مساحة الرسم' },
                    { id: 'code', label: 'كود HTML' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkspaceView(t.id)}
                    className={`h-7 px-3 rounded-t-md border border-b-0 font-semibold cursor-pointer ${
                      workspaceView === t.id
                        ? 'bg-[var(--studio-bg)] text-[var(--studio-text)] border-[var(--studio-border)]'
                        : 'bg-transparent text-[var(--studio-text-muted)] border-transparent hover:text-[var(--studio-text)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {workspaceView === 'code' && <WebCodePanel page={currentPage} revision={revision} />}
              <div className={workspaceView === 'design' ? 'flex-1 flex flex-col min-w-0 min-h-0' : 'hidden'}>
              <CanvasWorkspace
                onRequestEditLayerPoints={(id) => openLayerPointsEditor(id)}
                onRequestShapeColorPopup={(id, x, y) => setShapeColorPopup({ layerId: id, x, y })}
                handMode={handMode}
                page={currentPage}
                activeLayer={activeLayer}
                revision={revision}
                activeTool={activeTool}
                brush={brush}
                cloneSettings={cloneSettings}
                onChangeCloneSettings={(patch) =>
                  setCloneSettings((prev) => ({ ...prev, ...patch }))
                }
                gradient={gradient}
                patternBrush={patternBrush}
                onChangeGradient={setGradient}
                activeColorHex={activeColorHex}
                selectionMask={selectionMask}
                selectionRevision={selectionRevision}
                selectionMode={selectionMode}
                tolerance={tolerance}
                wandContiguous={wandContiguous}
                cropByColorKeepMatched={cropByColorKeepMatched}
                rectCornerRadius={rectCornerRadius}
                selectionBorderThickness={selectionBorderThickness}
                snapEnabled={snapEnabled}
                virtualCtrl={virtualCtrl}
                virtualShift={virtualShift}
                dupChordArmed={dupChordArmed}
                onDuplicateActiveLayerInPlace={handleDuplicateActiveLayerInPlace}
                bezierPoints={bezierPoints}
                onChangeBezierPoints={setBezierPoints}
                vectorPen={vectorPen}
                onChangeVectorPen={handleChangeVectorPen}
                vectorPenPoints={vectorPenPoints}
                onChangeVectorPenPoints={setVectorPenPoints}
                joinPointSelection={joinPointSelection}
                onChangeJoinPointSelection={setJoinPointSelection}
                onExecuteJoinOrMergePoints={handleExecuteJoinOrMergePoints}
                polygonSelectPoints={polygonSelectPoints}
                onChangePolygonSelectPoints={setPolygonSelectPoints}
                onFinalizePolygonSelect={handleFinalizePolygonSelect}
                polygonSlicePoints={polygonSlicePoints}
                onChangePolygonSlicePoints={setPolygonSlicePoints}
                pendingCropRect={pendingCropRect}
                onChangePendingCropRect={setPendingCropRect}
                onSetSelectionMask={handleSetSelectionMask}
                radialMenusSlot={
                  <RadialPieMenus
                    visible={showRadialMenus}
                    activeTool={activeTool}
                    hasSelection={Boolean(selectionMask)}
                    armedAction={armedAction}
                    tolerance={tolerance}
                    onChangeTolerance={setTolerance}
                    rectCornerRadius={rectCornerRadius}
                    onChangeRectCornerRadius={setRectCornerRadius}
                    selectionBorderThickness={selectionBorderThickness}
                    onChangeSelectionBorderThickness={setSelectionBorderThickness}
                    onSelectTool={handleSelectTool}
                    onSelectBackground={handleSelectBackground}
                    onInvertSelection={handleInvertSelection}
                    onTriggerSelectionAction={handleTriggerSelectionAction}
                    onClearArmedAction={() => setArmedAction(null)}
                  />
                }
                onUpdateLayerTransform={(id, patch) => handleUpdateLayer(id, patch)}
                onUpdateEffectBounds={(id, patch) => handleUpdateEffectMask(id, patch)}
                onCommitLayerMutation={(label) => {
                  setRevision((r) => r + 1);
                  setToast(label);
                }}
                onApplyLineSlice={handleApplyLineSlice}
                onFinalizePolygonSlice={handleFinalizePolygonSlice}
                onReplaceActiveRasterCanvas={(nextCanvas, label) => {
                  if (!activeLayer || activeLayer.type !== 'raster') return;
                  pushHistory(label);
                  mutateCurrentPage((p) => ({
                    ...p,
                    layers: p.layers.map((l) =>
                      l.id === activeLayer.id && l.type === 'raster'
                        ? { ...l, canvas: nextCanvas }
                        : l
                    ),
                  }));
                  setToast(label);
                }}
                onUploadImage={handleUploadImage}
                onClearSelection={handleClearSelection}
                onSelectLayer={(id) =>
                  mutateCurrentPage((p) => ({ ...p, activeLayerId: id }))
                }
                statusHint={toast !== '' && activeTool === 'move' ? toast : toolHint}
                zoom={canvasZoom}
                onChangeZoom={setCanvasZoom}
                onCompleteBrushStroke={(pts) => setLastBrushStroke(pts)}
                fillMode={fillMode}
                onPickEyedropperColor={handlePickEyedropperColor}
                onFillSelection={handleFillSelection}
                onFloodFillAtPoint={handleFloodFillAtPoint}
                onEnsureDrawableLayer={handleEnsureDrawableLayer}
                selectedVectorPointIdx={selectedVectorPointIdx}
                onSelectVectorPointIdx={setSelectedVectorPointIdx}
                editingVectorLayerId={editingVectorLayerId}
                onRequestEditActiveVectorLayer={handleEditVectorCorners}
                onCommitVectorPen={handleCommitVectorPen}
                onClearVectorPen={handleClearVectorPen}
              />
              </div>

              {/* Horizontal Pages Squares Strip at the Bottom (Desktop & Mobile!) */}
              <PageFilmstripBar
                pages={pages}
                pageIndex={pageIndex}
                revision={revision}
                onSelectPage={(idx) => {
                  setPageIndex(idx);
                  setSelectionMask(null);
                }}
                onAddPage={handleAddPage}
                onDuplicatePage={handleDuplicatePageAt}
                onDeletePage={handleDeletePageAt}
                onOpenBlurGuide={() => {
                  setGuideInitialTab('blur-windows');
                  setShowGuideModal(true);
                }}
              />
            </div>
          </div>

          {/* Draggable Bottom Tabbed Inspector Bar Resizer Handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            title="اسحب لتكبير أو تصغير شريط التبويبات السفلي (نقر مزدوج للإعادة)"
            data-dragging={activeResizer === 'bottom' ? 'true' : undefined}
            onPointerDown={(e) => startPanelResize('bottom', e)}
            onPointerMove={movePanelResize}
            onPointerUp={endPanelResize}
            onPointerCancel={endPanelResize}
            onDoubleClick={() => setBottomPanelHeight(null)}
            className="hidden md:block panel-resizer-y"
          />

          {/* Desktop Bottom Tabbed Inspector Bar (Zero Scrollbars, Text & Font Upload, Brush, Selection, Crop) */}
          <BottomInspectorBar
            activeTool={activeTool}
            brush={brush}
            onChangeBrush={handleChangeBrushLive}
            cloneSettings={cloneSettings}
            onChangeCloneSettings={(patch) =>
              setCloneSettings((prev) => ({ ...prev, ...patch }))
            }
            tolerance={tolerance}
            onChangeTolerance={setTolerance}
            wandContiguous={wandContiguous}
            onToggleWandContiguous={() => setWandContiguous((v) => !v)}
            cropByColorKeepMatched={cropByColorKeepMatched}
            onToggleCropByColorMode={() => setCropByColorKeepMatched((v) => !v)}
            selectionMode={selectionMode}
            onChangeSelectionMode={setSelectionMode}
            hasSelection={Boolean(selectionMask)}
            onSaveSelectionToLayer={handleSaveSelectionToLayer}
            onSelectionToLayerMask={handleSelectionToLayerMask}
            onSelectionToEffectLayer={handleSelectionToEffectLayer}
            onEraseWithSelection={handleEraseWithSelection}
            onBackgroundRemoveCrop={handleBackgroundRemoveCrop}
            onClearSelection={handleClearSelection}
            pendingCropRect={pendingCropRect}
            onApplyRectCrop={handleApplyRectCrop}
            onCancelRectCrop={() => setPendingCropRect(null)}
            bezierPointCount={bezierPoints.length}
            onFinalizeBezier={handleFinalizeBezier}
            polygonSelectCount={polygonSelectPoints.length}
            onFinalizePolygonSelect={handleFinalizePolygonSelect}
            polygonSliceCount={polygonSlicePoints.length}
            onFinalizePolygonSlice={handleFinalizePolygonSlice}
            libraryImages={imageLibrary}
            onInsertLibraryImage={handleInsertLibraryImageToCanvas}
            onDeleteLibraryImage={handleDeleteLibraryImage}
            onUploadToLibrary={handleUploadImageToLibrary}
            onOpenSplitBrowser={() => setIsSplitBrowserOpen(true)}
            onOpenCalligraphyTab={() => setLeftPanelTab('calligraphy')}
            activeColorHex={activeColorHex}
            fillMode={fillMode}
            onChangeFillMode={setFillMode}
            onSelectTool={handleSelectTool}
            onFillSelectionNow={handleFillSelection}
            panelHeight={bottomPanelHeight}
          />
        </div>

        {/* Draggable Right Dark Sidebar Resizer Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          title="اسحب لتوسيع أو تصغير الشريط اليمين (نقر مزدوج للإعادة)"
          data-dragging={activeResizer === 'right' ? 'true' : undefined}
          onPointerDown={(e) => startPanelResize('right', e)}
          onPointerMove={movePanelResize}
          onPointerUp={endPanelResize}
          onPointerCancel={endPanelResize}
          onDoubleClick={() => setRightPanelWidth(310)}
          className={`${rightPanelOpen ? 'hidden md:block' : 'hidden'} panel-resizer-x`}
        />

        {/* Desktop Dark Right Sidebar: Layers, Effects, 3D Angles Manager, Code Style Studio & 3D Keyboard */}
        <div className={`${rightPanelOpen ? 'hidden md:flex' : 'hidden'} shrink-0`}>
          <RightLayersSidebar
            {...sharedRightProps}
            vectorPointTools={
              activeTool === 'vector-pen' || workspaceTab === 'vector' ? vectorPointTools : undefined
            }
            initialTab={rightDrawerTab}
            onChangeDrawerTab={setRightDrawerTab}
            zoom={canvasZoom}
            onChangeZoom={setCanvasZoom}
            panelWidth={rightPanelWidth}
          />
        </div>

        {/* Split-Screen Second Half: Pinterest Sign-In + Tactile Explore + Smart Magnetic Library */}
        {isSplitBrowserOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              title="اسحب لتعديل حجم تقسيم المتصفح (نقر مزدوج للإعادة)"
              data-dragging={activeResizer === 'split-browser' ? 'true' : undefined}
              onPointerDown={(e) => startPanelResize('split-browser', e)}
              onPointerMove={movePanelResize}
              onPointerUp={endPanelResize}
              onPointerCancel={endPanelResize}
              onDoubleClick={() => setSplitBrowserWidth(430)}
              className="panel-resizer-x"
            />
            <SplitWebBrowserPane
              panelWidth={splitBrowserWidth}
              isExpanded={splitBrowserWidth >= 740}
              onToggleExpand={handleToggleExpandSplit}
              isCtrlHeld={virtualCtrl || pressedKeys.has('control') || pressedKeys.has('meta')}
              ctrlPressPulse={ctrlPressPulse}
              libraryImages={imageLibrary}
              onCaptureToLibrary={handleCaptureWebImageToLibrary}
              onInsertLibraryImage={handleInsertLibraryImageToCanvas}
              onDeleteLibraryImage={handleDeleteLibraryImage}
              onUploadToLibrary={handleUploadImageToLibrary}
              onClose={() => setIsSplitBrowserOpen(false)}
            />
          </>
        )}

        {/* Completely Standalone Monochrome Material Maker (صانع المتيريال / مولد الخامات) */}
        {isMaterialForgeOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              title="اسحب لتعديل حجم مساحة صانع المتيريال (نقر مزدوج للإعادة)"
              data-dragging={activeResizer === 'material-forge' ? 'true' : undefined}
              onPointerDown={(e) => startPanelResize('material-forge', e)}
              onPointerMove={movePanelResize}
              onPointerUp={endPanelResize}
              onPointerCancel={endPanelResize}
              onDoubleClick={() => setMaterialForgeWidth(700)}
              className="panel-resizer-x"
            />
            <MaterialForgePanel
              panelWidth={materialForgeWidth}
              isExpanded={materialForgeWidth >= 800}
              onToggleExpand={handleToggleExpandMaterialForge}
              onAddGeneratedToLibrary={handleAddGeneratedToLibrary}
              proceduralTexture={proceduralTexture}
              onChangeProceduralTexture={setProceduralTexture}
              onInsertVectorSvgToCanvas={handleInsertSvgMarkupToCanvas}
              onCaptureActiveLayerCanvas={handleCaptureActiveLayerForVectorize}
              onInsertThreeLayersIntoCanvas={handleInsertThreeLayersSvgToCanvas}
              onApplyProceduralTo3D={handleApplyProceduralTo3D}
              onExportHtmlCode={(svg, title) => handleOpenReadyHtmlModal(svg, title)}
              onClose={() => setIsMaterialForgeOpen(false)}
            />
          </>
        )}

        {/* Dedicated 3D Animal Leather Bookbinding Studio Tab (خامة اللون + القمة والقاع + الشعر) */}
        {isLeather3DOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              title="اسحب لتعديل حجم تبويب خامات 3D (نقر مزدوج للإعادة)"
              data-dragging={activeResizer === 'leather-3d' ? 'true' : undefined}
              onPointerDown={(e) => startPanelResize('leather-3d', e)}
              onPointerMove={movePanelResize}
              onPointerUp={endPanelResize}
              onPointerCancel={endPanelResize}
              onDoubleClick={() => setLeather3DWidth(740)}
              className="panel-resizer-x"
            />
            <Leather3DStudioPanel
              panelWidth={leather3DWidth}
              isExpanded={leather3DWidth >= 820}
              onToggleExpand={handleToggleExpandLeather3D}
              onClose={() => setIsLeather3DOpen(false)}
              onCaptureActiveLayerCanvas={handleCaptureActiveLayerForVectorize}
              onInsertImageDataUrlToCanvas={handleInsertImageDataUrlToCanvas}
            />
          </>
        )}
      </div>

      {/* Mobile PicsArt-Style Bottom Dock & Slide-Up Sheets (< 768px) */}
      <MobilePicsArtDock
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        brush={brush}
        onChangeBrush={handleChangeBrushLive}
        cloneSettings={cloneSettings}
        onChangeCloneSettings={(patch) =>
          setCloneSettings((prev) => ({ ...prev, ...patch }))
        }
        hasSelection={Boolean(selectionMask)}
        onInvertSelection={handleInvertSelection}
        onSaveSelectionToLayer={handleSaveSelectionToLayer}
        onSelectionToLayerMask={handleSelectionToLayerMask}
        onSelectionToEffectLayer={handleSelectionToEffectLayer}
        onEraseWithSelection={handleEraseWithSelection}
        onBackgroundRemoveCrop={handleBackgroundRemoveCrop}
        onClearSelection={handleClearSelection}
        pendingCropRect={pendingCropRect}
        onApplyRectCrop={handleApplyRectCrop}
        onCancelRectCrop={() => setPendingCropRect(null)}
        bezierPointCount={bezierPoints.length}
        onFinalizeBezier={handleFinalizeBezier}
        polygonSliceCount={polygonSlicePoints.length}
        onFinalizePolygonSlice={handleFinalizePolygonSlice}
        renderColorGradientSheet={() => <ColorStudioPanel {...sharedColorProps} compact />}
        renderLayersSheet={() => (
          <RightLayersSidebar {...sharedRightProps} initialTab="layers" compact />
        )}
        renderEffectsSheet={() => (
          <RightLayersSidebar {...sharedRightProps} initialTab="effects" compact />
        )}
        render3DSheet={() => (
          <RightLayersSidebar {...sharedRightProps} initialTab="3d" compact />
        )}
        renderCodeStyleSheet={() => (
          <RightLayersSidebar {...sharedRightProps} initialTab="code" compact />
        )}
        renderKeycapsSheet={() => (
          <RightLayersSidebar {...sharedRightProps} onlyKeycaps />
        )}
        renderCalligraphySheet={() => (
          <CalligraphyStudioControls
            brush={brush}
            onChangeBrush={handleChangeBrushLive}
            hasCapturedStroke={lastBrushStroke.length >= 2}
            hasActiveVectorLayer={Boolean(
              activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
            )}
            activeVectorKind={
              activeLayer && activeLayer.type === 'raster' && activeLayer.vectorStrokeMeta
                ? activeLayer.vectorStrokeMeta.kind
                : null
            }
            onConvertStrokeToVector={handleConvertStrokeToVector}
            onAutoEstimateRotation={handleAutoEstimateRotation}
            onDownloadVectorSvg={handleDownloadActiveVectorSvg}
            isVectorPenActive={activeTool === 'vector-pen'}
            onActivateVectorPen={() => {
              setActiveTool('vector-pen');
              setToast('قلم الرسم بالفيكتور نشط — انقر لإضافة نقاط واضغط Ctrl+D لوضعية الشد والميلان');
            }}
            vectorPen={vectorPen}
            onChangeVectorPen={handleChangeVectorPen}
            vectorPenPointCount={vectorPenPoints.length}
            isPullModeActive={Boolean(dupChordArmed || vectorPen.pullMode)}
            onUndoVectorPenPoint={() =>
              setVectorPenPoints((prev) => prev.slice(0, -1))
            }
            onClearVectorPen={handleClearVectorPen}
            onCommitVectorPen={handleCommitVectorPen}
            onDownloadVectorPenSvg={handleDownloadVectorPenSvg}
            canEditActiveVectorCorners={Boolean(
              activeLayer &&
                activeLayer.type === 'raster' &&
                activeLayer.vectorStrokeMeta?.bezierPoints &&
                activeLayer.vectorStrokeMeta.bezierPoints.length >= 2
            )}
            onEditVectorCorners={handleEditVectorCorners}
            editingVectorLayerId={editingVectorLayerId}
            selectedVectorPointIdx={selectedVectorPointIdx}
            selectedVectorCornerStyle={
              selectedVectorPointIdx !== null
                ? vectorPenPoints[selectedVectorPointIdx]?.cornerStyle
                : undefined
            }
            selectedVectorCornerRadius={
              selectedVectorPointIdx !== null
                ? vectorPenPoints[selectedVectorPointIdx]?.cornerRadius
                : undefined
            }
            onUpdateSelectedVectorCorner={handleUpdateSelectedVectorCorner}
            onToggleSelectedCornerSmooth={handleToggleSelectedCornerSmooth}
            onDeleteSelectedVectorPoint={handleDeleteSelectedVectorPoint}
            onToggleJoinPointsMode={handleToggleJoinPointsMode}
            joinPointSelectionCount={joinPointSelection.length}
            onExecuteJoinOrMergePoints={handleExecuteJoinOrMergePoints}
            onClearJoinPointSelection={() => setJoinPointSelection([])}
            onShapeBooleanOp={handleShapeBooleanOp}
                    onShapeBlend={handleShapeBlend}
            onActivateStraightLineSplit={() => {
              setActiveTool('slice-line');
              setToast('التقسيم بخط مستقيم نشط — اسحب خطاً عبر الشكل (اضغط Shift لخط أفقي/عمودي)');
            }}
            isStraightLineSplitActive={activeTool === 'slice-line'}
            availableShapeLayers={currentPage.layers
              .filter(
                (l): l is RasterLayer =>
                  l.type === 'raster' && l.visible && !l.locked && l.id !== currentPage.activeLayerId
              )
              .map((l) => ({ id: l.id, name: l.name }))}
            activeColorHex={activeColorHex}
            onCaptureActiveLayerCanvas={handleCaptureActiveLayerForVectorize}
            onInsertVectorizedSvg={handleInsertVectorizedSvg}
            patternBrush={patternBrush}
            onChangePatternBrush={handleChangePatternBrush}
            isPatternBrushActive={activeTool === 'pattern-brush'}
            onActivatePatternBrush={handleActivatePatternBrush}
            onDrawNewPatternPath={handleDrawNewPatternPath}
            onApplyPatternToPath={handleApplyPatternToPath}
            canApplyPatternToPath={canApplyPatternToPath}
            onCaptureActiveLayerAsPattern={handleCaptureActiveLayerAsPattern}
            proceduralTexture={proceduralTexture}
            onChangeProceduralTexture={setProceduralTexture}
            onInsertRevolveSvg={handleInsertSvgMarkupToCanvas}
            onExportHtmlCode={(svg, title) => handleOpenReadyHtmlModal(svg, title)}
            onImportFromVectorPenTo3D={handleImportVectorPenTo3D}
            onOpenMaterialForgeSvg={() => {
              setIsSplitBrowserOpen(false);
              setIsMaterialForgeOpen(true);
            }}
            initialSubTab={vectorSubTabRequest}
          />
        )}
      />

      {/* Export Modal (Single HTML, Project ZIP, Standalone ZIP, PNG) */}
      {showExportModal && (
        <div
          onClick={() => setShowExportModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--studio-panel)] border border-[var(--studio-border)] rounded-xl shadow-2xl p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--studio-text)]">
                {lang === 'ar' ? 'تصدير التصميم (PNG)' : 'Export Design (PNG)'}
              </h2>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="p-1.5 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {/* Resolution Level Selector up to 4K */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--studio-text-muted)]">
                  <span>{lang === 'ar' ? 'مستوى الدقة (حتى 4K)' : 'Resolution Tier (up to 4K)'}</span>
                  <span className="font-mono text-[var(--studio-text)]" dir="ltr">
                    {(() => {
                      const d = getExportDimensions(exportResolution);
                      return `${d.width} × ${d.height} px`;
                    })()}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                  {[
                    { value: 0, label: '1×', sub: 'Original' },
                    { value: 1024, label: '1K', sub: '1024px' },
                    { value: 2048, label: '2K', sub: '2048px' },
                    { value: 3072, label: '3K', sub: '3072px' },
                    { value: 4096, label: '4K', sub: '4096px' },
                  ].map((tier) => {
                    const active = exportResolution === tier.value;
                    return (
                      <button
                        key={tier.value}
                        type="button"
                        onClick={() => setExportResolution(tier.value)}
                        className={`py-1.5 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0084ff] border-[#0084ff] text-white font-bold'
                            : 'bg-[var(--studio-panel-alt)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{tier.label}</div>
                        <div className={`text-[9.5px] leading-tight ${active ? 'text-white/85' : 'opacity-70'}`}>
                          {tier.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleDownloadPng(exportResolution);
                  setShowExportModal(false);
                }}
                className="w-full text-left p-3.5 rounded-lg bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-[var(--studio-text-muted)]" />
                  <span className="text-sm font-medium text-[var(--studio-text)]">
                    {lang === 'ar'
                      ? `تصدير الصفحة الحالية كصورة PNG (${exportResolution >= 4096 ? '4K' : exportResolution >= 3072 ? '3K' : exportResolution >= 2048 ? '2K' : exportResolution >= 1024 ? '1K' : 'الحجم الأصلي'})`
                      : `Export Active Page as PNG (${exportResolution >= 4096 ? '4K' : exportResolution >= 3072 ? '3K' : exportResolution >= 2048 ? '2K' : exportResolution >= 1024 ? '1K' : 'Original'})`}
                  </span>
                </div>
                <Download className="w-4 h-4 text-[var(--studio-text-muted)]" />
              </button>
            </div>
          </div>
        </div>
      )}
      <StudioGuideModal
        open={showGuideModal}
        lang={lang}
        initialTab={guideInitialTab}
        onClose={() => setShowGuideModal(false)}
        onOpenBlurWindowsPage={() => {
          const existingIdx = pages.findIndex((p) => p.name === 'نوافذ بلر زجاجية');
          if (existingIdx >= 0) {
            setPageIndex(existingIdx);
            setRightDrawerTab('layers');
            setSelectionMask(null);
            setToast('تم فتح صفحة مثال نوافذ البلر الزجاجية — جرّب إظهار/إخفاء طبقات FX');
            return;
          }
          pushHistory('Add Blur Windows Example Page');
          const nextPage = createGlassBlurWindowsPage(960, 620);
          setPages((prev) => [...prev, nextPage]);
          setPageIndex(pages.length);
          setRightDrawerTab('layers');
          setSelectionMask(null);
          setToast('تمت إضافة صفحة نوافذ البلر الزجاجية بنجاح');
        }}
        onAddBlurWindowFx={() => {
          pushHistory('Add Frosted Glass Blur Window FX');
          const fx = createFrostedGlassWindowEffectLayer(
            currentPage.width,
            currentPage.height,
            `نافذة بلر زجاجية ${currentPage.layers.length + 1} (FX)`
          );
          mutateCurrentPage((p) => ({
            ...p,
            layers: [fx, ...p.layers],
            activeLayerId: fx.id,
          }));
          setRightDrawerTab('effects');
          setToast('تمت إضافة نافذة بلر زجاجية (FX) — اسحبها فوق الخلفية وعدّل الاستدارة والبلر');
        }}
      />

      {/* Ready Standalone HTML Code Export Modal (File Menu + 3D SVG + Procedural Vector Textures) */}
      <ReadyHtmlExportModal
        open={readyHtmlState.open}
        sources={readyHtmlState.sources}
        initialSourceId={readyHtmlState.initialId}
        onClose={() => setReadyHtmlState((prev) => ({ ...prev, open: false }))}
      />

      {/* GitHub Pages Publishing Center & 404/Blank-Page Troubleshooter */}
      <GitHubPublishModal
        open={showGitHubPublishModal}
        lang={lang}
        onClose={() => setShowGitHubPublishModal(false)}
        onNotify={setToast}
      />

      {/* Web HTML & GitHub Live Page Editor with Save & Launch */}
      <WebHtmlEditorModal
        open={showWebHtmlEditor}
        lang={lang}
        onClose={() => setShowWebHtmlEditor(false)}
        onCaptureCanvasDataUrl={() => {
          const comp = createCanvas(currentPage.width, currentPage.height);
          renderComposite(comp, currentPage.layers, currentPage.width, currentPage.height);
          return comp.toDataURL('image/png');
        }}
        onNotify={setToast}
      />
    </div>
  );
}
