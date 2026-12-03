import React, { useMemo, useRef, useState } from 'react';
import {
  DEFAULT_REVOLVE_3D_SETTINGS,
  ProfilePoint2D,
  REVOLVE_PROFILE_PRESETS,
  Revolve3DSettings,
  generateRevolve3DSvg,
} from '../utils/revolve3DSvg';
import {
  PROCEDURAL_TEXTURE_PRESETS,
  ProceduralTexturePresetId,
  ProceduralVectorTextureConfig,
} from '../utils/proceduralVectorTextures';
import {
  Box,
  Code2,
  Download,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Spline,
  Trash2,
  Undo2,
} from 'lucide-react';

interface Revolve3DSvgStudioProps {
  activeColorHex: string;
  proceduralTexture: ProceduralVectorTextureConfig;
  onChangeProceduralTexture: (next: ProceduralVectorTextureConfig) => void;
  onInsertRevolveSvg: (svgMarkup: string, label: string) => void;
  onExportHtmlCode: (svgMarkup: string, title: string) => void;
  onImportFromVectorPen?: () => ProfilePoint2D[] | null;
  onOpenMaterialForgeSvg?: () => void;
}

export const Revolve3DSvgStudio: React.FC<Revolve3DSvgStudioProps> = ({
  activeColorHex,
  proceduralTexture,
  onChangeProceduralTexture,
  onInsertRevolveSvg,
  onExportHtmlCode,
  onImportFromVectorPen,
  onOpenMaterialForgeSvg,
}) => {
  const [profile, setProfile] = useState<ProfilePoint2D[]>(() => [
    ...REVOLVE_PROFILE_PRESETS[0].points,
  ]);
  const [activePresetId, setActivePresetId] = useState<string>('pot-lid');
  const [settings, setSettings] = useState<Revolve3DSettings>(DEFAULT_REVOLVE_3D_SETTINGS);

  const profileSvgRef = useRef<SVGSVGElement | null>(null);
  const draggingNodeRef = useRef<number | null>(null);
  const orbitDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origRotX: number;
    origRotY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origRotX: 22,
    origRotY: -28,
  });

  const effectiveSettings = useMemo(
    () => ({
      ...settings,
      solidColor: settings.useProceduralTexture ? settings.solidColor : activeColorHex,
    }),
    [settings, activeColorHex]
  );

  const revolveResult = useMemo(
    () => generateRevolve3DSvg(profile, effectiveSettings, proceduralTexture, 440),
    [profile, effectiveSettings, proceduralTexture]
  );

  // Half-profile drawing pad coordinates: viewBox 0 0 220 150
  // Central axis at x = 110; user draws on RIGHT half (x: 110..208 => r: 0..1), left half shows live mirror ghost!
  const padW = 220;
  const padH = 150;
  const axisX = 110;
  const maxRpx = 92;
  const padTop = 10;
  const padInnerH = padH - 20;

  const ptToPad = (p: ProfilePoint2D) => ({
    x: axisX + p.r * maxRpx,
    y: padTop + p.y * padInnerH,
  });

  const clientToProfile = (clientX: number, clientY: number): ProfilePoint2D => {
    const svg = profileSvgRef.current;
    if (!svg) return { r: 0.3, y: 0.5 };
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * padW;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * padH;
    const r = Math.max(0, Math.min(0.95, Math.abs(sx - axisX) / maxRpx));
    const y = Math.max(0.03, Math.min(0.97, (sy - padTop) / padInnerH));
    return { r: Number(r.toFixed(3)), y: Number(y.toFixed(3)) };
  };

  const handlePadPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = clientToProfile(e.clientX, e.clientY);
    const screen = ptToPad(p);

    // Check if grabbing an existing node to sculpt it
    let hitIdx = -1;
    let bestD = 13;
    for (let i = 0; i < profile.length; i++) {
      const sp = ptToPad(profile[i]);
      const d = Math.hypot(sp.x - screen.x, sp.y - screen.y);
      if (d < bestD) {
        bestD = d;
        hitIdx = i;
      }
    }

    if (hitIdx >= 0) {
      draggingNodeRef.current = hitIdx;
    } else {
      // Append new point to the half-profile silhouette
      setActivePresetId('custom');
      setProfile((prev) => [...prev, p]);
      draggingNodeRef.current = profile.length;
    }
  };

  const handlePadPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingNodeRef.current === null) return;
    const idx = draggingNodeRef.current;
    const p = clientToProfile(e.clientX, e.clientY);
    setProfile((prev) => {
      if (idx < 0 || idx >= prev.length) return prev;
      const next = [...prev];
      next[idx] = p;
      return next;
    });
  };

  const handlePadPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingNodeRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([revolveResult.svgMarkup], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-3d-revolve-${activePresetId}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSelectMaterialPreset = (presetId: ProceduralTexturePresetId) => {
    const preset = PROCEDURAL_TEXTURE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSettings((s) => ({ ...s, useProceduralTexture: true }));
    onChangeProceduralTexture({
      ...proceduralTexture,
      preset: presetId,
      ...preset.defaults,
    });
  };

  const rightPolyline = profile
    .map((p) => {
      const sp = ptToPad(p);
      return `${sp.x.toFixed(1)},${sp.y.toFixed(1)}`;
    })
    .join(' ');

  const leftMirrorPolyline = profile
    .map((p) => {
      const sp = ptToPad(p);
      return `${(axisX - (sp.x - axisX)).toFixed(1)},${sp.y.toFixed(1)}`;
    })
    .join(' ');

  const svgDataUri = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(revolveResult.svgMarkup)}`,
    [revolveResult.svgMarkup]
  );

  const presetLabel =
    REVOLVE_PROFILE_PRESETS.find((p) => p.id === activePresetId)?.arName ?? 'مخصّص';

  return (
    <div className="flex flex-col gap-2 text-[10px]" dir="rtl">
      {/* 1. Live Interactive 3D SVG Orbit Preview */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[#141417] overflow-hidden flex flex-col">
        <div className="px-2 py-1 border-b border-white/10 flex items-center justify-between text-[9.5px] text-[#A1A1AA]">
          <span className="font-bold text-white flex items-center gap-1">
            <Box className="w-3 h-3 text-[#0084ff]" />
            <span>معاينة SVG 3D (اسحب للتدوير)</span>
          </span>
          <span className="font-mono text-emerald-400" dir="ltr">
            {revolveResult.polygonCount} poly · {revolveResult.kbSize} KB
          </span>
        </div>

        <div
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            orbitDragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              origRotX: settings.rotX,
              origRotY: settings.rotY,
            };
          }}
          onPointerMove={(e) => {
            if (!orbitDragRef.current.active) return;
            const dx = e.clientX - orbitDragRef.current.startX;
            const dy = e.clientY - orbitDragRef.current.startY;
            setSettings((prev) => ({
              ...prev,
              rotY: Math.max(-180, Math.min(180, Math.round(orbitDragRef.current.origRotY + dx * 0.8))),
              rotX: Math.max(-75, Math.min(75, Math.round(orbitDragRef.current.origRotX + dy * 0.65))),
            }));
          }}
          onPointerUp={(e) => {
            orbitDragRef.current.active = false;
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
          }}
          className="relative h-[168px] flex items-center justify-center cursor-grab active:cursor-grabbing select-none touch-none"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.08) 0%, rgba(12,12,15,0.98) 72%)',
          }}
        >
          <img
            src={svgDataUri}
            alt="3D Revolve SVG"
            draggable={false}
            className="w-40 h-40 object-contain pointer-events-none select-none"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSettings((s) => ({ ...s, rotX: 22, rotY: -28, rotZ: 0 }));
            }}
            title="إعادة ضبط زاوية الكاميرا"
            className="absolute top-1.5 left-1.5 p-1 rounded bg-black/50 hover:bg-black/80 text-white/75 hover:text-white border border-white/10 cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      {/* 2. Interactive Half-Profile Drawing Pad (ارسم نصف الشكل ليدور 360° حوالين نفسه) */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold text-[var(--studio-text)] flex items-center gap-1">
            <Spline className="w-3 h-3 text-[#0084ff]" />
            <span>ارسم نصف الشكل (يدور 360°)</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={profile.length <= 2}
              onClick={() => {
                setActivePresetId('custom');
                setProfile((prev) => prev.slice(0, -1));
              }}
              title="حذف آخر نقطة"
              className="p-1 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePresetId('custom');
                setProfile([
                  { r: 0.0, y: 0.14 },
                  { r: 0.45, y: 0.5 },
                  { r: 0.0, y: 0.88 },
                ]);
              }}
              title="بدء رسم نصف جديد"
              className="p-1 rounded bg-[var(--studio-surface)] hover:bg-rose-500/20 hover:text-rose-400 border border-[var(--studio-border)] cursor-pointer"
            >
              <Trash2 className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>

        <svg
          ref={profileSvgRef}
          viewBox={`0 0 ${padW} ${padH}`}
          onPointerDown={handlePadPointerDown}
          onPointerMove={handlePadPointerMove}
          onPointerUp={handlePadPointerUp}
          onPointerCancel={() => {
            draggingNodeRef.current = null;
          }}
          className="w-full h-[136px] rounded-md bg-[var(--studio-input)] border border-[var(--studio-border-subtle)] cursor-crosshair touch-none select-none"
        >
          {/* Central 360° Axis Line */}
          <line
            x1={axisX}
            y1={4}
            x2={axisX}
            y2={padH - 4}
            stroke="#0084ff"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <text x={axisX + 4} y={13} fontSize="7.5" fill="#0084ff" fontFamily="sans-serif">
            محور 360°
          </text>

          {/* Ghost mirrored left half so user immediately sees full silhouette */}
          {profile.length >= 2 && (
            <polyline
              points={leftMirrorPolyline}
              fill="none"
              stroke="rgba(148,163,184,0.35)"
              strokeWidth={1.3}
              strokeDasharray="3 3"
            />
          )}

          {/* Active drawn half profile on right side */}
          {profile.length >= 2 && (
            <polyline
              points={rightPolyline}
              fill="rgba(0,132,255,0.12)"
              stroke="#0084ff"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          )}

          {/* Interactive Draggable Control Nodes */}
          {profile.map((p, idx) => {
            const sp = ptToPad(p);
            return (
              <circle
                key={idx}
                cx={sp.x}
                cy={sp.y}
                r={3.8}
                fill={idx === 0 || idx === profile.length - 1 ? '#0084ff' : '#ffffff'}
                stroke="#0f172a"
                strokeWidth={1.2}
              />
            );
          })}
        </svg>

        {/* Starter Half-Profile Presets (Pot & Lid, Vase, Cup, Goblet, Bottle, Chess, Lamp) */}
        <div className="flex flex-wrap gap-1">
          {REVOLVE_PROFILE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setActivePresetId(preset.id);
                setProfile([...preset.points]);
              }}
              className={`px-1.5 py-0.5 rounded border text-[9px] font-bold transition-colors cursor-pointer ${
                activePresetId === preset.id
                  ? 'bg-[#0084ff] border-[#0084ff] text-white'
                  : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
              }`}
            >
              {preset.arName}
            </button>
          ))}
        </div>

        {onImportFromVectorPen && (
          <button
            type="button"
            onClick={() => {
              const imported = onImportFromVectorPen();
              if (imported && imported.length >= 2) {
                setActivePresetId('custom');
                setProfile(imported);
              }
            }}
            className="w-full py-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[9.5px] font-bold text-[var(--studio-text)] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>سحب مسار قلم الفيكتور كنصف شكل 3D</span>
          </button>
        )}
      </div>

      {/* 3. Material & Procedural Vector Texture Wrapping */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold text-[var(--studio-text)] flex items-center gap-1">
            <Layers className="w-3 h-3 text-[#0084ff]" />
            <span>خامة المتيريال (SVG متجه)</span>
          </span>
          <button
            type="button"
            onClick={() =>
              setSettings((s) => ({ ...s, useProceduralTexture: !s.useProceduralTexture }))
            }
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
              settings.useProceduralTexture
                ? 'bg-[#0084ff] border-[#0084ff] text-white'
                : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
            }`}
          >
            {settings.useProceduralTexture ? 'خامة إجرائية' : 'لون موحّد'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {PROCEDURAL_TEXTURE_PRESETS.slice(0, 8).map((p) => {
            const selected =
              settings.useProceduralTexture && proceduralTexture.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                title={p.arName}
                onClick={() => handleSelectMaterialPreset(p.id)}
                className={`p-1 rounded border flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                  selected
                    ? 'border-[#0084ff] bg-[#0084ff]/15 text-[var(--studio-text)] font-bold'
                    : 'border-[var(--studio-border)] bg-[var(--studio-surface)] text-[var(--studio-text-muted)]'
                }`}
              >
                <span
                  className="w-full h-3 rounded-xs border border-black/20"
                  style={{
                    background: `linear-gradient(135deg, ${p.defaults.baseColor}, ${p.defaults.darkColor})`,
                  }}
                />
                <span className="text-[8px] truncate w-full text-center">
                  {p.arName.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        {onOpenMaterialForgeSvg && (
          <button
            type="button"
            onClick={onOpenMaterialForgeSvg}
            className="w-full py-1 rounded border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[9.5px] font-bold text-[var(--studio-text)] cursor-pointer"
          >
            تخصيص الطبقات الـ 3 في صانع المتيريال ↗
          </button>
        )}
      </div>

      {/* 4. 3D Revolve Geometry & Lighting Sliders */}
      <div className="rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[9.5px] text-[var(--studio-text-muted)] w-16">زاوية الدوران</span>
          <input
            type="range"
            min={45}
            max={360}
            step={5}
            value={settings.revolveAngle}
            onChange={(e) =>
              setSettings((s) => ({ ...s, revolveAngle: Number(e.target.value) }))
            }
            className="studio-slider flex-1"
          />
          <span className="font-mono w-8 text-center" dir="ltr">
            {settings.revolveAngle}°
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[9.5px] text-[var(--studio-text-muted)] w-16">القطاعات</span>
          <input
            type="range"
            min={12}
            max={40}
            step={2}
            value={settings.radialSegments}
            onChange={(e) =>
              setSettings((s) => ({ ...s, radialSegments: Number(e.target.value) }))
            }
            className="studio-slider flex-1"
          />
          <span className="font-mono w-8 text-center" dir="ltr">
            {settings.radialSegments}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[9.5px] text-[var(--studio-text-muted)] w-16">اللمعان</span>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.specular}
            onChange={(e) =>
              setSettings((s) => ({ ...s, specular: Number(e.target.value) }))
            }
            className="studio-slider flex-1"
          />
          <span className="font-mono w-8 text-center" dir="ltr">
            {settings.specular}%
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, smoothProfile: !s.smoothProfile }))}
            className={`py-1 rounded border text-[9px] font-bold cursor-pointer ${
              settings.smoothProfile
                ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
            }`}
          >
            تنعيم المنحنى
          </button>
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, showWireframe: !s.showWireframe }))}
            className={`py-1 rounded border text-[9px] font-bold cursor-pointer ${
              settings.showWireframe
                ? 'bg-[var(--studio-accent)] border-[var(--studio-accent)] text-white'
                : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text-muted)]'
            }`}
          >
            شبكة المضلعات
          </button>
        </div>
      </div>

      {/* 5. Insert onto Canvas + Ready HTML Code + Download SVG 3D */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() =>
            onInsertRevolveSvg(revolveResult.svgMarkup, `SVG 3D · ${presetLabel}`)
          }
          className="col-span-2 px-2 py-1.5 rounded-md bg-[#0084ff] hover:bg-[#0073e6] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إدراج المجسم في الكانفاس (SVG 3D)</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onExportHtmlCode(revolveResult.svgMarkup, `مجسم SVG 3D — ${presetLabel}`)
          }
          className="px-2 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
        >
          <Code2 className="w-3 h-3" />
          <span>كود HTML جاهز</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadSvg}
          className="px-2 py-1.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] font-bold flex items-center justify-center gap-1 cursor-pointer"
        >
          <Download className="w-3 h-3" />
          <span>تنزيل SVG 3D</span>
        </button>
      </div>
    </div>
  );
};
