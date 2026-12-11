import React, { useEffect, useRef } from 'react';
import { EditorPage } from '../types/editor';
import { renderComposite } from '../utils/canvasOps';
import { Copy, Plus, X } from 'lucide-react';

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
    <div className="shrink-0 bg-[var(--studio-panel-alt)] border-t border-[var(--studio-border)] px-2 py-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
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
        title="Add New Page"
        className="w-12 h-10 shrink-0 rounded-md border border-dashed border-[var(--studio-border)] hover:border-[var(--studio-accent)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text-muted)] hover:text-[var(--studio-accent-text)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
      {onOpenBlurGuide ? null : null}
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
      className={`group relative w-20 h-10 shrink-0 rounded-md overflow-hidden border-2 cursor-pointer transition-all ${
        isActive
          ? 'border-[var(--studio-accent)] shadow-sm scale-[1.02]'
          : 'border-[var(--studio-border)] hover:border-[var(--studio-text-muted)]'
      }`}
    >
      <div className="w-full h-full checkerboard-sm">
        <canvas ref={thumbRef} width={96} height={48} className="w-full h-full object-cover" />
      </div>

      {/* Minimal page number badge only — zero text names */}
      <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-white font-mono font-bold leading-tight pointer-events-none">
        {index + 1}
      </span>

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
