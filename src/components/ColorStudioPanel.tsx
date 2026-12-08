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
    'ring' | 'square' | 'grad-start' | 'grad-end' | { stopId: string } | null
  >(null);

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
    const parsed = hexToHsl(hex, color.a);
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
      onChangeGradient({
        ...gradient,
        stops: gradient.stops.map((s) =>
          s.id === mode.stopId ? { ...s, x: +nx.toFixed(3), y: +ny.toFixed(3) } : s
        ),
      });
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingMode.current) return;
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
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const handleAddStop = () => {
    if (gradient.stops.length >= 5) return;
    const id = `stop_${Date.now().toString(36)}`;
    const newStop = {
      id,
      color: currentHex,
      offset: 0.5,
      x: +(0.3 + Math.random() * 0.4).toFixed(2),
      y: +(0.3 + Math.random() * 0.4).toFixed(2),
    };
    onChangeGradient({
      ...gradient,
      stops: [...gradient.stops, newStop],
    });
    setSelectedStopId(id);
  };

  const handleRemoveStop = () => {
    if (gradient.stops.length <= 2) return;
    const filtered = gradient.stops.filter((s) => s.id !== selectedStopId);
    const nextStops =
      filtered.length < gradient.stops.length
        ? filtered
        : gradient.stops.slice(0, -1);
    onChangeGradient({
      ...gradient,
      stops: nextStops,
    });
    setSelectedStopId(nextStops[0].id);
  };

  const wheelSize = 104;
  const ringRadius = 44;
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

          <div className="flex flex-wrap gap-1">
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
                    className={`w-[20px] h-[20px] block rounded-[3px] border transition-transform hover:scale-105 ${
                      deleteSwatchMode
                        ? 'border-red-500/80 ring-1 ring-red-500/60'
                        : isSelected
                        ? 'border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent)] scale-105'
                        : 'border-black/15 dark:border-white/15'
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
                    className={`absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-600 text-white items-center justify-center shadow-sm z-10 ${
                      deleteSwatchMode ? 'flex' : 'hidden group-hover:flex'
                    }`}
                  >
                    <X className="w-2 h-2" strokeWidth={3} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 mx-auto">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPalettePage(idx)}
                  aria-label={`Palette page ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    palettePage === idx
                      ? 'w-3.5 bg-[var(--studio-accent)]'
                      : 'w-1.5 bg-[var(--studio-border)] hover:opacity-80'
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

        {/* 2. Interactive 6-Mode Gradient Studio Box (Directly above Color Wheel!) */}
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold text-[var(--studio-text-muted)]">
              Gradient Studio · التدرجات
            </span>
            <div className="flex items-center gap-1">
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

          {/* Interactive Draggable Gradient Preview Square */}
          <div
            ref={gradBoxRef}
            className="relative h-[68px] rounded-md checkerboard-dark border border-[var(--studio-border)] overflow-hidden touch-none"
          >
            <canvas
              ref={gradCanvasRef}
              width={216}
              height={68}
              className="w-full h-full block"
            />

            {/* Vector Line & Center Red Reference Frame matching mockup */}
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
                stroke="rgba(255,255,255,0.7)"
                strokeWidth="0.9"
                strokeDasharray="2.5 2.5"
              />
              <rect
                x="34"
                y="24"
                width="32"
                height="52"
                rx="4"
                fill="none"
                stroke="rgba(244, 63, 94, 0.8)"
                strokeWidth="1"
              />
            </svg>

            {/* Draggable Start / End / Multi-Point Stops */}
            {gradient.mode === 'point' ? (
              gradient.stops.map((stop) => (
                <button
                  key={stop.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedStopId(stop.id);
                    const hsl = hexToHsl(stop.color, color.a);
                    if (hsl) onChangeColor(hsl);
                    draggingMode.current = { stopId: stop.id };
                  }}
                  title="Drag point color node"
                  className={`absolute w-4 h-4 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                    selectedStopId === stop.id ? 'border-white scale-110 ring-2 ring-[#38bdf8]' : 'border-white/80'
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
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const first = gradient.stops[0];
                    if (first) {
                      setSelectedStopId(first.id);
                      const hsl = hexToHsl(first.color, color.a);
                      if (hsl) onChangeColor(hsl);
                    }
                    draggingMode.current = 'grad-start';
                  }}
                  title="Drag gradient start point"
                  className={`absolute w-4 h-4 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                    selectedStopId === gradient.stops[0]?.id
                      ? 'border-white ring-2 ring-[#38bdf8]'
                      : 'border-white/85'
                  }`}
                  style={{
                    left: `${gradient.startX * 100}%`,
                    top: `${gradient.startY * 100}%`,
                    backgroundColor: gradient.stops[0]?.color ?? '#1b6d96',
                  }}
                />
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const last = gradient.stops[gradient.stops.length - 1];
                    if (last) {
                      setSelectedStopId(last.id);
                      const hsl = hexToHsl(last.color, color.a);
                      if (hsl) onChangeColor(hsl);
                    }
                    draggingMode.current = 'grad-end';
                  }}
                  title="Drag gradient end point"
                  className={`absolute w-4 h-4 rounded-full border-2 -translate-x-1/2 -translate-y-1/2 cursor-grab shadow-md ${
                    selectedStopId === gradient.stops[gradient.stops.length - 1]?.id
                      ? 'border-white ring-2 ring-[#f472b6]'
                      : 'border-white/85'
                  }`}
                  style={{
                    left: `${gradient.endX * 100}%`,
                    top: `${gradient.endY * 100}%`,
                    backgroundColor:
                      gradient.stops[gradient.stops.length - 1]?.color ?? '#f43f5e',
                  }}
                />
              </>
            )}

            {/* + / - Stop Controls inside Preview Top-Right */}
            <div className="absolute top-1.5 right-1.5 flex flex-col gap-1">
              <button
                type="button"
                onClick={handleAddStop}
                title="Add gradient color stop"
                className="w-5 h-5 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleRemoveStop}
                title="Remove selected gradient color stop"
                className="w-5 h-5 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center"
              >
                <Minus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Gradient Stop Chips (click to select stop & edit via color wheel) */}
          <div className="flex items-center gap-1.5">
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
            <div className="flex items-center gap-1 shrink-0">
              {gradient.stops.map((st, i) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setSelectedStopId(st.id);
                    const hsl = hexToHsl(st.color, color.a);
                    if (hsl) onChangeColor(hsl);
                  }}
                  title={`Stop ${i + 1}: ${st.color}`}
                  className={`w-4 h-4 rounded-full border ${
                    selectedStopId === st.id
                      ? 'border-[var(--studio-accent)] ring-2 ring-[var(--studio-accent)]'
                      : 'border-[var(--studio-border)]'
                  }`}
                  style={{ backgroundColor: st.color }}
                />
              ))}
            </div>
          </div>

          {/* Single Horizontal Row: 6 Icon-Only Gradient Modes side-by-side */}
          <div className="grid grid-cols-6 gap-1">
            {GRADIENT_MODES.map((gm) => {
              const active = gradient.mode === gm.id;
              return (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => onChangeGradient({ ...gradient, mode: gm.id })}
                  title={`${gm.arLabel} (${gm.enLabel})`}
                  aria-label={`${gm.arLabel} (${gm.enLabel})`}
                  className={`h-7 rounded border flex items-center justify-center transition-colors ${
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

        <div className="h-px bg-[var(--studio-border-subtle)]" />

        {/* 3. Interactive HSL Color Wheel & Sliders */}
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <div
              className="w-5 h-5 rounded border border-[var(--studio-border)] shrink-0"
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
              className="w-full bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)]"
            />
            <button
              type="button"
              onClick={() => setColorMode((m) => (m === 'HSL' ? 'RGB' : 'HSL'))}
              className="px-1.5 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[10px] font-mono text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] shrink-0"
            >
              {colorMode}
            </button>
            {onActivateEyedropper && (
              <button
                type="button"
                onClick={onActivateEyedropper}
                title="قطارة سحب اللون من أي صورة داخل العمل (I)"
                aria-label="Eyedropper"
                className={`p-1 rounded border transition-colors shrink-0 cursor-pointer ${
                  isEyedropperActive
                    ? 'bg-[#0084ff] border-[#0084ff] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                }`}
              >
                <Pipette className="w-3.5 h-3.5" />
              </button>
            )}
            {onActivateFillTool && (
              <button
                type="button"
                onClick={onActivateFillTool}
                title="أداة التعبئة — تعبئة كل المحدد أو حسب اللون (G)"
                aria-label="Fill Tool"
                className={`p-1 rounded border transition-colors shrink-0 cursor-pointer ${
                  isFillToolActive
                    ? 'bg-[#0084ff] border-[#0084ff] text-white'
                    : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                }`}
              >
                <PaintBucket className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex justify-center">
            <div
              ref={wheelRef}
              onPointerDown={(e) => {
                if (squareRef.current && squareRef.current.contains(e.target as Node)) return;
                draggingMode.current = 'ring';
                updateFromWheel(e.clientX, e.clientY);
              }}
              className="relative rounded-full cursor-crosshair flex items-center justify-center touch-none"
              style={{
                width: `${wheelSize}px`,
                height: `${wheelSize}px`,
                background:
                  'conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
              }}
            >
              <div className="w-[74px] h-[74px] rounded-full bg-[var(--studio-panel)] flex items-center justify-center">
                <div
                  ref={squareRef}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    draggingMode.current = 'square';
                    updateFromSquare(e.clientX, e.clientY);
                  }}
                  className="relative w-[50px] h-[50px] rounded-[2px] border border-black/20 dark:border-white/20 overflow-hidden cursor-crosshair touch-none"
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
                className="w-3 h-3 rounded-full border-2 border-white shadow-md pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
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
}) => (
  <div className="flex items-center gap-1 text-[10.5px]">
    <span className="w-3 font-mono text-[var(--studio-text-muted)] shrink-0">{label}</span>
    <button
      type="button"
      onClick={() => onChange(clamp(value - 1, min, max))}
      className="w-4 h-4 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] flex items-center justify-center shrink-0"
    >
      -
    </button>
    <button
      type="button"
      onClick={() => onChange(clamp(value + 1, min, max))}
      className="w-4 h-4 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] flex items-center justify-center shrink-0"
    >
      +
    </button>
    <span className="w-6 text-right font-mono text-[10px] text-[var(--studio-text)] tabular-nums shrink-0">
      {value}
    </span>
    <div
      className={`relative flex-1 h-3.5 rounded-[3px] border border-[var(--studio-border)] overflow-hidden ${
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

void (0 as unknown as BrushSettings);
