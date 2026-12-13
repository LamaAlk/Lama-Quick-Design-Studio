import React, { useEffect, useRef, useState } from 'react';
import {
  BrushSettings,
  ColorHSL,
  ExtractedSwatch,
  GradientConfig,
  GradientMode,
} from '../types/editor';
import {
  clamp,
  DEFAULT_SWATCH_PALETTES,
  hexToHsl,
  hslToHex,
  hslToRgb,
} from '../utils/color';
import { renderGradientToCanvas } from '../utils/canvasOps';
import {
  Check,
  Minus,
  PaintBucket,
  Pipette,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';

interface ColorStudioPanelProps {
  /** لون واحد: تلوين الطبقة المحددة كلها باللون الحالي */
  onApplySingleColor?: () => void;
  color: ColorHSL;
  onChangeColor: (next: ColorHSL) => void;
  brush: BrushSettings;
  onChangeBrush: (patch: Partial<BrushSettings>) => void;
  gradient: GradientConfig;
  onChangeGradient: (next: GradientConfig) => void;
  onApplyGradient: () => void;
  onActivateGradientTool: () => void;
  isGradientToolActive: boolean;
  extractedPalette: ExtractedSwatch[];
  customSwatches: string[];
  onAddCustomSwatch: (hex: string) => void;
  onDeleteSwatch?: (hex: string) => void;
  onExtractPalette: (source: 'layer' | 'composite') => void;
  isEyedropperActive?: boolean;
  onActivateEyedropper?: () => void;
  isFillToolActive?: boolean;
  onActivateFillTool?: () => void;
  compact?: boolean;
}

const GRADIENT_MODES: {
  id: GradientMode;
  arLabel: string;
  enLabel: string;
  glyph: React.ReactNode;
}[] = [
  {
    id: 'linear',
    arLabel: 'خطي',
    enLabel: 'Linear',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="5" cy="10" r="2.2" fill="currentColor" />
        <line x1="7.2" y1="10" x2="12.8" y2="10" />
        <circle cx="15" cy="10" r="2.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'radial',
    arLabel: 'شعاعي',
    enLabel: 'Radial',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="10" cy="10" r="2" fill="currentColor" />
        <circle cx="10" cy="10" r="6" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    id: 'path',
    arLabel: 'مساري',
    enLabel: 'Path',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M 15.5 10 A 5.5 5.5 0 1 1 10 4.5" strokeLinecap="round" />
        <circle cx="10" cy="10" r="1.8" fill="currentColor" />
        <path d="M 10 4.5 L 13 4.5 M 10 4.5 L 11.5 2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'point',
    arLabel: 'نقطي',
    enLabel: 'Point',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <circle cx="10" cy="5.5" r="2" />
        <circle cx="5.8" cy="13.5" r="2" />
        <circle cx="14.2" cy="13.5" r="2" />
      </svg>
    ),
  },
  {
    id: 'point-path',
    arLabel: 'نقطي مساري',
    enLabel: 'Point-Path',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M 5 14 Q 10 5 15 14" strokeDasharray="1.8 2.2" />
        <circle cx="5" cy="14" r="1.7" fill="currentColor" />
        <circle cx="10" cy="7.5" r="1.7" fill="currentColor" />
        <circle cx="15" cy="14" r="1.7" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'point-path-directional',
    arLabel: 'نقطي اتجاهي',
    enLabel: 'Dir. Point',
    glyph: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
        <line x1="4" y1="14" x2="15" y2="5" strokeDasharray="2.5 2" />
        <path d="M 11 5 L 15.5 4.8 L 14.8 9" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="4.5" cy="13.5" r="1.7" fill="currentColor" />
      </svg>
    ),
  },
];

export const ColorStudioPanel: React.FC<ColorStudioPanelProps> = ({
  onApplySingleColor,
  color,
  onChangeColor,
  brush,
  onChangeBrush,
  gradient,
  onChangeGradient,
  onApplyGradient,
  onActivateGradientTool,
  isGradientToolActive,
  extractedPalette,
  customSwatches,
  onAddCustomSwatch,
  onDeleteSwatch,
  onExtractPalette,
  isEyedropperActive = false,
  onActivateEyedropper,
  isFillToolActive = false,
  onActivateFillTool,
  compact = false,
}) => {
  const [palettePage, setPalettePage] = useState<number>(0);
  const [hexDraft, setHexDraft] = useState<string>(hslToHex(color));
  const [colorMode, setColorMode] = useState<'HSL' | 'RGB'>('HSL');
  const [deleteSwatchMode, setDeleteSwatchMode] = useState<boolean>(false);
  const [removedPresetSwatches, setRemovedPresetSwatches] = useState<
    Record<number, string[]>
  >({});
  const [selectedStopId, setSelectedStopId] = useState<string>(
    gradient.stops[0]?.id ?? 's1'
  );

  const wheelRef = useRef<HTMLDivElement | null>(null);
  const squareRef = useRef<HTMLDivElement | null>(null);
  const gradCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gradBoxRef = useRef<HTMLDivElement | null>(null);

  const draggingMode = useRef<
    | 'ring'
    | 'square'
    | 'grad-start'
    | 'grad-end'
    | { stopId: string }
    | { spreadStopId: string; centerX: number; centerY: number }
    | null
  >(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastStopTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  const currentHex = hslToHex(color);
  const [r, g, b] = hslToRgb(color.h, color.s, color.l);

  useEffect(() => {
    setHexDraft(currentHex);
  }, [currentHex]);

  // Render live 6-mode gradient preview box
  useEffect(() => {
    const c = gradCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    renderGradientToCanvas(ctx, c.width, c.height, gradient);
  }, [gradient]);

  const totalPages = DEFAULT_SWATCH_PALETTES.length + 1;
  const removedOnPage = removedPresetSwatches[palettePage] ?? [];
  const activeSwatches: string[] =
    palettePage < DEFAULT_SWATCH_PALETTES.length
      ? DEFAULT_SWATCH_PALETTES[palettePage].colors.filter(
          (hex) => !removedOnPage.includes(hex.toLowerCase())
        )
      : [
          ...extractedPalette.map((e) => e.hex),
          ...customSwatches.filter((c) => !extractedPalette.some((e) => e.hex === c)),
        ];

  const handleDeleteSwatch = (hex: string) => {
    const normalized = hex.toLowerCase();
    if (palettePage < DEFAULT_SWATCH_PALETTES.length) {
      setRemovedPresetSwatches((prev) => ({
        ...prev,
        [palettePage]: [...(prev[palettePage] ?? []), normalized],
      }));
    } else {
      onDeleteSwatch?.(hex);
    }
  };

  // When changing color from wheel/swatch/sliders, also sync selected gradient stop color
  const applyColorChange = (next: ColorHSL) => {
    onChangeColor(next);
    const nextHex = hslToHex(next);
    if (gradient.stops.some((s) => s.id === selectedStopId)) {
      onChangeGradient({
        ...gradient,
        stops: gradient.stops.map((s) =>
          s.id === selectedStopId ? { ...s, color: nextHex } : s
        ),
      });
    }
  };

  const handleSelectHex = (hex: string) => {
    const parsed = hexToHsl(hex, color.a === 0 ? 100 : color.a);
    if (parsed) applyColorChange(parsed);
  };

  const updateFromWheel = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(clientY - cy, clientX - cx);
    const deg = Math.round(((angle * 180) / Math.PI + 360 + 90) % 360);
    applyColorChange({ ...color, h: deg });
  };

  const updateFromSquare = (clientX: number, clientY: number) => {
    const rect = squareRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
    applyColorChange({
      ...color,
      s: Math.round(nx * 100),
      l: Math.round((1 - ny) * 100),
    });
  };

  const updateGradHandle = (clientX: number, clientY: number) => {
    const rect = gradBoxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0.04, 0.96);
    const ny = clamp((clientY - rect.top) / rect.height, 0.04, 0.96);
    const mode = draggingMode.current;

    if (mode === 'grad-start') {
      onChangeGradient({
        ...gradient,
        startX: +nx.toFixed(3),
        startY: +ny.toFixed(3),
        stops: gradient.stops.map((s, i) =>
          i === 0 ? { ...s, x: +nx.toFixed(3), y: +ny.toFixed(3) } : s
        ),
      });
    } else if (mode === 'grad-end') {
      onChangeGradient({
        ...gradient,
        endX: +nx.toFixed(3),
        endY: +ny.toFixed(3),
        stops: gradient.stops.map((s, i) =>
          i === gradient.stops.length - 1
            ? { ...s, x: +nx.toFixed(3), y: +ny.toFixed(3) }
            : s
        ),
      });
    } else if (mode && typeof mode === 'object' && 'stopId' in mode) {
      if (gradient.mode === 'point') {
        onChangeGradient({
          ...gradient,
          stops: gradient.stops.map((s) =>
            s.id === mode.stopId ? { ...s, x: +nx.toFixed(3), y: +ny.toFixed(3) } : s
          ),
        });
      } else {
        const dx = gradient.endX - gradient.startX;
        const dy = gradient.endY - gradient.startY;
        const lenSq = dx * dx + dy * dy;
        const proj =
          lenSq > 0.0001
            ? clamp(((nx - gradient.startX) * dx + (ny - gradient.startY) * dy) / lenSq, 0.02, 0.98)
            : 0.5;
        const px = gradient.startX + dx * proj;
        const py = gradient.startY + dy * proj;
        onChangeGradient({
          ...gradient,
          stops: gradient.stops.map((s) =>
            s.id === mode.stopId
              ? { ...s, offset: +proj.toFixed(3), x: +px.toFixed(3), y: +py.toFixed(3) }
              : s
          ),
        });
      }
    } else if (mode && typeof mode === 'object' && 'spreadStopId' in mode) {
      const distPx = Math.hypot(clientX - mode.centerX, clientY - mode.centerY);
      const nextSpread = clamp(+(0.15 + ((distPx - 14) / 38) * 2.85).toFixed(2), 0.15, 3);
      onChangeGradient({
        ...gradient,
        stops: gradient.stops.map((s) =>
          s.id === mode.spreadStopId ? { ...s, spread: nextSpread } : s
        ),
      });
    }
  };

  const updateStopSpread = (stopId: string, nextSpread: number) => {
    const clamped = +clamp(nextSpread, 0.15, 3).toFixed(2);
    onChangeGradient({
      ...gradient,
      stops: gradient.stops.map((s) => (s.id === stopId ? { ...s, spread: clamped } : s)),
    });
  };

  const selectedStopIdx = Math.max(
    0,
    gradient.stops.findIndex((s) => s.id === selectedStopId)
  );
  const selectedStop = gradient.stops[selectedStopIdx] ?? gradient.stops[0] ?? null;
  const selectedStopSpread = clamp(selectedStop?.spread ?? 1, 0.15, 3);
  const selectedStopCoords = (() => {
    if (!selectedStop) return null;
    if (gradient.mode === 'point') {
      return { x: selectedStop.x, y: selectedStop.y };
    }
    if (selectedStopIdx === 0) {
      return { x: gradient.startX, y: gradient.startY };
    }
    if (selectedStopIdx === gradient.stops.length - 1) {
      return { x: gradient.endX, y: gradient.endY };
    }
    return {
      x: gradient.startX + (gradient.endX - gradient.startX) * selectedStop.offset,
      y: gradient.startY + (gradient.endY - gradient.startY) * selectedStop.offset,
    };
  })();
  const selectedHaloRadiusPx = Math.round(14 + ((selectedStopSpread - 0.15) / 2.85) * 38);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingMode.current) return;
      if (
        pointerDownPosRef.current &&
        Math.hypot(
          e.clientX - pointerDownPosRef.current.x,
          e.clientY - pointerDownPosRef.current.y
        ) > 5
      ) {
        lastStopTapRef.current = { id: '', time: 0 };
      }
      if (draggingMode.current === 'ring') {
        updateFromWheel(e.clientX, e.clientY);
      } else if (draggingMode.current === 'square') {
        updateFromSquare(e.clientX, e.clientY);
      } else {
        updateGradHandle(e.clientX, e.clientY);
      }
    };
    const onUp = () => {
      draggingMode.current = null;
      pointerDownPosRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const sampleGradientBoxHex = (nx: number, ny: number): string => {
    const canvas = gradCanvasRef.current;
    if (!canvas) return currentHex;
    const ctx = canvas.getContext('2d');
    if (!ctx) return currentHex;
    const px = clamp(Math.round(nx * (canvas.width - 1)), 0, canvas.width - 1);
    const py = clamp(Math.round(ny * (canvas.height - 1)), 0, canvas.height - 1);
    try {
      const data = ctx.getImageData(px, py, 1, 1).data;
      if (data[3] > 10) {
        const toHex = (v: number) => v.toString(16).padStart(2, '0');
        return `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`;
      }
    } catch {
      // fallback below
    }
    return currentHex;
  };

  const handleAddStopAt = (nx: number, ny: number, startDragging = false, clientX = 0, clientY = 0) => {
    if (gradient.stops.length >= 10) return;
    const id = `stop_${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`;
    const dx = gradient.endX - gradient.startX;
    const dy = gradient.endY - gradient.startY;
    const lenSq = dx * dx + dy * dy;
    const proj =
      lenSq > 0.0001
        ? clamp(((nx - gradient.startX) * dx + (ny - gradient.startY) * dy) / lenSq, 0.04, 0.96)
        : 0.5;
    const sampledHex = sampleGradientBoxHex(nx, ny);
    const stopX = gradient.mode === 'point' ? nx : gradient.startX + dx * proj;
    const stopY = gradient.mode === 'point' ? ny : gradient.startY + dy * proj;
    const newStop = {
      id,
      color: sampledHex,
      offset: +proj.toFixed(3),
      x: +stopX.toFixed(3),
      y: +stopY.toFixed(3),
    };

    let nextStops: typeof gradient.stops;
    if (gradient.mode === 'point' || gradient.stops.length < 2) {
      nextStops = [...gradient.stops, newStop];
    } else {
      const first = gradient.stops[0];
      const last = gradient.stops[gradient.stops.length - 1];
      const middles = [...gradient.stops.slice(1, -1), newStop].sort(
        (a, b) => a.offset - b.offset
      );
      nextStops = [first, ...middles, last];
    }

    onChangeGradient({
      ...gradient,
      stops: nextStops,
    });
    setSelectedStopId(id);
    const hsl = hexToHsl(sampledHex, color.a);
    if (hsl) onChangeColor(hsl);
    if (startDragging) {
      pointerDownPosRef.current = { x: clientX, y: clientY };
      draggingMode.current = { stopId: id };
    }
  };

  const handleAddStop = () => {
    const nx = +(0.3 + Math.random() * 0.4).toFixed(2);
    const ny = +(0.3 + Math.random() * 0.4).toFixed(2);
    handleAddStopAt(nx, ny, false);
  };

  const handleRemoveStopById = (stopId: string) => {
    if (gradient.stops.length <= 2) return;
    const idx = gradient.stops.findIndex((s) => s.id === stopId);
    if (idx === -1) return;
    const remaining = gradient.stops.filter((s) => s.id !== stopId);
    const normalized = remaining.map((s, i) => {
      if (gradient.mode !== 'point') {
        if (i === 0 && idx === 0) return { ...s, offset: 0 };
        if (i === remaining.length - 1 && idx === gradient.stops.length - 1) {
          return { ...s, offset: 1 };
        }
      }
      return s;
    });
    draggingMode.current = null;
    onChangeGradient({
      ...gradient,
      stops: normalized,
    });
    const nextSelected = normalized[Math.min(idx, normalized.length - 1)] ?? normalized[0];
    if (nextSelected) {
      setSelectedStopId(nextSelected.id);
      const hsl = hexToHsl(nextSelected.color, color.a);
      if (hsl) onChangeColor(hsl);
    }
  };

  const handleRemoveStop = () => {
    if (gradient.stops.length <= 2) return;
    const targetId = gradient.stops.some((s) => s.id === selectedStopId)
      ? selectedStopId
      : gradient.stops[gradient.stops.length - 1].id;
    handleRemoveStopById(targetId);
  };

  const handleStopCirclePointerDown = (
    e: React.PointerEvent,
    stopId: string,
    stopColor: string,
    dragTarget: 'grad-start' | 'grad-end' | { stopId: string }
  ) => {
    e.stopPropagation();
    const now = Date.now();
    if (lastStopTapRef.current.id === stopId && now - lastStopTapRef.current.time < 340) {
      lastStopTapRef.current = { id: '', time: 0 };
      handleRemoveStopById(stopId);
      return;
    }
    lastStopTapRef.current = { id: stopId, time: now };
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    setSelectedStopId(stopId);
    const hsl = hexToHsl(stopColor, color.a);
    if (hsl) onChangeColor(hsl);
    draggingMode.current = dragTarget;
  };

  const wheelSize = 86;
  const ringRadius = 36;
  const rad = ((color.h - 90) * Math.PI) / 180;
  const ringDotX = wheelSize / 2 + Math.cos(rad) * ringRadius;
  const ringDotY = wheelSize / 2 + Math.sin(rad) * ringRadius;

  return (
    <aside
      className={`${
        compact ? 'w-full' : 'w-full shrink-0 border-b border-[var(--studio-border)]'
      } bg-[var(--studio-panel)] text-[var(--studio-text)] flex flex-col select-none`}
    >
      <div className="p-2 flex flex-col gap-1.5">
        {/* 1. Swatch Palette Grid (20x20px + Delete Color) + Extractor */}
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold text-[var(--studio-text-muted)] truncate">
              {palettePage < DEFAULT_SWATCH_PALETTES.length
                ? DEFAULT_SWATCH_PALETTES[palettePage].name
                : 'Extracted Palette'}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAddCustomSwatch(currentHex)}
                title="Save active color to custom swatches"
                className="p-0.5 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteSwatchMode((d) => !d)}
                title={
                  deleteSwatchMode
                    ? 'Exit delete color mode'
                    : 'Delete color mode (click any swatch to remove)'
                }
                className={`p-0.5 rounded border transition-colors ${
                  deleteSwatchMode
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-red-500'
                }`}
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onExtractPalette('composite');
                  setPalettePage(DEFAULT_SWATCH_PALETTES.length);
                }}
                title="Extract color palette from active canvas"
                className="px-1.5 py-0.5 rounded bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-[10px] font-medium text-white flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Pipette className="w-2.5 h-2.5" />
                Extract
              </button>
            </div>
          </div>

          <div
            data-preserve-size="true"
            className="flex flex-wrap gap-0 border border-[var(--studio-border)] rounded-[2px] overflow-hidden w-fit max-w-full"
          >
            {/* بلا لون (شفاف) */}
            <button
              type="button"
              onClick={() => onChangeColor({ ...color, a: 0 })}
              title="بلا لون (شفاف)"
              aria-label="بلا لون"
              className={`relative w-[20px] h-[20px] p-0 m-0 block shrink-0 rounded-none border-0 cursor-pointer ${
                color.a === 0 ? 'ring-2 ring-inset ring-[var(--studio-accent)] z-10' : ''
              }`}
              style={{
                backgroundColor: '#ffffff',
                backgroundImage:
                  'linear-gradient(to top right, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))',
              }}
            />
            {/* لون واحد: يلوّن الشكل المحدد كله باللون الحالي */}
            {onApplySingleColor && (
              <button
                type="button"
                onClick={onApplySingleColor}
                title="لون واحد — يلوّن الشكل المحدد كله باللون الحالي"
                aria-label="لون واحد"
                className="relative w-[20px] h-[20px] p-0 m-0 block shrink-0 rounded-none border-0 cursor-pointer flex items-center justify-center"
                style={{ backgroundColor: currentHex }}
              >
                <span className="text-[9px] font-black leading-none text-white mix-blend-difference">1</span>
              </button>
            )}
            {activeSwatches.slice(0, 20).map((hex, i) => {
              const isSelected = hex.toLowerCase() === currentHex.toLowerCase();
              return (
                <div
                  key={`${hex}-${i}`}
                  className="group relative w-[20px] h-[20px] shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (deleteSwatchMode) {
                        handleDeleteSwatch(hex);
                      } else {
                        handleSelectHex(hex);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleDeleteSwatch(hex);
                    }}
                    title={
                      deleteSwatchMode
                        ? `Click to delete ${hex}`
                        : `${hex} (Right-click or click × to delete)`
                    }
                    className={`w-[20px] h-[20px] p-0 m-0 block rounded-none border-0 cursor-pointer transition-opacity ${
                      deleteSwatchMode
                        ? 'ring-2 ring-inset ring-red-500'
                        : isSelected
                        ? 'ring-2 ring-inset ring-white shadow-inner z-10 relative'
                        : 'hover:opacity-90'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSwatch(hex);
                    }}
                    title={`Delete ${hex}`}
                    aria-label={`Delete ${hex}`}
                    className={`absolute top-0 right-0 w-3 h-3 rounded-bl bg-red-600 text-white items-center justify-center shadow-sm z-20 ${
                      deleteSwatchMode ? 'flex' : 'hidden group-hover:flex'
                    }`}
                  >
                    <X className="w-2 h-2" strokeWidth={3} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <div data-preserve-size="true" className="flex items-center gap-[10px] mx-auto">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPalettePage(idx)}
                  aria-label={`Palette page ${idx + 1}`}
                  className={`w-[10px] h-[10px] p-0 m-0 rounded-full shrink-0 transition-colors cursor-pointer ${
                    palettePage === idx
                      ? 'bg-[var(--studio-accent)]'
                      : 'bg-[var(--studio-border)] hover:opacity-80'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onExtractPalette('layer');
                setPalettePage(DEFAULT_SWATCH_PALETTES.length);
              }}
              className="text-[9.5px] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] whitespace-nowrap shrink-0"
            >
              From Layer
            </button>
          </div>
        </section>

        <div className="h-px bg-[var(--studio-border-subtle)]" />

        {/* 2 + 3. Side-by-Side Gradient Preview (Left) & Color Wheel + Sliders (Right), with Gradient Bar Below */}
        <section className="flex flex-col gap-1.5">
          {/* Compact Top Action Row for Gradient Tool & Apply */}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-semibold text-[var(--studio-text-muted)] truncate">
              التدرجات · الألوان
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onActivateGradientTool}
                title="Drag Gradient directly on canvas"
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                  isGradientToolActive
                    ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                <PaintBucket className="w-2.5 h-2.5 inline mr-0.5" />
                Tool
              </button>
              <button
                type="button"
                onClick={onApplyGradient}
                title="Apply current gradient to active layer (or inside active selection)"
                className="px-1.5 py-0.5 rounded bg-[var(--studio-accent)] hover:bg-[var(--studio-accent-hover)] text-white text-[10px] font-medium flex items-center gap-0.5 whitespace-nowrap"
              >
                <Check className="w-2.5 h-2.5" />
                Apply
              </button>
            </div>
          </div>

          {/* Side-by-Side Split: Vertical Gradient Box (Left) + Color Wheel & Sliders (Right) */}
          <div dir="ltr" className="flex flex-col gap-2 min-w-0">
            {/* صف خاص لمربع التدرج 200×150 + أزرار النقاط */}
            <div className="flex items-center gap-2 min-w-0">
            <div
              ref={gradBoxRef}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const rect = gradBoxRef.current?.getBoundingClientRect();
                if (!rect) return;
                const nx = clamp((e.clientX - rect.left) / rect.width, 0.04, 0.96);
                const ny = clamp((e.clientY - rect.top) / rect.height, 0.04, 0.96);
                handleAddStopAt(nx, ny, true, e.clientX, e.clientY);
              }}
              title="اضغط في أي مكان لإضافة دائرة لون · اضغط مرتين على أي دائرة لحذفها"
              className="relative w-[200px] h-[150px] shrink-0 rounded-xl checkerboard-dark border border-[var(--studio-border)] overflow-hidden touch-none cursor-crosshair"
            >
              <canvas
                ref={gradCanvasRef}
                width={200}
                height={150}
                className="w-full h-full block pointer-events-none"
              />

              {/* Subtle Vector Line */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <line
                  x1={gradient.startX * 100}
                  y1={gradient.startY * 100}
                  x2={gradient.endX * 100}
                  y2={gradient.endY * 100}
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="0.9"
                  strokeDasharray="2.5 2.5"
                />
              </svg>

              {/* Draggable Start / Middle / End / Multi-Point Stops + Active Point Glow Halo Ring */}
              <div data-preserve-size="true" className="absolute inset-0 pointer-events-none">
                {/* Visual Glow Spread Ring + Rim Drag Handle around the Selected Point */}
                {selectedStop && selectedStopCoords && (
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{
                      left: `${selectedStopCoords.x * 100}%`,
                      top: `${selectedStopCoords.y * 100}%`,
                      width: `${selectedHaloRadiusPx * 2}px`,
                      height: `${selectedHaloRadiusPx * 2}px`,
                    }}
                  >
                    <div className="w-full h-full rounded-full border border-dashed border-white/85 shadow-[0_0_6px_rgba(0,0,0,0.45)]" />
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const boxRect = gradBoxRef.current?.getBoundingClientRect();
                        if (!boxRect) return;
                        const centerX = boxRect.left + selectedStopCoords.x * boxRect.width;
                        const centerY = boxRect.top + selectedStopCoords.y * boxRect.height;
                        draggingMode.current = {
                          spreadStopId: selectedStop.id,
                          centerX,
                          centerY,
                        };
                      }}
                      onClick={(e) => e.stopPropagation()}
                      title="اسحب لتكبير أو تصغير حجم إشعاع النقطة"
                      aria-label="تكبير وتصغير إشعاع النقطة"
                      className="pointer-events-auto absolute w-[10px] h-[10px] p-0 m-0 rounded-full bg-white border-[1.5px] border-[#0f172a] shadow cursor-nwse-resize hover:scale-125 transition-transform"
                      style={{
                        left: `${Math.round(selectedHaloRadiusPx + selectedHaloRadiusPx * 0.707 - 5)}px`,
                        top: `${Math.round(selectedHaloRadiusPx + selectedHaloRadiusPx * 0.707 - 5)}px`,
                      }}
                    />
                  </div>
                )}

                {gradient.mode === 'point' ? (
                  gradient.stops.map((stop) => (
                    <button
                      key={stop.id}
                      type="button"
                      onPointerDown={(e) =>
                        handleStopCirclePointerDown(e, stop.id, stop.color, { stopId: stop.id })
                      }
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleRemoveStopById(stop.id);
                      }}
                      onWheel={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const delta = e.deltaY < 0 ? 0.15 : -0.15;
                        updateStopSpread(stop.id, (stop.spread ?? 1) + delta);
                      }}
                      title="اسحب للتحريك · اضغط مرتين للحذف · عجلة الفأرة لتكبير/تصغير الإشعاع"
                      className={`pointer-events-auto absolute w-[18px] h-[18px] p-0 m-0 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                        selectedStopId === stop.id
                          ? 'border-white scale-110 ring-2 ring-[#38bdf8]'
                          : 'border-white/90'
                      }`}
                      style={{
                        left: `${stop.x * 100}%`,
                        top: `${stop.y * 100}%`,
                        backgroundColor: stop.color,
                      }}
                    />
                  ))
                ) : (
                  <>
                    {/* Intermediate Color Stops along the gradient vector */}
                    {gradient.stops.slice(1, -1).map((stop) => {
                      const px =
                        gradient.startX + (gradient.endX - gradient.startX) * stop.offset;
                      const py =
                        gradient.startY + (gradient.endY - gradient.startY) * stop.offset;
                      return (
                        <button
                          key={stop.id}
                          type="button"
                          onPointerDown={(e) =>
                            handleStopCirclePointerDown(e, stop.id, stop.color, { stopId: stop.id })
                          }
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            handleRemoveStopById(stop.id);
                          }}
                          title="اسحب على خط التدرج · اضغط مرتين للحذف"
                          className={`pointer-events-auto absolute w-[16px] h-[16px] p-0 m-0 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                            selectedStopId === stop.id
                              ? 'border-white scale-110 ring-2 ring-[#38bdf8] z-10'
                              : 'border-white/90'
                          }`}
                          style={{
                            left: `${px * 100}%`,
                            top: `${py * 100}%`,
                            backgroundColor: stop.color,
                          }}
                        />
                      );
                    })}
                    {/* Start Stop */}
                    {gradient.stops[0] && (
                      <button
                        type="button"
                        onPointerDown={(e) =>
                          handleStopCirclePointerDown(
                            e,
                            gradient.stops[0].id,
                            gradient.stops[0].color,
                            'grad-start'
                          )
                        }
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (gradient.stops[0]) handleRemoveStopById(gradient.stops[0].id);
                        }}
                        title="نقطة البداية · اسحب للتحريك · اضغط مرتين للحذف"
                        className={`pointer-events-auto absolute w-[18px] h-[18px] p-0 m-0 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                          selectedStopId === gradient.stops[0]?.id
                            ? 'border-white ring-2 ring-[#38bdf8]'
                            : 'border-white/90'
                        }`}
                        style={{
                          left: `${gradient.startX * 100}%`,
                          top: `${gradient.startY * 100}%`,
                          backgroundColor: gradient.stops[0]?.color ?? '#1b6d96',
                        }}
                      />
                    )}
                    {/* End Stop */}
                    {gradient.stops.length > 1 && (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          const last = gradient.stops[gradient.stops.length - 1];
                          if (last) {
                            handleStopCirclePointerDown(e, last.id, last.color, 'grad-end');
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          const last = gradient.stops[gradient.stops.length - 1];
                          if (last) handleRemoveStopById(last.id);
                        }}
                        title="نقطة النهاية · اسحب للتحريك · اضغط مرتين للحذف"
                        className={`pointer-events-auto absolute w-[18px] h-[18px] p-0 m-0 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                          selectedStopId === gradient.stops[gradient.stops.length - 1]?.id
                            ? 'border-white ring-2 ring-[#f472b6]'
                            : 'border-white/90'
                        }`}
                        style={{
                          left: `${gradient.endX * 100}%`,
                          top: `${gradient.endY * 100}%`,
                          backgroundColor:
                            gradient.stops[gradient.stops.length - 1]?.color ?? '#f43f5e',
                        }}
                      />
                    )}
                  </>
                )}

                {/* + / - Stop Controls inside Preview Top-Right */}
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto absolute top-1.5 right-1.5 flex flex-col gap-1"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddStop();
                    }}
                    title="Add gradient color stop"
                    className="w-[16px] h-[16px] p-0 m-0 rounded-full bg-black/55 hover:bg-black/80 border border-white/30 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveStop();
                    }}
                    title="Remove selected gradient color stop"
                    className="w-[16px] h-[16px] p-0 m-0 rounded-full bg-black/55 hover:bg-black/80 border border-white/30 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </div>

            <div dir="rtl" className="flex-1 min-w-0 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={handleAddStop}
                disabled={gradient.stops.length >= 10}
                title="إضافة نقطة لون للتدرج"
                className="w-full px-1 py-1.5 rounded text-[10px] font-bold border text-center bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:border-[var(--studio-accent)] disabled:opacity-40 whitespace-nowrap"
              >
                + إضافة
              </button>
              <button
                type="button"
                onClick={handleRemoveStop}
                disabled={gradient.stops.length <= 2}
                title="حذف النقطة المحددة (يبقى نقطتان على الأقل)"
                className="w-full px-1 py-1.5 rounded text-[10px] font-bold border text-center bg-[var(--studio-surface)] border-[var(--studio-border)] text-rose-600 hover:border-rose-500 disabled:opacity-40 whitespace-nowrap"
              >
                − حذف
              </button>
            </div>
            </div>

            {/* Right Column: Hex Bar + Color Wheel + H/S/L/A Sliders */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <div
                  className="w-3.5 h-3.5 rounded-[3px] border border-[var(--studio-border)] shrink-0"
                  style={{ backgroundColor: currentHex }}
                />
                <input
                  type="text"
                  value={hexDraft}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
                      handleSelectHex(e.target.value.trim());
                    }
                  }}
                  aria-label="Hex color"
                  className="flex-1 min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1 py-0.5 font-mono text-[10px] text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setColorMode((m) => (m === 'HSL' ? 'RGB' : 'HSL'))}
                  className="px-1 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[9.5px] font-mono text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] shrink-0"
                >
                  {colorMode}
                </button>
                {onActivateEyedropper && (
                  <button
                    type="button"
                    onClick={onActivateEyedropper}
                    title="قطارة سحب اللون من أي صورة داخل العمل (I)"
                    aria-label="Eyedropper"
                    className={`p-0.5 rounded border transition-colors shrink-0 cursor-pointer ${
                      isEyedropperActive
                        ? 'bg-[#0084ff] border-[#0084ff] text-white'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                    }`}
                  >
                    <Pipette className="w-3 h-3" />
                  </button>
                )}
                {onActivateFillTool && (
                  <button
                    type="button"
                    onClick={onActivateFillTool}
                    title="أداة التعبئة — تعبئة كل المحدد أو حسب اللون (G)"
                    aria-label="Fill Tool"
                    className={`p-0.5 rounded border transition-colors shrink-0 cursor-pointer ${
                      isFillToolActive
                        ? 'bg-[#0084ff] border-[#0084ff] text-white'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                    }`}
                  >
                    <PaintBucket className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex justify-center py-0.5">
                <div
                  ref={wheelRef}
                  onPointerDown={(e) => {
                    if (squareRef.current && squareRef.current.contains(e.target as Node)) return;
                    draggingMode.current = 'ring';
                    updateFromWheel(e.clientX, e.clientY);
                  }}
                  className="relative rounded-full cursor-crosshair flex items-center justify-center touch-none shrink-0"
                  style={{
                    width: `${wheelSize}px`,
                    height: `${wheelSize}px`,
                    background:
                      'conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                  }}
                >
                  <div className="w-[60px] h-[60px] rounded-full bg-[var(--studio-panel)] flex items-center justify-center">
                    <div
                      ref={squareRef}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        draggingMode.current = 'square';
                        updateFromSquare(e.clientX, e.clientY);
                      }}
                      className="relative w-[40px] h-[40px] rounded-[2px] border border-black/20 dark:border-white/20 overflow-hidden cursor-crosshair touch-none"
                      style={{
                        backgroundColor: `hsl(${color.h}, 100%, 50%)`,
                        backgroundImage:
                          'linear-gradient(to right, #808080, transparent), linear-gradient(to bottom, #ffffff 0%, transparent 50%, #000000 100%)',
                      }}
                    >
                      <div
                        className="w-2 h-2 rounded-full border-2 border-white shadow-[0_0_2px_rgba(0,0,0,0.9)] pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                        style={{
                          left: `${color.s}%`,
                          top: `${100 - color.l}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div
                    className="w-2.5 h-2.5 rounded-full border-2 border-white shadow-md pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${ringDotX}px`,
                      top: `${ringDotY}px`,
                      backgroundColor: `hsl(${color.h}, 100%, 50%)`,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                {colorMode === 'HSL' ? (
                  <>
                    <ChannelRow
                      label="H"
                      value={color.h}
                      min={0}
                      max={360}
                      gradient="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)"
                      onChange={(v) => applyColorChange({ ...color, h: v })}
                    />
                    <ChannelRow
                      label="S"
                      value={color.s}
                      min={0}
                      max={100}
                      gradient={`linear-gradient(to right, hsl(${color.h},0%,${color.l}%), hsl(${color.h},100%,${color.l}%))`}
                      onChange={(v) => applyColorChange({ ...color, s: v })}
                    />
                    <ChannelRow
                      label="L"
                      value={color.l}
                      min={0}
                      max={100}
                      gradient={`linear-gradient(to right, #000, hsl(${color.h},${color.s}%,50%), #fff)`}
                      onChange={(v) => applyColorChange({ ...color, l: v })}
                    />
                  </>
                ) : (
                  <>
                    <ChannelRow
                      label="R"
                      value={r}
                      min={0}
                      max={255}
                      gradient={`linear-gradient(to right, rgb(0,${g},${b}), rgb(255,${g},${b}))`}
                      onChange={(v) => {
                        const parsed = hexToHsl(
                          `#${v.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`,
                          color.a
                        );
                        if (parsed) applyColorChange(parsed);
                      }}
                    />
                    <ChannelRow
                      label="G"
                      value={g}
                      min={0}
                      max={255}
                      gradient={`linear-gradient(to right, rgb(${r},0,${b}), rgb(${r},255,${b}))`}
                      onChange={(v) => {
                        const parsed = hexToHsl(
                          `#${r.toString(16).padStart(2, '0')}${v.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`,
                          color.a
                        );
                        if (parsed) applyColorChange(parsed);
                      }}
                    />
                    <ChannelRow
                      label="B"
                      value={b}
                      min={0}
                      max={255}
                      gradient={`linear-gradient(to right, rgb(${r},${g},0), rgb(${r},${g},255))`}
                      onChange={(v) => {
                        const parsed = hexToHsl(
                          `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${v.toString(16).padStart(2, '0')}`,
                          color.a
                        );
                        if (parsed) applyColorChange(parsed);
                      }}
                    />
                  </>
                )}
                <ChannelRow
                  label="A"
                  value={color.a}
                  min={0}
                  max={100}
                  gradient={`linear-gradient(to right, transparent, ${currentHex})`}
                  checkerboard
                  onChange={(v) => {
                    applyColorChange({ ...color, a: v });
                    onChangeBrush({ opacity: Math.max(1, v) });
                    onChangeGradient({ ...gradient, opacity: Math.max(1, v) });
                  }}
                />
              </div>
            </div>
          </div>

          {/* Full-Width Gradient Spread Slider + Stop Circles directly below both panels */}
          <div dir="ltr" className="flex items-center gap-1.5 pt-0.5">
            <Sun className="w-3.5 h-3.5 text-[var(--studio-text-muted)] shrink-0" />
            <input
              type="range"
              min={5}
              max={100}
              value={gradient.intensity}
              onChange={(e) =>
                onChangeGradient({ ...gradient, intensity: Number(e.target.value) })
              }
              title="Gradient Spread / Point Density"
              className="studio-slider flex-1"
            />
            <div data-preserve-size="true" className="flex items-center gap-1.5 shrink-0">
              {gradient.stops.map((st, i) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setSelectedStopId(st.id);
                    const hsl = hexToHsl(st.color, color.a);
                    if (hsl) onChangeColor(hsl);
                  }}
                  onDoubleClick={() => handleRemoveStopById(st.id)}
                  title={`Stop ${i + 1}: ${st.color} (اضغط مرتين للحذف)`}
                  className={`w-[16px] h-[16px] p-0 m-0 rounded-full border cursor-pointer transition-transform ${
                    selectedStopId === st.id
                      ? 'border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent)] scale-105'
                      : 'border-[var(--studio-border)]'
                  }`}
                  style={{ backgroundColor: st.color }}
                />
              ))}
            </div>
          </div>

          {/* Per-Point Glow / Spread Size Control (تكبير وتصغير إشعاع النقطة المحددة) */}
          {selectedStop && (
            <div dir="rtl" className="flex items-center gap-1 text-[9.5px]">
              <span
                className="w-2.5 h-2.5 rounded-full border border-[var(--studio-border)] shrink-0"
                style={{ backgroundColor: selectedStop.color }}
              />
              <span className="text-[var(--studio-text-muted)] font-semibold whitespace-nowrap shrink-0">
                إشعاع النقطة
              </span>
              <button
                type="button"
                onClick={() => updateStopSpread(selectedStop.id, selectedStopSpread - 0.2)}
                title="تصغير إشعاع النقطة"
                className="w-4 h-4 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <input
                type="range"
                dir="ltr"
                min={15}
                max={300}
                step={5}
                value={Math.round(selectedStopSpread * 100)}
                onChange={(e) =>
                  updateStopSpread(selectedStop.id, Number(e.target.value) / 100)
                }
                title="تكبير وتصغير حجم إشعاع النقطة المحددة"
                className="studio-slider flex-1"
              />
              <button
                type="button"
                onClick={() => updateStopSpread(selectedStop.id, selectedStopSpread + 0.2)}
                title="تكبير إشعاع النقطة"
                className="w-4 h-4 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5" />
              </button>
              <input
                type="number"
                dir="ltr"
                min={15}
                max={300}
                value={Math.round(selectedStopSpread * 100)}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) {
                    updateStopSpread(selectedStop.id, clamp(v, 15, 300) / 100);
                  }
                }}
                aria-label="حجم إشعاع النقطة"
                className="w-9 text-center font-mono text-[9.5px] bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-0.5 text-[var(--studio-text)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          )}

          {/* Full-Width Row: 6 Icon-Only Gradient Modes side-by-side */}
          <div dir="ltr" className="grid grid-cols-6 gap-1">
            {GRADIENT_MODES.map((gm) => {
              const active = gradient.mode === gm.id;
              return (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => onChangeGradient({ ...gradient, mode: gm.id })}
                  title={`${gm.arLabel} (${gm.enLabel})`}
                  aria-label={`${gm.arLabel} (${gm.enLabel})`}
                  className={`h-6 rounded border flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)] text-[var(--studio-accent-text)]'
                      : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                  }`}
                >
                  {gm.glyph}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
};

interface ChannelRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  gradient: string;
  checkerboard?: boolean;
  onChange: (val: number) => void;
}

const ChannelRow: React.FC<ChannelRowProps> = ({
  label,
  value,
  min,
  max,
  gradient,
  checkerboard,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw = draft) => {
    const parsed = Math.round(Number(raw));
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed, min, max);
      setDraft(String(next));
      if (next !== value) onChange(next);
    } else {
      setDraft(String(value));
    }
  };

  return (
    <div className="flex items-center gap-1 text-[10px]">
      <input
        type="number"
        min={min}
        max={max}
        value={draft}
        title={label}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setDraft(e.target.value);
          const parsed = Math.round(Number(e.target.value));
          if (e.target.value !== '' && Number.isFinite(parsed)) {
            onChange(clamp(parsed, min, max));
          }
        }}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(String(value));
            e.currentTarget.blur();
          }
        }}
        className="w-7 text-right font-mono text-[10px] text-[var(--studio-text)] tabular-nums shrink-0 bg-transparent hover:bg-[var(--studio-surface)] focus:bg-[var(--studio-input)] border border-transparent hover:border-[var(--studio-border)] focus:border-[var(--studio-accent)] rounded px-0.5 focus:outline-none cursor-text [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <div
        title={label}
        className={`relative flex-1 h-3 rounded-[3px] border border-[var(--studio-border)] overflow-hidden ${
          checkerboard ? 'checkerboard-sm' : ''
        }`}
      >
        <div className="absolute inset-0" style={{ background: gradient }} />
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div
          className="w-1.5 h-full bg-white border border-black/70 pointer-events-none absolute top-0 -translate-x-1/2"
          style={{ left: `${((value - min) / (max - min)) * 100}%` }}
        />
      </div>
    </div>
  );
};

void (0 as unknown as BrushSettings);
