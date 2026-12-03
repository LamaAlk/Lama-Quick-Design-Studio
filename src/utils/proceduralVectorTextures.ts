// Procedural Vector Textures (الخامات المتجهة الإجرائية / Vectorized Low-Poly & Pixel SVG Textures)
// 3-Layer Architecture:
//   1. Polygons Layer (<polygon> / <rect> crisp geometric facets)
//   2. Gradients Layer (<linearGradient> / <radialGradient> depth & lighting)
//   3. Lines Layer (<path> / <line> micro-cracks, plank seams & wood knots)

export type ProceduralTexturePresetId =
  | 'wood-walnut'
  | 'wood-oak'
  | 'wood-pine'
  | 'wood-pixel-lowpoly'
  | 'stone-travertine'
  | 'marble-vein'
  | 'metal-brushed'
  | 'terracotta-clay';

export interface ProceduralVectorTextureConfig {
  preset: ProceduralTexturePresetId;
  seed: number;
  tileSize: number; // default 256
  gridCols: number; // 8..28
  gridRows: number; // 8..28
  waveAmplitude: number; // 0..100
  knotCount: number; // 0..4
  plankCount: number; // 1..6
  // Layer 1: Polygons
  showPolygons: boolean;
  polygonJitter: number; // 0 = crisp pixel rects, 1..100 = low-poly angular polygons
  // Layer 2: Gradients
  showGradients: boolean;
  gradientDepth: number; // 0..100
  // Layer 3: Lines
  showLines: boolean;
  lineDensity: number; // 0..100
  // 3-Stop Material Palette
  baseColor: string;
  midColor: string;
  darkColor: string;
  // Seamless SVG <pattern> wrapping
  seamlessPattern: boolean;
}

export interface ProceduralVectorTexturePresetMeta {
  id: ProceduralTexturePresetId;
  arName: string;
  enName: string;
  defaults: Partial<ProceduralVectorTextureConfig>;
}

export const PROCEDURAL_TEXTURE_PRESETS: ProceduralVectorTexturePresetMeta[] = [
  {
    id: 'wood-walnut',
    arName: 'خشب جوز داكن',
    enName: 'Walnut Wood',
    defaults: {
      baseColor: '#8B5A2B',
      midColor: '#5E3818',
      darkColor: '#2E1809',
      gridCols: 16,
      gridRows: 18,
      waveAmplitude: 56,
      knotCount: 2,
      plankCount: 3,
      polygonJitter: 36,
      gradientDepth: 72,
      lineDensity: 65,
    },
  },
  {
    id: 'wood-oak',
    arName: 'خشب بلوط دافئ',
    enName: 'Warm Oak',
    defaults: {
      baseColor: '#C58E52',
      midColor: '#9A6430',
      darkColor: '#5B3516',
      gridCols: 18,
      gridRows: 18,
      waveAmplitude: 48,
      knotCount: 2,
      plankCount: 4,
      polygonJitter: 28,
      gradientDepth: 68,
      lineDensity: 60,
    },
  },
  {
    id: 'wood-pine',
    arName: 'خشب صنوبر فاتح',
    enName: 'Nordic Pine',
    defaults: {
      baseColor: '#E5C392',
      midColor: '#C69963',
      darkColor: '#8B6239',
      gridCols: 16,
      gridRows: 20,
      waveAmplitude: 38,
      knotCount: 3,
      plankCount: 4,
      polygonJitter: 20,
      gradientDepth: 58,
      lineDensity: 52,
    },
  },
  {
    id: 'wood-pixel-lowpoly',
    arName: 'خشب بكسل لو-بولي',
    enName: 'Pixel Low-Poly Wood',
    defaults: {
      baseColor: '#A96D3B',
      midColor: '#7A4822',
      darkColor: '#3E210D',
      gridCols: 14,
      gridRows: 14,
      waveAmplitude: 64,
      knotCount: 1,
      plankCount: 3,
      polygonJitter: 0, // crisp pixel-art sharp rects/polygons!
      gradientDepth: 75,
      lineDensity: 70,
    },
  },
  {
    id: 'stone-travertine',
    arName: 'حجر ترافرتين',
    enName: 'Travertine Stone',
    defaults: {
      baseColor: '#D6CEC0',
      midColor: '#B5AA97',
      darkColor: '#7B7263',
      gridCols: 16,
      gridRows: 14,
      waveAmplitude: 32,
      knotCount: 1,
      plankCount: 2,
      polygonJitter: 55,
      gradientDepth: 62,
      lineDensity: 45,
    },
  },
  {
    id: 'marble-vein',
    arName: 'رخام عروق متجهة',
    enName: 'Vector Marble',
    defaults: {
      baseColor: '#F2F1EE',
      midColor: '#CFD2D6',
      darkColor: '#69707A',
      gridCols: 14,
      gridRows: 14,
      waveAmplitude: 78,
      knotCount: 2,
      plankCount: 1,
      polygonJitter: 62,
      gradientDepth: 60,
      lineDensity: 80,
    },
  },
  {
    id: 'metal-brushed',
    arName: 'معدن مصقول',
    enName: 'Brushed Metal',
    defaults: {
      baseColor: '#D4D6DC',
      midColor: '#8E94A0',
      darkColor: '#3D424D',
      gridCols: 20,
      gridRows: 12,
      waveAmplitude: 14,
      knotCount: 0,
      plankCount: 1,
      polygonJitter: 12,
      gradientDepth: 84,
      lineDensity: 85,
    },
  },
  {
    id: 'terracotta-clay',
    arName: 'فخار طيني',
    enName: 'Terracotta Clay',
    defaults: {
      baseColor: '#C86D4A',
      midColor: '#9E4B2D',
      darkColor: '#5E2715',
      gridCols: 14,
      gridRows: 14,
      waveAmplitude: 42,
      knotCount: 1,
      plankCount: 1,
      polygonJitter: 48,
      gradientDepth: 66,
      lineDensity: 40,
    },
  },
];

export const DEFAULT_PROCEDURAL_TEXTURE_CONFIG: ProceduralVectorTextureConfig = {
  preset: 'wood-walnut',
  seed: 42,
  tileSize: 256,
  gridCols: 16,
  gridRows: 18,
  waveAmplitude: 56,
  knotCount: 2,
  plankCount: 3,
  showPolygons: true,
  polygonJitter: 36,
  showGradients: true,
  gradientDepth: 72,
  showLines: true,
  lineDensity: 65,
  baseColor: '#8B5A2B',
  midColor: '#5E3818',
  darkColor: '#2E1809',
  seamlessPattern: true,
};

export interface ProceduralVectorTextureResult {
  svgMarkup: string;
  seamlessSvgMarkup: string;
  stats: {
    polygonCount: number;
    gradientCount: number;
    lineCount: number;
    byteSize: number;
    kbSize: string;
  };
}

// Fast deterministic PRNG (Mulberry32)
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHexColors(c1: string, c2: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(c1);
  const [r2, g2, b2] = hexToRgb(c2);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

interface KnotPoint {
  u: number;
  v: number;
  radius: number;
}

function getProceduralKnots(config: ProceduralVectorTextureConfig): KnotPoint[] {
  const rng = mulberry32(config.seed * 7919 + 13);
  const knots: KnotPoint[] = [];
  for (let i = 0; i < config.knotCount; i++) {
    knots.push({
      u: 0.16 + rng() * 0.68,
      v: 0.16 + rng() * 0.68,
      radius: 0.08 + rng() * 0.08,
    });
  }
  return knots;
}

// Tile-periodic toroidal distance so knots wrap seamlessly across boundaries!
function periodicDist(u1: number, v1: number, u2: number, v2: number): number {
  let du = Math.abs(u1 - u2);
  let dv = Math.abs(v1 - v2);
  if (du > 0.5) du = 1 - du;
  if (dv > 0.5) dv = 1 - dv;
  return Math.hypot(du, dv * 0.58);
}

/**
 * Evaluates a tile-periodic (seamless) procedural scalar value in [0..1]
 * at normalized coordinates (u, v) ∈ [0..1) × [0..1).
 * Shared by BOTH the 3-layer SVG Texture Generator and the 3D Revolve SVG UV mapper!
 */
export function evaluateProceduralField(
  uRaw: number,
  vRaw: number,
  config: ProceduralVectorTextureConfig
): number {
  const u = ((uRaw % 1) + 1) % 1;
  const v = ((vRaw % 1) + 1) % 1;
  const phase = (config.seed % 97) * 0.37;
  const amp = (config.waveAmplitude / 100) * 0.85;
  const TAU = Math.PI * 2;

  const isMetal = config.preset === 'metal-brushed';
  const isMarble = config.preset === 'marble-vein';
  const isStone = config.preset === 'stone-travertine';
  const isClay = config.preset === 'terracotta-clay';

  // Tile-periodic wave harmonic distortion
  const warp1 =
    Math.sin(TAU * (u * 1 + v * 2) + phase) * 0.45 +
    Math.cos(TAU * (u * 2 - v * 1) + phase * 1.3) * 0.3;
  const warp2 = Math.sin(TAU * (u * 3 + v * 3) + phase * 2.1) * 0.2;

  // Periodic knot distortion
  let knotInfluence = 0;
  const knots = getProceduralKnots(config);
  for (const k of knots) {
    const d = periodicDist(u, v, k.u, k.v);
    if (d < k.radius * 2.2) {
      const f = 1 - d / (k.radius * 2.2);
      knotInfluence += f * f * 1.4;
    }
  }

  let val = 0.5;
  if (isMetal) {
    // Crisp horizontal/vertical brushed sheen bands
    const bands =
      0.5 +
      0.34 * Math.sin(TAU * (v * 6) + phase) +
      0.16 * Math.sin(TAU * (v * 14 + u * 1) + phase * 1.7);
    val = bands;
  } else if (isMarble) {
    // Diagonal periodic marble veins
    const vein = Math.sin(TAU * (u * 2 + v * 1 + warp1 * amp * 1.1 + warp2 * 0.4) + phase);
    val = Math.pow(Math.abs(vein), 0.65);
  } else if (isStone || isClay) {
    // Layered sedimentary strata + subtle grain
    const strata =
      0.5 +
      0.32 * Math.sin(TAU * (v * 3 + warp1 * amp * 0.45) + phase) +
      0.18 * Math.cos(TAU * (u * 4 + v * 5) + phase);
    val = strata - knotInfluence * 0.28;
  } else {
    // Wood grain rings & longitudinal fibers (periodic in both U and V!)
    const plankOffset =
      config.plankCount > 1
        ? (Math.floor(v * config.plankCount) * 0.37) % 1
        : 0;
    const grainCoord =
      (v * 5 + plankOffset + warp1 * amp * 0.55 + warp2 * amp * 0.25 + knotInfluence * 0.9) *
      TAU;
    const rings = 0.5 + 0.5 * Math.sin(grainCoord);
    const fineFibers = 0.5 + 0.5 * Math.sin(TAU * (v * 16 + u * 1 + warp1 * 0.2) + phase);
    val = rings * 0.76 + fineFibers * 0.24 - knotInfluence * 0.32;
  }

  return Math.max(0, Math.min(1, val));
}

export function sampleProceduralTextureColor(
  u: number,
  v: number,
  config: ProceduralVectorTextureConfig
): string {
  const val = evaluateProceduralField(u, v, config);
  if (val < 0.5) {
    return mixHexColors(config.darkColor, config.midColor, val * 2);
  }
  return mixHexColors(config.midColor, config.baseColor, (val - 0.5) * 2);
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

/**
 * Generates a pure, ultra-lightweight 3-Layer Procedural Vector Texture SVG:
 *  Layer 1: Polygons Layer (<polygon> / <rect> crisp geometric grain)
 *  Layer 2: Gradients Layer (<linearGradient> & <radialGradient> mapped to facets)
 *  Layer 3: Lines Layer (<path> / <line> micro-cracks, plank seams, & wood knots)
 */
export function generateProceduralVectorTexture(
  config: ProceduralVectorTextureConfig
): ProceduralVectorTextureResult {
  const W = config.tileSize || 256;
  const H = W;
  const cols = Math.max(6, Math.min(28, Math.round(config.gridCols)));
  const rows = Math.max(6, Math.min(28, Math.round(config.gridRows)));
  const cellW = W / cols;
  const cellH = H / rows;
  const jitter = (config.polygonJitter / 100) * 0.34;
  const rng = mulberry32(config.seed * 3571 + 29);

  // Build tile-periodic vertex grid (grid[r][c]) so edge vertices match identically for Seamless Tiling!
  const vx: number[][] = [];
  const vy: number[][] = [];
  for (let r = 0; r <= rows; r++) {
    vx[r] = [];
    vy[r] = [];
    for (let c = 0; c <= cols; c++) {
      const rr = r % rows;
      const cc = c % cols;
      // Deterministic per-cell-corner periodic jitter
      const cornerSeed = (rr * 97 + cc * 31 + config.seed * 13) >>> 0;
      const crng = mulberry32(cornerSeed);
      const jx = r === 0 || r === rows || c === 0 || c === cols ? 0 : (crng() - 0.5) * cellW * jitter;
      const jy = r === 0 || r === rows || c === 0 || c === cols ? 0 : (crng() - 0.5) * cellH * jitter;
      vx[r][c] = c * cellW + jx;
      vy[r][c] = r * cellH + jy;
    }
  }

  // =========================================================================
  // LAYER 2 DEFS: Shared Multi-Stop Gradients (<linearGradient> & <radialGradient>)
  // =========================================================================
  const gradDefs: string[] = [];
  const gradIntensity = Math.max(0, Math.min(1, config.gradientDepth / 100));
  const paletteBands = 6;
  const lightLift = mixHexColors(config.baseColor, '#ffffff', 0.14 * gradIntensity);
  const deepShadow = mixHexColors(config.darkColor, '#000000', 0.22 * gradIntensity);

  if (config.showGradients) {
    for (let b = 0; b < paletteBands; b++) {
      const t = b / (paletteBands - 1);
      const cA =
        t < 0.5
          ? mixHexColors(deepShadow, config.midColor, t * 2)
          : mixHexColors(config.midColor, lightLift, (t - 0.5) * 2);
      const cB = mixHexColors(cA, t > 0.5 ? config.darkColor : config.baseColor, 0.26 * gradIntensity);
      const angleX2 = b % 2 === 0 ? '100%' : '85%';
      const angleY2 = b % 2 === 0 ? '35%' : '100%';
      gradDefs.push(
        `    <linearGradient id="pvGrad${b}" x1="0%" y1="0%" x2="${angleX2}" y2="${angleY2}">` +
          `<stop offset="0%" stop-color="${cA}"/>` +
          `<stop offset="100%" stop-color="${cB}"/>` +
          `</linearGradient>`
      );
    }

    // Global subtle depth lighting vignette gradient + knot radial gradient
    gradDefs.push(
      `    <linearGradient id="pvDepthOverlay" x1="0%" y1="0%" x2="0%" y2="100%">` +
        `<stop offset="0%" stop-color="#ffffff" stop-opacity="${(0.12 * gradIntensity).toFixed(2)}"/>` +
        `<stop offset="50%" stop-color="#ffffff" stop-opacity="0"/>` +
        `<stop offset="100%" stop-color="#000000" stop-opacity="${(0.18 * gradIntensity).toFixed(2)}"/>` +
        `</linearGradient>`
    );
    gradDefs.push(
      `    <radialGradient id="pvKnotGrad" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="${deepShadow}" stop-opacity="${(0.75 * gradIntensity).toFixed(2)}"/>` +
        `<stop offset="65%" stop-color="${config.darkColor}" stop-opacity="${(0.28 * gradIntensity).toFixed(2)}"/>` +
        `<stop offset="100%" stop-color="${config.darkColor}" stop-opacity="0"/>` +
        `</radialGradient>`
    );
  }

  // =========================================================================
  // LAYER 1: POLYGONS LAYER (<polygon> / <rect> geometric grain cells)
  // =========================================================================
  const polygonEls: string[] = [];
  if (config.showPolygons) {
    const isSharpRectGrid = config.polygonJitter <= 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols;
        const v = (r + 0.5) / rows;
        const val = evaluateProceduralField(u, v, config);
        const bandIdx = Math.max(0, Math.min(paletteBands - 1, Math.floor(val * paletteBands)));
        const flatColor = sampleProceduralTextureColor(u, v, config);
        const fillRef = config.showGradients ? `url(#pvGrad${bandIdx})` : flatColor;

        if (isSharpRectGrid) {
          // Crisp Pixel-Vector Rectangle (zero blur at infinite zoom!)
          const x = c * cellW;
          const y = r * cellH;
          polygonEls.push(
            `      <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(cellW + 0.4)}" height="${fmt(cellH + 0.4)}" fill="${fillRef}" />`
          );
        } else {
          // Split quad into 2 crisp Low-Poly triangular <polygon> facets for authentic geometric wood/stone depth
          const x00 = vx[r][c];
          const y00 = vy[r][c];
          const x10 = vx[r][c + 1];
          const y10 = vy[r][c + 1];
          const x11 = vx[r + 1][c + 1];
          const y11 = vy[r + 1][c + 1];
          const x01 = vx[r + 1][c];
          const y01 = vy[r + 1][c];

          const val2 = evaluateProceduralField((c + 0.72) / cols, (r + 0.72) / rows, config);
          const bandIdx2 = Math.max(0, Math.min(paletteBands - 1, Math.floor(val2 * paletteBands)));
          const fillRef2 = config.showGradients
            ? `url(#pvGrad${bandIdx2})`
            : sampleProceduralTextureColor((c + 0.72) / cols, (r + 0.72) / rows, config);

          const diagFlip = (r + c) % 2 === 0;
          if (diagFlip) {
            polygonEls.push(
              `      <polygon points="${fmt(x00)},${fmt(y00)} ${fmt(x10)},${fmt(y10)} ${fmt(x11)},${fmt(y11)}" fill="${fillRef}" stroke="${flatColor}" stroke-width="0.45" />`
            );
            polygonEls.push(
              `      <polygon points="${fmt(x00)},${fmt(y00)} ${fmt(x11)},${fmt(y11)} ${fmt(x01)},${fmt(y01)}" fill="${fillRef2}" stroke="${flatColor}" stroke-width="0.45" />`
            );
          } else {
            polygonEls.push(
              `      <polygon points="${fmt(x00)},${fmt(y00)} ${fmt(x10)},${fmt(y10)} ${fmt(x01)},${fmt(y01)}" fill="${fillRef}" stroke="${flatColor}" stroke-width="0.45" />`
            );
            polygonEls.push(
              `      <polygon points="${fmt(x10)},${fmt(y10)} ${fmt(x11)},${fmt(y11)} ${fmt(x01)},${fmt(y01)}" fill="${fillRef2}" stroke="${flatColor}" stroke-width="0.45" />`
            );
          }
        }
      }
    }
  }

  // =========================================================================
  // LAYER 2 OVERLAY: Gradients & Knot Shading Layer
  // =========================================================================
  const gradientLayerEls: string[] = [];
  const knots = getProceduralKnots(config);
  if (config.showGradients) {
    gradientLayerEls.push(
      `      <rect x="0" y="0" width="${W}" height="${H}" fill="url(#pvDepthOverlay)" />`
    );
    for (const k of knots) {
      const cx = k.u * W;
      const cy = k.v * H;
      const rx = k.radius * W * 1.45;
      const ry = k.radius * H * 0.75;
      gradientLayerEls.push(
        `      <ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}" fill="url(#pvKnotGrad)" />`
      );
    }
  }

  // =========================================================================
  // LAYER 3: LINES LAYER (<path> & <line> micro-cracks, plank seams, & sharp knots)
  // =========================================================================
  const lineEls: string[] = [];
  if (config.showLines && config.lineDensity > 0) {
    const strokeDark = mixHexColors(config.darkColor, '#000000', 0.35);
    const strokeHighlight = mixHexColors(config.baseColor, '#ffffff', 0.25);
    const fiberCount = Math.max(4, Math.round((config.lineDensity / 100) * 24));
    const ampPx = (config.waveAmplitude / 100) * 14;
    const phase = (config.seed % 97) * 0.37;

    // 3a. Tile-periodic wood/stone/metal fiber paths
    for (let i = 0; i < fiberCount; i++) {
      const baseY = ((i + 0.5) / fiberCount) * H;
      const steps = 10;
      let d = '';
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * W;
        // Periodic sin(2πu) ensures start Y == end Y for 100% seamless horizontal tiling!
        const dy =
          Math.sin(u * Math.PI * 2 + phase + i * 0.85) * ampPx * 0.55 +
          Math.sin(u * Math.PI * 4 - phase + i * 1.7) * ampPx * 0.22;
        const y = baseY + dy;
        d += s === 0 ? `M ${fmt(x)} ${fmt(y)}` : ` L ${fmt(x)} ${fmt(y)}`;
      }
      const isHighlight = i % 4 === 0;
      const sw = isHighlight ? 0.8 : 0.7 + rng() * 0.8;
      const opacity = isHighlight ? 0.24 : 0.28 + rng() * 0.28;
      lineEls.push(
        `      <path d="${d}" fill="none" stroke="${isHighlight ? strokeHighlight : strokeDark}" stroke-width="${sw.toFixed(1)}" stroke-opacity="${opacity.toFixed(2)}" />`
      );
    }

    // 3b. Plank seams (فواصل الألواح الخشبية)
    if (config.plankCount > 1) {
      for (let p = 1; p < config.plankCount; p++) {
        const y = (p / config.plankCount) * H;
        lineEls.push(
          `      <line x1="0" y1="${fmt(y)}" x2="${W}" y2="${fmt(y)}" stroke="${strokeDark}" stroke-width="1.6" stroke-opacity="0.72" />`
        );
        lineEls.push(
          `      <line x1="0" y1="${fmt(y + 1.4)}" x2="${W}" y2="${fmt(y + 1.4)}" stroke="${strokeHighlight}" stroke-width="0.9" stroke-opacity="0.32" />`
        );
      }
    }

    // 3c. Crisp geometric wood knots / micro-crack rings
    for (const k of knots) {
      const cx = k.u * W;
      const cy = k.v * H;
      const rx = k.radius * W * 0.85;
      const ry = k.radius * H * 0.42;
      lineEls.push(
        `      <polygon points="${fmt(cx - rx)},${fmt(cy)} ${fmt(cx - rx * 0.45)},${fmt(cy - ry)} ${fmt(cx + rx * 0.45)},${fmt(cy - ry)} ${fmt(cx + rx)},${fmt(cy)} ${fmt(cx + rx * 0.45)},${fmt(cy + ry)} ${fmt(cx - rx * 0.45)},${fmt(cy + ry)}" fill="none" stroke="${strokeDark}" stroke-width="1.2" stroke-opacity="0.62" />`
      );
      lineEls.push(
        `      <polygon points="${fmt(cx - rx * 0.52)},${fmt(cy)} ${fmt(cx)},${fmt(cy - ry * 0.55)} ${fmt(cx + rx * 0.52)},${fmt(cy)} ${fmt(cx)},${fmt(cy + ry * 0.55)}" fill="${strokeDark}" fill-opacity="0.34" stroke="${strokeDark}" stroke-width="0.9" stroke-opacity="0.7" />`
      );
    }
  }

  const innerContent = [
    `    <rect x="0" y="0" width="${W}" height="${H}" fill="${config.midColor}" />`,
    config.showPolygons
      ? `    <g id="layer-polygons" shape-rendering="crispEdges">\n${polygonEls.join('\n')}\n    </g>`
      : '',
    config.showGradients
      ? `    <g id="layer-gradients">\n${gradientLayerEls.join('\n')}\n    </g>`
      : '',
    config.showLines
      ? `    <g id="layer-lines" stroke-linecap="square">\n${lineEls.join('\n')}\n    </g>`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const defsBlock =
    gradDefs.length > 0 ? `  <defs>\n${gradDefs.join('\n')}\n  </defs>\n` : '';

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
    defsBlock.trimEnd(),
    innerContent,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');

  const seamlessSvgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * 2} ${H * 2}" width="${W * 2}" height="${H * 2}">`,
    `  <defs>`,
    ...gradDefs,
    `    <pattern id="lamaProceduralPattern" width="${W}" height="${H}" patternUnits="userSpaceOnUse">`,
    innerContent,
    `    </pattern>`,
    `  </defs>`,
    `  <rect width="100%" height="100%" fill="url(#lamaProceduralPattern)" />`,
    `</svg>`,
  ].join('\n');

  const byteSize = new TextEncoder().encode(
    config.seamlessPattern ? seamlessSvgMarkup : svgMarkup
  ).length;

  return {
    svgMarkup,
    seamlessSvgMarkup,
    stats: {
      polygonCount: polygonEls.length,
      gradientCount: gradDefs.length,
      lineCount: lineEls.length,
      byteSize,
      kbSize: (byteSize / 1024).toFixed(1),
    },
  };
}
