import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Images,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  MaterialVariation,
  MotifConfig,
  PBRCanvasSet,
  ShaderLightingConfig,
  StrapConfig,
} from '../types/studio';
import { generateMaterialSVG, renderPBRMaps } from '../engine/textureEngine';
import {
  generateGLSLShaderCode,
  generateStrapPhysicsCode,
  generateThreeJSPBRCode,
} from '../engine/codeExporters';

interface ExportStudioViewProps {
  variation: MaterialVariation;
  motif: MotifConfig;
  lighting: ShaderLightingConfig;
  strapConfig: StrapConfig;
  previewMaps: PBRCanvasSet | null;
  onSendToStudioLibrary: (title: string, dataUrl: string) => void;
}

type CodeTab = 'threejs' | 'glsl' | 'physics';
type MapChannelKey = 'albedo' | 'displacement' | 'normal' | 'roughness' | 'ao';

const MAP_LIST: Array<{ key: MapChannelKey; label: string; desc: string }> = [
  { key: 'albedo', label: 'اللون الأساسي (Albedo)', desc: 'sRGB 4096×4096 PNG' },
  { key: 'displacement', label: 'التضاريس والبروز (Displacement)', desc: 'خريطة ارتفاع 4096×4096 PNG' },
  { key: 'normal', label: 'خريطة النورمال (Normal)', desc: 'OpenGL RGB 4096×4096 PNG' },
  { key: 'roughness', label: 'خريطة الخشونة (Roughness)', desc: 'انعكاس دقيق 4096×4096 PNG' },
  { key: 'ao', label: 'الظلال المحيطية (AO)', desc: 'تظليل الفجوات 4096×4096 PNG' },
];

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const ExportStudioView: React.FC<ExportStudioViewProps> = ({
  variation,
  motif,
  lighting,
  strapConfig,
  previewMaps,
  onSendToStudioLibrary,
}) => {
  const [codeTab, setCodeTab] = useState<CodeTab>('threejs');
  const [copied, setCopied] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [transferredKey, setTransferredKey] = useState<string | null>(null);

  const safeSlug = useMemo(
    () =>
      `${variation.category}-${variation.name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'material-texture',
    [variation.category, variation.name],
  );

  const mapPreviews = useMemo(() => {
    if (!previewMaps) return null;
    return {
      albedo: previewMaps.albedo.toDataURL('image/png'),
      displacement: previewMaps.displacement.toDataURL('image/png'),
      normal: previewMaps.normal.toDataURL('image/png'),
      roughness: previewMaps.roughness.toDataURL('image/png'),
      ao: previewMaps.ao.toDataURL('image/png'),
    };
  }, [previewMaps]);

  const svgMarkup = useMemo(() => generateMaterialSVG(variation, motif), [variation, motif]);

  const activeCode = useMemo(() => {
    if (codeTab === 'threejs') return generateThreeJSPBRCode(variation, motif, lighting);
    if (codeTab === 'glsl') return generateGLSLShaderCode(variation, lighting);
    return generateStrapPhysicsCode(strapConfig);
  }, [codeTab, variation, motif, lighting, strapConfig]);

  const activeCodeFilename =
    codeTab === 'threejs'
      ? `${safeSlug}-pbr-material.ts`
      : codeTab === 'glsl'
        ? `${safeSlug}-shader.glsl`
        : `leather-strap-physics-${strapConfig.lengthCm}cm.ts`;

  const handleDownload4KMap = (channel: MapChannelKey) => {
    setExportingKey(channel);
    window.setTimeout(() => {
      try {
        const highRes = renderPBRMaps(variation, motif, 4096);
        const canvas = highRes[channel];
        canvas.toBlob((blob) => {
          if (blob) {
            triggerDownload(blob, `${safeSlug}-${channel}-4096x4096.png`);
          }
          setExportingKey(null);
        }, 'image/png');
      } catch {
        setExportingKey(null);
      }
    }, 30);
  };

  const handleDownloadAll4K = () => {
    setExportingKey('all');
    window.setTimeout(() => {
      try {
        const highRes = renderPBRMaps(variation, motif, 4096);
        const keys: MapChannelKey[] = ['albedo', 'displacement', 'normal', 'roughness', 'ao'];
        let i = 0;
        const next = () => {
          if (i >= keys.length) {
            setExportingKey(null);
            return;
          }
          const k = keys[i++];
          highRes[k].toBlob((blob) => {
            if (blob) triggerDownload(blob, `${safeSlug}-${k}-4096x4096.png`);
            window.setTimeout(next, 240);
          }, 'image/png');
        };
        next();
      } catch {
        setExportingKey(null);
      }
    }, 30);
  };

  const handleSendMapToLibrary = (channel: MapChannelKey, label: string) => {
    setExportingKey(`lib-${channel}`);
    window.setTimeout(() => {
      try {
        const highRes = renderPBRMaps(variation, motif, 1024);
        const dataUrl = highRes[channel].toDataURL('image/png');
        onSendToStudioLibrary(`${variation.name} (${label})`, dataUrl);
        setTransferredKey(channel);
        window.setTimeout(() => {
          setTransferredKey((prev) => (prev === channel ? null : prev));
        }, 1800);
      } finally {
        setExportingKey(null);
      }
    }, 20);
  };

  const handleSendSvgToLibrary = () => {
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    onSendToStudioLibrary(`${variation.name} (SVG)`, svgDataUrl);
    setTransferredKey('svg');
    window.setTimeout(() => {
      setTransferredKey((prev) => (prev === 'svg' ? null : prev));
    }, 1800);
  };

  const handleDownloadSVG = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${safeSlug}-vector.svg`);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback ignore
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([activeCode], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, activeCodeFilename);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto no-scrollbar bg-[#0B0B0C] text-right">
      <div className="max-w-[1380px] mx-auto px-4 py-5 space-y-6">
        {/* Monochrome Texture Transfer & Download Hero Bar (Project Download Removed) */}
        <div className="rounded-lg bg-[#141416] border border-white/15 p-4 flex flex-col gap-3">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">
              تحميل الخامات أو نقلها إلى مكتبة الاستديو
            </h2>
            <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
              انقل الخامة النشطة مباشرة إلى مكتبة الصور داخل الاستديو لإدراجها فوراً في لوحة العمل، أو حمّل خرائط 4K PNG وملف الفيكتور SVG على جهازك.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() => handleSendMapToLibrary('albedo', 'خامة')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-white text-[#0B0B0C] text-xs font-bold hover:bg-[#E4E4E7] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {exportingKey === 'lib-albedo' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : transferredKey === 'albedo' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Images className="w-3.5 h-3.5" />
              )}
              <span>
                {transferredKey === 'albedo'
                  ? 'تم النقل إلى مكتبة الاستديو ✓'
                  : 'نقل الخامة إلى مكتبة الاستديو'}
              </span>
            </button>

            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={handleDownloadAll4K}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#242428] border border-white/15 text-white text-xs font-semibold hover:bg-[#323237] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {exportingKey === 'all' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#E4E4E7]" />
              )}
              <span>{exportingKey === 'all' ? 'جارٍ تحميل 4K...' : 'تحميل جميع الخامات (4K PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSVG}
              className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#1A1A1D] border border-white/12 text-[#E4E4E7] text-xs font-medium hover:bg-[#27272B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#D4D4D8]" />
              <span>تحميل SVG</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* 4K Maps & Vector SVG Grid */}
          <div className="xl:col-span-7 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h1 className="text-base font-semibold text-white tracking-tight">
                  خرائط الخامة 4K وملفات الفيكتور SVG
                </h1>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#A1A1AA] tabular-nums">
                  <span>{variation.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">4096×4096 PNG</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MAP_LIST.map((item) => (
                <div
                  key={item.key}
                  className="rounded-md bg-[#141416] border border-white/10 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] w-full bg-[#0E0E10] overflow-hidden">
                    {mapPreviews && (
                      <img
                        src={mapPreviews[item.key]}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-3 space-y-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{item.label}</div>
                      <div className="text-[10.5px] text-[#9CA3AF] tabular-nums truncate">
                        {item.desc}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={exportingKey !== null}
                        onClick={() => handleSendMapToLibrary(item.key, item.key.toUpperCase())}
                        className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-white text-[#0B0B0C] text-[11px] font-semibold hover:bg-[#E4E4E7] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {exportingKey === `lib-${item.key}` ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : transferredKey === item.key ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Images className="w-3 h-3" />
                        )}
                        <span>{transferredKey === item.key ? 'تم النقل' : 'نقل للمكتبة'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={exportingKey !== null}
                        onClick={() => handleDownload4KMap(item.key)}
                        className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-[#242428] border border-white/12 text-[11px] font-medium text-[#F4F4F5] hover:bg-[#323237] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {exportingKey === item.key ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span className="font-mono">4K</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {/* Scalable Vector SVG Tile */}
              <div className="rounded-md bg-[#141416] border border-white/10 overflow-hidden flex flex-col">
                <div className="aspect-[16/10] w-full bg-[#0E0E10] overflow-hidden flex items-center justify-center">
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
                    alt="معاينة ملف الفيكتور SVG"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 space-y-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">
                      رسم متجهي قابل للتكبير (SVG)
                    </div>
                    <div className="text-[10.5px] text-[#9CA3AF] truncate">
                      دقة لا نهائية للطباعة والتصميم
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSendSvgToLibrary}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-white text-[#0B0B0C] text-[11px] font-semibold hover:bg-[#E4E4E7] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {transferredKey === 'svg' ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Images className="w-3 h-3" />
                      )}
                      <span>{transferredKey === 'svg' ? 'تم النقل' : 'نقل للمكتبة'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadSVG}
                      className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded bg-[#242428] border border-white/12 text-[11px] font-medium text-[#F4F4F5] hover:bg-[#323237] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span className="font-mono">SVG</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Exportable Shader & Physics Code */}
          <div className="xl:col-span-5 flex flex-col min-h-[420px]">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base font-semibold text-white tracking-tight">
                  كود الشيدر والفيزياء
                </h2>
                <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                  متزامن فورياً مع الخامة النشطة وإعدادات الإضاءة.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1E1E22] border border-white/12 text-[11px] font-medium text-white hover:bg-[#2A2A2F] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-white" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCode}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#27272B] text-[11px] font-medium text-white hover:bg-[#35353A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileCode2 className="w-3 h-3 text-[#E4E4E7]" />
                  <span>حفظ</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1 p-1 rounded-md bg-[#141416] border border-white/10 w-fit">
              {(
                [
                  { id: 'threejs', label: 'Three.js' },
                  { id: 'glsl', label: 'GLSL' },
                  { id: 'physics', label: 'فيزياء الحزام' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCodeTab(t.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    codeTab === t.id
                      ? 'bg-white text-[#0B0B0C] font-semibold'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div
              dir="ltr"
              className="mt-3 flex-1 rounded-md bg-[#111113] border border-white/10 overflow-hidden flex flex-col text-left"
            >
              <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between text-[10.5px] font-mono text-[#9CA3AF]">
                <span>{activeCodeFilename}</span>
                <span>{activeCode.split('\n').length} lines</span>
              </div>
              <pre className="p-3.5 text-[11px] font-mono leading-relaxed text-[#D4D4D8] overflow-auto no-scrollbar flex-1 max-h-[520px]">
                <code>{activeCode}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
