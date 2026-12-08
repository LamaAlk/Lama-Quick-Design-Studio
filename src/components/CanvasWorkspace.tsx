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
  RasterLayer,
  SelectionBooleanMode,
  SnapGuide,
  StrokePoint,
  ToolId,
  VectorPenSettings,
} from '../types/editor';
import { buildVectorPenSvgPath } from '../utils/vectorPenMath';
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
  page: EditorPage;
  activeLayer: EditorLayer | null;
  revision: number;
  activeTool: ToolId;
  brush: BrushSettings;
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
}

interface BoxBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  page,
  activeLayer,
  revision,
  activeTool,
  brush,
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
}) => {
  const compositeRef = useRef<HTMLCanvasElement | null>(null);
  const selectionOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const brushStrokePointsRef = useRef<StrokePoint[]>([]);
  const [internalZoom, setInternalZoom] = useState<number>(1);
  const zoom = controlledZoom ?? internalZoom;
  const setZoom = (updater: number | ((prev: number) => number)) => {
    const next = typeof updater === 'function' ? updater(zoom) : updater;
    if (onChangeZoom) onChangeZoom(next);
    else setInternalZoom(next);
  };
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
  const interactionRef = useRef<{
    active: boolean;
    kind:
      | 'none'
      | 'move-layer'
      | 'resize-layer'
      | 'brush'
      | 'select-brush'
      | 'lasso'
      | 'select-rect'
      | 'select-circle'
      | 'pen-drag-handle'
      | 'vector-pen-drag-handle'
      | 'vector-pen-pull-node'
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
  const virtualShiftRef = useRef(virtualShift);
  virtualShiftRef.current = virtualShift;
  const virtualCtrlRef = useRef(virtualCtrl);
  virtualCtrlRef.current = virtualCtrl;

  // Render composite canvas whenever layers or revision changes
  useEffect(() => {
    const canvas = compositeRef.current;
    if (!canvas) return;
    renderComposite(canvas, page.layers, page.width, page.height);
  }, [page, revision]);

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

  const resolveBooleanMode = (e: React.PointerEvent): SelectionBooleanMode => {
    const shift = e.shiftKey || virtualShiftRef.current;
    const ctrl = e.ctrlKey || e.metaKey || virtualCtrlRef.current;
    if (shift && !ctrl) return 'add';
    if (ctrl && !shift) return 'subtract';
    return selectionMode;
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
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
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

    // Vector Pen Drawing Tool (with iPad & Desktop Ctrl+D Curve Pull Mode + 4 Corner Styles!)
    if (activeTool === 'vector-pen') {
      const pullActive = Boolean(dupChordArmed || vectorPen.pullMode);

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

      // Clicking near first point closes the vector path
      if (
        vectorPenPoints.length >= 3 &&
        Math.hypot(x - vectorPenPoints[0].x, y - vectorPenPoints[0].y) < 14 / zoom
      ) {
        onChangeVectorPen({ closed: true });
        interactionRef.current = {
          active: true,
          kind: 'vector-pen-pull-node',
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

      // Place new anchor point (click for sharp/styled corner, or drag immediately to pull curve handles)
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

    // Brush / Eraser / Restore / Smart Healing Hide Brush
    if (
      activeTool === 'brush' ||
      activeTool === 'eraser' ||
      activeTool === 'restore' ||
      activeTool === 'healing-brush'
    ) {
      if (!activeLayer || activeLayer.type !== 'raster' || activeLayer.locked) return;
      const lx = (x - activeLayer.x) / activeLayer.scaleX;
      const ly = (y - activeLayer.y) / activeLayer.scaleY;

      brushStrokePointsRef.current =
        activeTool === 'brush' && !activeLayer.editMaskMode ? [{ x: lx, y: ly }] : [];

      applyRasterStroke(activeLayer, lx, ly, lx, ly, 0);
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
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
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
    if (st.kind === 'brush' && activeLayer && activeLayer.type === 'raster') {
      const segDist = Math.hypot(x - st.lastX, y - st.lastY);
      st.strokeDistance += segDist;
      const progress = Math.min(1, st.strokeDistance / 320);
      const lx0 = (st.lastX - activeLayer.x) / activeLayer.scaleX;
      const ly0 = (st.lastY - activeLayer.y) / activeLayer.scaleY;
      const lx1 = (x - activeLayer.x) / activeLayer.scaleX;
      const ly1 = (y - activeLayer.y) / activeLayer.scaleY;

      if (activeTool === 'brush' && !activeLayer.editMaskMode) {
        const pts = brushStrokePointsRef.current;
        const prevPt = pts[pts.length - 1];
        if (!prevPt || Math.hypot(lx1 - prevPt.x, ly1 - prevPt.y) >= 2.5) {
          pts.push({ x: lx1, y: ly1 });
        }
      }

      applyRasterStroke(activeLayer, lx0, ly0, lx1, ly1, progress);
      if (compositeRef.current) {
        renderComposite(compositeRef.current, page.layers, page.width, page.height);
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

    // 7b. Vector Pen Drawing handles (normal drag or Ctrl+D Curve Pull Mode)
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

    // 9. Line Slice or Split-Line Selection preview
    if (st.kind === 'slice-line' || st.kind === 'select-split-line') {
      setSliceLine({ p1: { x: st.startX, y: st.startY }, p2: { x, y } });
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

    if (st.kind === 'move-layer' || st.kind === 'resize-layer') {
      setSnapGuides([]);
      onCommitLayerMutation('Transform Layer');
    } else if (st.kind === 'brush') {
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
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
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

  const cursorClass =
    activeTool === 'move'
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
      className="flex-1 min-w-0 min-h-0 bg-[var(--studio-bg)] relative overflow-auto flex flex-col items-center justify-center p-3 md:p-6"
    >
      {/* Drag-and-drop file indicator */}
      {isDragOverFile && (
        <div className="absolute inset-4 z-40 rounded-xl border-2 border-dashed border-[#38bdf8] bg-[#0f172a]/70 flex items-center justify-center text-sm font-semibold text-white pointer-events-none">
          Drop image to add as a new layer
        </div>
      )}

      {/* Artboard Container (clean edge, no drop shadow) */}
      <div
        className="relative checkerboard-bg ring-1 ring-black/15 shrink-0"
        style={{
          width: `${Math.round(page.width * zoom)}px`,
          height: `${Math.round(page.height * zoom)}px`,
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
                    r={3.5 / zoom}
                    fill="#f472b6"
                    stroke="#0f172a"
                    strokeWidth={1 / zoom}
                  />
                  <circle
                    cx={pt.outX}
                    cy={pt.outY}
                    r={3.5 / zoom}
                    fill="#f472b6"
                    stroke="#0f172a"
                    strokeWidth={1 / zoom}
                  />
                  <rect
                    x={pt.x - 4 / zoom}
                    y={pt.y - 4 / zoom}
                    width={8 / zoom}
                    height={8 / zoom}
                    fill={idx === 0 ? '#38bdf8' : '#ffffff'}
                    stroke="#0f172a"
                    strokeWidth={1.2 / zoom}
                  />
                </g>
              ))}
            </g>
          )}

          {/* Live Vector Pen Drawing Overlay (4 Corner Types + Ctrl+D Pull Mode Handles) */}
          {vectorPenPoints.length > 0 && (
            <g>
              {vectorPenPathD && (
                <path
                  d={vectorPenPathD}
                  fill={vectorPen.fillEnabled ? activeColorHex : 'none'}
                  fillOpacity={vectorPen.fillEnabled ? 0.5 : 0}
                  stroke={vectorPen.strokeEnabled ? activeColorHex : '#0084ff'}
                  strokeWidth={Math.max(1.5 / zoom, vectorPen.strokeEnabled ? vectorPen.strokeWidth : 1.8 / zoom)}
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
              {activeTool === 'vector-pen' && !vectorPen.closed && !vectorPenPullActive && cursorPos && (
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
                const hasHandles =
                  Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 1.5 ||
                  Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 1.5;
                const accent = vectorPenPullActive ? '#f59e0b' : '#0084ff';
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
                          strokeWidth={1.3 / zoom}
                        />
                        <circle
                          cx={pt.inX}
                          cy={pt.inY}
                          r={3.8 / zoom}
                          fill={accent}
                          stroke="#0f172a"
                          strokeWidth={1 / zoom}
                        />
                        <circle
                          cx={pt.outX}
                          cy={pt.outY}
                          r={3.8 / zoom}
                          fill={accent}
                          stroke="#0f172a"
                          strokeWidth={1 / zoom}
                        />
                      </>
                    )}
                    <rect
                      x={pt.x - 4.2 / zoom}
                      y={pt.y - 4.2 / zoom}
                      width={8.4 / zoom}
                      height={8.4 / zoom}
                      rx={vectorPen.cornerStyle === 'round' ? 2 / zoom : 0}
                      fill={idx === 0 ? accent : '#ffffff'}
                      stroke="#0f172a"
                      strokeWidth={1.3 / zoom}
                    />
                  </g>
                );
              })}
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
                onPointerDown={(e) => startResizeHandle(h.id, e)}
                onContextMenu={(e) => e.preventDefault()}
                title="Drag to scale (Hold Shift to lock aspect ratio)"
                className="absolute w-3.5 h-3.5 bg-white border-2 border-[#1b6d96] rounded-[2px] -translate-x-1/2 -translate-y-1/2 shadow touch-none"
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

      {/* Quiet Floating Canvas Hint & Mobile Zoom Controls */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
        <div className="hidden sm:block text-[11px] text-[var(--studio-text)] bg-[var(--studio-panel)]/92 border border-[var(--studio-border)] rounded px-2.5 py-1 backdrop-blur-sm max-w-[65%] truncate">
          {statusHint}
        </div>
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
