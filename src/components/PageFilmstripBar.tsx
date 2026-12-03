import React, { useEffect, useRef } from 'react';
import { EditorPage } from '../types/editor';
import { renderComposite } from '../utils/canvasOps';
import { BookOpen, Copy, Plus, X } from 'lucide-react';

interface PageFilmstripBarProps {
  pages: EditorPage[];
  pageIndex: number;
  revision: number;
  onSelectPage: (idx: number) => void;
  onAddPage: () => void;
  onDuplicatePage: (idx: number) => void;
  onDeletePage: (idx: number) => void;
  onOpenBlurGuide?: () => void;
}

export const PageFilmstripBar: React.FC<PageFilmstripBarProps> = ({
  pages,
  pageIndex,
  revision,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onOpenBlurGuide,
}) => {
  return (
    <div className="shrink-0 bg-[var(--studio-panel-alt)] border-t border-[var(--studio-border)] px-3 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
      {pages.map((page, idx) => (
        <PageThumbCard
          key={page.id}
          page={page}
          index={idx}
          isActive={idx === pageIndex}
          canDelete={pages.length > 1}
          revision={idx === pageIndex ? revision : 0}
          onSelect={() => onSelectPage(idx)}
          onDuplicate={() => onDuplicatePage(idx)}
          onDelete={() => onDeletePage(idx)}
        />
      ))}

      {/* Add Page Square Button */}
      <button
        type="button"
        onClick={onAddPage}
        title="Add New Page (or press Ctrl + ArrowRight on last page)"
        className="w-16 h-12 shrink-0 rounded-md border border-dashed border-[var(--studio-border)] hover:border-[var(--studio-accent)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text-muted)] hover:text-[var(--studio-accent-text)] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span className="text-[9px] font-medium">Page</span>
      </button>

      {onOpenBlurGuide && (
        <button
          type="button"
          onClick={onOpenBlurGuide}
          title="شرح خطوة بخطوة: كيف تصمم خلفية وفوقها نوافذ بلر داخل التطبيق"
          className="h-12 px-2.5 shrink-0 rounded-md border border-[#c8a96a]/45 bg-[#1F1F1F] hover:bg-[#2a2a2e] text-[#f5e1b5] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="text-[9px] font-bold whitespace-nowrap">كيف تسوي بلر؟</span>
        </button>
      )}
    </div>
  );
};

const PageThumbCard: React.FC<{
  page: EditorPage;
  index: number;
  isActive: boolean;
  canDelete: boolean;
  revision: number;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}> = ({
  page,
  index,
  isActive,
  canDelete,
  revision,
  onSelect,
  onDuplicate,
  onDelete,
}) => {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = thumbRef.current;
    if (!c) return;
    const temp = document.createElement('canvas');
    temp.width = page.width;
    temp.height = page.height;
    renderComposite(temp, page.layers, page.width, page.height);
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(temp, 0, 0, c.width, c.height);
    }
  }, [page, revision]);

  return (
    <div
      onClick={onSelect}
      title={`${index + 1}. ${page.name} (${page.width}×${page.height})`}
      className={`group relative w-24 h-12 shrink-0 rounded-md overflow-hidden border-2 cursor-pointer transition-all ${
        isActive
          ? 'border-[var(--studio-accent)] shadow-sm scale-[1.02]'
          : 'border-[var(--studio-border)] hover:border-[var(--studio-text-muted)]'
      }`}
    >
      <div className="w-full h-full checkerboard-sm">
        <canvas ref={thumbRef} width={96} height={48} className="w-full h-full object-cover" />
      </div>

      {/* Bottom caption scrim */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-1.5 py-0.5 flex items-center justify-between gap-1 text-[8.5px] text-white">
        <span className="font-mono font-bold shrink-0">{index + 1}</span>
        <span className="truncate font-medium opacity-95" dir="rtl">
          {page.name}
        </span>
      </div>

      {/* Quick Hover Controls */}
      <div className="absolute top-0.5 right-0.5 hidden group-hover:flex items-center gap-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          title="Duplicate Page"
          className="w-4 h-4 rounded bg-black/70 text-white flex items-center justify-center hover:bg-[var(--studio-accent)]"
        >
          <Copy className="w-2.5 h-2.5" />
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete Page"
            className="w-4 h-4 rounded bg-black/70 text-white flex items-center justify-center hover:bg-rose-600"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    </div>
  );
};
