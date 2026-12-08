import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_EFFECTS,
  EditorLayer,
  LayerEffects,
} from '../types/editor';
import {
  computeAutoEnhanceEffects,
  extractDominantColorsFromCanvas,
  IMAGE_COLOR_FILTER_PRESETS,
  ImageColorFilterPreset,
} from '../utils/colorFilters';
import {
  ArrowLeftRight,
  Check,
  Palette,
  Pipette,
  Repeat2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';

export type ColorEditorSubTab = 'filters' | 'adjust' | 'replace';

interface ImageColorEditorPanelProps {
  activeLayer: EditorLayer;
  revision: number;
  activeColorHex: string;
  hasSelection: boolean;
  initialSubTab?: ColorEditorSubTab;
  externalPickedSourceColor?: string | null;
  onUpdateLayerEffects: (id: string, patch: Partial<LayerEffects>) => void;
  onBakeLayerEffects: (id: string) => void;
  onReplaceLayerColor: (
    id: string,
    opts: {
      fromColor: string;
      toColor: string;
      tolerance: number;
      softness: number;
      preserveLuminance: boolean;
    }
  ) => void;
  onSwapLayerPalette: (
    id: string,
    pairs: { from: string; to: string }[],
    opts: { tolerance: number; preserveLuminance: boolean }
  ) => void;
  onRestoreOriginalLayer: (id: string) => void;
  onStartEyedropperForReplace: () => void;
  isPickingReplaceSource?: boolean;
}

export const ImageColorEditorPanel: React.FC<ImageColorEditorPanelProps> = ({
  activeLayer,
  revision,
  activeColorHex,
  hasSelection,
  initialSubTab = 'filters',
  externalPickedSourceColor,
  onUpdateLayerEffects,
  onBakeLayerEffects,
  onReplaceLayerColor,
  onSwapLayerPalette,
  onRestoreOriginalLayer,
  onStartEyedropperForReplace,
  isPickingReplaceSource = false,
}) => {
  const [subTab, setSubTab] = useState<ColorEditorSubTab>(initialSubTab);
  const [filterCat, setFilterCat] = useState<'all' | ImageColorFilterPreset['category']>('all');

  // Smart Color Replacement controls
  const [fromColor, setFromColor] = useState<string>('#2563eb');
  const [toColor, setToColor] = useState<string>('#f59e0b');
  const [repTolerance, setRepTolerance] = useState<number>(38);
  const [repSoftness, setRepSoftness] = useState<number>(40);
  const [preserveLuminance, setPreserveLuminance] = useState<boolean>(true);
  const [livePreview, setLivePreview] = useState<boolean>(false);

  // Multi-color palette swap state
  const [paletteTargets, setPaletteTargets] = useState<Record<string, string>>({});

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Extract dominant colors from active raster layer whenever it changes
  const dominantColors = useMemo(() => {
    if (activeLayer.type !== 'raster') return [];
    return extractDominantColorsFromCanvas(activeLayer.canvas, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLayer.id, activeLayer.type, revision]);

  // Initialize source color from extracted dominant colors when switching layers
  useEffect(() => {
    if (dominantColors.length > 0 && !externalPickedSourceColor) {
      setFromColor((prev) => (dominantColors.includes(prev) ? prev : dominantColors[0]));
    }
    const nextMap: Record<string, string> = {};
    dominantColors.slice(0, 6).forEach((hex) => {
      nextMap[hex] = hex;
    });
    setPaletteTargets(nextMap);
  }, [activeLayer.id, dominantColors, externalPickedSourceColor]);

  // Sync external eyedropper color pick directly into "From Color"
  useEffect(() => {
    if (externalPickedSourceColor) {
      setFromColor(externalPickedSourceColor);
      setSubTab('replace');
    }
  }, [externalPickedSourceColor]);

  // Sync live non-destructive preview into activeLayer.effects.colorReplace
  useEffect(() => {
    if (subTab !== 'replace' || !livePreview) {
      if (activeLayer.effects.colorReplace?.enabled) {
        onUpdateLayerEffects(activeLayer.id, { colorReplace: undefined });
      }
      return;
    }
    onUpdateLayerEffects(activeLayer.id, {
      colorReplace: {
        enabled: true,
        fromColor,
        toColor,
        tolerance: repTolerance,
        softness: repSoftness,
        preserveLuminance,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    subTab,
    livePreview,
    fromColor,
    toColor,
    repTolerance,
    repSoftness,
    preserveLuminance,
    activeLayer.id,
  ]);

  const filteredPresets = useMemo(() => {
    if (filterCat === 'all') return IMAGE_COLOR_FILTER_PRESETS;
    return IMAGE_COLOR_FILTER_PRESETS.filter((p) => p.category === filterCat);
  }, [filterCat]);

  const fx = activeLayer.effects;
  const isRaster = activeLayer.type === 'raster';

  const handleApplyPreset = (preset: ImageColorFilterPreset) => {
    onUpdateLayerEffects(activeLayer.id, {
      ...DEFAULT_EFFECTS,
      ...preset.effects,
      colorReplace: fx.colorReplace,
    });
  };

  const handleAutoEnhance = () => {
    if (activeLayer.type === 'raster') {
      const auto = computeAutoEnhanceEffects(activeLayer.canvas);
      onUpdateLayerEffects(activeLayer.id, { ...DEFAULT_EFFECTS, ...auto });
    } else {
      onUpdateLayerEffects(activeLayer.id, {
        brightness: 105,
        contrast: 114,
        saturate: 112,
        vibrance: 22,
      });
    }
  };

  const handleCommitColorReplace = () => {
    setLivePreview(false);
    if (activeLayer.effects.colorReplace?.enabled) {
      onUpdateLayerEffects(activeLayer.id, { colorReplace: undefined });
    }
    onReplaceLayerColor(activeLayer.id, {
      fromColor,
      toColor,
      tolerance: repTolerance,
      softness: repSoftness,
      preserveLuminance,
    });
  };

  const modifiedSwapPairs = useMemo(() => {
    return Object.entries(paletteTargets)
      .filter(([from, to]) => from.toLowerCase() !== to.toLowerCase())
      .map(([from, to]) => ({ from, to }));
  }, [paletteTargets]);

  return (
    <div dir="rtl" className="flex flex-col gap-2.5">
      {/* Sub-Tabs Bar */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)]">
        <button
          type="button"
          onClick={() => setSubTab('filters')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
            subTab === 'filters'
              ? 'bg-[var(--studio-accent)] text-white shadow-sm'
              : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
          }`}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>فلاتر</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('adjust')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
            subTab === 'adjust'
              ? 'bg-[var(--studio-accent)] text-white shadow-sm'
              : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
          }`}
        >
          <SlidersHorizontal className="w-3 h-3 shrink-0" />
          <span>تحرير الألوان</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('replace')}
          className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
            subTab === 'replace'
              ? 'bg-[var(--studio-accent)] text-white shadow-sm'
              : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
          }`}
        >
          <Repeat2 className="w-3 h-3 shrink-0" />
          <span>استبدال لون</span>
        </button>
      </div>

      {/* Quick Global Actions Row */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleAutoEnhance}
          className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-semibold text-[var(--studio-text)] transition-colors cursor-pointer"
          title="تحسين ألوان وتباين الصورة تلقائياً"
        >
          <Wand2 className="w-3 h-3 text-amber-400" />
          <span>تحسين تلقائي</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setLivePreview(false);
            onUpdateLayerEffects(activeLayer.id, { ...DEFAULT_EFFECTS });
          }}
          className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-medium text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] transition-colors cursor-pointer"
          title="إعادة ضبط كل فلاتر الألوان"
        >
          <RotateCcw className="w-3 h-3" />
          <span>تصفير</span>
        </button>
      </div>

      {/* ================= TAB 1: COLOR FILTERS ================= */}
      {subTab === 'filters' && (
        <div className="flex flex-col gap-2.5">
          {/* Category Chips */}
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'cinematic', label: 'سينمائي' },
                { id: 'mood', label: 'مزاج' },
                { id: 'duotone', label: 'ثنائي اللون' },
                { id: 'creative', label: 'إبداعي' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCat(cat.id)}
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold border transition-colors cursor-pointer ${
                  filterCat === cat.id
                    ? 'bg-[var(--studio-accent)]/20 border-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Visual Filter Preset Grid */}
          <div className="grid grid-cols-2 gap-1.5">
            {filteredPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="group flex flex-col gap-1 p-1.5 rounded-lg bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] hover:border-[var(--studio-accent)]/60 text-right transition-all cursor-pointer"
              >
                <div
                  className="w-full h-7 rounded-md border border-white/10 shadow-inner"
                  style={{
                    background: `linear-gradient(135deg, ${preset.swatchA} 0%, ${preset.swatchB} 100%)`,
                  }}
                />
                <span className="text-[10px] font-semibold text-[var(--studio-text)] truncate leading-tight">
                  {preset.nameAr}
                </span>
              </button>
            ))}
          </div>

          {/* Custom Duotone Box */}
          <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[10.5px] font-bold text-[var(--studio-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(fx.duotoneEnabled)}
                  onChange={(e) =>
                    onUpdateLayerEffects(activeLayer.id, {
                      duotoneEnabled: e.target.checked,
                      duotoneDark: fx.duotoneDark || '#0b1d45',
                      duotoneLight: fx.duotoneLight || '#38bdf8',
                      duotoneAmount: fx.duotoneAmount ?? 85,
                    })
                  }
                  className="accent-[var(--studio-accent)]"
                />
                <span>فلتر ثنائي اللون مخصص (Duotone)</span>
              </label>
            </div>
            {fx.duotoneEnabled && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-1 bg-[var(--studio-panel-alt)] px-2 py-1 rounded border border-[var(--studio-border-subtle)] text-[9.5px]">
                    <span className="text-[var(--studio-text-muted)]">الظلال</span>
                    <input
                      type="color"
                      value={fx.duotoneDark || '#0b1d45'}
                      onChange={(e) =>
                        onUpdateLayerEffects(activeLayer.id, { duotoneDark: e.target.value })
                      }
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1 bg-[var(--studio-panel-alt)] px-2 py-1 rounded border border-[var(--studio-border-subtle)] text-[9.5px]">
                    <span className="text-[var(--studio-text-muted)]">الإضاءة</span>
                    <input
                      type="color"
                      value={fx.duotoneLight || '#38bdf8'}
                      onChange={(e) =>
                        onUpdateLayerEffects(activeLayer.id, { duotoneLight: e.target.value })
                      }
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                </div>
                <GradingSlider
                  label="قوة ثنائي اللون"
                  value={fx.duotoneAmount ?? 85}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateLayerEffects(activeLayer.id, { duotoneAmount: v })}
                />
              </>
            )}
          </div>

          {/* Color Tint Overlay */}
          <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-semibold text-[var(--studio-text)]">صبغة لون فوق الصورة</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayerEffects(activeLayer.id, {
                      tintColor: activeColorHex,
                      tintAmount: fx.tintAmount > 0 ? fx.tintAmount : 35,
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] text-[9px] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] cursor-pointer"
                  title="تلوين بلون الاستوديو النشط"
                >
                  لون الفرشاة
                </button>
                <input
                  type="color"
                  value={fx.tintColor}
                  onChange={(e) =>
                    onUpdateLayerEffects(activeLayer.id, { tintColor: e.target.value })
                  }
                  className="w-5 h-5 rounded border border-[var(--studio-border)] bg-transparent cursor-pointer"
                />
                <span className="font-mono text-[10px] tabular-nums w-7 text-left">
                  {fx.tintAmount}%
                </span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={fx.tintAmount}
              onChange={(e) =>
                onUpdateLayerEffects(activeLayer.id, { tintAmount: Number(e.target.value) })
              }
              className="studio-slider"
            />
          </div>

          {isRaster && (
            <button
              type="button"
              onClick={() => onBakeLayerEffects(activeLayer.id)}
              className="w-full py-1.5 px-2.5 rounded-lg bg-[var(--studio-accent)] hover:opacity-90 text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>تثبيت الفلتر والتعديلات على الطبقة</span>
            </button>
          )}
        </div>
      )}

      {/* ================= TAB 2: PRO COLOR GRADING & EDITING ================= */}
      {subTab === 'adjust' && (
        <div className="flex flex-col gap-2.5">
          {/* Light & Tone */}
          <SectionCard title="الإضاءة والتباين">
            <GradingSlider
              label="التعريض (Exposure)"
              value={fx.exposure ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { exposure: v })}
            />
            <GradingSlider
              label="السطوع (Brightness)"
              value={fx.brightness}
              min={20}
              max={200}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { brightness: v })}
            />
            <GradingSlider
              label="التباين (Contrast)"
              value={fx.contrast}
              min={20}
              max={200}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { contrast: v })}
            />
            <GradingSlider
              label="الإضاءات الساطعة (Highlights)"
              value={fx.highlights ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { highlights: v })}
            />
            <GradingSlider
              label="الظلال (Shadows)"
              value={fx.shadows ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { shadows: v })}
            />
          </SectionCard>

          {/* Color & White Balance */}
          <SectionCard title="الألوان وتوازن الحرارة">
            <GradingSlider
              label="تغيير درجة اللون (Hue)"
              value={fx.hueRotate}
              min={-180}
              max={180}
              unit="°"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { hueRotate: v })}
            />
            <GradingSlider
              label="التشبع (Saturation)"
              value={fx.saturate}
              min={0}
              max={200}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { saturate: v })}
            />
            <GradingSlider
              label="الحيوية الذكية (Vibrance)"
              value={fx.vibrance ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { vibrance: v })}
            />
            <GradingSlider
              label="الحرارة (بارد ❄️ ↔ دافئ ☀️)"
              value={fx.temperature ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { temperature: v })}
            />
            <GradingSlider
              label="الميل اللوني (أخضر ↔ أرجواني)"
              value={fx.tintGM ?? 0}
              min={-100}
              max={100}
              unit=""
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { tintGM: v })}
            />
          </SectionCard>

          {/* RGB Channel Mixer */}
          <SectionCard title="توازن قنوات RGB">
            <GradingSlider
              label="قناة الأحمر (Red)"
              value={fx.redBalance ?? 0}
              min={-100}
              max={100}
              unit=""
              accentClass="text-rose-400"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { redBalance: v })}
            />
            <GradingSlider
              label="قناة الأخضر (Green)"
              value={fx.greenBalance ?? 0}
              min={-100}
              max={100}
              unit=""
              accentClass="text-emerald-400"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { greenBalance: v })}
            />
            <GradingSlider
              label="قناة الأزرق (Blue)"
              value={fx.blueBalance ?? 0}
              min={-100}
              max={100}
              unit=""
              accentClass="text-sky-400"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { blueBalance: v })}
            />
          </SectionCard>

          {/* Stylistic & Blur */}
          <SectionCard title="تأثيرات كلاسيكية وضبابية">
            <GradingSlider
              label="الضبابية (Gaussian Blur)"
              value={fx.blur}
              min={0}
              max={36}
              unit="px"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { blur: v })}
            />
            <GradingSlider
              label="أبيض وأسود (Grayscale)"
              value={fx.grayscale}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { grayscale: v })}
            />
            <GradingSlider
              label="سيبيا (Sepia)"
              value={fx.sepia}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { sepia: v })}
            />
            <GradingSlider
              label="عكس الألوان (Invert)"
              value={fx.invert}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateLayerEffects(activeLayer.id, { invert: v })}
            />
          </SectionCard>

          {isRaster && (
            <button
              type="button"
              onClick={() => onBakeLayerEffects(activeLayer.id)}
              className="w-full py-1.5 px-2.5 rounded-lg bg-[var(--studio-accent)] hover:opacity-90 text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>تثبيت تعديلات الألوان على الطبقة</span>
            </button>
          )}
        </div>
      )}

      {/* ================= TAB 3: SMART COLOR REPLACEMENT ================= */}
      {subTab === 'replace' && (
        <div className="flex flex-col gap-2.5">
          {!isRaster ? (
            <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-3 text-[10.5px] text-[var(--studio-text-muted)] text-center">
              اختر طبقة صورة (Raster) لاستبدال ألوانها مباشرة، أو فعّل المعاينة الحية أدناه على طبقة التأثير.
            </div>
          ) : null}

          {hasSelection && (
            <div className="rounded-md bg-sky-500/15 border border-sky-400/40 px-2 py-1 text-[10px] font-semibold text-sky-300 text-center">
              التحديد نشط — سيتم استبدال اللون داخل المحدد فقط ✓
            </div>
          )}

          {/* Auto-Extracted Dominant Colors from Active Image */}
          {isRaster && dominantColors.length > 0 && (
            <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-[var(--studio-text)] flex items-center gap-1">
                  <Palette className="w-3 h-3 text-[var(--studio-accent-text)]" />
                  ألوان الصورة (اضغط لاختيار المصدر)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {dominantColors.map((hex) => {
                  const selected = hex.toLowerCase() === fromColor.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFromColor(hex)}
                      title={`اختيار ${hex} كلون مصدر للاستبدال`}
                      className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                        selected
                          ? 'ring-2 ring-white scale-110 border-white'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Targeted Single-Color Replacement Card */}
          <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2.5 flex flex-col gap-2">
            <div className="text-[10.5px] font-bold text-[var(--studio-text)]">
              استبدال لون محدد بلون جديد
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
              {/* Source Color */}
              <div className="flex flex-col gap-1 p-1.5 rounded-md bg-[var(--studio-panel-alt)] border border-[var(--studio-border-subtle)]">
                <span className="text-[9px] text-[var(--studio-text-muted)]">اللون القديم</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={fromColor}
                    onChange={(e) => setFromColor(e.target.value)}
                    className="w-6 h-6 rounded border border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[9.5px] uppercase truncate" dir="ltr">
                    {fromColor}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onStartEyedropperForReplace}
                  className={`mt-0.5 flex items-center justify-center gap-1 py-1 px-1.5 rounded text-[9px] font-semibold transition-colors cursor-pointer ${
                    isPickingReplaceSource
                      ? 'bg-sky-500 text-white animate-pulse'
                      : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)]'
                  }`}
                >
                  <Pipette className="w-2.5 h-2.5" />
                  <span>{isPickingReplaceSource ? 'انقر على الصورة...' : 'سحب بالقطارة'}</span>
                </button>
              </div>

              {/* Swap Direction */}
              <button
                type="button"
                onClick={() => {
                  const prevFrom = fromColor;
                  setFromColor(toColor);
                  setToColor(prevFrom);
                }}
                title="تبديل اللونين"
                className="p-1.5 rounded-full bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] cursor-pointer"
              >
                <ArrowLeftRight className="w-3 h-3" />
              </button>

              {/* Target Color */}
              <div className="flex flex-col gap-1 p-1.5 rounded-md bg-[var(--studio-panel-alt)] border border-[var(--studio-border-subtle)]">
                <span className="text-[9px] text-[var(--studio-text-muted)]">اللون الجديد</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={toColor}
                    onChange={(e) => setToColor(e.target.value)}
                    className="w-6 h-6 rounded border border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[9.5px] uppercase truncate" dir="ltr">
                    {toColor}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setToColor(activeColorHex)}
                  className="mt-0.5 flex items-center justify-center gap-1 py-1 px-1.5 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9px] font-semibold text-[var(--studio-text)] cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/30"
                    style={{ backgroundColor: activeColorHex }}
                  />
                  <span>لون الفرشاة</span>
                </button>
              </div>
            </div>

            <GradingSlider
              label="التسامح اللوني (Tolerance)"
              value={repTolerance}
              min={5}
              max={120}
              unit=""
              onChange={setRepTolerance}
            />
            <GradingSlider
              label="نعومة الحواف (Edge Softness)"
              value={repSoftness}
              min={0}
              max={100}
              unit="%"
              onChange={setRepSoftness}
            />

            <div className="flex flex-col gap-1 pt-0.5 text-[10px]">
              <label className="flex items-center gap-1.5 text-[var(--studio-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveLuminance}
                  onChange={(e) => setPreserveLuminance(e.target.checked)}
                  className="accent-[var(--studio-accent)]"
                />
                <span>الحفاظ على الإضاءة والظلال الواقعية</span>
              </label>
              <label className="flex items-center gap-1.5 text-[var(--studio-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={livePreview}
                  onChange={(e) => setLivePreview(e.target.checked)}
                  className="accent-[var(--studio-accent)]"
                />
                <span>معاينة فورية حية قبل التثبيت</span>
              </label>
            </div>

            {isRaster && (
              <button
                type="button"
                onClick={handleCommitColorReplace}
                className="w-full py-2 px-3 rounded-lg bg-[var(--studio-accent)] hover:opacity-90 text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
              >
                <Repeat2 className="w-3.5 h-3.5" />
                <span>تطبيق استبدال اللون على الصورة</span>
              </button>
            )}
          </div>

          {/* Multi-Color Palette Swapper */}
          {isRaster && dominantColors.length > 0 && (
            <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2.5 flex flex-col gap-2">
              <div className="text-[10.5px] font-bold text-[var(--studio-text)]">
                تبديل لوحة ألوان الصورة دفعة واحدة
              </div>
              <div className="flex flex-col gap-1.5">
                {dominantColors.slice(0, 6).map((origHex) => {
                  const targetHex = paletteTargets[origHex] || origHex;
                  const changed = targetHex.toLowerCase() !== origHex.toLowerCase();
                  return (
                    <div
                      key={origHex}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--studio-panel-alt)] border border-[var(--studio-border-subtle)]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded border border-white/20"
                          style={{ backgroundColor: origHex }}
                        />
                        <span className="font-mono text-[9.5px] text-[var(--studio-text-muted)]" dir="ltr">
                          {origHex}
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--studio-text-muted)]">←</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={targetHex}
                          onChange={(e) =>
                            setPaletteTargets((prev) => ({ ...prev, [origHex]: e.target.value }))
                          }
                          className="w-5 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                        {changed && (
                          <button
                            type="button"
                            onClick={() =>
                              setPaletteTargets((prev) => ({ ...prev, [origHex]: origHex }))
                            }
                            className="text-[9px] text-[var(--studio-text-muted)] hover:text-white cursor-pointer"
                            title="إلغاء تعديل هذا اللون"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={modifiedSwapPairs.length === 0}
                onClick={() =>
                  onSwapLayerPalette(activeLayer.id, modifiedSwapPairs, {
                    tolerance: repTolerance,
                    preserveLuminance,
                  })
                }
                className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-[10px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  تطبيق تبديل اللوحة ({modifiedSwapPairs.length})
                </span>
              </button>
            </div>
          )}

          {/* Restore Original Image Button */}
          {isRaster && (
            <button
              type="button"
              onClick={() => {
                setLivePreview(false);
                onRestoreOriginalLayer(activeLayer.id);
              }}
              className="w-full py-1.5 px-2.5 rounded-lg bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-semibold text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>استرجاع ألوان الصورة الأصلية</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-2">
    <div className="text-[10px] font-bold text-[var(--studio-accent-text)] border-b border-[var(--studio-border-subtle)] pb-1">
      {title}
    </div>
    {children}
  </div>
);

const GradingSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  accentClass?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, accentClass, onChange }) => (
  <div className="flex flex-col gap-0.5">
    <div className="flex items-center justify-between text-[10px]">
      <span className={accentClass || 'text-[var(--studio-text-muted)]'}>{label}</span>
      <span className="font-mono text-[9.5px] tabular-nums text-[var(--studio-text)]" dir="ltr">
        {value > 0 && min < 0 ? `+${value}` : value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider"
    />
  </div>
);
