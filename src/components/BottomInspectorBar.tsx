import React, { useEffect, useRef, useState } from 'react';
import {
  BrushPresetId,
  BrushSettings,
  CloneStampSettings,
  CropRect,
  FillMode,
  LibraryImageItem,
  SelectionBooleanMode,
  ToolId,
} from '../types/editor';
import {
  Check,
  Crop,
  Crosshair,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Globe,
  Images,
  Layers,
  PaintBucket,
  Paintbrush,
  PenTool,
  Pipette,
  RotateCw,
  Scissors,
  Sparkles,
  SquareDashedMousePointer,
  SquareMinus,
  SquarePlus,
  SquaresIntersect,
  SquaresUnite,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

type InspectorTabId = 'brush' | 'fill' | 'library' | 'selection' | 'crop';

interface BottomInspectorBarProps {
  activeTool: ToolId;
  brush: BrushSettings;
  onChangeBrush: (patch: Partial<BrushSettings>) => void;
  cloneSettings: CloneStampSettings;
  onChangeCloneSettings: (patch: Partial<CloneStampSettings>) => void;
  tolerance: number;
  onChangeTolerance: (val: number) => void;
  wandContiguous: boolean;
  onToggleWandContiguous: () => void;
  cropByColorKeepMatched: boolean;
  onToggleCropByColorMode: () => void;
  selectionMode: SelectionBooleanMode;
  onChangeSelectionMode: (mode: SelectionBooleanMode) => void;
  hasSelection: boolean;
  onSaveSelectionToLayer: (eraseOutside: boolean) => void;
  onSelectionToLayerMask: () => void;
  onSelectionToEffectLayer: () => void;
  onEraseWithSelection: (eraseOutside: boolean) => void;
  onBackgroundRemoveCrop: () => void;
  onClearSelection: () => void;
  pendingCropRect: CropRect | null;
  onApplyRectCrop: () => void;
  onCancelRectCrop: () => void;
  bezierPointCount: number;
  onFinalizeBezier: () => void;
  polygonSelectCount: number;
  onFinalizePolygonSelect: () => void;
  polygonSliceCount: number;
  onFinalizePolygonSlice: () => void;
  // Built-in Image Library (populated via Ctrl in Split Web Browser or local upload)
  libraryImages: LibraryImageItem[];
  onInsertLibraryImage: (item: LibraryImageItem) => void;
  onDeleteLibraryImage: (id: string) => void;
  onUploadToLibrary: (file: File) => void;
  onOpenSplitBrowser: () => void;
  onOpenCalligraphyTab?: () => void;
  // Fill & Eyedropper Controls
  activeColorHex?: string;
  fillMode?: FillMode;
  onChangeFillMode?: (mode: FillMode) => void;
  onSelectTool?: (tool: ToolId) => void;
  onFillSelectionNow?: () => void;
  // User-resizable height
  panelHeight?: number | null;
}

const PRESET_LIST: { id: BrushPresetId; label: string }[] = [
  { id: 'soft-round', label: 'Soft' },
  { id: 'hard-edge', label: 'Hard' },
  { id: 'airbrush', label: 'Air' },
  { id: 'calligraphy', label: 'Callig' },
  { id: 'scatter', label: 'Scatter' },
];

export const BottomInspectorBar: React.FC<BottomInspectorBarProps> = ({
  activeTool,
  brush,
  onChangeBrush,
  cloneSettings,
  onChangeCloneSettings,
  tolerance,
  onChangeTolerance,
  wandContiguous,
  onToggleWandContiguous,
  cropByColorKeepMatched,
  onToggleCropByColorMode,
  selectionMode,
  onChangeSelectionMode,
  hasSelection,
  onSaveSelectionToLayer,
  onSelectionToLayerMask,
  onSelectionToEffectLayer,
  onEraseWithSelection,
  onBackgroundRemoveCrop,
  onClearSelection,
  pendingCropRect,
  onApplyRectCrop,
  onCancelRectCrop,
  bezierPointCount,
  onFinalizeBezier,
  polygonSelectCount,
  onFinalizePolygonSelect,
  polygonSliceCount,
  onFinalizePolygonSlice,
  libraryImages,
  onInsertLibraryImage,
  onDeleteLibraryImage,
  onUploadToLibrary,
  onOpenSplitBrowser,
  onOpenCalligraphyTab,
  activeColorHex = '#1f1f1f',
  fillMode = 'selection',
  onChangeFillMode,
  onSelectTool,
  onFillSelectionNow,
  panelHeight,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTabId>('brush');
  const libraryUploadRef = useRef<HTMLInputElement | null>(null);

  // Smart tab switching when user picks a specific tool category
  useEffect(() => {
    if (activeTool === 'fill') {
      setActiveTab('fill');
    } else if (
      activeTool === 'brush' ||
      activeTool === 'eraser' ||
      activeTool === 'restore' ||
      activeTool === 'healing-brush' ||
      activeTool === 'clone-stamp'
    ) {
      setActiveTab('brush');
    } else if (
      activeTool === 'magic-wand' ||
      activeTool === 'select-brush' ||
      activeTool === 'lasso' ||
      activeTool === 'select-polygon' ||
      activeTool === 'select-split-line' ||
      activeTool === 'select-rect' ||
      activeTool === 'select-circle' ||
      activeTool === 'pen-bezier'
    ) {
      setActiveTab('selection');
    } else if (
      activeTool === 'crop-rect' ||
      activeTool === 'crop-color' ||
      activeTool === 'slice-line' ||
      activeTool === 'slice-polygon'
    ) {
      setActiveTab('crop');
    }
  }, [activeTool]);

  return (
    <div
      style={{
        height: panelHeight
          ? `${panelHeight}px`
          : 'var(--studio-keyboard-dock-height, 132px)',
      }}
      className="hidden md:flex flex-col shrink-0 bg-[var(--studio-panel-alt)] border-t border-[var(--studio-border)] select-none overflow-hidden"
    >
      {/* Clean Tab Headers Strip (Zero Scrollbar) */}
      <div className="flex items-center justify-between gap-2 px-3 pt-1.5 border-b border-[var(--studio-border-subtle)] bg-[var(--studio-panel)] shrink-0">
        <div className="flex items-center gap-1">
          <TabHeader
            active={activeTab === 'brush'}
            onClick={() => {
              setActiveTab('brush');
              if (
                activeTool !== 'brush' &&
                activeTool !== 'eraser' &&
                activeTool !== 'restore' &&
                activeTool !== 'healing-brush' &&
                activeTool !== 'clone-stamp'
              ) {
                onSelectTool?.('brush');
              }
            }}
            icon={<Paintbrush className="w-3 h-3" />}
            label="الفرشاة"
          />
          <TabHeader
            active={activeTab === 'fill' || activeTool === 'fill'}
            onClick={() => {
              setActiveTab('fill');
              onSelectTool?.('fill');
            }}
            icon={<PaintBucket className="w-3 h-3" />}
            label="تعبئة (G)"
          />
          <TabHeader
            active={activeTab === 'library'}
            onClick={() => setActiveTab('library')}
            icon={<Images className="w-3 h-3" />}
            label="مكتبة الصور"
            badge={libraryImages.length > 0 ? `${libraryImages.length}` : undefined}
          />
          <TabHeader
            active={activeTab === 'selection'}
            onClick={() => setActiveTab('selection')}
            icon={<SquareDashedMousePointer className="w-3 h-3" />}
            label="التحديد"
            badge={hasSelection ? 'نشط' : undefined}
          />
          <TabHeader
            active={activeTab === 'crop'}
            onClick={() => setActiveTab('crop')}
            icon={<Crop className="w-3 h-3" />}
            label="القص والماسك"
          />
        </div>

        {/* Quick Always-Accessible Eyedropper + Contextual Actions */}
        <div className="flex items-center gap-1.5 pb-1">
          {onSelectTool && (
            <button
              type="button"
              onClick={() =>
                onSelectTool(activeTool === 'eyedropper' ? 'brush' : 'eyedropper')
              }
              title="سحب اللون من أي صورة داخل العمل (I)"
              className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap ${
                activeTool === 'eyedropper'
                  ? 'bg-[#0084ff] border-[#0084ff] text-white'
                  : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
              }`}
            >
              <Pipette className="w-3 h-3" />
              <span>سحب اللون (I)</span>
            </button>
          )}
          {hasSelection && onFillSelectionNow && (
            <button
              type="button"
              onClick={onFillSelectionNow}
              title="تعبئة المنطقة المحددة باللون النشط فوراً"
              className="px-2 py-0.5 rounded bg-[#0084ff] hover:bg-[#0073e6] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <PaintBucket className="w-3 h-3" />
              <span>تعبئة المحدد</span>
            </button>
          )}
          {activeTool === 'crop-rect' && pendingCropRect && (
            <>
              <button
                type="button"
                onClick={onApplyRectCrop}
                className="px-2 py-0.5 rounded bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[10px] font-medium flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                Apply Crop
              </button>
              <button
                type="button"
                onClick={onCancelRectCrop}
                className="px-2 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[var(--studio-text)] text-[10px] flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Cancel
              </button>
            </>
          )}
          {activeTool === 'pen-bezier' && bezierPointCount >= 2 && (
            <button
              type="button"
              onClick={onFinalizeBezier}
              className="px-2 py-0.5 rounded bg-[var(--studio-accent)] text-white text-[10px] font-medium"
            >
              Close Bezier (Enter)
            </button>
          )}
          {activeTool === 'select-polygon' && polygonSelectCount >= 3 && (
            <button
              type="button"
              onClick={onFinalizePolygonSelect}
              className="px-2 py-0.5 rounded bg-[var(--studio-accent)] text-white text-[10px] font-medium"
            >
              Select Poly (Enter)
            </button>
          )}
          {activeTool === 'slice-polygon' && polygonSliceCount >= 3 && (
            <button
              type="button"
              onClick={onFinalizePolygonSlice}
              className="px-2 py-0.5 rounded bg-[var(--studio-accent)] text-white text-[10px] font-medium flex items-center gap-1"
            >
              <Scissors className="w-3 h-3" />
              Slice (Enter)
            </button>
          )}
        </div>
      </div>

      {/* Tab Body Area (Wraps cleanly with zero scrollbars) */}
      <div className="flex-1 px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2 overflow-y-auto no-scrollbar">
        {activeTab === 'brush' && (
          <>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[var(--studio-text-muted)]">Weight</span>
              <input
                type="number"
                min={0.5}
                max={120}
                step={0.5}
                value={brush.size}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v)) onChangeBrush({ size: Math.max(0.5, Math.min(120, v)) });
                }}
                className="w-14 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[11px] text-[var(--studio-text)] tabular-nums"
              />
              <span className="text-[10px] font-mono text-[var(--studio-text-muted)]">px</span>
              <input
                type="range"
                min={0.5}
                max={120}
                step={0.5}
                value={brush.size}
                onChange={(e) => onChangeBrush({ size: parseFloat(e.target.value) })}
                className="studio-slider w-20"
              />
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              <span className="text-[var(--studio-text-muted)] mr-1">Brush</span>
              {PRESET_LIST.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChangeBrush({ preset: p.id });
                    if (p.id === 'calligraphy') onOpenCalligraphyTab?.();
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors whitespace-nowrap ${
                    brush.preset === p.id
                      ? 'bg-[var(--studio-accent)] text-white'
                      : 'bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onOpenCalligraphyTab?.()}
                className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#0084ff]/15 hover:bg-[#0084ff]/25 border border-[#0084ff]/40 text-[#0084ff] flex items-center gap-1 whitespace-nowrap"
              >
                <PenTool className="w-2.5 h-2.5" />
                <span>فرش الخط (10) · الالتفاتات</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[var(--studio-text-muted)]">Taper</span>
              <input
                type="range"
                min={0}
                max={100}
                value={brush.tapering}
                onChange={(e) => onChangeBrush({ tapering: Number(e.target.value) })}
                className="studio-slider w-16"
              />
              <span className="font-mono text-[10px] text-[var(--studio-text-muted)] tabular-nums w-7">
                {brush.tapering}%
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[var(--studio-text-muted)]">Op</span>
              <input
                type="range"
                min={1}
                max={100}
                value={brush.opacity}
                onChange={(e) => onChangeBrush({ opacity: Number(e.target.value) })}
                className="studio-slider w-16"
              />
              <span className="font-mono text-[10px] text-[var(--studio-text)] tabular-nums w-7">
                {brush.opacity}%
              </span>
            </div>

            {activeTool === 'clone-stamp' && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]" dir="rtl">
                <button
                  type="button"
                  onClick={() =>
                    onChangeCloneSettings({ pickSourceMode: !cloneSettings.pickSourceMode })
                  }
                  className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 border transition-colors ${
                    cloneSettings.pickSourceMode || !cloneSettings.sourcePoint
                      ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                      : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)]'
                  }`}
                >
                  <Crosshair className="w-3 h-3" />
                  المصدر
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCloneSettings({ flipH: !cloneSettings.flipH })}
                  className={`px-1.5 py-0.5 rounded font-semibold flex items-center gap-1 border ${
                    cloneSettings.flipH
                      ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                      : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3 h-3" />
                  أفقي
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCloneSettings({ flipV: !cloneSettings.flipV })}
                  className={`px-1.5 py-0.5 rounded font-semibold flex items-center gap-1 border ${
                    cloneSettings.flipV
                      ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                      : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)]'
                  }`}
                >
                  <FlipVertical2 className="w-3 h-3" />
                  عمودي
                </button>
                <div className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3 text-[var(--studio-text-muted)]" />
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={cloneSettings.rotation}
                    onChange={(e) =>
                      onChangeCloneSettings({ rotation: Number(e.target.value) })
                    }
                    className="studio-slider w-16"
                  />
                  <span className="font-mono tabular-nums w-7 text-center" dir="ltr">
                    {cloneSettings.rotation}°
                  </span>
                </div>
              </div>
            )}

            {activeTool === 'healing-brush' && (
              <span
                className="text-[10px] font-semibold text-[var(--studio-accent-text)] flex items-center gap-1"
                dir="rtl"
              >
                <Sparkles className="w-3 h-3" />
                فرشة الإخفاء الذكي نشطة — امسح فوق أي عنصر لدمجه بالخلفية
              </span>
            )}
          </>
        )}

        {activeTab === 'fill' && (
          <div className="w-full flex flex-wrap items-center gap-2.5 text-[11px]" dir="rtl">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--studio-panel)] border border-[var(--studio-border)]">
              <button
                type="button"
                onClick={() => {
                  onChangeFillMode?.('selection');
                  onSelectTool?.('fill');
                }}
                className={`px-2.5 py-1 rounded text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  fillMode === 'selection'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                تعبئة كل المحدد
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeFillMode?.('color');
                  onSelectTool?.('fill');
                }}
                className={`px-2.5 py-1 rounded text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  fillMode === 'color'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                تعبئة حسب اللون
              </button>
            </div>

            {onFillSelectionNow && (
              <button
                type="button"
                onClick={onFillSelectionNow}
                className="px-3 py-1 rounded-md bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span
                  className="w-3 h-3 rounded-sm border border-white/60 shrink-0"
                  style={{ backgroundColor: activeColorHex }}
                />
                <span>{hasSelection ? 'عبّئ كل المحدد الآن' : 'عبّئ الطبقة الآن'}</span>
              </button>
            )}

            {fillMode === 'color' && (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-[var(--studio-text-muted)]">التسامح</span>
                  <input
                    type="range"
                    min={1}
                    max={120}
                    value={tolerance}
                    onChange={(e) => onChangeTolerance(Number(e.target.value))}
                    className="studio-slider w-20"
                  />
                  <span className="font-mono text-[10px] tabular-nums w-6">{tolerance}</span>
                </div>
                <label className="flex items-center gap-1 text-[10.5px] text-[var(--studio-text-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wandContiguous}
                    onChange={onToggleWandContiguous}
                    className="accent-[#0084ff]"
                  />
                  <span>متصل فقط</span>
                </label>
                <span className="text-[10px] text-[var(--studio-text-muted)]">
                  اضغط على أي لون داخل العمل لتعبئته باللون النشط
                </span>
              </>
            )}

            {fillMode === 'selection' && (
              <span className="text-[10px] text-[var(--studio-text-muted)]">
                اضغط على الكانفاس أو زر «عبّئ الآن» لتعبئة {hasSelection ? 'كل المساحة المحددة' : 'الطبقة النشطة'}
              </span>
            )}
          </div>
        )}

        {activeTab === 'library' && (
          <div className="w-full flex items-center gap-2 text-[11px]" dir="rtl">
            <input
              ref={libraryUploadRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadToLibrary(f);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={onOpenSplitBrowser}
              className="px-2.5 py-1.5 rounded-md bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[10.5px] font-semibold flex items-center gap-1 shrink-0 transition-colors"
            >
              <Globe className="w-3 h-3" />
              <span>تصفح صور النت</span>
            </button>

            <button
              type="button"
              onClick={() => libraryUploadRef.current?.click()}
              className="px-2 py-1.5 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] text-[10px] font-medium flex items-center gap-1 shrink-0 transition-colors"
            >
              <Upload className="w-3 h-3" />
              <span>رفع</span>
            </button>

            {libraryImages.length === 0 ? (
              <span className="text-[10.5px] text-[var(--studio-text-muted)]">
                افتح «تصفح صور النت» واضغط Ctrl على أي صورة تعجبك لنقلها هنا فوراً، ثم اضغط عليها لإدراجها في لوحة العمل.
              </span>
            ) : (
              <div className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                {libraryImages.map((item) => (
                  <div
                    key={item.id}
                    className="group relative w-14 h-10 rounded-md overflow-hidden border border-[var(--studio-border)] hover:border-[var(--studio-accent)] shrink-0 bg-[var(--studio-surface)]"
                  >
                    <button
                      type="button"
                      onClick={() => onInsertLibraryImage(item)}
                      title={`إدراج "${item.title}" في اللوحة`}
                      className="w-full h-full block"
                    >
                      <img
                        src={item.src}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLibraryImage(item.id);
                      }}
                      title="حذف من المكتبة"
                      className="absolute top-0.5 left-0.5 p-0.5 rounded bg-black/75 hover:bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'selection' && (
          <>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-[var(--studio-text-muted)]">Mode</span>
              {(
                [
                  { id: 'replace', label: 'Replace', icon: <SquaresUnite className="w-3.5 h-3.5" /> },
                  { id: 'add', label: 'Add (Shift)', icon: <SquarePlus className="w-3.5 h-3.5" /> },
                  { id: 'subtract', label: 'Subtract (Ctrl)', icon: <SquareMinus className="w-3.5 h-3.5" /> },
                  { id: 'intersect', label: 'Intersect', icon: <SquaresIntersect className="w-3.5 h-3.5" /> },
                ] as { id: SelectionBooleanMode; label: string; icon: React.ReactNode }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeSelectionMode(m.id)}
                  title={m.label}
                  className={`px-2 py-1 rounded text-[10px] font-medium flex items-center gap-1 border transition-colors ${
                    selectionMode === m.id
                      ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                      : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  {m.icon}
                  <span>{m.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[var(--studio-text-muted)]">Tolerance</span>
              <input
                type="range"
                min={1}
                max={120}
                value={tolerance}
                onChange={(e) => onChangeTolerance(Number(e.target.value))}
                className="studio-slider w-24"
              />
              <span className="font-mono text-[10px] tabular-nums w-6">{tolerance}</span>
            </div>

            <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--studio-text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={wandContiguous}
                onChange={onToggleWandContiguous}
                className="accent-[var(--studio-accent)]"
              />
              Contiguous
            </label>

            <button
              type="button"
              onClick={onToggleCropByColorMode}
              className="px-2 py-1 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[10px] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]"
            >
              Color Cut: {cropByColorKeepMatched ? 'Keep Matched' : 'Remove Matched'}
            </button>

            {hasSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 dark:text-rose-300 text-[10px] font-medium"
              >
                Clear Selection
              </button>
            )}
          </>
        )}

        {activeTab === 'crop' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <ActionChip
              disabled={!hasSelection}
              onClick={() => onSaveSelectionToLayer(true)}
              title="Save selection to new layer (erase outside)"
              icon={<Layers className="w-3 h-3" />}
              label="New (In)"
            />
            <ActionChip
              disabled={!hasSelection}
              onClick={() => onSaveSelectionToLayer(false)}
              title="Save selection to new layer (erase inside)"
              icon={<Layers className="w-3 h-3" />}
              label="New (Out)"
            />
            <ActionChip
              disabled={!hasSelection}
              onClick={onSelectionToLayerMask}
              title="Convert selection to Layer Mask"
              icon={<MaskGlyph />}
              label="Mask"
            />
            <ActionChip
              disabled={!hasSelection}
              onClick={onSelectionToEffectLayer}
              title="Convert selection to Independent Effect Layer"
              icon={<Sparkles className="w-3 h-3" />}
              label="FX Mask"
            />
            <ActionChip
              disabled={!hasSelection}
              onClick={() => onEraseWithSelection(false)}
              title="Erase inside selection"
              icon={<Eraser className="w-3 h-3" />}
              label="Erase In"
            />
            <ActionChip
              disabled={!hasSelection}
              onClick={() => onEraseWithSelection(true)}
              title="Crop to selection"
              icon={<Crop className="w-3 h-3" />}
              label="Crop Sel"
            />
            <ActionChip
              onClick={onBackgroundRemoveCrop}
              title="Background Removal Crop"
              icon={<Scissors className="w-3 h-3" />}
              label="BG Cut"
            />
            {hasSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 dark:text-rose-300 text-[10px] font-medium"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const TabHeader: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
}> = ({ active, onClick, icon, label, badge }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-2.5 py-1 rounded-t-md text-[10.5px] font-semibold flex items-center gap-1.5 border-t border-x transition-colors whitespace-nowrap -mb-px ${
      active
        ? 'bg-[var(--studio-panel-alt)] border-[var(--studio-border)] text-[var(--studio-text)]'
        : 'bg-transparent border-transparent text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]/60'
    }`}
  >
    {icon}
    <span>{label}</span>
    {badge && (
      <span className="px-1 py-0.2 rounded bg-[var(--studio-accent)] text-white text-[8.5px] font-mono leading-tight">
        {badge}
      </span>
    )}
  </button>
);

const MaskGlyph = () => (
  <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="2" width="12" height="12" rx="2" />
    <circle cx="8" cy="8" r="3" fill="currentColor" />
  </svg>
);

const ActionChip: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  title: string;
  icon: React.ReactNode;
  label: string;
}> = ({ onClick, disabled, title, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className="px-2 py-1 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-35 text-[var(--studio-text)] text-[10px] font-medium flex items-center gap-1 border border-[var(--studio-border)] transition-colors whitespace-nowrap shrink-0"
  >
    {icon}
    <span>{label}</span>
  </button>
);
