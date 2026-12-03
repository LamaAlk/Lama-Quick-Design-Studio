import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CodeStylePreset,
  DEFAULT_TRANSFORM_3D,
  EditorLayer,
  Transform3D,
} from '../types/editor';
import {
  getDefaultCodeStylePresets,
  parseEditedCodeStyle,
  recolorCodeStylePreset,
  serializeCodeStyle,
  SVG_SHAPE_PRESETS,
  SvgShapePreset,
} from '../utils/codeStyleEngine';
import {
  Box,
  Check,
  Code2,
  Copy,
  Layers,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';

interface Transform3DPanelProps {
  mode: '3d' | 'code';
  activeLayer: EditorLayer | null;
  onUpdateLayer3D: (id: string, patch: Partial<Transform3D>) => void;
  onResetLayer3D: (id: string) => void;
  onApply3DToAllCards: (t3d: Transform3D) => void;
  onApplyCodeStyleSvg: (
    preset: CodeStylePreset,
    svgInput: string,
    options: { separateLayers: boolean; targetSize: number; fallbackPreset?: SvgShapePreset }
  ) => void;
  onApplyCodeStyleToActiveLayer: (
    preset: CodeStylePreset,
    separateLayers: boolean
  ) => void;
}

const ACCENT_SWATCHES = [
  '#F0D22F',
  '#38BDF8',
  '#6D54F5',
  '#F472B6',
  '#34D399',
  '#FB923C',
  '#2A2A30',
];

export const Transform3DPanel: React.FC<Transform3DPanelProps> = ({
  mode,
  activeLayer,
  onUpdateLayer3D,
  onResetLayer3D,
  onApply3DToAllCards,
  onApplyCodeStyleSvg,
  onApplyCodeStyleToActiveLayer,
}) => {
  const t3d: Transform3D = activeLayer?.transform3d ?? DEFAULT_TRANSFORM_3D;

  // Interactive 3D Gimbal Dragging State
  const gimbalRef = useRef<HTMLDivElement | null>(null);
  const draggingGimbal = useRef(false);

  const updateGimbalFromPointer = (clientX: number, clientY: number) => {
    if (!activeLayer || !gimbalRef.current) return;
    const rect = gimbalRef.current.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
    onUpdateLayer3D(activeLayer.id, {
      rotateY: Math.round(nx * 65),
      rotateX: Math.round(-ny * 55),
    });
  };

  // Code Style Engine State
  const defaultPresets = useMemo(() => getDefaultCodeStylePresets(), []);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPresets[0].id);
  const [workingPreset, setWorkingPreset] = useState<CodeStylePreset>(defaultPresets[0]);
  const [codeText, setCodeText] = useState<string>(() => serializeCodeStyle(defaultPresets[0]));
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const [selectedShapeId, setSelectedShapeId] = useState<string>('lightning');
  const [customSvgInput, setCustomSvgInput] = useState<string>('');
  const [targetSize, setTargetSize] = useState<number>(210);
  const svgFileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedShapePreset = useMemo(
    () => SVG_SHAPE_PRESETS.find((s) => s.id === selectedShapeId) ?? SVG_SHAPE_PRESETS[0],
    [selectedShapeId]
  );

  const handleSelectPreset = (preset: CodeStylePreset) => {
    setSelectedPresetId(preset.id);
    setWorkingPreset(preset);
    setCodeText(serializeCodeStyle(preset));
    setCodeError(null);
  };

  const handleRecolorAccent = (hex: string) => {
    const updated = recolorCodeStylePreset(workingPreset, hex);
    setWorkingPreset(updated);
    setCodeText(serializeCodeStyle(updated));
    setCodeError(null);
  };

  const resolveCurrentPreset = (): CodeStylePreset | null => {
    const { preset, error } = parseEditedCodeStyle(codeText, workingPreset);
    if (error || !preset) {
      setCodeError(error ?? 'كود النمط غير صالح');
      return null;
    }
    setCodeError(null);
    setWorkingPreset(preset);
    return preset;
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Fallback ignored in sandboxed iframe
    }
  };

  const handleUploadSvgFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomSvgInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    const stop = () => {
      draggingGimbal.current = false;
    };
    window.addEventListener('pointerup', stop);
    return () => window.removeEventListener('pointerup', stop);
  }, []);

  if (mode === '3d') {
    return (
      <div className="flex-1 overflow-y-auto studio-scrollbar p-2.5 flex flex-col gap-3" dir="rtl">
        {!activeLayer ? (
          <div className="text-[10px] text-[var(--studio-text-muted)] text-center py-8">
            اختر طبقة من القائمة للتحكم بالزوايا ثلاثية الأبعاد (3D).
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-[var(--studio-text)] truncate flex items-center gap-1.5">
                  <Box className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
                  <span>إدارة الزوايا 3D</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetLayer3D(activeLayer.id)}
                title="إعادة ضبط الزوايا إلى 0°"
                className="px-2 py-1 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] text-[var(--studio-text)] flex items-center gap-1 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                تصفير
              </button>
            </div>

            {/* Interactive 3D Gimbal / Trackball Preview Pad */}
            <div
              ref={gimbalRef}
              onPointerDown={(e) => {
                draggingGimbal.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                updateGimbalFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingGimbal.current) {
                  updateGimbalFromPointer(e.clientX, e.clientY);
                }
              }}
              className="relative h-32 rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] overflow-hidden cursor-grab active:cursor-grabbing flex items-center justify-center touch-none"
              style={{
                backgroundImage:
                  'radial-gradient(circle at center, rgba(109,84,245,0.16) 0%, transparent 72%)',
              }}
            >
              {/* Axis crosshair */}
              <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--studio-border)]/70 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-[var(--studio-border)]/70 pointer-events-none" />

              {/* Live CSS 3D Preview Card */}
              <div
                className="pointer-events-none"
                style={{ perspective: `${Math.max(300, t3d.perspective * 0.45)}px` }}
              >
                <div
                  className="w-20 h-24 rounded-xl border border-violet-300/60 bg-gradient-to-br from-violet-500/80 via-indigo-600/75 to-slate-900/80 shadow-xl flex flex-col justify-between p-2 transition-transform duration-75"
                  style={{
                    transform: `rotateX(${t3d.rotateX}deg) rotateY(${t3d.rotateY}deg) rotateZ(${t3d.rotateZ}deg)`,
                  }}
                >
                  <span className="text-[10px] font-bold text-white/95 text-right">3D</span>
                  <span className="text-[10px] font-mono text-violet-200/90 text-left">
                    {t3d.rotateY}°
                  </span>
                </div>
              </div>

              <span className="absolute bottom-1.5 right-2 text-[9px] text-[var(--studio-text-muted)] pointer-events-none">
                اسحب للتدوير الحر X / Y
              </span>
              <span
                className="absolute top-1.5 left-2 font-mono text-[9px] text-[var(--studio-accent-text)] pointer-events-none tabular-nums"
                dir="ltr"
              >
                X:{t3d.rotateX}° Y:{t3d.rotateY}° Z:{t3d.rotateZ}°
              </span>
            </div>

            {/* Quick 3D Angle Presets */}
            <div className="grid grid-cols-2 gap-1">
              {[
                {
                  label: 'بطاقة مائلة يسار',
                  val: { rotateX: 5, rotateY: -28, rotateZ: 1, perspective: 920, depthShadow: 26, sheen: 70 },
                },
                {
                  label: 'بطاقة مائلة يمين',
                  val: { rotateX: 5, rotateY: 28, rotateZ: -1, perspective: 920, depthShadow: 26, sheen: 70 },
                },
                {
                  label: 'منظور أيزومتري',
                  val: { rotateX: 28, rotateY: -32, rotateZ: 14, perspective: 760, depthShadow: 34, sheen: 60 },
                },
                {
                  label: 'مسطح 0°',
                  val: { ...DEFAULT_TRANSFORM_3D },
                },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onUpdateLayer3D(activeLayer.id, p.val)}
                  className="px-2 py-1.5 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-medium text-[var(--studio-text)] transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Precision 3D Sliders */}
            <div className="flex flex-col gap-2 bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md p-2.5">
              <AngleSlider
                label="دوران أفقي (Rotate Y)"
                value={t3d.rotateY}
                min={-75}
                max={75}
                unit="°"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { rotateY: v })}
              />
              <AngleSlider
                label="إمالة عمودية (Rotate X)"
                value={t3d.rotateX}
                min={-75}
                max={75}
                unit="°"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { rotateX: v })}
              />
              <AngleSlider
                label="تدوير المحور (Rotate Z)"
                value={t3d.rotateZ}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { rotateZ: v })}
              />
              <AngleSlider
                label="عمق المنظور (Perspective)"
                value={t3d.perspective}
                min={350}
                max={2200}
                unit="px"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { perspective: v })}
              />
              <AngleSlider
                label="ظل العمق 3D (Shadow)"
                value={t3d.depthShadow}
                min={0}
                max={60}
                unit="px"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { depthShadow: v })}
              />
              <AngleSlider
                label="لمعة الزجاج (Sheen)"
                value={t3d.sheen}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => onUpdateLayer3D(activeLayer.id, { sheen: v })}
              />
            </div>

            <button
              type="button"
              onClick={() => onApply3DToAllCards(t3d)}
              className="w-full py-2 px-3 rounded-md bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              تطبيق نفس الزاوية على كل البطاقات
            </button>
          </>
        )}
      </div>
    );
  }

  // MODE === 'code': Reusable Code-Driven Style Engine for ANY Shape or SVG!
  return (
    <div className="flex-1 overflow-y-auto studio-scrollbar p-2.5 flex flex-col gap-2.5" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--studio-text)] flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5 text-[var(--studio-accent-text)] shrink-0" />
            <span>الأنماط الكودية (SVG &amp; أشكال)</span>
          </div>
          <div className="text-[10px] text-[var(--studio-text-muted)]">
            وصفة طبقات جاهزة قابلة للتعديل والتطبيق الفوري
          </div>
        </div>
      </div>

      {/* Built-in Code Style Presets */}
      <div className="grid grid-cols-1 gap-1.5">
        {defaultPresets.map((preset) => {
          const isSelected = selectedPresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={`text-right p-2 rounded-md border transition-colors flex items-center justify-between gap-2 ${
                isSelected
                  ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)]'
                  : 'bg-[var(--studio-surface)] border-[var(--studio-border)] hover:border-[var(--studio-accent)]/60'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[var(--studio-text)] truncate">
                  {preset.arabicName}
                </div>
                <div className="text-[9px] text-[var(--studio-text-muted)] font-mono">
                  {preset.passes.length} Layers · {preset.id}
                </div>
              </div>
              <span
                className="w-5 h-5 rounded-full border border-white/30 shrink-0 shadow-inner"
                style={{ backgroundColor: preset.accentColor }}
              />
            </button>
          );
        })}
      </div>

      {/* Live Accent Color Recolor Bar */}
      <div className="bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[var(--studio-text-muted)] font-medium">لون التوهج / الخامة</span>
          <span className="font-mono text-[var(--studio-text)]" dir="ltr">
            {workingPreset.accentColor}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {ACCENT_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => handleRecolorAccent(hex)}
              className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                workingPreset.accentColor.toLowerCase() === hex.toLowerCase()
                  ? 'border-white ring-2 ring-[var(--studio-accent)]'
                  : 'border-black/25'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
            />
          ))}
          <input
            type="color"
            value={workingPreset.accentColor}
            onChange={(e) => handleRecolorAccent(e.target.value)}
            title="اختر أي لون"
            className="w-6 h-5 rounded border border-[var(--studio-border)] bg-transparent cursor-pointer"
          />
        </div>
      </div>

      {/* Target Shape OR Custom SVG Path / File */}
      <div className="bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md p-2 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-[var(--studio-text-muted)]">
            اختر شكلاً أو الصق كود SVG
          </span>
          <button
            type="button"
            onClick={() => svgFileInputRef.current?.click()}
            className="px-1.5 py-0.5 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9px] text-[var(--studio-text)] flex items-center gap-1"
          >
            <Upload className="w-2.5 h-2.5" />
            رفع SVG
          </button>
          <input
            ref={svgFileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadSvgFile(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="grid grid-cols-4 gap-1">
          {SVG_SHAPE_PRESETS.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => {
                setSelectedShapeId(sh.id);
                setCustomSvgInput('');
              }}
              className={`px-1.5 py-1.5 rounded text-[10px] font-medium truncate transition-colors ${
                selectedShapeId === sh.id && !customSvgInput.trim()
                  ? 'bg-[var(--studio-accent)] text-white'
                  : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              {sh.arabicName}
            </button>
          ))}
        </div>

        <textarea
          dir="ltr"
          rows={2}
          value={customSvgInput}
          onChange={(e) => setCustomSvgInput(e.target.value)}
          placeholder='<svg viewBox="0 0 100 100"><path d="M50 5 L90 90..."/></svg> أو مسار d="..."'
          className="w-full bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-2 py-1 font-mono text-[10px] text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)] resize-none"
        />

        <AngleSlider
          label="حجم الشكل (px)"
          value={targetSize}
          min={80}
          max={420}
          unit="px"
          onChange={setTargetSize}
        />
      </div>

      {/* Action Buttons: Apply to Shape/SVG OR Apply directly to Active Layer */}
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => {
            const p = resolveCurrentPreset();
            if (!p) return;
            onApplyCodeStyleSvg(p, customSvgInput || selectedShapePreset.paths[0], {
              separateLayers: true,
              targetSize,
              fallbackPreset: selectedShapePreset,
            });
          }}
          className="w-full py-2 px-3 rounded-md bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          تطبيق كطبقات منفصلة ({workingPreset.passes.length} Layers)
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!activeLayer || activeLayer.type !== 'raster'}
            onClick={() => {
              const p = resolveCurrentPreset();
              if (!p) return;
              onApplyCodeStyleToActiveLayer(p, true);
            }}
            className="py-1.5 px-2 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-40 border border-[var(--studio-border)] text-[10px] font-semibold text-[var(--studio-text)] flex items-center justify-center gap-1 transition-colors"
          >
            <Wand2 className="w-3 h-3 text-[var(--studio-accent-text)]" />
            على الطبقة الحالية
          </button>

          <button
            type="button"
            onClick={() => {
              const p = resolveCurrentPreset();
              if (!p) return;
              onApplyCodeStyleSvg(p, customSvgInput || selectedShapePreset.paths[0], {
                separateLayers: false,
                targetSize,
                fallbackPreset: selectedShapePreset,
              });
            }}
            className="py-1.5 px-2 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-semibold text-[var(--studio-text)] flex items-center justify-center gap-1 transition-colors"
          >
            <Layers className="w-3 h-3 text-[var(--studio-accent-text)]" />
            طبقة واحدة مدمجة
          </button>
        </div>
      </div>

      {/* Editable Live Code Recipe (JSON) */}
      <div className="bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-[var(--studio-text-muted)]">
            إعدادات النمط الكودي (JSON قابل للتعديل)
          </span>
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-1.5 py-0.5 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9px] text-[var(--studio-text)] flex items-center gap-1"
          >
            {copiedCode ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
            {copiedCode ? 'تم النسخ' : 'نسخ الكود'}
          </button>
        </div>
        <textarea
          dir="ltr"
          rows={9}
          spellCheck={false}
          value={codeText}
          onChange={(e) => {
            setCodeText(e.target.value);
            if (codeError) setCodeError(null);
          }}
          className="w-full bg-[#111318] text-[#e2e8f0] border border-[var(--studio-border)] rounded p-2 font-mono text-[10px] leading-relaxed focus:outline-none focus:border-[var(--studio-accent)] resize-y"
        />
        {codeError && (
          <div className="text-[10px] text-rose-400 font-medium">{codeError}</div>
        )}
      </div>
    </div>
  );
};

const AngleSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex flex-col gap-0.5">
    <div className="flex items-center justify-between text-[10px]">
      <span className="text-[var(--studio-text-muted)]">{label}</span>
      <span className="font-mono text-[10px] text-[var(--studio-text)] tabular-nums" dir="ltr">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider w-full"
    />
  </div>
);
