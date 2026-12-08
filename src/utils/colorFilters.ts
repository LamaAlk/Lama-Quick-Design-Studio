import { DEFAULT_EFFECTS, LayerEffects } from '../types/editor';
import { clamp, hexToRgb, rgbToHex } from './color';

export interface ImageColorFilterPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  category: 'cinematic' | 'mood' | 'duotone' | 'creative';
  swatchA: string;
  swatchB: string;
  effects: Partial<LayerEffects>;
}

export const IMAGE_COLOR_FILTER_PRESETS: ImageColorFilterPreset[] = [
  {
    id: 'original',
    nameAr: 'أصلي',
    nameEn: 'Original',
    category: 'cinematic',
    swatchA: '#334155',
    swatchB: '#94a3b8',
    effects: { ...DEFAULT_EFFECTS },
  },
  {
    id: 'warm-cinema',
    nameAr: 'سينمائي دافئ',
    nameEn: 'Warm Cinema',
    category: 'cinematic',
    swatchA: '#7c2d12',
    swatchB: '#fbbf24',
    effects: {
      contrast: 114,
      saturate: 112,
      temperature: 34,
      shadows: -12,
      highlights: 14,
      vibrance: 18,
    },
  },
  {
    id: 'teal-orange',
    nameAr: 'هوليوود أزرق/برتقالي',
    nameEn: 'Teal & Orange',
    category: 'cinematic',
    swatchA: '#0f766e',
    swatchB: '#f97316',
    effects: {
      contrast: 118,
      saturate: 118,
      temperature: 20,
      tintGM: -10,
      redBalance: 16,
      blueBalance: 14,
      vibrance: 24,
    },
  },
  {
    id: 'midnight-cyber',
    nameAr: 'أزرق ليلي',
    nameEn: 'Midnight Blue',
    category: 'cinematic',
    swatchA: '#020617',
    swatchB: '#38bdf8',
    effects: {
      brightness: 94,
      contrast: 120,
      temperature: -48,
      blueBalance: 26,
      shadows: -14,
      vibrance: 20,
    },
  },
  {
    id: 'golden-hour',
    nameAr: 'ساعة الغروب',
    nameEn: 'Golden Hour',
    category: 'mood',
    swatchA: '#b45309',
    swatchB: '#fde047',
    effects: {
      brightness: 106,
      contrast: 108,
      temperature: 54,
      tintGM: 10,
      vibrance: 26,
      tintColor: '#f59e0b',
      tintAmount: 14,
    },
  },
  {
    id: 'emerald-luxe',
    nameAr: 'زمردي فاخر',
    nameEn: 'Emerald Luxe',
    category: 'mood',
    swatchA: '#064e3b',
    swatchB: '#34d399',
    effects: {
      contrast: 115,
      temperature: -22,
      tintGM: -30,
      greenBalance: 18,
      shadows: -10,
      vibrance: 16,
    },
  },
  {
    id: 'rose-pastel',
    nameAr: 'وردي ناعم',
    nameEn: 'Rose Pastel',
    category: 'mood',
    swatchA: '#be185d',
    swatchB: '#fbcfe8',
    effects: {
      brightness: 108,
      contrast: 94,
      saturate: 106,
      tintGM: 38,
      temperature: 14,
      tintColor: '#f472b6',
      tintAmount: 16,
    },
  },
  {
    id: 'vintage-film',
    nameAr: 'فيلم كلاسيك',
    nameEn: 'Vintage Film',
    category: 'mood',
    swatchA: '#57534e',
    swatchB: '#d6b48c',
    effects: {
      contrast: 96,
      saturate: 84,
      sepia: 36,
      temperature: 22,
      shadows: 18,
      highlights: -10,
    },
  },
  {
    id: 'arctic-frost',
    nameAr: 'ثلجي بارد',
    nameEn: 'Arctic Frost',
    category: 'mood',
    swatchA: '#1e3a8a',
    swatchB: '#e0f2fe',
    effects: {
      brightness: 106,
      contrast: 110,
      saturate: 88,
      temperature: -55,
      highlights: 18,
      blueBalance: 20,
    },
  },
  {
    id: 'noir-bw',
    nameAr: 'أبيض وأسود درامي',
    nameEn: 'Dramatic B&W',
    category: 'cinematic',
    swatchA: '#09090b',
    swatchB: '#f4f4f5',
    effects: {
      grayscale: 100,
      contrast: 136,
      brightness: 102,
      shadows: -16,
      highlights: 14,
    },
  },
  {
    id: 'duotone-cyber',
    nameAr: 'ثنائي أزرق وذهبي',
    nameEn: 'Duotone Navy-Gold',
    category: 'duotone',
    swatchA: '#0c1f4a',
    swatchB: '#fbbf24',
    effects: {
      contrast: 112,
      duotoneEnabled: true,
      duotoneDark: '#0c1f4a',
      duotoneLight: '#fbbf24',
      duotoneAmount: 92,
    },
  },
  {
    id: 'duotone-neon',
    nameAr: 'ثنائي نيون وردي/سماوي',
    nameEn: 'Duotone Neon',
    category: 'duotone',
    swatchA: '#4c1d95',
    swatchB: '#22d3ee',
    effects: {
      contrast: 116,
      duotoneEnabled: true,
      duotoneDark: '#3b0764',
      duotoneLight: '#22d3ee',
      duotoneAmount: 90,
    },
  },
  {
    id: 'duotone-crimson',
    nameAr: 'ثنائي قرمزي داكن',
    nameEn: 'Duotone Crimson',
    category: 'duotone',
    swatchA: '#2a0814',
    swatchB: '#fb7185',
    effects: {
      contrast: 114,
      duotoneEnabled: true,
      duotoneDark: '#260612',
      duotoneLight: '#fb7185',
      duotoneAmount: 88,
    },
  },
  {
    id: 'duotone-emerald',
    nameAr: 'ثنائي أخضر ملكي',
    nameEn: 'Duotone Royal Green',
    category: 'duotone',
    swatchA: '#052e16',
    swatchB: '#6ee7b7',
    effects: {
      contrast: 112,
      duotoneEnabled: true,
      duotoneDark: '#052e16',
      duotoneLight: '#6ee7b7',
      duotoneAmount: 90,
    },
  },
  {
    id: 'hue-neon-violet',
    nameAr: 'تبديل نيون بنفسجي',
    nameEn: 'Violet Shift',
    category: 'creative',
    swatchA: '#581c87',
    swatchB: '#e879f9',
    effects: {
      hueRotate: 120,
      saturate: 138,
      contrast: 110,
      vibrance: 22,
    },
  },
  {
    id: 'hue-flip-180',
    nameAr: 'قلب الألوان 180°',
    nameEn: 'Chromatic Flip',
    category: 'creative',
    swatchA: '#0284c7',
    swatchB: '#f43f5e',
    effects: {
      hueRotate: 180,
      saturate: 124,
      contrast: 106,
    },
  },
  {
    id: 'negative-invert',
    nameAr: 'عكس سلبي',
    nameEn: 'Negative',
    category: 'creative',
    swatchA: '#18181b',
    swatchB: '#38bdf8',
    effects: {
      invert: 100,
      contrast: 108,
    },
  },
  {
    id: 'vivid-pop',
    nameAr: 'ألوان حيوية فائقة',
    nameEn: 'Vivid Pop',
    category: 'creative',
    swatchA: '#ec4899',
    swatchB: '#3b82f6',
    effects: {
      contrast: 116,
      saturate: 134,
      vibrance: 42,
      exposure: 6,
    },
  },
];

function parseHexRgbObj(hex: string, fallback: [number, number, number] = [0, 0, 0]): {
  r: number;
  g: number;
  b: number;
} {
  const rgb = hexToRgb(hex) ?? fallback;
  return { r: rgb[0], g: rgb[1], b: rgb[2] };
}

function rgbToHsl01(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hue2rgb(p: number, q: number, tInput: number): number {
  let t = tInput;
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hsl01ToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(clamp(l, 0, 1) * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(clamp(hue2rgb(p, q, h + 1 / 3), 0, 1) * 255),
    Math.round(clamp(hue2rgb(p, q, h), 0, 1) * 255),
    Math.round(clamp(hue2rgb(p, q, h - 1 / 3), 0, 1) * 255),
  ];
}

/**
 * Checks whether any pixel-level advanced color grading or live color replacement is active.
 */
export function hasAdvancedPixelEffects(effects: LayerEffects): boolean {
  return (
    (effects.exposure ?? 0) !== 0 ||
    (effects.highlights ?? 0) !== 0 ||
    (effects.shadows ?? 0) !== 0 ||
    (effects.temperature ?? 0) !== 0 ||
    (effects.tintGM ?? 0) !== 0 ||
    (effects.vibrance ?? 0) !== 0 ||
    (effects.redBalance ?? 0) !== 0 ||
    (effects.greenBalance ?? 0) !== 0 ||
    (effects.blueBalance ?? 0) !== 0 ||
    Boolean(effects.duotoneEnabled && (effects.duotoneAmount ?? 0) > 0) ||
    Boolean(effects.colorReplace?.enabled)
  );
}

/**
 * Single-pass fast pixel processor for non-destructive pro color grading, duotone & live color replacement preview.
 */
export function applyAdvancedColorGradingToCanvas(
  canvas: HTMLCanvasElement,
  effects: LayerEffects
): void {
  if (!hasAdvancedPixelEffects(effects)) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  if (w < 1 || h < 1) return;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const exposure = (effects.exposure ?? 0) / 100; // -1..1
  const expMult = exposure !== 0 ? Math.pow(2, exposure * 1.15) : 1;
  const highlights = (effects.highlights ?? 0) / 100;
  const shadows = (effects.shadows ?? 0) / 100;
  const temp = (effects.temperature ?? 0) / 100;
  const tintGM = (effects.tintGM ?? 0) / 100;
  const vibrance = (effects.vibrance ?? 0) / 100;
  const rBal = (effects.redBalance ?? 0) * 1.1;
  const gBal = (effects.greenBalance ?? 0) * 1.1;
  const bBal = (effects.blueBalance ?? 0) * 1.1;

  const useDuotone = Boolean(effects.duotoneEnabled && (effects.duotoneAmount ?? 0) > 0);
  const duoMix = clamp(effects.duotoneAmount ?? 85, 0, 100) / 100;
  const duoDark = useDuotone
    ? parseHexRgbObj(effects.duotoneDark || '#0b1d45', [11, 29, 69])
    : { r: 0, g: 0, b: 0 };
  const duoLight = useDuotone
    ? parseHexRgbObj(effects.duotoneLight || '#38bdf8', [56, 189, 248])
    : { r: 255, g: 255, b: 255 };

  const rep = effects.colorReplace?.enabled ? effects.colorReplace : null;
  const repFrom = rep ? parseHexRgbObj(rep.fromColor) : null;
  const repTo = rep ? parseHexRgbObj(rep.toColor) : null;
  const repToHsl = repTo ? rgbToHsl01(repTo.r, repTo.g, repTo.b) : null;
  const repFromHsl = repFrom ? rgbToHsl01(repFrom.r, repFrom.g, repFrom.b) : null;
  const repTol = rep ? clamp(rep.tolerance, 2, 180) * 2.15 : 0;
  const repFeather = rep ? Math.max(4, (clamp(rep.softness, 0, 100) / 100) * repTol * 0.85) : 0;
  const repOuter = repTol + repFeather;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;

    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    // 1. Live Color Replacement (runs first on original pixel colors so grading blends smoothly on top!)
    if (rep && repFrom && repTo && repToHsl && repFromHsl) {
      const dr = r - repFrom.r;
      const dg = g - repFrom.g;
      const db = b - repFrom.b;
      // Perceptually weighted RGB Euclidean distance
      const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.72;
      if (dist < repOuter) {
        const strength =
          dist <= repTol ? 1 : 1 - (dist - repTol) / Math.max(1, repOuter - repTol);
        const smoothStrength = strength * strength * (3 - 2 * strength);

        let tr = repTo.r;
        let tg = repTo.g;
        let tb = repTo.b;

        if (rep.preserveLuminance) {
          const [, , pL] = rgbToHsl01(r, g, b);
          // Shift pixel luminance relative to the source/target luminance ratio so shading stays realistic
          const deltaL = pL - repFromHsl[2];
          const nextL = clamp(repToHsl[2] + deltaL * 0.88, 0.02, 0.98);
          const converted = hsl01ToRgb(repToHsl[0], repToHsl[1], nextL);
          tr = converted[0];
          tg = converted[1];
          tb = converted[2];
        }

        r = r + (tr - r) * smoothStrength;
        g = g + (tg - g) * smoothStrength;
        b = b + (tb - b) * smoothStrength;
      }
    }

    // 2. Exposure
    if (expMult !== 1) {
      r *= expMult;
      g *= expMult;
      b *= expMult;
    }

    // 3. Highlights & Shadows recovery/boost
    if (highlights !== 0 || shadows !== 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (shadows !== 0) {
        const shadowWeight = (1 - lum) * (1 - lum);
        const shift = shadows * 78 * shadowWeight;
        r += shift;
        g += shift;
        b += shift;
      }
      if (highlights !== 0) {
        const hiWeight = lum * lum;
        const shift = highlights * 78 * hiWeight;
        r += shift;
        g += shift;
        b += shift;
      }
    }

    // 4. Temperature (Cool Blue <-> Warm Amber) & Tint (Green <-> Magenta) & RGB Channels
    if (temp !== 0 || tintGM !== 0 || rBal !== 0 || gBal !== 0 || bBal !== 0) {
      r += temp * 44 + tintGM * 22 + rBal;
      g += temp * 8 - tintGM * 30 + gBal;
      b += -temp * 46 + tintGM * 22 + bBal;
    }

    // 5. Smart Vibrance (boosts less-saturated pixels more than already-vivid ones)
    if (vibrance !== 0) {
      const cr = clamp(r, 0, 255);
      const cg = clamp(g, 0, 255);
      const cb = clamp(b, 0, 255);
      const maxC = Math.max(cr, cg, cb);
      const minC = Math.min(cr, cg, cb);
      const avg = (cr + cg + cb) / 3;
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const amt = vibrance * (1 - sat * 0.72) * 1.15;
      r = cr + (cr - avg) * amt;
      g = cg + (cg - avg) * amt;
      b = cb + (cb - avg) * amt;
    }

    // 6. Duotone Color Mapping
    if (useDuotone) {
      const lum = clamp((0.299 * r + 0.587 * g + 0.114 * b) / 255, 0, 1);
      const dr = duoDark.r + (duoLight.r - duoDark.r) * lum;
      const dg = duoDark.g + (duoLight.g - duoDark.g) * lum;
      const db = duoDark.b + (duoLight.b - duoDark.b) * lum;
      r = r + (dr - r) * duoMix;
      g = g + (dg - g) * duoMix;
      b = b + (db - b) * duoMix;
    }

    d[i] = clamp(Math.round(r), 0, 255);
    d[i + 1] = clamp(Math.round(g), 0, 255);
    d[i + 2] = clamp(Math.round(b), 0, 255);
  }

  ctx.putImageData(img, 0, 0);
}

/**
 * Helper to check whether pixel (px, py) on a layer canvas falls inside the page-space selectionMask.
 */
function isLayerPixelSelected(
  px: number,
  py: number,
  maskData: Uint8ClampedArray | null,
  maskW: number,
  maskH: number,
  layerX: number,
  layerY: number,
  scaleX: number,
  scaleY: number
): boolean {
  if (!maskData) return true;
  const wx = Math.round(layerX + px * scaleX);
  const wy = Math.round(layerY + py * scaleY);
  if (wx < 0 || wy < 0 || wx >= maskW || wy >= maskH) return false;
  return maskData[(wy * maskW + wx) * 4 + 3] > 20;
}

/**
 * Permanently replaces a specific color range on a raster canvas (with smooth edge feathering,
 * luminance preservation, and full selection-mask support).
 */
export function replaceColorOnCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    fromColor: string;
    toColor: string;
    tolerance: number;
    softness: number;
    preserveLuminance: boolean;
    selectionMask?: HTMLCanvasElement | null;
    layerX?: number;
    layerY?: number;
    scaleX?: number;
    scaleY?: number;
  }
): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;

  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  let maskData: Uint8ClampedArray | null = null;
  let maskW = 0;
  let maskH = 0;
  if (opts.selectionMask) {
    const mCtx = opts.selectionMask.getContext('2d', { willReadFrequently: true });
    if (mCtx) {
      maskW = opts.selectionMask.width;
      maskH = opts.selectionMask.height;
      maskData = mCtx.getImageData(0, 0, maskW, maskH).data;
    }
  }

  const fromRgb = parseHexRgbObj(opts.fromColor);
  const toRgb = parseHexRgbObj(opts.toColor);
  const fromHsl = rgbToHsl01(fromRgb.r, fromRgb.g, fromRgb.b);
  const toHsl = rgbToHsl01(toRgb.r, toRgb.g, toRgb.b);

  const tol = clamp(opts.tolerance, 2, 180) * 2.15;
  const feather = Math.max(4, (clamp(opts.softness, 0, 100) / 100) * tol * 0.85);
  const outer = tol + feather;

  const lx = opts.layerX ?? 0;
  const ly = opts.layerY ?? 0;
  const sx = opts.scaleX ?? 1;
  const sy = opts.scaleY ?? 1;

  let changed = 0;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4;
      if (d[i + 3] === 0) continue;
      if (maskData && !isLayerPixelSelected(px, py, maskData, maskW, maskH, lx, ly, sx, sy)) {
        continue;
      }

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      const dr = r - fromRgb.r;
      const dg = g - fromRgb.g;
      const db = b - fromRgb.b;
      const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.72;

      if (dist < outer) {
        const strength = dist <= tol ? 1 : 1 - (dist - tol) / Math.max(1, outer - tol);
        const smooth = strength * strength * (3 - 2 * strength);

        let tr = toRgb.r;
        let tg = toRgb.g;
        let tb = toRgb.b;

        if (opts.preserveLuminance) {
          const [, , pL] = rgbToHsl01(r, g, b);
          const deltaL = pL - fromHsl[2];
          const nextL = clamp(toHsl[2] + deltaL * 0.88, 0.02, 0.98);
          const conv = hsl01ToRgb(toHsl[0], toHsl[1], nextL);
          tr = conv[0];
          tg = conv[1];
          tb = conv[2];
        }

        d[i] = clamp(Math.round(r + (tr - r) * smooth), 0, 255);
        d[i + 1] = clamp(Math.round(g + (tg - g) * smooth), 0, 255);
        d[i + 2] = clamp(Math.round(b + (tb - b) * smooth), 0, 255);
        changed++;
      }
    }
  }

  if (changed > 0) {
    ctx.putImageData(img, 0, 0);
  }
  return changed;
}

/**
 * Multi-color palette swapper: simultaneously remaps multiple extracted colors in a single pass.
 */
export function swapPaletteColorsOnCanvas(
  canvas: HTMLCanvasElement,
  pairs: { from: string; to: string }[],
  opts: {
    tolerance: number;
    preserveLuminance: boolean;
    selectionMask?: HTMLCanvasElement | null;
    layerX?: number;
    layerY?: number;
    scaleX?: number;
    scaleY?: number;
  }
): number {
  const activePairs = pairs.filter((p) => p.from.toLowerCase() !== p.to.toLowerCase());
  if (activePairs.length === 0) return 0;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;

  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  let maskData: Uint8ClampedArray | null = null;
  let maskW = 0;
  let maskH = 0;
  if (opts.selectionMask) {
    const mCtx = opts.selectionMask.getContext('2d', { willReadFrequently: true });
    if (mCtx) {
      maskW = opts.selectionMask.width;
      maskH = opts.selectionMask.height;
      maskData = mCtx.getImageData(0, 0, maskW, maskH).data;
    }
  }

  const parsed = activePairs.map((p) => {
    const fromRgb = parseHexRgbObj(p.from);
    const toRgb = parseHexRgbObj(p.to);
    return {
      fromRgb,
      toRgb,
      fromHsl: rgbToHsl01(fromRgb.r, fromRgb.g, fromRgb.b),
      toHsl: rgbToHsl01(toRgb.r, toRgb.g, toRgb.b),
    };
  });

  const tol = clamp(opts.tolerance, 8, 160) * 2.2;
  const outer = tol * 1.45;
  const lx = opts.layerX ?? 0;
  const ly = opts.layerY ?? 0;
  const sx = opts.scaleX ?? 1;
  const sy = opts.scaleY ?? 1;

  let changed = 0;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4;
      if (d[i + 3] === 0) continue;
      if (maskData && !isLayerPixelSelected(px, py, maskData, maskW, maskH, lx, ly, sx, sy)) {
        continue;
      }

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      let bestIdx = -1;
      let bestDist = Infinity;

      for (let k = 0; k < parsed.length; k++) {
        const f = parsed[k].fromRgb;
        const dr = r - f.r;
        const dg = g - f.g;
        const db = b - f.b;
        const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.72;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = k;
        }
      }

      if (bestIdx !== -1 && bestDist < outer) {
        const pair = parsed[bestIdx];
        const strength = bestDist <= tol ? 1 : 1 - (bestDist - tol) / Math.max(1, outer - tol);
        const smooth = strength * strength * (3 - 2 * strength);

        let tr = pair.toRgb.r;
        let tg = pair.toRgb.g;
        let tb = pair.toRgb.b;

        if (opts.preserveLuminance) {
          const [, , pL] = rgbToHsl01(r, g, b);
          const nextL = clamp(pair.toHsl[2] + (pL - pair.fromHsl[2]) * 0.85, 0.02, 0.98);
          const conv = hsl01ToRgb(pair.toHsl[0], pair.toHsl[1], nextL);
          tr = conv[0];
          tg = conv[1];
          tb = conv[2];
        }

        d[i] = clamp(Math.round(r + (tr - r) * smooth), 0, 255);
        d[i + 1] = clamp(Math.round(g + (tg - g) * smooth), 0, 255);
        d[i + 2] = clamp(Math.round(b + (tb - b) * smooth), 0, 255);
        changed++;
      }
    }
  }

  if (changed > 0) {
    ctx.putImageData(img, 0, 0);
  }
  return changed;
}

/**
 * Extracts dominant distinct hex colors from a raster canvas so the user can pick & swap them in 1 click!
 */
export function extractDominantColorsFromCanvas(
  canvas: HTMLCanvasElement,
  maxColors = 8
): string[] {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const w = canvas.width;
  const h = canvas.height;
  if (w < 1 || h < 1) return [];

  const img = ctx.getImageData(0, 0, w, h).data;
  const step = Math.max(2, Math.floor(Math.sqrt((w * h) / 6000)));
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      if (img[idx + 3] < 90) continue;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const qr = Math.round(r / 28) * 28;
      const qg = Math.round(g / 28) * 28;
      const qb = Math.round(b / 28) * 28;
      const key = `${qr},${qg},${qb}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1 });
      }
    }
  }

  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .map((b) => ({
      r: Math.round(b.r / b.count),
      g: Math.round(b.g / b.count),
      b: Math.round(b.b / b.count),
    }));

  const distinct: { r: number; g: number; b: number }[] = [];
  for (const c of sorted) {
    const tooClose = distinct.some(
      (d) => Math.hypot(c.r - d.r, c.g - d.g, c.b - d.b) < 42
    );
    if (!tooClose) {
      distinct.push(c);
      if (distinct.length >= maxColors) break;
    }
  }

  return distinct.map((c) => rgbToHex(c.r, c.g, c.b));
}

/**
 * Smart Auto-Enhance: computes optimal contrast, exposure & vibrance adjustment based on canvas luminance histogram.
 */
export function computeAutoEnhanceEffects(canvas: HTMLCanvasElement): Partial<LayerEffects> {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { contrast: 112, vibrance: 20 };

  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const step = Math.max(2, Math.floor(Math.sqrt((w * h) / 4000)));
  let sumLum = 0;
  let count = 0;
  let minLum = 255;
  let maxLum = 0;

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 40) continue;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sumLum += lum;
      count++;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }
  }

  if (count === 0) return { contrast: 112, vibrance: 22 };

  const avgLum = sumLum / count;
  const span = Math.max(40, maxLum - minLum);

  const brightness = clamp(Math.round(100 + (128 - avgLum) * 0.22), 88, 122);
  const contrast = clamp(Math.round(100 + (220 - span) * 0.22), 104, 132);
  const shadows = avgLum < 95 ? 18 : 6;
  const highlights = avgLum > 175 ? -14 : 8;

  return {
    brightness,
    contrast,
    saturate: 108,
    vibrance: 24,
    shadows,
    highlights,
  };
}
