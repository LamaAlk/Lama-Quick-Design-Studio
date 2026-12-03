import React, { useState } from 'react';
import {
  BrushPresetId,
  BrushSettings,
  CloneStampSettings,
  CropRect,
  ToolId,
} from '../types/editor';
import {
  Box,
  Check,
  Circle,
  Code2,
  Crop,
  Crosshair,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  History,
  Keyboard,
  Lasso,
  Layers,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Palette,
  PenTool,
  Pentagon,
  Pipette,
  Scissors,
  Slash,
  SlidersHorizontal,
  Sparkles,
  Square,
  Stamp,
  Wand2,
  X,
} from 'lucide-react';

export type MobileSheetId =
  | null
  | 'color-gradient'
  | 'brush'
  | 'select'
  | 'crop-mask'
  | 'slice'
  | 'fx'
  | '3d'
  | 'code'
  | 'layers'
  | 'keys';

interface MobilePicsArtDockProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  brush: BrushSettings;
  onChangeBrush: (patch: Partial<BrushSettings>) => void;
  cloneSettings: CloneStampSettings;
  onChangeCloneSettings: (patch: Partial<CloneStampSettings>) => void;
  hasSelection: boolean;
  onInvertSelection: () => void;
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
  polygonSliceCount: number;
  onFinalizePolygonSlice: () => void;
  renderColorGradientSheet: () => React.ReactNode;
  renderLayersSheet: () => React.ReactNode;
  renderEffectsSheet: () => React.ReactNode;
  render3DSheet: () => React.ReactNode;
  renderCodeStyleSheet: () => React.ReactNode;
  renderKeycapsSheet: () => React.ReactNode;
  renderCalligraphySheet?: () => React.ReactNode;
}

const BRUSH_PRESETS: { id: BrushPresetId; label: string }[] = [
  { id: 'soft-round', label: 'Soft' },
  { id: 'hard-edge', label: 'Hard' },
  { id: 'airbrush', label: 'Airbrush' },
  { id: 'calligraphy', label: 'Callig' },
  { id: 'scatter', label: 'Scatter' },
];

export const MobilePicsArtDock: React.FC<MobilePicsArtDockProps> = ({
  activeTool,
  onSelectTool,
  brush,
  onChangeBrush,
  cloneSettings,
  onChangeCloneSettings,
  hasSelection,
  onInvertSelection,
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
  polygonSliceCount,
  onFinalizePolygonSlice,
  renderColorGradientSheet,
  renderLayersSheet,
  renderEffectsSheet,
  render3DSheet,
  renderCodeStyleSheet,
  renderKeycapsSheet,
  renderCalligraphySheet,
}) => {
  const [openSheet, setOpenSheet] = useState<MobileSheetId>(null);

  const toggleSheet = (id: MobileSheetId) => {
    setOpenSheet((prev) => (prev === id ? null : id));
  };

  return (
    <div className="md:hidden shrink-0 flex flex-col">
      {/* Contextual Floating Action Pill (for Bezier Enter / Polygon Enter / Crop Apply) */}
      {((activeTool === 'pen-bezier' && bezierPointCount >= 2) ||
        (activeTool === 'slice-polygon' && polygonSliceCount >= 3) ||
        (activeTool === 'crop-rect' && pendingCropRect)) && (
        <div className="px-3 py-1.5 bg-[var(--studio-panel-alt)] border-t border-[var(--studio-border)] flex items-center justify-center gap-2">
          {activeTool === 'pen-bezier' && bezierPointCount >= 2 && (
            <button
              type="button"
              onClick={onFinalizeBezier}
              className="h-10 px-4 rounded-xl bg-[var(--studio-accent)] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              إغلاق المسار وتحويله لتحديد
            </button>
          )}
          {activeTool === 'slice-polygon' && polygonSliceCount >= 3 && (
            <button
              type="button"
              onClick={onFinalizePolygonSlice}
              className="h-10 px-4 rounded-xl bg-[var(--studio-accent)] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Scissors className="w-4 h-4" />
              قص المضلع الآن
            </button>
          )}
          {activeTool === 'crop-rect' && pendingCropRect && (
            <>
              <button
                type="button"
                onClick={onApplyRectCrop}
                className="h-10 px-4 rounded-xl bg-[var(--studio-accent)] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                تطبيق القص
              </button>
              <button
                type="button"
                onClick={onCancelRectCrop}
                className="h-10 px-3 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[var(--studio-text)] text-xs font-medium"
              >
                إلغاء
              </button>
            </>
          )}
        </div>
      )}

      {/* Slide-Up PicsArt-Style Bottom Sheet */}
      {openSheet && (
        <div className="max-h-[44vh] bg-[var(--studio-panel)] border-t border-[var(--studio-border)] rounded-t-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-[var(--studio-border-subtle)] flex items-center justify-between shrink-0">
            <div className="w-10 h-1 rounded-full bg-[var(--studio-border)] mx-auto" />
            <button
              type="button"
              onClick={() => setOpenSheet(null)}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[var(--studio-surface)] text-[var(--studio-text)]"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar p-3">
            {openSheet === 'color-gradient' && renderColorGradientSheet()}
            {openSheet === 'layers' && renderLayersSheet()}
            {openSheet === 'fx' && renderEffectsSheet()}
            {openSheet === '3d' && render3DSheet()}
            {openSheet === 'code' && renderCodeStyleSheet()}
            {openSheet === 'keys' && renderKeycapsSheet()}

            {openSheet === 'brush' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-2">
                  <MobileActionBtn
                    active={activeTool === 'brush'}
                    onClick={() => onSelectTool('brush')}
                    icon={<Paintbrush className="w-4 h-4" />}
                    label="فرشاة"
                  />
                  <MobileActionBtn
                    active={activeTool === 'eraser'}
                    onClick={() => onSelectTool('eraser')}
                    icon={<Eraser className="w-4 h-4" />}
                    label="ممحاة"
                  />
                  <MobileActionBtn
                    active={activeTool === 'restore'}
                    onClick={() => onSelectTool('restore')}
                    icon={<History className="w-4 h-4" />}
                    label="استعادة"
                  />
                  <MobileActionBtn
                    active={activeTool === 'healing-brush'}
                    onClick={() => {
                      onSelectTool('healing-brush');
                      setOpenSheet(null);
                    }}
                    icon={<Sparkles className="w-4 h-4" />}
                    label="إخفاء ذكي"
                  />
                  <MobileActionBtn
                    active={activeTool === 'clone-stamp'}
                    onClick={() => onSelectTool('clone-stamp')}
                    icon={<Stamp className="w-4 h-4" />}
                    label="فرشة النسخ"
                  />
                  {activeTool === 'clone-stamp' && (
                    <MobileActionBtn
                      active={cloneSettings.pickSourceMode || !cloneSettings.sourcePoint}
                      onClick={() => {
                        onChangeCloneSettings({ pickSourceMode: true });
                        setOpenSheet(null);
                      }}
                      icon={<Crosshair className="w-4 h-4" />}
                      label="حدد المصدر"
                    />
                  )}
                </div>

                {activeTool === 'clone-stamp' && (
                  <div className="p-2.5 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <MobileActionBtn
                        active={cloneSettings.flipH}
                        onClick={() => onChangeCloneSettings({ flipH: !cloneSettings.flipH })}
                        icon={<FlipHorizontal2 className="w-4 h-4" />}
                        label="عكس أفقي"
                      />
                      <MobileActionBtn
                        active={cloneSettings.flipV}
                        onClick={() => onChangeCloneSettings({ flipV: !cloneSettings.flipV })}
                        icon={<FlipVertical2 className="w-4 h-4" />}
                        label="عكس عمودي"
                      />
                    </div>
                    <label className="flex flex-col gap-1 text-xs">
                      <span className="flex justify-between">
                        <span>تدوير النسخ</span>
                        <span className="font-mono">{cloneSettings.rotation}°</span>
                      </span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={cloneSettings.rotation}
                        onChange={(e) =>
                          onChangeCloneSettings({ rotation: Number(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </label>
                  </div>
                )}

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {BRUSH_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeBrush({ preset: p.id })}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
                        brush.preset === p.id
                          ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                          : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2.5 text-xs">
                  <label className="flex flex-col gap-1">
                    <span className="flex justify-between">
                      <span>الحجم (حتى 0.5px)</span>
                      <span className="font-mono">{brush.size.toFixed(1)}px</span>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={120}
                      step={0.5}
                      value={brush.size}
                      onChange={(e) => onChangeBrush({ size: parseFloat(e.target.value) })}
                      className="studio-slider"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex justify-between">
                      <span>التدريج (Tapering)</span>
                      <span className="font-mono">{brush.tapering}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={brush.tapering}
                      onChange={(e) => onChangeBrush({ tapering: Number(e.target.value) })}
                      className="studio-slider"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex justify-between">
                      <span>الشفافية</span>
                      <span className="font-mono">{brush.opacity}%</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={brush.opacity}
                      onChange={(e) => onChangeBrush({ opacity: Number(e.target.value) })}
                      className="studio-slider"
                    />
                  </label>
                </div>

                {renderCalligraphySheet && (
                  <div className="pt-2 border-t border-[var(--studio-border)]">
                    {renderCalligraphySheet()}
                  </div>
                )}
              </div>
            )}

            {openSheet === 'select' && (
              <div className="grid grid-cols-3 gap-2">
                <MobileActionBtn
                  active={activeTool === 'magic-wand'}
                  onClick={() => {
                    onSelectTool('magic-wand');
                    setOpenSheet(null);
                  }}
                  icon={<Wand2 className="w-4 h-4" />}
                  label="باللون"
                />
                <MobileActionBtn
                  active={activeTool === 'select-brush'}
                  onClick={() => {
                    onSelectTool('select-brush');
                    setOpenSheet(null);
                  }}
                  icon={<Paintbrush className="w-4 h-4" />}
                  label="بالفرشاة"
                />
                <MobileActionBtn
                  active={activeTool === 'lasso'}
                  onClick={() => {
                    onSelectTool('lasso');
                    setOpenSheet(null);
                  }}
                  icon={<Lasso className="w-4 h-4" />}
                  label="حر"
                />
                <MobileActionBtn
                  active={activeTool === 'select-rect'}
                  onClick={() => {
                    onSelectTool('select-rect');
                    setOpenSheet(null);
                  }}
                  icon={<Square className="w-4 h-4" />}
                  label="مربع"
                />
                <MobileActionBtn
                  active={activeTool === 'select-circle'}
                  onClick={() => {
                    onSelectTool('select-circle');
                    setOpenSheet(null);
                  }}
                  icon={<Circle className="w-4 h-4" />}
                  label="دائرة"
                />
                <MobileActionBtn
                  active={activeTool === 'pen-bezier'}
                  onClick={() => {
                    onSelectTool('pen-bezier');
                    setOpenSheet(null);
                  }}
                  icon={<PenTool className="w-4 h-4" />}
                  label="قلم بيزييه"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={onInvertSelection}
                  icon={<FlipHorizontal2 className="w-4 h-4" />}
                  label="عكس التحديد"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={onClearSelection}
                  icon={<X className="w-4 h-4" />}
                  label="إلغاء التحديد"
                />
              </div>
            )}

            {openSheet === 'crop-mask' && (
              <div className="grid grid-cols-2 gap-2">
                <MobileActionBtn
                  active={activeTool === 'crop-rect'}
                  onClick={() => {
                    onSelectTool('crop-rect');
                    setOpenSheet(null);
                  }}
                  icon={<Crop className="w-4 h-4" />}
                  label="قص مستطيل"
                />
                <MobileActionBtn
                  active={activeTool === 'crop-color'}
                  onClick={() => {
                    onSelectTool('crop-color');
                    setOpenSheet(null);
                  }}
                  icon={<Pipette className="w-4 h-4" />}
                  label="قص باللون"
                />
                <MobileActionBtn
                  active={false}
                  onClick={onBackgroundRemoveCrop}
                  icon={<Scissors className="w-4 h-4" />}
                  label="إزالة الخلفية"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={onSelectionToLayerMask}
                  icon={<Layers className="w-4 h-4" />}
                  label="تحويل لماسك"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={() => onSaveSelectionToLayer(true)}
                  icon={<Layers className="w-4 h-4" />}
                  label="طبقة جديدة (داخل)"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={() => onSaveSelectionToLayer(false)}
                  icon={<Layers className="w-4 h-4" />}
                  label="طبقة جديدة (خارج)"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={() => onEraseWithSelection(false)}
                  icon={<Eraser className="w-4 h-4" />}
                  label="مسح داخل التحديد"
                />
                <MobileActionBtn
                  active={false}
                  disabled={!hasSelection}
                  onClick={onSelectionToEffectLayer}
                  icon={<Sparkles className="w-4 h-4" />}
                  label="ماسك تأثير مستقل"
                />
              </div>
            )}

            {openSheet === 'slice' && (
              <div className="grid grid-cols-2 gap-2">
                <MobileActionBtn
                  active={activeTool === 'slice-line'}
                  onClick={() => {
                    onSelectTool('slice-line');
                    setOpenSheet(null);
                  }}
                  icon={<Slash className="w-4 h-4" />}
                  label="تقطيع خطي (Ctrl+↑)"
                />
                <MobileActionBtn
                  active={activeTool === 'slice-polygon'}
                  onClick={() => {
                    onSelectTool('slice-polygon');
                    setOpenSheet(null);
                  }}
                  icon={<Pentagon className="w-4 h-4" />}
                  label="تقطيع مضلع (Ctrl+↓)"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* PicsArt-Style Bottom Horizontal Thumb Tool Dock (large >=48px targets) */}
      <nav className="h-[68px] bg-[var(--studio-topbar)] border-t border-[var(--studio-border)] px-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <DockTab
          active={activeTool === 'move' && !openSheet}
          onClick={() => {
            onSelectTool('move');
            setOpenSheet(null);
          }}
          icon={<MousePointer2 className="w-5 h-5" />}
          label="تحريك"
        />
        <DockTab
          active={openSheet === 'color-gradient' || activeTool === 'gradient'}
          onClick={() => toggleSheet('color-gradient')}
          icon={<Palette className="w-5 h-5" />}
          label="ألوان/تدرج"
        />
        <DockTab
          active={openSheet === 'brush' || activeTool === 'brush' || activeTool === 'eraser'}
          onClick={() => toggleSheet('brush')}
          icon={<Paintbrush className="w-5 h-5" />}
          label="فرشاة"
        />
        <DockTab
          active={openSheet === 'select'}
          onClick={() => toggleSheet('select')}
          icon={<Wand2 className="w-5 h-5" />}
          label="تحديد"
        />
        <DockTab
          active={openSheet === 'crop-mask'}
          onClick={() => toggleSheet('crop-mask')}
          icon={<Crop className="w-5 h-5" />}
          label="قص/ماسك"
        />
        <DockTab
          active={openSheet === '3d'}
          onClick={() => toggleSheet('3d')}
          icon={<Box className="w-5 h-5" />}
          label="زوايا 3D"
        />
        <DockTab
          active={openSheet === 'code'}
          onClick={() => toggleSheet('code')}
          icon={<Code2 className="w-5 h-5" />}
          label="نمط كودي"
        />
        <DockTab
          active={openSheet === 'fx'}
          onClick={() => toggleSheet('fx')}
          icon={<SlidersHorizontal className="w-5 h-5" />}
          label="تأثيرات"
        />
        <DockTab
          active={openSheet === 'layers'}
          onClick={() => toggleSheet('layers')}
          icon={<Layers className="w-5 h-5" />}
          label="طبقات"
        />
        <DockTab
          active={openSheet === 'slice'}
          onClick={() => toggleSheet('slice')}
          icon={<Scissors className="w-5 h-5" />}
          label="تقطيع"
        />
        <DockTab
          active={openSheet === 'keys'}
          onClick={() => toggleSheet('keys')}
          icon={<Keyboard className="w-5 h-5" />}
          label="أسهم/أوامر"
        />
        <DockTab
          active={activeTool === 'gradient'}
          onClick={() => {
            onSelectTool('gradient');
            setOpenSheet(null);
          }}
          icon={<PaintBucket className="w-5 h-5" />}
          label="رسم تدرج"
        />
      </nav>
    </div>
  );
};

const DockTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`min-w-[64px] h-[52px] px-2 rounded-xl flex flex-col items-center justify-center gap-1 shrink-0 transition-colors ${
      active
        ? 'bg-[var(--studio-accent)] text-white shadow-sm'
        : 'text-[var(--studio-text-muted)] hover:bg-[var(--studio-surface-hover)] hover:text-[var(--studio-text)]'
    }`}
  >
    {icon}
    <span className="text-[10px] font-semibold leading-none whitespace-nowrap">{label}</span>
  </button>
);

const MobileActionBtn: React.FC<{
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, disabled, onClick, icon, label }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`min-h-[46px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-35 ${
      active
        ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)]'
    }`}
  >
    {icon}
    <span className="truncate">{label}</span>
  </button>
);
