import React, { useEffect, useRef } from 'react';
import { PatternBrushSettings } from '../types/editor';
import {
  buildStarterPatternDataUrl,
  getCachedPatternImage,
  renderPatternAlongPolyline,
  StarterPatternPreset,
  trimImageToPatternDataUrl,
} from '../utils/patternPathEngine';
import {
  Brush,
  Layers,
  Repeat,
  RotateCw,
  Spline,
  Sparkles,
  Upload,
} from 'lucide-react';

interface PatternBrushStudioProps {
  settings: PatternBrushSettings;
  onChangeSettings: (patch: Partial<PatternBrushSettings>) => void;
  isPatternBrushActive: boolean;
  onActivatePatternBrush: () => void;
  onDrawNewPatternPath: () => void;
  onApplyPatternToPath: () => void;
  canApplyPatternToPath: boolean;
  onCaptureActiveLayerAsPattern: () => void;
  activeColorHex: string;
}

const STARTER_PRESETS: { id: StarterPatternPreset; label: string }[] = [
  { id: 'arabesque', label: 'زخرفة' },
  { id: 'chain', label: 'سلسلة' },
  { id: 'leaves', label: 'أوراق' },
  { id: 'ribbon', label: 'شريط' },
];

export const PatternBrushStudio: React.FC<PatternBrushStudioProps> = ({
  settings,
  onChangeSettings,
  isPatternBrushActive,
  onActivatePatternBrush,
  onDrawNewPatternPath,
  onApplyPatternToPath,
  canApplyPatternToPath,
  onCaptureActiveLayerAsPattern,
  activeColorHex,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Ensure a starter pattern is loaded if user opens Pattern Studio before uploading
  useEffect(() => {
    if (!settings.imageDataUrl) {
      const url = buildStarterPatternDataUrl('arabesque', activeColorHex || '#c8a96a');
      if (url) {
        onChangeSettings({ imageDataUrl: url, imageName: 'زخرفة جاهزة' });
      }
    }
  }, [settings.imageDataUrl, activeColorHex, onChangeSettings]);

  // Live curved S-path preview showing rotation & curve bending in real time!
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawPreview = (img: HTMLImageElement | null) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pts: { x: number; y: number }[] = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = 18 + t * (canvas.width - 36);
        const y = canvas.height * 0.5 + Math.sin(t * Math.PI * 2) * 18;
        pts.push({ x, y });
      }

      // Subtle guide centerline
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();

      if (img) {
        const previewSettings: PatternBrushSettings = {
          ...settings,
          size: Math.max(12, Math.min(34, Math.round(settings.size * 0.52))),
        };
        renderPatternAlongPolyline(ctx, img, pts, previewSettings, false);
      }
    };

    const cached = getCachedPatternImage(settings.imageDataUrl, (loaded) => drawPreview(loaded));
    drawPreview(cached);
  }, [settings]);

  const handleUploadPatternFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const trimmedUrl = trimImageToPatternDataUrl(img, 256);
        if (trimmedUrl) {
          onChangeSettings({
            imageDataUrl: trimmedUrl,
            imageName: file.name.replace(/\.[^.]+$/, '') || 'صورة نمط',
          });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div dir="rtl" className="flex flex-col gap-2 text-[var(--studio-text)]">
      {/* Primary Modes: Freehand Pattern Brush + Apply Pattern Along Vector Path */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onActivatePatternBrush}
          className={`px-2 py-2 rounded-lg text-[10px] font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            isPatternBrushActive
              ? 'bg-[#0084ff] border-[#0084ff] text-white shadow-sm'
              : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
          }`}
        >
          <Brush className="w-3.5 h-3.5 shrink-0" />
          <span>فرشاة النمط</span>
        </button>
        <button
          type="button"
          onClick={onDrawNewPatternPath}
          className="px-2 py-2 rounded-lg text-[10px] font-bold border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <Spline className="w-3.5 h-3.5 shrink-0" />
          <span>رسم مسار النمط</span>
        </button>
      </div>

      {/* Apply Pattern directly onto current Vector Path or Selected Vector Shape */}
      <button
        type="button"
        disabled={!canApplyPatternToPath || !settings.imageDataUrl}
        onClick={onApplyPatternToPath}
        className="w-full py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>تحويل المسار / الشكل الحالي لمسار نمط</span>
      </button>

      {/* Pattern Image Source Picker */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[9.5px] font-bold flex items-center gap-1">
            <Repeat className="w-3 h-3 text-[var(--studio-accent)]" />
            <span>صورة النمط</span>
          </span>
          <span className="text-[9px] text-[var(--studio-text-muted)] truncate max-w-[110px]">
            {settings.imageName || 'بدون صورة'}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUploadPatternFile(f);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={onCaptureActiveLayerAsPattern}
            className="px-2 py-1.5 rounded-md bg-[var(--studio-accent)] hover:opacity-90 text-white text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span>من الطبقة الحالية</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1.5 rounded-md bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Upload className="w-3 h-3 shrink-0" />
            <span>رفع صورة</span>
          </button>
        </div>

        {/* 4 Instant Starter Patterns */}
        <div className="grid grid-cols-4 gap-1 pt-0.5">
          {STARTER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                const url = buildStarterPatternDataUrl(p.id, activeColorHex || '#c8a96a');
                if (url) onChangeSettings({ imageDataUrl: url, imageName: p.label });
              }}
              className="py-1 px-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[9px] font-bold text-[var(--studio-text)] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Live S-Curve Pattern Preview */}
        <div className="rounded-md border border-[var(--studio-border)] checkerboard-sm overflow-hidden">
          <canvas
            ref={previewCanvasRef}
            width={240}
            height={76}
            className="w-full h-[76px] block"
          />
        </div>
      </div>

      {/* Rotation, Bending & Spacing Sliders */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() =>
              onChangeSettings({ followPathRotation: !settings.followPathRotation })
            }
            className={`py-1.5 px-1.5 rounded-md border text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              settings.followPathRotation
                ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
            }`}
          >
            <RotateCw className="w-3 h-3 shrink-0" />
            <span>مراعاة الدوران</span>
          </button>
          <button
            type="button"
            disabled={!settings.followPathRotation}
            onClick={() => onChangeSettings({ bendAlongCurve: !settings.bendAlongCurve })}
            className={`py-1.5 px-1.5 rounded-md border text-[9.5px] font-bold cursor-pointer transition-colors disabled:opacity-40 ${
              settings.bendAlongCurve && settings.followPathRotation
                ? 'bg-[#0084ff] border-[#0084ff] text-white'
                : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
            }`}
          >
            ثني مع المنحنى
          </button>
        </div>

        {/* Size */}
        <label className="flex items-center gap-1.5">
          <span className="text-[9.5px] font-bold w-14 shrink-0 text-[var(--studio-text-muted)]">
            الحجم
          </span>
          <input
            type="range"
            min={12}
            max={180}
            value={settings.size}
            onChange={(e) => onChangeSettings({ size: Number(e.target.value) })}
            className="studio-slider flex-1"
          />
          <span className="font-mono text-[9.5px] w-8 text-center tabular-nums" dir="ltr">
            {settings.size}
          </span>
        </label>

        {/* Spacing */}
        <label className="flex items-center gap-1.5">
          <span className="text-[9.5px] font-bold w-14 shrink-0 text-[var(--studio-text-muted)]">
            التباعد
          </span>
          <input
            type="range"
            min={20}
            max={200}
            value={settings.spacing}
            onChange={(e) => onChangeSettings({ spacing: Number(e.target.value) })}
            className="studio-slider flex-1"
          />
          <span className="font-mono text-[9.5px] w-8 text-center tabular-nums" dir="ltr">
            {settings.spacing}%
          </span>
        </label>

        {/* Angle Offset */}
        <label className="flex items-center gap-1.5">
          <span className="text-[9.5px] font-bold w-14 shrink-0 text-[var(--studio-text-muted)]">
            دوران إضافي
          </span>
          <input
            type="range"
            min={-180}
            max={180}
            value={settings.angleOffset}
            onChange={(e) => onChangeSettings({ angleOffset: Number(e.target.value) })}
            className="studio-slider flex-1"
          />
          <span className="font-mono text-[9.5px] w-8 text-center tabular-nums" dir="ltr">
            {settings.angleOffset}°
          </span>
        </label>

        {/* Opacity */}
        <label className="flex items-center gap-1.5">
          <span className="text-[9.5px] font-bold w-14 shrink-0 text-[var(--studio-text-muted)]">
            الشفافية
          </span>
          <input
            type="range"
            min={10}
            max={100}
            value={settings.opacity}
            onChange={(e) => onChangeSettings({ opacity: Number(e.target.value) })}
            className="studio-slider flex-1"
          />
          <span className="font-mono text-[9.5px] w-8 text-center tabular-nums" dir="ltr">
            {settings.opacity}%
          </span>
        </label>

        <label className="flex items-center gap-1.5 text-[9.5px] pt-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.flipAlternate}
            onChange={(e) => onChangeSettings({ flipAlternate: e.target.checked })}
            className="accent-[var(--studio-accent)]"
          />
          <span>عكس متناوب لكل تكرار</span>
        </label>
      </div>
    </div>
  );
};
