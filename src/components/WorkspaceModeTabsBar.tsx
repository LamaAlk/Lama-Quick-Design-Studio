import React from 'react';
import {
  EffectMaskShape,
  ShapeBooleanOp,
  ToolId,
  VectorPenSettings,
  WorkspaceModeTab,
} from '../types/editor';
import {
  Blend,
  BookOpen,
  Box,
  Check,
  CircleMinus,
  CirclePlus,
  Minus,
  Spline,
  Triangle,
  Unlink2,
  Crop,
  Download,
  Eraser,
  Eye,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  MousePointer2,
  PaintBucket,
  Palette,
  PenTool,
  Pipette,
  Repeat,
  Scissors,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  SplitSquareHorizontal,
  SquareDashedMousePointer,
  Wand2,
} from 'lucide-react';

interface WorkspaceModeTabsBarProps {
  activeTab: WorkspaceModeTab;
  onSelectTab: (tab: WorkspaceModeTab) => void;
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  // Vector tab actions
  onOpenVectorShapes: () => void;
  onOpenVectorBrushes: () => void;
  onOpenPatternBrush?: () => void;
  onApplyPatternToPath?: () => void;
  canApplyPatternToPath?: boolean;
  onOpenRevolve3D: () => void;
  onOpenImageToVector: () => void;
  onExportVectorSvg: () => void;
  // Effects tab actions
  onAddMovingBlurLens: (shape?: EffectMaskShape) => void;
  onAddMultiEffectStackLayer: () => void;
  onAddContainerMaskShape: (shape: 'heart' | 'circle' | 'rounded') => void;
  canToggleClipToBelow: boolean;
  isClippedToBelow: boolean;
  onToggleClipToBelow: () => void;
  // Photo tab actions
  hasSelection: boolean;
  onSelectionToMask: () => void;
  onBackgroundRemove: () => void;
  onOpenColorFilters: () => void;
  // 3D & Materials tab actions
  isLeather3DOpen: boolean;
  onToggleLeather3D: () => void;
  isMaterialForgeOpen: boolean;
  onToggleMaterialForge: () => void;
  onOpen3DAnglesDrawer: () => void;
  onOpenCodeStyleDrawer: () => void;
  // Vector Size, Color & Corner Editing right from the start
  vectorPen?: VectorPenSettings;
  onChangeVectorPen?: (patch: Partial<VectorPenSettings>) => void;
  vectorPenPointCount?: number;
  canEditActiveVectorCorners?: boolean;
  onEditVectorCorners?: () => void;
  onToggleJoinPointsMode?: () => void;
  /** null = لا توجد نقطة محددة */
  selectedPointCurved?: boolean | null;
  selectedPointSharp?: boolean;
  onAddVectorPoint?: () => void;
  onRemoveVectorPoint?: () => void;
  onSetCornerState?: (state: 'sharp' | 'smooth') => void;
  onSeparateVectorPoint?: () => void;
  onCutVectorSegment?: () => void;
  showPointChipsOnDesktop?: boolean;
  onShapeBooleanOp?: (op: ShapeBooleanOp) => void;
  onShapeBlend?: (opts: { steps: number; smooth: boolean; separateLayers: boolean }) => void;
  canBooleanShapes?: boolean;
  onCommitVectorPen?: () => void;
}

const TOP_TABS: {
  id: WorkspaceModeTab;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'all',
    label: 'الكل',
    subtitle: 'إظهار جميع الأدوات والألواح معاً',
    icon: <LayoutGrid className="w-3 h-3 shrink-0" />,
  },
  {
    id: 'vector',
    label: 'فيكتور و SVG',
    subtitle: 'رسم، قطع، تحرير SVG، تحويل صور',
    icon: <PenTool className="w-3 h-3 shrink-0" />,
  },
  {
    id: 'effects',
    label: 'المؤثرات والماسك',
    subtitle: 'ضبابية متحركة ومجموعة مؤثرات وماسك حاوي',
    icon: <Sparkles className="w-3 h-3 shrink-0" />,
  },
  {
    id: 'photo',
    label: 'معالجة الصورة',
    subtitle: 'قص، تحديد، ماسك، ألوان وفلاتر',
    icon: <Crop className="w-3 h-3 shrink-0" />,
  },
  {
    id: 'materials3d',
    label: 'ثريدي وخامات',
    subtitle: 'خامات 3D للكتب، متيريال، زوايا 3D',
    icon: <Box className="w-3 h-3 shrink-0" />,
  },
];

export const WorkspaceModeTabsBar: React.FC<WorkspaceModeTabsBarProps> = ({
  activeTab,
  onSelectTab,
  activeTool,
  onSelectTool,
  onOpenVectorShapes,
  onOpenVectorBrushes,
  onOpenPatternBrush,
  onApplyPatternToPath,
  canApplyPatternToPath = false,
  onOpenRevolve3D,
  onOpenImageToVector,
  onExportVectorSvg,
  onAddMovingBlurLens,
  onAddMultiEffectStackLayer,
  onAddContainerMaskShape,
  canToggleClipToBelow,
  isClippedToBelow,
  onToggleClipToBelow,
  hasSelection,
  onSelectionToMask,
  onBackgroundRemove,
  onOpenColorFilters,
  isLeather3DOpen,
  onToggleLeather3D,
  isMaterialForgeOpen,
  onToggleMaterialForge,
  onOpen3DAnglesDrawer,
  onOpenCodeStyleDrawer,
  vectorPen,
  onChangeVectorPen,
  vectorPenPointCount = 0,
  canEditActiveVectorCorners = false,
  onEditVectorCorners,
  onToggleJoinPointsMode,
  selectedPointCurved = null,
  selectedPointSharp = false,
  onAddVectorPoint,
  onRemoveVectorPoint,
  onSetCornerState,
  onSeparateVectorPoint,
  onCutVectorSegment,
  showPointChipsOnDesktop = false,
  onShapeBooleanOp,
  onShapeBlend,
  canBooleanShapes = false,
  onCommitVectorPen,
}) => {
  return (
    <div
      dir="rtl"
      className="bg-[var(--studio-panel-alt)] border-b border-[var(--studio-border)] shrink-0 select-none z-20 flex flex-col"
    >
      {/* Curved Folder Tab Row (Inverted-Fillet Active Tab + Centered Bottom Indicator) */}
      <div className="px-3 pt-1.5 flex items-end justify-between gap-2">
        <div
          role="tablist"
          aria-label="تبويبات مساحة العمل"
          data-preserve-size="true"
          className="inline-flex items-end bg-[var(--studio-panel)] rounded-t-[14px] px-2.5 pt-0.5 max-w-full overflow-x-auto no-scrollbar"
        >
          {TOP_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                title={tab.subtitle}
                className={`relative px-3.5 pt-1.5 pb-2 text-[11px] flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] font-bold rounded-t-[12px] z-10'
                    : 'bg-transparent text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] font-medium rounded-t-[12px]'
                }`}
              >
                {/* Left Concave Inverted-Fillet Shoulder */}
                {isActive && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 10 10"
                    className="pointer-events-none absolute bottom-0 -left-[10px] w-[10px] h-[10px]"
                  >
                    <path d="M 10 0 L 10 10 L 0 10 A 10 10 0 0 0 10 0 Z" fill="var(--studio-surface)" />
                  </svg>
                )}
                {/* Right Concave Inverted-Fillet Shoulder */}
                {isActive && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 10 10"
                    className="pointer-events-none absolute bottom-0 -right-[10px] w-[10px] h-[10px]"
                  >
                    <path d="M 0 0 L 0 10 L 10 10 A 10 10 0 0 1 0 0 Z" fill="var(--studio-surface)" />
                  </svg>
                )}

                {tab.icon}
                <span>{tab.label}</span>

                {/* Crisp Centered Active Bottom Indicator Pill */}
                {isActive && (
                  <span className="pointer-events-none absolute bottom-[3px] left-1/2 -translate-x-1/2 w-7 h-[2px] rounded-full bg-[var(--studio-text)]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Seamless Elevated Surface Strip Merging Directly Under the Active Curved Tab */}
      <div
        className={`bg-[var(--studio-surface)] px-3 flex items-center gap-1 overflow-x-auto no-scrollbar ${
          activeTab === 'vector' ? 'flex-wrap ' : ''
        }${
          activeTab === 'all' ? 'h-[3px]' : 'py-1'
        }`}
      >
        {activeTab === 'vector' && (
          <>
            <QuickChip
              active={activeTool === 'vector-pen' && !vectorPen?.editCornersMode}
              onClick={() => {
                onChangeVectorPen?.({ editCornersMode: false, pullMode: false });
                onSelectTool('vector-pen');
              }}
              icon={<PenTool className="w-3 h-3" />}
              label="رسم فيكتور"
            />
            {onEditVectorCorners && (
              <QuickChip
                active={
                  activeTool === 'vector-pen' &&
                  Boolean(vectorPen?.editCornersMode) &&
                  !vectorPen?.joinPointsMode
                }
                disabled={vectorPenPointCount < 2 && !canEditActiveVectorCorners}
                onClick={onEditVectorCorners}
                icon={<MousePointer2 className="w-3 h-3" />}
                label="تحرير الزوايا"
              />
            )}
            {onToggleJoinPointsMode && (
              <QuickChip
                active={activeTool === 'vector-pen' && Boolean(vectorPen?.joinPointsMode)}
                onClick={onToggleJoinPointsMode}
                icon={<Link2 className="w-3 h-3" />}
                label="دمج/توصيل نقاط"
              />
            )}
            <div className={showPointChipsOnDesktop ? 'contents' : 'contents md:hidden'}>
            {onAddVectorPoint && (
              <QuickChip
                disabled={vectorPenPointCount < 2}
                onClick={onAddVectorPoint}
                icon={<CirclePlus className="w-3 h-3" />}
                label="إضافة نقطة"
              />
            )}
            {onRemoveVectorPoint && (
              <QuickChip
                disabled={selectedPointCurved === null || vectorPenPointCount <= 2}
                onClick={onRemoveVectorPoint}
                icon={<CircleMinus className="w-3 h-3" />}
                label="إزالة نقطة"
              />
            )}
            {onSetCornerState && (
              <>
                <QuickChip
                  active={selectedPointSharp}
                  disabled={selectedPointCurved === null}
                  onClick={() => onSetCornerState('sharp')}
                  icon={<Triangle className="w-3 h-3" />}
                  label="زاوية حادة"
                />
                <QuickChip
                  active={selectedPointCurved === true}
                  disabled={selectedPointCurved === null}
                  onClick={() => onSetCornerState('smooth')}
                  icon={<Spline className="w-3 h-3" />}
                  label="زاوية منحنية"
                />
              </>
            )}
            {onSeparateVectorPoint && (
              <QuickChip
                disabled={selectedPointCurved === null}
                onClick={onSeparateVectorPoint}
                icon={<Unlink2 className="w-3 h-3" />}
                label="فصل نقطة"
              />
            )}
            {onCutVectorSegment && (
              <QuickChip
                disabled={selectedPointCurved === null}
                onClick={onCutVectorSegment}
                icon={<Minus className="w-3 h-3" />}
                label="قطع خط"
              />
            )}
            </div>
            {vectorPen && onChangeVectorPen && (
              <div
                data-preserve-size="true"
                className="flex items-center gap-1.5 px-1.5 py-0.5 rounded border border-[var(--studio-border)] bg-[var(--studio-panel-alt)] shrink-0"
              >
                <span className="text-[9.5px] font-bold text-[var(--studio-text-muted)]">الحجم</span>
                <input
                  type="range"
                  min={1}
                  max={80}
                  step={1}
                  value={vectorPen.strokeWidth}
                  onChange={(e) => onChangeVectorPen({ strokeWidth: Number(e.target.value) })}
                  title="حجم / سماكة خط الفيكتور"
                  className="studio-slider w-14"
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
                  aria-label="حجم الفيكتور"
                  className="w-7 text-center font-mono text-[10px] bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded px-0.5 text-[var(--studio-text)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="w-px h-3.5 bg-[var(--studio-border)]" />
                <div className="flex items-center gap-1">
                  <label
                    title="لون خط الفيكتور"
                    className="flex items-center gap-1 cursor-pointer text-[9.5px] font-bold text-[var(--studio-text)]"
                  >
                    <span className="relative w-4 h-4 rounded border border-[var(--studio-border)] overflow-hidden bg-white inline-block shrink-0">
                      <input
                        type="color"
                        value={vectorPen.strokeColor}
                        onChange={(e) =>
                          onChangeVectorPen({ strokeColor: e.target.value, strokeEnabled: true })
                        }
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      {vectorPen.strokeEnabled ? (
                        <span
                          className="block w-full h-full"
                          style={{ backgroundColor: vectorPen.strokeColor }}
                        />
                      ) : (
                        <span
                          className="block w-full h-full"
                          style={{
                            background:
                              'linear-gradient(to top left, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))',
                          }}
                        />
                      )}
                    </span>
                    <span>خط</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeVectorPen({ strokeEnabled: false })}
                    title="بلا خط خارجي"
                    className={`px-1 py-0.5 rounded text-[9px] font-bold border cursor-pointer leading-none ${
                      !vectorPen.strokeEnabled
                        ? 'bg-rose-500/15 border-rose-500 text-rose-600'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                    }`}
                  >
                    بلا
                  </button>
                </div>
                <span className="w-px h-3.5 bg-[var(--studio-border)]" />
                <div className="flex items-center gap-1">
                  <label
                    title="لون تعبئة الفيكتور"
                    className="flex items-center gap-1 cursor-pointer text-[9.5px] font-bold text-[var(--studio-text)]"
                  >
                    <span className="relative w-4 h-4 rounded border border-[var(--studio-border)] overflow-hidden bg-white inline-block shrink-0">
                      <input
                        type="color"
                        value={vectorPen.fillColor}
                        onChange={(e) =>
                          onChangeVectorPen({ fillColor: e.target.value, fillEnabled: true })
                        }
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      {vectorPen.fillEnabled ? (
                        <span
                          className="block w-full h-full"
                          style={{ backgroundColor: vectorPen.fillColor }}
                        />
                      ) : (
                        <span
                          className="block w-full h-full"
                          style={{
                            background:
                              'linear-gradient(to top left, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))',
                          }}
                        />
                      )}
                    </span>
                    <span>تعبئة</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeVectorPen({ fillEnabled: false })}
                    title="بلا تعبئة"
                    className={`px-1 py-0.5 rounded text-[9px] font-bold border cursor-pointer leading-none ${
                      !vectorPen.fillEnabled
                        ? 'bg-rose-500/15 border-rose-500 text-rose-600'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                    }`}
                  >
                    بلا
                  </button>
                </div>
              </div>
            )}
            {vectorPenPointCount >= 2 && onCommitVectorPen && (
              <QuickChip
                active
                onClick={onCommitVectorPen}
                icon={<Check className="w-3 h-3" />}
                label="تثبيت"
              />
            )}
            <QuickChip
              active={activeTool === 'slice-line'}
              onClick={() => onSelectTool('slice-line')}
              icon={<SplitSquareHorizontal className="w-3 h-3" />}
              label="تقسيم بخط مستقيم"
            />
            {onShapeBooleanOp && (
              <>
                <QuickChip
                  disabled={!canBooleanShapes}
                  onClick={() => onShapeBooleanOp('subtract')}
                  icon={<Scissors className="w-3 h-3" />}
                  label="قطع شكل من شكل"
                />
                <QuickChip
                  disabled={!canBooleanShapes}
                  onClick={() => onShapeBooleanOp('divide')}
                  icon={<SplitSquareHorizontal className="w-3 h-3" />}
                  label="تقسيم شكلين"
                />
              </>
            )}
            {onShapeBlend && (
              <QuickChip
                disabled={!canBooleanShapes}
                onClick={() => onShapeBlend({ steps: 8, smooth: false, separateLayers: false })}
                icon={<Blend className="w-3 h-3" />}
                label="مزج شكلين"
              />
            )}
            <QuickChip
              active={activeTool === 'pen-bezier'}
              onClick={() => onSelectTool('pen-bezier')}
              icon={<PenTool className="w-3 h-3" />}
              label="منحنى بيزيه"
            />
            <QuickChip
              onClick={onOpenVectorShapes}
              icon={<Shapes className="w-3 h-3" />}
              label="أشكال وقلب"
            />
            {onOpenPatternBrush && (
              <QuickChip
                active={activeTool === 'pattern-brush'}
                onClick={onOpenPatternBrush}
                icon={<Repeat className="w-3 h-3" />}
                label="فرشاة النمط"
              />
            )}
            {onApplyPatternToPath && (
              <QuickChip
                disabled={!canApplyPatternToPath}
                onClick={onApplyPatternToPath}
                icon={<Sparkles className="w-3 h-3" />}
                label="مسار النمط"
              />
            )}
            <QuickChip
              onClick={onOpenVectorBrushes}
              icon={<Sparkles className="w-3 h-3" />}
              label="فرش الخط"
            />
            <QuickChip
              onClick={onOpenRevolve3D}
              icon={<Box className="w-3 h-3" />}
              label="تدوير 3D SVG"
            />
            <QuickChip
              onClick={onOpenImageToVector}
              icon={<ImageIcon className="w-3 h-3" />}
              label="صورة ← فيكتور تدرجي"
            />
            <QuickChip
              onClick={onExportVectorSvg}
              icon={<Download className="w-3 h-3" />}
              label="تصدير SVG"
            />
          </>
        )}

        {activeTab === 'effects' && (
          <>
            <QuickChip
              onClick={() => onAddMovingBlurLens('circle')}
              icon={<Sparkles className="w-3 h-3" />}
              label="+ عدسة ضبابية متحركة"
            />
            <QuickChip
              onClick={onAddMultiEffectStackLayer}
              icon={<SlidersHorizontal className="w-3 h-3" />}
              label="+ مجموعة مؤثرات في طبقة"
            />
            <QuickChip
              onClick={() => onAddContainerMaskShape('heart')}
              icon={<Heart className="w-3 h-3" />}
              label="+ ماسك شكل قلب"
            />
            <QuickChip
              onClick={() => onAddContainerMaskShape('rounded')}
              icon={<Layers className="w-3 h-3" />}
              label="+ ماسك بطاقة ناعمة"
            />
            <QuickChip
              active={isClippedToBelow}
              disabled={!canToggleClipToBelow}
              onClick={onToggleClipToBelow}
              icon={<Eye className="w-3 h-3" />}
              label={isClippedToBelow ? '↳ مقصوص داخل الماسك ✓' : '↳ قص داخل الشكل أسفلها'}
            />
            <QuickChip
              active={activeTool === 'move'}
              onClick={() => onSelectTool('move')}
              icon={<MousePointer2 className="w-3 h-3" />}
              label="تحريك العدسة"
            />
          </>
        )}

        {activeTab === 'photo' && (
          <>
            <QuickChip
              active={activeTool === 'select-rect'}
              onClick={() => onSelectTool('select-rect')}
              icon={<SquareDashedMousePointer className="w-3 h-3" />}
              label="تحديد مربع"
            />
            <QuickChip
              active={activeTool === 'magic-wand'}
              onClick={() => onSelectTool('magic-wand')}
              icon={<Wand2 className="w-3 h-3" />}
              label="عصا سحرية"
            />
            <QuickChip
              active={activeTool === 'crop-rect'}
              onClick={() => onSelectTool('crop-rect')}
              icon={<Crop className="w-3 h-3" />}
              label="قص وتأطير"
            />
            <QuickChip
              active={activeTool === 'slice-polygon'}
              onClick={() => onSelectTool('slice-polygon')}
              icon={<Scissors className="w-3 h-3" />}
              label="قص مضلع"
            />
            <QuickChip
              disabled={!hasSelection}
              onClick={onSelectionToMask}
              icon={<Layers className="w-3 h-3" />}
              label="تحويل التحديد لماسك"
            />
            <QuickChip
              onClick={onBackgroundRemove}
              icon={<Eraser className="w-3 h-3" />}
              label="حذف الخلفية"
            />
            <QuickChip
              active={activeTool === 'fill'}
              onClick={() => onSelectTool('fill')}
              icon={<PaintBucket className="w-3 h-3" />}
              label="تعبئة"
            />
            <QuickChip
              active={activeTool === 'eyedropper'}
              onClick={() => onSelectTool('eyedropper')}
              icon={<Pipette className="w-3 h-3" />}
              label="قطارة لون"
            />
            <QuickChip
              onClick={onOpenColorFilters}
              icon={<Palette className="w-3 h-3" />}
              label="فلاتر واستبدال ألوان"
            />
          </>
        )}

        {activeTab === 'materials3d' && (
          <>
            <QuickChip
              active={isLeather3DOpen}
              onClick={onToggleLeather3D}
              icon={<BookOpen className="w-3 h-3" />}
              label="خامات 3D · جلد الحيوانات للكتب"
            />
            <QuickChip
              active={isMaterialForgeOpen}
              onClick={onToggleMaterialForge}
              icon={<Layers className="w-3 h-3" />}
              label="صانع المتيريال PBR"
            />
            <QuickChip
              onClick={onOpen3DAnglesDrawer}
              icon={<Box className="w-3 h-3" />}
              label="زوايا 3D للطبقات"
            />
            <QuickChip
              onClick={onOpenCodeStyleDrawer}
              icon={<Sparkles className="w-3 h-3" />}
              label="أكواد ستايل SVG"
            />
          </>
        )}
      </div>
    </div>
  );
};

const QuickChip: React.FC<{
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = ({ icon, label, active, disabled, onClick }) => {
  const tone = active
    ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
    : 'bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-6 px-2 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${tone}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};
