import { clamp, hexToRgb } from './color';

export type AnimalHidePresetId =
  | 'crocodile'
  | 'python'
  | 'cowhide'
  | 'ostrich'
  | 'pony_hair'
  | 'suede'
  | 'morocco_antique';

export type HeightSourceMode = 'procedural' | 'from_color' | 'custom_image';
export type ColorSourceMode = 'procedural' | 'custom_image';

export interface AnimalLeatherConfig {
  preset: AnimalHidePresetId;
  seed: number;
  tiling: number; // 1..4

  // Layer 1: Color / Albedo Map (خامة اللون)
  colorSource: ColorSourceMode;
  baseColor: string;
  valleyColor: string;
  peakColor: string;
  colorVariation: number; // 0..100

  // Layer 2: Peak & Valley Height Map (خامة القمة والقاع: غامق=قاع، فاتح=قمة)
  heightSource: HeightSourceMode;
  heightDepth: number; // 0..100 (controls 3D displacement + normal strength)
  heightContrast: number; // 20..200
  heightInvert: boolean;
  scaleSize: number; // 15..100 (cell / scale / pebble size)
  valleyWidth: number; // 10..90 (crevice width)

  // Layer 3: Support Factors (عوامل الدعم: الشعر، المسام، التجاعيد، اللمعان، التجليد)
  hairDensity: number; // 0..100
  hairLength: number; // 4..34
  hairAngle: number; // 0..360 deg
  hairColor: string;
  hairSheen: number; // 0..100 velvet/fur grazing sheen
  poreDensity: number; // 0..100
  wrinkleStrength: number; // 0..100
  roughness: number; // 15..95 (%)
  waxClearcoat: number; // 0..100 (%)

  // Bookbinding Finish (لمسات غلاف الكتاب)
  bookEmbossFrame: boolean;
  bookGoldFoil: boolean;
  bookStitching: boolean;

  // Layer 4: Light Reflection Policy (سياسة الضوء: أبيض وأسود بتباين فائق -> أبيض نحيف = انعكاس ضوء)
  lightPolicyEnabled: boolean;
  lightPolicySource: 'albedo' | 'height' | 'both';
  lightPolicyContrast: number; // 100..600
  lightPolicyThinness: number; // 45..98 (higher = razor-thin white reflection lines)
  lightPolicyIntensity: number; // 0..100 (strength of light reflection on white ridges)
  lightPolicyInvert: boolean;
}

export interface AnimalHidePresetSpec {
  id: AnimalHidePresetId;
  nameAr: string;
  subtitleAr: string;
  swatchA: string;
  swatchB: string;
  defaults: Partial<AnimalLeatherConfig>;
}

export const ANIMAL_HIDE_PRESETS: AnimalHidePresetSpec[] = [
  {
    id: 'crocodile',
    nameAr: 'جلد تمساح فاخر',
    subtitleAr: 'حراشف عميقة بقمم لامعة وقيعان داكنة',
    swatchA: '#1c120d',
    swatchB: '#6e3f24',
    defaults: {
      baseColor: '#4e2b18',
      valleyColor: '#160a05',
      peakColor: '#865031',
      colorVariation: 48,
      heightDepth: 84,
      heightContrast: 145,
      heightInvert: false,
      scaleSize: 56,
      valleyWidth: 36,
      hairDensity: 0,
      hairLength: 10,
      hairAngle: 25,
      hairColor: '#5c3b24',
      hairSheen: 12,
      poreDensity: 24,
      wrinkleStrength: 42,
      roughness: 34,
      waxClearcoat: 58,
      bookEmbossFrame: true,
      bookGoldFoil: true,
      bookStitching: false,
    },
  },
  {
    id: 'pony_hair',
    nameAr: 'جلد عجل بشعر طبيعي',
    subtitleAr: 'وبر وشعر كثيف باتجاه تمشيط واقعي',
    swatchA: '#3d2515',
    swatchB: '#b9895e',
    defaults: {
      baseColor: '#7a4f2d',
      valleyColor: '#2c180b',
      peakColor: '#c79769',
      colorVariation: 62,
      heightDepth: 62,
      heightContrast: 120,
      heightInvert: false,
      scaleSize: 45,
      valleyWidth: 28,
      hairDensity: 88,
      hairLength: 24,
      hairAngle: 78,
      hairColor: '#d9b086',
      hairSheen: 84,
      poreDensity: 18,
      wrinkleStrength: 20,
      roughness: 76,
      waxClearcoat: 6,
      bookEmbossFrame: false,
      bookGoldFoil: false,
      bookStitching: true,
    },
  },
  {
    id: 'python',
    nameAr: 'جلد ثعبان متدرج',
    subtitleAr: 'حراشف معينية متداخلة عالية البروز',
    swatchA: '#1f2321',
    swatchB: '#9e9784',
    defaults: {
      baseColor: '#59584f',
      valleyColor: '#171917',
      peakColor: '#b7ae98',
      colorVariation: 68,
      heightDepth: 80,
      heightContrast: 150,
      heightInvert: false,
      scaleSize: 44,
      valleyWidth: 34,
      hairDensity: 0,
      hairLength: 8,
      hairAngle: 45,
      hairColor: '#8d887a',
      hairSheen: 18,
      poreDensity: 16,
      wrinkleStrength: 28,
      roughness: 38,
      waxClearcoat: 48,
      bookEmbossFrame: true,
      bookGoldFoil: false,
      bookStitching: false,
    },
  },
  {
    id: 'cowhide',
    nameAr: 'جلد بقر محبّب',
    subtitleAr: 'حبيبات جلد طبيعية كلاسيكية لتجليد الكتب',
    swatchA: '#3b1d12',
    swatchB: '#8e4c2e',
    defaults: {
      baseColor: '#6b341e',
      valleyColor: '#281007',
      peakColor: '#9c5938',
      colorVariation: 40,
      heightDepth: 66,
      heightContrast: 128,
      heightInvert: false,
      scaleSize: 30,
      valleyWidth: 40,
      hairDensity: 12,
      hairLength: 8,
      hairAngle: 60,
      hairColor: '#8a5236',
      hairSheen: 22,
      poreDensity: 46,
      wrinkleStrength: 55,
      roughness: 52,
      waxClearcoat: 28,
      bookEmbossFrame: true,
      bookGoldFoil: true,
      bookStitching: true,
    },
  },
  {
    id: 'ostrich',
    nameAr: 'جلد نعام بمسام بارزة',
    subtitleAr: 'بصيلات ناعمة بارزة (قمم) فوق جلد مرن',
    swatchA: '#4d2c1b',
    swatchB: '#b97e53',
    defaults: {
      baseColor: '#8c5330',
      valleyColor: '#3f2010',
      peakColor: '#c98e62',
      colorVariation: 36,
      heightDepth: 74,
      heightContrast: 136,
      heightInvert: false,
      scaleSize: 62,
      valleyWidth: 32,
      hairDensity: 8,
      hairLength: 6,
      hairAngle: 35,
      hairColor: '#b57b52',
      hairSheen: 26,
      poreDensity: 78,
      wrinkleStrength: 34,
      roughness: 46,
      waxClearcoat: 34,
      bookEmbossFrame: true,
      bookGoldFoil: false,
      bookStitching: true,
    },
  },
  {
    id: 'suede',
    nameAr: 'شمواه ووبر مخملي',
    subtitleAr: 'ملمس ناعم غير لامع بشعيرات قصيرة',
    swatchA: '#362720',
    swatchB: '#7a5c4b',
    defaults: {
      baseColor: '#5c4336',
      valleyColor: '#2d1e17',
      peakColor: '#876857',
      colorVariation: 45,
      heightDepth: 46,
      heightContrast: 108,
      heightInvert: false,
      scaleSize: 22,
      valleyWidth: 44,
      hairDensity: 72,
      hairLength: 10,
      hairAngle: 120,
      hairColor: '#9c7d6b',
      hairSheen: 92,
      poreDensity: 60,
      wrinkleStrength: 24,
      roughness: 88,
      waxClearcoat: 0,
      bookEmbossFrame: true,
      bookGoldFoil: false,
      bookStitching: true,
    },
  },
  {
    id: 'morocco_antique',
    nameAr: 'جلد كتب تراثي مذهّب',
    subtitleAr: 'جلد ماعز مراكشي عتيق بإطار وزخرفة ذهبية',
    swatchA: '#2b0d12',
    swatchB: '#8a2332',
    defaults: {
      baseColor: '#5e1621',
      valleyColor: '#1f0509',
      peakColor: '#8d2a38',
      colorVariation: 52,
      heightDepth: 70,
      heightContrast: 132,
      heightInvert: false,
      scaleSize: 34,
      valleyWidth: 36,
      hairDensity: 6,
      hairLength: 6,
      hairAngle: 45,
      hairColor: '#7a2531',
      hairSheen: 20,
      poreDensity: 38,
      wrinkleStrength: 68,
      roughness: 44,
      waxClearcoat: 42,
      bookEmbossFrame: true,
      bookGoldFoil: true,
      bookStitching: false,
    },
  },
];

export const DEFAULT_ANIMAL_LEATHER_CONFIG: AnimalLeatherConfig = {
  preset: 'crocodile',
  seed: 42,
  tiling: 1,
  colorSource: 'procedural',
  baseColor: '#4e2b18',
  valleyColor: '#160a05',
  peakColor: '#865031',
  colorVariation: 48,
  heightSource: 'procedural',
  heightDepth: 84,
  heightContrast: 145,
  heightInvert: false,
  scaleSize: 56,
  valleyWidth: 36,
  hairDensity: 0,
  hairLength: 10,
  hairAngle: 25,
  hairColor: '#5c3b24',
  hairSheen: 12,
  poreDensity: 24,
  wrinkleStrength: 42,
  roughness: 34,
  waxClearcoat: 58,
  bookEmbossFrame: true,
  bookGoldFoil: true,
  bookStitching: false,
  lightPolicyEnabled: true,
  lightPolicySource: 'albedo',
  lightPolicyContrast: 360,
  lightPolicyThinness: 86,
  lightPolicyIntensity: 88,
  lightPolicyInvert: false,
};

export interface GeneratedLeatherPBRSet {
  size: number;
  albedoCanvas: HTMLCanvasElement;
  heightCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  hairMaskCanvas: HTMLCanvasElement;
  specularCanvas: HTMLCanvasElement;
}

// Fast deterministic PRNG + 2D periodic value noise + Voronoi F1/F2
function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function hash2b(ix: number, iy: number, seed: number): number {
  return hash2(ix + 19, iy - 37, seed + 101);
}

function tileMod(v: number, period: number): number {
  const m = v % period;
  return m < 0 ? m + period : m;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function periodicNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const p = Math.max(1, Math.round(freq));
  const x0 = tileMod(ix, p);
  const x1 = tileMod(ix + 1, p);
  const y0 = tileMod(iy, p);
  const y1 = tileMod(iy + 1, p);

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u, v, f, seed + o * 31) * amp;
    norm += amp;
    f *= 2;
    amp *= 0.5;
  }
  return sum / Math.max(1e-5, norm);
}

function periodicVoronoi(
  u: number,
  v: number,
  cellsX: number,
  cellsY: number,
  jitter: number,
  seed: number
): { f1: number; f2: number; cellId: number; dx: number; dy: number } {
  const px = Math.max(2, Math.round(cellsX));
  const py = Math.max(2, Math.round(cellsY));
  const gx = u * px;
  const gy = v * py;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);

  let f1 = 999;
  let f2 = 999;
  let bestId = 0;
  let bestDx = 0;
  let bestDy = 0;

  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const mx = tileMod(cx, px);
      const my = tileMod(cy, py);
      const jx = 0.5 + (hash2(mx, my, seed) - 0.5) * jitter;
      const jy = 0.5 + (hash2b(mx, my, seed) - 0.5) * jitter;
      const dx = cx + jx - gx;
      const dy = cy + jy - gy;
      const dist = Math.hypot(dx, dy);
      if (dist < f1) {
        f2 = f1;
        f1 = dist;
        bestId = hash2(mx + 7, my + 13, seed + 59);
        bestDx = dx;
        bestDy = dy;
      } else if (dist < f2) {
        f2 = dist;
      }
    }
  }

  return { f1, f2, cellId: bestId, dx: bestDx, dy: bestDy };
}

function parseRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
  return hexToRgb(hex) ?? fallback;
}

function makeCanvas(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function sampleSourceImageToPixels(
  src: HTMLImageElement | HTMLCanvasElement | null | undefined,
  size: number,
  tiling: number
): Uint8ClampedArray | null {
  if (!src) return null;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const tiles = Math.max(1, Math.round(tiling));
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      ctx.drawImage(src, tx * step, ty * step, step, step);
    }
  }
  return ctx.getImageData(0, 0, size, size).data;
}

/**
 * Generates the complete layered Animal Leather PBR Map Set:
 * - Albedo / Color Map (Layer 1)
 * - Peak & Valley Height Map (Layer 2: Dark = Valley, Light = Peak)
 * - Tangent-Space Normal Map (auto-computed via Sobel from final Height + Hair + Emboss)
 * - Roughness Map (glossy peaks vs deep matte valleys & soft fur/hair strands)
 * - Hair / Fur Mask (Layer 3 support factor)
 */
export function generateAnimalLeatherPBRMaps(
  config: AnimalLeatherConfig,
  size = 512,
  customSources?: {
    colorImage?: HTMLImageElement | HTMLCanvasElement | null;
    heightImage?: HTMLImageElement | HTMLCanvasElement | null;
  }
): GeneratedLeatherPBRSet {
  const albedoCanvas = makeCanvas(size);
  const heightCanvas = makeCanvas(size);
  const normalCanvas = makeCanvas(size);
  const roughnessCanvas = makeCanvas(size);
  const hairMaskCanvas = makeCanvas(size);

  const aCtx = albedoCanvas.getContext('2d', { willReadFrequently: true })!;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true })!;
  const nCtx = normalCanvas.getContext('2d', { willReadFrequently: true })!;
  const rCtx = roughnessCanvas.getContext('2d', { willReadFrequently: true })!;
  const hmCtx = hairMaskCanvas.getContext('2d', { willReadFrequently: true })!;

  const aImg = aCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const aData = aImg.data;
  const hData = hImg.data;
  const rData = rImg.data;

  const customColorPixels =
    config.colorSource === 'custom_image'
      ? sampleSourceImageToPixels(customSources?.colorImage, size, config.tiling)
      : null;

  const customHeightPixels =
    config.heightSource === 'custom_image'
      ? sampleSourceImageToPixels(customSources?.heightImage, size, config.tiling)
      : null;

  const baseRgb = parseRgb(config.baseColor, [78, 43, 24]);
  const valleyRgb = parseRgb(config.valleyColor, [22, 10, 5]);
  const peakRgb = parseRgb(config.peakColor, [134, 80, 49]);

  const tiles = Math.max(1, config.tiling);
  const seed = Math.round(config.seed);
  const scaleFactor = clamp(config.scaleSize, 15, 100) / 50; // 0.3..2.0
  const valleyW = clamp(config.valleyWidth, 10, 90) / 100; // 0.1..0.9
  const contrastMul = clamp(config.heightContrast, 20, 200) / 100;
  const colorVar = clamp(config.colorVariation, 0, 100) / 100;
  const poreAmt = clamp(config.poreDensity, 0, 100) / 100;
  const wrinkleAmt = clamp(config.wrinkleStrength, 0, 100) / 100;
  const baseRough = clamp(config.roughness, 15, 95) / 100;

  // Store float height buffer 0..1 (0 = deep dark valley, 1 = high bright peak)
  const heightBuf = new Float32Array(size * size);
  const cellTintBuf = new Float32Array(size * size);

  // PASS 1: Compute base Peak & Valley Height Field + Base Color Map
  for (let py = 0; py < size; py++) {
    const vRaw = py / size;
    const v = (vRaw * tiles) % 1;
    for (let px = 0; px < size; px++) {
      const uRaw = px / size;
      const u = (uRaw * tiles) % 1;
      const idx = py * size + px;
      const i4 = idx * 4;

      let height = 0.5;
      let cellTint = 0.5;

      // Subtle organic warp so scales/pebbles look natural like genuine animal hide
      const warpU = (fbmPeriodic(u, v, 4, 2, seed + 3) - 0.5) * 0.045;
      const warpV = (fbmPeriodic(u, v, 4, 2, seed + 17) - 0.5) * 0.045;
      const wu = (u + warpU + 1) % 1;
      const wv = (v + warpV + 1) % 1;

      if (config.heightSource === 'custom_image' && customHeightPixels) {
        height =
          (0.299 * customHeightPixels[i4] +
            0.587 * customHeightPixels[i4 + 1] +
            0.114 * customHeightPixels[i4 + 2]) /
          255;
        cellTint = height;
      } else if (config.heightSource === 'from_color' && customColorPixels) {
        height =
          (0.299 * customColorPixels[i4] +
            0.587 * customColorPixels[i4 + 1] +
            0.114 * customColorPixels[i4 + 2]) /
          255;
        cellTint = height;
      } else {
        // Procedural Animal Hide Peak/Valley Geometry
        switch (config.preset) {
          case 'crocodile': {
            // Iconic rectangular-rounded belly scales (deep dark crevices, domed bright peaks)
            const cx = Math.max(4, Math.round(10 / scaleFactor));
            const cy = Math.max(5, Math.round(13 / scaleFactor));
            const vor = periodicVoronoi(wu, wv, cx, cy, 0.42, seed);
            const edgeDist = vor.f2 - vor.f1;
            const trough = smoothstep(0.02, 0.14 + valleyW * 0.22, edgeDist);
            const dome = Math.pow(clamp(1 - vor.f1 * 0.85, 0, 1), 0.72);
            const microGrain = fbmPeriodic(u, v, 24, 3, seed + 71) * 0.16;
            height = clamp(trough * (0.58 + dome * 0.42) + microGrain - 0.06, 0, 1);
            cellTint = vor.cellId;
            break;
          }
          case 'python': {
            // Staggered overlapping diamond snake scales
            const cols = Math.max(6, Math.round(16 / scaleFactor));
            const rows = Math.max(6, Math.round(18 / scaleFactor));
            const sy = wv * rows;
            const rowIdx = Math.floor(sy);
            const fy = sy - rowIdx;
            const shift = (rowIdx % 2) * 0.5;
            const sx = wu * cols + shift;
            const colIdx = Math.floor(sx);
            const fx = sx - colIdx;

            const dx = Math.abs(fx - 0.5) * 2;
            const dy = fy;
            // Pointed overlapping scale profile
            const ridge = 1 - clamp(dx * 0.85 + Math.pow(dy, 1.35) * 0.92, 0, 1);
            const bevel = smoothstep(0.05 + valleyW * 0.18, 0.38, ridge);
            const tipLift = (1 - dy) * 0.22;
            const cid = hash2(tileMod(colIdx, cols), tileMod(rowIdx, rows), seed + 9);
            const micro = periodicNoise(u, v, 36, seed + 41) * 0.08;
            height = clamp(bevel * (0.72 + tipLift) + micro, 0, 1);
            // Natural python dark/light blotch mottling
            const blotch = fbmPeriodic(u, v, 5, 2, seed + 93);
            cellTint = clamp(cid * 0.45 + blotch * 0.55, 0, 1);
            break;
          }
          case 'ostrich': {
            // Smooth fine-pebbled hide punctuated by iconic raised quill follicles (bright rounded domes with tiny center dimple)
            const basePebble = periodicVoronoi(wu, wv, Math.round(28 / scaleFactor), Math.round(28 / scaleFactor), 0.78, seed);
            const pebbleH = smoothstep(0.02, 0.18, basePebble.f2 - basePebble.f1) * 0.42 + 0.18;
            const quillGrid = Math.max(4, Math.round(9 / scaleFactor));
            const quillVor = periodicVoronoi(wu, wv, quillGrid, quillGrid, 0.65, seed + 55);
            const qDist = quillVor.f1;
            const bump = Math.exp(-qDist * qDist * 34) * 0.68;
            const centerDimple = Math.exp(-qDist * qDist * 320) * 0.24;
            height = clamp(pebbleH + bump - centerDimple, 0, 1);
            cellTint = clamp(0.45 + bump * 0.55 + (quillVor.cellId - 0.5) * 0.2, 0, 1);
            break;
          }
          case 'pony_hair': {
            // Organic hide underneath + directional fur ripples in the height map
            const hide = fbmPeriodic(u, v, 8, 3, seed + 12);
            const angleRad = (config.hairAngle * Math.PI) / 180;
            const du = u * Math.cos(angleRad) + v * Math.sin(angleRad);
            const dv = -u * Math.sin(angleRad) + v * Math.cos(angleRad);
            const furWave = fbmPeriodic(
              ((du * 0.35) % 1 + 1) % 1,
              ((dv * 3.8) % 1 + 1) % 1,
              14,
              3,
              seed + 88
            );
            height = clamp(hide * 0.42 + furWave * 0.58, 0, 1);
            cellTint = fbmPeriodic(u, v, 3, 2, seed + 144);
            break;
          }
          case 'suede': {
            // Fine velvety nap micro-grain with gentle cloudy suede brush marks
            const nap = fbmPeriodic(u, v, 36, 3, seed + 19);
            const brushCloud = fbmPeriodic(u, v, 5, 2, seed + 61);
            height = clamp(0.32 + nap * 0.42 + (brushCloud - 0.5) * 0.28, 0, 1);
            cellTint = brushCloud;
            break;
          }
          case 'morocco_antique': {
            // Classic long-grain bookbinding goat leather (criss-cross directional ridges + antique patina)
            const c1 = Math.max(10, Math.round(24 / scaleFactor));
            const vor = periodicVoronoi(wu, wv, c1, Math.round(c1 * 0.65), 0.85, seed + 5);
            const grain = smoothstep(0.01, 0.14 + valleyW * 0.16, vor.f2 - vor.f1);
            const patina = fbmPeriodic(u, v, 6, 3, seed + 37);
            height = clamp(grain * 0.68 + patina * 0.32, 0, 1);
            cellTint = clamp(vor.cellId * 0.35 + patina * 0.65, 0, 1);
            break;
          }
          case 'cowhide':
          default: {
            // Classic pebbled full-grain cowhide leather
            const cells = Math.max(10, Math.round(26 / scaleFactor));
            const vor = periodicVoronoi(wu, wv, cells, cells, 0.84, seed);
            const edge = smoothstep(0.01, 0.12 + valleyW * 0.18, vor.f2 - vor.f1);
            const dome = clamp(1 - vor.f1 * 0.72, 0, 1);
            const fine = fbmPeriodic(u, v, 20, 2, seed + 29) * 0.16;
            height = clamp(edge * (0.54 + dome * 0.46) + fine - 0.05, 0, 1);
            cellTint = vor.cellId;
            break;
          }
        }
      }

      // Support Factor: Natural Skin Wrinkles / Creases (carve dark linear valleys into Height)
      if (wrinkleAmt > 0.01) {
        const wNoise = fbmPeriodic(wu, wv, 7, 3, seed + 211);
        const ridgeLine = Math.abs(wNoise - 0.5) * 2;
        const crease = 1 - smoothstep(0.0, 0.12, ridgeLine);
        height = clamp(height - crease * wrinkleAmt * 0.38, 0, 1);
      }

      // Support Factor: Micro-Pores (tiny dark pin-point depressions)
      if (poreAmt > 0.01) {
        const pFreq = Math.max(24, Math.round(52 / Math.max(0.6, scaleFactor)));
        const pNoise = periodicNoise(u, v, pFreq, seed + 307);
        if (pNoise > 0.92 - poreAmt * 0.12) {
          height = clamp(height - poreAmt * 0.35, 0, 1);
        }
      }

      // Apply Peak/Valley Contrast & optional Invert
      height = clamp((height - 0.5) * contrastMul + 0.5, 0, 1);
      if (config.heightInvert) {
        height = 1 - height;
      }

      heightBuf[idx] = height;
      cellTintBuf[idx] = cellTint;

      // Compute Layer 1 Albedo Color (modulated naturally by Height AO: dark valleys, lighter peaks!)
      let r: number;
      let g: number;
      let b: number;

      if (customColorPixels) {
        // User uploaded / canvas-captured color image -> modulate subtly with Peak/Valley depth AO!
        const depthAO = 1 - (1 - height) * (config.heightDepth / 100) * 0.42;
        const peakLift = 1 + Math.max(0, height - 0.6) * (config.heightDepth / 100) * 0.18;
        const factor = depthAO * peakLift;
        r = customColorPixels[i4] * factor;
        g = customColorPixels[i4 + 1] * factor;
        b = customColorPixels[i4 + 2] * factor;
      } else {
        // Procedural rich leather color blending Valley -> Base -> Peak + natural organic mottling
        const lowMix = smoothstep(0.05, 0.52, height);
        const hiMix = smoothstep(0.55, 0.98, height);
        r = valleyRgb[0] + (baseRgb[0] - valleyRgb[0]) * lowMix;
        g = valleyRgb[1] + (baseRgb[1] - valleyRgb[1]) * lowMix;
        b = valleyRgb[2] + (baseRgb[2] - valleyRgb[2]) * lowMix;

        r = r + (peakRgb[0] - r) * hiMix * 0.78;
        g = g + (peakRgb[1] - g) * hiMix * 0.78;
        b = b + (peakRgb[2] - b) * hiMix * 0.78;

        // Per-scale / mottling natural leather tone variation
        const tintDelta = (cellTint - 0.5) * colorVar * 54;
        r += tintDelta;
        g += tintDelta * 0.85;
        b += tintDelta * 0.68;
      }

      aData[i4] = clamp(Math.round(r), 0, 255);
      aData[i4 + 1] = clamp(Math.round(g), 0, 255);
      aData[i4 + 2] = clamp(Math.round(b), 0, 255);
      aData[i4 + 3] = 255;

      const hByte = clamp(Math.round(height * 255), 0, 255);
      hData[i4] = hByte;
      hData[i4 + 1] = hByte;
      hData[i4 + 2] = hByte;
      hData[i4 + 3] = 255;

      // Roughness: Valleys are rougher/matte, raised leather peaks are slightly smoother/burnished
      const roughVal = clamp(baseRough + (1 - height) * 0.34 - height * 0.14, 0.08, 0.98);
      const rByte = Math.round(roughVal * 255);
      rData[i4] = rByte;
      rData[i4 + 1] = rByte;
      rData[i4 + 2] = rByte;
      rData[i4 + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // PASS 2: Support Factor — Animal Hair & Fur Micro-Fibers (الشعر والوبر الطبيعي)
  hmCtx.fillStyle = '#000000';
  hmCtx.fillRect(0, 0, size, size);

  if (config.hairDensity > 0) {
    const densityNorm = clamp(config.hairDensity, 0, 100) / 100;
    const strandCount = Math.round(densityNorm * (size * size) * 0.055);
    const baseLen = (clamp(config.hairLength, 4, 34) / 512) * size;
    const baseAngle = (config.hairAngle * Math.PI) / 180;
    const hairRgb = parseRgb(config.hairColor, [196, 152, 108]);

    aCtx.save();
    hCtx.save();
    rCtx.save();
    hmCtx.save();

    aCtx.lineCap = 'round';
    hCtx.lineCap = 'round';
    rCtx.lineCap = 'round';
    hmCtx.lineCap = 'round';

    const lw = Math.max(0.75, (size / 512) * (config.preset === 'suede' ? 1.0 : 1.35));

    for (let s = 0; s < strandCount; s++) {
      const rx = hash2(s, 13, seed + 401);
      const ry = hash2(s, 29, seed + 503);
      const x0 = rx * size;
      const y0 = ry * size;

      // Natural combing flow swirl
      const flowNoise = (periodicNoise(rx, ry, 4, seed + 607) - 0.5) * 0.55;
      const jitter = (hash2(s, 47, seed + 701) - 0.5) * 0.28;
      const ang = baseAngle + flowNoise + jitter;
      const len = baseLen * (0.55 + hash2(s, 61, seed + 809) * 0.85);
      const bend = (hash2(s, 79, seed + 907) - 0.5) * len * 0.32;

      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;
      const cx = (x0 + x1) * 0.5 - Math.sin(ang) * bend;
      const cy = (y0 + y1) * 0.5 + Math.cos(ang) * bend;

      const toneShift = (hash2(s, 97, seed + 997) - 0.5) * 58;
      const hr = clamp(Math.round(hairRgb[0] + toneShift), 0, 255);
      const hg = clamp(Math.round(hairRgb[1] + toneShift * 0.88), 0, 255);
      const hb = clamp(Math.round(hairRgb[2] + toneShift * 0.72), 0, 255);
      const alpha = 0.28 + densityNorm * 0.44;

      // Draw wrapped across tile edges for seamless tiling
      const drawStroke = (ox: number, oy: number) => {
        // Color strand (dark root -> brighter hair tip!)
        const grad = aCtx.createLinearGradient(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
        grad.addColorStop(0, `rgba(${Math.round(hr * 0.48)},${Math.round(hg * 0.48)},${Math.round(hb * 0.48)},${(alpha * 0.85).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${hr},${hg},${hb},${alpha.toFixed(3)})`);
        aCtx.strokeStyle = grad;
        aCtx.lineWidth = lw;
        aCtx.beginPath();
        aCtx.moveTo(x0 + ox, y0 + oy);
        aCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
        aCtx.stroke();

        // Height strand (lifted bright ridge along each hair)
        const hGrad = hCtx.createLinearGradient(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
        hGrad.addColorStop(0, 'rgba(120,120,120,0.22)');
        hGrad.addColorStop(1, 'rgba(248,248,248,0.46)');
        hCtx.strokeStyle = hGrad;
        hCtx.lineWidth = lw * 1.1;
        hCtx.beginPath();
        hCtx.moveTo(x0 + ox, y0 + oy);
        hCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
        hCtx.stroke();

        // Roughness strand (soft fibrous sheen)
        rCtx.strokeStyle = 'rgba(212,212,212,0.35)';
        rCtx.lineWidth = lw;
        rCtx.beginPath();
        rCtx.moveTo(x0 + ox, y0 + oy);
        rCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
        rCtx.stroke();

        // Hair Mask
        hmCtx.strokeStyle = `rgba(255,255,255,${(0.38 + densityNorm * 0.5).toFixed(3)})`;
        hmCtx.lineWidth = lw;
        hmCtx.beginPath();
        hmCtx.moveTo(x0 + ox, y0 + oy);
        hmCtx.quadraticCurveTo(cx + ox, cy + oy, x1 + ox, y1 + oy);
        hmCtx.stroke();
      };

      drawStroke(0, 0);
      if (x1 < 0 || x0 < 0) drawStroke(size, 0);
      if (x1 > size || x0 > size) drawStroke(-size, 0);
      if (y1 < 0 || y0 < 0) drawStroke(0, size);
      if (y1 > size || y0 > size) drawStroke(0, -size);
    }

    aCtx.restore();
    hCtx.restore();
    rCtx.restore();
    hmCtx.restore();
  }

  // PASS 3: Optional Luxury Bookbinding Details (Debossed Border + Gold Foil + Saddle Stitching)
  if (config.bookEmbossFrame || config.bookStitching) {
    const pad = Math.round(size * 0.085);
    const padInner = Math.round(size * 0.112);

    if (config.bookEmbossFrame) {
      // Carve deep dark valley groove in Height map
      hCtx.save();
      hCtx.strokeStyle = 'rgba(18, 18, 18, 0.88)';
      hCtx.lineWidth = Math.max(2.5, size * 0.0085);
      hCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
      hCtx.lineWidth = Math.max(1.5, size * 0.0045);
      hCtx.strokeRect(padInner, padInner, size - padInner * 2, size - padInner * 2);
      // Subtle raised rim beside the groove
      hCtx.strokeStyle = 'rgba(240, 240, 240, 0.45)';
      hCtx.lineWidth = Math.max(1.2, size * 0.003);
      hCtx.strokeRect(pad - 2, pad - 2, size - (pad - 2) * 2, size - (pad - 2) * 2);
      hCtx.restore();

      // Color / Gold Foil stamping on Albedo & low roughness for metallic gold gleam
      aCtx.save();
      if (config.bookGoldFoil) {
        const goldGrad = aCtx.createLinearGradient(0, 0, size, size);
        goldGrad.addColorStop(0, '#c89b3c');
        goldGrad.addColorStop(0.5, '#f6db88');
        goldGrad.addColorStop(1, '#a97b25');
        aCtx.strokeStyle = goldGrad;
        aCtx.lineWidth = Math.max(2, size * 0.007);
        aCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
        aCtx.lineWidth = Math.max(1.2, size * 0.0035);
        aCtx.strokeRect(padInner, padInner, size - padInner * 2, size - padInner * 2);

        // Corner heritage diamond flourishes
        const cornerSize = Math.round(size * 0.032);
        const corners = [
          [padInner, padInner],
          [size - padInner, padInner],
          [padInner, size - padInner],
          [size - padInner, size - padInner],
        ];
        aCtx.fillStyle = goldGrad;
        corners.forEach(([cx, cy]) => {
          aCtx.beginPath();
          aCtx.moveTo(cx, cy - cornerSize * 0.55);
          aCtx.lineTo(cx + cornerSize * 0.55, cy);
          aCtx.lineTo(cx, cy + cornerSize * 0.55);
          aCtx.lineTo(cx - cornerSize * 0.55, cy);
          aCtx.closePath();
          aCtx.fill();
        });

        rCtx.save();
        rCtx.strokeStyle = '#242424';
        rCtx.lineWidth = Math.max(2.5, size * 0.008);
        rCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
        rCtx.strokeRect(padInner, padInner, size - padInner * 2, size - padInner * 2);
        rCtx.restore();
      } else {
        // Blind debossed dark leather tooling
        aCtx.strokeStyle = 'rgba(12, 6, 4, 0.62)';
        aCtx.lineWidth = Math.max(2, size * 0.0075);
        aCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
        aCtx.lineWidth = Math.max(1.2, size * 0.004);
        aCtx.strokeRect(padInner, padInner, size - padInner * 2, size - padInner * 2);
      }
      aCtx.restore();
    }

    if (config.bookStitching) {
      const sp = Math.round(size * 0.055);
      const dash = Math.max(5, Math.round(size * 0.018));
      const gap = Math.max(3, Math.round(size * 0.012));

      // Stitch hole dimples in Height
      hCtx.save();
      hCtx.strokeStyle = 'rgba(245, 245, 245, 0.8)';
      hCtx.lineWidth = Math.max(1.6, size * 0.0042);
      hCtx.setLineDash([dash, gap]);
      hCtx.strokeRect(sp, sp, size - sp * 2, size - sp * 2);
      hCtx.restore();

      // Waxed linen thread on Albedo
      aCtx.save();
      aCtx.strokeStyle = 'rgba(232, 214, 184, 0.88)';
      aCtx.lineWidth = Math.max(1.5, size * 0.0038);
      aCtx.setLineDash([dash, gap]);
      aCtx.strokeRect(sp, sp, size - sp * 2, size - sp * 2);
      aCtx.restore();
    }
  }

  // PASS 4: Compute Crisp Tangent-Space Normal Map from the final composited Height Canvas (Sobel Filter)
  const finalH = hCtx.getImageData(0, 0, size, size).data;
  const nImg = nCtx.createImageData(size, size);
  const nData = nImg.data;
  const strength = 1.2 + (clamp(config.heightDepth, 0, 100) / 100) * 5.2;

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return finalH[(wy * size + wx) * 4] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx4 = (y * size + x) * 4;
      nData[idx4] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
      nData[idx4 + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
      nData[idx4 + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
      nData[idx4 + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  // PASS 5: Light Reflection Policy (سياسة الضوء)
  // Converts source image to pure Black & White, cranks contrast until white becomes razor-thin,
  // and uses those exact ultra-thin white positions as specular light reflections.
  const specularCanvas = document.createElement('canvas');
  specularCanvas.width = size;
  specularCanvas.height = size;
  const sCtx = specularCanvas.getContext('2d')!;
  const sImg = sCtx.createImageData(size, size);
  const sData = sImg.data;

  const finalA = aCtx.getImageData(0, 0, size, size).data;
  const finalRImg = rCtx.getImageData(0, 0, size, size);
  const finalR = finalRImg.data;

  const totalPx = size * size;
  const bwBuf = new Float32Array(totalPx);
  let minLum = 1;
  let maxLum = 0;

  for (let idx = 0; idx < totalPx; idx++) {
    const i4 = idx * 4;
    const albedoLum =
      (0.299 * finalA[i4] + 0.587 * finalA[i4 + 1] + 0.114 * finalA[i4 + 2]) / 255;
    const heightLum = finalH[i4] / 255;

    let bw =
      config.lightPolicySource === 'albedo'
        ? albedoLum
        : config.lightPolicySource === 'height'
        ? heightLum
        : albedoLum * 0.58 + heightLum * 0.42;

    if (config.lightPolicyInvert) {
      bw = 1 - bw;
    }

    bwBuf[idx] = bw;
    if (bw < minLum) minLum = bw;
    if (bw > maxLum) maxLum = bw;
  }

  const lumSpan = Math.max(0.06, maxLum - minLum);
  // Thinness (45..98) determines where the white cutoff sits so higher values leave only razor-thin white peaks
  const thinNorm = clamp(config.lightPolicyThinness, 45, 98) / 100;
  const cutoff = 0.28 + thinNorm * 0.685; // ~0.59 at 45%, ~0.87 at 86%, ~0.95 at 98%
  const contrastGain = clamp(config.lightPolicyContrast, 100, 600) / 100;
  const policyStrength = config.lightPolicyEnabled
    ? clamp(config.lightPolicyIntensity, 0, 100) / 100
    : 0;

  for (let idx = 0; idx < totalPx; idx++) {
    const i4 = idx * 4;
    const norm = clamp((bwBuf[idx] - minLum) / lumSpan, 0, 1);

    // High-contrast narrowing curve: everything below cutoff crushes to black,
    // only the sharpest narrowest peaks survive as pure crisp white reflection lines
    let spec = 0;
    if (norm > cutoff) {
      const above = (norm - cutoff) / Math.max(0.02, 1 - cutoff);
      spec = clamp(Math.pow(above, 1.35) * (0.55 + contrastGain * 0.42), 0, 1);
    } else {
      // Tiny soft anti-aliased shoulder right below cutoff to prevent harsh pixel aliasing
      const near = (cutoff - norm) / Math.max(0.015, 0.08 / contrastGain);
      if (near < 1) {
        spec = clamp((1 - near) * 0.14, 0, 0.14);
      }
    }

    const sByte = clamp(Math.round(spec * 255), 0, 255);
    sData[i4] = sByte;
    sData[i4 + 1] = sByte;
    sData[i4 + 2] = sByte;
    sData[i4 + 3] = 255;

    // When Light Policy is enabled, carve razor-thin glossy reflection tracks directly into Roughness!
    if (policyStrength > 0.01) {
      const curRough = finalR[i4] / 255;
      // Non-highlight areas stay slightly more matte so the thin white highlights pop dramatically
      const matteLift = curRough + (1 - spec) * policyStrength * 0.14;
      const glossyDip = matteLift * (1 - spec * policyStrength * 0.88) + spec * policyStrength * 0.04;
      const rByte = clamp(Math.round(clamp(glossyDip, 0.04, 0.98) * 255), 0, 255);
      finalR[i4] = rByte;
      finalR[i4 + 1] = rByte;
      finalR[i4 + 2] = rByte;
    }
  }

  sCtx.putImageData(sImg, 0, 0);
  if (policyStrength > 0.01) {
    rCtx.putImageData(finalRImg, 0, 0);
  }

  return {
    size,
    albedoCanvas,
    heightCanvas,
    normalCanvas,
    roughnessCanvas,
    hairMaskCanvas,
    specularCanvas,
  };
}
