import React, { useEffect, useMemo, useState } from 'react';
import {
  BlendModeId,
  CodeStylePreset,
  DEFAULT_EFFECTS,
  DEFAULT_TRANSFORM_3D,
  EditorLayer,
  LayerEffects,
  Transform3D,
} from '../types/editor';
import { getDefaultCodeStylePresets } from '../utils/codeStyleEngine';
import {
  BookmarkPlus,
  Box,
  Check,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';

export type EffectLibraryCategory = 'all' | 'color' | 'neon' | '3d' | 'blend' | 'saved';

export interface ReadyEffectPreset {
  id: string;
  name: string;
  category: Exclude<EffectLibraryCategory, 'all'>;
  swatchBg: string;
  badge?: string;
  effects?: Partial<LayerEffects>;
  blendMode?: BlendModeId;
  opacity?: number;
  transform3d?: Partial<Transform3D>;
  codeStyleId?: string;
  isCustom?: boolean;
}

const CUSTOM_EFFECTS_STORAGE_KEY = 'lama_custom_effect_presets_v1';

const BUILTIN_EFFECT_PRESETS: ReadyEffectPreset[] = [
  // --- Color & Filter Ready-Made Styles ---
  {
    id: 'fx-cinematic-warm',
    name: 'سينمائي دافئ',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #b45309 0%, #f59e0b 55%, #1c1917 100%)',
    badge: 'لون',
    effects: {
      brightness: 103,
      contrast: 122,
      saturate: 118,
      hueRotate: -4,
      blur: 0,
      invert: 0,
      sepia: 18,
      grayscale: 0,
      tintColor: '#d97706',
      tintAmount: 14,
    },
  },
  {
    id: 'fx-noir-bw',
    name: 'أبيض وأسود حاد',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #09090b 0%, #71717a 52%, #fafafa 100%)',
    badge: 'أحادي',
    effects: {
      brightness: 104,
      contrast: 148,
      saturate: 0,
      hueRotate: 0,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 100,
      tintColor: '#18181b',
      tintAmount: 0,
    },
  },
  {
    id: 'fx-vintage-film',
    name: 'فينتاج كلاسيك',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #78350f 0%, #d6b88d 60%, #451a03 100%)',
    badge: 'فيلم',
    effects: {
      brightness: 96,
      contrast: 112,
      saturate: 84,
      hueRotate: 0,
      blur: 0,
      invert: 0,
      sepia: 66,
      grayscale: 0,
      tintColor: '#92400e',
      tintAmount: 14,
    },
  },
  {
    id: 'fx-luxury-gold',
    name: 'ذهبي فخم',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #3f2e12 0%, #c8a96a 55%, #fef3c7 100%)',
    badge: 'ذهبي',
    effects: {
      brightness: 105,
      contrast: 120,
      saturate: 124,
      hueRotate: 0,
      blur: 0,
      invert: 0,
      sepia: 32,
      grayscale: 0,
      tintColor: '#c8a96a',
      tintAmount: 22,
    },
  },
  {
    id: 'fx-cyber-violet',
    name: 'سايبر بنفسجي',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #4c1d95 0%, #a855f7 55%, #ec4899 100%)',
    badge: 'نيون',
    effects: {
      brightness: 102,
      contrast: 132,
      saturate: 155,
      hueRotate: -24,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#7c3aed',
      tintAmount: 24,
    },
  },
  {
    id: 'fx-frost-blur',
    name: 'تجميد زجاجي',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #0ea5e9 0%, #bae6fd 55%, #f8fafc 100%)',
    badge: 'ضبابي',
    effects: {
      brightness: 112,
      contrast: 92,
      saturate: 85,
      hueRotate: 0,
      blur: 5,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#bae6fd',
      tintAmount: 18,
    },
  },
  {
    id: 'fx-midnight-blue',
    name: 'أزرق ليلي عميق',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 60%, #38bdf8 100%)',
    badge: 'ليلي',
    effects: {
      brightness: 88,
      contrast: 128,
      saturate: 118,
      hueRotate: 8,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#1d4ed8',
      tintAmount: 28,
    },
  },
  {
    id: 'fx-hdr-drama',
    name: 'تباين درامي HDR',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #18181b 0%, #ef4444 45%, #facc15 100%)',
    badge: 'HDR',
    effects: {
      brightness: 102,
      contrast: 152,
      saturate: 136,
      hueRotate: 0,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#1b6d96',
      tintAmount: 0,
    },
  },
  {
    id: 'fx-pastel-soft',
    name: 'باستيل ناعم',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #f9a8d4 0%, #fde68a 55%, #a5f3fc 100%)',
    badge: 'ناعم',
    effects: {
      brightness: 114,
      contrast: 88,
      saturate: 116,
      hueRotate: 6,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#f472b6',
      tintAmount: 15,
    },
  },
  {
    id: 'fx-emerald',
    name: 'زمردي طبيعي',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #064e3b 0%, #10b981 60%, #a7f3d0 100%)',
    badge: 'أخضر',
    effects: {
      brightness: 100,
      contrast: 118,
      saturate: 126,
      hueRotate: 22,
      blur: 0,
      invert: 0,
      sepia: 0,
      grayscale: 0,
      tintColor: '#059669',
      tintAmount: 18,
    },
  },
  {
    id: 'fx-negative-art',
    name: 'عكس فني',
    category: 'color',
    swatchBg: 'linear-gradient(135deg, #020617 0%, #06b6d4 50%, #f43f5e 100%)',
    badge: 'عكس',
    effects: {
      brightness: 102,
      contrast: 118,
      saturate: 110,
      hueRotate: 0,
      blur: 0,
      invert: 100,
      sepia: 0,
      grayscale: 0,
      tintColor: '#1b6d96',
      tintAmount: 0,
    },
  },

  // --- Multi-Layer Neon & Frosted Glass Code Styles ---
  {
    id: 'code-neon-supercharged',
    name: 'نيون ذهبي متوهج',
    category: 'neon',
    swatchBg: 'radial-gradient(circle at 40% 40%, #fef08a 0%, #eab308 42%, #18181b 100%)',
    badge: '5 طبقات',
    codeStyleId: 'neon-supercharged',
  },
  {
    id: 'code-cyber-cyan',
    name: 'نيون سماوي سايبر',
    category: 'neon',
    swatchBg: 'radial-gradient(circle at 40% 40%, #e0f2fe 0%, #38bdf8 45%, #0f172a 100%)',
    badge: '5 طبقات',
    codeStyleId: 'cyber-cyan-neon',
  },
  {
    id: 'code-smoked-glass',
    name: 'زجاج دخاني ضبابي',
    category: 'neon',
    swatchBg: 'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, #3f3f46 50%, #18181b 100%)',
    badge: 'زجاج',
    codeStyleId: 'smoked-glass',
  },
  {
    id: 'code-purple-3d-glass',
    name: 'زجاج بنفسجي 3D',
    category: 'neon',
    swatchBg: 'linear-gradient(135deg, #c4b5fd 0%, #6d54f5 50%, #1e1b4b 100%)',
    badge: '3D زجاج',
    codeStyleId: 'purple-3d-glass',
  },

  // --- 3D Perspective & Depth Presets ---
  {
    id: '3d-tilt-right',
    name: 'بطاقة 3D مائلة يمين',
    category: '3d',
    swatchBg: 'linear-gradient(125deg, #27272a 0%, #c8a96a 55%, #18181b 100%)',
    badge: '3D',
    transform3d: {
      rotateX: 12,
      rotateY: -24,
      rotateZ: -3,
      perspective: 850,
      depthShadow: 24,
      sheen: 48,
    },
  },
  {
    id: '3d-tilt-left',
    name: 'بطاقة 3D مائلة يسار',
    category: '3d',
    swatchBg: 'linear-gradient(235deg, #27272a 0%, #c8a96a 55%, #18181b 100%)',
    badge: '3D',
    transform3d: {
      rotateX: 12,
      rotateY: 24,
      rotateZ: 3,
      perspective: 850,
      depthShadow: 24,
      sheen: 48,
    },
  },
  {
    id: '3d-isometric',
    name: 'منظور أيزومتريك',
    category: '3d',
    swatchBg: 'linear-gradient(135deg, #18181b 0%, #52525b 48%, #f4f4f5 100%)',
    badge: 'Iso',
    transform3d: {
      rotateX: 28,
      rotateY: -28,
      rotateZ: 8,
      perspective: 900,
      depthShadow: 34,
      sheen: 62,
    },
  },
  {
    id: '3d-float-gloss',
    name: 'إبراز ولمعان 3D',
    category: '3d',
    swatchBg: 'linear-gradient(160deg, #fafafa 0%, #71717a 45%, #09090b 100%)',
    badge: 'لمعان',
    transform3d: {
      rotateX: 8,
      rotateY: 0,
      rotateZ: 0,
      perspective: 1050,
      depthShadow: 18,
      sheen: 72,
    },
  },

  // --- Blend Mode Lighting Presets ---
  {
    id: 'blend-glow-lighter',
    name: 'توهج إضائي (Lighter)',
    category: 'blend',
    swatchBg: 'radial-gradient(circle, #fffbeb 0%, #f59e0b 50%, #1c1917 100%)',
    badge: 'دمج',
    blendMode: 'lighter',
    effects: { brightness: 112, contrast: 115 },
  },
  {
    id: 'blend-hard-light',
    name: 'إضاءة قوية (Hard Light)',
    category: 'blend',
    swatchBg: 'linear-gradient(135deg, #f43f5e 0%, #fbbf24 55%, #0f172a 100%)',
    badge: 'دمج',
    blendMode: 'hard-light',
    effects: { contrast: 122, saturate: 118 },
  },
  {
    id: 'blend-shadow-multiply',
    name: 'ظل ودمج داكن (Multiply)',
    category: 'blend',
    swatchBg: 'linear-gradient(135deg, #1e293b 0%, #475569 50%, #020617 100%)',
    badge: 'ظل',
    blendMode: 'multiply',
    opacity: 92,
  },
  {
    id: 'blend-screen-soft',
    name: 'إشراقة ضوئية (Screen)',
    category: 'blend',
    swatchBg: 'linear-gradient(135deg, #fef9c3 0%, #38bdf8 55%, #1e3a8a 100%)',
    badge: 'إشراق',
    blendMode: 'screen',
    opacity: 94,
  },
  {
    id: 'blend-color-dodge',
    name: 'توهج ساطع (Dodge)',
    category: 'blend',
    swatchBg: 'linear-gradient(135deg, #ffffff 0%, #f472b6 50%, #4c1d95 100%)',
    badge: 'سطوع',
    blendMode: 'color-dodge',
    effects: { contrast: 112, saturate: 125 },
  },
];

function isEffectsModified(fx: LayerEffects): boolean {
  return (
    fx.brightness !== DEFAULT_EFFECTS.brightness ||
    fx.contrast !== DEFAULT_EFFECTS.contrast ||
    fx.saturate !== DEFAULT_EFFECTS.saturate ||
    fx.hueRotate !== DEFAULT_EFFECTS.hueRotate ||
    fx.blur !== DEFAULT_EFFECTS.blur ||
    fx.invert !== DEFAULT_EFFECTS.invert ||
    fx.sepia !== DEFAULT_EFFECTS.sepia ||
    fx.grayscale !== DEFAULT_EFFECTS.grayscale ||
    fx.tintAmount !== DEFAULT_EFFECTS.tintAmount
  );
}

function is3DModified(t3d?: Transform3D): boolean {
  if (!t3d) return false;
  return (
    t3d.rotateX !== 0 ||
    t3d.rotateY !== 0 ||
    t3d.rotateZ !== 0 ||
    t3d.depthShadow !== 0 ||
    t3d.sheen !== 0
  );
}

function buildSwatchForLayer(layer: EditorLayer): string {
  const fx = layer.effects;
  const c1 = fx.tintAmount > 0 ? fx.tintColor : fx.grayscale > 50 ? '#71717a' : '#c8a96a';
  const c2 = fx.sepia > 30 ? '#78350f' : fx.invert > 50 ? '#06b6d4' : '#18181b';
  return `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
}

interface EffectsPresetLibraryProps {
  layers: EditorLayer[];
  activeLayer: EditorLayer | null;
  onUpdateLayer: (id: string, patch: Partial<EditorLayer>) => void;
  onUpdateLayerEffects: (id: string, patch: Partial<LayerEffects>) => void;
  onUpdateLayer3D: (id: string, patch: Partial<Transform3D>) => void;
  onResetLayer3D: (id: string) => void;
  onApplyCodeStyleToActiveLayer: (preset: CodeStylePreset, separateLayers: boolean) => void;
}

export const EffectsPresetLibrary: React.FC<EffectsPresetLibraryProps> = ({
  layers,
  activeLayer,
  onUpdateLayer,
  onUpdateLayerEffects,
  onUpdateLayer3D,
  onResetLayer3D,
  onApplyCodeStyleToActiveLayer,
}) => {
  const [category, setCategory] = useState<EffectLibraryCategory>('all');
  const [customPresets, setCustomPresets] = useState<ReadyEffectPreset[]>(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_EFFECTS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [saveName, setSaveName] = useState<string>('');
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const codeStyleMap = useMemo(() => {
    const map = new Map<string, CodeStylePreset>();
    for (const p of getDefaultCodeStylePresets()) {
      map.set(p.id, p);
    }
    return map;
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_EFFECTS_STORAGE_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore storage quota errors
    }
  }, [customPresets]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleApplyPreset = (preset: ReadyEffectPreset) => {
    if (!activeLayer) {
      flashNote('اختر طبقة أولاً لتطبيق النمط التأثيري عليها');
      return;
    }

    if (preset.codeStyleId) {
      const codePreset = codeStyleMap.get(preset.codeStyleId);
      if (codePreset) {
        onApplyCodeStyleToActiveLayer(codePreset, false);
        setAppliedId(preset.id);
        flashNote(`تم تطبيق «${preset.name}» ✓`);
      }
      return;
    }

    if (preset.effects) {
      onUpdateLayerEffects(activeLayer.id, { ...DEFAULT_EFFECTS, ...preset.effects });
    }
    if (preset.blendMode !== undefined || preset.opacity !== undefined) {
      const patch: Partial<EditorLayer> = {};
      if (preset.blendMode !== undefined) patch.blendMode = preset.blendMode;
      if (preset.opacity !== undefined) patch.opacity = preset.opacity;
      onUpdateLayer(activeLayer.id, patch);
    }
    if (preset.transform3d) {
      onUpdateLayer3D(activeLayer.id, { ...DEFAULT_TRANSFORM_3D, ...preset.transform3d });
    }

    setAppliedId(preset.id);
    flashNote(`تم تطبيق «${preset.name}» ✓`);
  };

  const handleResetAll = () => {
    if (!activeLayer) return;
    onUpdateLayerEffects(activeLayer.id, { ...DEFAULT_EFFECTS });
    onUpdateLayer(activeLayer.id, { blendMode: 'source-over', opacity: 100 });
    onResetLayer3D(activeLayer.id);
    setAppliedId(null);
    flashNote('تمت إعادة الطبقة إلى الوضع الأصلي');
  };

  // Save active layer's current effects + blend + 3D as a reusable ready-made style preset
  const handleSaveCurrentAsPreset = () => {
    if (!activeLayer) {
      flashNote('اختر طبقة تحتوي على تأثير لحفظه كنمط جاهز');
      return;
    }
    const label = saveName.trim() || `نمطي الجاهز #${customPresets.length + 1}`;
    const newPreset: ReadyEffectPreset = {
      id: `custom-fx-${Date.now()}`,
      name: label,
      category: 'saved',
      swatchBg: buildSwatchForLayer(activeLayer),
      badge: is3DModified(activeLayer.transform3d) ? '3D+تأثير' : 'مخصص',
      effects: { ...activeLayer.effects },
      blendMode: activeLayer.blendMode,
      opacity: activeLayer.opacity,
      transform3d: activeLayer.transform3d ? { ...activeLayer.transform3d } : undefined,
      isCustom: true,
    };
    setCustomPresets((prev) => [newPreset, ...prev].slice(0, 32));
    setSaveName('');
    setCategory('saved');
    flashNote(`تم حفظ «${label}» في مكتبة التأثيرات الجاهزة ✓`);
  };

  // Scan ALL layers in the current design & convert every used effect / 3D / blend setup into ready-made presets!
  const handleExtractAllUsedFromDesign = () => {
    const extracted: ReadyEffectPreset[] = [];
    const seenSignatures = new Set(
      customPresets.map((p) =>
        JSON.stringify({ e: p.effects, b: p.blendMode, o: p.opacity, t: p.transform3d })
      )
    );

    for (const layer of layers) {
      const hasFx = isEffectsModified(layer.effects);
      const has3d = is3DModified(layer.transform3d);
      const hasBlend = layer.blendMode !== 'source-over' || layer.opacity < 100;
      if (!hasFx && !has3d && !hasBlend) continue;

      const sig = JSON.stringify({
        e: layer.effects,
        b: layer.blendMode,
        o: layer.opacity,
        t: layer.transform3d,
      });
      if (seenSignatures.has(sig)) continue;
      seenSignatures.add(sig);

      extracted.push({
        id: `used-fx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `نمط · ${layer.name.slice(0, 18)}`,
        category: 'saved',
        swatchBg: buildSwatchForLayer(layer),
        badge: has3d ? '3D+نمط' : 'مستخدم',
        effects: { ...layer.effects },
        blendMode: layer.blendMode,
        opacity: layer.opacity,
        transform3d: layer.transform3d ? { ...layer.transform3d } : undefined,
        isCustom: true,
      });
    }

    if (extracted.length === 0) {
      flashNote('عدّل أي تأثير أو 3D على طبقة أولاً ثم اضغط هنا لتحويله فوراً لنمط جاهز');
      return;
    }

    setCustomPresets((prev) => [...extracted, ...prev].slice(0, 36));
    setCategory('saved');
    flashNote(`تم تحويل ${extracted.length} تأثير مستخدم إلى أنماط جاهزة ✓`);
  };

  const handleDeleteCustomPreset = (id: string) => {
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const visiblePresets = useMemo(() => {
    const combined = [...customPresets, ...BUILTIN_EFFECT_PRESETS];
    if (category === 'all') return combined;
    return combined.filter((p) => p.category === category);
  }, [customPresets, category]);

  return (
    <div dir="rtl" className="flex flex-col gap-2">
      {/* Top Action Bar: Save Current Effect + Extract All Used + Reset */}
      <div className="rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border)] p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[var(--studio-text)]">
            <Sparkles className="w-3.5 h-3.5 text-[#c8a96a]" />
            <span>مكتبة التأثيرات الجاهزة ({BUILTIN_EFFECT_PRESETS.length + customPresets.length})</span>
          </div>
          <button
            type="button"
            onClick={handleResetAll}
            disabled={!activeLayer}
            title="إزالة التأثيرات وإعادة الطبقة للأصل"
            className="px-1.5 py-0.5 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[9.5px] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>أصلي</span>
          </button>
        </div>

        {/* Convert Current / Used Effects into Ready-Made Preset */}
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="اسم النمط الجديد (اختياري)..."
            className="flex-1 min-w-0 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-2 py-1 text-[10px] text-[var(--studio-text)] placeholder-[var(--studio-text-muted)] focus:outline-none focus:border-[#c8a96a]"
          />
          <button
            type="button"
            onClick={handleSaveCurrentAsPreset}
            disabled={!activeLayer}
            title="حفظ تأثير الطبقة الحالية كنمط جاهز في المكتبة"
            className="px-2 py-1 rounded bg-[#c8a96a] hover:bg-[#d8bc82] text-[#141518] text-[10px] font-bold flex items-center gap-1 whitespace-nowrap disabled:opacity-40 cursor-pointer"
          >
            <BookmarkPlus className="w-3 h-3" />
            <span>حفظ الحالي</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExtractAllUsedFromDesign}
          className="w-full py-1 px-2 rounded bg-[var(--studio-panel-alt)] hover:bg-[var(--studio-surface-hover)] border border-dashed border-[#c8a96a]/55 text-[10px] font-semibold text-[var(--studio-accent-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Wand2 className="w-3 h-3 text-[#c8a96a]" />
          <span>تحويل كل ما استخدمته في التصميم لأنماط جاهزة</span>
        </button>

        {statusNote && (
          <div className="px-2 py-1 rounded bg-emerald-600/15 border border-emerald-500/35 text-emerald-400 text-[9.5px] font-semibold text-center">
            {statusNote}
          </div>
        )}
      </div>

      {/* Category Filter Tabs (Zero Scrollbar) */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'all', label: 'الكل' },
            { id: 'saved', label: `محفوظاتي (${customPresets.length})` },
            { id: 'color', label: 'لوني' },
            { id: 'neon', label: 'نيون وزجاج' },
            { id: '3d', label: '3D' },
            { id: 'blend', label: 'إضاءة ودمج' },
          ] as { id: EffectLibraryCategory; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-2 py-1 rounded-md text-[9.5px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
              category === tab.id
                ? 'bg-[#c8a96a] text-[#141518] border-[#c8a96a]'
                : 'bg-[var(--studio-surface)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] border-[var(--studio-border)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Visual Preset Cards Grid */}
      {visiblePresets.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--studio-border)] p-4 text-center text-[10px] text-[var(--studio-text-muted)]">
          لا توجد أنماط محفوظة بعد — عدّل أي تأثير واضغط «حفظ الحالي» أو «تحويل كل ما استخدمته».
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {visiblePresets.map((preset) => {
            const isApplied = appliedId === preset.id;
            return (
              <div
                key={preset.id}
                className={`group relative rounded-lg overflow-hidden border transition-all ${
                  isApplied
                    ? 'border-[#c8a96a] ring-1 ring-[#c8a96a]'
                    : 'border-[var(--studio-border)] hover:border-[#c8a96a]/75'
                } bg-[var(--studio-surface)]`}
              >
                <button
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="w-full text-right block cursor-pointer"
                >
                  {/* Visual Preview Swatch */}
                  <div
                    className="h-11 w-full relative flex items-center justify-center overflow-hidden"
                    style={{ background: preset.swatchBg }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white/20 backdrop-blur-[2px] border border-white/35 flex items-center justify-center text-white shadow">
                      {preset.category === '3d' ? (
                        <Box className="w-3 h-3" />
                      ) : preset.category === 'neon' ? (
                        <Sparkles className="w-3 h-3" />
                      ) : (
                        <Palette className="w-3 h-3" />
                      )}
                    </span>

                    {preset.badge && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[8px] font-bold leading-none">
                        {preset.badge}
                      </span>
                    )}

                    {isApplied && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#c8a96a] text-[#141518] flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {/* Preset Name */}
                  <div className="px-2 py-1.5 bg-[var(--studio-panel-alt)] flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-[var(--studio-text)] truncate">
                      {preset.name}
                    </span>
                  </div>
                </button>

                {preset.isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCustomPreset(preset.id);
                    }}
                    title="حذف النمط المحفوظ"
                    className="absolute top-1 left-1 p-1 rounded-full bg-black/75 hover:bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
