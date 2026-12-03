import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Box,
  FolderOpen,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react';
import {
  HardwareFinish,
  HardwareType,
  LeatherPreset,
  LightingPresetId,
  MaterialCategory,
  MaterialVariation,
  MedallionConfig,
  MedallionShape,
  MotifBlendMode,
  MotifConfig,
  MotifPresetId,
  ReferenceMaterialImage,
  ShaderLightingConfig,
  StrapConfig,
  StudioSection,
  UserModelAsset,
  UserReferenceAsset,
} from '../types/studio';
import { MATERIAL_CATEGORIES } from '../engine/textureEngine';
import { MANUFACTURING_TYPES, MEDALLION_MATERIALS } from '../engine/medallionEngine';
import { MOTIF_PRESETS } from '../engine/motifs';
import {
  cmToPx,
  inferStrapPreset,
  mmToPx,
  PIXEL_DPI_OPTIONS,
  pxToCm,
  pxToMm,
  STRAP_LENGTH_PRESETS,
} from '../engine/pixelStandard';
import { VariationThumbnails } from './VariationThumbnails';

export type QuickUploadTarget =
  | 'texture_ref'
  | 'medallion_material_ref'
  | 'medallion_element_ref'
  | 'strap_ref';

interface InspectorPanelProps {
  section: StudioSection;
  compact?: boolean;
  // Section 1 state
  category: MaterialCategory;
  onCategoryChange: (cat: MaterialCategory) => void;
  materialPrompt: string;
  onMaterialPromptChange: (val: string) => void;
  referenceImage: ReferenceMaterialImage | null;
  onReferenceImageChange: (img: ReferenceMaterialImage | null) => void;
  variations: MaterialVariation[];
  activeVariation: MaterialVariation;
  onSelectVariation: (v: MaterialVariation) => void;
  motif: MotifConfig;
  onMotifChange: (patch: Partial<MotifConfig>) => void;
  isGenerating: boolean;
  aiError: string | null;
  aiSummary: string | null;
  onGenerateAI: () => void;
  onSeedLocal: () => void;
  // Section 2 state
  strapConfig: StrapConfig;
  onStrapChange: (patch: Partial<StrapConfig>) => void;
  onStrapPullUp: () => void;
  onStrapDropDown: () => void;
  onStrapSwing: () => void;
  // Section 3 (Medallion) state
  medallionConfig: MedallionConfig;
  onMedallionChange: (patch: Partial<MedallionConfig>) => void;
  // User Library state
  userReferences: UserReferenceAsset[];
  userModels: UserModelAsset[];
  onOpenLibrary: () => void;
  onQuickUploadReference: (file: File, target: QuickUploadTarget) => void;
  onSelectSavedRefForTexture: (item: UserReferenceAsset) => void;
  onSelectSavedRefForMedallion: (item: UserReferenceAsset) => void;
  onSelectSavedRefForMedallionMaterial: (item: UserReferenceAsset) => void;
  onSelectSavedRefForStrap: (item: UserReferenceAsset) => void;
  // Shader state
  lighting: ShaderLightingConfig;
  onLightingChange: (patch: Partial<ShaderLightingConfig>) => void;
  onApplyLightingPreset: (preset: LightingPresetId) => void;
}

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step, unit = '', decimals = 2, onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-[#C5C9D1]">{label}</span>
      <span className="font-mono tabular-nums text-[#A1A1AA]" dir="ltr">
        {decimals === 0 ? Math.round(value) : value.toFixed(decimals)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="forge-slider"
    />
  </div>
);

const HARDWARE_OPTIONS: Array<{ id: HardwareType; label: string }> = [
  { id: 'lobster_clasp', label: 'مشبك دوّار (Lobster Clasp)' },
  { id: 'split_keyring', label: 'حلقة مفاتيح مزدوجة (Keyring)' },
  { id: 'carabiner', label: 'خطاف كارابينر معدني' },
  { id: 'd_ring', label: 'حلقة D بمسمار ربط' },
  { id: 'trigger_snap', label: 'مشبك زناد ثقيل' },
];

const FINISH_OPTIONS: Array<{ id: HardwareFinish; label: string; swatch: string }> = [
  { id: 'brushed_brass', label: 'نحاس مصقول', swatch: '#C8A252' },
  { id: 'gunmetal', label: 'رمادي معدني', swatch: '#4B5058' },
  { id: 'chrome', label: 'كروم لامع', swatch: '#DCE1E8' },
  { id: 'matte_black', label: 'أسود مطفي', swatch: '#222428' },
  { id: 'aged_copper', label: 'نحاس معتّق', swatch: '#B46A46' },
];

const LEATHER_OPTIONS: Array<{ id: LeatherPreset; label: string; swatch: string }> = [
  { id: 'saddle_tan', label: 'جلد سرجي عسلي', swatch: '#9E5D34' },
  { id: 'espresso_bridle', label: 'بني إسبريسو', swatch: '#3F271B' },
  { id: 'obsidian_pebble', label: 'أسود محبب', swatch: '#1E2023' },
  { id: 'oxblood_cordovan', label: 'عنابي كوردوفان', swatch: '#5E1F22' },
  { id: 'olive_suede', label: 'شامواه زيتوني', swatch: '#535C44' },
  { id: 'active_material', label: 'تطبيق خامة القسم الأول النشطة', swatch: '#F4F4F5' },
];

const MOTIF_MODES: Array<{ id: MotifBlendMode; label: string }> = [
  { id: 'fur_embed', label: 'دمج داخل الفراء والشعر' },
  { id: 'terrain_emboss', label: 'بروز تضاريسي نافر' },
  { id: 'tiled_pattern', label: 'نمط سطحي متكرر' },
  { id: 'cutout_inlay', label: 'تطعيم وقص غائر' },
];

const LIGHTING_PRESETS: Array<{ id: LightingPresetId; label: string }> = [
  { id: 'studio', label: 'استوديو ناعم' },
  { id: 'golden', label: 'حافة ذهبية دافئة' },
  { id: 'daylight', label: 'ضوء نهار بارد' },
  { id: 'noir', label: 'إضاءة درامية' },
];

const MEDALLION_SHAPES: Array<{ id: MedallionShape; label: string }> = [
  { id: 'round', label: 'دائري' },
  { id: 'shield', label: 'درع' },
  { id: 'rounded_tag', label: 'بطاقة مستديرة' },
  { id: 'oval', label: 'بيضاوي' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  section,
  compact = false,
  category,
  onCategoryChange,
  materialPrompt,
  onMaterialPromptChange,
  referenceImage,
  onReferenceImageChange,
  variations,
  activeVariation,
  onSelectVariation,
  motif,
  onMotifChange,
  isGenerating,
  aiError,
  aiSummary,
  onGenerateAI,
  onSeedLocal,
  strapConfig,
  onStrapChange,
  onStrapPullUp,
  onStrapDropDown,
  onStrapSwing,
  medallionConfig,
  onMedallionChange,
  userReferences,
  userModels,
  onOpenLibrary,
  onQuickUploadReference,
  onSelectSavedRefForTexture,
  onSelectSavedRefForMedallion,
  onSelectSavedRefForMedallionMaterial,
  onSelectSavedRefForStrap,
  lighting,
  onLightingChange,
  onApplyLightingPreset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const medallionFileInputRef = useRef<HTMLInputElement | null>(null);
  const medallionMatFileInputRef = useRef<HTMLInputElement | null>(null);
  const strapRefFileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragTextureRef, setDragTextureRef] = useState(false);
  const [dragMedallionRef, setDragMedallionRef] = useState(false);
  const [dragMedallionMatRef, setDragMedallionMatRef] = useState(false);
  const [dragStrapRef, setDragStrapRef] = useState(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onQuickUploadReference(file, 'texture_ref');
    e.target.value = '';
  };

  const handleMedallionFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onQuickUploadReference(file, 'medallion_element_ref');
    e.target.value = '';
  };

  const handleMedallionMatFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onQuickUploadReference(file, 'medallion_material_ref');
    e.target.value = '';
  };

  const handleStrapRefFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onQuickUploadReference(file, 'strap_ref');
    e.target.value = '';
  };

  const activeManufacturingMeta =
    MANUFACTURING_TYPES.find((m) => m.id === medallionConfig.manufacturingType) ??
    MANUFACTURING_TYPES[0];

  return (
    <aside
      className={`${
        compact
          ? 'w-full flex-1 min-h-0 border-t border-white/10'
          : 'w-[320px] xl:w-[360px] shrink-0 h-full border-r border-white/10'
      } bg-[#141416] overflow-y-auto no-scrollbar text-right`}
    >
      {/* Persistent Top Shortcut to My References & Models */}
      <div className="px-5 py-3.5 border-b border-white/8 bg-[#121214] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F2F3F5]">
            <FolderOpen className="w-3.5 h-3.5 text-[#F4F4F5] shrink-0" />
            <span className="truncate">مراجعي ونماذجي</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#9CA3AF] font-mono tabular-nums">
            <span>{userReferences.length} مرجع</span>
            <span aria-hidden="true">·</span>
            <span>{userModels.length} نموذج 3D</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#222630] hover:bg-[#2B303C] text-[#D4D4D8] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Box className="w-3.5 h-3.5" />
          <span>إدارة وإدخال</span>
        </button>
      </div>

      {section === 'texture' && (
        <div className="p-5 space-y-6">
          {/* Material Category Selection */}
          <div>
            <h2 className="text-sm font-semibold text-[#F2F3F5]">الخامة المرجعية الأساسية</h2>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              اختر فئة الخامة أو ارفع صورة مرجعية لتوليد 10 تنويعات عالية الدقة مع خرائط التضاريس.
            </p>

            <div className="mt-3 space-y-3">
              {(['جلود وفراء الحيوانات', 'الورق والتجليد', 'الشبكات الهندسية'] as const).map(
                (group) => (
                  <div key={group}>
                    <div className="text-[11px] font-medium text-[#8A8A93] mb-1.5">{group}</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {MATERIAL_CATEGORIES.filter((c) => c.group === group).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onCategoryChange(c.id)}
                          className={`px-2.5 py-2 rounded text-right text-xs font-medium transition-colors truncate cursor-pointer ${
                            category === c.id
                              ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                              : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* Reference Image Upload & Prompt */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="material-prompt" className="text-xs font-semibold text-[#F2F3F5]">
                إدخال صورة مرجعية ووصف الخامة
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 text-xs text-[#F4F4F5] hover:text-[#D4D4D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{referenceImage ? 'تغيير الصورة' : 'اختيار من الجهاز'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {referenceImage ? (
              <div className="flex items-center gap-3 p-2.5 rounded bg-[#1C1F25] border border-[#F4F4F5]/50">
                <img
                  src={referenceImage.dataUrl}
                  alt={referenceImage.name}
                  className="w-11 h-11 rounded object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#F2F3F5] truncate">
                    {referenceImage.name}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">تم إرفاق العينة المرجعية وحفظها في مراجعي</div>
                </div>
                <button
                  type="button"
                  onClick={() => onReferenceImageChange(null)}
                  className="p-1.5 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                  title="إزالة الصورة المرجعية"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTextureRef(true);
                }}
                onDragLeave={() => setDragTextureRef(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTextureRef(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    onQuickUploadReference(file, 'texture_ref');
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded border border-dashed p-3.5 text-center transition-colors cursor-pointer ${
                  dragTextureRef
                    ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                    : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60'
                }`}
              >
                <Upload className="w-4 h-4 mx-auto text-[#F4F4F5] mb-1" />
                <div className="text-xs font-medium text-[#D6D9DF]">
                  اسحب صورة مرجعية هنا أو اضغط للرفع
                </div>
                <div className="text-[10px] text-[#8A8A93] mt-0.5">
                  تُحفظ تلقائياً داخل "مراجعي ونماذجي"
                </div>
              </div>
            )}

            {userReferences.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#8A8A93]">اختيار سريع من مراجعي المحفوظة:</div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {userReferences.slice(0, 6).map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => onSelectSavedRefForTexture(ref)}
                      className={`w-11 h-11 rounded overflow-hidden border shrink-0 bg-[#101216] cursor-pointer ${
                        referenceImage?.name === ref.name
                          ? 'border-[#F4F4F5]'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                      title={ref.name}
                    >
                      <img src={ref.dataUrl} alt={ref.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              id="material-prompt"
              rows={2}
              value={materialPrompt}
              onChange={(e) => onMaterialPromptChange(e.target.value)}
              placeholder="مثال: جلد بقر دافئ بشعيرات كستنائية ناعمة، أو قصاصات ورق قطني بطبقات معمارية..."
              className="w-full rounded bg-[#1A1D22] border border-white/10 px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6C727F] focus:outline-none focus:border-[#F4F4F5] resize-none"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isGenerating}
                onClick={onGenerateAI}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#F4F4F5] text-[#0B0B0C] text-xs font-semibold hover:bg-[#FFFFFF] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isGenerating ? 'جارٍ توليد 10 تنويعات...' : 'توليد 10 تنويعات بالذكاء الاصطناعي'}</span>
              </button>

              <button
                type="button"
                disabled={isGenerating}
                onClick={onSeedLocal}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-[#22252C] text-[#D6D9DF] text-xs font-medium hover:bg-[#2C3039] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="توليد 10 بذور عشوائية فورية محلياً"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>عشوائي ×10</span>
              </button>
            </div>

            {aiError && (
              <div className="flex items-start gap-2 p-2.5 rounded bg-[#1C1C1F] border border-[#52525B] text-xs text-[#E4E4E7]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4D4D8]" />
                <div className="leading-relaxed">{aiError}</div>
              </div>
            )}

            {aiSummary && !aiError && (
              <p className="text-xs text-[#9EA4B0] leading-relaxed">{aiSummary}</p>
            )}
          </div>

          <div className="h-px bg-white/8" />

          {/* Feature / Motif Overlay Controls */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F3F5]">تداخل عنصر / زخرفة (Motif)</h3>
                <p className="text-xs text-[#9CA3AF]">
                  دمج شكل مثل حصان أو مبنى مباشرة داخل الفراء أو الشعر أو التضاريس.
                </p>
              </div>
              <button
                type="button"
                dir="ltr"
                role="switch"
                aria-checked={motif.enabled}
                onClick={() => onMotifChange({ enabled: !motif.enabled })}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  motif.enabled ? 'bg-[#F4F4F5]' : 'bg-[#2E2E33]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    motif.enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {motif.enabled && (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-2 gap-1.5">
                  {MOTIF_PRESETS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onMotifChange({ preset: m.id })}
                      className={`px-2.5 py-2 rounded text-right text-xs font-medium transition-colors truncate cursor-pointer ${
                        motif.preset === m.id
                          ? 'bg-[#2B303A] text-white border border-[#F4F4F5]'
                          : 'bg-[#1C1F25] text-[#B5BAC4] border border-transparent hover:bg-[#242830]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onMotifChange({ preset: 'custom' as MotifPresetId })}
                    className={`col-span-2 px-2.5 py-2 rounded text-right text-xs font-medium transition-colors cursor-pointer ${
                      motif.preset === 'custom'
                        ? 'bg-[#2B303A] text-white border border-[#F4F4F5]'
                        : 'bg-[#1C1F25] text-[#B5BAC4] border border-transparent hover:bg-[#242830]'
                    }`}
                  >
                    شكل مخصص بالذكاء الاصطناعي
                  </button>
                </div>

                {motif.preset === 'custom' && (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={motif.customPrompt}
                      onChange={(e) => onMotifChange({ customPrompt: e.target.value })}
                      placeholder="صف الشكل (مثل: صقر محلق، برج حديث) ثم اضغط توليد..."
                      className="w-full rounded bg-[#1A1D22] border border-white/10 px-3 py-2 text-xs text-[#F2F3F5] placeholder:text-[#6C727F] focus:outline-none focus:border-[#F4F4F5]"
                    />
                  </div>
                )}

                <div>
                  <div className="text-xs text-[#C5C9D1] mb-1.5">أسلوب الدمج مع السطح</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MOTIF_MODES.map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onMotifChange({ blendMode: mode.id })}
                        className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          motif.blendMode === mode.id
                            ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                            : 'bg-[#1C1F25] text-[#B4B4BC] hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderRow
                  label="حجم العنصر"
                  value={motif.scale}
                  min={0.3}
                  max={1.45}
                  step={0.05}
                  onChange={(v) => onMotifChange({ scale: v })}
                />
                <SliderRow
                  label="تكرار النمط"
                  value={motif.repeat}
                  min={1}
                  max={5}
                  step={1}
                  decimals={0}
                  unit="×"
                  onChange={(v) => onMotifChange({ repeat: v })}
                />
                <SliderRow
                  label="قوة التداخل"
                  value={motif.strength}
                  min={0.15}
                  max={1.0}
                  step={0.05}
                  onChange={(v) => onMotifChange({ strength: v })}
                />
                <SliderRow
                  label="زاوية الدوران"
                  value={motif.rotation}
                  min={-45}
                  max={45}
                  step={1}
                  decimals={0}
                  unit="°"
                  onChange={(v) => onMotifChange({ rotation: v })}
                />
                <SliderRow
                  label="تباين البروز والصبغة"
                  value={motif.contrast}
                  min={-1.0}
                  max={1.0}
                  step={0.05}
                  onChange={(v) => onMotifChange({ contrast: v })}
                />
              </div>
            )}
          </div>

          <div className="h-px bg-white/8" />

          {/* 10 Generated Variations Gallery */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F2F3F5]">التنويعات المولّدة</h3>
              <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
                {variations.length} عينات
              </span>
            </div>

            <VariationThumbnails
              variations={variations}
              activeId={activeVariation.id}
              motif={motif}
              onSelect={onSelectVariation}
            />
          </div>
        </div>
      )}

      {section === 'strap' && (
        <div className="p-5 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-[#F2F3F5]">
              طول الشريط ووضع البكسل المعياري
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
              اختر طول الشريط من قصير جداً إلى طويل جداً مع إمكانية تفعيل وضع البكسل المعياري للمقاسات الدقيقة.
            </p>

            {/* 5 Strap Length Presets */}
            <div className="mt-3 grid grid-cols-5 gap-1">
              {STRAP_LENGTH_PRESETS.map((preset) => {
                const active = strapConfig.lengthPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onStrapChange({
                        lengthPreset: preset.id,
                        lengthCm: preset.lengthCm,
                      })
                    }
                    className={`px-1 py-2 rounded text-center text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#F4F4F5] text-[#0B0B0C] font-semibold'
                        : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                    }`}
                    title={`${preset.labelAr} (${preset.lengthCm} سم)`}
                  >
                    {preset.labelAr}
                  </button>
                );
              })}
            </div>

            {/* Standard Pixel Mode Toggle */}
            <div className="mt-4 p-3 rounded bg-[#1A1D22] border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#F2F3F5]">وضع البكسل المعياري</div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    معايرة طول وعرض الشريط بوحدة البكسل القياسية (px)
                  </div>
                </div>
                <button
                  type="button"
                  dir="ltr"
                  role="switch"
                  aria-checked={strapConfig.pixelMode}
                  onClick={() => onStrapChange({ pixelMode: !strapConfig.pixelMode })}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    strapConfig.pixelMode ? 'bg-[#F4F4F5]' : 'bg-[#2E2E33]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      strapConfig.pixelMode ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {strapConfig.pixelMode && (
                <div className="space-y-3 pt-1 border-t border-white/8">
                  <div className="grid grid-cols-3 gap-1">
                    {PIXEL_DPI_OPTIONS.map((opt) => (
                      <button
                        key={opt.dpi}
                        type="button"
                        onClick={() => onStrapChange({ pixelStandardDpi: opt.dpi })}
                        className={`px-2 py-1.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                          strapConfig.pixelStandardDpi === opt.dpi
                            ? 'bg-[#F4F4F5] text-[#0B0B0C] font-semibold'
                            : 'bg-[#14171C] text-[#B4B4BC] hover:text-white'
                        }`}
                        dir="ltr"
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[11px] text-[#9EA4B0]">طول الشريط (px)</span>
                      <input
                        type="number"
                        dir="ltr"
                        min={cmToPx(10, strapConfig.pixelStandardDpi)}
                        max={cmToPx(80, strapConfig.pixelStandardDpi)}
                        value={cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi)}
                        onChange={(e) => {
                          const pxVal = Number(e.target.value);
                          if (!Number.isFinite(pxVal) || pxVal <= 0) return;
                          const nextCm = Math.max(
                            10,
                            Math.min(80, Math.round(pxToCm(pxVal, strapConfig.pixelStandardDpi))),
                          );
                          onStrapChange({
                            lengthCm: nextCm,
                            lengthPreset: inferStrapPreset(nextCm),
                          });
                        }}
                        className="w-full rounded bg-[#121214] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-[#F2F3F5] focus:outline-none focus:border-[#F4F4F5]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-[#9EA4B0]">عرض الشريط (px)</span>
                      <input
                        type="number"
                        dir="ltr"
                        min={mmToPx(10, strapConfig.pixelStandardDpi)}
                        max={mmToPx(40, strapConfig.pixelStandardDpi)}
                        value={mmToPx(strapConfig.widthMm, strapConfig.pixelStandardDpi)}
                        onChange={(e) => {
                          const pxVal = Number(e.target.value);
                          if (!Number.isFinite(pxVal) || pxVal <= 0) return;
                          const nextMm = Math.max(
                            10,
                            Math.min(40, Math.round(pxToMm(pxVal, strapConfig.pixelStandardDpi))),
                          );
                          onStrapChange({ widthMm: nextMm });
                        }}
                        className="w-full rounded bg-[#121214] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-[#F2F3F5] focus:outline-none focus:border-[#F4F4F5]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 space-y-4">
              <SliderRow
                label={
                  strapConfig.pixelMode
                    ? `طول الشريط (${cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi)} px)`
                    : 'طول الشريط'
                }
                value={strapConfig.lengthCm}
                min={10}
                max={80}
                step={1}
                decimals={0}
                unit=" cm"
                onChange={(v) =>
                  onStrapChange({
                    lengthCm: v,
                    lengthPreset: inferStrapPreset(v),
                  })
                }
              />
              <SliderRow
                label={
                  strapConfig.pixelMode
                    ? `عرض الشريط (${mmToPx(strapConfig.widthMm, strapConfig.pixelStandardDpi)} px)`
                    : 'عرض الشريط'
                }
                value={strapConfig.widthMm}
                min={10}
                max={40}
                step={1}
                decimals={0}
                unit=" mm"
                onChange={(v) => onStrapChange({ widthMm: v })}
              />
              <SliderRow
                label="سماكة الجلد"
                value={strapConfig.thicknessMm}
                min={1.8}
                max={4.5}
                step={0.1}
                decimals={1}
                unit=" mm"
                onChange={(v) => onStrapChange({ thicknessMm: v })}
              />
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* Strap Reference Image Upload */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#F2F3F5]">إدخال مرجع خامة للشريط</h3>
              <button
                type="button"
                onClick={() => strapRefFileInputRef.current?.click()}
                className="flex items-center gap-1 text-xs text-[#F4F4F5] hover:text-[#D4D4D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{strapConfig.referenceImage ? 'تغيير المرجع' : 'رفع مرجع'}</span>
              </button>
              <input
                ref={strapRefFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleStrapRefFileSelect}
                className="hidden"
              />
            </div>

            {strapConfig.referenceImage ? (
              <div className="flex items-center gap-3 p-2.5 rounded bg-[#1C1F25] border border-[#F4F4F5]/50">
                <img
                  src={strapConfig.referenceImage.dataUrl}
                  alt={strapConfig.referenceImage.name}
                  className="w-10 h-10 rounded object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#F2F3F5] truncate">
                    {strapConfig.referenceImage.name}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">مرجع الخامة مطبّق على الشريط</div>
                </div>
                <button
                  type="button"
                  onClick={() => onStrapChange({ referenceImage: null })}
                  className="p-1.5 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                  title="إزالة المرجع"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragStrapRef(true);
                }}
                onDragLeave={() => setDragStrapRef(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragStrapRef(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    onQuickUploadReference(file, 'strap_ref');
                  }
                }}
                onClick={() => strapRefFileInputRef.current?.click()}
                className={`rounded border border-dashed p-3 text-center transition-colors cursor-pointer ${
                  dragStrapRef
                    ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                    : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60'
                }`}
              >
                <Upload className="w-4 h-4 mx-auto text-[#F4F4F5] mb-1" />
                <div className="text-xs font-medium text-[#D6D9DF]">
                  اسحب صورة مرجع جلد أو قماش لتطبيقها على الشريط
                </div>
              </div>
            )}

            {userReferences.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {userReferences.slice(0, 6).map((ref) => (
                  <button
                    key={ref.id}
                    type="button"
                    onClick={() => onSelectSavedRefForStrap(ref)}
                    className={`w-10 h-10 rounded overflow-hidden border shrink-0 bg-[#101216] cursor-pointer ${
                      strapConfig.referenceImage?.name === ref.name
                        ? 'border-[#F4F4F5]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                    title={ref.name}
                  >
                    <img src={ref.dataUrl} alt={ref.name} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="h-px bg-white/8" />

          {/* Hardware Attachment Selector */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">القطعة المعدنية المرفقة</h3>
            <div className="grid grid-cols-1 gap-1.5">
              {HARDWARE_OPTIONS.map((hw) => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => onStrapChange({ hardware: hw.id })}
                  className={`px-3 py-2 rounded text-right text-xs font-medium transition-colors cursor-pointer ${
                    strapConfig.hardware === hw.id
                      ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                  }`}
                >
                  {hw.label}
                </button>
              ))}
            </div>

            <div className="pt-2">
              <div className="text-xs text-[#C5C9D1] mb-2">طلاء المعدن</div>
              <div className="grid grid-cols-2 gap-1.5">
                {FINISH_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onStrapChange({ hardwareFinish: f.id })}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                      strapConfig.hardwareFinish === f.id
                        ? 'bg-[#2C2C31] text-white border border-[#F4F4F5]'
                        : 'bg-[#1C1F25] text-[#B4B4BC] border border-transparent hover:text-white'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/15"
                      style={{ backgroundColor: f.swatch }}
                    />
                    <span className="truncate">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* Leather Finish & Stitching */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">خامة الجلد والخياطة الجانبية</h3>
            <div className="grid grid-cols-1 gap-1.5">
              {LEATHER_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onStrapChange({ leatherPreset: l.id })}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    strapConfig.leatherPreset === l.id
                      ? 'bg-[#2C2C31] text-white border border-[#F4F4F5]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] border border-transparent hover:bg-[#242830]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/15"
                    style={{ backgroundColor: l.swatch }}
                  />
                  <span className="truncate">{l.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#C5C9D1]">خياطة الحواف (Saddle Stitch)</span>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={strapConfig.stitchColor}
                  onChange={(e) => onStrapChange({ stitchColor: e.target.value })}
                  aria-label="لون خيط الخياطة"
                  className="w-6 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                />
                <button
                  type="button"
                  dir="ltr"
                  role="switch"
                  aria-checked={strapConfig.showStitching}
                  onClick={() => onStrapChange({ showStitching: !strapConfig.showStitching })}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    strapConfig.showStitching ? 'bg-[#F4F4F5]' : 'bg-[#2E2E33]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      strapConfig.showStitching ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* Spring / Cloth Physics Controls */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F2F3F5]">فيزياء المرونة والقماش</h3>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                اختبر الشد والارتداد الطبيعي للجلد عند السحب للأعلى أو الإسقاط للأسفل.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onStrapPullUp}
                className="flex items-center justify-center gap-1 py-2 rounded bg-[#F4F4F5] text-[#0B0B0C] text-xs font-semibold hover:bg-[#FFFFFF] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>سحب</span>
              </button>
              <button
                type="button"
                onClick={onStrapDropDown}
                className="flex items-center justify-center gap-1 py-2 rounded bg-[#242830] text-[#F2F3F5] text-xs font-medium hover:bg-[#2F343E] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>إسقاط</span>
              </button>
              <button
                type="button"
                onClick={onStrapSwing}
                className="flex items-center justify-center gap-1 py-2 rounded bg-[#242830] text-[#F2F3F5] text-xs font-medium hover:bg-[#2F343E] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Waves className="w-3.5 h-3.5" />
                <span>تموّج</span>
              </button>
            </div>

            <SliderRow
              label="مقاومة التمدد (الصلابة)"
              value={strapConfig.stiffness}
              min={0.35}
              max={1.0}
              step={0.02}
              onChange={(v) => onStrapChange({ stiffness: v })}
            />
            <SliderRow
              label="مرونة انثناء الجلد"
              value={strapConfig.flexBending}
              min={0.1}
              max={0.95}
              step={0.05}
              onChange={(v) => onStrapChange({ flexBending: v })}
            />
            <SliderRow
              label="قوة الجاذبية"
              value={strapConfig.gravity}
              min={4.0}
              max={18.0}
              step={0.5}
              decimals={1}
              unit=" m/s²"
              onChange={(v) => onStrapChange({ gravity: v })}
            />
            <SliderRow
              label="تخميد الحركة"
              value={strapConfig.damping}
              min={0.92}
              max={0.995}
              step={0.005}
              decimals={3}
              onChange={(v) => onStrapChange({ damping: v })}
            />
          </div>
        </div>
      )}

      {section === 'medallion' && (
        <div className="p-5 space-y-6">
          {/* 1. Select Material + Material Reference Upload */}
          <div className="space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[#F2F3F5]">اختيار الخامة وإدخال مرجع الميدالية</h2>
              <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">
                حدّد خامة الميدالية أو ارفع صورة مرجع خامة لتكسية سطح الميدالية مباشرة.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {MEDALLION_MATERIALS.map((mat) => {
                  const active = medallionConfig.material === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => onMedallionChange({ material: mat.id })}
                      className={`px-3 py-2.5 rounded text-right transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                          : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{mat.labelAr}</div>
                      <div
                        className={`text-[10px] font-mono mt-0.5 truncate ${
                          active ? 'text-[#0B0B0C]/75' : 'text-[#8A8A93]'
                        }`}
                        dir="ltr"
                      >
                        {mat.labelEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Medallion Material Reference Input */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#D6D9DF]">مرجع خامة الميدالية (صورة سطح)</span>
                <button
                  type="button"
                  onClick={() => medallionMatFileInputRef.current?.click()}
                  className="flex items-center gap-1 text-xs text-[#F4F4F5] hover:text-[#D4D4D8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{medallionConfig.materialReferenceImage ? 'تغيير المرجع' : 'رفع مرجع خامة'}</span>
                </button>
                <input
                  ref={medallionMatFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleMedallionMatFileSelect}
                  className="hidden"
                />
              </div>

              {medallionConfig.materialReferenceImage ? (
                <div className="flex items-center gap-3 p-2.5 rounded bg-[#1C1F25] border border-[#F4F4F5]/50">
                  <img
                    src={medallionConfig.materialReferenceImage.dataUrl}
                    alt={medallionConfig.materialReferenceImage.name}
                    className="w-11 h-11 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#F2F3F5] truncate">
                      {medallionConfig.materialReferenceImage.name}
                    </div>
                    <div className="text-[11px] text-[#9CA3AF]">مرجع الخامة مطبّق على جسم الميدالية</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMedallionChange({ materialReferenceImage: null })}
                    className="p-1.5 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                    title="إزالة مرجع الخامة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragMedallionMatRef(true);
                  }}
                  onDragLeave={() => setDragMedallionMatRef(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragMedallionMatRef(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      onQuickUploadReference(file, 'medallion_material_ref');
                    }
                  }}
                  onClick={() => medallionMatFileInputRef.current?.click()}
                  className={`rounded border border-dashed p-3 text-center transition-colors cursor-pointer ${
                    dragMedallionMatRef
                      ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                      : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60'
                  }`}
                >
                  <Upload className="w-4 h-4 mx-auto text-[#F4F4F5] mb-1" />
                  <div className="text-xs font-medium text-[#D6D9DF]">
                    اسحب صورة مرجع خامة هنا لتلبيس الميدالية
                  </div>
                </div>
              )}

              {userReferences.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {userReferences.slice(0, 6).map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => onSelectSavedRefForMedallionMaterial(ref)}
                      className={`w-10 h-10 rounded overflow-hidden border shrink-0 bg-[#101216] cursor-pointer ${
                        medallionConfig.materialReferenceImage?.name === ref.name
                          ? 'border-[#F4F4F5]'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                      title={`تطبيق "${ref.name}" كخامة للميدالية`}
                    >
                      <img src={ref.dataUrl} alt={ref.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* 2. Element Image Upload / Preset Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F3F5]">صورة العنصر أو الشعار</h3>
                <p className="text-xs text-[#9CA3AF]">
                  ارفع صورة مرجعية أو اختر شكلاً جاهزاً لتحويله إلى طبقة ثلاثية الأبعاد.
                </p>
              </div>
              <button
                type="button"
                onClick={() => medallionFileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#22252C] text-[#F4F4F5] hover:bg-[#2B303A] hover:text-[#D4D4D8] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{medallionConfig.elementImage ? 'تغيير الصورة' : 'رفع صورة'}</span>
              </button>
              <input
                ref={medallionFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleMedallionFileSelect}
                className="hidden"
              />
            </div>

            {medallionConfig.elementImage ? (
              <div className="flex items-center gap-3 p-2.5 rounded bg-[#1C1F25] border border-[#F4F4F5]/50">
                <img
                  src={medallionConfig.elementImage.dataUrl}
                  alt={medallionConfig.elementImage.name}
                  className="w-12 h-12 rounded object-contain bg-[#111317] p-1 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#F2F3F5] truncate">
                    {medallionConfig.elementImage.name}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    صورة عنصر مرفوعة — معالجة التضاريس تلقائية
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onMedallionChange({ elementImage: null })}
                  className="p-1.5 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
                  title="إزالة صورة العنصر"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragMedallionRef(true);
                }}
                onDragLeave={() => setDragMedallionRef(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragMedallionRef(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    onQuickUploadReference(file, 'medallion_element_ref');
                  }
                }}
                onClick={() => medallionFileInputRef.current?.click()}
                className={`rounded border border-dashed p-3.5 text-center transition-colors cursor-pointer ${
                  dragMedallionRef
                    ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                    : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60'
                }`}
              >
                <Upload className="w-4 h-4 mx-auto text-[#F4F4F5] mb-1" />
                <div className="text-xs font-medium text-[#D6D9DF]">
                  اسحب صورة العنصر أو الشعار هنا أو اضغط للرفع
                </div>
                <div className="text-[10px] text-[#8A8A93] mt-0.5">
                  PNG شفافة، JPG، أو SVG — تُحفظ في مراجعي تلقائياً
                </div>
              </div>
            )}

            {userReferences.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#8A8A93]">اختيار سريع من مراجعي المحفوظة:</div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {userReferences.slice(0, 6).map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => onSelectSavedRefForMedallion(ref)}
                      className={`w-11 h-11 rounded overflow-hidden border shrink-0 bg-[#101216] p-0.5 cursor-pointer ${
                        medallionConfig.elementImage?.name === ref.name
                          ? 'border-[#F4F4F5]'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                      title={ref.name}
                    >
                      <img src={ref.dataUrl} alt={ref.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-[11px] font-medium text-[#8A8A93] mb-1.5">
                أو اختر رمزاً مرجعياً جاهزاً
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MOTIF_PRESETS.filter(
                  (m): m is typeof m & { id: MedallionConfig['elementPreset'] } =>
                    m.id !== 'custom',
                ).map((m) => {
                  const active =
                    !medallionConfig.elementImage && medallionConfig.elementPreset === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onMedallionChange({ elementPreset: m.id, elementImage: null })
                      }
                      className={`px-2.5 py-2 rounded text-right text-xs font-medium transition-colors truncate cursor-pointer ${
                        active
                          ? 'bg-[#2B303A] text-white border border-[#F4F4F5]'
                          : 'bg-[#1C1F25] text-[#B5BAC4] border border-transparent hover:bg-[#242830]'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* 3. Manufacturing Type (All 6 with Descriptions) */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F2F3F5]">نوع التصنيع</h3>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                اختر تقنية التصنيع لتغيير بنية الطبقات، البروز ثلاثي الأبعاد، والخياطة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {MANUFACTURING_TYPES.map((type) => {
                const active = medallionConfig.manufacturingType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => onMedallionChange({ manufacturingType: type.id })}
                    className={`px-3 py-2.5 rounded text-right transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2C2C31] text-white border border-[#F4F4F5]'
                        : 'bg-[#1C1F25] text-[#C5C9D1] border border-transparent hover:bg-[#242830] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{type.labelAr}</span>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          active ? 'text-[#D4D4D8]' : 'text-[#8A8A93]'
                        }`}
                        dir="ltr"
                      >
                        {type.labelEn}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Manufacturing Type Detailed Explanation */}
            <div className="p-3 rounded bg-[#1A1D22] border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F2F3F5]">
                  {activeManufacturingMeta.labelAr}
                </span>
                <span className="text-[10px] font-mono text-[#F4F4F5]" dir="ltr">
                  {activeManufacturingMeta.labelEn}
                </span>
              </div>
              <p className="text-xs text-[#A9AFBA] leading-relaxed">
                {activeManufacturingMeta.descriptionAr}
              </p>
              <div className="pt-1.5 border-t border-white/6 flex items-center justify-between text-[11px] text-[#9CA3AF]">
                <span>
                  {activeManufacturingMeta.hasPerimeterStitching
                    ? 'الحواف: خياطة محيطية ظاهرة'
                    : 'الحواف: كبس حراري محكم بدون خياطة'}
                </span>
                <span>الخلفية: مسطحة تماماً</span>
              </div>
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* 4. Medallion Shape & Colors */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F2F3F5]">شكل الميدالية والألوان</h3>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {MEDALLION_SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onMedallionChange({ shape: s.id })}
                    className={`px-2.5 py-2 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      medallionConfig.shape === s.id
                        ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                        : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#C5C9D1]">لون الخامة الأساسية</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#9CA3AF]" dir="ltr">
                    {medallionConfig.baseColor.toUpperCase()}
                  </span>
                  <input
                    type="color"
                    value={medallionConfig.baseColor}
                    onChange={(e) => onMedallionChange({ baseColor: e.target.value })}
                    aria-label="لون الخامة الأساسية"
                    className="w-6 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#C5C9D1]">لون العنصر / الطبقة الثانوية</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#9CA3AF]" dir="ltr">
                    {medallionConfig.accentColor.toUpperCase()}
                  </span>
                  <input
                    type="color"
                    value={medallionConfig.accentColor}
                    onChange={(e) => onMedallionChange({ accentColor: e.target.value })}
                    aria-label="لون العنصر أو الطبقة الثانوية"
                    className="w-6 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                  />
                </div>
              </div>

              {activeManufacturingMeta.hasPerimeterStitching && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#C5C9D1]">لون خيط الحواف</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-[#9CA3AF]" dir="ltr">
                      {medallionConfig.stitchColor.toUpperCase()}
                    </span>
                    <input
                      type="color"
                      value={medallionConfig.stitchColor}
                      onChange={(e) => onMedallionChange({ stitchColor: e.target.value })}
                      aria-label="لون خيط الحواف"
                      className="w-6 h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* 5. Relief & Dimensions */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">أبعاد البروز والسماكة</h3>
            <SliderRow
              label="حجم العنصر"
              value={medallionConfig.elementScale}
              min={0.35}
              max={1.15}
              step={0.05}
              onChange={(v) => onMedallionChange({ elementScale: v })}
            />
            <SliderRow
              label="عمق البروز / الانتفاخ"
              value={medallionConfig.reliefDepth}
              min={0.2}
              max={1.0}
              step={0.05}
              onChange={(v) => onMedallionChange({ reliefDepth: v })}
            />
            <SliderRow
              label="سماكة الميدالية"
              value={medallionConfig.thicknessMm}
              min={3.0}
              max={10.0}
              step={0.2}
              decimals={1}
              unit=" mm"
              onChange={(v) => onMedallionChange({ thicknessMm: v })}
            />
          </div>

          <div className="h-px bg-white/8" />

          {/* 5B. Attached Strap Length Presets + Standard Pixel Mode */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F3F5]">طول الشريط ووضع البكسل المعياري</h3>
                <p className="mt-0.5 text-xs text-[#9CA3AF]">
                  إرفاق شريط مع الميدالية واختيار طوله من قصير جداً إلى طويل جداً بمعايرة البكسل.
                </p>
              </div>
              <button
                type="button"
                dir="ltr"
                role="switch"
                aria-checked={medallionConfig.attachedStrapEnabled}
                onClick={() =>
                  onMedallionChange({ attachedStrapEnabled: !medallionConfig.attachedStrapEnabled })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  medallionConfig.attachedStrapEnabled ? 'bg-[#F4F4F5]' : 'bg-[#2E2E33]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    medallionConfig.attachedStrapEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {medallionConfig.attachedStrapEnabled && (
              <div className="space-y-3">
                <div className="grid grid-cols-5 gap-1">
                  {STRAP_LENGTH_PRESETS.map((preset) => {
                    const active = medallionConfig.strapLengthPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onMedallionChange({
                            strapLengthPreset: preset.id,
                            strapLengthCm: preset.lengthCm,
                          })
                        }
                        className={`px-1 py-2 rounded text-center text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#F4F4F5] text-[#0B0B0C] font-semibold'
                            : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                        }`}
                        title={`${preset.labelAr} (${preset.lengthCm} سم)`}
                      >
                        {preset.labelAr}
                      </button>
                    );
                  })}
                </div>

                <SliderRow
                  label={
                    medallionConfig.pixelMode
                      ? `طول الشريط (${cmToPx(medallionConfig.strapLengthCm, medallionConfig.pixelStandardDpi)} px)`
                      : 'طول الشريط المرفق'
                  }
                  value={medallionConfig.strapLengthCm}
                  min={10}
                  max={80}
                  step={1}
                  decimals={0}
                  unit=" cm"
                  onChange={(v) =>
                    onMedallionChange({
                      strapLengthCm: v,
                      strapLengthPreset: inferStrapPreset(v),
                    })
                  }
                />

                <SliderRow
                  label={
                    medallionConfig.pixelMode
                      ? `عرض الشريط (${mmToPx(medallionConfig.strapWidthMm, medallionConfig.pixelStandardDpi)} px)`
                      : 'عرض الشريط'
                  }
                  value={medallionConfig.strapWidthMm}
                  min={10}
                  max={36}
                  step={1}
                  decimals={0}
                  unit=" mm"
                  onChange={(v) => onMedallionChange({ strapWidthMm: v })}
                />
              </div>
            )}

            {/* Pixel Standard Mode Box for Medallion + Strap */}
            <div className="p-3 rounded bg-[#1A1D22] border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#F2F3F5]">وضع البكسل المعياري</div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    ضبط ومقارنة أبعاد الميدالية والشريط بوحدة البكسل (px)
                  </div>
                </div>
                <button
                  type="button"
                  dir="ltr"
                  role="switch"
                  aria-checked={medallionConfig.pixelMode}
                  onClick={() => onMedallionChange({ pixelMode: !medallionConfig.pixelMode })}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    medallionConfig.pixelMode ? 'bg-[#F4F4F5]' : 'bg-[#2E2E33]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      medallionConfig.pixelMode ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {medallionConfig.pixelMode && (
                <div className="space-y-3 pt-1 border-t border-white/8">
                  <div className="grid grid-cols-3 gap-1">
                    {PIXEL_DPI_OPTIONS.map((opt) => (
                      <button
                        key={opt.dpi}
                        type="button"
                        onClick={() => onMedallionChange({ pixelStandardDpi: opt.dpi })}
                        className={`px-2 py-1.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                          medallionConfig.pixelStandardDpi === opt.dpi
                            ? 'bg-[#F4F4F5] text-[#0B0B0C] font-semibold'
                            : 'bg-[#14171C] text-[#B4B4BC] hover:text-white'
                        }`}
                        dir="ltr"
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="block text-[11px] text-[#9EA4B0]">قطر الميدالية (px)</span>
                      <input
                        type="number"
                        dir="ltr"
                        min={cmToPx(3, medallionConfig.pixelStandardDpi)}
                        max={cmToPx(15, medallionConfig.pixelStandardDpi)}
                        value={cmToPx(
                          medallionConfig.medallionDiameterCm,
                          medallionConfig.pixelStandardDpi,
                        )}
                        onChange={(e) => {
                          const pxVal = Number(e.target.value);
                          if (!Number.isFinite(pxVal) || pxVal <= 0) return;
                          const nextCm = Math.max(
                            3,
                            Math.min(15, pxToCm(pxVal, medallionConfig.pixelStandardDpi)),
                          );
                          onMedallionChange({ medallionDiameterCm: nextCm });
                        }}
                        className="w-full rounded bg-[#121214] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-[#F2F3F5] focus:outline-none focus:border-[#F4F4F5]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-[#9EA4B0]">طول الشريط (px)</span>
                      <input
                        type="number"
                        dir="ltr"
                        disabled={!medallionConfig.attachedStrapEnabled}
                        min={cmToPx(10, medallionConfig.pixelStandardDpi)}
                        max={cmToPx(80, medallionConfig.pixelStandardDpi)}
                        value={cmToPx(
                          medallionConfig.strapLengthCm,
                          medallionConfig.pixelStandardDpi,
                        )}
                        onChange={(e) => {
                          const pxVal = Number(e.target.value);
                          if (!Number.isFinite(pxVal) || pxVal <= 0) return;
                          const nextCm = Math.max(
                            10,
                            Math.min(
                              80,
                              Math.round(pxToCm(pxVal, medallionConfig.pixelStandardDpi)),
                            ),
                          );
                          onMedallionChange({
                            strapLengthCm: nextCm,
                            strapLengthPreset: inferStrapPreset(nextCm),
                          });
                        }}
                        className="w-full rounded bg-[#121214] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-[#F2F3F5] disabled:opacity-45 focus:outline-none focus:border-[#F4F4F5]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="h-px bg-white/8" />

          {/* 6. Keychain Hardware */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">قطعة التعليق المعدنية</h3>
            <div className="grid grid-cols-1 gap-1.5">
              {HARDWARE_OPTIONS.map((hw) => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => onMedallionChange({ hardware: hw.id })}
                  className={`px-3 py-2 rounded text-right text-xs font-medium transition-colors cursor-pointer ${
                    medallionConfig.hardware === hw.id
                      ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                  }`}
                >
                  {hw.label}
                </button>
              ))}
            </div>

            <div className="pt-2">
              <div className="text-xs text-[#C5C9D1] mb-2">طلاء المعدن</div>
              <div className="grid grid-cols-2 gap-1.5">
                {FINISH_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onMedallionChange({ hardwareFinish: f.id })}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                      medallionConfig.hardwareFinish === f.id
                        ? 'bg-[#2C2C31] text-white border border-[#F4F4F5]'
                        : 'bg-[#1C1F25] text-[#B4B4BC] border border-transparent hover:text-white'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/15"
                      style={{ backgroundColor: f.swatch }}
                    />
                    <span className="truncate">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'shader' && (
        <div className="p-5 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-[#F2F3F5]">منظومة إضاءة الاستوديو</h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              اضبط زاوية الضوء الرئيسي وانعكاسات البيئة والتعريض السينمائي.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {LIGHTING_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onApplyLightingPreset(p.id)}
                  className={`px-2.5 py-2 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    lighting.preset === p.id
                      ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-4">
              <SliderRow
                label="شدة الإضاءة الرئيسية"
                value={lighting.keyIntensity}
                min={0.2}
                max={3.0}
                step={0.05}
                onChange={(v) => onLightingChange({ keyIntensity: v })}
              />
              <SliderRow
                label="زاوية الضوء الأفقية"
                value={lighting.keyAzimuth}
                min={0}
                max={360}
                step={1}
                decimals={0}
                unit="°"
                onChange={(v) => onLightingChange({ keyAzimuth: v })}
              />
              <SliderRow
                label="ارتفاع الضوء الرئيسي"
                value={lighting.keyElevation}
                min={10}
                max={85}
                step={1}
                decimals={0}
                unit="°"
                onChange={(v) => onLightingChange({ keyElevation: v })}
              />
              <SliderRow
                label="إضاءة الملء المحيطية"
                value={lighting.fillIntensity}
                min={0.1}
                max={2.0}
                step={0.05}
                onChange={(v) => onLightingChange({ fillIntensity: v })}
              />
              <SliderRow
                label="إضاءة الحواف الخلفية"
                value={lighting.rimIntensity}
                min={0.0}
                max={2.5}
                step={0.05}
                onChange={(v) => onLightingChange({ rimIntensity: v })}
              />
              <SliderRow
                label="شدة انعكاس البيئة (IBL)"
                value={lighting.envIntensity}
                min={0.1}
                max={2.4}
                step={0.05}
                onChange={(v) => onLightingChange({ envIntensity: v })}
              />
              <SliderRow
                label="التعريض الضوئي (ACES)"
                value={lighting.exposure}
                min={0.55}
                max={1.8}
                step={0.05}
                onChange={(v) => onLightingChange({ exposure: v })}
              />
            </div>
          </div>

          <div className="h-px bg-white/8" />

          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#F2F3F5]">استجابة سطح الشيدر (PBR)</h3>
              <p className="mt-0.5 text-xs text-[#9CA3AF]">
                تحكم في عمق التضاريس وبريق الفراء والطبقة اللامعة والاتجاهية المعدنية.
              </p>
            </div>

            <SliderRow
              label="عمق بروز التضاريس"
              value={lighting.displacementScale}
              min={0.0}
              max={0.32}
              step={0.01}
              onChange={(v) => onLightingChange({ displacementScale: v })}
            />
            <SliderRow
              label="قوة خريطة النورمال"
              value={lighting.normalStrength}
              min={0.0}
              max={3.0}
              step={0.05}
              onChange={(v) => onLightingChange({ normalStrength: v })}
            />
            <SliderRow
              label="معامل الخشونة"
              value={lighting.roughnessScale}
              min={0.15}
              max={1.45}
              step={0.05}
              onChange={(v) => onLightingChange({ roughnessScale: v })}
            />
            <SliderRow
              label="تعزيز المعدنية"
              value={lighting.metalnessOffset}
              min={0.0}
              max={1.0}
              step={0.02}
              onChange={(v) => onLightingChange({ metalnessOffset: v })}
            />
            <SliderRow
              label="لمعة الفراء والمخمل (Sheen)"
              value={lighting.sheen}
              min={0.0}
              max={1.0}
              step={0.02}
              onChange={(v) => onLightingChange({ sheen: v })}
            />
            <SliderRow
              label="الطبقة اللامعة (Clearcoat)"
              value={lighting.clearcoat}
              min={0.0}
              max={1.0}
              step={0.02}
              onChange={(v) => onLightingChange({ clearcoat: v })}
            />
            <SliderRow
              label="المعدن المصقول الاتجاهي"
              value={lighting.anisotropy}
              min={0.0}
              max={1.0}
              step={0.02}
              onChange={(v) => onLightingChange({ anisotropy: v })}
            />
          </div>
        </div>
      )}
    </aside>
  );
};
