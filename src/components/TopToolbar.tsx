import React, { useEffect, useRef, useState } from 'react';
import { UITheme } from '../types/editor';
import {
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
  selectedItemBounds: {
    label: string;
    width: number;
    height: number;
    x?: number;
    y?: number;
  } | null;
  onNewPage: () => void;
  onUploadImage: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenExportModal: () => void;
  onOpenReadyHtmlModal: () => void;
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
  selectedItemBounds,
  onNewPage,
  onUploadImage,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenExportModal,
  onOpenReadyHtmlModal,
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
  isGuideOpen,
  onOpenGuide,
  libraryCount,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  useEffect(() => {
    if (!fileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setFileMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [fileMenuOpen]);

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

        {/* Center: Live Page & Selected Element Pixel Dimensions */}
        <div
          className="hidden sm:flex items-center gap-2 px-2.5 py-0.5 text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0"
          title="Page dimensions & selected layer/selection dimensions in pixels"
        >
          <span className="text-[var(--studio-text-muted)]">
            {isAr ? 'الصفحة' : 'Page'}
          </span>
          <span className="font-semibold text-[var(--studio-text)]">
            {Math.round(pageWidth)}×{Math.round(pageHeight)}px
          </span>
          {selectedItemBounds && (
            <>
              <span className="text-[var(--studio-border)]">·</span>
              <span className="text-[var(--studio-text-muted)]">
                {selectedItemBounds.label}
              </span>
              <span className="font-semibold text-[var(--studio-accent-text)]">
                {selectedItemBounds.width.toFixed(1)}×{selectedItemBounds.height.toFixed(1)}px
              </span>
            </>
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
                  label={isAr ? 'فتح (Open)' : 'Open'}
                  onClick={() => {
                    fileInputRef.current?.click();
                    setFileMenuOpen(false);
                  }}
                />
                <MenuItem
                  icon={<Upload className="w-3.5 h-3.5" />}
                  label={isAr ? 'استيراد (Import)' : 'Import'}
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
