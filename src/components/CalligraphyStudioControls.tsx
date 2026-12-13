import React, { useCallback, useRef, useState } from 'react';
import {
  BrushSettings,
  CalligraphyBrushId,
  PatternBrushSettings,
  ShapeBooleanOp,
  VectorCornerStyle,
  VectorPenSettings,
} from '../types/editor';
import {
  ARABIC_CALLIGRAPHY_BRUSHES,
  buildBrushPreviewSvgPath,
  DEFAULT_ROTATION_PROFILE,
} from '../utils/calligraphyVector';
import { VectorizeResult } from '../utils/imageToVector';
import { ImageToVectorStudio } from './ImageToVectorStudio';
import { PatternBrushStudio } from './PatternBrushStudio';
import { Revolve3DSvgStudio } from './Revolve3DSvgStudio';
import { ProceduralVectorTextureConfig } from '../utils/proceduralVectorTextures';
import { ProfilePoint2D } from '../utils/revolve3DSvg';
import {
  Blend,
  Box,
  Check,
  Combine,
  Download,
  Image as ImageIcon,
  Link2,
  Magnet,
  PenTool,
  Repeat,
  RotateCcw,
  RotateCw,
  Scissors,
  Shapes,
  Sparkles,
  Spline,
  SplitSquareHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';

interface CalligraphyStudioControlsProps {
  /** تصفير الشكل: بلا لون + كل نقاطه ظاهرة للتحرير */
  onResetShape?: () => void;
  brush: BrushSettings;
  onChangeBrush: (patch: Partial<BrushSettings>) => void;
  hasCapturedStroke: boolean;
  hasActiveVectorLayer: boolean;
  activeVectorKind: 'path' | 'shape' | null;
  onConvertStrokeToVector: (kind: 'path' | 'shape') => void;
  onAutoEstimateRotation: () => void;
  onDownloadVectorSvg: () => void;
  layout?: 'horizontal' | 'sidebar';
  // Vector Pen drawing props
  isVectorPenActive?: boolean;
  onActivateVectorPen?: () => void;
  vectorPen?: VectorPenSettings;
  onChangeVectorPen?: (patch: Partial<VectorPenSettings>) => void;
  vectorPenPointCount?: number;
  isPullModeActive?: boolean;
  onUndoVectorPenPoint?: () => void;
  onClearVectorPen?: () => void;
  onCommitVectorPen?: () => void;
  onDownloadVectorPenSvg?: () => void;
  canEditActiveVectorCorners?: boolean;
  onEditVectorCorners?: () => void;
  editingVectorLayerId?: string | null;
  selectedVectorPointIdx?: number | null;
  selectedVectorCornerStyle?: VectorCornerStyle;
  selectedVectorCornerRadius?: number;
  onUpdateSelectedVectorCorner?: (patch: {
    cornerStyle?: VectorCornerStyle;
    cornerRadius?: number;
  }) => void;
  onToggleSelectedCornerSmooth?: () => void;
  onDeleteSelectedVectorPoint?: () => void;
  // Cross-Shape Point Join / Merge + Shape Boolean Cut/Divide & Straight-Line Split
  onToggleJoinPointsMode?: () => void;
  joinPointSelectionCount?: number;
  onExecuteJoinOrMergePoints?: (mode: 'connect' | 'merge') => void;
  onClearJoinPointSelection?: () => void;
  onShapeBooleanOp?: (op: ShapeBooleanOp, targetLayerId?: string) => void;
  /** مزج شكلين (Blend): خطوات وسيطة بين الشكل المستهدف والشكل النشط */
  onShapeBlend?: (opts: { steps: number; smooth: boolean; separateLayers: boolean }, targetLayerId?: string) => void;
  onActivateStraightLineSplit?: () => void;
  isStraightLineSplitActive?: boolean;
  availableShapeLayers?: { id: string; name: string }[];
  // Image-to-Vector + Smart Polygon Reduction + Gradient Vectorizer props
  activeColorHex?: string;
  onCaptureActiveLayerCanvas?: () => HTMLCanvasElement | null;
  onInsertVectorizedSvg?: (
    result: VectorizeResult,
    label: string,
    separateLayers?: boolean
  ) => void;
  // Pattern Brush & Pattern Path props
  patternBrush?: PatternBrushSettings;
  onChangePatternBrush?: (patch: Partial<PatternBrushSettings>) => void;
  isPatternBrushActive?: boolean;
  onActivatePatternBrush?: () => void;
  onDrawNewPatternPath?: () => void;
  onApplyPatternToPath?: () => void;
  canApplyPatternToPath?: boolean;
  onCaptureActiveLayerAsPattern?: () => void;
  // 3D Revolve SVG props
  proceduralTexture?: ProceduralVectorTextureConfig;
  onChangeProceduralTexture?: (next: ProceduralVectorTextureConfig) => void;
  onInsertRevolveSvg?: (svgMarkup: string, label: string) => void;
  onExportHtmlCode?: (svgMarkup: string, title: string) => void;
  onImportFromVectorPenTo3D?: () => ProfilePoint2D[] | null;
  onOpenMaterialForgeSvg?: () => void;
  initialSubTab?: 'pen' | 'pattern' | 'revolve3d' | 'trace' | 'brushes';
}

const CORNER_STYLES: {
  id: VectorCornerStyle;
  labelAr: string;
  svgPath: string;
}[] = [
  {
    id: 'sharp',
    labelAr: 'حادة',
    svgPath: 'M 4 22 L 4 4 L 22 4',
  },
  {
    id: 'round',
    labelAr: 'دائرية',
    svgPath: 'M 4 22 L 4 12 Q 4 4 12 4 L 22 4',
  },
  {
    id: 'bevel',
    labelAr: 'مشطوفة',
    svgPath: 'M 4 22 L 4 12 L 12 4 L 22 4',
  },
  {
    id: 'scallop',
    labelAr: 'مقوّسة',
    svgPath: 'M 4 22 L 4 12 A 8 8 0 0 0 12 4 L 22 4',
  },
];

export const CalligraphyStudioControls: React.FC<CalligraphyStudioControlsProps> = ({
  onResetShape,
  brush,
  onChangeBrush,
  hasCapturedStroke,
  hasActiveVectorLayer,
  activeVectorKind,
  onConvertStrokeToVector,
  onAutoEstimateRotation,
  onDownloadVectorSvg,
  layout = 'horizontal',
  isVectorPenActive = false,
  onActivateVectorPen,
  vectorPen,
  onChangeVectorPen,
  vectorPenPointCount = 0,
  isPullModeActive = false,
  onUndoVectorPenPoint,
  onClearVectorPen,
  onCommitVectorPen,
  onDownloadVectorPenSvg,
  canEditActiveVectorCorners = false,
  onEditVectorCorners,
  editingVectorLayerId = null,
  selectedVectorPointIdx = null,
  selectedVectorCornerStyle,
  selectedVectorCornerRadius,
  onUpdateSelectedVectorCorner,
  onToggleSelectedCornerSmooth,
  onDeleteSelectedVectorPoint,
  onToggleJoinPointsMode,
  joinPointSelectionCount = 0,
  onExecuteJoinOrMergePoints,
  onClearJoinPointSelection,
  onShapeBooleanOp,
  onShapeBlend,
  onActivateStraightLineSplit,
  isStraightLineSplitActive = false,
  availableShapeLayers = [],
  activeColorHex = '#111827',
  onCaptureActiveLayerCanvas,
  onInsertVectorizedSvg,
  patternBrush,
  onChangePatternBrush,
  isPatternBrushActive = false,
  onActivatePatternBrush,
  onDrawNewPatternPath,
  onApplyPatternToPath,
  canApplyPatternToPath = false,
  onCaptureActiveLayerAsPattern,
  proceduralTexture,
  onChangeProceduralTexture,
  onInsertRevolveSvg,
  onExportHtmlCode,
  onImportFromVectorPenTo3D,
  onOpenMaterialForgeSvg,
  initialSubTab,
}) => {
  const isSidebar = layout === 'sidebar';
  const [subTab, setSubTab] = useState<'pen' | 'pattern' | 'revolve3d' | 'trace' | 'brushes'>(
    initialSubTab ?? 'pen'
  );
  const [targetShapeLayerId, setTargetShapeLayerId] = useState<string>('');
  const [blendSteps, setBlendSteps] = useState(8);
  const [blendSmooth, setBlendSmooth] = useState(false);
  const [blendSeparate, setBlendSeparate] = useState(false);
  React.useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);
  const graphSvgRef = useRef<SVGSVGElement | null>(null);
  const draggingGraphRef = useRef<boolean>(false);

  const profile =
    brush.rotationProfile && brush.rotationProfile.length >= 2
      ? brush.rotationProfile
      : DEFAULT_ROTATION_PROFILE;

  const updateStationFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const svg = graphSvgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const padX = 16;
      const padY = 10;
      const innerW = Math.max(1, rect.width - padX * 2);
      const innerH = Math.max(1, rect.height - padY * 2);

      const relX = Math.max(0, Math.min(1, (clientX - rect.left - padX) / innerW));
      const relY = Math.max(0, Math.min(1, (clientY - rect.top - padY) / innerH));

      const idx = Math.round(relX * (profile.length - 1));
      const angle = Math.round((0.5 - relY) * 180);
      const clampedAngle = Math.max(-90, Math.min(90, angle));

      const next = [...profile];
      next[idx] = clampedAngle;
      if (idx > 0) {
        next[idx - 1] = Math.round(next[idx - 1] * 0.72 + clampedAngle * 0.28);
      }
      if (idx < next.length - 1) {
        next[idx + 1] = Math.round(next[idx + 1] * 0.72 + clampedAngle * 0.28);
      }

      onChangeBrush({
        rotationEnabled: true,
        rotationProfile: next,
      });
    },
    [profile, onChangeBrush]
  );

  const handleSelectCalligraphyBrush = (id: CalligraphyBrushId) => {
    const preset = ARABIC_CALLIGRAPHY_BRUSHES.find((b) => b.id === id);
    if (!preset) return;
    onChangeBrush({
      preset: 'calligraphy',
      calligraphyId: preset.id,
      nibAngle: preset.nibAngle,
      tapering: preset.defaultTapering,
      rotationProfile: [...preset.defaultProfile],
    });
  };

  // Build SVG polyline & smooth area path for the long rotation graph (viewBox 0 0 640 76)
  const vbW = 640;
  const vbH = 76;
  const padX = 16;
  const padY = 10;
  const innerW = vbW - padX * 2;
  const innerH = vbH - padY * 2;
  const midY = padY + innerH / 2;

  const coords = profile.map((deg, i) => {
    const t = profile.length <= 1 ? 0 : i / (profile.length - 1);
    const x = padX + t * innerW;
    const effectiveDeg = brush.rotationEnabled ? deg : 0;
    const y = midY - (effectiveDeg / 90) * (innerH / 2);
    return { x, y, deg: effectiveDeg };
  });

  const buildSmoothCurve = () => {
    if (coords.length < 2) return '';
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  };

  const curvePath = buildSmoothCurve();
  const areaPath =
    coords.length >= 2
      ? `${curvePath} L ${coords[coords.length - 1].x.toFixed(1)} ${midY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${midY.toFixed(1)} Z`
      : '';

  const activeCallig =
    ARABIC_CALLIGRAPHY_BRUSHES.find((b) => b.id === brush.calligraphyId) ?? null;

  const hasVectorPenProps = Boolean(vectorPen && onChangeVectorPen && onActivateVectorPen);
  const hasTraceProps = Boolean(onCaptureActiveLayerCanvas && onInsertVectorizedSvg);
  const hasPatternProps = Boolean(
    patternBrush &&
      onChangePatternBrush &&
      onActivatePatternBrush &&
      onDrawNewPatternPath &&
      onApplyPatternToPath &&
      onCaptureActiveLayerAsPattern
  );
  const hasRevolve3DProps = Boolean(
    proceduralTexture && onChangeProceduralTexture && onInsertRevolveSvg && onExportHtmlCode
  );

  return (
    <div
      className={`w-full flex flex-col gap-2 text-[10px] ${isSidebar ? 'p-2' : ''}`}
      dir="rtl"
    >
      {onResetShape && (
        <button
          type="button"
          onClick={onResetShape}
          title="يجعل الشكل المحدد بلا لون (حدود رفيعة) ويُظهر كل نقاطه للتحرير"
          className="w-full py-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:border-[var(--studio-accent)] font-bold text-[10.5px] cursor-pointer"
        >
          تصفير الشكل
        </button>
      )}

      {/* Top 5-mode Sub-Tab Bar inside الفيكتور */}
      {(hasVectorPenProps || hasTraceProps || hasRevolve3DProps || hasPatternProps) && (
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--studio-panel)] border border-[var(--studio-border)] select-none">
          <button
            type="button"
            onClick={() => setSubTab('pen')}
            className={`px-1 py-1.5 rounded-md text-[9.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'pen'
                ? 'bg-[var(--studio-accent)] text-white shadow-xs'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            <Spline className="w-3 h-3 shrink-0" />
            <span>قلم فيكتور</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pattern')}
            className={`px-1 py-1.5 rounded-md text-[9.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'pattern'
                ? 'bg-[#0084ff] text-white shadow-xs'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            <Repeat className="w-3 h-3 shrink-0" />
            <span>فرشاة النمط</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trace')}
            className={`px-1 py-1.5 rounded-md text-[9.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'trace'
                ? 'bg-[var(--studio-accent)] text-white shadow-xs'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            <ImageIcon className="w-3 h-3 shrink-0" />
            <span>صورة لفيكتور</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('revolve3d')}
            className={`px-1 py-1.5 rounded-md text-[9.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'revolve3d'
                ? 'bg-[#0084ff] text-white shadow-xs'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            <Box className="w-3 h-3 shrink-0" />
            <span>تدوير 3D SVG</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('brushes')}
            className={`col-span-2 px-1 py-1.5 rounded-md text-[9.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'brushes'
                ? 'bg-[var(--studio-accent)] text-white shadow-xs'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            <PenTool className="w-3 h-3 shrink-0" />
            <span>فرش الخط العربي (10)</span>
          </button>
        </div>
      )}

      {/* SUB-TAB 1a: Pattern Brush & Pattern Path Studio */}
      {subTab === 'pattern' &&
        hasPatternProps &&
        patternBrush &&
        onChangePatternBrush &&
        onActivatePatternBrush &&
        onDrawNewPatternPath &&
        onApplyPatternToPath &&
        onCaptureActiveLayerAsPattern && (
          <PatternBrushStudio
            settings={patternBrush}
            onChangeSettings={onChangePatternBrush}
            isPatternBrushActive={isPatternBrushActive}
            onActivatePatternBrush={onActivatePatternBrush}
            onDrawNewPatternPath={onDrawNewPatternPath}
            onApplyPatternToPath={onApplyPatternToPath}
            canApplyPatternToPath={canApplyPatternToPath}
            onCaptureActiveLayerAsPattern={onCaptureActiveLayerAsPattern}
            activeColorHex={activeColorHex}
          />
        )}

      {/* SUB-TAB 1b: 3D Revolve SVG Studio (Draw Half Profile -> Revolve 360° -> SVG 3D) */}
      {subTab === 'revolve3d' &&
        hasRevolve3DProps &&
        proceduralTexture &&
        onChangeProceduralTexture &&
        onInsertRevolveSvg &&
        onExportHtmlCode && (
          <Revolve3DSvgStudio
            activeColorHex={activeColorHex}
            proceduralTexture={proceduralTexture}
            onChangeProceduralTexture={onChangeProceduralTexture}
            onInsertRevolveSvg={onInsertRevolveSvg}
            onExportHtmlCode={onExportHtmlCode}
            onImportFromVectorPen={onImportFromVectorPenTo3D}
            onOpenMaterialForgeSvg={onOpenMaterialForgeSvg}
          />
        )}

      {/* SUB-TAB 1: Vector Pen Drawing + iPad Ctrl+D Curve Pull Mode + 4 Corner Styles */}
      {subTab === 'pen' && hasVectorPenProps && vectorPen && onChangeVectorPen && (
        <div className="flex flex-col gap-2">
          {/* Primary Draw / Edit Corners / Point Merge-Connect Switch */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangeVectorPen({
                  editCornersMode: false,
                  pullMode: false,
                  joinPointsMode: false,
                });
                onActivateVectorPen?.();
              }}
              className={`px-2 py-2 rounded-lg text-[10px] font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isVectorPenActive && !vectorPen.editCornersMode && !vectorPen.joinPointsMode
                  ? 'bg-[#0084ff] border-[#0084ff] text-white shadow-sm'
                  : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
              }`}
            >
              <Spline className="w-3.5 h-3.5 shrink-0" />
              <span>رسم فيكتور</span>
            </button>
            <button
              type="button"
              disabled={vectorPenPointCount < 2 && !canEditActiveVectorCorners}
              onClick={() => onEditVectorCorners?.()}
              className={`px-2 py-2 rounded-lg text-[10px] font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isVectorPenActive && vectorPen.editCornersMode && !vectorPen.joinPointsMode
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                  : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
              }`}
            >
              <span>تحرير الزوايا</span>
              {vectorPenPointCount > 0 && (
                <span className="font-mono text-[9px] px-1 rounded bg-black/20">
                  {vectorPenPointCount}
                </span>
              )}
            </button>
          </div>

          {/* Cross-Shape Point Connect & Merge Card */}
          {onToggleJoinPointsMode && (
            <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-1.5 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onToggleJoinPointsMode}
                className={`w-full px-2 py-1.5 rounded-md text-[10px] font-bold border flex items-center justify-between gap-1.5 transition-all cursor-pointer ${
                  isVectorPenActive && vectorPen.joinPointsMode
                    ? 'bg-amber-500 border-amber-500 text-black shadow-xs'
                    : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>دمج / توصيل نقطتين بين الأشكال</span>
                </span>
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-black/15">
                  {joinPointSelectionCount}/2
                </span>
              </button>

              {isVectorPenActive && vectorPen.joinPointsMode && (
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={joinPointSelectionCount !== 2}
                    onClick={() => onExecuteJoinOrMergePoints?.('connect')}
                    className="py-1.5 px-1.5 rounded-md bg-[#0084ff] hover:bg-[#0070dd] disabled:opacity-40 text-white text-[9.5px] font-bold cursor-pointer"
                  >
                    توصيل بخط
                  </button>
                  <button
                    type="button"
                    disabled={joinPointSelectionCount !== 2}
                    onClick={() => onExecuteJoinOrMergePoints?.('merge')}
                    className="py-1.5 px-1.5 rounded-md bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-[9.5px] font-bold cursor-pointer"
                  >
                    دمج في نقطة
                  </button>
                  {joinPointSelectionCount > 0 && onClearJoinPointSelection && (
                    <button
                      type="button"
                      onClick={onClearJoinPointSelection}
                      className="col-span-2 py-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[9px] font-bold text-[var(--studio-text-muted)] cursor-pointer"
                    >
                      إلغاء تحديد النقاط
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Vector Size (1..80px) & Dedicated Stroke/Fill Color with "بلا" (None) Option */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9.5px] font-bold text-[var(--studio-text)] whitespace-nowrap">
                حجم الفيكتور
              </span>
              <input
                type="range"
                min={1}
                max={80}
                step={1}
                value={vectorPen.strokeWidth}
                onChange={(e) => onChangeVectorPen({ strokeWidth: Number(e.target.value) })}
                className="studio-slider flex-1"
              />
              <input
                type="number"
                min={1}
                max={80}
                value={vectorPen.strokeWidth}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const v = Math.round(Number(e.target.value));
                  if (Number.isFinite(v)) {
                    onChangeVectorPen({ strokeWidth: Math.max(1, Math.min(80, v)) });
                  }
                }}
                aria-label="حجم خط الفيكتور"
                className="w-9 text-center font-mono text-[10px] bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded px-1 text-[var(--studio-text)] tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                dir="ltr"
              />
            </div>

            {/* Stroke Color & Fill Color cards with crisp "بلا" (None) option right beside each swatch */}
            <div data-preserve-size="true" className="grid grid-cols-2 gap-1.5">
              <div className="flex flex-col gap-1 p-1.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9.5px] font-bold text-[var(--studio-text)]">لون الخط</span>
                  <button
                    type="button"
                    onClick={() => onChangeVectorPen({ strokeEnabled: false })}
                    title="بلا خط خارجي"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                      !vectorPen.strokeEnabled
                        ? 'bg-rose-500/15 border-rose-500 text-rose-600'
                        : 'bg-[var(--studio-panel)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                    }`}
                  >
                    بلا
                  </button>
                </div>
                <label className="relative flex items-center justify-between gap-1.5 cursor-pointer">
                  <div className="relative w-full h-5 rounded border border-[var(--studio-border)] overflow-hidden bg-white">
                    <input
                      type="color"
                      value={vectorPen.strokeColor}
                      onChange={(e) =>
                        onChangeVectorPen({ strokeColor: e.target.value, strokeEnabled: true })
                      }
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {vectorPen.strokeEnabled ? (
                      <div
                        className="w-full h-full"
                        style={{ backgroundColor: vectorPen.strokeColor }}
                      />
                    ) : (
                      <div className="w-full h-full bg-white relative">
                        <span
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(to top left, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </label>
              </div>

              <div className="flex flex-col gap-1 p-1.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)]">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9.5px] font-bold text-[var(--studio-text)]">لون التعبئة</span>
                  <button
                    type="button"
                    onClick={() => onChangeVectorPen({ fillEnabled: false })}
                    title="بلا تعبئة"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                      !vectorPen.fillEnabled
                        ? 'bg-rose-500/15 border-rose-500 text-rose-600'
                        : 'bg-[var(--studio-panel)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                    }`}
                  >
                    بلا
                  </button>
                </div>
                <label className="relative flex items-center justify-between gap-1.5 cursor-pointer">
                  <div className="relative w-full h-5 rounded border border-[var(--studio-border)] overflow-hidden bg-white">
                    <input
                      type="color"
                      value={vectorPen.fillColor}
                      onChange={(e) =>
                        onChangeVectorPen({ fillColor: e.target.value, fillEnabled: true })
                      }
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {vectorPen.fillEnabled ? (
                      <div
                        className="w-full h-full"
                        style={{ backgroundColor: vectorPen.fillColor }}
                      />
                    ) : (
                      <div className="w-full h-full bg-white relative">
                        <span
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(to top left, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => onChangeVectorPen({ strokeEnabled: !vectorPen.strokeEnabled })}
                className={`py-1 rounded border text-[9.5px] font-bold transition-colors cursor-pointer ${
                  vectorPen.strokeEnabled
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
                }`}
              >
                حدود
              </button>
              <button
                type="button"
                onClick={() => onChangeVectorPen({ fillEnabled: !vectorPen.fillEnabled })}
                className={`py-1 rounded border text-[9.5px] font-bold transition-colors cursor-pointer ${
                  vectorPen.fillEnabled
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
                }`}
              >
                تعبئة
              </button>
              <button
                type="button"
                onClick={() => onChangeVectorPen({ closed: !vectorPen.closed })}
                title="عند إغلاق المسار يتحوّل الخط تلقائياً إلى شكل معبأ"
                className={`py-1 rounded border text-[9.5px] font-bold transition-colors cursor-pointer ${
                  vectorPen.closed
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
                }`}
              >
                {vectorPen.closed ? 'شكل مغلق' : 'مغلق'}
              </button>
            </div>
          </div>

          {/* إزاحة الرسم عن الإصبع (رسم البنتول باللمس) */}
          <div className="rounded-lg p-2 border border-[var(--studio-border)] bg-[var(--studio-panel)] flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-bold text-[10px]">بُعد الرسم عن الإصبع</span>
              <button
                type="button"
                onClick={() => onChangeVectorPen({ touchOffsetX: 0, touchOffsetY: 0 })}
                className="px-1.5 py-0.5 rounded border border-[var(--studio-border)] text-[9px] text-[var(--studio-text-muted)] cursor-pointer"
              >
                تصفير
              </button>
            </div>
            {(
              [
                { key: 'touchOffsetX', label: 'X' },
                { key: 'touchOffsetY', label: 'Y' },
              ] as const
            ).map((f) => (
              <div key={f.key} className="flex items-center gap-1.5" dir="ltr">
                <span className="w-3 font-mono font-bold text-[10px]">{f.label}</span>
                <input
                  type="range"
                  min={-150}
                  max={150}
                  step={1}
                  value={vectorPen[f.key] ?? 0}
                  onChange={(e) => onChangeVectorPen({ [f.key]: Number(e.target.value) })}
                  className="flex-1 studio-slider"
                />
                <input
                  type="number"
                  min={-300}
                  max={300}
                  value={vectorPen[f.key] ?? 0}
                  onChange={(e) => onChangeVectorPen({ [f.key]: Number(e.target.value) || 0 })}
                  className="w-12 px-1 py-0.5 rounded border border-[var(--studio-border)] bg-[var(--studio-input)] font-mono text-[10px] text-center"
                />
              </div>
            ))}
            <div className="text-[9px] leading-snug text-[var(--studio-text-muted)]">
              الإصبع فقط (القلم بدون إزاحة). Y بالسالب = الرسم فوق الإصبع. إصبع ثانٍ يُسحب أثناء الرسم يحني آخر نقطة.
            </div>
          </div>

          {/* Ctrl+D Curve Pull / Tension Mode Card (iPad & Desktop) */}
          <button
            type="button"
            onClick={() => {
              if (!isVectorPenActive) onActivateVectorPen?.();
              onChangeVectorPen({ pullMode: !vectorPen.pullMode, editCornersMode: false });
            }}
            className={`w-full rounded-lg p-2 border text-right transition-all cursor-pointer flex flex-col gap-1 ${
              isPullModeActive
                ? 'bg-amber-500/15 border-amber-500 text-[var(--studio-text)] shadow-xs'
                : 'bg-[var(--studio-panel)] border-[var(--studio-border)] text-[var(--studio-text)] hover:border-amber-500/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 font-bold text-[10px]">
                <Magnet
                  className={`w-3 h-3 shrink-0 ${
                    isPullModeActive ? 'text-amber-500' : 'text-[var(--studio-text-muted)]'
                  }`}
                />
                <span>وضعية الشد لصنع الميلان</span>
              </span>
              <span
                dir="ltr"
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold ${
                  isPullModeActive
                    ? 'bg-amber-500 text-black'
                    : 'bg-[var(--studio-surface)] text-[var(--studio-text-muted)] border border-[var(--studio-border)]'
                }`}
              >
                Ctrl+D
              </span>
            </div>
          </button>

          {/* 4 Corner Types Selector (Applies globally, or to selected corner when editing!) */}
          <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--studio-text)]">
                {selectedVectorPointIdx !== null && vectorPen.editCornersMode
                  ? `الزاوية المحددة (#${selectedVectorPointIdx + 1})`
                  : 'نوع الزوايا (4 أنواع)'}
              </span>
              <span className="text-[9.5px] text-[var(--studio-text-muted)] font-mono">
                {
                  CORNER_STYLES.find(
                    (c) =>
                      c.id ===
                      (selectedVectorPointIdx !== null &&
                      vectorPen.editCornersMode &&
                      selectedVectorCornerStyle
                        ? selectedVectorCornerStyle
                        : vectorPen.cornerStyle)
                  )?.labelAr
                }
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {CORNER_STYLES.map((c) => {
                const effectiveStyle =
                  selectedVectorPointIdx !== null &&
                  vectorPen.editCornersMode &&
                  selectedVectorCornerStyle
                    ? selectedVectorCornerStyle
                    : vectorPen.cornerStyle;
                const active = effectiveStyle === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      if (
                        selectedVectorPointIdx !== null &&
                        vectorPen.editCornersMode &&
                        onUpdateSelectedVectorCorner
                      ) {
                        onUpdateSelectedVectorCorner({ cornerStyle: c.id });
                      } else {
                        onChangeVectorPen({ cornerStyle: c.id });
                      }
                    }}
                    className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-md border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0084ff] border-[#0084ff] text-white shadow-xs'
                        : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
                    }`}
                  >
                    <svg viewBox="0 0 26 26" className="w-5 h-5" aria-hidden="true">
                      <path
                        d={c.svgPath}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        strokeLinejoin={
                          c.id === 'round' ? 'round' : c.id === 'bevel' ? 'bevel' : 'miter'
                        }
                      />
                    </svg>
                    <span className="text-[9px] font-bold leading-none">{c.labelAr}</span>
                  </button>
                );
              })}
            </div>

            {/* Corner Radius Slider (for round / bevel / scallop) */}
            {(() => {
              const targetingNode =
                selectedVectorPointIdx !== null &&
                vectorPen.editCornersMode &&
                Boolean(onUpdateSelectedVectorCorner);
              const curStyle = targetingNode
                ? selectedVectorCornerStyle ?? vectorPen.cornerStyle
                : vectorPen.cornerStyle;
              const curRadius = targetingNode
                ? selectedVectorCornerRadius ?? vectorPen.cornerRadius
                : vectorPen.cornerRadius;
              return (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[9.5px] text-[var(--studio-text-muted)] whitespace-nowrap">
                    حجم الزاوية
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={64}
                    step={1}
                    disabled={curStyle === 'sharp'}
                    value={curRadius}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (targetingNode && onUpdateSelectedVectorCorner) {
                        onUpdateSelectedVectorCorner({ cornerRadius: val });
                      } else {
                        onChangeVectorPen({ cornerRadius: val });
                      }
                    }}
                    className="studio-slider flex-1 disabled:opacity-40"
                  />
                  <span className="font-mono text-[9.5px] w-7 text-center tabular-nums" dir="ltr">
                    {curStyle === 'sharp' ? '0' : `${curRadius}`}
                  </span>
                </div>
              );
            })()}

            {/* Per-Corner Actions when a Corner Vertex is selected */}
            {selectedVectorPointIdx !== null && vectorPenPointCount >= 2 && (
              <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[var(--studio-border-subtle)]">
                {onToggleSelectedCornerSmooth && (
                  <button
                    type="button"
                    onClick={onToggleSelectedCornerSmooth}
                    className="py-1 px-1.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[9.5px] font-bold text-[var(--studio-text)] cursor-pointer"
                  >
                    حادة ↔ منحنية
                  </button>
                )}
                {onDeleteSelectedVectorPoint && (
                  <button
                    type="button"
                    disabled={vectorPenPointCount <= 2}
                    onClick={onDeleteSelectedVectorPoint}
                    className="py-1 px-1.5 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-rose-500/15 hover:text-rose-500 disabled:opacity-35 text-[9.5px] font-bold text-[var(--studio-text)] cursor-pointer"
                  >
                    حذف الزاوية
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Vector Pen Path Commit / Undo / Clear / Download SVG Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={vectorPenPointCount === 0}
              onClick={onUndoVectorPenPoint}
              className="px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-40 text-[var(--studio-text)] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              <span>تراجع نقطة</span>
            </button>
            <button
              type="button"
              disabled={vectorPenPointCount === 0}
              onClick={onClearVectorPen}
              className="px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-rose-500/15 hover:text-rose-500 disabled:opacity-40 text-[var(--studio-text)] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>مسح</span>
            </button>
            <button
              type="button"
              disabled={vectorPenPointCount < 2}
              onClick={onCommitVectorPen}
              className="col-span-2 px-2 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {editingVectorLayerId ? 'حفظ تعديل الزوايا (Enter)' : 'تثبيت كطبقة فيكتور (Enter)'}
              </span>
            </button>
            {vectorPenPointCount >= 2 && onDownloadVectorPenSvg && (
              <button
                type="button"
                onClick={onDownloadVectorPenSvg}
                className="col-span-2 px-2 py-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>تنزيل المسار بصيغة SVG</span>
              </button>
            )}
          </div>

          {/* Shape-from-Shape Cut / Divide & Straight-Line Split Card */}
          {(onShapeBooleanOp || onShapeBlend || onActivateStraightLineSplit) && (
            <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] font-bold text-[var(--studio-text)] flex items-center gap-1">
                  <Scissors className="w-3 h-3 text-[var(--studio-accent)]" />
                  <span>قطع وتقسيم الأشكال</span>
                </span>
                {availableShapeLayers.length > 0 && (
                  <select
                    value={targetShapeLayerId}
                    onChange={(e) => setTargetShapeLayerId(e.target.value)}
                    aria-label="الشكل المستهدف"
                    className="max-w-[110px] truncate text-[9px] bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded px-1 py-0.5 text-[var(--studio-text)]"
                  >
                    <option value="">الشكل السفلي تلقائياً</option>
                    {availableShapeLayers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {onShapeBooleanOp && (
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={availableShapeLayers.length === 0}
                    onClick={() =>
                      onShapeBooleanOp('subtract', targetShapeLayerId || undefined)
                    }
                    className="px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-rose-500/12 hover:border-rose-500/50 disabled:opacity-40 text-[9.5px] font-bold text-[var(--studio-text)] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Scissors className="w-3 h-3 shrink-0" />
                    <span>قطع شكل من شكل</span>
                  </button>
                  <button
                    type="button"
                    disabled={availableShapeLayers.length === 0}
                    onClick={() =>
                      onShapeBooleanOp('divide', targetShapeLayerId || undefined)
                    }
                    className="px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[#0084ff]/12 hover:border-[#0084ff]/50 disabled:opacity-40 text-[9.5px] font-bold text-[var(--studio-text)] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <SplitSquareHorizontal className="w-3 h-3 shrink-0" />
                    <span>تقسيم شكل من شكل</span>
                  </button>
                  <button
                    type="button"
                    disabled={availableShapeLayers.length === 0}
                    onClick={() =>
                      onShapeBooleanOp('intersect', targetShapeLayerId || undefined)
                    }
                    className="px-2 py-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-40 text-[9px] font-bold text-[var(--studio-text)] cursor-pointer"
                  >
                    تقاطع
                  </button>
                  <button
                    type="button"
                    disabled={availableShapeLayers.length === 0}
                    onClick={() =>
                      onShapeBooleanOp('unite', targetShapeLayerId || undefined)
                    }
                    className="px-2 py-1 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-40 text-[9px] font-bold text-[var(--studio-text)] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Combine className="w-3 h-3 shrink-0" />
                    <span>توحيد</span>
                  </button>
                </div>
              )}

              {onShapeBlend && (
                <div className="rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] p-1.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9.5px] font-bold text-[var(--studio-text)] flex items-center gap-1">
                      <Blend className="w-3 h-3 text-[var(--studio-accent)]" />
                      <span>مزج شكلين (Blend)</span>
                    </span>
                    <label className="flex items-center gap-1 text-[9px] text-[var(--studio-text)]" title="عدد الأشكال الوسيطة بين الشكلين">
                      <span>الخطوات</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={blendSteps}
                        disabled={blendSmooth}
                        onChange={(e) => setBlendSteps(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
                        className="w-12 text-[9px] bg-[var(--studio-panel)] border border-[var(--studio-border)] rounded px-1 py-0.5 text-[var(--studio-text)] disabled:opacity-40"
                      />
                    </label>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={60}
                    value={Math.min(60, blendSteps)}
                    disabled={blendSmooth}
                    onChange={(e) => setBlendSteps(Number(e.target.value))}
                    aria-label="عدد خطوات المزج"
                    className="w-full accent-[var(--studio-accent)] disabled:opacity-40"
                  />
                  <div className="flex items-center gap-2 text-[9px] text-[var(--studio-text)]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={blendSmooth} onChange={(e) => setBlendSmooth(e.target.checked)} />
                      <span>تدرّج ناعم</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={blendSeparate} onChange={(e) => setBlendSeparate(e.target.checked)} />
                      <span>كل خطوة طبقة</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={availableShapeLayers.length === 0}
                    onClick={() =>
                      onShapeBlend(
                        { steps: blendSteps, smooth: blendSmooth, separateLayers: blendSeparate },
                        targetShapeLayerId || undefined
                      )
                    }
                    className="w-full px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-panel)] hover:bg-[var(--studio-accent)]/15 hover:border-[var(--studio-accent)] disabled:opacity-40 text-[9.5px] font-bold text-[var(--studio-text)] flex items-center justify-center gap-1 cursor-pointer"
                    title="الشكل الأول = المختار في القائمة (أو الطبقة تحت النشطة)، الشكل الثاني = الطبقة النشطة"
                  >
                    <Blend className="w-3 h-3 shrink-0" />
                    <span>امزج: الشكل الأول ← الشكل الثاني</span>
                  </button>
                </div>
              )}

              {onActivateStraightLineSplit && (
                <button
                  type="button"
                  onClick={onActivateStraightLineSplit}
                  className={`w-full px-2 py-1.5 rounded-md border text-[9.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isStraightLineSplitActive
                      ? 'bg-[#0084ff] border-[#0084ff] text-white shadow-xs'
                      : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
                  }`}
                >
                  <SplitSquareHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>تقسيم بواسطة خط مستقيم</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: Image to Vector + Smart Polygon Reduction */}
      {subTab === 'trace' && hasTraceProps && onCaptureActiveLayerCanvas && onInsertVectorizedSvg && (
        <ImageToVectorStudio
          activeColorHex={activeColorHex}
          onCaptureActiveLayerCanvas={onCaptureActiveLayerCanvas}
          onInsertVectorizedSvg={onInsertVectorizedSvg}
        />
      )}

      {/* SUB-TAB 3 (or fallback): 10 Arabic Calligraphy Brushes + Rotation Graph */}
      {(subTab === 'brushes' || (!hasVectorPenProps && !hasTraceProps)) && (
        <>
          {/* Row 1: Vector Conversion Actions + Rotation Disable Toggle + Nib Angle */}
          <div className={isSidebar ? 'flex flex-col gap-1.5' : 'flex flex-wrap items-center justify-between gap-2'}>
            <div className={isSidebar ? 'grid grid-cols-2 gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
              {/* Toggle Disable/Enable Brush Rotation */}
              <button
                type="button"
                onClick={() => onChangeBrush({ rotationEnabled: !brush.rotationEnabled })}
                title="تفعيل أو إلغاء ميزة استدارة والتفاتة الفرشة أثناء الرسم"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border flex items-center justify-center gap-1 transition-colors ${
                  isSidebar ? 'col-span-2' : ''
                } ${
                  brush.rotationEnabled
                    ? 'bg-[#0084ff] border-[#0084ff] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] line-through decoration-rose-400'
                }`}
              >
                <RotateCw className="w-3 h-3 shrink-0" />
                <span>{brush.rotationEnabled ? 'استدارة الفرشة: مفعّلة' : 'استدارة الفرشة: ملغاة'}</span>
              </button>

              {/* Auto-Estimate Rotation Profile from Base Path */}
              <button
                type="button"
                disabled={!hasCapturedStroke && !hasActiveVectorLayer}
                onClick={onAutoEstimateRotation}
                title="تحليل انحناء الخط الأساسي وتقدير نسبة التفاتات الفرشة آلياً على الرسم البياني"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-40 border border-[var(--studio-border)] text-[var(--studio-text)] flex items-center justify-center gap-1 transition-colors ${
                  isSidebar ? 'col-span-2' : ''
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#c8a96a] shrink-0" />
                <span>تقدير التفاتات آلي من المسار</span>
              </button>

              {/* Convert Stroke to Vector Path */}
              <button
                type="button"
                disabled={!hasCapturedStroke && !hasActiveVectorLayer}
                onClick={() => onConvertStrokeToVector('path')}
                title="تحويل الخط المرسوم إلى مسار فيكتور ناعم وتقدير الالتفاتات آلياً"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border flex items-center justify-center gap-1 disabled:opacity-40 transition-colors ${
                  activeVectorKind === 'path'
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
                }`}
              >
                <Spline className="w-3 h-3 shrink-0" />
                <span>مسار فيكتور</span>
              </button>

              {/* Convert Stroke to Vector Shape */}
              <button
                type="button"
                disabled={!hasCapturedStroke && !hasActiveVectorLayer}
                onClick={() => onConvertStrokeToVector('shape')}
                title="تحويل الخط المرسوم إلى شكل فيكتور مغلق (SVG Outline Shape)"
                className={`px-2 py-1 rounded-md text-[10px] font-semibold border flex items-center justify-center gap-1 disabled:opacity-40 transition-colors ${
                  activeVectorKind === 'shape'
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
                }`}
              >
                <Shapes className="w-3 h-3 shrink-0" />
                <span>شكل فيكتور</span>
              </button>

              {/* Export Vector SVG */}
              {hasActiveVectorLayer && (
                <button
                  type="button"
                  onClick={onDownloadVectorSvg}
                  title="تنزيل الشكل أو المسار الفيكتور بصيغة SVG"
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-1 transition-colors ${
                    isSidebar ? 'col-span-2' : ''
                  }`}
                >
                  <Download className="w-3 h-3 shrink-0" />
                  <span>تصدير SVG</span>
                </button>
              )}
            </div>

            {/* Nib Base Angle + Reset Curve */}
            <div className="flex items-center justify-between gap-2 text-[10px] pt-0.5">
              <span className="text-[var(--studio-text-muted)] whitespace-nowrap">زاوية القصبة</span>
              <input
                type="range"
                min={-90}
                max={90}
                step={1}
                value={brush.nibAngle}
                onChange={(e) => onChangeBrush({ nibAngle: Number(e.target.value) })}
                className={`studio-slider ${isSidebar ? 'flex-1' : 'w-16'}`}
              />
              <span className="font-mono tabular-nums w-8 text-center" dir="ltr">
                {brush.nibAngle}°
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeBrush({
                    rotationProfile: activeCallig
                      ? [...activeCallig.defaultProfile]
                      : [...DEFAULT_ROTATION_PROFILE],
                  })
                }
                title="تصفير الرسم البياني للافتراضي"
                className="p-1 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Row 2: Long Interactive Brush Rotation Profile Graph */}
          <div className="w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] px-2 py-1.5 flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
              <div className="flex items-center gap-1 min-w-0">
                <PenTool className="w-3 h-3 text-[#0084ff] shrink-0" />
                <span className="font-semibold text-[var(--studio-text)] truncate">
                  {isSidebar ? 'التفاتات الفرشة' : 'رسم بياني طويل لنسبة التفاتات الفرشة على طول المسار'}
                </span>
                {activeCallig && (
                  <span className="px-1.5 py-0.2 rounded bg-[#0084ff]/15 text-[#0084ff] font-semibold">
                    {activeCallig.nameAr}
                  </span>
                )}
              </div>
              <span className="text-[9.5px] text-[var(--studio-text-muted)]" dir="ltr">
                {brush.rotationEnabled
                  ? 'اسحب فوق المنحنى لتعديل الالتفاتة (-90° → +90°)'
                  : 'الاستدارة ملغاة (0° ثابت)'}
              </span>
            </div>

            <svg
              ref={graphSvgRef}
              viewBox={`0 0 ${vbW} ${vbH}`}
              preserveAspectRatio="none"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingGraphRef.current = true;
                updateStationFromClient(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingGraphRef.current) return;
                updateStationFromClient(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                draggingGraphRef.current = false;
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore
                }
              }}
              onPointerCancel={() => {
                draggingGraphRef.current = false;
              }}
              className={`w-full h-[74px] rounded bg-[var(--studio-input)] border border-[var(--studio-border-subtle)] touch-none cursor-crosshair select-none transition-opacity ${
                brush.rotationEnabled ? 'opacity-100' : 'opacity-55'
              }`}
            >
              <defs>
                <linearGradient id="rotGraphFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0084ff" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#0084ff" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                const y = padY + frac * innerH;
                return (
                  <line
                    key={idx}
                    x1={padX}
                    y1={y}
                    x2={vbW - padX}
                    y2={y}
                    stroke={idx === 2 ? 'rgba(148,163,184,0.55)' : 'rgba(148,163,184,0.18)'}
                    strokeWidth={idx === 2 ? 1.1 : 0.75}
                    strokeDasharray={idx === 2 ? '4 3' : undefined}
                  />
                );
              })}

              {[0, 0.2, 0.4, 0.6, 0.8, 1].map((frac, idx) => {
                const x = padX + frac * innerW;
                return (
                  <line
                    key={idx}
                    x1={x}
                    y1={padY}
                    x2={x}
                    y2={vbH - padY}
                    stroke="rgba(148,163,184,0.16)"
                    strokeWidth={0.75}
                  />
                );
              })}

              <text x={3} y={padY + 4} fontSize="8" fill="rgba(148,163,184,0.85)" fontFamily="monospace">
                +90°
              </text>
              <text x={5} y={midY + 3} fontSize="8" fill="rgba(148,163,184,0.85)" fontFamily="monospace">
                0°
              </text>
              <text x={3} y={vbH - padY + 2} fontSize="8" fill="rgba(148,163,184,0.85)" fontFamily="monospace">
                -90°
              </text>

              {areaPath && brush.rotationEnabled && <path d={areaPath} fill="url(#rotGraphFill)" />}

              {curvePath && (
                <path
                  d={curvePath}
                  fill="none"
                  stroke={brush.rotationEnabled ? '#0084ff' : '#94a3b8'}
                  strokeWidth={2.2}
                  strokeDasharray={brush.rotationEnabled ? undefined : '5 4'}
                />
              )}

              {coords.map((pt, i) => (
                <g key={i}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={3.5}
                    fill={brush.rotationEnabled ? '#ffffff' : '#64748b'}
                    stroke={brush.rotationEnabled ? '#0084ff' : '#94a3b8'}
                    strokeWidth={1.6}
                  />
                </g>
              ))}
            </svg>
          </div>

          {/* Row 3: 10 Built-in Arabic Calligraphy Brushes Visual Cards */}
          <div className={isSidebar ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-2 sm:grid-cols-5 gap-1.5'}>
            {ARABIC_CALLIGRAPHY_BRUSHES.map((preset) => {
              const isSelected =
                brush.preset === 'calligraphy' && brush.calligraphyId === preset.id;
              const preview = buildBrushPreviewSvgPath(preset);

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectCalligraphyBrush(preset.id)}
                  title={`${preset.nameAr} — ${preset.nameEn}`}
                  className={`group relative rounded-lg px-2 py-1.5 border text-right transition-all flex flex-col gap-0.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#0084ff] border-[#0084ff] text-white shadow-sm'
                      : 'bg-[#f4f5f7] dark:bg-[#23262d] border-[var(--studio-border)] text-[#18191c] dark:text-[#eef0f4] hover:border-[#0084ff]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10.5px] font-bold truncate leading-tight">
                      {preset.nameAr}
                    </span>
                    <PenTool
                      className={`w-2.5 h-2.5 shrink-0 ${
                        isSelected ? 'text-white/90' : 'text-[#64748b] dark:text-[#9aa0ac]'
                      }`}
                    />
                  </div>

                  <svg
                    viewBox="0 0 164 42"
                    className="w-full h-7 overflow-visible"
                    aria-hidden="true"
                  >
                    {preset.style === 'shadow' && (
                      <path
                        d={preview.outlineD}
                        transform="translate(2.5, 4.5)"
                        fill={isSelected ? 'rgba(255,255,255,0.42)' : 'rgba(100,116,139,0.52)'}
                      />
                    )}
                    {preset.style === 'twin' ? (
                      <>
                        <path
                          d={preview.leftD}
                          fill="none"
                          stroke={isSelected ? '#ffffff' : 'currentColor'}
                          strokeWidth={1.6}
                          strokeLinecap="round"
                        />
                        <path
                          d={preview.rightD}
                          fill="none"
                          stroke={isSelected ? '#ffffff' : 'currentColor'}
                          strokeWidth={1.4}
                          strokeLinecap="round"
                        />
                      </>
                    ) : preset.style === 'broken' ? (
                      <>
                        <path
                          d={preview.leftD}
                          fill="none"
                          stroke={isSelected ? '#ffffff' : 'currentColor'}
                          strokeWidth={1.7}
                          strokeDasharray="6 3"
                          strokeLinecap="round"
                        />
                        <path
                          d={preview.rightD}
                          fill="none"
                          stroke={isSelected ? 'rgba(255,255,255,0.75)' : 'currentColor'}
                          strokeOpacity={0.7}
                          strokeWidth={1.3}
                          strokeDasharray="4 4"
                          strokeLinecap="round"
                        />
                      </>
                    ) : (
                      <path
                        d={preview.outlineD}
                        fill={isSelected ? '#ffffff' : 'currentColor'}
                      />
                    )}
                  </svg>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
