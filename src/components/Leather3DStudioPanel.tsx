import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ANIMAL_HIDE_PRESETS,
  AnimalHidePresetSpec,
  AnimalLeatherConfig,
  DEFAULT_ANIMAL_LEATHER_CONFIG,
  generateAnimalLeatherPBRMaps,
  GeneratedLeatherPBRSet,
} from '../utils/animalLeatherEngine';
import {
  LeatherBookViewport3D,
  LeatherBookViewportHandle,
  LeatherChannelMode,
  LeatherPreviewMesh,
} from './LeatherBookViewport3D';
import {
  BookOpen,
  Box,
  Download,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Mountain,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';

interface Leather3DStudioPanelProps {
  panelWidth: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onCaptureActiveLayerCanvas: () => HTMLCanvasElement | null;
  onInsertImageDataUrlToCanvas: (dataUrl: string, label: string) => void;
}

type StudioSubTab = 'color' | 'height' | 'light' | 'support' | 'export';

export const Leather3DStudioPanel: React.FC<Leather3DStudioPanelProps> = ({
  panelWidth,
  isExpanded,
  onToggleExpand,
  onClose,
  onCaptureActiveLayerCanvas,
  onInsertImageDataUrlToCanvas,
}) => {
  const [config, setConfig] = useState<AnimalLeatherConfig>(DEFAULT_ANIMAL_LEATHER_CONFIG);
  const [subTab, setSubTab] = useState<StudioSubTab>('color');
  const [meshMode, setMeshMode] = useState<LeatherPreviewMesh>('book');
  const [channelMode, setChannelMode] = useState<LeatherChannelMode>('pbr');
  const [lightAngleDeg, setLightAngleDeg] = useState<number>(42);
  const [exportRes, setExportRes] = useState<1024 | 2048 | 4096>(2048);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Custom uploaded or canvas-captured Color & Height images
  const [customColorImg, setCustomColorImg] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [customHeightImg, setCustomHeightImg] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [customColorLabel, setCustomColorLabel] = useState<string | null>(null);
  const [customHeightLabel, setCustomHeightLabel] = useState<string | null>(null);

  const colorUploadRef = useRef<HTMLInputElement | null>(null);
  const heightUploadRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<LeatherBookViewportHandle | null>(null);
  const colorThumbRef = useRef<HTMLCanvasElement | null>(null);
  const heightThumbRef = useRef<HTMLCanvasElement | null>(null);
  const specThumbRef = useRef<HTMLCanvasElement | null>(null);

  const patchConfig = (patch: Partial<AnimalLeatherConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const applyPreset = (preset: AnimalHidePresetSpec) => {
    setConfig((prev) => ({
      ...prev,
      preset: preset.id,
      colorSource: 'procedural',
      heightSource: 'procedural',
      ...preset.defaults,
    }));
  };

  // Generate interactive 384px PBR maps (fast real-time update while dragging sliders)
  const pbrMaps: GeneratedLeatherPBRSet = useMemo(() => {
    return generateAnimalLeatherPBRMaps(config, 384, {
      colorImage: customColorImg,
      heightImage: customHeightImg,
    });
  }, [config, customColorImg, customHeightImg]);

  // Paint live preview thumbnails for Layer 1 (Color) & Layer 2 (Peak/Valley Height)
  useEffect(() => {
    if (colorThumbRef.current) {
      const ctx = colorThumbRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 96, 96);
        ctx.drawImage(pbrMaps.albedoCanvas, 0, 0, 96, 96);
      }
    }
    if (heightThumbRef.current) {
      const ctx = heightThumbRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 96, 96);
        ctx.drawImage(pbrMaps.heightCanvas, 0, 0, 96, 96);
      }
    }
    if (specThumbRef.current) {
      const ctx = specThumbRef.current.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 96, 96);
        ctx.drawImage(pbrMaps.specularCanvas, 0, 0, 96, 96);
      }
    }
  }, [pbrMaps]);

  const loadFileAsImage = (
    file: File,
    onLoaded: (img: HTMLImageElement, name: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => onLoaded(img, file.name);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureCanvasForColor = () => {
    const snap = onCaptureActiveLayerCanvas();
    if (!snap) {
      setStatusMsg('لا توجد طبقة صورة نشطة في الكانفاس لسحبها');
      return;
    }
    setCustomColorImg(snap);
    setCustomColorLabel('طبقة الكانفاس الحالية');
    patchConfig({ colorSource: 'custom_image' });
    setStatusMsg('تم سحب خامة اللون من طبقة الكانفاس ✓');
  };

  const handleCaptureCanvasForHeight = () => {
    const snap = onCaptureActiveLayerCanvas();
    if (!snap) {
      setStatusMsg('لا توجد طبقة صورة نشطة في الكانفاس لسحبها');
      return;
    }
    setCustomHeightImg(snap);
    setCustomHeightLabel('طبقة القمة والقاع من الكانفاس');
    patchConfig({ heightSource: 'custom_image' });
    setStatusMsg('تم سحب خامة القمة والقاع من طبقة الكانفاس ✓');
  };

  const handleExportZipPBR = async () => {
    setIsExporting(true);
    setStatusMsg(`جاري توليد خرائط PBR بدقة ${exportRes}×${exportRes}...`);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const hiRes = generateAnimalLeatherPBRMaps(config, exportRes, {
        colorImage: customColorImg,
        heightImage: customHeightImg,
      });

      const canvasToBlob = (c: HTMLCanvasElement) =>
        new Promise<Blob>((resolve, reject) => {
          c.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
        });

      const [albedoBlob, heightBlob, normalBlob, roughBlob, hairBlob, specBlob] = await Promise.all([
        canvasToBlob(hiRes.albedoCanvas),
        canvasToBlob(hiRes.heightCanvas),
        canvasToBlob(hiRes.normalCanvas),
        canvasToBlob(hiRes.roughnessCanvas),
        canvasToBlob(hiRes.hairMaskCanvas),
        canvasToBlob(hiRes.specularCanvas),
      ]);

      const zip = new JSZip();
      const tag = `${config.preset}-${exportRes}px`;
      zip.file(`01-color-albedo-${tag}.png`, albedoBlob);
      zip.file(`02-height-peaks-valleys-${tag}.png`, heightBlob);
      zip.file(`03-normal-map-${tag}.png`, normalBlob);
      zip.file(`04-roughness-map-${tag}.png`, roughBlob);
      zip.file(`05-hair-fur-mask-${tag}.png`, hairBlob);
      zip.file(`06-specular-light-policy-${tag}.png`, specBlob);

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lama-leather-3d-${tag}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`تم تحميل حزمة خامات 3D كاملة (6 خرائط · ${exportRes}px) بنجاح ✓`);
    } catch {
      setStatusMsg('حدث خطأ أثناء التصدير — جرّب دقة 2K');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendMapToCanvas = (kind: 'book3d' | 'albedo' | 'height' | 'specular') => {
    if (kind === 'book3d') {
      const shot = viewportRef.current?.capturePngDataUrl();
      if (shot) {
        onInsertImageDataUrlToCanvas(shot, `كتاب جلد 3D (${config.preset})`);
        setStatusMsg('تم إرسال صورة الكتاب 3D إلى الكانفاس ✓');
      }
      return;
    }
    const hiRes = generateAnimalLeatherPBRMaps(config, 1024, {
      colorImage: customColorImg,
      heightImage: customHeightImg,
    });
    if (kind === 'albedo') {
      onInsertImageDataUrlToCanvas(
        hiRes.albedoCanvas.toDataURL('image/png'),
        `خامة لون جلد (${config.preset})`
      );
      setStatusMsg('تم إرسال خامة اللون إلى الكانفاس ✓');
    } else if (kind === 'height') {
      onInsertImageDataUrlToCanvas(
        hiRes.heightCanvas.toDataURL('image/png'),
        `خامة القمة والقاع (${config.preset})`
      );
      setStatusMsg('تم إرسال خامة القمة والقاع إلى الكانفاس ✓');
    } else {
      onInsertImageDataUrlToCanvas(
        hiRes.specularCanvas.toDataURL('image/png'),
        `سياسة الضوء (${config.preset})`
      );
      setStatusMsg('تم إرسال خريطة سياسة انعكاس الضوء للكانفاس ✓');
    }
  };

  const isWide = panelWidth >= 660;

  return (
    <section
      style={{ width: `${panelWidth}px` }}
      dir="rtl"
      className="flex flex-col shrink-0 h-full bg-[#0c0d11] text-[#f4f4f5] border-r border-[#262833] select-none overflow-hidden"
    >
      {/* Hidden Custom Texture Inputs */}
      <input
        ref={colorUploadRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            loadFileAsImage(f, (img, name) => {
              setCustomColorImg(img);
              setCustomColorLabel(name);
              patchConfig({ colorSource: 'custom_image' });
              setStatusMsg(`تم تحميل خامة اللون «${name}» ✓`);
            });
          }
          e.target.value = '';
        }}
      />
      <input
        ref={heightUploadRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            loadFileAsImage(f, (img, name) => {
              setCustomHeightImg(img);
              setCustomHeightLabel(name);
              patchConfig({ heightSource: 'custom_image' });
              setStatusMsg(`تم تحميل خامة القمة والقاع «${name}» ✓`);
            });
          }
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="px-3 py-2 bg-[#111319] border-b border-[#262833] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-[#c89652] text-[#111319] flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold text-white leading-tight truncate">
              خامات 3D · جلد الحيوانات للكتب
            </div>
            <div className="text-[9.5px] text-[#9ca3af] leading-tight truncate">
              خامة اللون + القمة والقاع + سياسة انعكاس الضوء + الشعر والوبر
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'تصغير المساحة' : 'توسيع استوديو 3D'}
            className="p-1.5 rounded-md text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="إغلاق تبويب 3D"
            className="p-1.5 rounded-md text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Responsive Split: 3D Viewport + Layered Controls */}
      <div
        className={`flex-1 min-h-0 flex ${
          isWide ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
        {/* 3D Interactive Book Viewport Column */}
        <div
          className={`relative flex flex-col bg-[#0c0d11] ${
            isWide
              ? 'flex-1 min-w-[290px] border-l border-[#262833]'
              : 'h-[44%] min-h-[230px] border-b border-[#262833]'
          }`}
        >
          {/* Solid (no backdrop-blur) Top Viewport Control Bar */}
          <div className="px-2 py-1.5 bg-[#12141b] border-b border-[#232632] flex flex-wrap items-center justify-between gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'book', label: 'كتاب جلدي 3D' },
                  { id: 'flat', label: 'لوح مسطح' },
                  { id: 'sphere', label: 'كرة 3D' },
                ] as { id: LeatherPreviewMesh; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMeshMode(m.id)}
                  className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-colors cursor-pointer ${
                    meshMode === m.id
                      ? 'bg-[#c89652] text-[#111319]'
                      : 'bg-[#1b1e28] text-[#cbd5e1] hover:bg-[#252936]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'pbr', label: '3D كامل' },
                  { id: 'albedo', label: 'اللون' },
                  { id: 'height', label: 'قمة/قاع' },
                  { id: 'specular', label: 'الضوء' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'roughness', label: 'خشونة' },
                ] as { id: LeatherChannelMode; label: string }[]
              ).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelMode(ch.id)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold transition-colors cursor-pointer ${
                    channelMode === ch.id
                      ? 'bg-[#2563eb] text-white'
                      : 'bg-[#1b1e28] text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
          </div>

          {/* Unobstructed Three.js WebGL Viewport */}
          <div className="flex-1 min-h-0 relative">
            <LeatherBookViewport3D
              ref={viewportRef}
              pbrMaps={pbrMaps}
              config={config}
              meshMode={meshMode}
              channelMode={channelMode}
              lightAngleDeg={lightAngleDeg}
            />
          </div>

          {/* Bottom Solid Light + Dual Layer Thumbnail Strip */}
          <div className="px-2.5 py-1.5 bg-[#12141b] border-t border-[#232632] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('color')}
                title="طبقة 1: خامة اللون"
                className={`flex items-center gap-1.5 p-1 rounded border transition-colors cursor-pointer ${
                  subTab === 'color'
                    ? 'border-[#c89652] bg-[#1e1a14]'
                    : 'border-[#272a36] bg-[#171922]'
                }`}
              >
                <canvas ref={colorThumbRef} width={96} height={96} className="w-7 h-7 rounded" />
                <div className="text-right">
                  <div className="text-[9px] font-bold text-white leading-tight">١. اللون</div>
                  <div className="text-[8px] text-[#9ca3af] leading-tight">Albedo</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('height')}
                title="طبقة 2: خامة القمة والقاع (غامق=قاع، فاتح=قمة)"
                className={`flex items-center gap-1.5 p-1 rounded border transition-colors cursor-pointer ${
                  subTab === 'height'
                    ? 'border-[#38bdf8] bg-[#131d29]'
                    : 'border-[#272a36] bg-[#171922]'
                }`}
              >
                <canvas ref={heightThumbRef} width={96} height={96} className="w-7 h-7 rounded" />
                <div className="text-right">
                  <div className="text-[9px] font-bold text-white leading-tight">٢. القمة/القاع</div>
                  <div className="text-[8px] text-[#9ca3af] leading-tight">⬛ قاع · ⬜ قمة</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('light')}
                title="طبقة 3: سياسة الضوء (أبيض نحيف جداً = انعكاس الضوء)"
                className={`flex items-center gap-1.5 p-1 rounded border transition-colors cursor-pointer ${
                  subTab === 'light'
                    ? 'border-[#facc15] bg-[#241f10]'
                    : 'border-[#272a36] bg-[#171922]'
                }`}
              >
                <canvas ref={specThumbRef} width={96} height={96} className="w-7 h-7 rounded border border-white/10" />
                <div className="text-right">
                  <div className="text-[9px] font-bold text-white leading-tight">٣. الضوء</div>
                  <div className="text-[8px] text-[#facc15] leading-tight">انعكاس نحيف</div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Sun className="w-3 h-3 text-amber-400 shrink-0" />
              <input
                type="range"
                min={-180}
                max={180}
                value={lightAngleDeg}
                onChange={(e) => setLightAngleDeg(Number(e.target.value))}
                title="تدوير زاوية الإضاءة لفحص القمم والقيعان والشعر"
                className="studio-slider w-16"
              />
              <button
                type="button"
                onClick={() => viewportRef.current?.resetCamera()}
                title="إعادة زاوية الكاميرا"
                className="p-1 rounded bg-[#1b1e28] hover:bg-[#272b38] text-[#cbd5e1] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Right / Bottom Layered Controls Column */}
        <div
          className={`flex flex-col min-h-0 bg-[#101218] ${
            isWide ? 'w-[310px] shrink-0' : 'flex-1'
          }`}
        >
          {/* 5-Tab Layer Stack Navigation */}
          <div className="grid grid-cols-5 gap-1 p-1.5 bg-[#141720] border-b border-[#262833] shrink-0">
            <TabPill
              active={subTab === 'color'}
              onClick={() => setSubTab('color')}
              icon={<Palette className="w-3 h-3" />}
              label="اللون"
            />
            <TabPill
              active={subTab === 'height'}
              onClick={() => setSubTab('height')}
              icon={<Mountain className="w-3 h-3" />}
              label="قمة/قاع"
            />
            <TabPill
              active={subTab === 'light'}
              onClick={() => setSubTab('light')}
              icon={<Sun className="w-3 h-3" />}
              label="الضوء"
            />
            <TabPill
              active={subTab === 'support'}
              onClick={() => setSubTab('support')}
              icon={<Sparkles className="w-3 h-3" />}
              label="الشعر"
            />
            <TabPill
              active={subTab === 'export'}
              onClick={() => setSubTab('export')}
              icon={<Download className="w-3 h-3" />}
              label="تصدير"
            />
          </div>

          {statusMsg && (
            <div className="px-2.5 py-1 bg-[#182234] border-b border-[#2b3f5e] text-[9.5px] font-semibold text-[#93c5fd] flex items-center justify-between gap-2 shrink-0">
              <span className="truncate">{statusMsg}</span>
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="text-[#93c5fd] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Scrollable Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-2.5">
            {/* ================= TAB 1: LAYER 1 COLOR MAP (خامة اللون) ================= */}
            {subTab === 'color' && (
              <>
                <div className="text-[10.5px] font-bold text-[#f3d19c] flex items-center justify-between">
                  <span>قوالب جلود الحيوانات للكتب</span>
                  <button
                    type="button"
                    onClick={() => patchConfig({ seed: Math.floor(Math.random() * 9999) })}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1b1e28] hover:bg-[#262b38] text-[9.5px] text-[#d1d5db] cursor-pointer"
                    title="توليد توزيع طبيعي جديد"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                    <span>توزيع جديد</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {ANIMAL_HIDE_PRESETS.map((preset) => {
                    const active = config.preset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`flex flex-col gap-1 p-1.5 rounded-lg border text-right transition-all cursor-pointer ${
                          active
                            ? 'bg-[#211b14] border-[#c89652]'
                            : 'bg-[#161922] border-[#262936] hover:border-[#3e4459]'
                        }`}
                      >
                        <div
                          className="w-full h-5 rounded border border-white/10"
                          style={{
                            background: `linear-gradient(135deg, ${preset.swatchA}, ${preset.swatchB})`,
                          }}
                        />
                        <div className="text-[10px] font-bold text-white leading-tight truncate">
                          {preset.nameAr}
                        </div>
                        <div className="text-[8.5px] text-[#9ca3af] leading-tight line-clamp-1">
                          {preset.subtitleAr}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Color Source (Procedural vs Custom Image / Canvas Layer) */}
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2 flex flex-col gap-2">
                  <div className="text-[10px] font-bold text-white">مصدر خامة اللون (الطبقة ١)</div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => patchConfig({ colorSource: 'procedural' })}
                      className={`py-1 rounded text-[9.5px] font-semibold cursor-pointer ${
                        config.colorSource === 'procedural'
                          ? 'bg-[#c89652] text-[#111319]'
                          : 'bg-[#1f2330] text-[#a1a1aa]'
                      }`}
                    >
                      ألوان الجلد الإجرائية
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (customColorImg) patchConfig({ colorSource: 'custom_image' });
                        else colorUploadRef.current?.click();
                      }}
                      className={`py-1 rounded text-[9.5px] font-semibold cursor-pointer ${
                        config.colorSource === 'custom_image'
                          ? 'bg-[#c89652] text-[#111319]'
                          : 'bg-[#1f2330] text-[#a1a1aa]'
                      }`}
                    >
                      صورة مخصصة
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => colorUploadRef.current?.click()}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>رفع صورة لون</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureCanvasForColor}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      <span>سحب من الكانفاس</span>
                    </button>
                  </div>
                  {customColorLabel && config.colorSource === 'custom_image' && (
                    <div className="text-[9px] text-[#93c5fd] truncate">
                      المصدر النشط: {customColorLabel}
                    </div>
                  )}
                </div>

                {/* Color Pickers */}
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2 flex flex-col gap-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <ColorChip
                      label="اللون الأساسي"
                      value={config.baseColor}
                      onChange={(v) => patchConfig({ baseColor: v, colorSource: 'procedural' })}
                    />
                    <ColorChip
                      label="لون القاع"
                      value={config.valleyColor}
                      onChange={(v) => patchConfig({ valleyColor: v, colorSource: 'procedural' })}
                    />
                    <ColorChip
                      label="لون القمة"
                      value={config.peakColor}
                      onChange={(v) => patchConfig({ peakColor: v, colorSource: 'procedural' })}
                    />
                  </div>
                  <ControlSlider
                    label="تنوع تدرج الجلد الطبيعي"
                    value={config.colorVariation}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ colorVariation: v })}
                  />
                  <ControlSlider
                    label="تكرار الخامة (Tiling)"
                    value={config.tiling}
                    min={1}
                    max={4}
                    unit="×"
                    onChange={(v) => patchConfig({ tiling: v })}
                  />
                </div>
              </>
            )}

            {/* ================= TAB 2: LAYER 2 PEAK & VALLEY HEIGHT MAP ================= */}
            {subTab === 'height' && (
              <>
                <div className="rounded-lg bg-[#131d29] border border-[#244363] p-2 text-[9.5px] text-[#bae6fd] leading-relaxed">
                  <b>طبقة القمة والقاع (Height / Displacement):</b>
                  <br />
                  ⬛ اللون الغامق (الأسود) يشكّل <b>القاع الغائر</b> والتشققات.
                  <br />
                  ⬜ اللون الفاتح (الأبيض) يشكّل <b>القمة البارزة</b> فوق الخامة.
                </div>

                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2 flex flex-col gap-2">
                  <div className="text-[10px] font-bold text-white">مصدر خامة القمة والقاع (الطبقة ٢)</div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => patchConfig({ heightSource: 'procedural' })}
                      className={`py-1 rounded text-[9px] font-semibold cursor-pointer ${
                        config.heightSource === 'procedural'
                          ? 'bg-[#38bdf8] text-[#09131c]'
                          : 'bg-[#1f2330] text-[#a1a1aa]'
                      }`}
                    >
                      نمط الجلد
                    </button>
                    <button
                      type="button"
                      onClick={() => patchConfig({ heightSource: 'from_color' })}
                      className={`py-1 rounded text-[9px] font-semibold cursor-pointer ${
                        config.heightSource === 'from_color'
                          ? 'bg-[#38bdf8] text-[#09131c]'
                          : 'bg-[#1f2330] text-[#a1a1aa]'
                      }`}
                    >
                      من خامة اللون
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (customHeightImg) patchConfig({ heightSource: 'custom_image' });
                        else heightUploadRef.current?.click();
                      }}
                      className={`py-1 rounded text-[9px] font-semibold cursor-pointer ${
                        config.heightSource === 'custom_image'
                          ? 'bg-[#38bdf8] text-[#09131c]'
                          : 'bg-[#1f2330] text-[#a1a1aa]'
                      }`}
                    >
                      صورة أبيض/أسود
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => heightUploadRef.current?.click()}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>رفع قمة/قاع</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureCanvasForHeight}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      <span>سحب من الكانفاس</span>
                    </button>
                  </div>
                  {customHeightLabel && config.heightSource === 'custom_image' && (
                    <div className="text-[9px] text-[#7dd3fc] truncate">
                      خامة القمة والقاع: {customHeightLabel}
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2">
                  <ControlSlider
                    label="عمق البروز 3D (ارتفاع القمم وعمق القاع)"
                    value={config.heightDepth}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ heightDepth: v })}
                  />
                  <ControlSlider
                    label="تباين القمة والقاع (حدّة الفارق)"
                    value={config.heightContrast}
                    min={40}
                    max={200}
                    unit="%"
                    onChange={(v) => patchConfig({ heightContrast: v })}
                  />
                  <ControlSlider
                    label="حجم الحراشف / الحبيبات"
                    value={config.scaleSize}
                    min={15}
                    max={100}
                    unit=""
                    onChange={(v) => patchConfig({ scaleSize: v })}
                  />
                  <ControlSlider
                    label="عرض القاع والفواصل"
                    value={config.valleyWidth}
                    min={10}
                    max={90}
                    unit="%"
                    onChange={(v) => patchConfig({ valleyWidth: v })}
                  />

                  <label className="flex items-center gap-2 pt-1 text-[10px] font-semibold text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.heightInvert}
                      onChange={(e) => patchConfig({ heightInvert: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    <span>عكس القمة والقاع (الغامق ↔ الفاتح)</span>
                  </label>
                </div>
              </>
            )}

            {/* ================= TAB 3: LIGHT REFLECTION POLICY (سياسة الضوء) ================= */}
            {subTab === 'light' && (
              <>
                <div className="rounded-lg bg-[#221d0f] border border-[#6b551c] p-2 text-[9.5px] text-[#fde68a] leading-relaxed">
                  <b>سياسة انعكاس الضوء (B&amp;W Ultra-Contrast Specular):</b>
                  <br />
                  تقلب الصورة إلى <b>أبيض وأسود</b> ثم ترفع التباين بشدة حتى تصبح المناطق البيضاء{' '}
                  <b>نحيفة للغاية</b>، وتتخذ من هذه المواضع البيضاء فقط نقاط <b>انعكاس الضوء</b> فوق الجلد.
                </div>

                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-[10.5px] font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.lightPolicyEnabled}
                        onChange={(e) => patchConfig({ lightPolicyEnabled: e.target.checked })}
                        className="accent-[#facc15]"
                      />
                      <span>تفعيل سياسة انعكاس الضوء</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setChannelMode((prev) => (prev === 'specular' ? 'pbr' : 'specular'))
                      }
                      className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer border ${
                        channelMode === 'specular'
                          ? 'bg-[#facc15] text-[#111319] border-[#fef08a]'
                          : 'bg-[#1f2330] text-[#fde68a] border-[#4b3e1a] hover:bg-[#2a2f40]'
                      }`}
                    >
                      {channelMode === 'specular' ? 'رجوع للـ 3D' : 'معاينة أبيض/أسود'}
                    </button>
                  </div>

                  {/* Source selection */}
                  <div className="flex flex-col gap-1">
                    <div className="text-[9.5px] text-[#cbd5e1]">مصدر التحويل إلى أبيض وأسود:</div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'albedo', label: 'صورة اللون' },
                          { id: 'height', label: 'القمة والقاع' },
                          { id: 'both', label: 'دمج الاثنين' },
                        ] as const
                      ).map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => patchConfig({ lightPolicySource: src.id })}
                          className={`py-1 rounded text-[9px] font-semibold cursor-pointer ${
                            config.lightPolicySource === src.id
                              ? 'bg-[#facc15] text-[#111319]'
                              : 'bg-[#1f2330] text-[#a1a1aa] hover:text-white'
                          }`}
                        >
                          {src.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick thinness presets */}
                  <div className="flex flex-col gap-1">
                    <div className="text-[9.5px] text-[#cbd5e1]">درجة نحافة خطوط الأبيض (انعكاس الضوء):</div>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { label: 'عريض', thin: 62, cont: 240 },
                        { label: 'متوسط', thin: 76, cont: 310 },
                        { label: 'نحيف جداً', thin: 88, cont: 410 },
                        { label: 'شعري', thin: 94, cont: 520 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            patchConfig({
                              lightPolicyEnabled: true,
                              lightPolicyThinness: p.thin,
                              lightPolicyContrast: p.cont,
                            })
                          }
                          className={`py-1 rounded text-[9px] font-semibold cursor-pointer border ${
                            Math.abs(config.lightPolicyThinness - p.thin) <= 3
                              ? 'bg-[#facc15]/20 border-[#facc15] text-[#fef08a]'
                              : 'bg-[#1f2330] border-[#2c3144] text-[#cbd5e1] hover:text-white'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ControlSlider
                    label="نحافة الأبيض (تضييق مواضع اللمعان)"
                    value={config.lightPolicyThinness}
                    min={45}
                    max={98}
                    unit="%"
                    onChange={(v) => patchConfig({ lightPolicyThinness: v })}
                  />
                  <ControlSlider
                    label="زيادة التباين (أبيض وأسود فائق الحدّة)"
                    value={config.lightPolicyContrast}
                    min={100}
                    max={600}
                    unit="%"
                    onChange={(v) => patchConfig({ lightPolicyContrast: v })}
                  />
                  <ControlSlider
                    label="شدة انعكاس الضوء في 3D"
                    value={config.lightPolicyIntensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ lightPolicyIntensity: v })}
                  />

                  <label className="flex items-center gap-2 pt-1 text-[10px] font-semibold text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.lightPolicyInvert}
                      onChange={(e) => patchConfig({ lightPolicyInvert: e.target.checked })}
                      className="accent-[#facc15]"
                    />
                    <span>عكس مواضع الانعكاس (انعكاس في القاع بدل القمة)</span>
                  </label>
                </div>
              </>
            )}

            {/* ================= TAB 4: SUPPORT FACTORS (الشعر والوبر + المسام + التجليد) ================= */}
            {subTab === 'support' && (
              <>
                {/* Hair & Fur Micro-Fibers */}
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-[#f3d19c]">
                      عامل الشعر والوبر الطبيعي (Hair & Fur)
                    </span>
                    <input
                      type="color"
                      value={config.hairColor}
                      onChange={(e) => patchConfig({ hairColor: e.target.value })}
                      title="لون الشعر / الوبر"
                      className="w-5 h-5 rounded border border-white/20 bg-transparent cursor-pointer"
                    />
                  </div>
                  <ControlSlider
                    label="كثافة الشعر والوبر"
                    value={config.hairDensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ hairDensity: v })}
                  />
                  <ControlSlider
                    label="طول الشعرة"
                    value={config.hairLength}
                    min={4}
                    max={34}
                    unit="px"
                    onChange={(v) => patchConfig({ hairLength: v })}
                  />
                  <ControlSlider
                    label="اتجاه تمشيط الشعر"
                    value={config.hairAngle}
                    min={0}
                    max={360}
                    unit="°"
                    onChange={(v) => patchConfig({ hairAngle: v })}
                  />
                  <ControlSlider
                    label="لمعان الوبر المخملي (Velvet Sheen)"
                    value={config.hairSheen}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ hairSheen: v })}
                  />
                </div>

                {/* Pores, Wrinkles, Roughness & Oil */}
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2">
                  <div className="text-[10.5px] font-bold text-white">
                    المسام والتجاعيد واللمعان الطبيعي
                  </div>
                  <ControlSlider
                    label="المسام الطبيعية للجلد"
                    value={config.poreDensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ poreDensity: v })}
                  />
                  <ControlSlider
                    label="تجاعيد وثنيات الجلد"
                    value={config.wrinkleStrength}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ wrinkleStrength: v })}
                  />
                  <ControlSlider
                    label="الخشونة (لامع ↔ مطفي)"
                    value={config.roughness}
                    min={15}
                    max={95}
                    unit="%"
                    onChange={(v) => patchConfig({ roughness: v })}
                  />
                  <ControlSlider
                    label="طبقة الشمع والزيت (Clearcoat)"
                    value={config.waxClearcoat}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => patchConfig({ waxClearcoat: v })}
                  />
                </div>

                {/* Bookbinding Cover Touches */}
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-1.5 text-[10px]">
                  <div className="text-[10.5px] font-bold text-[#f3d19c] mb-0.5">
                    عوامل دعم تجليد الكتب الفاخرة
                  </div>
                  <label className="flex items-center gap-2 text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.bookEmbossFrame}
                      onChange={(e) => patchConfig({ bookEmbossFrame: e.target.checked })}
                      className="accent-[#c89652]"
                    />
                    <span>إطار حفر غائر حول غلاف الكتاب</span>
                  </label>
                  <label className="flex items-center gap-2 text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.bookGoldFoil}
                      onChange={(e) =>
                        patchConfig({
                          bookGoldFoil: e.target.checked,
                          bookEmbossFrame: e.target.checked ? true : config.bookEmbossFrame,
                        })
                      }
                      className="accent-[#c89652]"
                    />
                    <span>تذهيب الزخرفة والإطار (Gold Foil)</span>
                  </label>
                  <label className="flex items-center gap-2 text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.bookStitching}
                      onChange={(e) => patchConfig({ bookStitching: e.target.checked })}
                      className="accent-[#c89652]"
                    />
                    <span>خياطة حواف جلدية (Stitching)</span>
                  </label>
                </div>
              </>
            )}

            {/* ================= TAB 4: EXPORT & SEND TO CANVAS ================= */}
            {subTab === 'export' && (
              <>
                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2">
                  <div className="text-[10.5px] font-bold text-white">
                    إرسال مباشر إلى مساحة العمل (الكانفاس)
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendMapToCanvas('book3d')}
                    className="w-full py-2 px-3 rounded-lg bg-[#c89652] hover:bg-[#d8a662] text-[#111319] text-[10.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>إرسال صورة الكتاب 3D للكانفاس</span>
                  </button>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSendMapToCanvas('albedo')}
                      className="py-1.5 px-1.5 rounded-lg bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3 shrink-0" />
                      <span>اللون</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMapToCanvas('height')}
                      className="py-1.5 px-1.5 rounded-lg bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Mountain className="w-3 h-3 shrink-0" />
                      <span>قمة/قاع</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendMapToCanvas('specular')}
                      className="py-1.5 px-1.5 rounded-lg bg-[#1f2330] hover:bg-[#2a3040] border border-[#32384b] text-[9.5px] font-semibold text-[#fde68a] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Sun className="w-3 h-3 shrink-0" />
                      <span>الضوء</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-[#161922] border border-[#262936] p-2.5 flex flex-col gap-2.5">
                  <div className="text-[10.5px] font-bold text-white">
                    تصدير حزمة خامات 3D (PBR ZIP) لبرامج الثريدي
                  </div>
                  <div className="text-[9.5px] text-[#9ca3af] leading-relaxed">
                    تشمل الحزمة 6 خرائط احترافية جاهزة لـ Blender و Cinema 4D و Unreal:
                    خامة اللون + القمة والقاع (Height) + Normal + Roughness + قناع الشعر + خريطة انعكاس الضوء.
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {([1024, 2048, 4096] as const).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setExportRes(res)}
                        className={`py-1.5 rounded-md text-[10px] font-bold font-mono cursor-pointer border ${
                          exportRes === res
                            ? 'bg-[#2563eb] text-white border-[#60a5fa]'
                            : 'bg-[#1f2330] text-[#cbd5e1] border-[#32384b]'
                        }`}
                      >
                        {res === 1024 ? '1K' : res === 2048 ? '2K' : '4K'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleExportZipPBR}
                    className="w-full py-2 px-3 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {isExporting
                        ? 'جاري تجهيز الخرائط...'
                        : `تحميل حزمة خامات 3D كاملة (${exportRes}px)`}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

const TabPill: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-md text-[9.5px] font-bold transition-colors cursor-pointer ${
      active
        ? 'bg-[#c89652] text-[#111319]'
        : 'text-[#9ca3af] hover:text-white hover:bg-[#1d212e]'
    }`}
  >
    {icon}
    <span className="truncate">{label}</span>
  </button>
);

const ColorChip: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="flex flex-col items-center gap-1 p-1.5 rounded bg-[#1d212e] border border-[#2c3144] cursor-pointer">
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-7 h-7 rounded border border-white/20 bg-transparent cursor-pointer"
    />
    <span className="text-[8.5px] text-[#cbd5e1] text-center leading-tight">{label}</span>
  </label>
);

const ControlSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex flex-col gap-0.5">
    <div className="flex items-center justify-between text-[9.5px]">
      <span className="text-[#cbd5e1]">{label}</span>
      <span className="font-mono text-[9.5px] text-white tabular-nums" dir="ltr">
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
      className="studio-slider"
    />
  </div>
);
