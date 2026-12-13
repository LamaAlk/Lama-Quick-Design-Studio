import React, { useEffect, useRef, useState } from 'react';
import { UITheme } from '../types/editor';
import { downloadStandaloneIndexHtml } from '../utils/standaloneExport';
import {
  ArrowLeftRight,
  BookOpen,
  Circle,
  Code2,
  Columns2,
  Download,
  FilePlus2,
  FolderOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Frame,
  Globe,
  Languages,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  Redo2,
  SlidersHorizontal,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';

interface TopToolbarProps {
  theme: UITheme;
  onChangeTheme: (theme: UITheme) => void;
  lang: 'en' | 'ar';
  onToggleLang: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isLeftPanelOpen?: boolean;
  isRightPanelOpen?: boolean;
  onToggleLeftPanel?: () => void;
  onToggleRightPanel?: () => void;
  pageWidth: number;
  pageHeight: number;
  onResizePage: (width: number, height: number) => void;
  selectedItemBounds: {
    label: string;
    width: number;
    height: number;
    x?: number;
    y?: number;
  } | null;
  onNewPage: () => void;
  onOpenImage: (file: File) => void;
  onUploadImage: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenExportModal: () => void;
  onOpenReadyHtmlModal: () => void;
  onOpenGitHubPublish: () => void;
  isWebHtmlEditorOpen?: boolean;
  onOpenWebHtmlEditor?: () => void;
  showRadialMenus: boolean;
  onToggleRadialMenus: () => void;
  uiFontScale: number;
  onDecreaseFontScale: () => void;
  onIncreaseFontScale: () => void;
  onResetFontScale: () => void;
  uiTextPx: number;
  uiIconPx: number;
  uiBtnH: number;
  uiLineH: number;
  onChangeUiSizing: (
    patch: Partial<{ textPx: number; iconPx: number; btnH: number; lineH: number }>
  ) => void;
  onResetUiSizing: () => void;
  isSplitBrowserOpen: boolean;
  onToggleSplitBrowser: () => void;
  isMaterialForgeOpen: boolean;
  onToggleMaterialForge: () => void;
  isLeather3DOpen: boolean;
  onToggleLeather3D: () => void;
  isColorFiltersOpen: boolean;
  onOpenColorFilters: () => void;
  isGuideOpen: boolean;
  onOpenGuide: () => void;
  libraryCount: number;
  onNotify?: (message: string) => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  theme,
  onChangeTheme,
  lang,
  onToggleLang,
  isFullscreen,
  onToggleFullscreen,
  isLeftPanelOpen = true,
  isRightPanelOpen = true,
  onToggleLeftPanel,
  onToggleRightPanel,
  pageWidth,
  pageHeight,
  onResizePage,
  selectedItemBounds,
  onNewPage,
  onOpenImage,
  onUploadImage,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenExportModal,
  onOpenReadyHtmlModal,
  onOpenGitHubPublish,
  isWebHtmlEditorOpen = false,
  onOpenWebHtmlEditor,
  showRadialMenus,
  onToggleRadialMenus,
  uiFontScale,
  onDecreaseFontScale,
  onIncreaseFontScale,
  onResetFontScale,
  uiTextPx,
  uiIconPx,
  uiBtnH,
  uiLineH,
  onChangeUiSizing,
  onResetUiSizing,
  isSplitBrowserOpen,
  onToggleSplitBrowser,
  isMaterialForgeOpen,
  onToggleMaterialForge,
  isLeather3DOpen,
  onToggleLeather3D,
  isColorFiltersOpen,
  onOpenColorFilters,
  isGuideOpen,
  onOpenGuide,
  libraryCount,
  onNotify,
}) => {
  const openFileInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const sizePopoverRef = useRef<HTMLDivElement | null>(null);
  const uiDensityRef = useRef<HTMLDivElement | null>(null);
  const addonsRef = useRef<HTMLDivElement | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [sizePresetsOpen, setSizePresetsOpen] = useState(false);
  const [uiDensityOpen, setUiDensityOpen] = useState(false);
  const [addonsOpen, setAddonsOpen] = useState(false);
  const [downloadingHtml, setDownloadingHtml] = useState(false);
  const [draftW, setDraftW] = useState<string>(String(Math.round(pageWidth)));
  const [draftH, setDraftH] = useState<string>(String(Math.round(pageHeight)));

  const handleQuickDownloadHtml = async () => {
    if (downloadingHtml) return;
    setDownloadingHtml(true);
    try {
      await downloadStandaloneIndexHtml('index.html');
      onNotify?.('تم تحميل ملف index.html المستقل جاهز للرفع المباشر على GitHub Pages ✓');
    } catch {
      onNotify?.('تعذر تحميل ملف index.html حالياً');
    } finally {
      window.setTimeout(() => setDownloadingHtml(false), 350);
    }
  };

  useEffect(() => {
    setDraftW(String(Math.round(pageWidth)));
    setDraftH(String(Math.round(pageHeight)));
  }, [pageWidth, pageHeight]);

  useEffect(() => {
    if (!fileMenuOpen && !sizePresetsOpen && !uiDensityOpen && !addonsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (fileMenuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
      if (
        sizePresetsOpen &&
        sizePopoverRef.current &&
        !sizePopoverRef.current.contains(e.target as Node)
      ) {
        setSizePresetsOpen(false);
      }
      if (
        uiDensityOpen &&
        uiDensityRef.current &&
        !uiDensityRef.current.contains(e.target as Node)
      ) {
        setUiDensityOpen(false);
      }
      if (addonsOpen && addonsRef.current && !addonsRef.current.contains(e.target as Node)) {
        setAddonsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [fileMenuOpen, sizePresetsOpen, uiDensityOpen, addonsOpen]);

  const commitPageSize = (rawW = draftW, rawH = draftH) => {
    const parsedW = Math.round(Number(rawW));
    const parsedH = Math.round(Number(rawH));
    const clampedW = Number.isFinite(parsedW) && parsedW > 0 ? Math.max(16, Math.min(16384, parsedW)) : Math.round(pageWidth);
    const clampedH = Number.isFinite(parsedH) && parsedH > 0 ? Math.max(16, Math.min(16384, parsedH)) : Math.round(pageHeight);
    setDraftW(String(clampedW));
    setDraftH(String(clampedH));
    if (clampedW !== Math.round(pageWidth) || clampedH !== Math.round(pageHeight)) {
      onResizePage(clampedW, clampedH);
    }
  };

  const PAGE_SIZE_PRESETS = [
    { label: 'ستديو افتراضي', w: 960, h: 620 },
    { label: 'مربع انستقرام (1:1)', w: 1080, h: 1080 },
    { label: 'ستوري / ريلز (9:16)', w: 1080, h: 1920 },
    { label: 'شاشة عرض (16:9)', w: 1920, h: 1080 },
    { label: 'يوتيوب مصغّرة', w: 1280, h: 720 },
    { label: 'بوستر A4 عمودي', w: 1240, h: 1754 },
    { label: 'آيباد برو 12.9 (عمودي)', w: 2048, h: 2732 },
    { label: 'آيباد برو 12.9 (أفقي)', w: 2732, h: 2048 },
    { label: 'آيباد برو 13 M4 (عمودي)', w: 2064, h: 2752 },
    { label: 'آيباد برو 11 (عمودي)', w: 1668, h: 2388 },
    { label: 'آيباد برو 11 (أفقي)', w: 2388, h: 1668 },
    { label: 'آيباد إير 10.9 (عمودي)', w: 1640, h: 2360 },
    { label: 'آيباد 10.2 (عمودي)', w: 1620, h: 2160 },
    { label: 'آيباد ميني (عمودي)', w: 1488, h: 2266 },
    { label: 'شاشة Full HD', w: 1920, h: 1080 },
    { label: 'شاشة 2K', w: 2560, h: 1440 },
    { label: 'صفحة ويب طويلة (لابتوب)', w: 1440, h: 4000 },
    { label: 'صفحة ويب طويلة (شاشة كبيرة)', w: 1920, h: 5400 },
    { label: 'صفحة ويب طويلة (جوال)', w: 390, h: 2400 },
  ];

  const isAr = lang === 'ar';

  return (
    <div className="fixed right-0 top-[40px] bottom-0 w-[50px] flex flex-col z-40 select-none">
      {/* Side Studio Bar (was the top header) */}
      <header data-preserve-size="true" className="flex-1 min-h-0 bg-[var(--studio-topbar)] border-l border-[var(--studio-border)] px-1 flex flex-col items-center justify-start gap-2 text-xs">
        {/* Left: Brand Title */}
        <div
          title="Lama | Quick Design Studio"
          className="w-8 h-8 mt-1 shrink-0 rounded-full bg-[#1F1F1F] text-white flex items-center justify-center text-[13px] font-bold"
        >
          L
        </div>

        {/* إظهار / إخفاء الشريطين */}
        <button
          type="button"
          onClick={() => onToggleRightPanel?.()}
          title={isRightPanelOpen ? 'إخفاء شريط الطبقات' : 'إظهار شريط الطبقات'}
          className="w-9 h-8 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]"
        >
          {isRightPanelOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => onToggleLeftPanel?.()}
          title={isLeftPanelOpen ? 'إخفاء الشريط الأيسر' : 'إظهار الشريط الأيسر'}
          className="w-9 h-8 shrink-0 rounded-lg border flex items-center justify-center transition-colors cursor-pointer bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]"
        >
          {isLeftPanelOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
        </button>

        {/* Center: Editable Page Width × Height + Presets + Selected Element Dimensions */}
        <div
          ref={sizePopoverRef}
          className="relative flex flex-col items-center text-[11px] font-mono tabular-nums shrink-0"
          title={isAr ? 'تحرير عرض وطول الصفحة بالبكسل (اضغط Enter للتطبيق)' : 'Edit page width & height in pixels (press Enter to apply)'}
        >
          <button
            type="button"
            onClick={() => setSizePresetsOpen((v) => !v)}
            title={isAr ? `مقاس الصفحة ${Math.round(pageWidth)}×${Math.round(pageHeight)}` : 'Page size'}
            className={`w-9 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              sizePresetsOpen
                ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
                : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
            }`}
          >
            <Frame className="w-3.5 h-3.5" />
          </button>

          {sizePresetsOpen && (
          <div
            dir="rtl"
            className="absolute right-full top-0 mr-2 w-64 max-h-[85vh] overflow-y-auto rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-xl p-2 flex flex-col gap-2 text-[11px] text-[var(--studio-text)] z-50"
          >

          <div
            dir="ltr"
            className="flex flex-wrap items-center gap-1 bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md px-1.5 py-0.5"
          >
            <input
              type="number"
              min={64}
              max={8192}
              step={10}
              aria-label={isAr ? 'عرض الصفحة' : 'Page Width'}
              value={draftW}
              onChange={(e) => setDraftW(e.target.value)}
              onBlur={() => commitPageSize()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                  commitPageSize();
                } else if (e.key === 'Escape') {
                  setDraftW(String(Math.round(pageWidth)));
                  e.currentTarget.blur();
                }
              }}
              className="w-12 bg-transparent text-center font-semibold text-[11px] text-[var(--studio-text)] focus:outline-none focus:bg-[var(--studio-input)] rounded px-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[var(--studio-text-muted)] text-[10px]">×</span>
            <input
              type="number"
              min={64}
              max={8192}
              step={10}
              aria-label={isAr ? 'طول الصفحة' : 'Page Height'}
              value={draftH}
              onChange={(e) => setDraftH(e.target.value)}
              onBlur={() => commitPageSize()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                  commitPageSize();
                } else if (e.key === 'Escape') {
                  setDraftH(String(Math.round(pageHeight)));
                  e.currentTarget.blur();
                }
              }}
              className="w-12 bg-transparent text-center font-semibold text-[11px] text-[var(--studio-text)] focus:outline-none focus:bg-[var(--studio-input)] rounded px-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-[9.5px] text-[var(--studio-text-muted)]">px</span>

            <button
              type="button"
              onClick={() => onResizePage(Math.round(pageHeight), Math.round(pageWidth))}
              title={isAr ? 'تبديل العرض والطول (أفقي ↔ عمودي)' : 'Swap Width & Height'}
              className="p-0.5 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3" />
            </button>

          </div>

          {(
            <div className="py-1">
              <div className="px-2.5 py-1 text-[10px] font-bold text-[var(--studio-text-muted)] border-b border-[var(--studio-border-subtle)]">
                مقاسات جاهزة للصفحة
              </div>
              {PAGE_SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onResizePage(preset.w, preset.h);
                    setSizePresetsOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 hover:bg-[var(--studio-surface-hover)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="font-medium truncate">{preset.label}</span>
                  <span className="font-mono text-[10px] text-[var(--studio-text-muted)]" dir="ltr">
                    {preset.w}×{preset.h}
                  </span>
                </button>
              ))}
            </div>
          )}

          {selectedItemBounds && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[var(--studio-text-muted)]">
                {selectedItemBounds.label}
              </span>
              <span className="font-semibold text-[var(--studio-accent-text)]">
                {selectedItemBounds.width.toFixed(1)}×{selectedItemBounds.height.toFixed(1)}px
              </span>
            </div>
          )}
          </div>
          )}
        </div>

        {/* Tools: Undo, Redo & Rounded Dark "File" Pill Dropdown */}
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={isAr ? 'تراجع (Ctrl + Z)' : 'Undo (Ctrl + Z)'}
            className="p-1.5 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-30 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={isAr ? 'إعادة (Ctrl + Y)' : 'Redo (Ctrl + Y)'}
            className="p-1.5 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] disabled:opacity-30 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <input
            ref={openFileInputRef}
            type="file"
            accept="image/*,.svg"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onOpenImage(f);
              e.target.value = '';
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.svg"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadImage(f);
              e.target.value = '';
            }}
          />

          {/* Unified "إضافات" Dropdown (Material Maker, 3D Leather Books, Color Filters) in App Theme Colors */}
          <div ref={addonsRef} className="relative">
            <button
              type="button"
              onClick={() => setAddonsOpen((v) => !v)}
              title="قائمة الإضافات: صانع المتيريال · خامات 3D للكتب · فلاتر وألوان"
              aria-expanded={addonsOpen}
              className={`relative w-9 h-8 rounded-lg border font-semibold transition-colors flex items-center justify-center gap-1 shadow-sm whitespace-nowrap cursor-pointer ${
                addonsOpen || isMaterialForgeOpen || isLeather3DOpen || isColorFiltersOpen
                  ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
                  : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
              }`}
            >
              <Layers className="w-3 h-3 shrink-0" />
            </button>

            {addonsOpen && (
              <div
                dir="rtl"
                data-preserve-size="true"
                className="absolute right-full top-0 mr-2 w-56 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-xl py-1 text-[11px] leading-[16px] text-[var(--studio-text)] z-50"
              >
                <MenuItem
                  icon={<Layers className="w-3.5 h-3.5" />}
                  label="صانع المتيريال والخامات"
                  badge={isMaterialForgeOpen ? 'مفتوح' : undefined}
                  onClick={() => {
                    onToggleMaterialForge();
                    setAddonsOpen(false);
                  }}
                />
                <MenuItem
                  icon={<BookOpen className="w-3.5 h-3.5" />}
                  label="خامات 3D للكتب (جلد)"
                  badge={isLeather3DOpen ? 'مفتوح' : undefined}
                  onClick={() => {
                    onToggleLeather3D();
                    setAddonsOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Palette className="w-3.5 h-3.5" />}
                  label="فلاتر وألوان الصورة"
                  badge={isColorFiltersOpen ? 'مفتوح' : undefined}
                  onClick={() => {
                    onOpenColorFilters();
                    setAddonsOpen(false);
                  }}
                />
                {onOpenWebHtmlEditor && (
                  <MenuItem
                    icon={<Code2 className="w-3.5 h-3.5" />}
                    label="محرر صفحات الويب HTML و GitHub"
                    badge={isWebHtmlEditorOpen ? 'مفتوح' : 'إطلاق'}
                    onClick={() => {
                      onOpenWebHtmlEditor();
                      setAddonsOpen(false);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Direct Web HTML & GitHub Live Editor Button */}
          {onOpenWebHtmlEditor && (
            <button
              type="button"
              onClick={onOpenWebHtmlEditor}
              title={
                isAr
                  ? 'تحرير صفحات الويب HTML أو من GitHub ورفع التعديل بزر حفظ وإطلاق'
                  : 'Edit Web HTML or GitHub pages and Save & Launch'
              }
              className={`relative w-9 h-8 rounded-lg border font-semibold transition-colors flex items-center justify-center gap-1 shadow-sm whitespace-nowrap cursor-pointer ${
                isWebHtmlEditorOpen
                  ? 'bg-[#0084ff] text-white border-[#0084ff]'
                  : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
              }`}
            >
              <Code2 className="w-3 h-3 shrink-0" />
            </button>
          )}

          {/* Direct 1-Click Standalone index.html Download (App Theme Colors) */}
          <button
            type="button"
            onClick={handleQuickDownloadHtml}
            disabled={downloadingHtml}
            title="تحميل ملف index.html عادي مستقل جاهز للرفع المباشر على GitHub Pages"
            className="relative w-9 h-8 rounded-lg border font-semibold transition-colors flex items-center justify-center gap-1 shadow-sm whitespace-nowrap cursor-pointer bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)] disabled:opacity-60"
          >
            {downloadingHtml ? (
              <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
            ) : (
              <Download className="w-3 h-3 shrink-0" />
            )}
          </button>

          {/* Split-Screen Pinterest / Explore / Smart Library Button right next to File */}
          <button
            type="button"
            onClick={onToggleSplitBrowser}
            title={
              isSplitBrowserOpen
                ? isAr
                  ? 'إغلاق متصفح باينترست واكسبلور'
                  : 'Close Pinterest & Explore Split Pane'
                : isAr
                ? 'فتح باينترست واكسبلور والمكتبة الذكية'
                : 'Open Pinterest, Explore & Smart Library'
            }
            aria-pressed={isSplitBrowserOpen}
            className={`relative w-9 h-8 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1 shadow-sm ${
              isSplitBrowserOpen
                ? 'bg-[#1F1F1F] border-[#c8a96a] text-[#f5e1b5]'
                : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            {libraryCount > 0 && (
              <span className="absolute -top-1 -left-1 px-1 rounded-full bg-[#c8a96a] text-[#18191c] text-[9px] font-mono font-bold leading-tight">
                {libraryCount}
              </span>
            )}
          </button>

          {/* Fullscreen Lock / Constrain Button right next to File */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={
              isFullscreen
                ? isAr
                  ? 'إلغاء التقييد في وضع ملء الشاشة'
                  : 'Unlock Fullscreen Mode'
                : isAr
                ? 'التقييد في وضع ملء الشاشة'
                : 'Lock in Fullscreen Mode'
            }
            aria-pressed={isFullscreen}
            className={`relative w-9 h-8 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1 shadow-sm ${
              isFullscreen
                ? 'bg-[#1F1F1F] border-[#c8a96a] text-[#f5e1b5]'
                : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <Lock className="w-2.5 h-2.5 opacity-80" />
          </button>

          {/* UI Density & Sizing Control Popover (Text / Icons / Buttons / Lines — exempting Keyboard) */}
          <div ref={uiDensityRef} className="relative">
            <button
              type="button"
              onClick={() => setUiDensityOpen((v) => !v)}
              title="التحكم بحجم النص وارتفاع الأيقونات والأزرار والأسطر (عدا أزرار الكيبورد)"
              aria-pressed={uiDensityOpen}
              className={`relative w-9 h-8 rounded-lg border font-semibold transition-colors flex items-center justify-center gap-1 shadow-sm whitespace-nowrap cursor-pointer ${
                uiDensityOpen
                  ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
                  : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3 shrink-0" />
            </button>

            {uiDensityOpen && (
              <div
                dir="rtl"
                data-preserve-size="true"
                className="absolute right-full top-0 mr-2 w-64 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-2xl p-3 text-[11px] leading-[15px] text-[var(--studio-text)] z-50 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between border-b border-[var(--studio-border-subtle)] pb-1.5">
                  <span className="font-bold text-[11px]">مقاسات الواجهة (عدا الكيبورد)</span>
                  <button
                    type="button"
                    onClick={onResetUiSizing}
                    className="px-2 py-0.5 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-semibold cursor-pointer"
                  >
                    افتراضي 10/12
                  </button>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="flex items-center justify-between text-[10.5px]">
                    <span>حجم النص</span>
                    <span className="font-mono font-bold text-[#c8a96a]">{uiTextPx}px</span>
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={18}
                    step={1}
                    value={uiTextPx}
                    onChange={(e) => onChangeUiSizing({ textPx: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="flex items-center justify-between text-[10.5px]">
                    <span>ارتفاع الأيقونات</span>
                    <span className="font-mono font-bold text-[#c8a96a]">{uiIconPx}px</span>
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={22}
                    step={1}
                    value={uiIconPx}
                    onChange={(e) => onChangeUiSizing({ iconPx: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="flex items-center justify-between text-[10.5px]">
                    <span>ارتفاع الأزرار</span>
                    <span className="font-mono font-bold text-[#c8a96a]">{uiBtnH}px</span>
                  </span>
                  <input
                    type="range"
                    min={12}
                    max={36}
                    step={1}
                    value={uiBtnH}
                    onChange={(e) => onChangeUiSizing({ btnH: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="flex items-center justify-between text-[10.5px]">
                    <span>ارتفاع الأسطر</span>
                    <span className="font-mono font-bold text-[#c8a96a]">{uiLineH}px</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={28}
                    step={1}
                    value={uiLineH}
                    onChange={(e) => onChangeUiSizing({ lineH: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--studio-border-subtle)]">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeUiSizing({ textPx: 10, iconPx: 10, btnH: 12, lineH: 12 })
                    }
                    className="px-2 py-1 rounded-md bg-[#1F1F1F] text-white hover:bg-[#333333] text-[10px] font-bold cursor-pointer"
                  >
                    مضغوط (10 / 12)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeUiSizing({ textPx: 12, iconPx: 14, btnH: 26, lineH: 18 })
                    }
                    className="px-2 py-1 rounded-md bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] font-bold cursor-pointer"
                  >
                    مريح (12 / 26)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* "! ()" Categorized Instructions Center Button */}
          <button
            type="button"
            onClick={onOpenGuide}
            title={
              isAr
                ? 'دليل التعليمات حسب الاختصاص ! ()'
                : 'Categorized Instructions Guide ! ()'
            }
            aria-label={isAr ? 'دليل التعليمات حسب الاختصاص' : 'Instructions Guide'}
            aria-pressed={isGuideOpen}
            className={`relative w-9 h-8 rounded-lg border font-bold transition-colors flex items-center justify-center shadow-sm cursor-pointer whitespace-nowrap ${
              isGuideOpen
                ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
            }`}
          >
            !
          </button>

          {/* File Dropdown Pill */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setFileMenuOpen((v) => !v)}
              className="relative w-9 h-8 rounded-lg bg-[#1F1F1F] hover:bg-[#333333] text-white text-xs font-medium tracking-wide transition-colors flex items-center justify-center shadow-sm"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>

            {fileMenuOpen && (
              <div className="absolute right-full top-0 mr-2 w-56 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-xl py-1.5 text-[12px] text-[var(--studio-text)] z-50">
                <MenuItem
                  icon={<FilePlus2 className="w-3.5 h-3.5" />}
                  label={isAr ? 'جديد (New)' : 'New'}
                  onClick={() => {
                    onNewPage();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<FolderOpen className="w-3.5 h-3.5" />}
                  label={isAr ? 'فتح بحجمها الأصلي (Open)' : 'Open (New Page)'}
                  onClick={() => {
                    openFileInputRef.current?.click();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Upload className="w-3.5 h-3.5" />}
                  label={isAr ? 'استيراد للصفحة (Import)' : 'Import to Page'}
                  onClick={() => {
                    fileInputRef.current?.click();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={
                    theme === '1' ? (
                      <Moon className="w-3.5 h-3.5" />
                    ) : (
                      <Sun className="w-3.5 h-3.5" />
                    )
                  }
                  label={
                    isAr
                      ? theme === '1'
                        ? 'الوضع الداكن / الفاتح'
                        : 'الوضع الفاتح / الداكن'
                      : 'Light Mode / Dark Mode'
                  }
                  badge={theme === '1' ? 'Light' : 'Dark'}
                  onClick={() => {
                    onChangeTheme(theme === '1' ? '2' : '1');
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Languages className="w-3.5 h-3.5" />}
                  label="ع / E"
                  badge={isAr ? 'عربي' : 'EN'}
                  onClick={() => {
                    onToggleLang();
                    setFileMenuOpen(false);
                  }}
                />

                {/* Global App Font Size Controls: Small A (shrink) / Percentage / Large A (enlarge) */}
                <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[var(--studio-text-muted)] truncate">
                    {isAr ? 'حجم خط البرنامج' : 'App Font Size'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={onDecreaseFontScale}
                      title={isAr ? 'تصغير حجم خط البرنامج بالكامل' : 'Decrease entire app font size'}
                      className="w-7 h-7 rounded-md bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] font-bold flex items-center justify-center transition-colors leading-none"
                      style={{ fontSize: '11px' }}
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onClick={onResetFontScale}
                      title={isAr ? 'إعادة حجم الخط إلى 100%' : 'Reset font size to 100%'}
                      className="px-1.5 h-7 rounded-md hover:bg-[var(--studio-surface-hover)] font-mono text-[10px] text-[var(--studio-text-muted)] tabular-nums"
                    >
                      {Math.round(uiFontScale * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={onIncreaseFontScale}
                      title={isAr ? 'تكبير حجم خط البرنامج بالكامل' : 'Increase entire app font size'}
                      className="w-7 h-7 rounded-md bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] font-bold flex items-center justify-center transition-colors leading-none"
                      style={{ fontSize: '17px' }}
                    >
                      A
                    </button>
                  </div>
                </div>

                <div className="my-1 h-px bg-[var(--studio-border-subtle)]" />

                <MenuItem
                  icon={<Circle className="w-3.5 h-3.5" />}
                  label={isAr ? 'إظهار / إخفاء الدوائر' : 'Toggle Radial Wheels'}
                  badge={showRadialMenus ? 'ON' : 'OFF'}
                  onClick={() => {
                    onToggleRadialMenus();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={
                    isFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )
                  }
                  label={
                    isFullscreen
                      ? isAr
                        ? 'إنهاء ملء الشاشة'
                        : 'Exit Fullscreen'
                      : isAr
                      ? 'ملء الشاشة'
                      : 'Fullscreen'
                  }
                  onClick={() => {
                    onToggleFullscreen();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Code2 className="w-3.5 h-3.5" />}
                  label={isAr ? 'استخراج كود HTML جاهز...' : 'Export Ready HTML Code...'}
                  badge="HTML"
                  onClick={() => {
                    onOpenReadyHtmlModal();
                    setFileMenuOpen(false);
                  }}
                />
                {onOpenWebHtmlEditor && (
                  <MenuItem
                    icon={<Code2 className="w-3.5 h-3.5" />}
                    label={
                      isAr
                        ? 'محرر صفحات الويب HTML و GitHub (حفظ وإطلاق)...'
                        : 'Edit Web HTML / GitHub (Save & Launch)...'
                    }
                    badge="EDIT"
                    onClick={() => {
                      onOpenWebHtmlEditor();
                      setFileMenuOpen(false);
                    }}
                  />
                )}
                <MenuItem
                  icon={<Globe className="w-3.5 h-3.5" />}
                  label={isAr ? 'نشر على GitHub Pages...' : 'Publish to GitHub Pages...'}
                  badge="PAGES"
                  onClick={() => {
                    onOpenGitHubPublish();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Download className="w-3.5 h-3.5" />}
                  label={isAr ? 'تصدير الصورة (PNG)...' : 'Export Image (PNG)...'}
                  onClick={() => {
                    onOpenExportModal();
                    setFileMenuOpen(false);
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </header>
    </div>
  );
};

const MenuItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  badge?: string;
  onClick: () => void;
}> = ({ icon, label, badge, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full px-3 py-1.5 text-left hover:bg-[var(--studio-surface-hover)] flex items-center justify-between gap-2 transition-colors"
  >
    <span className="flex items-center gap-2 truncate">
      <span className="text-[var(--studio-text-muted)] shrink-0">{icon}</span>
      <span className="font-medium truncate">{label}</span>
    </span>
    {badge && (
      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--studio-accent-soft)] text-[var(--studio-text-muted)] shrink-0">
        {badge}
      </span>
    )}
  </button>
);
