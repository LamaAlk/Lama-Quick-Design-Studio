import React, { useEffect, useRef, useState } from 'react';
import { SelectionActionId, ToolId } from '../types/editor';
import {
  Crop,
  Eraser,
  FlipHorizontal2,
  History,
  Lasso,
  Layers,
  PaintBucket,
  Paintbrush,
  PenTool,
  Pipette,
  Scan,
  Scissors,
  Slash,
  Sparkles,
  Square,
  Stamp,
  Wand2,
  X,
} from 'lucide-react';

interface RadialPieMenusProps {
  visible: boolean;
  activeTool: ToolId;
  hasSelection: boolean;
  armedAction: SelectionActionId | null;
  tolerance: number;
  onChangeTolerance: (val: number) => void;
  rectCornerRadius: number;
  onChangeRectCornerRadius: (val: number) => void;
  selectionBorderThickness: number;
  onChangeSelectionBorderThickness: (val: number) => void;
  onSelectTool: (tool: ToolId) => void;
  onSelectBackground: () => void;
  onInvertSelection: () => void;
  onTriggerSelectionAction: (action: SelectionActionId) => void;
  onClearArmedAction: () => void;
}

type Circle1SliceId =
  | 'arrow'
  | 'background'
  | 'color'
  | 'select-brush'
  | 'lasso'
  | 'polygon'
  | 'split-line'
  | 'rect'
  | 'circle'
  | 'pen-bezier'
  | 'invert'
  | 'border';

type Circle2SliceId =
  | SelectionActionId
  | 'brush'
  | 'fill'
  | 'eyedropper'
  | 'eraser'
  | 'healing-brush'
  | 'clone-stamp'
  | 'restore'
  | 'crop-rect'
  | 'crop-color'
  | 'slice-line'
  | 'slice-polygon';

interface WedgeItem<T extends string> {
  id: T;
  arLabel: string;
  enLabel: string;
  icon: React.ReactNode;
}

const CIRCLE1_ITEMS: WedgeItem<Circle1SliceId>[] = [
  {
    id: 'background',
    arLabel: 'تحديد الخلفية',
    enLabel: 'Background',
    icon: <Scan className="w-2.5 h-2.5" />,
  },
  {
    id: 'color',
    arLabel: 'حسب اللون',
    enLabel: 'Color Range',
    icon: <Wand2 className="w-2.5 h-2.5" />,
  },
  {
    id: 'select-brush',
    arLabel: 'فرشاة التحديد',
    enLabel: 'Select Brush',
    icon: (
      <span className="relative inline-flex">
        <Paintbrush className="w-2.5 h-2.5" />
      </span>
    ),
  },
  {
    id: 'lasso',
    arLabel: 'تحديد حر',
    enLabel: 'Lasso',
    icon: <Lasso className="w-2.5 h-2.5" />,
  },
  {
    id: 'split-line',
    arLabel: 'خط فاصل',
    enLabel: 'Split Line',
    icon: <Slash className="w-2.5 h-2.5" />,
  },
  {
    id: 'rect',
    arLabel: 'مربع / زاوية',
    enLabel: 'Rect + Radius',
    icon: <Square className="w-2.5 h-2.5" />,
  },
  {
    id: 'pen-bezier',
    arLabel: 'قلم بيزييه',
    enLabel: 'Bezier Pen',
    icon: <PenTool className="w-2.5 h-2.5" />,
  },
  {
    id: 'invert',
    arLabel: 'عكس التحديد',
    enLabel: 'Invert Sel',
    icon: <FlipHorizontal2 className="w-2.5 h-2.5" />,
  },
];

const CIRCLE2_ITEMS: WedgeItem<Circle2SliceId>[] = [
  {
    id: 'separate',
    arLabel: 'فصل',
    enLabel: 'Separate',
    icon: <Scissors className="w-2.5 h-2.5" />,
  },
  {
    id: 'mask',
    arLabel: 'تحويل لماسك',
    enLabel: 'To Mask',
    icon: (
      <svg className="w-2.5 h-2.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="3" width="14" height="14" rx="3" />
        <circle cx="10" cy="10" r="3.4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'keep-new-layer',
    arLabel: 'لطبقة أخرى',
    enLabel: 'New Layer',
    icon: <Layers className="w-2.5 h-2.5" />,
  },
  {
    id: 'brush',
    arLabel: 'فرشاة الرسم',
    enLabel: 'Brush',
    icon: <Paintbrush className="w-2.5 h-2.5" />,
  },
  {
    id: 'fill',
    arLabel: 'تعبئة اللون',
    enLabel: 'Fill',
    icon: <PaintBucket className="w-2.5 h-2.5" />,
  },
  {
    id: 'eyedropper',
    arLabel: 'سحب اللون',
    enLabel: 'Eyedropper',
    icon: <Pipette className="w-2.5 h-2.5" />,
  },
  {
    id: 'eraser',
    arLabel: 'ممحاة',
    enLabel: 'Eraser',
    icon: <Eraser className="w-2.5 h-2.5" />,
  },
  {
    id: 'healing-brush',
    arLabel: 'إخفاء ذكي',
    enLabel: 'Smart Hide',
    icon: <Sparkles className="w-2.5 h-2.5" />,
  },
  {
    id: 'clone-stamp',
    arLabel: 'فرشة النسخ',
    enLabel: 'Clone Stamp',
    icon: <Stamp className="w-2.5 h-2.5" />,
  },
  {
    id: 'restore',
    arLabel: 'فرشة الاستعادة',
    enLabel: 'Restore',
    icon: <History className="w-2.5 h-2.5" />,
  },
  {
    id: 'crop-rect',
    arLabel: 'قص مستطيل',
    enLabel: 'Rect Crop',
    icon: <Crop className="w-2.5 h-2.5" />,
  },
];

const SELECTION_ACTIONS: Set<string> = new Set([
  'separate',
  'delete',
  'mask',
  'duplicate',
  'keep-new-layer',
]);

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, endDeg);
  const p3 = polarToCartesian(cx, cy, innerR, endDeg);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const p1 = polarToCartesian(cx, cy, r, startDeg);
  const p2 = polarToCartesian(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${large} 1 ${p2.x} ${p2.y}`;
}

export const RadialPieMenus: React.FC<RadialPieMenusProps> = ({
  visible,
  activeTool,
  hasSelection,
  armedAction,
  tolerance,
  onChangeTolerance,
  rectCornerRadius,
  onChangeRectCornerRadius,
  selectionBorderThickness,
  onChangeSelectionBorderThickness,
  onSelectTool,
  onSelectBackground,
  onInvertSelection,
  onTriggerSelectionAction,
  onClearArmedAction,
}) => {
  // Floating positions relative to canvas stage container
  const [pos1, setPos1] = useState<{ x: number; y: number }>({ x: 16, y: 16 });
  const [pos2, setPos2] = useState<{ x: number; y: number }>({ x: 16, y: 112 });
  const [collapsed1, setCollapsed1] = useState(false);
  const [collapsed2, setCollapsed2] = useState(false);
  const [activeParamControl, setActiveParamControl] = useState<
    null | 'color' | 'rect' | 'border'
  >(null);

  const dragRef = useRef<{
    which: 1 | 2;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startClientX;
      const dy = e.clientY - d.startClientY;
      if (Math.hypot(dx, dy) > 4) d.moved = true;
      const nx = Math.max(6, d.origX + dx);
      const ny = Math.max(6, d.origY + dy);
      if (d.which === 1) setPos1({ x: nx, y: ny });
      else setPos2({ x: nx, y: ny });
    };
    const onUp = () => {
      const d = dragRef.current;
      if (d && !d.moved) {
        if (d.which === 1) setCollapsed1((c) => !c);
        else setCollapsed2((c) => !c);
      }
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!visible) return null;

  const activeCircle1Slice: Circle1SliceId | null =
    activeParamControl === 'border'
      ? 'border'
      : activeTool === 'move'
      ? 'arrow'
      : activeTool === 'magic-wand'
      ? 'color'
      : activeTool === 'select-brush'
      ? 'select-brush'
      : activeTool === 'lasso'
      ? 'lasso'
      : activeTool === 'select-polygon'
      ? 'polygon'
      : activeTool === 'select-split-line'
      ? 'split-line'
      : activeTool === 'select-rect'
      ? 'rect'
      : activeTool === 'select-circle'
      ? 'circle'
      : activeTool === 'pen-bezier'
      ? 'pen-bezier'
      : null;

  const activeCircle2Slice: Circle2SliceId | null = armedAction
    ? armedAction
    : activeTool === 'brush' ||
      activeTool === 'eraser' ||
      activeTool === 'healing-brush' ||
      activeTool === 'clone-stamp' ||
      activeTool === 'restore' ||
      activeTool === 'crop-rect' ||
      activeTool === 'crop-color' ||
      activeTool === 'slice-line' ||
      activeTool === 'slice-polygon'
    ? activeTool
    : null;

  const handleCircle1Click = (id: Circle1SliceId) => {
    if (id === 'arrow') {
      setActiveParamControl(null);
      onSelectTool('move');
    } else if (id === 'background') {
      setActiveParamControl(null);
      onSelectBackground();
    } else if (id === 'color') {
      setActiveParamControl('color');
      onSelectTool('magic-wand');
    } else if (id === 'select-brush') {
      setActiveParamControl(null);
      onSelectTool('select-brush');
    } else if (id === 'lasso') {
      setActiveParamControl(null);
      onSelectTool('lasso');
    } else if (id === 'polygon') {
      setActiveParamControl(null);
      onSelectTool('select-polygon');
    } else if (id === 'split-line') {
      setActiveParamControl(null);
      onSelectTool('select-split-line');
    } else if (id === 'rect') {
      setActiveParamControl('rect');
      onSelectTool('select-rect');
    } else if (id === 'circle') {
      setActiveParamControl(null);
      onSelectTool('select-circle');
    } else if (id === 'pen-bezier') {
      setActiveParamControl(null);
      onSelectTool('pen-bezier');
    } else if (id === 'invert') {
      setActiveParamControl(null);
      onInvertSelection();
    } else if (id === 'border') {
      setActiveParamControl((prev) => (prev === 'border' ? null : 'border'));
    }
  };

  const handleCircle2Click = (id: Circle2SliceId) => {
    if (SELECTION_ACTIONS.has(id)) {
      onTriggerSelectionAction(id as SelectionActionId);
    } else {
      onClearArmedAction();
      onSelectTool(id as ToolId);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-50 overflow-visible">
      {/* =========================================================
          CIRCLE 1: Selection & Vector Tools (نصف القطر 39 بكسل)
         ========================================================= */}
      <div
        className="pointer-events-auto absolute flex items-start gap-2 touch-none"
        style={{ left: `${pos1.x}px`, top: `${pos1.y}px` }}
      >
        <PieWheel
          size={78}
          innerRadius={14}
          hubLabel="تحديد"
          hubSubLabel={collapsed1 ? '+' : undefined}
          collapsed={collapsed1}
          items={CIRCLE1_ITEMS}
          activeId={activeCircle1Slice}
          onSelect={handleCircle1Click}
          onHubPointerDown={(e) => {
            e.stopPropagation();
            try {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            dragRef.current = {
              which: 1,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: pos1.x,
              origY: pos1.y,
              moved: false,
            };
          }}
        />

        {/* Sleek Parameter Popover for Color Range / Rect Corner Radius / Selection Border Thickness */}
        {!collapsed1 && activeParamControl && (
          <div className="mt-1 w-44 rounded-xl bg-[#1F1F1F]/95 border border-[#3a3630] text-[#f2eee7] shadow-2xl p-2.5 backdrop-blur-md flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-[#d9be94]">
                {activeParamControl === 'color'
                  ? 'المدى اللوني (Tolerance)'
                  : activeParamControl === 'rect'
                  ? 'مقدار الزاوية (Radius)'
                  : 'سماكة الإطار (Border)'}
              </span>
              <button
                type="button"
                onClick={() => setActiveParamControl(null)}
                className="p-0.5 rounded hover:bg-white/10 text-[#a8a29e]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {activeParamControl === 'color' && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1}
                  max={120}
                  value={tolerance}
                  onChange={(e) => onChangeTolerance(Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="font-mono text-[11px] tabular-nums w-8 text-right">
                  {tolerance}
                </span>
              </div>
            )}

            {activeParamControl === 'rect' && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={rectCornerRadius}
                  onChange={(e) => onChangeRectCornerRadius(Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="font-mono text-[11px] tabular-nums w-9 text-right">
                  {rectCornerRadius}px
                </span>
              </div>
            )}

            {activeParamControl === 'border' && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1}
                  max={14}
                  value={selectionBorderThickness}
                  onChange={(e) =>
                    onChangeSelectionBorderThickness(Number(e.target.value))
                  }
                  className="studio-slider flex-1"
                />
                <span className="font-mono text-[11px] tabular-nums w-8 text-right">
                  {selectionBorderThickness}px
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
          CIRCLE 2: Selection Actions, Brushes, Crop & Slice (نصف القطر 39 بكسل)
         ========================================================= */}
      <div
        className="pointer-events-auto absolute flex flex-col items-center gap-1.5 touch-none"
        style={{ left: `${pos2.x}px`, top: `${pos2.y}px` }}
      >
        <PieWheel
          size={78}
          innerRadius={14}
          hubLabel="أوامر"
          hubSubLabel={
            collapsed2
              ? '+'
              : armedAction
              ? 'جاهز'
              : hasSelection
              ? 'نفّذ'
              : 'أدوات'
          }
          collapsed={collapsed2}
          items={CIRCLE2_ITEMS}
          activeId={activeCircle2Slice}
          onSelect={handleCircle2Click}
          onHubPointerDown={(e) => {
            e.stopPropagation();
            try {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            dragRef.current = {
              which: 2,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: pos2.x,
              origY: pos2.y,
              moved: false,
            };
          }}
        />

        {/* Action-First Status Strip underneath Circle 2 */}
        {!collapsed2 && armedAction && (
          <div className="rounded-lg bg-[#1F1F1F]/95 border border-[#c8a97e]/60 px-2.5 py-1 text-[10px] text-[#f3e6cf] shadow-lg flex items-center gap-1.5 whitespace-nowrap">
            <span>
              جاهز:{' '}
              <strong>
                {CIRCLE2_ITEMS.find((x) => x.id === armedAction)?.arLabel}
              </strong>{' '}
              · ارسم التحديد
            </span>
            <button
              type="button"
              onClick={onClearArmedAction}
              className="p-0.5 rounded hover:bg-white/15 text-[#d9be94]"
              title="Cancel Action-First mode"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface PieWheelProps<T extends string> {
  size: number;
  innerRadius: number;
  hubLabel: string;
  hubSubLabel?: string;
  collapsed: boolean;
  items: WedgeItem<T>[];
  activeId: T | null;
  onSelect: (id: T) => void;
  onHubPointerDown: (e: React.PointerEvent) => void;
}

function PieWheel<T extends string>({
  size,
  innerRadius,
  hubLabel,
  hubSubLabel,
  collapsed,
  items,
  activeId,
  onSelect,
  onHubPointerDown,
}: PieWheelProps<T>) {
  const [hoveredId, setHoveredId] = useState<T | null>(null);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2;
  const sliceAngle = 360 / items.length;
  const iconR = innerRadius + (outerR - innerRadius) * 0.62;

  if (collapsed) {
    return (
      <button
        type="button"
        onPointerDown={onHubPointerDown}
        className="w-9 h-9 rounded-full bg-[#1F1F1F]/95 border border-[#c8a97e]/75 text-[#f5f2eb] shadow-[0_8px_18px_rgba(0,0,0,0.42)] flex flex-col items-center justify-center cursor-grab active:cursor-grabbing hover:scale-105 transition-transform"
      >
        <span className="text-[8.5px] font-bold leading-none">{hubLabel}</span>
        <span className="text-[7px] text-[#c8a97e] mt-0.5 leading-none">فتح</span>
      </button>
    );
  }

  return (
    <div className="relative flex flex-col items-center">
      <div
        className="relative rounded-full shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
        style={{ width: `${size}px`, height: `${size}px` }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="block overflow-visible"
        >
          {/* Matte Obsidian Base Disc (#1F1F1F) */}
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="#1F1F1F"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />

          {/* Interactive Radial Wedges */}
          {items.map((item, idx) => {
            const startDeg = idx * sliceAngle - sliceAngle / 2;
            const endDeg = startDeg + sliceAngle;
            const isActive = item.id === activeId;
            const isHover = item.id === hoveredId;

            return (
              <g
                key={item.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(item.id);
                }}
                onPointerEnter={() => setHoveredId(item.id)}
                onPointerLeave={() => setHoveredId(null)}
                className="cursor-pointer"
              >
                <path
                  d={describeAnnularSector(
                    cx,
                    cy,
                    innerRadius,
                    outerR,
                    startDeg,
                    endDeg
                  )}
                  fill={
                    isActive
                      ? 'rgba(200, 169, 126, 0.22)'
                      : isHover
                      ? 'rgba(255, 255, 255, 0.11)'
                      : 'transparent'
                  }
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="0.6"
                />

                {/* Signature Warm Gold Curved Outer Arc on Active/Hovered Wedge */}
                {(isActive || isHover) && (
                  <path
                    d={describeArc(
                      cx,
                      cy,
                      outerR + 0.8,
                      startDeg + 3,
                      endDeg - 3
                    )}
                    fill="none"
                    stroke={isActive ? '#c8a97e' : 'rgba(200, 169, 126, 0.6)'}
                    strokeWidth={isActive ? '2.2' : '1.4'}
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Inner Hub Disc */}
          <circle
            cx={cx}
            cy={cy}
            r={innerRadius}
            fill="#282828"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="0.8"
          />
        </svg>

        {/* Crisp Thin White Icons positioned symmetrically around the ring */}
        {items.map((item, idx) => {
          const midDeg = idx * sliceAngle;
          const pt = polarToCartesian(cx, cy, iconR, midDeg);
          const isActive = item.id === activeId;
          return (
            <div
              key={`ico-${item.id}`}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                isActive ? 'text-[#f2d6a7] scale-115' : 'text-[#f2f0ec]'
              }`}
              style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
            >
              {item.icon}
            </div>
          );
        })}

        {/* Draggable Center Hub Button (drag to reposition wheel, click to collapse) */}
        <button
          type="button"
          onPointerDown={onHubPointerDown}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full flex flex-col items-center justify-center text-[#f6f3ee] cursor-grab active:cursor-grabbing select-none"
          style={{
            width: `${innerRadius * 2 - 2}px`,
            height: `${innerRadius * 2 - 2}px`,
          }}
        >
          <span className="text-[8px] font-bold leading-none">{hubLabel}</span>
          {hubSubLabel && (
            <span className="text-[6px] text-[#c8a97e] leading-none mt-0.5">
              {hubSubLabel}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
