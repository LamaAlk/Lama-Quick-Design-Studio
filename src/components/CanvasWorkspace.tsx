import React, { useEffect, useRef, useState } from 'react';
import {
  BezierPoint,
  BrushSettings,
  CloneStampSettings,
  CropRect,
  EditorLayer,
  EditorPage,
  EffectLayer,
  FillMode,
  GradientConfig,
  PatternBrushSettings,
  RasterLayer,
  SelectionBooleanMode,
  SnapGuide,
  StrokePoint,
  ToolId,
  VectorPenSettings,
  VectorPointRef,
} from '../types/editor';
import { buildVectorPenSvgPath } from '../utils/vectorPenMath';
import {
  getCachedPatternImage,
  renderPatternAlongPolyline,
} from '../utils/patternPathEngine';
import {
  applyGradientToCanvas,
  cloneCanvas,
  combineSelectionMasks,
  createCanvas,
  createEllipseSelectionMask,
  createMagicWandMask,
  createPolygonSelectionMask,
  createRectSelectionMask,
  createSplitLineSelectionMask,
  cropByColorOnCanvas,
  drawBrushSegment,
  drawCloneStampSegment,
  drawHealingBrushSegment,
  drawRestoreBrushSegment,
  getContentBounds,
  renderComposite,
  renderSelectionOverlay,
  sampleCompositePixelHex,
} from '../utils/canvasOps';
import { clamp } from '../utils/color';
import { ZoomIn, ZoomOut } from 'lucide-react';

interface CanvasWorkspaceProps {
  /** نقرتان على طرف الشكل: تحرير نقاطه */
  onRequestEditLayerPoints?: (layerId: string) => void;
  /** نقرتان داخل الشكل: نافذة اللون */
  onRequestShapeColorPopup?: (layerId: string, clientX: number, clientY: number) => void;
  /** أداة اليد: سحب بإصبع واحد/الفأرة يحرّك مساحة العمل */
  handMode?: boolean;
  page: EditorPage;
  activeLayer: EditorLayer | null;
  revision: number;
  activeTool: ToolId;
  brush: BrushSettings;
  patternBrush?: PatternBrushSettings;
  cloneSettings: CloneStampSettings;
  onChangeCloneSettings: (patch: Partial<CloneStampSettings>) => void;
  gradient: GradientConfig;
  onChangeGradient: (next: GradientConfig) => void;
  activeColorHex: string;
  selectionMask: HTMLCanvasElement | null;
  selectionRevision: number;
  selectionMode: SelectionBooleanMode;
  tolerance: number;
  wandContiguous: boolean;
  cropByColorKeepMatched: boolean;
  rectCornerRadius: number;
  selectionBorderThickness: number;
  snapEnabled: boolean;
  virtualCtrl: boolean;
  virtualShift: boolean;
  dupChordArmed?: boolean;
  onDuplicateActiveLayerInPlace?: () => void;
  bezierPoints: BezierPoint[];
  onChangeBezierPoints: React.Dispatch<React.SetStateAction<BezierPoint[]>>;
  vectorPen: VectorPenSettings;
  onChangeVectorPen: (patch: Partial<VectorPenSettings>) => void;
  vectorPenPoints: BezierPoint[];
  onChangeVectorPenPoints: React.Dispatch<React.SetStateAction<BezierPoint[]>>;
  joinPointSelection?: VectorPointRef[];
  onChangeJoinPointSelection?: React.Dispatch<React.SetStateAction<VectorPointRef[]>>;
  onExecuteJoinOrMergePoints?: (mode: 'connect' | 'merge') => void;
  polygonSelectPoints: { x: number; y: number }[];
  onChangePolygonSelectPoints: React.Dispatch<
    React.SetStateAction<{ x: number; y: number }[]>
  >;
  onFinalizePolygonSelect: () => void;
  polygonSlicePoints: { x: number; y: number }[];
  onChangePolygonSlicePoints: React.Dispatch<
    React.SetStateAction<{ x: number; y: number }[]>
  >;
  pendingCropRect: CropRect | null;
  onChangePendingCropRect: (rect: CropRect | null) => void;
  onSetSelectionMask: (mask: HTMLCanvasElement | null, autoAction?: boolean) => void;
  radialMenusSlot?: React.ReactNode;
  onUpdateLayerTransform: (
    id: string,
    patch: Partial<{ x: number; y: number; scaleX: number; scaleY: number }>
  ) => void;
  onUpdateEffectBounds: (
    id: string,
    patch: Partial<{ x: number; y: number; width: number; height: number }>
  ) => void;
  onCommitLayerMutation: (label: string) => void;
  onApplyLineSlice: (
    p1: { x: number; y: number },
    p2: { x: number; y: number }
  ) => void;
  onFinalizePolygonSlice: () => void;
  onReplaceActiveRasterCanvas: (canvas: HTMLCanvasElement, label: string) => void;
  onUploadImage: (file: File) => void;
  onClearSelection: () => void;
  onSelectLayer: (id: string | null) => void;
  statusHint: string;
  zoom?: number;
  onChangeZoom?: (next: number) => void;
  onCompleteBrushStroke?: (points: StrokePoint[]) => void;
  fillMode?: FillMode;
  onPickEyedropperColor?: (hex: string) => void;
  onFillSelection?: () => void;
  onFloodFillAtPoint?: (
    pageX: number,
    pageY: number,
    sampleSource: HTMLCanvasElement
  ) => void;
  onEnsureDrawableLayer?: () => RasterLayer | null;
  selectedVectorPointIdx?: number | null;
  onSelectVectorPointIdx?: (idx: number | null) => void;
  editingVectorLayerId?: string | null;
  onRequestEditActiveVectorLayer?: () => void;
  onCommitVectorPen?: () => void;
  onClearVectorPen?: () => void;
}

interface BoxBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  onRequestEditLayerPoints,
  onRequestShapeColorPopup,
  handMode = false,
  page,
  activeLayer,
  revision,
  activeTool,
  brush,
  patternBrush,
  cloneSettings,
  onChangeCloneSettings,
  gradient,
  onChangeGradient,
  activeColorHex,
  selectionMask,
  selectionRevision,
  selectionMode,
  tolerance,
  wandContiguous,
  cropByColorKeepMatched,
  rectCornerRadius,
  selectionBorderThickness,
  snapEnabled,
  virtualCtrl,
  virtualShift,
  dupChordArmed = false,
  onDuplicateActiveLayerInPlace,
  bezierPoints,
  onChangeBezierPoints,
  vectorPen,
  onChangeVectorPen,
  vectorPenPoints,
  onChangeVectorPenPoints,
  joinPointSelection = [],
  onChangeJoinPointSelection,
  onExecuteJoinOrMergePoints,
  polygonSelectPoints,
  onChangePolygonSelectPoints,
  onFinalizePolygonSelect,
  polygonSlicePoints,
  onChangePolygonSlicePoints,
  pendingCropRect,
  onChangePendingCropRect,
  onSetSelectionMask,
  radialMenusSlot,
  onUpdateLayerTransform,
  onUpdateEffectBounds,
  onCommitLayerMutation,
  onApplyLineSlice,
  onFinalizePolygonSlice,
  onReplaceActiveRasterCanvas,
  onUploadImage,
  onClearSelection,
  onSelectLayer,
  statusHint,
  zoom: controlledZoom,
  onChangeZoom,
  onCompleteBrushStroke,
  fillMode = 'selection',
  onPickEyedropperColor,
  onFillSelection,
  onFloodFillAtPoint,
  onEnsureDrawableLayer,
  selectedVectorPointIdx = null,
  onSelectVectorPointIdx,
  editingVectorLayerId = null,
  onRequestEditActiveVectorLayer,
  onCommitVectorPen,
  onClearVectorPen,
}) => {
  const compositeRef = useRef<HTMLCanvasElement | null>(null);
  const selectionOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const brushStrokePointsRef = useRef<StrokePoint[]>([]);
  const [internalZoom, setInternalZoom] = useState<number>(1);
  const zoom = controlledZoom ?? internalZoom;
  const zoomRef = useRef<number>(zoom);
  zoomRef.current = zoom;
  const setZoom = (updater: number | ((prev: number) => number)) => {
    const next = typeof updater === 'function' ? updater(zoomRef.current) : updater;
    zoomRef.current = next;
    if (onChangeZoom) onChangeZoom(next);
    else setInternalZoom(next);
  };
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pinkyNavState, setPinkyNavState] = useState<{
    active: boolean;
    side: 'left' | 'right' | null;
    label: string;
  }>({ active: false, side: null, label: '' });
  const pinkyTouchesRef = useRef<
    Map<
      number,
      {
        id: number;
        startX: number;
        startY: number;
        x: number;
        y: number;
        prevX: number;
        prevY: number;
        totalTravel: number;
        padSide: 'left' | 'right' | null;
      }
    >
  >(new Map());
  const pinkyAnchorIdRef = useRef<number | null>(null);
  const pinkyAnchorSideRef = useRef<'left' | 'right' | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [dragShape, setDragShape] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<{ x: number; y: number }[]>([]);
  const [sliceLine, setSliceLine] = useState<{
    p1: { x: number; y: number };
    p2: { x: number; y: number };
  } | null>(null);
  const [gradLine, setGradLine] = useState<{
    p1: { x: number; y: number };
    p2: { x: number; y: number };
  } | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [eyedropperPreviewHex, setEyedropperPreviewHex] = useState<string | null>(null);
  const [cloneLiveSource, setCloneLiveSource] = useState<{ x: number; y: number } | null>(null);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const cloneSnapshotRef = useRef<{
    canvas: HTMLCanvasElement;
    sourceAnchorLocal: { x: number; y: number };
    destAnchorLocal: { x: number; y: number };
  } | null>(null);

  // Auto-fit zoom cleanly on mobile/narrow viewports
  useEffect(() => {
    const fitToViewport = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const availW = stage.clientWidth - 28;
      const availH = stage.clientHeight - 40;
      if (availW <= 0 || availH <= 0) return;
      if (window.innerWidth < 1024) {
        const fit = Math.min(availW / page.width, availH / page.height, 1);
        setZoom(clamp(+fit.toFixed(2), 0.25, 1));
      }
    };
    fitToViewport();
    window.addEventListener('resize', fitToViewport);
    return () => window.removeEventListener('resize', fitToViewport);
  }, [page.width, page.height]);

  // Pointer interaction state ref
  // حالة مُثبِّت الفرشاة (تقليل التطعجات مع الحفاظ على الزوايا)
  const brushStabRef = useRef({ key: NaN, sx: 0, sy: 0, ax: 0, ay: 0, dx: 0, dy: 0 });
  const interactionRef = useRef<{
    active: boolean;
    kind:
      | 'none'
      | 'move-layer'
      | 'resize-layer'
      | 'brush'
      | 'pattern-brush'
      | 'select-brush'
      | 'lasso'
      | 'select-rect'
      | 'select-circle'
      | 'pen-drag-handle'
      | 'vector-pen-drag-handle'
      | 'vector-pen-pull-node'
      | 'vector-pen-move-node'
      | 'vector-pen-move-handle-in'
      | 'vector-pen-move-handle-out'
      | 'crop-rect'
      | 'slice-line'
      | 'select-split-line'
      | 'gradient-drag'
      | 'eyedropper-drag';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    strokeDistance: number;
    origLayerX: number;
    origLayerY: number;
    origScaleX: number;
    origScaleY: number;
    origMaskW: number;
    origMaskH: number;
    resizeHandle?: 'nw' | 'ne' | 'sw' | 'se';
    activeNodeIdx?: number;
    axisLock: 'none' | 'x' | 'y';
    tempSelCanvas?: HTMLCanvasElement;
    effectiveMode: SelectionBooleanMode;
  }>({
    active: false,
    kind: 'none',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    strokeDistance: 0,
    origLayerX: 0,
    origLayerY: 0,
    origScaleX: 1,
    origScaleY: 1,
    origMaskW: 200,
    origMaskH: 200,
    axisLock: 'none',
    effectiveMode: 'replace',
  });
  const activePointerIdRef = useRef<number | null>(null);
  const activeStrokeLayerRef = useRef<RasterLayer | null>(null);
  const patternBeforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const patternStrokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const lastCornerClickRef = useRef<{ idx: number; ts: number }>({ idx: -1, ts: 0 });
  const virtualShiftRef = useRef(virtualShift);
  virtualShiftRef.current = virtualShift;
  const virtualCtrlRef = useRef(virtualCtrl);
  virtualCtrlRef.current = virtualCtrl;

  // Render composite canvas whenever layers or revision changes (hide live-edited vector layer to prevent double-vision)
  useEffect(() => {
    const canvas = compositeRef.current;
    if (!canvas) return;
    const layersToRender = editingVectorLayerId
      ? page.layers.filter((l) => l.id !== editingVectorLayerId)
      : page.layers;
    renderComposite(canvas, layersToRender, page.width, page.height);
  }, [page, revision, editingVectorLayerId]);

  // Animate marching ants on selection overlay
  useEffect(() => {
    const ov = selectionOverlayRef.current;
    if (!ov) return;
    const ctx = ov.getContext('2d');
    if (!ctx) return;

    if (!selectionMask) {
      ctx.clearRect(0, 0, ov.width, ov.height);
      return;
    }

    let frame = 0;
    let offset = 0;
    let lastTs = 0;
    const draw = (ts: number) => {
      if (ts - lastTs > 95) {
        offset = (offset + 1) % 10;
        renderSelectionOverlay(
          ctx,
          selectionMask,
          offset,
          activeTool === 'select-brush',
          selectionBorderThickness
        );
        lastTs = ts;
      }
      frame = requestAnimationFrame(draw);
    };
    renderSelectionOverlay(
      ctx,
      selectionMask,
      0,
      activeTool === 'select-brush',
      selectionBorderThickness
    );
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [
    selectionMask,
    selectionRevision,
    page.width,
    page.height,
    activeTool,
    selectionBorderThickness,
  ]);

  // Compute active layer bounding box in canvas coordinates for Move/Resize handles
  const getLayerBox = (layer: EditorLayer): BoxBounds | null => {
    if (layer.type === 'effect') {
      if (layer.mask.shape === 'custom-selection' && layer.mask.customMaskCanvas) {
        const b = getContentBounds(layer.mask.customMaskCanvas);
        if (!b) return null;
        return {
          x: layer.x + b.x * layer.scaleX,
          y: layer.y + b.y * layer.scaleY,
          width: b.width * layer.scaleX,
          height: b.height * layer.scaleY,
        };
      }
      return {
        x: layer.mask.x + layer.x,
        y: layer.mask.y + layer.y,
        width: layer.mask.width * layer.scaleX,
        height: layer.mask.height * layer.scaleY,
      };
    }
    const b = getContentBounds(layer.canvas);
    if (!b) return null;
    return {
      x: layer.x + b.x * layer.scaleX,
      y: layer.y + b.y * layer.scaleY,
      width: b.width * layer.scaleX,
      height: b.height * layer.scaleY,
    };
  };

  const activeBox = activeLayer ? getLayerBox(activeLayer) : null;

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = compositeRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * page.width,
      y: ((clientY - rect.top) / rect.height) * page.height,
    };
  };

  // رسم البنتول بالإصبع: الرسم يبتعد عن موضع الإصبع بمقدار (X, Y) بكسل شاشة
  const penOffsetActive = (e: { pointerType?: string }) =>
    activeTool === 'vector-pen' &&
    e.pointerType === 'touch' &&
    Boolean(vectorPen.touchOffsetX || vectorPen.touchOffsetY);
  const [penAim, setPenAim] = useState<{ x: number; y: number } | null>(null);
  const pointerCanvasCoords = (e: { clientX: number; clientY: number; pointerType?: string }) => {
    if (penOffsetActive(e)) {
      return toCanvasCoords(e.clientX + (vectorPen.touchOffsetX || 0), e.clientY + (vectorPen.touchOffsetY || 0));
    }
    return toCanvasCoords(e.clientX, e.clientY);
  };

  // إصبع ثانٍ أثناء رسم البنتول: سحبه يحني آخر نقطة (مثل سحب المقبض)
  const penCurveTouchRef = useRef<{
    id: number;
    sx: number;
    sy: number;
    idx: number;
    base: BezierPoint;
  } | null>(null);

  const resolveBooleanMode = (e: React.PointerEvent): SelectionBooleanMode => {
    const shift = e.shiftKey || virtualShiftRef.current;
    const ctrl = e.ctrlKey || e.metaKey || virtualCtrlRef.current;
    if (shift && !ctrl) return 'add';
    if (ctrl && !shift) return 'subtract';
    return selectionMode;
  };

  const resolvePinkySide = (
    anchor: { x: number; padSide: 'left' | 'right' | null },
    allPoints: { x: number }[]
  ): 'left' | 'right' => {
    if (anchor.padSide) return anchor.padSide;
    const rect = stageRef.current?.getBoundingClientRect();
    const midX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const avgX =
      allPoints.reduce((acc, p) => acc + p.x, 0) / Math.max(1, allPoints.length);
    return avgX < midX ? 'left' : 'right';
  };

  const cancelActiveDrawingForNav = () => {
    if (interactionRef.current.active) {
      interactionRef.current.active = false;
      interactionRef.current.kind = 'none';
      activePointerIdRef.current = null;
      setDragShape(null);
      setLassoPoints([]);
      setSliceLine(null);
      setGradLine(null);
      setSnapGuides([]);
    }
  };

  const handPanRef = useRef<{ id: number; x: number; y: number } | null>(null);

  // ===== تحديد الشكل بالنقر عليه + نقرتان (طرف = تحرير النقاط، داخل = اللون) =====
  const lastTapRef = useRef<{ t: number; x: number; y: number } | null>(null);
  const layerAlphaAt = (l: EditorLayer, px: number, py: number): number => {
    if (l.type !== 'raster') return 0;
    const lx = Math.floor((px - (l.x || 0)) / (l.scaleX || 1));
    const ly = Math.floor((py - (l.y || 0)) / (l.scaleY || 1));
    if (lx < 0 || ly < 0 || lx >= l.canvas.width || ly >= l.canvas.height) return 0;
    const c = l.canvas.getContext('2d');
    if (!c) return 0;
    try {
      return c.getImageData(lx, ly, 1, 1).data[3];
    } catch {
      return 0;
    }
  };
  const hitTestLayer = (px: number, py: number, unit: number) => {
    for (const l of page.layers) {
      if (!l.visible || l.type !== 'raster') continue;
      if (l.clipToBelow) {
        // طبقة مقصوصة: تُحسب فقط داخل شكل الطبقة الأساس تحتها
        const idx = page.layers.indexOf(l);
        const base = page.layers.slice(idx + 1).find((b) => !b.clipToBelow);
        if (!base || layerAlphaAt(base, px, py) <= 8) continue;
      }
      if (layerAlphaAt(l, px, py) > 8) {
        // طرف أم داخل؟ نفحص حلقة حول النقطة
        const r = 7 * unit;
        let edge = false;
        for (let k = 0; k < 12 && !edge; k++) {
          const a = (k / 12) * Math.PI * 2;
          if (layerAlphaAt(l, px + Math.cos(a) * r, py + Math.sin(a) * r) <= 8) edge = true;
        }
        return { layer: l, edge };
      }
    }
    // قرب الحدود الرفيعة (أشكال بلا لون): ابحث في دائرة صغيرة
    for (const l of page.layers) {
      if (!l.visible || l.type !== 'raster') continue;
      const r = 8 * unit;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        if (layerAlphaAt(l, px + Math.cos(a) * r, py + Math.sin(a) * r) > 8) return { layer: l, edge: true };
      }
    }
    return null;
  };

  const handleStagePointerDownCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    const padAttr = targetEl?.closest?.('[data-pinky-pad]')?.getAttribute('data-pinky-pad');
    const padSide: 'left' | 'right' | null =
      padAttr === 'left' || padAttr === 'right' ? padAttr : null;

    // نقرتان في وضع السهم: على الطرف = تحرير النقاط، في الداخل = نافذة اللون
    if (activeTool === 'move' && !handMode && !padSide && e.isPrimary) {
      const insideUi = targetEl?.closest?.('button, input, select, textarea, [role="menu"]');
      if (!insideUi) {
        const now = Date.now();
        const last = lastTapRef.current;
        const isDouble =
          !!last && now - last.t < 380 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 24;
        lastTapRef.current = isDouble ? null : { t: now, x: e.clientX, y: e.clientY };
        if (isDouble) {
          const { x, y } = toCanvasCoords(e.clientX, e.clientY);
          const rect = compositeRef.current?.getBoundingClientRect();
          const unit = rect && rect.width ? page.width / rect.width : 1;
          const hit = hitTestLayer(x, y, unit);
          if (hit) {
            cancelActiveDrawingForNav();
            onSelectLayer(hit.layer.id);
            if (hit.edge) onRequestEditLayerPoints?.(hit.layer.id);
            else onRequestShapeColorPopup?.(hit.layer.id, e.clientX, e.clientY);
            e.stopPropagation();
            e.preventDefault();
            return;
          }
        }
      }
    }

    // أداة اليد: إصبع واحد أو الفأرة يسحب مساحة العمل
    if (handMode && !padSide) {
      if (!handPanRef.current) {
        handPanRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      e.stopPropagation();
      return;
    }

    if (e.pointerType !== 'touch' && !padSide) return;

    if (penOffsetActive(e)) {
      setPenAim({ x: e.clientX + (vectorPen.touchOffsetX || 0), y: e.clientY + (vectorPen.touchOffsetY || 0) });
    }

    const pt = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      prevX: e.clientX,
      prevY: e.clientY,
      totalTravel: 0,
      padSide,
    };
    pinkyTouchesRef.current.set(e.pointerId, pt);

    if (padSide) {
      pinkyAnchorIdRef.current = e.pointerId;
      pinkyAnchorSideRef.current = padSide;
      cancelActiveDrawingForNav();
      setPinkyNavState({
        active: true,
        side: padSide,
        label:
          padSide === 'left'
            ? 'استناد الإصبع الصغير (يسار) · حرّك مساحة العمل يمين ويسار ⇄'
            : 'استناد الإصبع الصغير (يمين) · تكبير/تصغير + تحريك أعلى وأسفل ⇅',
      });
      e.stopPropagation();
      return;
    }

    const all = Array.from(pinkyTouchesRef.current.values());
    const hasAnchoredPinky =
      pinkyAnchorIdRef.current !== null &&
      pinkyTouchesRef.current.has(pinkyAnchorIdRef.current);

    if (!hasAnchoredPinky && all.length === 2 && activeTool === 'vector-pen' && vectorPenPoints.length > 0) {
      // البنتول: الإصبع الثاني يحني آخر نقطة بدل تحريك مساحة العمل
      const idx = vectorPenPoints.length - 1;
      penCurveTouchRef.current = {
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        idx,
        base: vectorPenPoints[idx],
      };
      interactionRef.current.active = false;
      interactionRef.current.kind = 'none';
      onSelectVectorPointIdx?.(idx);
      e.stopPropagation();
      return;
    }

    if (!hasAnchoredPinky && all.length === 2) {
      // إصبعان: تحريك مساحة العمل + تكبير بالقرص
      cancelActiveDrawingForNav();
      e.stopPropagation();
      return;
    }

    if (all.length >= 3 || (hasAnchoredPinky && all.length >= 2)) {
      cancelActiveDrawingForNav();
      let anchor = hasAnchoredPinky
        ? pinkyTouchesRef.current.get(pinkyAnchorIdRef.current!)!
        : all.reduce((best, cur) => (cur.totalTravel < best.totalTravel ? cur : best), all[0]);
      pinkyAnchorIdRef.current = anchor.id;
      const side = pinkyAnchorSideRef.current ?? resolvePinkySide(anchor, all);
      pinkyAnchorSideRef.current = side;
      setPinkyNavState({
        active: true,
        side,
        label:
          side === 'left'
            ? 'استناد الإصبع الصغير (يسار) · تحريك مساحة العمل يمين ويسار ⇄'
            : 'استناد الإصبع الصغير (يمين) · تكبير/تصغير + تحريك أعلى وأسفل ⇅',
      });
      e.stopPropagation();
    }
  };

  const handleStagePointerMoveCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    const hp = handPanRef.current;
    if (hp && hp.id === e.pointerId) {
      const dx = e.clientX - hp.x;
      const dy = e.clientY - hp.y;
      hp.x = e.clientX;
      hp.y = e.clientY;
      setPanOffset((prev) => ({
        x: clamp(prev.x + dx, -2400, 2400),
        y: clamp(prev.y + dy, -2400, 2400),
      }));
      e.stopPropagation();
      return;
    }
    if (handMode) return;
    if (e.pointerType === 'touch' && penOffsetActive(e)) {
      setPenAim({ x: e.clientX + (vectorPen.touchOffsetX || 0), y: e.clientY + (vectorPen.touchOffsetY || 0) });
    }
    const curve = penCurveTouchRef.current;
    if (curve && e.pointerType === 'touch') {
      if (curve.id === e.pointerId) {
        const canvas = compositeRef.current;
        const rect = canvas?.getBoundingClientRect();
        const k = rect && rect.width ? page.width / rect.width : 1;
        const dx = (e.clientX - curve.sx) * k;
        const dy = (e.clientY - curve.sy) * k;
        const b = curve.base;
        onChangeVectorPenPoints((prev) => {
          if (curve.idx < 0 || curve.idx >= prev.length) return prev;
          const next = [...prev];
          next[curve.idx] = {
            ...next[curve.idx],
            outX: b.outX + dx,
            outY: b.outY + dy,
            inX: b.inX - dx,
            inY: b.inY - dy,
          };
          return next;
        });
      }
      e.stopPropagation();
      return;
    }
    const tracked = pinkyTouchesRef.current.get(e.pointerId);
    if (!tracked) return;

    const stepDist = Math.hypot(e.clientX - tracked.x, e.clientY - tracked.y);
    tracked.prevX = tracked.x;
    tracked.prevY = tracked.y;
    tracked.x = e.clientX;
    tracked.y = e.clientY;
    tracked.totalTravel += stepDist;

    const all = Array.from(pinkyTouchesRef.current.values());
    const hasAnchoredPinky =
      pinkyAnchorIdRef.current !== null &&
      pinkyTouchesRef.current.has(pinkyAnchorIdRef.current);

    if (!hasAnchoredPinky && all.length === 2) {
      const [a, b] = all;
      const dx = (a.x - a.prevX + (b.x - b.prevX)) / 2;
      const dy = (a.y - a.prevY + (b.y - b.prevY)) / 2;
      if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
        setPanOffset((prev) => ({
          x: clamp(prev.x + dx, -2400, 2400),
          y: clamp(prev.y + dy, -2400, 2400),
        }));
      }
      const prevDist = Math.hypot(a.prevX - b.prevX, a.prevY - b.prevY);
      const currDist = Math.hypot(a.x - b.x, a.y - b.y);
      if (prevDist > 12 && currDist > 12) {
        const ratio = currDist / prevDist;
        if (Math.abs(ratio - 1) > 0.002) {
          setZoom((z) => clamp(+(z * ratio).toFixed(3), 0.25, 3.5));
        }
      }
      a.prevX = a.x;
      a.prevY = a.y;
      b.prevX = b.x;
      b.prevY = b.y;
      e.stopPropagation();
      return;
    }

    const isNavActive = all.length >= 3 || (hasAnchoredPinky && all.length >= 2);
    if (!isNavActive) return;

    cancelActiveDrawingForNav();
    const anchor = hasAnchoredPinky
      ? pinkyTouchesRef.current.get(pinkyAnchorIdRef.current!)!
      : all.reduce((best, cur) => (cur.totalTravel < best.totalTravel ? cur : best), all[0]);
    pinkyAnchorIdRef.current = anchor.id;
    const side = pinkyAnchorSideRef.current ?? resolvePinkySide(anchor, all);
    pinkyAnchorSideRef.current = side;

    const movers = all.filter((p) => p.id !== anchor.id);
    if (movers.length === 0) return;

    if (side === 'left') {
      // Left Pinky-Anchor Mode: Horizontal workspace pan (Left <-> Right)
      const dx =
        movers.reduce((sum, m) => sum + (m.x - m.prevX), 0) / movers.length;
      if (Math.abs(dx) > 0.05) {
        setPanOffset((prev) => ({
          x: clamp(prev.x + dx * 1.15, -2400, 2400),
          y: prev.y,
        }));
      }
    } else {
      // Right Pinky-Anchor Mode: Pinch Zoom In/Out + Vertical workspace pan (Up <-> Down)
      const dy =
        movers.reduce((sum, m) => sum + (m.y - m.prevY), 0) / movers.length;
      if (Math.abs(dy) > 0.05) {
        setPanOffset((prev) => ({
          x: prev.x,
          y: clamp(prev.y + dy * 1.15, -2400, 2400),
        }));
      }
      if (movers.length >= 2) {
        const m0 = movers[0];
        const m1 = movers[1];
        const prevDist = Math.hypot(m0.prevX - m1.prevX, m0.prevY - m1.prevY);
        const currDist = Math.hypot(m0.x - m1.x, m0.y - m1.y);
        if (prevDist > 12 && currDist > 12) {
          const ratio = currDist / prevDist;
          if (Math.abs(ratio - 1) > 0.002) {
            setZoom((z) => clamp(+(z * ratio).toFixed(3), 0.25, 3.5));
          }
        }
      }
    }

    // Consume deltas so multi-finger events don't double-apply
    for (const m of movers) {
      m.prevX = m.x;
      m.prevY = m.y;
    }

    e.stopPropagation();
  };

  const handleStagePointerUpCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (handPanRef.current && handPanRef.current.id === e.pointerId) {
      handPanRef.current = null;
      e.stopPropagation();
      return;
    }
    if (e.pointerType === 'touch') setPenAim(null);
    if (penCurveTouchRef.current) {
      pinkyTouchesRef.current.delete(e.pointerId);
      if (penCurveTouchRef.current.id === e.pointerId || pinkyTouchesRef.current.size === 0) {
        penCurveTouchRef.current = null;
      }
      e.stopPropagation();
      return;
    }
    if (!pinkyTouchesRef.current.has(e.pointerId)) return;
    pinkyTouchesRef.current.delete(e.pointerId);

    if (pinkyAnchorIdRef.current === e.pointerId) {
      pinkyAnchorIdRef.current = null;
      pinkyAnchorSideRef.current = null;
    }

    const remaining = pinkyTouchesRef.current.size;
    if (remaining === 0 || (pinkyAnchorIdRef.current === null && remaining < 3)) {
      setPinkyNavState({ active: false, side: null, label: '' });
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Clicking outside the artboard with Ctrl deselects all
    if (e.target === e.currentTarget) {
      if (e.ctrlKey || e.metaKey || virtualCtrlRef.current) {
        onClearSelection();
        onSelectLayer(null);
      }
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pinkyNavState.active || pinkyTouchesRef.current.size >= 3) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Ignore secondary touches on canvas while an active stroke/drag is in progress (iPad multi-touch safety)
    if (
      interactionRef.current.active &&
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointerIdRef.current = e.pointerId;
    const { x, y } = pointerCanvasCoords(e);
    const ctrl = e.ctrlKey || e.metaKey || virtualCtrlRef.current;
    const mode = resolveBooleanMode(e);

    // Ctrl + Click on empty/transparent area of Move tool clears selection
    if (activeTool === 'move') {
      if (ctrl && selectionMask) {
        // Check if clicking empty area outside selection
        const mCtx = selectionMask.getContext('2d');
        const alpha = mCtx
          ? mCtx.getImageData(
              clamp(Math.floor(x), 0, page.width - 1),
              clamp(Math.floor(y), 0, page.height - 1),
              1,
              1
            ).data[3]
          : 0;
        if (alpha < 10) {
          activePointerIdRef.current = null;
          onClearSelection();
          return;
        }
      }

      {
        const rect = compositeRef.current?.getBoundingClientRect();
        const unit = rect && rect.width ? page.width / rect.width : 1;
        const hit = !ctrl ? hitTestLayer(x, y, unit) : null;
        const isBottomLayer = hit && page.layers.length > 1 && page.layers[page.layers.length - 1].id === hit.layer.id;
        if (hit && !isBottomLayer && hit.layer.id !== activeLayer?.id) {
          onSelectLayer(hit.layer.id);
          if (hit.layer.locked) {
            activePointerIdRef.current = null;
            return;
          }
          interactionRef.current = {
            active: true,
            kind: 'move-layer',
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            strokeDistance: 0,
            origLayerX: hit.layer.x,
            origLayerY: hit.layer.y,
            origScaleX: hit.layer.scaleX,
            origScaleY: hit.layer.scaleY,
            origMaskW: 0,
            origMaskH: 0,
            axisLock: 'none',
            effectiveMode: mode,
          };
          return;
        }
      }

      if (!activeLayer || activeLayer.locked) {
        activePointerIdRef.current = null;
        return;
      }
      // iPad Pro Workflow: Holding Ctrl+D while dragging a layer duplicates it in place and drags the copy!
      if (dupChordArmed && onDuplicateActiveLayerInPlace) {
        onDuplicateActiveLayerInPlace();
      }
      interactionRef.current = {
        active: true,
        kind: 'move-layer',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: activeLayer.x,
        origLayerY: activeLayer.y,
        origScaleX: activeLayer.scaleX,
        origScaleY: activeLayer.scaleY,
        origMaskW: activeLayer.type === 'effect' ? activeLayer.mask.width : 0,
        origMaskH: activeLayer.type === 'effect' ? activeLayer.mask.height : 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Eyedropper (Color Picker from ANY visible image/layer on canvas!) — also works with Alt+Click on Brush/Fill
    if (
      activeTool === 'eyedropper' ||
      (e.altKey && (activeTool === 'brush' || activeTool === 'fill'))
    ) {
      const picked = sampleCompositePixelHex(compositeRef.current, x, y);
      if (picked) {
        setEyedropperPreviewHex(picked);
        onPickEyedropperColor?.(picked);
      }
      interactionRef.current = {
        active: true,
        kind: 'eyedropper-drag',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Paint Bucket / Fill Tool (Fill Entire Selection OR Flood-Fill by Color)
    if (activeTool === 'fill') {
      if (fillMode === 'selection') {
        onFillSelection?.();
        return;
      }
      // Fill by Color: sample from composite (or active layer if non-empty) so user can fill directly on images or empty layers above images!
      const sampleSource =
        activeLayer && activeLayer.type === 'raster' && compositeRef.current
          ? (() => {
              const tmp = createCanvas(page.width, page.height);
              const tCtx = tmp.getContext('2d');
              if (tCtx) {
                tCtx.save();
                tCtx.translate(activeLayer.x, activeLayer.y);
                tCtx.scale(activeLayer.scaleX, activeLayer.scaleY);
                tCtx.drawImage(activeLayer.canvas, 0, 0);
                tCtx.restore();
              }
              // Check if active layer has pixels at clicked point; if completely transparent, sample composite image so filling on a new layer above a photo works effortlessly!
              const px = clamp(Math.floor(x), 0, Math.max(0, page.width - 1));
              const py = clamp(Math.floor(y), 0, Math.max(0, page.height - 1));
              const alphaAtClick = tCtx ? tCtx.getImageData(px, py, 1, 1).data[3] : 0;
              return alphaAtClick > 0 ? tmp : compositeRef.current;
            })()
          : compositeRef.current;
      if (sampleSource) {
        onFloodFillAtPoint?.(x, y, sampleSource);
      }
      return;
    }

    // Magic Wand (Select by Color)
    if (activeTool === 'magic-wand') {
      const sampleSource =
        activeLayer && activeLayer.type === 'raster'
          ? (() => {
              const tmp = createCanvas(page.width, page.height);
              const tCtx = tmp.getContext('2d');
              if (tCtx) {
                tCtx.save();
                tCtx.translate(activeLayer.x, activeLayer.y);
                tCtx.scale(activeLayer.scaleX, activeLayer.scaleY);
                tCtx.drawImage(activeLayer.canvas, 0, 0);
                tCtx.restore();
              }
              return tmp;
            })()
          : compositeRef.current;

      if (!sampleSource) return;
      const wandMask = createMagicWandMask(
        sampleSource,
        x,
        y,
        tolerance,
        wandContiguous
      );
      const next = combineSelectionMasks(
        selectionMask,
        wandMask,
        mode,
        page.width,
        page.height
      );
      onSetSelectionMask(next, true);
      return;
    }

    // Crop by Color
    if (activeTool === 'crop-color') {
      if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) return;
      const tmp = createCanvas(page.width, page.height);
      const tCtx = tmp.getContext('2d');
      if (!tCtx) return;
      tCtx.drawImage(activeLayer.canvas, activeLayer.x, activeLayer.y);
      const px = tCtx.getImageData(
        clamp(Math.floor(x), 0, page.width - 1),
        clamp(Math.floor(y), 0, page.height - 1),
        1,
        1
      ).data;
      if (px[3] < 8) return;
      const cropped = cropByColorOnCanvas(
        activeLayer.canvas,
        [px[0], px[1], px[2]],
        tolerance,
        cropByColorKeepMatched
      );
      onReplaceActiveRasterCanvas(cropped, 'Crop by Color');
      return;
    }

    // Select by Brush
    if (activeTool === 'select-brush') {
      const selCanvas = selectionMask
        ? (() => {
            const c = createCanvas(page.width, page.height);
            c.getContext('2d')?.drawImage(selectionMask, 0, 0);
            return c;
          })()
        : createCanvas(page.width, page.height);

      const paintMode = mode === 'subtract' ? 'select-sub' : 'select-add';
      drawBrushSegment(selCanvas, x, y, x, y, brush, '#ffffff', 0, paintMode);
      onSetSelectionMask(selCanvas);

      interactionRef.current = {
        active: true,
        kind: 'select-brush',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        tempSelCanvas: selCanvas,
        effectiveMode: mode,
      };
      return;
    }

    // Freehand Lasso
    if (activeTool === 'lasso') {
      setLassoPoints([{ x, y }]);
      interactionRef.current = {
        active: true,
        kind: 'lasso',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Polygonal Selection (حسب رسم مضلع)
    if (activeTool === 'select-polygon') {
      if (
        polygonSelectPoints.length >= 3 &&
        Math.hypot(x - polygonSelectPoints[0].x, y - polygonSelectPoints[0].y) < 14
      ) {
        onFinalizePolygonSelect();
      } else {
        onChangePolygonSelectPoints((prev) => [...prev, { x, y }]);
      }
      return;
    }

    // Split-Line Selection (رسم خط فاصل يقسم الشكل إلى محدد وغير محدد)
    if (activeTool === 'select-split-line') {
      setSliceLine({ p1: { x, y }, p2: { x, y } });
      interactionRef.current = {
        active: true,
        kind: 'select-split-line',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Rectangle / Circle Selection
    if (activeTool === 'select-rect' || activeTool === 'select-circle') {
      setDragShape({ x0: x, y0: y, x1: x, y1: y });
      interactionRef.current = {
        active: true,
        kind: activeTool,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Vector Bezier Pen Selection (click to place anchor, drag to pull curve/tilt handles!)
    if (activeTool === 'pen-bezier') {
      const newPt: BezierPoint = {
        x,
        y,
        inX: x,
        inY: y,
        outX: x,
        outY: y,
      };
      onChangeBezierPoints((prev) => [...prev, newPt]);
      interactionRef.current = {
        active: true,
        kind: 'pen-drag-handle',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Vector Pen Drawing, Cross-Shape Point Join/Merge & Post-Drawing Corner/Angle Editor
    if (activeTool === 'vector-pen') {
      const pullActive = Boolean(dupChordArmed || vectorPen.pullMode);
      const editCorners = Boolean(vectorPen.editCornersMode);

      // 0. Cross-Shape Point Join / Merge Selection Mode: pick Point 1 & Point 2 on same or different shapes!
      if (vectorPen.joinPointsMode && onChangeJoinPointSelection) {
        const hitR = 14 / zoom;
        let bestRef: VectorPointRef | null = null;
        let bestDist = hitR;

        // Check live vectorPenPoints
        for (let i = 0; i < vectorPenPoints.length; i++) {
          const d = Math.hypot(x - vectorPenPoints[i].x, y - vectorPenPoints[i].y);
          if (d <= bestDist) {
            bestDist = d;
            bestRef = { source: 'live', pointIdx: i };
          }
        }

        // Check all other visible committed vector layers on this page
        for (const l of page.layers) {
          if (
            l.type !== 'raster' ||
            !l.visible ||
            l.id === editingVectorLayerId ||
            !l.vectorStrokeMeta?.bezierPoints ||
            l.vectorStrokeMeta.bezierPoints.length < 2
          ) {
            continue;
          }
          const sx = l.scaleX || 1;
          const sy = l.scaleY || 1;
          const ox = l.x || 0;
          const oy = l.y || 0;
          const pts = l.vectorStrokeMeta.bezierPoints;
          for (let i = 0; i < pts.length; i++) {
            const wx = ox + pts[i].x * sx;
            const wy = oy + pts[i].y * sy;
            const d = Math.hypot(x - wx, y - wy);
            if (d <= bestDist) {
              bestDist = d;
              bestRef = { source: 'layer', layerId: l.id, pointIdx: i };
            }
          }
        }

        if (bestRef) {
          const picked = bestRef;
          onChangeJoinPointSelection((prev) => {
            const isSameRef = (a: VectorPointRef, b: VectorPointRef) =>
              a.source === b.source && a.layerId === b.layerId && a.pointIdx === b.pointIdx;
            const existingIdx = prev.findIndex((item) => isSameRef(item, picked));
            if (existingIdx !== -1) {
              return prev.filter((_, idx) => idx !== existingIdx);
            }
            if (prev.length >= 2) {
              return [picked];
            }
            return [...prev, picked];
          });
        }
        return;
      }

      if (pullActive && vectorPenPoints.length > 0) {
        // Pull Mode (Ctrl+D): grab nearest anchor (or last anchor) and bend its Bezier handles smoothly!
        let targetIdx = vectorPenPoints.length - 1;
        let bestDist = Infinity;
        for (let i = 0; i < vectorPenPoints.length; i++) {
          const d = Math.hypot(x - vectorPenPoints[i].x, y - vectorPenPoints[i].y);
          if (d < bestDist) {
            bestDist = d;
            targetIdx = i;
          }
        }
        if (bestDist > 90 / zoom) {
          targetIdx = vectorPenPoints.length - 1;
        }
        onSelectVectorPointIdx?.(targetIdx);
        onChangeVectorPenPoints((prev) => {
          if (targetIdx < 0 || targetIdx >= prev.length) return prev;
          const next = [...prev];
          const pt = next[targetIdx];
          const dx = x - pt.x;
          const dy = y - pt.y;
          next[targetIdx] = {
            ...pt,
            outX: pt.x + dx,
            outY: pt.y + dy,
            inX: pt.x - dx,
            inY: pt.y - dy,
          };
          return next;
        });
        interactionRef.current = {
          active: true,
          kind: 'vector-pen-pull-node',
          activeNodeIdx: targetIdx,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          strokeDistance: 0,
          origLayerX: 0,
          origLayerY: 0,
          origScaleX: 1,
          origScaleY: 1,
          origMaskW: 0,
          origMaskH: 0,
          axisLock: 'none',
          effectiveMode: mode,
        };
        return;
      }

      // 1. Check hit on any existing Bezier handle (in/out) so angles & curves can ALWAYS be edited directly!
      const handleHitR = 11 / zoom;
      for (let i = 0; i < vectorPenPoints.length; i++) {
        const pt = vectorPenPoints[i];
        const hasOut = Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 1.5;
        const hasIn = Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 1.5;
        if (hasOut && Math.hypot(x - pt.outX, y - pt.outY) <= handleHitR) {
          onSelectVectorPointIdx?.(i);
          interactionRef.current = {
            active: true,
            kind: 'vector-pen-move-handle-out',
            activeNodeIdx: i,
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            strokeDistance: 0,
            origLayerX: 0,
            origLayerY: 0,
            origScaleX: 1,
            origScaleY: 1,
            origMaskW: 0,
            origMaskH: 0,
            axisLock: 'none',
            effectiveMode: mode,
          };
          return;
        }
        if (hasIn && Math.hypot(x - pt.inX, y - pt.inY) <= handleHitR) {
          onSelectVectorPointIdx?.(i);
          interactionRef.current = {
            active: true,
            kind: 'vector-pen-move-handle-in',
            activeNodeIdx: i,
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            strokeDistance: 0,
            origLayerX: 0,
            origLayerY: 0,
            origScaleX: 1,
            origScaleY: 1,
            origMaskW: 0,
            origMaskH: 0,
            axisLock: 'none',
            effectiveMode: mode,
          };
          return;
        }
      }

      // 2. Check hit on any existing corner anchor vertex
      const nodeHitR = 13 / zoom;
      let hitNodeIdx = -1;
      for (let i = 0; i < vectorPenPoints.length; i++) {
        if (Math.hypot(x - vectorPenPoints[i].x, y - vectorPenPoints[i].y) <= nodeHitR) {
          hitNodeIdx = i;
          break;
        }
      }

      if (hitNodeIdx !== -1) {
        // Clicking first point while drawing (>=3 pts, open path) closes shape & switches straight into Corner Edit mode!
        if (!editCorners && !vectorPen.closed && hitNodeIdx === 0 && vectorPenPoints.length >= 3) {
          onChangeVectorPen({ closed: true, editCornersMode: true });
          onSelectVectorPointIdx?.(0);
          interactionRef.current = {
            active: true,
            kind: 'vector-pen-move-node',
            activeNodeIdx: 0,
            startX: x,
            startY: y,
            lastX: x,
            lastY: y,
            strokeDistance: 0,
            origLayerX: 0,
            origLayerY: 0,
            origScaleX: 1,
            origScaleY: 1,
            origMaskW: 0,
            origMaskH: 0,
            axisLock: 'none',
            effectiveMode: mode,
          };
          return;
        }

        // Double-click on a corner toggles between Sharp corner and Smooth Bezier curve!
        const now = Date.now();
        const isDblClick =
          lastCornerClickRef.current.idx === hitNodeIdx &&
          now - lastCornerClickRef.current.ts < 340;
        lastCornerClickRef.current = { idx: hitNodeIdx, ts: now };
        onSelectVectorPointIdx?.(hitNodeIdx);

        if (isDblClick) {
          onChangeVectorPenPoints((prev) => {
            if (hitNodeIdx < 0 || hitNodeIdx >= prev.length) return prev;
            const next = [...prev];
            const pt = next[hitNodeIdx];
            const isCurved =
              Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 2 ||
              Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 2;
            if (isCurved) {
              // Convert back to crisp corner vertex
              next[hitNodeIdx] = { ...pt, inX: pt.x, inY: pt.y, outX: pt.x, outY: pt.y };
            } else {
              // Auto-compute smooth symmetric tangent handles from neighbors
              const n = prev.length;
              const prevPt = prev[(hitNodeIdx - 1 + n) % n];
              const nextPt = prev[(hitNodeIdx + 1) % n];
              const tx = (nextPt.x - prevPt.x) * 0.22;
              const ty = (nextPt.y - prevPt.y) * 0.22;
              next[hitNodeIdx] = {
                ...pt,
                inX: pt.x - tx,
                inY: pt.y - ty,
                outX: pt.x + tx,
                outY: pt.y + ty,
              };
            }
            return next;
          });
          return;
        }

        // Grab & move this corner vertex smoothly!
        interactionRef.current = {
          active: true,
          kind: 'vector-pen-move-node',
          activeNodeIdx: hitNodeIdx,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          strokeDistance: 0,
          origLayerX: 0,
          origLayerY: 0,
          origScaleX: 1,
          origScaleY: 1,
          origMaskW: 0,
          origMaskH: 0,
          axisLock: 'none',
          effectiveMode: mode,
        };
        return;
      }

      // 3. In Edit Corners Mode: clicking near any edge inserts a new corner vertex on that segment!
      if (editCorners && vectorPenPoints.length >= 2) {
        const segCount = vectorPen.closed ? vectorPenPoints.length : vectorPenPoints.length - 1;
        let bestSeg = -1;
        let bestDist = 10 / zoom;
        let insertPt = { x, y };
        for (let s = 0; s < segCount; s++) {
          const p0 = vectorPenPoints[s];
          const p1 = vectorPenPoints[(s + 1) % vectorPenPoints.length];
          const vx = p1.x - p0.x;
          const vy = p1.y - p0.y;
          const lenSq = vx * vx + vy * vy;
          if (lenSq < 1) continue;
          const t = clamp(((x - p0.x) * vx + (y - p0.y) * vy) / lenSq, 0.08, 0.92);
          const projX = p0.x + t * vx;
          const projY = p0.y + t * vy;
          const dist = Math.hypot(x - projX, y - projY);
          if (dist < bestDist) {
            bestDist = dist;
            bestSeg = s;
            insertPt = { x: projX, y: projY };
          }
        }
        if (bestSeg !== -1) {
          const insertIdx = bestSeg + 1;
          const inserted: BezierPoint = {
            x: insertPt.x,
            y: insertPt.y,
            inX: insertPt.x,
            inY: insertPt.y,
            outX: insertPt.x,
            outY: insertPt.y,
          };
          onChangeVectorPenPoints((prev) => {
            const next = [...prev];
            next.splice(insertIdx, 0, inserted);
            return next;
          });
          onSelectVectorPointIdx?.(insertIdx);
          interactionRef.current = {
            active: true,
            kind: 'vector-pen-move-node',
            activeNodeIdx: insertIdx,
            startX: insertPt.x,
            startY: insertPt.y,
            lastX: insertPt.x,
            lastY: insertPt.y,
            strokeDistance: 0,
            origLayerX: 0,
            origLayerY: 0,
            origScaleX: 1,
            origScaleY: 1,
            origMaskW: 0,
            origMaskH: 0,
            axisLock: 'none',
            effectiveMode: mode,
          };
          return;
        }
        // Clicked empty space in Edit Corners mode -> deselect corner without adding unwanted point
        onSelectVectorPointIdx?.(null);
        return;
      }

      // 4. Normal Drawing Mode: Place new anchor point (click for corner, or drag immediately to pull curve handles)
      const newPt: BezierPoint = {
        x,
        y,
        inX: x,
        inY: y,
        outX: x,
        outY: y,
      };
      const newIdx = vectorPenPoints.length;
      onChangeVectorPenPoints((prev) => [...prev, newPt]);
      onSelectVectorPointIdx?.(newIdx);
      interactionRef.current = {
        active: true,
        kind: 'vector-pen-drag-handle',
        activeNodeIdx: newIdx,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Rectangular Crop
    if (activeTool === 'crop-rect') {
      onChangePendingCropRect({ x, y, width: 1, height: 1 });
      interactionRef.current = {
        active: true,
        kind: 'crop-rect',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Line Slice Mode (Ctrl + ArrowUp)
    if (activeTool === 'slice-line') {
      setSliceLine({ p1: { x, y }, p2: { x, y } });
      interactionRef.current = {
        active: true,
        kind: 'slice-line',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Polygon Slice Mode (Ctrl + ArrowDown)
    if (activeTool === 'slice-polygon') {
      // Double-clicking near first point closes & slices
      if (
        polygonSlicePoints.length >= 3 &&
        Math.hypot(x - polygonSlicePoints[0].x, y - polygonSlicePoints[0].y) < 14
      ) {
        onFinalizePolygonSlice();
      } else {
        onChangePolygonSlicePoints((prev) => [...prev, { x, y }]);
      }
      return;
    }

    // Gradient Tool: drag start -> end vector on canvas to apply any of the 6 gradient modes
    if (activeTool === 'gradient') {
      setGradLine({ p1: { x, y }, p2: { x, y } });
      interactionRef.current = {
        active: true,
        kind: 'gradient-drag',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Clone Stamp Brush (Alt+Click or pickSourceMode or first tap sets source anchor; drag stamps with Flip H/V & Rotation!)
    if (activeTool === 'clone-stamp') {
      if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) return;
      if (e.altKey || cloneSettings.pickSourceMode || !cloneSettings.sourcePoint) {
        onChangeCloneSettings({ sourcePoint: { x, y }, pickSourceMode: false });
        setCloneLiveSource({ x, y });
        onCommitLayerMutation(`تم تحديد نقطة مصدر النسخ (${Math.round(x)}, ${Math.round(y)})`);
        return;
      }

      const lx = (x - activeLayer.x) / activeLayer.scaleX;
      const ly = (y - activeLayer.y) / activeLayer.scaleY;
      const srcLx = (cloneSettings.sourcePoint.x - activeLayer.x) / activeLayer.scaleX;
      const srcLy = (cloneSettings.sourcePoint.y - activeLayer.y) / activeLayer.scaleY;
      const snap = cloneCanvas(activeLayer.canvas);
      cloneSnapshotRef.current = {
        canvas: snap,
        sourceAnchorLocal: { x: srcLx, y: srcLy },
        destAnchorLocal: { x: lx, y: ly },
      };

      const { lastSource } = drawCloneStampSegment(
        activeLayer.canvas,
        snap,
        { x: lx, y: ly },
        { x: lx, y: ly },
        { x: srcLx, y: srcLy },
        { x: lx, y: ly },
        brush,
        cloneSettings,
        selectionMask,
        activeLayer.x,
        activeLayer.y
      );
      setCloneLiveSource({
        x: activeLayer.x + lastSource.x * activeLayer.scaleX,
        y: activeLayer.y + lastSource.y * activeLayer.scaleY,
      });
      if (compositeRef.current) {
        renderComposite(compositeRef.current, page.layers, page.width, page.height);
      }

      interactionRef.current = {
        active: true,
        kind: 'brush',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Pattern Brush (freehand image-along-curve painting with live rotation & curve bending)
    if (activeTool === 'pattern-brush') {
      if (!patternBrush?.imageDataUrl) return;
      let targetLayer: RasterLayer | null =
        activeLayer && activeLayer.type === 'raster' && !activeLayer.locked
          ? activeLayer
          : null;
      if (!targetLayer && onEnsureDrawableLayer) {
        targetLayer = onEnsureDrawableLayer();
      }
      if (!targetLayer) return;
      activeStrokeLayerRef.current = targetLayer;
      patternBeforeCanvasRef.current = cloneCanvas(targetLayer.canvas);

      const lx = (x - targetLayer.x) / targetLayer.scaleX;
      const ly = (y - targetLayer.y) / targetLayer.scaleY;
      patternStrokePointsRef.current = [{ x: lx, y: ly }];

      const tileImg = getCachedPatternImage(patternBrush.imageDataUrl);
      if (tileImg) {
        const ctx = targetLayer.canvas.getContext('2d');
        if (ctx) {
          const avgScale = Math.max(
            0.05,
            (Math.abs(targetLayer.scaleX) + Math.abs(targetLayer.scaleY)) / 2
          );
          renderPatternAlongPolyline(
            ctx,
            tileImg,
            [
              { x: lx - 0.5, y: ly },
              { x: lx + 0.5, y: ly },
            ],
            { ...patternBrush, size: patternBrush.size / avgScale },
            false
          );
          if (compositeRef.current) {
            const layersToDraw = page.layers.some((l) => l.id === targetLayer!.id)
              ? page.layers
              : [...page.layers, targetLayer];
            renderComposite(compositeRef.current, layersToDraw, page.width, page.height);
          }
        }
      }

      interactionRef.current = {
        active: true,
        kind: 'pattern-brush',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
      return;
    }

    // Brush / Eraser / Restore / Smart Healing Hide Brush (Auto-creates drawable layer if current layer is Effect or locked!)
    if (
      activeTool === 'brush' ||
      activeTool === 'eraser' ||
      activeTool === 'restore' ||
      activeTool === 'healing-brush'
    ) {
      let targetLayer: RasterLayer | null =
        activeLayer && activeLayer.type === 'raster' && !activeLayer.locked
          ? activeLayer
          : null;
      if (!targetLayer && activeTool === 'brush' && onEnsureDrawableLayer) {
        targetLayer = onEnsureDrawableLayer();
      }
      if (!targetLayer) return;
      activeStrokeLayerRef.current = targetLayer;

      const lx = (x - targetLayer.x) / targetLayer.scaleX;
      const ly = (y - targetLayer.y) / targetLayer.scaleY;

      brushStrokePointsRef.current =
        activeTool === 'brush' && !targetLayer.editMaskMode ? [{ x: lx, y: ly }] : [];

      applyRasterStroke(targetLayer, lx, ly, lx, ly, 0);
      if (compositeRef.current) {
        const layersToDraw = page.layers.some((l) => l.id === targetLayer!.id)
          ? page.layers
          : [...page.layers, targetLayer];
        renderComposite(compositeRef.current, layersToDraw, page.width, page.height);
      }

      interactionRef.current = {
        active: true,
        kind: 'brush',
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        strokeDistance: 0,
        origLayerX: 0,
        origLayerY: 0,
        origScaleX: 1,
        origScaleY: 1,
        origMaskW: 0,
        origMaskH: 0,
        axisLock: 'none',
        effectiveMode: mode,
      };
    }
  };

  const applyRasterStroke = (
    layer: RasterLayer,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    progress: number
  ) => {
    if (layer.editMaskMode && layer.maskCanvas) {
      // Paint directly onto non-destructive layer mask
      const maskMode = activeTool === 'eraser' ? 'erase' : 'select-add';
      drawBrushSegment(layer.maskCanvas, x0, y0, x1, y1, brush, '#ffffff', progress, maskMode);
      return;
    }

    // Translate selectionMask into layer space if present
    let localSel: HTMLCanvasElement | null = null;
    if (selectionMask) {
      localSel = createCanvas(layer.canvas.width, layer.canvas.height);
      const ctx = localSel.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(1 / layer.scaleX, 1 / layer.scaleY);
        ctx.translate(-layer.x, -layer.y);
        ctx.drawImage(selectionMask, 0, 0);
        ctx.restore();
      }
    }

    if (activeTool === 'healing-brush') {
      drawHealingBrushSegment(
        layer.canvas,
        { x: x0, y: y0 },
        { x: x1, y: y1 },
        brush,
        selectionMask,
        layer.x,
        layer.y
      );
    } else if (activeTool === 'clone-stamp' && cloneSnapshotRef.current) {
      const { canvas: snap, sourceAnchorLocal, destAnchorLocal } = cloneSnapshotRef.current;
      const { lastSource } = drawCloneStampSegment(
        layer.canvas,
        snap,
        { x: x0, y: y0 },
        { x: x1, y: y1 },
        sourceAnchorLocal,
        destAnchorLocal,
        brush,
        cloneSettings,
        selectionMask,
        layer.x,
        layer.y
      );
      setCloneLiveSource({
        x: layer.x + lastSource.x * layer.scaleX,
        y: layer.y + lastSource.y * layer.scaleY,
      });
    } else if (activeTool === 'restore') {
      drawRestoreBrushSegment(
        layer.canvas,
        layer.originalCanvas,
        x0,
        y0,
        x1,
        y1,
        brush,
        progress,
        localSel
      );
    } else if (activeTool === 'eraser') {
      drawBrushSegment(
        layer.canvas,
        x0,
        y0,
        x1,
        y1,
        brush,
        '#ffffff',
        progress,
        'erase',
        null,
        localSel
      );
    } else {
      drawBrushSegment(
        layer.canvas,
        x0,
        y0,
        x1,
        y1,
        brush,
        activeColorHex,
        progress,
        'paint',
        null,
        localSel
      );
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = interactionRef.current;
    if (
      st.active &&
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    const { x, y } = pointerCanvasCoords(e);
    setCursorPos({ x, y });

    if (activeTool === 'eyedropper') {
      const hoverHex = sampleCompositePixelHex(compositeRef.current, x, y);
      setEyedropperPreviewHex(hoverHex);
    }

    if (!st.active) return;

    if (st.kind === 'eyedropper-drag') {
      const picked = sampleCompositePixelHex(compositeRef.current, x, y);
      if (picked) {
        setEyedropperPreviewHex(picked);
        onPickEyedropperColor?.(picked);
      }
      return;
    }

    const shift = e.shiftKey || virtualShiftRef.current;

    // 1. Move Layer with Shift Axis Lock + Smart Magnetic Snapping
    if (st.kind === 'move-layer' && activeLayer) {
      let dx = x - st.startX;
      let dy = y - st.startY;

      // Shift + Move locks strictly to vertical (locks X) or horizontal (locks Y)
      if (shift) {
        if (st.axisLock === 'none' && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
          st.axisLock = Math.abs(dx) >= Math.abs(dy) ? 'y' : 'x';
        }
        if (st.axisLock === 'x') dx = 0; // vertical movement, lock X
        if (st.axisLock === 'y') dy = 0; // horizontal movement, lock Y
      } else {
        st.axisLock = 'none';
      }

      let nextX = st.origLayerX + dx;
      let nextY = st.origLayerY + dy;

      // Smart Magnetic Snapping to canvas center & nearest objects
      const activeGuides: SnapGuide[] = [];
      if (snapEnabled && activeBox) {
        const threshold = 9;
        const deltaX = nextX - activeLayer.x;
        const deltaY = nextY - activeLayer.y;
        const candLeft = activeBox.x + deltaX;
        const candCenterX = candLeft + activeBox.width / 2;
        const candRight = candLeft + activeBox.width;
        const candTop = activeBox.y + deltaY;
        const candCenterY = candTop + activeBox.height / 2;
        const candBottom = candTop + activeBox.height;

        const vTargets: number[] = [0, page.width / 2, page.width];
        const hTargets: number[] = [0, page.height / 2, page.height];

        for (const other of page.layers) {
          if (other.id === activeLayer.id || !other.visible) continue;
          const ob = getLayerBox(other);
          if (!ob) continue;
          vTargets.push(ob.x, ob.x + ob.width / 2, ob.x + ob.width);
          hTargets.push(ob.y, ob.y + ob.height / 2, ob.y + ob.height);
        }

        // Find nearest vertical snap
        if (st.axisLock !== 'x') {
          let bestSnapDx = 0;
          let bestDist = threshold;
          let snappedPos: number | null = null;
          for (const target of vTargets) {
            for (const cand of [candLeft, candCenterX, candRight]) {
              const d = Math.abs(target - cand);
              if (d < bestDist) {
                bestDist = d;
                bestSnapDx = target - cand;
                snappedPos = target;
              }
            }
          }
          if (snappedPos !== null) {
            nextX += bestSnapDx;
            activeGuides.push({ orientation: 'vertical', position: snappedPos });
          }
        }

        // Find nearest horizontal snap
        if (st.axisLock !== 'y') {
          let bestSnapDy = 0;
          let bestDist = threshold;
          let snappedPos: number | null = null;
          for (const target of hTargets) {
            for (const cand of [candTop, candCenterY, candBottom]) {
              const d = Math.abs(target - cand);
              if (d < bestDist) {
                bestDist = d;
                bestSnapDy = target - cand;
                snappedPos = target;
              }
            }
          }
          if (snappedPos !== null) {
            nextY += bestSnapDy;
            activeGuides.push({ orientation: 'horizontal', position: snappedPos });
          }
        }
      }

      setSnapGuides(activeGuides);
      onUpdateLayerTransform(activeLayer.id, {
        x: Math.round(nextX),
        y: Math.round(nextY),
      });
      return;
    }

    // 2. Resize Active Layer Handle (with Shift Aspect Ratio Lock!)
    if (st.kind === 'resize-layer' && activeLayer && activeBox) {
      const dx = x - st.startX;
      const dy = y - st.startY;
      const signX = st.resizeHandle === 'nw' || st.resizeHandle === 'sw' ? -1 : 1;
      const signY = st.resizeHandle === 'nw' || st.resizeHandle === 'ne' ? -1 : 1;

      if (activeLayer.type === 'effect' && activeLayer.mask.shape !== 'custom-selection') {
        let newW = Math.max(30, st.origMaskW + dx * signX);
        let newH = Math.max(30, st.origMaskH + dy * signY);
        if (shift) {
          const aspect = st.origMaskW / Math.max(1, st.origMaskH);
          if (Math.abs(dx) > Math.abs(dy)) {
            newH = newW / aspect;
          } else {
            newW = newH * aspect;
          }
        }
        onUpdateEffectBounds(activeLayer.id, {
          width: Math.round(newW),
          height: Math.round(newH),
        });
      } else {
        const baseW = Math.max(20, activeBox.width / Math.max(0.05, activeLayer.scaleX));
        const baseH = Math.max(20, activeBox.height / Math.max(0.05, activeLayer.scaleY));
        let nextSX = clamp(st.origScaleX + (dx * signX) / baseW, 0.1, 4);
        let nextSY = clamp(st.origScaleY + (dy * signY) / baseH, 0.1, 4);
        if (shift) {
          const ratio = st.origScaleX / Math.max(0.01, st.origScaleY);
          const uniform = Math.max(nextSX, nextSY * ratio);
          nextSX = uniform;
          nextSY = uniform / ratio;
        }
        onUpdateLayerTransform(activeLayer.id, {
          scaleX: +nextSX.toFixed(3),
          scaleY: +nextSY.toFixed(3),
        });
      }
      return;
    }

    // 3. Brush / Eraser / Restore
    const strokeTarget =
      activeStrokeLayerRef.current ??
      (activeLayer && activeLayer.type === 'raster' ? activeLayer : null);
    if (st.kind === 'brush' && strokeTarget) {
      // مُثبِّت الخط: التطعجات (رجفة اليد) تقل للنصف، والزوايا الحادة تبقى كما رُسمت
      const stab = brushStabRef.current;
      if (stab.key !== st.startX * 100003 + st.startY) {
        stab.key = st.startX * 100003 + st.startY;
        stab.sx = st.startX;
        stab.sy = st.startY;
        stab.ax = st.startX;
        stab.ay = st.startY;
        stab.dx = 0;
        stab.dy = 0;
      }
      const mvx = x - stab.ax;
      const mvy = y - stab.ay;
      const mvLen = Math.hypot(mvx, mvy);
      if (mvLen >= 6) {
        const ux = mvx / mvLen;
        const uy = mvy / mvLen;
        const hasDir = stab.dx !== 0 || stab.dy !== 0;
        // زاوية: انعطاف أكثر من 60° على مسافة واضحة → لا تنعيم عند الرأس
        if (hasDir && ux * stab.dx + uy * stab.dy < 0.5) {
          stab.sx = x;
          stab.sy = y;
        }
        stab.dx = hasDir ? stab.dx * 0.5 + ux * 0.5 : ux;
        stab.dy = hasDir ? stab.dy * 0.5 + uy * 0.5 : uy;
        const dl = Math.hypot(stab.dx, stab.dy) || 1;
        stab.dx /= dl;
        stab.dy /= dl;
        stab.ax = x;
        stab.ay = y;
      }
      stab.sx += (x - stab.sx) * 0.35;
      stab.sy += (y - stab.sy) * 0.35;
      const bx = stab.sx + (x - stab.sx) * 0.5;
      const by = stab.sy + (y - stab.sy) * 0.5;
      const segDist = Math.hypot(bx - st.lastX, by - st.lastY);
      st.strokeDistance += segDist;
      const progress = Math.min(1, st.strokeDistance / 320);
      const lx0 = (st.lastX - strokeTarget.x) / strokeTarget.scaleX;
      const ly0 = (st.lastY - strokeTarget.y) / strokeTarget.scaleY;
      const lx1 = (bx - strokeTarget.x) / strokeTarget.scaleX;
      const ly1 = (by - strokeTarget.y) / strokeTarget.scaleY;

      if (activeTool === 'brush' && !strokeTarget.editMaskMode) {
        const pts = brushStrokePointsRef.current;
        const prevPt = pts[pts.length - 1];
        if (!prevPt || Math.hypot(lx1 - prevPt.x, ly1 - prevPt.y) >= 2.5) {
          pts.push({ x: lx1, y: ly1 });
        }
      }

      applyRasterStroke(strokeTarget, lx0, ly0, lx1, ly1, progress);
      if (compositeRef.current) {
        const layersToDraw = page.layers.some((l) => l.id === strokeTarget.id)
          ? page.layers
          : [...page.layers, strokeTarget];
        renderComposite(compositeRef.current, layersToDraw, page.width, page.height);
      }
      st.lastX = bx;
      st.lastY = by;
      return;
    }

    // 3b. Pattern Brush live stroke (re-warps the image cleanly along the smoothed stroke path)
    if (st.kind === 'pattern-brush' && strokeTarget && patternBrush?.imageDataUrl) {
      const lx = (x - strokeTarget.x) / strokeTarget.scaleX;
      const ly = (y - strokeTarget.y) / strokeTarget.scaleY;
      const pts = patternStrokePointsRef.current;
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(lx - prev.x, ly - prev.y) >= 3) {
        pts.push({ x: lx, y: ly });
        const tileImg = getCachedPatternImage(patternBrush.imageDataUrl);
        if (tileImg && patternBeforeCanvasRef.current) {
          const ctx = strokeTarget.canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, strokeTarget.canvas.width, strokeTarget.canvas.height);
            ctx.drawImage(patternBeforeCanvasRef.current, 0, 0);
            const avgScale = Math.max(
              0.05,
              (Math.abs(strokeTarget.scaleX) + Math.abs(strokeTarget.scaleY)) / 2
            );
            renderPatternAlongPolyline(
              ctx,
              tileImg,
              pts,
              { ...patternBrush, size: patternBrush.size / avgScale },
              false
            );
          }
          if (compositeRef.current) {
            const layersToDraw = page.layers.some((l) => l.id === strokeTarget.id)
              ? page.layers
              : [...page.layers, strokeTarget];
            renderComposite(compositeRef.current, layersToDraw, page.width, page.height);
          }
        }
      }
      st.lastX = x;
      st.lastY = y;
      return;
    }

    // 4. Select by Brush
    if (st.kind === 'select-brush' && st.tempSelCanvas) {
      const paintMode = st.effectiveMode === 'subtract' ? 'select-sub' : 'select-add';
      drawBrushSegment(
        st.tempSelCanvas,
        st.lastX,
        st.lastY,
        x,
        y,
        brush,
        '#ffffff',
        0,
        paintMode
      );
      onSetSelectionMask(st.tempSelCanvas);
      st.lastX = x;
      st.lastY = y;
      return;
    }

    // 5. Freehand Lasso
    if (st.kind === 'lasso') {
      if (Math.hypot(x - st.lastX, y - st.lastY) > 3) {
        setLassoPoints((prev) => [...prev, { x, y }]);
        st.lastX = x;
        st.lastY = y;
      }
      return;
    }

    // 6. Rect / Circle Selection
    if (st.kind === 'select-rect' || st.kind === 'select-circle') {
      setDragShape({ x0: st.startX, y0: st.startY, x1: x, y1: y });
      return;
    }

    // 7. Bezier Vector Pen curve/tilt handles
    if (st.kind === 'pen-drag-handle') {
      onChangeBezierPoints((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const idx = next.length - 1;
        const pt = next[idx];
        const dx = x - pt.x;
        const dy = y - pt.y;
        next[idx] = {
          ...pt,
          outX: pt.x + dx,
          outY: pt.y + dy,
          inX: pt.x - dx,
          inY: pt.y - dy,
        };
        return next;
      });
      return;
    }

    // 7b. Vector Pen Drawing & Post-Drawing Corner/Handle Dragging
    if (st.kind === 'vector-pen-drag-handle' || st.kind === 'vector-pen-pull-node') {
      onChangeVectorPenPoints((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const idx =
          st.activeNodeIdx !== undefined && st.activeNodeIdx >= 0 && st.activeNodeIdx < next.length
            ? st.activeNodeIdx
            : next.length - 1;
        const pt = next[idx];
        const dx = x - pt.x;
        const dy = y - pt.y;
        // Require slight movement in normal click-to-place mode so sharp/rounded/bevel/scallop corners stay crisp!
        if (st.kind === 'vector-pen-drag-handle' && Math.hypot(dx, dy) < 5 / zoom) {
          return prev;
        }
        next[idx] = {
          ...pt,
          outX: pt.x + dx,
          outY: pt.y + dy,
          inX: pt.x - dx,
          inY: pt.y - dy,
        };
        return next;
      });
      return;
    }

    if (st.kind === 'vector-pen-move-node') {
      const idx = st.activeNodeIdx ?? -1;
      onChangeVectorPenPoints((prev) => {
        if (idx < 0 || idx >= prev.length) return prev;
        const next = [...prev];
        const pt = next[idx];
        const dx = x - pt.x;
        const dy = y - pt.y;
        next[idx] = {
          ...pt,
          x,
          y,
          inX: pt.inX + dx,
          inY: pt.inY + dy,
          outX: pt.outX + dx,
          outY: pt.outY + dy,
        };
        return next;
      });
      return;
    }

    if (st.kind === 'vector-pen-move-handle-out' || st.kind === 'vector-pen-move-handle-in') {
      const idx = st.activeNodeIdx ?? -1;
      const mirror = !e.altKey;
      onChangeVectorPenPoints((prev) => {
        if (idx < 0 || idx >= prev.length) return prev;
        const next = [...prev];
        const pt = next[idx];
        if (st.kind === 'vector-pen-move-handle-out') {
          const dx = x - pt.x;
          const dy = y - pt.y;
          next[idx] = {
            ...pt,
            outX: x,
            outY: y,
            ...(mirror ? { inX: pt.x - dx, inY: pt.y - dy } : {}),
          };
        } else {
          const dx = x - pt.x;
          const dy = y - pt.y;
          next[idx] = {
            ...pt,
            inX: x,
            inY: y,
            ...(mirror ? { outX: pt.x - dx, outY: pt.y - dy } : {}),
          };
        }
        return next;
      });
      return;
    }

    // 8. Rectangular Crop
    if (st.kind === 'crop-rect') {
      const rx = Math.min(st.startX, x);
      const ry = Math.min(st.startY, y);
      const rw = Math.abs(x - st.startX);
      const rh = Math.abs(y - st.startY);
      onChangePendingCropRect({
        x: clamp(Math.round(rx), 0, page.width - 10),
        y: clamp(Math.round(ry), 0, page.height - 10),
        width: Math.max(16, Math.round(rw)),
        height: Math.max(16, Math.round(rh)),
      });
      return;
    }

    // 9. Line Slice or Split-Line Selection preview (Hold Shift for crisp 0°/45°/90° straight line!)
    if (st.kind === 'slice-line' || st.kind === 'select-split-line') {
      let tx = x;
      let ty = y;
      if (shift) {
        const dx = x - st.startX;
        const dy = y - st.startY;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const snappedAngle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          tx = st.startX + Math.cos(snappedAngle) * dist;
          ty = st.startY + Math.sin(snappedAngle) * dist;
        }
      }
      setSliceLine({ p1: { x: st.startX, y: st.startY }, p2: { x: tx, y: ty } });
      return;
    }

    // 10. Gradient drag preview
    if (st.kind === 'gradient-drag') {
      setGradLine({ p1: { x: st.startX, y: st.startY }, p2: { x, y } });
    }
  };

  const handleCanvasPointerUp = (e?: React.PointerEvent<HTMLCanvasElement> | PointerEvent) => {
    const st = interactionRef.current;
    if (
      e &&
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    activePointerIdRef.current = null;
    if (!st.active) return;

    if (st.kind === 'vector-pen-move-node') {
      // If user dragged an endpoint of an open path (>= 3 pts) onto the opposite endpoint, snap-weld & auto-close into a filled shape!
      const movedIdx = st.activeNodeIdx ?? -1;
      if (
        !vectorPen.closed &&
        vectorPenPoints.length >= 3 &&
        (movedIdx === 0 || movedIdx === vectorPenPoints.length - 1)
      ) {
        const first = vectorPenPoints[0];
        const last = vectorPenPoints[vectorPenPoints.length - 1];
        if (Math.hypot(first.x - last.x, first.y - last.y) <= 13 / zoom) {
          const mx = (first.x + last.x) / 2;
          const my = (first.y + last.y) / 2;
          onChangeVectorPenPoints((prev) => {
            if (prev.length < 3) return prev;
            const weldedFirst: BezierPoint = {
              ...prev[0],
              x: mx,
              y: my,
              inX: mx + (prev[prev.length - 1].inX - prev[prev.length - 1].x),
              inY: my + (prev[prev.length - 1].inY - prev[prev.length - 1].y),
              outX: mx + (prev[0].outX - prev[0].x),
              outY: my + (prev[0].outY - prev[0].y),
            };
            return [weldedFirst, ...prev.slice(1, -1)];
          });
          onChangeVectorPen({ closed: true });
          onSelectVectorPointIdx?.(0);
        }
      }
    } else if (st.kind === 'move-layer' || st.kind === 'resize-layer') {
      setSnapGuides([]);
      onCommitLayerMutation('Transform Layer');
    } else if (st.kind === 'brush') {
      activeStrokeLayerRef.current = null;
      cloneSnapshotRef.current = null;
      if (cloneSettings.sourcePoint) {
        setCloneLiveSource(cloneSettings.sourcePoint);
      }
      if (activeTool === 'brush' && brushStrokePointsRef.current.length >= 2) {
        onCompleteBrushStroke?.([...brushStrokePointsRef.current]);
      }
      brushStrokePointsRef.current = [];
      onCommitLayerMutation(
        activeTool === 'healing-brush'
          ? 'Smart Hide / Healing Stroke'
          : activeTool === 'clone-stamp'
          ? 'Clone Stamp Stroke'
          : 'Brush Stroke'
      );
    } else if (st.kind === 'pattern-brush') {
      activeStrokeLayerRef.current = null;
      patternBeforeCanvasRef.current = null;
      patternStrokePointsRef.current = [];
      onCommitLayerMutation('فرشاة النمط');
    } else if (st.kind === 'lasso') {
      if (lassoPoints.length >= 3) {
        const polyMask = createPolygonSelectionMask(
          page.width,
          page.height,
          lassoPoints
        );
        const combined = combineSelectionMasks(
          selectionMask,
          polyMask,
          st.effectiveMode,
          page.width,
          page.height
        );
        onSetSelectionMask(combined, true);
      }
      setLassoPoints([]);
    } else if (st.kind === 'select-rect' && dragShape) {
      const rx = Math.min(dragShape.x0, dragShape.x1);
      const ry = Math.min(dragShape.y0, dragShape.y1);
      const rw = Math.abs(dragShape.x1 - dragShape.x0);
      const rh = Math.abs(dragShape.y1 - dragShape.y0);
      if (rw > 2 && rh > 2) {
        const rectMask = createRectSelectionMask(
          page.width,
          page.height,
          rx,
          ry,
          rw,
          rh,
          rectCornerRadius
        );
        onSetSelectionMask(
          combineSelectionMasks(
            selectionMask,
            rectMask,
            st.effectiveMode,
            page.width,
            page.height
          ),
          true
        );
      }
      setDragShape(null);
    } else if (st.kind === 'select-circle' && dragShape) {
      const cx = (dragShape.x0 + dragShape.x1) / 2;
      const cy = (dragShape.y0 + dragShape.y1) / 2;
      const rx = Math.abs(dragShape.x1 - dragShape.x0) / 2;
      const ry = Math.abs(dragShape.y1 - dragShape.y0) / 2;
      if (rx > 2 && ry > 2) {
        const ellMask = createEllipseSelectionMask(
          page.width,
          page.height,
          cx,
          cy,
          rx,
          ry
        );
        onSetSelectionMask(
          combineSelectionMasks(
            selectionMask,
            ellMask,
            st.effectiveMode,
            page.width,
            page.height
          ),
          true
        );
      }
      setDragShape(null);
    } else if (st.kind === 'select-split-line' && sliceLine) {
      if (
        Math.hypot(
          sliceLine.p2.x - sliceLine.p1.x,
          sliceLine.p2.y - sliceLine.p1.y
        ) > 10
      ) {
        const splitMask = createSplitLineSelectionMask(
          page.width,
          page.height,
          sliceLine.p1,
          sliceLine.p2
        );
        onSetSelectionMask(
          combineSelectionMasks(
            selectionMask,
            splitMask,
            st.effectiveMode,
            page.width,
            page.height
          ),
          true
        );
      }
      setSliceLine(null);
    } else if (st.kind === 'slice-line' && sliceLine) {
      if (
        Math.hypot(
          sliceLine.p2.x - sliceLine.p1.x,
          sliceLine.p2.y - sliceLine.p1.y
        ) > 12
      ) {
        onApplyLineSlice(sliceLine.p1, sliceLine.p2);
      }
      setSliceLine(null);
    } else if (st.kind === 'gradient-drag' && gradLine) {
      if (activeLayer && activeLayer.type === 'raster' && !activeLayer.locked) {
        const nextGrad: GradientConfig = {
          ...gradient,
          startX: clamp(gradLine.p1.x / page.width, 0, 1),
          startY: clamp(gradLine.p1.y / page.height, 0, 1),
          endX: clamp(gradLine.p2.x / page.width, 0, 1),
          endY: clamp(gradLine.p2.y / page.height, 0, 1),
        };
        onChangeGradient(nextGrad);
        const painted = applyGradientToCanvas(
          activeLayer.canvas,
          nextGrad,
          selectionMask,
          activeLayer.x,
          activeLayer.y
        );
        onReplaceActiveRasterCanvas(painted, `Applied ${gradient.mode} gradient`);
      }
      setGradLine(null);
    }

    st.active = false;
    st.kind = 'none';
    st.tempSelCanvas = undefined;
  };

  const startResizeHandle = (
    handle: 'nw' | 'ne' | 'sw' | 'se',
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (!activeLayer || activeLayer.locked) return;
    activePointerIdRef.current = e.pointerId;
    const { x, y } = pointerCanvasCoords(e);
    interactionRef.current = {
      active: true,
      kind: 'resize-layer',
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      strokeDistance: 0,
      origLayerX: activeLayer.x,
      origLayerY: activeLayer.y,
      origScaleX: activeLayer.scaleX,
      origScaleY: activeLayer.scaleY,
      origMaskW: activeLayer.type === 'effect' ? activeLayer.mask.width : 0,
      origMaskH: activeLayer.type === 'effect' ? activeLayer.mask.height : 0,
      resizeHandle: handle,
      axisLock: 'none',
      effectiveMode: selectionMode,
    };
  };

  // Global pointer move/up for resize handles started outside canvas element (pointerId-isolated for iPad multi-touch!)
  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      if (
        interactionRef.current.active &&
        interactionRef.current.kind === 'resize-layer' &&
        (activePointerIdRef.current === null || e.pointerId === activePointerIdRef.current)
      ) {
        handleCanvasPointerMove(e as unknown as React.PointerEvent<HTMLCanvasElement>);
      }
    };
    const onWinUp = (e: PointerEvent) => {
      if (
        interactionRef.current.active &&
        interactionRef.current.kind === 'resize-layer' &&
        (activePointerIdRef.current === null || e.pointerId === activePointerIdRef.current)
      ) {
        handleCanvasPointerUp(e);
      }
    };
    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
    };
  });

  // Build SVG preview path string for Bezier Pen
  const bezierPathD = (() => {
    if (bezierPoints.length === 0) return '';
    let d = `M ${bezierPoints[0].x} ${bezierPoints[0].y}`;
    for (let i = 1; i < bezierPoints.length; i++) {
      const prev = bezierPoints[i - 1];
      const curr = bezierPoints[i];
      d += ` C ${prev.outX} ${prev.outY}, ${curr.inX} ${curr.inY}, ${curr.x} ${curr.y}`;
    }
    return d;
  })();

  // Build SVG preview path string for Vector Pen Tool (supports Bezier curves + all 4 corner styles)
  const vectorPenPathD = buildVectorPenSvgPath(
    vectorPenPoints,
    vectorPen.closed,
    vectorPen.cornerStyle,
    vectorPen.cornerRadius
  );
  const vectorPenPullActive = Boolean(dupChordArmed || vectorPen.pullMode);

  // Collect all other visible committed vector layers when Point Join/Merge Mode is active
  const otherVectorLayersOverlay = (() => {
    if (activeTool !== 'vector-pen' || !vectorPen.joinPointsMode) return [];
    const list: { layerId: string; pathD: string; points: BezierPoint[] }[] = [];
    for (const l of page.layers) {
      if (
        l.type !== 'raster' ||
        !l.visible ||
        l.id === editingVectorLayerId ||
        !l.vectorStrokeMeta?.bezierPoints ||
        l.vectorStrokeMeta.bezierPoints.length < 2
      ) {
        continue;
      }
      const sx = l.scaleX || 1;
      const sy = l.scaleY || 1;
      const ox = l.x || 0;
      const oy = l.y || 0;
      const pts: BezierPoint[] = l.vectorStrokeMeta.bezierPoints.map((pt) => ({
        ...pt,
        x: ox + pt.x * sx,
        y: oy + pt.y * sy,
        inX: ox + pt.inX * sx,
        inY: oy + pt.inY * sy,
        outX: ox + pt.outX * sx,
        outY: oy + pt.outY * sy,
      }));
      const st = l.vectorStrokeMeta.vectorPenSettings;
      const pathD = buildVectorPenSvgPath(
        pts,
        Boolean(st?.closed),
        st?.cornerStyle ?? 'sharp',
        st?.cornerRadius ?? 0
      );
      list.push({ layerId: l.id, pathD, points: pts });
    }
    return list;
  })();

  const resolveJoinPointCoords = (ref: VectorPointRef): { x: number; y: number } | null => {
    if (ref.source === 'live') {
      const pt = vectorPenPoints[ref.pointIdx];
      return pt ? { x: pt.x, y: pt.y } : null;
    }
    const found = otherVectorLayersOverlay.find((item) => item.layerId === ref.layerId);
    const pt = found?.points[ref.pointIdx];
    return pt ? { x: pt.x, y: pt.y } : null;
  };

  const cursorClass = handMode
    ? 'cursor-grab active:cursor-grabbing'
    : activeTool === 'move'
      ? 'cursor-move'
      : activeTool === 'brush' ||
        activeTool === 'eraser' ||
        activeTool === 'restore' ||
        activeTool === 'select-brush'
      ? 'cursor-crosshair'
      : 'cursor-crosshair';

  return (
    <div
      ref={stageRef}
      onPointerDownCapture={handleStagePointerDownCapture}
      onPointerMoveCapture={handleStagePointerMoveCapture}
      onPointerUpCapture={handleStagePointerUpCapture}
      onPointerCancelCapture={handleStagePointerUpCapture}
      onPointerDown={handleStagePointerDown}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOverFile(true);
      }}
      onDragLeave={() => setIsDragOverFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOverFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
          onUploadImage(file);
        }
      }}
      className="flex-1 min-w-0 min-h-0 bg-[var(--studio-bg)] relative overflow-hidden flex flex-col items-center justify-center p-3 md:p-6 touch-none"
    >
      {/* مؤشر مكان الرسم المبتعد عن الإصبع (البنتول) */}
      {penAim && (
        <div
          className="pointer-events-none z-[60]"
          style={{ position: 'fixed', left: penAim.x - 10, top: penAim.y - 10, width: 20, height: 20 }}
        >
          <div className="absolute inset-0 rounded-full border-2 border-[#3B82F6] bg-[#3B82F6]/10" />
          <div className="absolute left-1/2 top-1/2 w-1 h-1 -ml-0.5 -mt-0.5 rounded-full bg-[#3B82F6]" />
        </div>
      )}
      {/* Minimal Left Pinky-Rest Anchor Pad (Icon-Only) */}
      <div
        data-pinky-pad="left"
        title="استناد يسار (⇄)"
        className={`absolute left-1 bottom-10 z-30 px-1.5 py-1.5 rounded-md border touch-none select-none cursor-grab flex items-center justify-center transition-colors ${
          pinkyNavState.active && pinkyNavState.side === 'left'
            ? 'bg-[var(--studio-accent)] border-white/40 text-white shadow'
            : 'bg-black/30 hover:bg-black/45 border-white/15 text-white/70'
        }`}
      >
        <span className="font-bold leading-none">⇄</span>
      </div>

      {/* Minimal Right Pinky-Rest Anchor Pad (Icon-Only) */}
      <div
        data-pinky-pad="right"
        title="استناد يمين (⇅🔍)"
        className={`absolute right-1 bottom-10 z-30 px-1.5 py-1.5 rounded-md border touch-none select-none cursor-grab flex items-center justify-center transition-colors ${
          pinkyNavState.active && pinkyNavState.side === 'right'
            ? 'bg-[var(--studio-accent)] border-white/40 text-white shadow'
            : 'bg-black/30 hover:bg-black/45 border-white/15 text-white/70'
        }`}
      >
        <span className="font-bold leading-none">⇅</span>
      </div>

      {/* Minimal Pan/Zoom Reset Pill (shown only while panned/zoomed) */}
      {(pinkyNavState.active || panOffset.x !== 0 || panOffset.y !== 0) && (
        <div
          dir="ltr"
          className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#141519]/90 border border-white/15 text-white shadow"
        >
          <span className="font-mono text-white/80">
            {pinkyNavState.side === 'left' ? '⇄ ' : pinkyNavState.side === 'right' ? '⇅ ' : ''}
            {Math.round(zoom * 100)}%
          </span>
          {(panOffset.x !== 0 || panOffset.y !== 0 || Math.abs(zoom - 1) > 0.02) && (
            <button
              type="button"
              onClick={() => {
                setPanOffset({ x: 0, y: 0 });
                setZoom(1);
              }}
              className="px-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
            >
              100%
            </button>
          )}
        </div>
      )}

      {/* Drag-and-drop file indicator */}
      {isDragOverFile && (
        <div className="absolute inset-4 z-40 rounded-xl border-2 border-dashed border-[#38bdf8] bg-[#0f172a]/70 flex items-center justify-center text-sm font-semibold text-white pointer-events-none">
          Drop image to add as a new layer
        </div>
      )}

      {/* Artboard Container (clean edge, hardware-accelerated pan transform) */}
      <div
        className="relative checkerboard-bg ring-1 ring-black/15 shrink-0"
        style={{
          width: `${Math.round(page.width * zoom)}px`,
          height: `${Math.round(page.height * zoom)}px`,
          transform: `translate3d(${Math.round(panOffset.x)}px, ${Math.round(panOffset.y)}px, 0)`,
          willChange: 'transform',
        }}
      >
        {/* Main Composite Canvas */}
        <canvas
          ref={compositeRef}
          width={page.width}
          height={page.height}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onPointerLeave={() => {
            setCursorPos(null);
            setEyedropperPreviewHex(null);
          }}
          className={`w-full h-full block touch-none ${cursorClass}`}
        />

        {/* Compact Floating Vector Corner-Edit & Point Join/Merge Bar */}
        {(vectorPenPoints.length > 0 || (activeTool === 'vector-pen' && vectorPen.joinPointsMode)) && (
          <div
            dir="rtl"
            data-preserve-size="true"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute -top-9 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--studio-surface)]/95 border border-[var(--studio-border)] shadow-lg backdrop-blur-xs whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() =>
                onChangeVectorPen({
                  editCornersMode: false,
                  pullMode: false,
                  joinPointsMode: false,
                })
              }
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                !vectorPen.editCornersMode && !vectorPen.joinPointsMode
                  ? 'bg-[var(--studio-accent)] text-white'
                  : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              رسم نقاط
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeVectorPen({
                  editCornersMode: true,
                  pullMode: false,
                  joinPointsMode: false,
                })
              }
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                vectorPen.editCornersMode && !vectorPen.joinPointsMode
                  ? 'bg-[var(--studio-accent)] text-white'
                  : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              تحرير الزوايا
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeJoinPointSelection?.([]);
                onChangeVectorPen({
                  joinPointsMode: !vectorPen.joinPointsMode,
                  editCornersMode: false,
                  pullMode: false,
                });
              }}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                vectorPen.joinPointsMode
                  ? 'bg-amber-500 text-black'
                  : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              دمج/توصيل ({joinPointSelection.length}/2)
            </button>
            {vectorPen.joinPointsMode &&
              joinPointSelection.length === 2 &&
              onExecuteJoinOrMergePoints && (
                <>
                  <button
                    type="button"
                    onClick={() => onExecuteJoinOrMergePoints('connect')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0084ff] hover:bg-[#0070dd] text-white cursor-pointer"
                  >
                    توصيل بخط
                  </button>
                  <button
                    type="button"
                    onClick={() => onExecuteJoinOrMergePoints('merge')}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                  >
                    دمج النقطتين
                  </button>
                </>
              )}
            {vectorPenPoints.length >= 2 && onCommitVectorPen && (
              <button
                type="button"
                onClick={onCommitVectorPen}
                className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                {editingVectorLayerId ? 'حفظ التعديل ✓' : 'تثبيت ✓'}
              </button>
            )}
            {onClearVectorPen && (
              <button
                type="button"
                onClick={onClearVectorPen}
                className="px-1.5 py-0.5 rounded-full text-[10px] font-bold text-rose-500 hover:bg-rose-500/15 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        )}

        {/* Live Eyedropper Color Swatch Loupe */}
        {activeTool === 'eyedropper' && cursorPos && eyedropperPreviewHex && (
          <div
            style={{
              left: `${Math.round(cursorPos.x * zoom) + 16}px`,
              top: `${Math.max(6, Math.round(cursorPos.y * zoom) - 34)}px`,
            }}
            className="absolute z-40 pointer-events-none flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#141418]/95 border border-white/25 shadow-xl"
          >
            <span
              className="w-4 h-4 rounded-sm border border-white/40 shrink-0"
              style={{ backgroundColor: eyedropperPreviewHex }}
            />
            <span className="font-mono text-[10.5px] font-bold text-white tabular-nums" dir="ltr">
              {eyedropperPreviewHex}
            </span>
          </div>
        )}

        {/* Animated Selection Marching Ants Overlay */}
        <canvas
          ref={selectionOverlayRef}
          width={page.width}
          height={page.height}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Interactive Vector, Crop, Slice, Snap & Bounding-Box SVG Overlay */}
        <svg
          viewBox={`0 0 ${page.width} ${page.height}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        >
          {/* Independent Effect Layer dashed outline indicator */}
          {activeLayer && activeLayer.type === 'effect' && (
            <EffectOutlineOverlay layer={activeLayer} />
          )}

          {/* Active Layer Transform Bounding Box (in Move tool) */}
          {activeTool === 'move' && activeBox && activeLayer && (
            <rect
              x={activeBox.x}
              y={activeBox.y}
              width={activeBox.width}
              height={activeBox.height}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1.25 / zoom}
              strokeDasharray={`${5 / zoom} ${3 / zoom}`}
            />
          )}

          {/* Smart Magnetic Snapping Guides */}
          {snapGuides.map((g, i) =>
            g.orientation === 'vertical' ? (
              <line
                key={`sv-${i}`}
                x1={g.position}
                y1={0}
                x2={g.position}
                y2={page.height}
                stroke="#f43f5e"
                strokeWidth={1.2 / zoom}
              />
            ) : (
              <line
                key={`sh-${i}`}
                x1={0}
                y1={g.position}
                x2={page.width}
                y2={g.position}
                stroke="#f43f5e"
                strokeWidth={1.2 / zoom}
              />
            )
          )}

          {/* Live Rect / Circle Drag Selection Preview (with Corner Radius!) */}
          {dragShape && activeTool === 'select-rect' && (
            <rect
              x={Math.min(dragShape.x0, dragShape.x1)}
              y={Math.min(dragShape.y0, dragShape.y1)}
              width={Math.abs(dragShape.x1 - dragShape.x0)}
              height={Math.abs(dragShape.y1 - dragShape.y0)}
              rx={Math.min(
                rectCornerRadius,
                Math.abs(dragShape.x1 - dragShape.x0) / 2,
                Math.abs(dragShape.y1 - dragShape.y0) / 2
              )}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth={Math.max(1.5, selectionBorderThickness) / zoom}
              strokeDasharray="6 4"
            />
          )}

          {/* Live Polygonal Selection Preview (حسب رسم مضلع) */}
          {polygonSelectPoints.length > 0 && (
            <g>
              <polygon
                points={polygonSelectPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(200, 169, 126, 0.18)"
                stroke="#c8a97e"
                strokeWidth={Math.max(1.5, selectionBorderThickness) / zoom}
                strokeDasharray="6 3"
              />
              {polygonSelectPoints.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={(idx === 0 ? 5.5 : 3.5) / zoom}
                  fill={idx === 0 ? '#c8a97e' : '#ffffff'}
                  stroke="#0f172a"
                  strokeWidth={1.2 / zoom}
                />
              ))}
            </g>
          )}
          {dragShape && activeTool === 'select-circle' && (
            <ellipse
              cx={(dragShape.x0 + dragShape.x1) / 2}
              cy={(dragShape.y0 + dragShape.y1) / 2}
              rx={Math.abs(dragShape.x1 - dragShape.x0) / 2}
              ry={Math.abs(dragShape.y1 - dragShape.y0) / 2}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth={1.5 / zoom}
              strokeDasharray="6 4"
            />
          )}

          {/* Live Freehand Lasso Preview */}
          {lassoPoints.length > 1 && (
            <polyline
              points={lassoPoints.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth={1.5 / zoom}
              strokeDasharray="5 3"
            />
          )}

          {/* Vector Bezier Pen Live Curve & Tangent Handles */}
          {bezierPoints.length > 0 && (
            <g>
              <path
                d={bezierPathD}
                fill="rgba(56, 189, 248, 0.1)"
                stroke="#38bdf8"
                strokeWidth={1.8 / zoom}
              />
              {bezierPoints.map((pt, idx) => (
                <g key={idx}>
                  <line
                    x1={pt.inX}
                    y1={pt.inY}
                    x2={pt.outX}
                    y2={pt.outY}
                    stroke="#f472b6"
                    strokeWidth={1.1 / zoom}
                  />
                  <circle
                    cx={pt.inX}
                    cy={pt.inY}
                    r={2 / zoom}
                    fill="#f472b6"
                    stroke="#0f172a"
                    strokeWidth={0.8 / zoom}
                  />
                  <circle
                    cx={pt.outX}
                    cy={pt.outY}
                    r={2 / zoom}
                    fill="#f472b6"
                    stroke="#0f172a"
                    strokeWidth={0.8 / zoom}
                  />
                  <rect
                    x={pt.x - 2 / zoom}
                    y={pt.y - 2 / zoom}
                    width={4 / zoom}
                    height={4 / zoom}
                    fill={idx === 0 ? '#38bdf8' : '#ffffff'}
                    stroke="#0f172a"
                    strokeWidth={0.8 / zoom}
                  />
                </g>
              ))}
            </g>
          )}

          {/* Live Vector Pen Drawing & Corner Editing Overlay (Dedicated Colors + Draggable Corners & Handles) */}
          {vectorPenPoints.length > 0 && (
            <g>
              {vectorPenPathD && (
                <path
                  d={vectorPenPathD}
                  fill={vectorPen.fillEnabled ? vectorPen.fillColor || activeColorHex : 'none'}
                  fillOpacity={vectorPen.fillEnabled ? 0.72 : 0}
                  stroke={vectorPen.strokeEnabled ? vectorPen.strokeColor || activeColorHex : '#0084ff'}
                  strokeWidth={Math.max(
                    1.5 / zoom,
                    vectorPen.strokeEnabled ? vectorPen.strokeWidth : 1.8 / zoom
                  )}
                  strokeLinejoin={
                    vectorPen.cornerStyle === 'round'
                      ? 'round'
                      : vectorPen.cornerStyle === 'bevel'
                      ? 'bevel'
                      : 'miter'
                  }
                  strokeLinecap={vectorPen.cornerStyle === 'round' ? 'round' : 'butt'}
                />
              )}

              {/* Subtle live rubber-band guide to cursor when placing points */}
              {activeTool === 'vector-pen' &&
                !vectorPen.closed &&
                !vectorPenPullActive &&
                !vectorPen.editCornersMode &&
                cursorPos && (
                  <line
                    x1={vectorPenPoints[vectorPenPoints.length - 1].x}
                    y1={vectorPenPoints[vectorPenPoints.length - 1].y}
                    x2={cursorPos.x}
                    y2={cursorPos.y}
                    stroke="#0084ff"
                    strokeOpacity={0.65}
                    strokeWidth={1.2 / zoom}
                    strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                  />
                )}

              {vectorPenPoints.map((pt, idx) => {
                const isSelectedNode = selectedVectorPointIdx === idx;
                const joinIdx = joinPointSelection.findIndex(
                  (r) => r.source === 'live' && r.pointIdx === idx
                );
                const hasHandles =
                  Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 1.5 ||
                  Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 1.5;
                const accent =
                  joinIdx === 0
                    ? '#0084ff'
                    : joinIdx === 1
                    ? '#f59e0b'
                    : vectorPenPullActive
                    ? '#f59e0b'
                    : vectorPen.editCornersMode
                    ? '#10b981'
                    : '#0084ff';
                const nodeSize = (isSelectedNode || joinIdx !== -1 ? 5 : 4.2) / zoom;
                const localCornerStyle = pt.cornerStyle ?? vectorPen.cornerStyle;
                return (
                  <g key={idx}>
                    {hasHandles && (
                      <>
                        <line
                          x1={pt.inX}
                          y1={pt.inY}
                          x2={pt.outX}
                          y2={pt.outY}
                          stroke={accent}
                          strokeWidth={1 / zoom}
                        />
                        <circle
                          cx={pt.inX}
                          cy={pt.inY}
                          r={2.4 / zoom}
                          fill={accent}
                          stroke="#ffffff"
                          strokeWidth={0.8 / zoom}
                        />
                        <circle
                          cx={pt.outX}
                          cy={pt.outY}
                          r={2.4 / zoom}
                          fill={accent}
                          stroke="#ffffff"
                          strokeWidth={0.8 / zoom}
                        />
                      </>
                    )}
                    {(isSelectedNode || joinIdx !== -1) && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={5 / zoom}
                        fill="none"
                        stroke={accent}
                        strokeWidth={1.2 / zoom}
                        strokeDasharray={`${2.5 / zoom} ${1.8 / zoom}`}
                      />
                    )}
                    <rect
                      x={pt.x - nodeSize / 2}
                      y={pt.y - nodeSize / 2}
                      width={nodeSize}
                      height={nodeSize}
                      rx={localCornerStyle === 'round' ? 1.2 / zoom : 0}
                      fill={
                        joinIdx !== -1
                          ? accent
                          : isSelectedNode
                          ? accent
                          : idx === 0
                          ? accent
                          : '#ffffff'
                      }
                      stroke="#0f172a"
                      strokeWidth={0.9 / zoom}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Cross-Shape Point Join/Merge Overlay: shows clickable anchor squares on ALL visible vector layers */}
          {activeTool === 'vector-pen' && vectorPen.joinPointsMode && (
            <g>
              {otherVectorLayersOverlay.map((item) => (
                <g key={item.layerId}>
                  <path
                    d={item.pathD}
                    fill="none"
                    stroke="#0ea5e9"
                    strokeOpacity={0.75}
                    strokeWidth={1.2 / zoom}
                    strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                  />
                  {item.points.map((pt, idx) => {
                    const joinIdx = joinPointSelection.findIndex(
                      (r) => r.source === 'layer' && r.layerId === item.layerId && r.pointIdx === idx
                    );
                    const sz = (joinIdx !== -1 ? 5.2 : 4.2) / zoom;
                    const ringColor = joinIdx === 0 ? '#0084ff' : '#f59e0b';
                    return (
                      <g key={idx}>
                        {joinIdx !== -1 && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={5.5 / zoom}
                            fill="none"
                            stroke={ringColor}
                            strokeWidth={1.3 / zoom}
                          />
                        )}
                        <rect
                          x={pt.x - sz / 2}
                          y={pt.y - sz / 2}
                          width={sz}
                          height={sz}
                          fill={joinIdx !== -1 ? ringColor : '#ffffff'}
                          stroke="#0f172a"
                          strokeWidth={0.9 / zoom}
                        />
                      </g>
                    );
                  })}
                </g>
              ))}
              {joinPointSelection.length === 2 &&
                (() => {
                  const cA = resolveJoinPointCoords(joinPointSelection[0]);
                  const cB = resolveJoinPointCoords(joinPointSelection[1]);
                  if (!cA || !cB) return null;
                  return (
                    <g>
                      <line
                        x1={cA.x}
                        y1={cA.y}
                        x2={cB.x}
                        y2={cB.y}
                        stroke="#f59e0b"
                        strokeWidth={1.8 / zoom}
                        strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                      />
                      <circle
                        cx={(cA.x + cB.x) / 2}
                        cy={(cA.y + cB.y) / 2}
                        r={3 / zoom}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth={0.9 / zoom}
                      />
                    </g>
                  );
                })()}
            </g>
          )}

          {/* Line Slice Mode Guide (Ctrl + ArrowUp) */}
          {sliceLine && (
            <g>
              <line
                x1={sliceLine.p1.x}
                y1={sliceLine.p1.y}
                x2={sliceLine.p2.x}
                y2={sliceLine.p2.y}
                stroke="#facc15"
                strokeWidth={2 / zoom}
                strokeDasharray="7 4"
              />
              <circle cx={sliceLine.p1.x} cy={sliceLine.p1.y} r={4 / zoom} fill="#facc15" />
              <circle cx={sliceLine.p2.x} cy={sliceLine.p2.y} r={4 / zoom} fill="#facc15" />
            </g>
          )}

          {/* Live Gradient Vector Line Preview */}
          {gradLine && (
            <g>
              <line
                x1={gradLine.p1.x}
                y1={gradLine.p1.y}
                x2={gradLine.p2.x}
                y2={gradLine.p2.y}
                stroke="#38bdf8"
                strokeWidth={2 / zoom}
                strokeDasharray="5 4"
              />
              <circle
                cx={gradLine.p1.x}
                cy={gradLine.p1.y}
                r={5 / zoom}
                fill={gradient.stops[0]?.color ?? '#1b6d96'}
                stroke="#ffffff"
                strokeWidth={1.5 / zoom}
              />
              <circle
                cx={gradLine.p2.x}
                cy={gradLine.p2.y}
                r={5 / zoom}
                fill={gradient.stops[gradient.stops.length - 1]?.color ?? '#f43f5e'}
                stroke="#ffffff"
                strokeWidth={1.5 / zoom}
              />
            </g>
          )}

          {/* Polygon Slice Mode Preview (Ctrl + ArrowDown) */}
          {polygonSlicePoints.length > 0 && (
            <g>
              <polygon
                points={polygonSlicePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(250, 204, 21, 0.16)"
                stroke="#facc15"
                strokeWidth={1.8 / zoom}
                strokeDasharray="6 3"
              />
              {polygonSlicePoints.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={(idx === 0 ? 5.5 : 3.5) / zoom}
                  fill={idx === 0 ? '#facc15' : '#ffffff'}
                  stroke="#0f172a"
                  strokeWidth={1.2 / zoom}
                />
              ))}
            </g>
          )}

          {/* Pending Rectangular Crop Overlay */}
          {activeTool === 'crop-rect' && pendingCropRect && (
            <g>
              <rect
                x={pendingCropRect.x}
                y={pendingCropRect.y}
                width={pendingCropRect.width}
                height={pendingCropRect.height}
                fill="rgba(255,255,255,0.06)"
                stroke="#ffffff"
                strokeWidth={1.8 / zoom}
                strokeDasharray="6 4"
              />
              {/* Rule of thirds hairlines */}
              <line
                x1={pendingCropRect.x + pendingCropRect.width / 3}
                y1={pendingCropRect.y}
                x2={pendingCropRect.x + pendingCropRect.width / 3}
                y2={pendingCropRect.y + pendingCropRect.height}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1 / zoom}
              />
              <line
                x1={pendingCropRect.x + (pendingCropRect.width * 2) / 3}
                y1={pendingCropRect.y}
                x2={pendingCropRect.x + (pendingCropRect.width * 2) / 3}
                y2={pendingCropRect.y + pendingCropRect.height}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1 / zoom}
              />
              <line
                x1={pendingCropRect.x}
                y1={pendingCropRect.y + pendingCropRect.height / 3}
                x2={pendingCropRect.x + pendingCropRect.width}
                y2={pendingCropRect.y + pendingCropRect.height / 3}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1 / zoom}
              />
              <line
                x1={pendingCropRect.x}
                y1={pendingCropRect.y + (pendingCropRect.height * 2) / 3}
                x2={pendingCropRect.x + pendingCropRect.width}
                y2={pendingCropRect.y + (pendingCropRect.height * 2) / 3}
                stroke="rgba(255,255,255,0.35)"
                strokeWidth={1 / zoom}
              />
            </g>
          )}

          {/* Clone Stamp Live Source Reticle Crosshair */}
          {activeTool === 'clone-stamp' && (cloneLiveSource ?? cloneSettings.sourcePoint) && (
            <g className="pointer-events-none">
              {(() => {
                const pt = cloneLiveSource ?? cloneSettings.sourcePoint!;
                const r = Math.max(8, brush.size / 2);
                return (
                  <>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={r}
                      fill="none"
                      stroke="#c8a96a"
                      strokeWidth={1.6 / zoom}
                      strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                    />
                    <line
                      x1={pt.x - 10 / zoom}
                      y1={pt.y}
                      x2={pt.x + 10 / zoom}
                      y2={pt.y}
                      stroke="#1F1F1F"
                      strokeWidth={2 / zoom}
                    />
                    <line
                      x1={pt.x}
                      y1={pt.y - 10 / zoom}
                      x2={pt.x}
                      y2={pt.y + 10 / zoom}
                      stroke="#1F1F1F"
                      strokeWidth={2 / zoom}
                    />
                    <circle cx={pt.x} cy={pt.y} r={2.5 / zoom} fill="#c8a96a" />
                  </>
                );
              })()}
            </g>
          )}

          {/* Brush Cursor Ring */}
          {cursorPos &&
            (activeTool === 'brush' ||
              activeTool === 'eraser' ||
              activeTool === 'restore' ||
              activeTool === 'healing-brush' ||
              activeTool === 'clone-stamp' ||
              activeTool === 'select-brush') && (
              <circle
                cx={cursorPos.x}
                cy={cursorPos.y}
                r={Math.max(1.5, brush.size / 2)}
                fill="none"
                stroke={
                  activeTool === 'healing-brush'
                    ? '#10b981'
                    : activeTool === 'clone-stamp'
                    ? '#c8a96a'
                    : 'rgba(255,255,255,0.85)'
                }
                strokeWidth={1.4 / zoom}
              />
            )}
        </svg>

        {/* Interactive Corner Resize Handles when Move tool is active */}
        {activeTool === 'move' && activeBox && activeLayer && !activeLayer.locked && (
          <>
            {(
              [
                { id: 'nw', left: activeBox.x, top: activeBox.y, cursor: 'nwse-resize' },
                {
                  id: 'ne',
                  left: activeBox.x + activeBox.width,
                  top: activeBox.y,
                  cursor: 'nesw-resize',
                },
                {
                  id: 'sw',
                  left: activeBox.x,
                  top: activeBox.y + activeBox.height,
                  cursor: 'nesw-resize',
                },
                {
                  id: 'se',
                  left: activeBox.x + activeBox.width,
                  top: activeBox.y + activeBox.height,
                  cursor: 'nwse-resize',
                },
              ] as const
            ).map((h) => (
              <div
                key={h.id}
                data-preserve-size="true"
                onPointerDown={(e) => startResizeHandle(h.id, e)}
                onContextMenu={(e) => e.preventDefault()}
                title="Drag to scale (Hold Shift to lock aspect ratio)"
                className="absolute w-[7px] h-[7px] bg-white border border-[#1b6d96] rounded-[1px] -translate-x-1/2 -translate-y-1/2 shadow-xs touch-none"
                style={{
                  left: `${h.left * zoom}px`,
                  top: `${h.top * zoom}px`,
                  cursor: h.cursor,
                }}
              />
            ))}
          </>
        )}
      </div>

      {/* Floating Dual Radial Pie Menus Overlay (rendered after artboard so wheels freely overlay shapes & handles) */}
      {radialMenusSlot}

      {/* Mobile Zoom Controls only — all instructions moved cleanly to ! () modal */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-end pointer-events-none">
        {statusHint ? null : null}
        <div
          className={`${
            onChangeZoom ? 'md:hidden' : ''
          } flex items-center gap-1 bg-[var(--studio-panel)]/92 border border-[var(--studio-border)] rounded px-1.5 py-0.5 pointer-events-auto ml-auto`}
        >
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(+(z - 0.15).toFixed(2), 0.25, 2.5))}
            className="p-1 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="font-mono text-[11px] text-[var(--studio-text)] tabular-nums px-1.5"
            title="Reset Zoom to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => clamp(+(z + 0.15).toFixed(2), 0.25, 2.5))}
            className="p-1 text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

const EffectOutlineOverlay: React.FC<{ layer: EffectLayer }> = ({ layer }) => {
  const { mask } = layer;
  const mx = mask.x + layer.x;
  const my = mask.y + layer.y;
  const mw = mask.width * layer.scaleX;
  const mh = mask.height * layer.scaleY;

  if (mask.shape === 'circle') {
    return (
      <ellipse
        cx={mx + mw / 2}
        cy={my + mh / 2}
        rx={mw / 2}
        ry={mh / 2}
        fill="none"
        stroke="#7dd3fc"
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
    );
  }
  if (mask.shape === 'rect') {
    return (
      <rect
        x={mx}
        y={my}
        width={mw}
        height={mh}
        fill="none"
        stroke="#7dd3fc"
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
    );
  }
  if (mask.shape === 'svg') {
    return (
      <g transform={`translate(${mx}, ${my}) scale(${mw / 100}, ${mh / 100})`}>
        <path
          d={mask.svgPath}
          fill="none"
          stroke="#7dd3fc"
          strokeWidth={1.5 / Math.max(0.5, mw / 100)}
          strokeDasharray="4 3"
        />
      </g>
    );
  }
  return null;
};
