import React, { useEffect, useRef, useState } from 'react';
import {
  vectorizeImageSource,
  VectorizeOptions,
  VectorizeResult,
} from '../utils/imageToVector';
import {
  Check,
  Copy,
  Download,
  Eye,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react';

interface ImageToVectorStudioProps {
  activeColorHex: string;
  onCaptureActiveLayerCanvas: () => HTMLCanvasElement | null;
  onInsertVectorizedSvg: (
    result: VectorizeResult,
    label: string,
    separateLayers?: boolean
  ) => void;
}

export const ImageToVectorStudio: React.FC<ImageToVectorStudioProps> = ({
  activeColorHex,
  onCaptureActiveLayerCanvas,
  onInsertVectorizedSvg,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceRef = useRef<HTMLCanvasElement | HTMLImageElement | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [sourceVersion, setSourceVersion] = useState<number>(0);

  const [options, setOptions] = useState<VectorizeOptions>({
    mode: 'gradient',
    colorCount: 5,
    gradientSensitivity: 36,
    monoThreshold: 145,
    polygonReduction: 48,
    smoothCurves: true,
    ignoreWhiteBg: true,
    minAreaPx: 4,
    monoColor: activeColorHex || '#18181b',
  });

  const [showNodes, setShowNodes] = useState<boolean>(true);
  const [result, setResult] = useState<VectorizeResult | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setOptions((prev) => ({ ...prev, monoColor: activeColorHex || prev.monoColor }));
  }, [activeColorHex]);

  // Re-run smart vectorization automatically whenever source or Smart Polygon Reduction sliders change
  useEffect(() => {
    const src = sourceRef.current;
    if (!src) return;
    const timer = window.setTimeout(() => {
      const res = vectorizeImageSource(src, options);
      setResult(res);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [options, sourceVersion]);

  const handleCaptureActiveLayer = () => {
    const canvas = onCaptureActiveLayerCanvas();
    if (!canvas) {
      setNotice('اختر طبقة صورة/رسم تحتوي على محتوى أولاً');
      return;
    }
    sourceRef.current = canvas;
    setSourceLabel('الطبقة النشطة');
    setSourceVersion((v) => v + 1);
    setNotice(null);
  };

  const handleUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        sourceRef.current = img;
        setSourceLabel(file.name.replace(/\.[^.]+$/, '') || 'صورة');
        setSourceVersion((v) => v + 1);
        setNotice(null);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadSvg = () => {
    if (!result) return;
    const blob = new Blob([result.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sourceLabel || 'lama-vector'}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopySvg = () => {
    if (!result) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(result.svgMarkup).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div dir="rtl" className="flex flex-col gap-2 text-[var(--studio-text)]">
      {/* Header & Source Pickers */}
      <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[10.5px] font-bold flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#c8a96a]" />
            تحويل صورة إلى فيكتور
          </span>
          {sourceLabel && (
            <span className="text-[9px] text-[var(--studio-text-muted)] truncate max-w-[90px]">
              {sourceLabel}
            </span>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUploadFile(f);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={handleCaptureActiveLayer}
            className="px-2 py-1.5 rounded-md bg-[var(--studio-accent)] hover:opacity-90 text-white text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-opacity whitespace-nowrap"
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span>الطبقة الحالية</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1.5 rounded-md bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Upload className="w-3 h-3 shrink-0" />
            <span>رفع صورة</span>
          </button>
        </div>

        {notice && (
          <div className="text-[9.5px] text-amber-500 text-center py-0.5">{notice}</div>
        )}
      </div>

      {/* Smart Polygon Reduction & Tracing Controls */}
      <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-2">
        {/* Smart Gradient vs Flat Color vs Monochrome Mode */}
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, mode: 'gradient' }))}
            className={`py-1 rounded text-[9.5px] font-bold border cursor-pointer transition-colors ${
              options.mode === 'gradient'
                ? 'bg-[#0084ff] text-white border-[#0084ff]'
                : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] border-[var(--studio-border)]'
            }`}
          >
            تدرج ذكي
          </button>
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, mode: 'color' }))}
            className={`py-1 rounded text-[9.5px] font-bold border cursor-pointer transition-colors ${
              options.mode === 'color'
                ? 'bg-[#1F1F1F] text-white border-[#1F1F1F]'
                : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] border-[var(--studio-border)]'
            }`}
          >
            ألوان مسطّحة
          </button>
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, mode: 'mono' }))}
            className={`py-1 rounded text-[9.5px] font-bold border cursor-pointer transition-colors ${
              options.mode === 'mono'
                ? 'bg-[#1F1F1F] text-white border-[#1F1F1F]'
                : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] border-[var(--studio-border)]'
            }`}
          >
            أحادي
          </button>
        </div>

        {/* SMART POLYGON REDUCTION SLIDER */}
        <label className="flex flex-col gap-0.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-[var(--studio-text)]">
              تقليل البوليجونز الذكي
            </span>
            <span className="font-mono tabular-nums text-[var(--studio-accent-text)] font-bold">
              {options.polygonReduction}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={options.polygonReduction}
            onChange={(e) =>
              setOptions((o) => ({ ...o, polygonReduction: Number(e.target.value) }))
            }
            className="studio-slider"
          />
        </label>

        {/* Shape Count / Color Count or Mono Threshold */}
        {options.mode === 'mono' ? (
          <label className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between text-[9.5px] text-[var(--studio-text-muted)]">
              <span>عتبة التفاصيل</span>
              <span className="font-mono tabular-nums">{options.monoThreshold}</span>
            </div>
            <input
              type="range"
              min={20}
              max={235}
              value={options.monoThreshold}
              onChange={(e) =>
                setOptions((o) => ({ ...o, monoThreshold: Number(e.target.value) }))
              }
              className="studio-slider"
            />
          </label>
        ) : (
          <>
            <label className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-[9.5px] text-[var(--studio-text-muted)]">
                <span>
                  {options.mode === 'gradient' ? 'عدد الأشكال اللونية' : 'عدد الألوان'}
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--studio-text)]">
                  {options.colorCount}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                value={options.colorCount}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, colorCount: Number(e.target.value) }))
                }
                className="studio-slider"
              />
            </label>

            {options.mode === 'gradient' && (
              <label className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[9.5px] text-[var(--studio-text-muted)]">
                  <span>دمج وفحص التدرجات</span>
                  <span className="font-mono tabular-nums">
                    {options.gradientSensitivity ?? 36}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={80}
                  value={options.gradientSensitivity ?? 36}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      gradientSensitivity: Number(e.target.value),
                    }))
                  }
                  className="studio-slider"
                />
              </label>
            )}
          </>
        )}

        {/* Noise Filter */}
        <label className="flex flex-col gap-0.5">
          <div className="flex items-center justify-between text-[9.5px] text-[var(--studio-text-muted)]">
            <span>حذف الشوائب الصغيرة</span>
            <span className="font-mono tabular-nums">{options.minAreaPx}px²</span>
          </div>
          <input
            type="range"
            min={1}
            max={40}
            value={options.minAreaPx}
            onChange={(e) =>
              setOptions((o) => ({ ...o, minAreaPx: Number(e.target.value) }))
            }
            className="studio-slider"
          />
        </label>

        {/* Clean Checkboxes */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] pt-0.5">
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={options.smoothCurves}
              onChange={(e) =>
                setOptions((o) => ({ ...o, smoothCurves: e.target.checked }))
              }
              className="accent-[var(--studio-accent)]"
            />
            <span>منحنيات ناعمة</span>
          </label>
          {options.mode !== 'mono' && (
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={options.ignoreWhiteBg}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, ignoreWhiteBg: e.target.checked }))
                }
                className="accent-[var(--studio-accent)]"
              />
              <span>حذف الخلفية البيضاء</span>
            </label>
          )}
        </div>
      </div>

      {/* Live Vector Preview + Real Polygon Reduction Telemetry */}
      {result ? (
        <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] overflow-hidden flex flex-col">
          {/* Live SVG Preview Canvas */}
          <div className="relative h-36 checkerboard-sm flex items-center justify-center p-2">
            <svg
              viewBox={`0 0 ${result.width} ${result.height}`}
              className="max-w-full max-h-full"
            >
              <defs>
                {result.paths.map((p) => {
                  const g = p.gradient;
                  if (!g) return null;
                  if (g.type === 'radial') {
                    return (
                      <radialGradient
                        key={g.id}
                        id={`prev_${g.id}`}
                        gradientUnits="userSpaceOnUse"
                        cx={g.cx}
                        cy={g.cy}
                        r={g.r}
                      >
                        {g.stops.map((s, si) => (
                          <stop key={si} offset={`${s.offset}%`} stopColor={s.color} />
                        ))}
                      </radialGradient>
                    );
                  }
                  return (
                    <linearGradient
                      key={g.id}
                      id={`prev_${g.id}`}
                      gradientUnits="userSpaceOnUse"
                      x1={g.x1}
                      y1={g.y1}
                      x2={g.x2}
                      y2={g.y2}
                    >
                      {g.stops.map((s, si) => (
                        <stop key={si} offset={`${s.offset}%`} stopColor={s.color} />
                      ))}
                    </linearGradient>
                  );
                })}
              </defs>
              {result.paths.map((p, idx) => {
                const fillRef = p.gradient ? `url(#prev_${p.gradient.id})` : p.color;
                return (
                  <path
                    key={idx}
                    d={p.d}
                    fill={fillRef}
                    fillRule="evenodd"
                    stroke={showNodes ? '#38bdf8' : fillRef}
                    strokeWidth={showNodes ? Math.max(0.8, result.width * 0.004) : 0.3}
                    strokeLinejoin="round"
                  />
                );
              })}
              {showNodes &&
                result.paths.slice(0, 6).map((p, pIdx) =>
                  p.rings.map((ring, rIdx) =>
                    ring.map((pt, ptIdx) => (
                      <circle
                        key={`${pIdx}-${rIdx}-${ptIdx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={Math.max(1.2, result.width * 0.006)}
                        fill="#f43f5e"
                      />
                    ))
                  )
                )}
            </svg>

            <button
              type="button"
              onClick={() => setShowNodes((s) => !s)}
              title="إظهار / إخفاء نقاط البوليجون"
              className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8.5px] font-bold border flex items-center gap-1 cursor-pointer ${
                showNodes
                  ? 'bg-[#141518]/85 text-[#f5e1b5] border-[#c8a96a]/60'
                  : 'bg-[#141518]/75 text-white/80 border-white/20'
              }`}
            >
              <Eye className="w-2.5 h-2.5" />
              <span>النقاط</span>
            </button>
          </div>

          {/* Detected Gradient / Color Shapes Swatch Strip */}
          {result.paths.length > 0 && (
            <div className="px-2 py-1 border-t border-[var(--studio-border-subtle)] bg-[var(--studio-panel)] flex items-center justify-between gap-1.5">
              <span className="text-[9px] font-bold text-[var(--studio-text-muted)] shrink-0">
                {result.paths.length} أشكال{' '}
                {result.gradientCount > 0 ? `(${result.gradientCount} تدرج)` : ''}
              </span>
              <div data-preserve-size="true" className="flex items-center gap-1 flex-wrap justify-end">
                {result.paths.map((p, idx) => {
                  const bg = p.gradient
                    ? p.gradient.type === 'radial'
                      ? `radial-gradient(circle, ${p.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                      : `linear-gradient(135deg, ${p.gradient.stops.map((s) => `${s.color} ${s.offset}%`).join(', ')})`
                    : p.color;
                  return (
                    <span
                      key={idx}
                      title={
                        p.gradient
                          ? `شكل #${idx + 1} (${p.gradient.type === 'radial' ? 'تدرج دائري' : 'تدرج خطي'})`
                          : `شكل #${idx + 1} (${p.color})`
                      }
                      className="w-4 h-4 rounded-sm border border-black/20 inline-block shrink-0"
                      style={{ background: bg }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Exact Polygon Count Before -> After Reduction */}
          <div className="px-2 py-1.5 border-t border-[var(--studio-border-subtle)] bg-[var(--studio-panel-alt)] flex items-center justify-between text-[9.5px] font-mono tabular-nums">
            <span className="text-[var(--studio-text-muted)]">
              {result.rawVertexCount.toLocaleString()} →{' '}
              <strong className="text-[var(--studio-text)]">
                {result.reducedVertexCount.toLocaleString()}
              </strong>{' '}
              نقطة
            </span>
            <span className="font-bold text-emerald-500">
              تقليل {result.reductionPercent}% · {result.pathCount} مسار
            </span>
          </div>

          {/* Action Buttons */}
          <div className="p-2 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onInsertVectorizedSvg(result, sourceLabel || 'فيكتور', false)}
              className="w-full py-1.5 px-2 rounded-md bg-[#c8a96a] hover:bg-[#d8bc82] text-[#141518] text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إدراج في الكانفاس كطبقة فيكتور</span>
            </button>
            {result.paths.length > 1 && (
              <button
                type="button"
                onClick={() => onInsertVectorizedSvg(result, sourceLabel || 'فيكتور', true)}
                className="w-full py-1 px-2 rounded-md bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] text-[9.5px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Layers className="w-3 h-3" />
                <span>إدراج كل شكل لوني ({result.paths.length}) في طبقة منفصلة</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="py-1 px-2 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>تحميل SVG</span>
              </button>
              <button
                type="button"
                onClick={handleCopySvg}
                className="py-1 px-2 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9.5px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'تم النسخ' : 'نسخ SVG'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[var(--studio-border)] p-3 text-center text-[9.5px] text-[var(--studio-text-muted)] flex flex-col items-center gap-1">
          <ImageIcon className="w-4 h-4 opacity-60" />
          <span>اضغط «الطبقة الحالية» أو «رفع صورة» لتحويلها لفيكتور مع تقليل ذكي للنقاط</span>
        </div>
      )}
    </div>
  );
};
