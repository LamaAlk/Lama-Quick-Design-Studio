import React, { useMemo, useRef, useState } from 'react';
import {
  buildShapeSvgMarkup,
  resolveShapePaths,
  VECTOR_SHAPE_CATEGORIES,
  VECTOR_SHAPES_LIBRARY,
  VectorShapeCategory,
  VectorShapeItem,
} from '../utils/vectorShapesLibrary';
import { Check, Copy, FileUp, Layers, RotateCw, Search, Shapes, Sparkles, Trash2 } from 'lucide-react';
import { USER_MAP_SHAPES } from '../utils/userMapShapes';
import {
  extractSvgShapesFromText,
  loadImportedShapes,
  saveImportedShapes,
} from '../utils/svgBulkImport';

interface VectorShapesPanelProps {
  activeColorHex: string;
  onInsertVectorShape: (
    item: VectorShapeItem,
    options: {
      style: 'fill' | 'stroke' | 'both';
      size: number;
      strokeWidth: number;
      color: string;
      rotationDeg?: number;
      cornerRoundness?: number;
    }
  ) => void;
  onInsertShapeAsBlurWindow: (item: VectorShapeItem, size: number) => void;
}

export const VectorShapesPanel: React.FC<VectorShapesPanelProps> = ({
  activeColorHex,
  onInsertVectorShape,
  onInsertShapeAsBlurWindow,
}) => {
  const [category, setCategory] = useState<VectorShapeCategory>('all');
  const [query, setQuery] = useState('');
  const [insertMode, setInsertMode] = useState<'vector' | 'blur-fx'>('vector');
  const [drawStyle, setDrawStyle] = useState<'fill' | 'stroke' | 'both'>('fill');
  const [size, setSize] = useState<number>(220);
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [cornerRoundness, setCornerRoundness] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [imported, setImported] = useState<VectorShapeItem[]>(() => loadImportedShapes());
  const [splitElements, setSplitElements] = useState<boolean>(false);
  const [importNote, setImportNote] = useState<string>('');
  const bulkInputRef = useRef<HTMLInputElement | null>(null);

  const handleBulkFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const found: VectorShapeItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        found.push(...extractSvgShapesFromText(text, file.name, splitElements));
      } catch {
        /* skip unreadable */
      }
    }
    const next = [...imported, ...found];
    setImported(next);
    saveImportedShapes(next);
    setImportNote(found.length ? `أُضيف ${found.length} شكل` : 'لا توجد أشكال SVG في الملف');
    if (found.length) setCategory('imported');
    window.setTimeout(() => setImportNote(''), 2600);
  };

  const handleClearImported = () => {
    setImported([]);
    saveImportedShapes([]);
  };

  const allShapes = useMemo(
    () => [...VECTOR_SHAPES_LIBRARY, ...USER_MAP_SHAPES, ...imported],
    [imported]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allShapes.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.arName.toLowerCase().includes(q) ||
        item.enName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [allShapes, category, query]);

  const handleCopySvg = (item: VectorShapeItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const svg = buildShapeSvgMarkup(
      item,
      activeColorHex,
      drawStyle,
      strokeWidth,
      size,
      rotationDeg,
      cornerRoundness
    );
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(svg).catch(() => {});
    }
    setCopiedId(item.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev));
    }, 1400);
  };

  return (
    <div dir="rtl" className="p-2 flex flex-col gap-2 text-[var(--studio-text)] select-none">
      {/* Mode Switch: Insert as Vector Shape vs Insert as Live Blur Window (FX) */}
      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[var(--studio-panel)] border border-[var(--studio-border)]">
        <button
          type="button"
          onClick={() => setInsertMode('vector')}
          className={`py-1 px-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
            insertMode === 'vector'
              ? 'bg-[var(--studio-accent)] text-white shadow-xs'
              : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
          }`}
        >
          <Shapes className="w-3 h-3 shrink-0" />
          <span>شكل فيكتور</span>
        </button>
        <button
          type="button"
          onClick={() => setInsertMode('blur-fx')}
          title="يدرج الشكل كطبقة مؤثرات بلر (FX) تموّه أي شيء يقع تحتها مباشرة"
          className={`py-1 px-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
            insertMode === 'blur-fx'
              ? 'bg-[#c8a96a] text-[#141518] shadow-xs'
              : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
          }`}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>نافذة بلر (FX)</span>
        </button>
      </div>

      {/* Bulk SVG Import (all shapes from a file at once) */}
      <div className="flex items-center gap-1">
        <input
          ref={bulkInputRef}
          type="file"
          multiple
          accept=".svg,image/svg+xml,.html,.htm,.xml,.txt"
          className="hidden"
          onChange={(e) => {
            void handleBulkFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => bulkInputRef.current?.click()}
          title="يقرأ الملف ويستخرج كل أشكال SVG الموجودة فيه دفعة واحدة"
          className="flex-1 py-1 px-1.5 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:border-[var(--studio-accent)] cursor-pointer whitespace-nowrap"
        >
          <FileUp className="w-3 h-3 shrink-0" />
          <span>استيراد أشكال جماعي</span>
        </button>
        <button
          type="button"
          onClick={() => setSplitElements((v) => !v)}
          title={splitElements ? 'كل عنصر داخل الملف شكل مستقل' : 'كل ملف/SVG شكل واحد'}
          className={`py-1 px-1.5 rounded-md text-[9.5px] font-semibold border cursor-pointer whitespace-nowrap ${
            splitElements
              ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
              : 'bg-[var(--studio-surface)] text-[var(--studio-text-muted)] border-[var(--studio-border)]'
          }`}
        >
          {splitElements ? 'كل عنصر' : 'كل ملف'}
        </button>
        {imported.length > 0 && (
          <button
            type="button"
            onClick={handleClearImported}
            title="حذف كل الأشكال المستوردة"
            className="p-1 rounded-md border border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-rose-500 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
      {importNote && (
        <div className="text-[9.5px] text-[var(--studio-text-muted)] -mt-1">{importNote}</div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-3 h-3 text-[var(--studio-text-muted)] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث (قلب، مستطيل، نجمة، سهم...)"
          className="w-full bg-[var(--studio-input)] border border-[var(--studio-border)] rounded-md pr-7 pl-2 py-1 text-[10px] text-[var(--studio-text)] placeholder-[var(--studio-text-muted)] focus:outline-none focus:border-[var(--studio-accent)]"
        />
      </div>

      {/* Style, Size, Rotation Angle & Corner Angle Controls */}
      <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-1.5">
        {insertMode === 'vector' && (
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 flex-1">
              {(
                [
                  { id: 'fill', label: 'تعبئة' },
                  { id: 'stroke', label: 'إطار' },
                  { id: 'both', label: 'معاً' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDrawStyle(opt.id)}
                  className={`flex-1 py-0.5 rounded text-[9.5px] font-semibold border transition-colors cursor-pointer ${
                    drawStyle === opt.id
                      ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
                      : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] border-[var(--studio-border)] hover:text-[var(--studio-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span
              title={`اللون النشط: ${activeColorHex}`}
              className="w-5 h-5 rounded border border-[var(--studio-border)] shrink-0"
              style={{ backgroundColor: activeColorHex }}
            />
          </div>
        )}

        <div className="flex items-center gap-2 text-[9.5px] text-[var(--studio-text-muted)]">
          <span className="whitespace-nowrap">الحجم</span>
          <input
            type="range"
            min={64}
            max={480}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="studio-slider flex-1"
          />
          <span className="font-mono tabular-nums w-8 text-left">{size}</span>
        </div>

        {/* Rotation Angle Control (-180° to +180°) */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-[9.5px] text-[var(--studio-text-muted)]">
            <span className="whitespace-nowrap flex items-center gap-0.5">
              <RotateCw className="w-2.5 h-2.5" />
              الزاوية
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(Number(e.target.value))}
              className="studio-slider flex-1"
            />
            <span className="font-mono tabular-nums w-8 text-left" dir="ltr">
              {rotationDeg}°
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1" dir="ltr">
            {[-45, 0, 45, 90, 180].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setRotationDeg(deg)}
                className={`py-0.5 rounded text-[8.5px] font-mono border cursor-pointer transition-colors ${
                  rotationDeg === deg
                    ? 'bg-[var(--studio-accent)] text-white border-[var(--studio-accent)]'
                    : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] border-[var(--studio-border)] hover:text-[var(--studio-text)]'
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>

        {/* Corner / Heart Tip Angle Roundness Control */}
        <div className="flex items-center gap-2 text-[9.5px] text-[var(--studio-text-muted)]">
          <span className="whitespace-nowrap">استدارة الزاوية</span>
          <input
            type="range"
            min={0}
            max={40}
            value={cornerRoundness}
            onChange={(e) => setCornerRoundness(Number(e.target.value))}
            className="studio-slider flex-1"
          />
          <span className="font-mono tabular-nums w-8 text-left" dir="ltr">
            {cornerRoundness}
          </span>
        </div>

        {insertMode === 'vector' && drawStyle !== 'fill' && (
          <div className="flex items-center gap-2 text-[9.5px] text-[var(--studio-text-muted)]">
            <span className="whitespace-nowrap">سماكة</span>
            <input
              type="range"
              min={1}
              max={16}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="studio-slider flex-1"
            />
            <span className="font-mono tabular-nums w-8 text-left">{strokeWidth}px</span>
          </div>
        )}

        {insertMode === 'blur-fx' && (
          <div className="text-[9.5px] text-[var(--studio-text-muted)] flex items-center gap-1.5">
            <Layers className="w-3 h-3 text-[#c8a96a] shrink-0" />
            <span>اضغط أي شكل لإدراجه كطبقة بلر زجاجية تطبق على ما تحتها</span>
          </div>
        )}
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap gap-1">
        {VECTOR_SHAPE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              category === cat.id
                ? 'bg-[var(--studio-text)] text-[var(--studio-panel)] border-[var(--studio-text)]'
                : 'bg-[var(--studio-surface)] text-[var(--studio-text-muted)] border-[var(--studio-border)] hover:text-[var(--studio-text)]'
            }`}
          >
            {cat.arLabel}
          </button>
        ))}
      </div>

      {/* Shapes & Famous Icons Grid */}
      <div className="grid grid-cols-3 gap-1.5 pb-2">
        {filtered.map((item) => {
          const resolvedPaths = resolveShapePaths(item, cornerRoundness);
          return (
            <div
              key={item.id}
              onClick={() => {
                if (insertMode === 'blur-fx') {
                  onInsertShapeAsBlurWindow(item, size);
                } else {
                  onInsertVectorShape(item, {
                    style: drawStyle,
                    size,
                    strokeWidth,
                    color: activeColorHex,
                    rotationDeg,
                    cornerRoundness,
                  });
                }
              }}
              title={item.arName ? `${item.arName} (${item.enName}) — اضغط للإدراج` : 'اضغط للإدراج'}
              className="group relative rounded-lg bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] hover:border-[var(--studio-accent)] p-1.5 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all"
            >
              <svg viewBox="0 0 100 100" className="w-8 h-8 overflow-visible text-[var(--studio-text)]">
                <g transform={rotationDeg ? `rotate(${rotationDeg} 50 50)` : undefined}>
                  {resolvedPaths.map((d, i) => (
                    <path
                      key={i}
                      d={d}
                      fill={
                        insertMode === 'blur-fx'
                          ? 'rgba(200, 169, 106, 0.28)'
                          : drawStyle === 'stroke'
                          ? 'none'
                          : 'currentColor'
                      }
                      fillRule="evenodd"
                      stroke={
                        insertMode === 'blur-fx'
                          ? '#c8a96a'
                          : drawStyle === 'fill'
                          ? 'none'
                          : 'currentColor'
                      }
                      strokeWidth={insertMode === 'blur-fx' ? 4 : drawStyle === 'fill' ? 0 : 5}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  ))}
                  {item.innerText && (
                    <text
                      x="50"
                      y="62"
                      textAnchor="middle"
                      fontFamily="sans-serif"
                      fontWeight="800"
                      fontSize="36"
                      fill="currentColor"
                    >
                      {item.innerText}
                    </text>
                  )}
                </g>
              </svg>
              {item.category !== 'maps' && item.category !== 'imported' && item.arName && (
                <span className="text-[8.5px] text-center leading-tight text-[var(--studio-text-muted)] group-hover:text-[var(--studio-text)] line-clamp-1 w-full">
                  {item.arName}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => handleCopySvg(item, e)}
                title="نسخ كود SVG"
                className="opacity-0 group-hover:opacity-100 absolute top-1 left-1 p-0.5 rounded bg-[var(--studio-panel)] border border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] transition-opacity cursor-pointer"
              >
                {copiedId === item.id ? (
                  <Check className="w-2.5 h-2.5 text-emerald-500" />
                ) : (
                  <Copy className="w-2.5 h-2.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
