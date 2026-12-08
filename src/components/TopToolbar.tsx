import React, { useEffect, useRef, useState } from 'react';
import { UITheme } from '../types/editor';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  Circle,
  Code2,
  Columns2,
  Download,
  FilePlus2,
  FolderOpen,
  Globe,
  Languages,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  Redo2,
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
  showRadialMenus: boolean;
  onToggleRadialMenus: () => void;
  uiFontScale: number;
  onDecreaseFontScale: () => void;
  onIncreaseFontScale: () => void;
  onResetFontScale: () => void;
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
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  theme,
  onChangeTheme,
  lang,
  onToggleLang,
  isFullscreen,
  onToggleFullscreen,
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
  showRadialMenus,
  onToggleRadialMenus,
  uiFontScale,
  onDecreaseFontScale,
  onIncreaseFontScale,
  onResetFontScale,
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
}) => {
  const openFileInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const sizePopoverRef = useRef<HTMLDivElement | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [sizePresetsOpen, setSizePresetsOpen] = useState(false);
  const [draftW, setDraftW] = useState<string>(String(Math.round(pageWidth)));
  const [draftH, setDraftH] = useState<string>(String(Math.round(pageHeight)));

  useEffect(() => {
    setDraftW(String(Math.round(pageWidth)));
    setDraftH(String(Math.round(pageHeight)));
  }, [pageWidth, pageHeight]);

  useEffect(() => {
    if (!fileMenuOpen && !sizePresetsOpen) return;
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
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [fileMenuOpen, sizePresetsOpen]);

  const commitPageSize = (rawW = draftW, rawH = draftH) => {
    const parsedW = Math.round(Number(rawW));
    const parsedH = Math.round(Number(rawH));
    const clampedW = Number.isFinite(parsedW) && parsedW > 0 ? Math.max(64, Math.min(8192, parsedW)) : Math.round(pageWidth);
    const clampedH = Number.isFinite(parsedH) && parsedH > 0 ? Math.max(64, Math.min(8192, parsedH)) : Math.round(pageHeight);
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
  ];

  const isAr = lang === 'ar';

  return (
    <div className="flex flex-col shrink-0 z-30 select-none">
      {/* Single Minimal Studio Header Bar matching mockup */}
      <header className="h-10 bg-[var(--studio-topbar)] border-b border-[var(--studio-border)] px-3 md:px-4 flex items-center justify-between gap-2 text-xs">
        {/* Left: Brand Title */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-1.5 font-semibold tracking-tight text-[var(--studio-text)] whitespace-nowrap">
            <span className="text-[13px] font-bold">Lama</span>
            <span className="text-[var(--studio-border)] font-normal">|</span>
            <span className="text-[12px] font-medium text-[var(--studio-text-muted)]">
              Quick Design Studio
            </span>
          </div>
        </div>

        {/* Center: Editable Page Width × Height + Presets + Selected Element Dimensions */}
        <div
          ref={sizePopoverRef}
          className="relative flex items-center gap-1.5 px-1.5 py-0.5 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0"
          title={isAr ? 'تحرير عرض وطول الصفحة بالبكسل (اضغط Enter للتطبيق)' : 'Edit page width & height in pixels (press Enter to apply)'}
        >
          <span className="hidden md:inline text-[var(--studio-text-muted)] text-[10.5px]">
            {isAr ? 'الصفحة' : 'Page'}
          </span>

          <div
            dir="ltr"
            className="flex items-center gap-1 bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md px-1.5 py-0.5"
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

            <button
              type="button"
              onClick={() => setSizePresetsOpen((v) => !v)}
              title={isAr ? 'مقاسات صفحات جاهزة' : 'Page Size Presets'}
              className="p-0.5 rounded text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          {sizePresetsOpen && (
            <div
              dir="rtl"
              className="absolute top-full right-0 mt-1.5 w-52 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-xl py-1 text-[11px] text-[var(--studio-text)] z-50"
            >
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
            <div className="hidden lg:flex items-center gap-1.5">
              <span className="text-[var(--studio-border)]">·</span>
              <span className="text-[var(--studio-text-muted)]">
                {selectedItemBounds.label}
              </span>
              <span className="font-semibold text-[var(--studio-accent-text)]">
                {selectedItemBounds.width.toFixed(1)}×{selectedItemBounds.height.toFixed(1)}px
              </span>
            </div>
          )}
        </div>

        {/* Right: Undo, Redo & Rounded Dark "File" Pill Dropdown */}
        <div className="flex items-center gap-1.5 shrink-0">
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

          {/* Direct Image Color Filters, Grading & Color Replacement Button */}
          <button
            type="button"
            onClick={onOpenColorFilters}
            title="فلاتر تغيير ألوان الصورة وأدوات تحرير واستبدال الألوان"
            aria-pressed={isColorFiltersOpen}
            className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer ${
              isColorFiltersOpen
                ? 'bg-[#2563eb] text-white border-[#60a5fa]'
                : 'bg-[#18181B] hover:bg-[#27272A] border-[#3F3F46] text-[#F4F4F5]'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>فلاتر وألوان</span>
          </button>

          {/* Dedicated 3D Animal Leather Bookbinding Material Studio Tab */}
          <button
            type="button"
            onClick={onToggleLeather3D}
            title={
              isLeather3DOpen
                ? 'إغلاق تبويب خامات 3D (جلد الحيوانات للكتب)'
                : 'فتح تبويب خامات 3D (خامة اللون + القمة والقاع + الشعر للكتب)'
            }
            aria-pressed={isLeather3DOpen}
            className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer ${
              isLeather3DOpen
                ? 'bg-[#c8a96a] text-[#14110b] border-[#f0d8a8]'
                : 'bg-[#18181B] hover:bg-[#27272A] border-[#c8a96a]/55 text-[#f0d8a8]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>خامات 3D للكتب</span>
          </button>

          {/* Direct Standalone Material Maker (صانع المتيريال / مولد الخامات) Button */}
          <button
            type="button"
            onClick={onToggleMaterialForge}
            title={
              isMaterialForgeOpen
                ? 'إغلاق صانع المتيريال (مولد الخامات المستقل)'
                : 'فتح صانع المتيريال المستقل (مولد الخامات PBR)'
            }
            aria-pressed={isMaterialForgeOpen}
            className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap ${
              isMaterialForgeOpen
                ? 'bg-white text-[#0B0B0C] border-white'
                : 'bg-[#18181B] hover:bg-[#27272A] border-[#3F3F46] text-[#F4F4F5]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>صانع المتيريال</span>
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
            className={`h-7 px-2.5 rounded-full border text-xs font-medium transition-colors flex items-center justify-center gap-1 shadow-sm ${
              isSplitBrowserOpen
                ? 'bg-[#1F1F1F] border-[#c8a96a] text-[#f5e1b5]'
                : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text)]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <Globe className="w-3 h-3 opacity-85" />
            {libraryCount > 0 && (
              <span className="px-1 rounded-full bg-[#c8a96a] text-[#18191c] text-[9px] font-mono font-bold leading-tight">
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
            className={`h-7 px-2.5 rounded-full border text-xs font-medium transition-colors flex items-center justify-center gap-1 shadow-sm ${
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

          {/* Exclamation Mark (!) Guide Button right next to File */}
          <button
            type="button"
            onClick={onOpenGuide}
            title={
              isAr
                ? 'دليل الأدوات الدائرية ولوحة المفاتيح والاختصارات (!)'
                : 'Circular Tools & Keyboard Shortcuts Guide (!)'
            }
            aria-label={isAr ? 'دليل الأدوات والاختصارات' : 'Circular Tools & Keyboard Guide'}
            aria-pressed={isGuideOpen}
            className={`w-7 h-7 rounded-full border text-[13px] font-black transition-colors flex items-center justify-center shadow-sm cursor-pointer ${
              isGuideOpen
                ? 'bg-[#1F1F1F] border-[#c8a96a] text-[#f5e1b5]'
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
              className="h-7 px-4 rounded-full bg-[#1F1F1F] hover:bg-[#333333] text-white text-xs font-medium tracking-wide transition-colors flex items-center justify-center shadow-sm"
            >
              {isAr ? 'ملف' : 'File'}
            </button>

            {fileMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-[var(--studio-surface)] border border-[var(--studio-border)] shadow-xl py-1.5 text-[12px] text-[var(--studio-text)] z-50">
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
