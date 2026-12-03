import React, { useMemo, useState } from 'react';
import {
  PROCEDURAL_TEXTURE_PRESETS,
  ProceduralTexturePresetId,
  ProceduralVectorTextureConfig,
  generateProceduralVectorTexture,
} from '../../utils/proceduralVectorTextures';
import {
  Box,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Images,
  Layers,
  Plus,
  Shuffle,
  ZoomIn,
} from 'lucide-react';

interface ProceduralVectorTextureStudioProps {
  config: ProceduralVectorTextureConfig;
  onChangeConfig: (next: ProceduralVectorTextureConfig) => void;
  onSendToStudioLibrary: (title: string, dataUrl: string) => void;
  onInsertIntoCanvas?: (svgMarkup: string, label: string) => void;
  onApplyTo3DRevolve?: (config: ProceduralVectorTextureConfig) => void;
  onExportHtmlCode?: (svgMarkup: string, title: string) => void;
}

export const ProceduralVectorTextureStudio: React.FC<ProceduralVectorTextureStudioProps> = ({
  config,
  onChangeConfig,
  onSendToStudioLibrary,
  onInsertIntoCanvas,
  onApplyTo3DRevolve,
  onExportHtmlCode,
}) => {
  const [previewMode, setPreviewMode] = useState<'tile' | 'seamless' | 'zoom'>('seamless');
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [sentLib, setSentLib] = useState(false);

  const result = useMemo(() => generateProceduralVectorTexture(config), [config]);

  const activePresetMeta =
    PROCEDURAL_TEXTURE_PRESETS.find((p) => p.id === config.preset) ??
    PROCEDURAL_TEXTURE_PRESETS[0];

  const svgDataUri = useMemo(() => {
    const encoded = encodeURIComponent(result.svgMarkup);
    return `data:image/svg+xml;charset=utf-8,${encoded}`;
  }, [result.svgMarkup]);

  const handleSelectPreset = (presetId: ProceduralTexturePresetId) => {
    const preset = PROCEDURAL_TEXTURE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChangeConfig({
      ...config,
      preset: presetId,
      ...preset.defaults,
    });
  };

  const handleDownloadSvg = () => {
    const markup = config.seamlessPattern ? result.seamlessSvgMarkup : result.svgMarkup;
    const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-procedural-${config.preset}-seed${config.seed}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopySvg = async () => {
    const markup = config.seamlessPattern ? result.seamlessSvgMarkup : result.svgMarkup;
    try {
      await navigator.clipboard.writeText(markup);
      setCopiedSvg(true);
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSendToLibrary = () => {
    onSendToStudioLibrary(`خامة SVG · ${activePresetMeta.arName}`, svgDataUri);
    setSentLib(true);
    window.setTimeout(() => setSentLib(false), 1800);
  };

  return (
    <div
      dir="rtl"
      className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#0B0B0C] text-[#F4F4F5] overflow-hidden"
    >
      {/* Live Vector Texture Viewport */}
      <div className="flex-1 min-w-0 min-h-[260px] flex flex-col border-b lg:border-b-0 lg:border-l border-[#27272A] bg-[#09090B]">
        {/* Viewport Mode Switcher & Tiny File-Size Metrics */}
        <div className="px-3 py-2 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-[#141416] p-0.5 rounded-md border border-[#27272A]">
            <button
              type="button"
              onClick={() => setPreviewMode('tile')}
              className={`px-2 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                previewMode === 'tile'
                  ? 'bg-white text-[#0B0B0C]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              بلاطة 1×1
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('seamless')}
              className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                previewMode === 'seamless'
                  ? 'bg-white text-[#0B0B0C]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Grid2x2 className="w-3 h-3" />
              <span>تكرار سلس (Seamless)</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('zoom')}
              className={`px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                previewMode === 'zoom'
                  ? 'bg-white text-[#0B0B0C]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <ZoomIn className="w-3 h-3" />
              <span>تقريب 350% (حواف حادة)</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#A1A1AA]" dir="ltr">
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
              {result.stats.kbSize} KB SVG
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A]">
              {result.stats.polygonCount} poly
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A]">
              {result.stats.gradientCount} grad
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A]">
              {result.stats.lineCount} lines
            </span>
          </div>
        </div>

        {/* Crisp Vector Canvas Preview */}
        <div className="flex-1 min-h-0 relative flex items-center justify-center p-4 overflow-hidden bg-[#111113]">
          {previewMode === 'seamless' ? (
            <div
              className="w-full h-full rounded-lg border border-white/15 shadow-2xl"
              style={{
                backgroundImage: `url("${svgDataUri}")`,
                backgroundRepeat: 'repeat',
                backgroundSize: '160px 160px',
              }}
            />
          ) : previewMode === 'zoom' ? (
            <div className="w-full h-full rounded-lg border border-white/15 shadow-2xl overflow-hidden flex items-center justify-center bg-black">
              <div
                className="w-full h-full"
                style={{
                  backgroundImage: `url("${svgDataUri}")`,
                  backgroundRepeat: 'repeat',
                  backgroundSize: '560px 560px',
                  backgroundPosition: 'center',
                }}
              />
            </div>
          ) : (
            <div className="w-full max-w-[340px] aspect-square rounded-lg overflow-hidden border border-white/20 shadow-2xl bg-black">
              <img
                src={svgDataUri}
                alt={activePresetMeta.arName}
                className="w-full h-full object-contain"
              />
            </div>
          )}

          <div className="absolute bottom-2.5 right-3 px-2 py-1 rounded bg-black/75 border border-white/10 text-[9.5px] text-[#D4D4D8] backdrop-blur-sm">
            خامة متجهة إجرائية (3 طبقات: مضلعات + تدرجات + خطوط) · دقة لانهائية بدون تشويش
          </div>
        </div>

        {/* Bottom Direct Action Bar */}
        <div className="px-3 py-2 border-t border-[#27272A] bg-[#09090B] flex flex-wrap items-center gap-1.5">
          {onInsertIntoCanvas && (
            <button
              type="button"
              onClick={() =>
                onInsertIntoCanvas(
                  config.seamlessPattern ? result.seamlessSvgMarkup : result.svgMarkup,
                  `خامة SVG · ${activePresetMeta.arName}`
                )
              }
              className="px-2.5 py-1.5 rounded-md bg-white text-[#0B0B0C] hover:bg-[#E4E4E7] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إدراج في الكانفاس</span>
            </button>
          )}
          {onApplyTo3DRevolve && (
            <button
              type="button"
              onClick={() => onApplyTo3DRevolve(config)}
              className="px-2.5 py-1.5 rounded-md bg-[#0084ff] hover:bg-[#0073e6] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" />
              <span>تطبيق على مجسم 3D SVG</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSendToLibrary}
            className="px-2.5 py-1.5 rounded-md bg-[#1F1F23] hover:bg-[#2A2A30] border border-white/10 text-[#F4F4F5] text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {sentLib ? <Check className="w-3 h-3 text-emerald-400" /> : <Images className="w-3 h-3" />}
            <span>{sentLib ? 'أُضيفت للمكتبة' : 'نقل للمكتبة'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="px-2.5 py-1.5 rounded-md bg-[#1F1F23] hover:bg-[#2A2A30] border border-white/10 text-[#F4F4F5] text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>تنزيل SVG</span>
          </button>
          <button
            type="button"
            onClick={handleCopySvg}
            className="px-2 py-1.5 rounded-md bg-[#1F1F23] hover:bg-[#2A2A30] border border-white/10 text-[#F4F4F5] text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {copiedSvg ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedSvg ? 'نُسخ' : 'نسخ SVG'}</span>
          </button>
          {onExportHtmlCode && (
            <button
              type="button"
              onClick={() =>
                onExportHtmlCode(
                  config.seamlessPattern ? result.seamlessSvgMarkup : result.svgMarkup,
                  `خامة SVG متجهة — ${activePresetMeta.arName}`
                )
              }
              className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>كود HTML جاهز</span>
            </button>
          )}
        </div>
      </div>

      {/* Right Controls Sidebar: Presets + The 3 Procedural Vector Layers */}
      <div className="w-full lg:w-[270px] shrink-0 overflow-y-auto studio-scrollbar p-3 flex flex-col gap-3 bg-[#0E0E10] text-[10.5px]">
        {/* Material Presets Grid */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              <span>قوالب الخامات المتجهة</span>
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeConfig({ ...config, seed: Math.floor(Math.random() * 9999) + 1 })
              }
              title="توليد بذرة عشوائية جديدة"
              className="px-2 py-0.5 rounded bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[10px] text-[#E4E4E7] flex items-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3 h-3" />
              <span>عشوائي</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {PROCEDURAL_TEXTURE_PRESETS.map((p) => {
              const active = config.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  className={`px-2 py-1.5 rounded-md border text-right flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B0B0C] border-white font-bold'
                      : 'bg-[#18181B] text-[#D4D4D8] border-[#27272A] hover:border-white/40'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm shrink-0 border border-black/30"
                    style={{ background: p.defaults.baseColor }}
                  />
                  <span className="truncate text-[10px]">{p.arName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* LAYER 1: Polygons Layer */}
        <div className="rounded-lg border border-[#27272A] bg-[#141417] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">1. طبقة المضلعات (Polygons)</span>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, showPolygons: !config.showPolygons })}
              className={`p-1 rounded border cursor-pointer ${
                config.showPolygons
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {config.showPolygons ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>كثافة الشبكة المضلعة</span>
              <span className="font-mono" dir="ltr">
                {config.gridCols}×{config.gridRows}
              </span>
            </div>
            <input
              type="range"
              min={6}
              max={26}
              value={config.gridCols}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChangeConfig({ ...config, gridCols: v, gridRows: v });
              }}
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>نمط المضلع (0 بكسل ← لو-بولي)</span>
              <span className="font-mono">{config.polygonJitter}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={config.polygonJitter}
              onChange={(e) =>
                onChangeConfig({ ...config, polygonJitter: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>تموج ألياف الخشب / العروق</span>
              <span className="font-mono">{config.waveAmplitude}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={config.waveAmplitude}
              onChange={(e) =>
                onChangeConfig({ ...config, waveAmplitude: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>
        </div>

        {/* LAYER 2: Gradients Layer */}
        <div className="rounded-lg border border-[#27272A] bg-[#141417] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">2. طبقة التدرجات (Gradients)</span>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, showGradients: !config.showGradients })}
              className={`p-1 rounded border cursor-pointer ${
                config.showGradients
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {config.showGradients ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>عمق الظل والإضاءة اللونية</span>
              <span className="font-mono">{config.gradientDepth}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={config.gradientDepth}
              onChange={(e) =>
                onChangeConfig({ ...config, gradientDepth: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <label className="flex flex-col items-center gap-1 text-[9.5px] text-[#A1A1AA]">
              <input
                type="color"
                value={config.baseColor}
                onChange={(e) => onChangeConfig({ ...config, baseColor: e.target.value })}
                className="w-full h-6 rounded cursor-pointer bg-transparent border border-[#3F3F46]"
              />
              <span>فاتح</span>
            </label>
            <label className="flex flex-col items-center gap-1 text-[9.5px] text-[#A1A1AA]">
              <input
                type="color"
                value={config.midColor}
                onChange={(e) => onChangeConfig({ ...config, midColor: e.target.value })}
                className="w-full h-6 rounded cursor-pointer bg-transparent border border-[#3F3F46]"
              />
              <span>متوسط</span>
            </label>
            <label className="flex flex-col items-center gap-1 text-[9.5px] text-[#A1A1AA]">
              <input
                type="color"
                value={config.darkColor}
                onChange={(e) => onChangeConfig({ ...config, darkColor: e.target.value })}
                className="w-full h-6 rounded cursor-pointer bg-transparent border border-[#3F3F46]"
              />
              <span>داكن</span>
            </label>
          </div>
        </div>

        {/* LAYER 3: Lines Layer */}
        <div className="rounded-lg border border-[#27272A] bg-[#141417] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">3. طبقة الخطوط (Lines)</span>
            <button
              type="button"
              onClick={() => onChangeConfig({ ...config, showLines: !config.showLines })}
              className={`p-1 rounded border cursor-pointer ${
                config.showLines
                  ? 'bg-white text-black border-white'
                  : 'bg-[#18181B] text-[#71717A] border-[#27272A]'
              }`}
            >
              {config.showLines ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>كثافة الشقوق والألياف</span>
              <span className="font-mono">{config.lineDensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={config.lineDensity}
              onChange={(e) =>
                onChangeConfig({ ...config, lineDensity: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>فواصل الألواح الخشبية</span>
              <span className="font-mono">{config.plankCount}</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              value={config.plankCount}
              onChange={(e) =>
                onChangeConfig({ ...config, plankCount: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[10px] text-[#A1A1AA]">
              <span>العقد الخشبية الحادة</span>
              <span className="font-mono">{config.knotCount}</span>
            </div>
            <input
              type="range"
              min={0}
              max={4}
              value={config.knotCount}
              onChange={(e) =>
                onChangeConfig({ ...config, knotCount: Number(e.target.value) })
              }
              className="studio-slider w-full"
            />
          </label>

          <label className="flex items-center justify-between pt-1 border-t border-[#27272A] cursor-pointer">
            <span className="text-[10px] text-[#D4D4D8]">تصدير كـ &lt;pattern&gt; قابل للتكرار</span>
            <input
              type="checkbox"
              checked={config.seamlessPattern}
              onChange={(e) =>
                onChangeConfig({ ...config, seamlessPattern: e.target.checked })
              }
              className="accent-white"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
