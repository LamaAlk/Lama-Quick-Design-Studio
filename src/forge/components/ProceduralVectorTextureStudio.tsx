import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_IMAGE_MATERIAL_OPTIONS,
  GeneratedMaterialVariationItem,
  ImageMaterialOptions,
  ThreeLayerMaterialSvgResult,
  createSampleMaterialPhotoCanvas,
  dnaToProceduralTextureConfig,
  extractMaterialFromImage,
  generateSimilarMaterialVariations,
} from '../../utils/imageToMaterialSvg';
import { ProceduralVectorTextureConfig } from '../../utils/proceduralVectorTextures';
import {
  Box,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Image as ImageIcon,
  Images,
  Layers,
  Plus,
  Shuffle,
  Sparkles,
  SplitSquareHorizontal,
  Upload,
} from 'lucide-react';

interface ProceduralVectorTextureStudioProps {
  config: ProceduralVectorTextureConfig;
  onChangeConfig: (next: ProceduralVectorTextureConfig) => void;
  onSendToStudioLibrary: (title: string, dataUrl: string) => void;
  onCaptureActiveLayerCanvas?: () => HTMLCanvasElement | null;
  onInsertIntoCanvas?: (svgMarkup: string, label: string) => void;
  onInsertThreeLayersIntoCanvas?: (
    layers: { label: string; svgMarkup: string }[]
  ) => void;
  onApplyTo3DRevolve?: (config: ProceduralVectorTextureConfig) => void;
  onExportHtmlCode?: (svgMarkup: string, title: string) => void;
}

type InspectViewMode =
  | 'combined'
  | 'polygons'
  | 'gradients'
  | 'lines'
  | 'seamless'
  | 'original';

export const ProceduralVectorTextureStudio: React.FC<ProceduralVectorTextureStudioProps> = ({
  config,
  onChangeConfig,
  onSendToStudioLibrary,
  onCaptureActiveLayerCanvas,
  onInsertIntoCanvas,
  onInsertThreeLayersIntoCanvas,
  onApplyTo3DRevolve,
  onExportHtmlCode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | HTMLImageElement | null>(null);

  const [sourceLabel, setSourceLabel] = useState<string>('عينة خشب طبيعي');
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>('');
  const [sourceVersion, setSourceVersion] = useState<number>(0);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const [options, setOptions] = useState<ImageMaterialOptions>(DEFAULT_IMAGE_MATERIAL_OPTIONS);
  const [viewMode, setViewMode] = useState<InspectViewMode>('combined');

  // Extracted 3-layer SVG result from the uploaded/captured photo
  const [extracted, setExtracted] = useState<ThreeLayerMaterialSvgResult | null>(null);

  // 6 Generated Similar Material Variations derived from the photo's extracted DNA
  const [variationBatch, setVariationBatch] = useState<number>(1);
  const [variations, setVariations] = useState<GeneratedMaterialVariationItem[]>([]);
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);

  const [copiedSvg, setCopiedSvg] = useState(false);
  const [sentLib, setSentLib] = useState(false);
  const [exportResolution, setExportResolution] = useState<1024 | 2048 | 3072 | 4096>(4096);
  const [exportingPng, setExportingPng] = useState(false);

  const loadSamplePhoto = (kind: 'wood' | 'marble' | 'leather' | 'stone', label: string) => {
    const canvas = createSampleMaterialPhotoCanvas(kind);
    sourceCanvasRef.current = canvas;
    setSourceLabel(label);
    setSourcePreviewUrl(canvas.toDataURL('image/png'));
    setSelectedVariationId(null);
    setSourceVersion((v) => v + 1);
  };

  // Initialize immediately with a live sample texture so the 3 layers are immediately visible
  useEffect(() => {
    if (!sourceCanvasRef.current) {
      loadSamplePhoto('wood', 'عينة خشب طبيعي');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-run real 3-layer SVG extraction whenever the source photo or any layer slider changes
  useEffect(() => {
    const src = sourceCanvasRef.current;
    if (!src) return;
    const timer = window.setTimeout(() => {
      const res = extractMaterialFromImage(src, options);
      setExtracted(res);
    }, 35);
    return () => window.clearTimeout(timer);
  }, [sourceVersion, options]);

  // Auto-generate 6 similar variations whenever a new image is loaded or user clicks "توليد 6 أشكال مشابهة"
  useEffect(() => {
    if (!extracted) return;
    const timer = window.setTimeout(() => {
      const generated = generateSimilarMaterialVariations(
        extracted.dna,
        options,
        variationBatch
      );
      setVariations(generated);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [extracted?.dna, variationBatch, options]);

  const activeResult: ThreeLayerMaterialSvgResult | null = useMemo(() => {
    if (selectedVariationId) {
      const found = variations.find((v) => v.id === selectedVariationId);
      if (found) return found.result;
    }
    return extracted;
  }, [selectedVariationId, variations, extracted]);

  const activeTitle = useMemo(() => {
    if (selectedVariationId) {
      const found = variations.find((v) => v.id === selectedVariationId);
      if (found) return `${sourceLabel} · ${found.titleAr}`;
    }
    return sourceLabel;
  }, [selectedVariationId, variations, sourceLabel]);

  const handleUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        sourceCanvasRef.current = img;
        setSourceLabel(file.name.replace(/\.[^.]+$/, '') || 'صورة مرفوعة');
        setSourcePreviewUrl(dataUrl);
        setSelectedVariationId(null);
        setViewMode('combined');
        setSourceVersion((v) => v + 1);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureCanvasLayer = () => {
    if (!onCaptureActiveLayerCanvas) return;
    const canvas = onCaptureActiveLayerCanvas();
    if (!canvas) return;
    sourceCanvasRef.current = canvas;
    setSourceLabel('طبقة الكانفاس النشطة');
    setSourcePreviewUrl(canvas.toDataURL('image/png'));
    setSelectedVariationId(null);
    setViewMode('combined');
    setSourceVersion((v) => v + 1);
  };

  const previewSvgMarkup = useMemo(() => {
    if (!activeResult) return '';
    if (viewMode === 'polygons') return activeResult.polygonsOnlySvg;
    if (viewMode === 'gradients') return activeResult.gradientsOnlySvg;
    if (viewMode === 'lines') return activeResult.linesOnlySvg;
    return activeResult.svgMarkup;
  }, [activeResult, viewMode]);

  const previewSvgUri = useMemo(() => {
    if (!previewSvgMarkup) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvgMarkup)}`;
  }, [previewSvgMarkup]);

  const buildSizedSvgMarkup = (markup: string, sizePx: number) =>
    markup
      .replace(/width="[^"]*"/, `width="${sizePx}"`)
      .replace(/height="[^"]*"/, `height="${sizePx}"`);

  const resolutionLabel =
    exportResolution === 4096
      ? '4K'
      : exportResolution === 3072
        ? '3K'
        : exportResolution === 2048
          ? '2K'
          : '1K';

  const handleDownloadSvg = () => {
    if (!activeResult) return;
    const rawMarkup =
      viewMode === 'seamless'
        ? activeResult.seamlessSvgMarkup
        : previewSvgMarkup || activeResult.svgMarkup;
    const markup = buildSizedSvgMarkup(rawMarkup, exportResolution);
    const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-material-3layers-${viewMode}-${resolutionLabel}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPngAtResolution = () => {
    if (!activeResult || exportingPng) return;
    setExportingPng(true);
    const rawMarkup =
      viewMode === 'seamless'
        ? activeResult.seamlessSvgMarkup
        : previewSvgMarkup || activeResult.svgMarkup;
    const sizedSvg = buildSizedSvgMarkup(rawMarkup, exportResolution);
    const blob = new Blob([sizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = exportResolution;
        c.height = exportResolution;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, exportResolution, exportResolution);
        }
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png');
        a.download = `lama-material-${viewMode}-${resolutionLabel}-${exportResolution}px.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } finally {
        URL.revokeObjectURL(url);
        setExportingPng(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setExportingPng(false);
    };
    img.src = url;
  };

  const handleCopySvg = async () => {
    if (!activeResult) return;
    const markup =
      viewMode === 'seamless' ? activeResult.seamlessSvgMarkup : previewSvgMarkup || activeResult.svgMarkup;
    try {
      await navigator.clipboard.writeText(markup);
      setCopiedSvg(true);
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSendToLibrary = () => {
    if (!activeResult) return;
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(activeResult.svgMarkup)}`;
    onSendToStudioLibrary(`متيريال SVG · ${activeTitle}`, uri);
    setSentLib(true);
    window.setTimeout(() => setSentLib(false), 1800);
  };

  const handleApplyTo3D = () => {
    if (!activeResult || !onApplyTo3DRevolve) return;
    const nextCfg = dnaToProceduralTextureConfig(activeResult.dna, config);
    onChangeConfig(nextCfg);
    onApplyTo3DRevolve(nextCfg);
  };

  return (
    <div
      dir="rtl"
      className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0B0B0C] text-[#F4F4F5] overflow-hidden"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.svg"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadFile(f);
          e.target.value = '';
        }}
      />

      {/* LEFT / MAIN AREA: Photo Upload + Live 3-Layer SVG Preview + 6 Similar Variations Gallery */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col border-b lg:border-b-0 lg:border-l border-[#27272A] bg-[#09090B] overflow-y-auto studio-scrollbar">
        {/* 1. Primary Image Input & Capture Bar */}
        <div className="px-3 py-2.5 border-b border-[#27272A] bg-[#111114] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-md bg-white text-[#0B0B0C] hover:bg-[#E4E4E7] text-[11px] font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>رفع صورة لتحويلها لمتيريال SVG</span>
            </button>

            {onCaptureActiveLayerCanvas && (
              <button
                type="button"
                onClick={handleCaptureCanvasLayer}
                className="px-2.5 py-1.5 rounded-md bg-[#1F1F24] hover:bg-[#2C2C33] border border-white/15 text-white text-[10.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#0084ff]" />
                <span>سحب الطبقة من الكانفاس</span>
              </button>
            )}
          </div>

          {/* Quick Test Samples */}
          <div className="flex items-center gap-1 text-[9.5px]">
            <span className="text-[#71717A] ml-1">عينات سريعة:</span>
            {(
              [
                ['wood', 'خشب'],
                ['marble', 'رخام'],
                ['leather', 'جلد'],
                ['stone', 'حجر'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => loadSamplePhoto(k, `عينة ${lbl}`)}
                className="px-2 py-1 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[#D4D4D8] font-semibold cursor-pointer"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Layer Inspection Mode Switcher (Combined | Polygons | Gradients | Black Lines | Seamless | Original) */}
        <div className="px-3 py-1.5 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2 bg-[#0D0D10] shrink-0">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['combined', 'المدمج (3 طبقات)'],
                ['polygons', '1. المضلعات (فصل الألوان)'],
                ['gradients', '2. التدرجات'],
                ['lines', '3. الحدود السوداء'],
                ['seamless', 'تكرار 3×3'],
                ['original', 'الأصلية'],
              ] as [InspectViewMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                  viewMode === id
                    ? 'bg-[#0084ff] text-white'
                    : 'bg-[#18181B] text-[#A1A1AA] hover:text-white border border-[#27272A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeResult && (
            <div className="flex items-center gap-1.5 text-[9.5px] font-mono text-[#A1A1AA]" dir="ltr">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                {activeResult.stats.kbSize} KB
              </span>
              <span>{activeResult.stats.polygonCount} poly</span>
              <span>·</span>
              <span>{activeResult.stats.gradientCount} grad</span>
              <span>·</span>
              <span>{activeResult.stats.lineCount} lines</span>
            </div>
          )}
        </div>

        {/* 3. Live Drag-and-Drop SVG Viewport */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleUploadFile(f);
          }}
          className={`relative min-h-[225px] flex items-center justify-center p-3 transition-colors ${
            isDragOver
              ? 'bg-[#0084ff]/15 ring-2 ring-inset ring-[#0084ff]'
              : 'bg-[#121215]'
          }`}
        >
          {viewMode === 'original' && sourcePreviewUrl ? (
            <div className="flex flex-col items-center gap-1.5">
              <img
                src={sourcePreviewUrl}
                alt="Reference Source"
                className="max-h-[210px] max-w-full rounded-lg border border-white/20 shadow-xl object-contain"
              />
              <span className="text-[10px] text-[#A1A1AA]">الصورة المرجعية الأصلية: {sourceLabel}</span>
            </div>
          ) : viewMode === 'seamless' && previewSvgUri ? (
            <div
              className="w-full h-[210px] rounded-lg border border-white/20 shadow-xl"
              style={{
                backgroundImage: `url("${previewSvgUri}")`,
                backgroundRepeat: 'repeat',
                backgroundSize: '128px 128px',
              }}
            />
          ) : previewSvgUri ? (
            <div className="flex items-center gap-4">
              <div
                className={`w-[205px] h-[205px] rounded-lg overflow-hidden border border-white/20 shadow-2xl flex items-center justify-center ${
                  viewMode === 'lines' ? 'bg-white' : 'bg-[#18181B]'
                }`}
              >
                <img
                  src={previewSvgUri}
                  alt={activeTitle}
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Mini Visual Breakdown of the 3 Extracted SVG Layers Side-by-Side! */}
              {activeResult && (
                <div className="hidden sm:flex flex-col gap-1.5">
                  {(
                    [
                      {
                        mode: 'polygons' as const,
                        title: '1 · المضلعات',
                        svg: activeResult.polygonsOnlySvg,
                        bg: 'bg-[#18181B]',
                      },
                      {
                        mode: 'gradients' as const,
                        title: '2 · التدرجات',
                        svg: activeResult.gradientsOnlySvg,
                        bg: 'bg-[#18181B]',
                      },
                      {
                        mode: 'lines' as const,
                        title: '3 · الحدود السوداء',
                        svg: activeResult.linesOnlySvg,
                        bg: 'bg-white',
                      },
                    ] as const
                  ).map((layerCard) => (
                    <button
                      key={layerCard.mode}
                      type="button"
                      onClick={() => setViewMode(layerCard.mode)}
                      className={`flex items-center gap-2 p-1 rounded-md border text-right transition-all cursor-pointer ${
                        viewMode === layerCard.mode
                          ? 'border-[#0084ff] bg-[#0084ff]/15'
                          : 'border-[#27272A] bg-[#161619] hover:border-white/30'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded overflow-hidden border border-white/10 shrink-0 ${layerCard.bg}`}
                      >
                        <img
                          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(layerCard.svg)}`}
                          alt={layerCard.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-[#E4E4E7] pl-1 whitespace-nowrap">
                        {layerCard.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {selectedVariationId && (
            <button
              type="button"
              onClick={() => setSelectedVariationId(null)}
              className="absolute top-2 left-2 px-2 py-1 rounded bg-black/75 border border-white/15 text-[9.5px] text-white hover:bg-black cursor-pointer"
            >
              العودة للصورة الأصلية المحوّلة ↩
            </button>
          )}
        </div>

        {/* 4. DIRECT ACTION BAR (Insert Single SVG | Insert 3 Separate Layers | Apply 3D | Download | HTML) */}
        <div className="px-3 py-2 border-y border-[#27272A] bg-[#0D0D10] flex flex-wrap items-center gap-1.5 shrink-0">
          {onInsertIntoCanvas && activeResult && (
            <button
              type="button"
              onClick={() =>
                onInsertIntoCanvas(
                  viewMode === 'seamless' ? activeResult.seamlessSvgMarkup : activeResult.svgMarkup,
                  `متيريال SVG · ${activeTitle}`
                )
              }
              className="px-2.5 py-1.5 rounded-md bg-white text-[#0B0B0C] hover:bg-[#E4E4E7] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إدراج في الكانفاس</span>
            </button>
          )}

          {onInsertThreeLayersIntoCanvas && activeResult && (
            <button
              type="button"
              onClick={() =>
                onInsertThreeLayersIntoCanvas([
                  {
                    label: `1 · مضلعات (${activeTitle})`,
                    svgMarkup: activeResult.polygonsOnlySvg,
                  },
                  {
                    label: `2 · تدرجات (${activeTitle})`,
                    svgMarkup: activeResult.gradientsOnlySvg,
                  },
                  {
                    label: `3 · حدود سوداء (${activeTitle})`,
                    svgMarkup: activeResult.linesOnlySvg,
                  },
                ])
              }
              title="إدراج طبقة المضلعات وطبقة التدرجات وطبقة الحدود السوداء كـ 3 طبقات منفصلة في الكانفاس"
              className="px-2.5 py-1.5 rounded-md bg-[#0084ff] hover:bg-[#0073e6] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              <span>إدراج الـ 3 طبقات منفصلة</span>
            </button>
          )}

          {onApplyTo3DRevolve && activeResult && (
            <button
              type="button"
              onClick={handleApplyTo3D}
              className="px-2.5 py-1.5 rounded-md bg-[#1F1F24] hover:bg-[#2C2C33] border border-white/15 text-white text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Box className="w-3 h-3 text-[#0084ff]" />
              <span>تطبيق على 3D SVG</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSendToLibrary}
            className="px-2 py-1.5 rounded-md bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[#E4E4E7] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {sentLib ? <Check className="w-3 h-3 text-emerald-400" /> : <Images className="w-3 h-3" />}
            <span>{sentLib ? 'بالمكتبة ✓' : 'للمكتبة'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="px-2 py-1.5 rounded-md bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[#E4E4E7] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>SVG {resolutionLabel}</span>
          </button>

          <button
            type="button"
            disabled={exportingPng}
            onClick={handleDownloadPngAtResolution}
            title={`تصدير الخامة كصورة PNG حادة بدقة ${exportResolution}×${exportResolution}px`}
            className="px-2 py-1.5 rounded-md bg-[#18181B] hover:bg-[#27272A] border border-[#0084ff]/60 text-white text-[10px] font-bold flex items-center gap-1 disabled:opacity-60 cursor-pointer"
          >
            <Download className="w-3 h-3 text-[#0084ff]" />
            <span>{exportingPng ? 'جاري التصدير...' : `PNG ${resolutionLabel}`}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySvg}
            className="px-2 py-1.5 rounded-md bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[#E4E4E7] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {copiedSvg ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedSvg ? 'نُسخ' : 'نسخ'}</span>
          </button>

          {onExportHtmlCode && activeResult && (
            <button
              type="button"
              onClick={() =>
                onExportHtmlCode(
                  viewMode === 'seamless' ? activeResult.seamlessSvgMarkup : activeResult.svgMarkup,
                  `متيريال SVG — ${activeTitle}`
                )
              }
              className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>كود HTML</span>
            </button>
          )}
        </div>

        {/* 5. SIMILAR MATERIAL VARIATIONS GENERATOR (6 Sibling SVG Shapes from the Photo's DNA!) */}
        <div className="p-3 flex flex-col gap-2 bg-[#0B0B0D]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>توليد أشكال ومتيريال مشابهة من نفس الصورة (6 تنويعات SVG)</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setVariationBatch((b) => b + 1);
                setSelectedVariationId(null);
              }}
              className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-black text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3 h-3" />
              <span>توليد 6 أشكال جديدة</span>
            </button>
          </div>

          {/* Extracted DNA Palette & Dominant Angle Info */}
          {extracted && (
            <div className="flex flex-wrap items-center gap-2 text-[9.5px] text-[#A1A1AA]">
              <span>الألوان المستخرجة من الصورة:</span>
              <div className="flex items-center gap-1">
                {extracted.palette.map((hex, idx) => (
                  <span
                    key={idx}
                    title={hex}
                    className="w-4 h-4 rounded-sm border border-white/20"
                    style={{ background: hex }}
                  />
                ))}
              </div>
              <span className="text-[#52525B]">|</span>
              <span>
                زاوية الألياف: <strong className="text-white font-mono" dir="ltr">{extracted.dna.dominantAngleDeg}°</strong>
              </span>
            </div>
          )}

          {/* 6 Clickable Generated SVG Material Variations */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {variations.map((v) => {
              const isSelected = selectedVariationId === v.id;
              const thumbUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                v.result.svgMarkup
              )}`;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedVariationId(isSelected ? null : v.id);
                    if (viewMode === 'original') setViewMode('combined');
                  }}
                  className={`group rounded-lg border overflow-hidden flex flex-col text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0084ff] ring-2 ring-[#0084ff]/40 bg-[#0084ff]/10'
                      : 'border-[#27272A] bg-[#141418] hover:border-white/40'
                  }`}
                >
                  <div className="aspect-square w-full bg-[#18181B] overflow-hidden">
                    <img
                      src={thumbUri}
                      alt={v.titleAr}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="px-1.5 py-1 flex flex-col">
                    <span className="text-[9px] font-bold text-white truncate">
                      {v.titleAr}
                    </span>
                    <span className="text-[8px] font-mono text-[#A1A1AA]" dir="ltr">
                      {v.result.stats.kbSize} KB
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT SIDEBAR: Independent Controls for the 3 Extracted SVG Layers */}
      <div className="w-full lg:w-[258px] shrink-0 overflow-y-auto studio-scrollbar p-3 flex flex-col gap-2.5 bg-[#0E0E11] text-[10.5px]">
        <div className="flex items-center gap-1.5 font-bold text-white pb-1 border-b border-[#27272A]">
          <Layers className="w-3.5 h-3.5 text-[#0084ff]" />
          <span>التحكم في الطبقات الـ 3 المستخرجة</span>
        </div>

        {/* LAYER 1: Polygons & Color Separation */}
        <div className="rounded-lg border border-[#27272A] bg-[#141418] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white text-[10.5px]">
              1. طبقة المضلعات (فصل الألوان)
            </span>
            <button
              type="button"
              onClick={() =>
                setOptions((o) => ({ ...o, showPolygons: !o.showPolygons }))
              }
              className={`p-1 rounded border cursor-pointer ${
                options.showPolygons
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {options.showPolygons ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>عدد الألوان المفصولة</span>
              <span className="font-mono text-white">{options.colorCount} ألوان</span>
            </div>
            <input
              type="range"
              min={3}
              max={10}
              step={1}
              value={options.colorCount}
              onChange={(e) =>
                setOptions((o) => ({ ...o, colorCount: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>تبسيط المضلعات الذكي</span>
              <span className="font-mono text-white">{options.polygonSimplify}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={options.polygonSimplify}
              onChange={(e) =>
                setOptions((o) => ({ ...o, polygonSimplify: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
          </label>
        </div>

        {/* LAYER 2: Real Extracted Gradients Layer */}
        <div className="rounded-lg border border-[#27272A] bg-[#141418] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white text-[10.5px]">
              2. طبقة التدرجات (Gradients)
            </span>
            <button
              type="button"
              onClick={() =>
                setOptions((o) => ({ ...o, showGradients: !o.showGradients }))
              }
              className={`p-1 rounded border cursor-pointer ${
                options.showGradients
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {options.showGradients ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>عمق التدرج والظل اللوني</span>
              <span className="font-mono text-white">{options.gradientDepth}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={options.gradientDepth}
              onChange={(e) =>
                setOptions((o) => ({ ...o, gradientDepth: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
          </label>
        </div>

        {/* LAYER 3: Black Outlines & Creases Lines Layer */}
        <div className="rounded-lg border border-[#27272A] bg-[#141418] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white text-[10.5px]">
              3. طبقة الخطوط والحدود السوداء
            </span>
            <button
              type="button"
              onClick={() => setOptions((o) => ({ ...o, showLines: !o.showLines }))}
              className={`p-1 rounded border cursor-pointer ${
                options.showLines
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {options.showLines ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>حساسية استخراج الحدود السوداء</span>
              <span className="font-mono text-white">{options.lineThreshold}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              value={options.lineThreshold}
              onChange={(e) =>
                setOptions((o) => ({ ...o, lineThreshold: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>سماكة خطوط الحدود</span>
              <span className="font-mono text-white" dir="ltr">
                {options.lineWidth.toFixed(1)}px
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={3.5}
              step={0.1}
              value={options.lineWidth}
              onChange={(e) =>
                setOptions((o) => ({ ...o, lineWidth: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-[#A1A1AA]">لون طبقة الحدود</span>
            <input
              type="color"
              value={options.lineColor}
              onChange={(e) => setOptions((o) => ({ ...o, lineColor: e.target.value }))}
              className="w-8 h-5 rounded cursor-pointer bg-transparent border border-[#3F3F46]"
            />
          </label>
        </div>

        {/* Output Resolution Tiers up to 4K */}
        <div className="rounded-lg border border-[#27272A] bg-[#141418] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white text-[10.5px]">مستوى الدقة (حتى 4K)</span>
            <span className="font-mono text-[10px] text-[#0084ff]" dir="ltr">
              {exportResolution}×{exportResolution}px
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1" dir="ltr">
            {(
              [
                { px: 1024, tag: '1K' },
                { px: 2048, tag: '2K' },
                { px: 3072, tag: '3K' },
                { px: 4096, tag: '4K' },
              ] as const
            ).map((tier) => {
              const active = exportResolution === tier.px;
              return (
                <button
                  key={tier.px}
                  type="button"
                  onClick={() => setExportResolution(tier.px)}
                  className={`py-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0084ff] border-[#0084ff] text-white'
                      : 'bg-[#18181B] border-[#27272A] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {tier.tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Seamless Mirror Tiling Switch */}
        <label className="rounded-lg border border-[#27272A] bg-[#141418] p-2.5 flex items-center justify-between gap-2 cursor-pointer">
          <div className="flex items-center gap-1.5">
            <Grid2x2 className="w-3.5 h-3.5 text-[#0084ff] shrink-0" />
            <span className="text-[10px] font-semibold text-[#E4E4E7]">
              جعل الصورة قابلة للتكرار السلس
            </span>
          </div>
          <input
            type="checkbox"
            checked={options.seamlessMirror}
            onChange={(e) =>
              setOptions((o) => ({ ...o, seamlessMirror: e.target.checked }))
            }
            className="accent-[#0084ff]"
          />
        </label>
      </div>
    </div>
  );
};
