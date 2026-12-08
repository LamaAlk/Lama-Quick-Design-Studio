// Image-to-3-Layer SVG Material Engine + Similar SVG Variations Generator
// Takes ANY uploaded photo (or active canvas layer) and extracts 3 distinct SVG vector layers:
//   1. Polygons Layer (Color Separation via K-means + contour polygonization + smart reduction)
//   2. Gradients Layer (Per-region directional <linearGradient> + illumination <radialGradient>)
//   3. Black Outline Lines Layer (Sobel dark-edge & crease detection -> traced <path> lines)
// Also analyzes the photo's visual DNA (palette, weights, dominant grain angle, anisotropy, edge density)
// to generate unlimited similar seamless 3-layer SVG material variations!

import {
  ProceduralVectorTextureConfig,
  mixHexColors,
} from './proceduralVectorTextures';

export interface ImageMaterialOptions {
  colorCount: number; // 3..10 separated color layers
  polygonSimplify: number; // 0..100 smart polygon reduction
  gradientDepth: number; // 0..100 gradient shading strength
  lineThreshold: number; // 10..90 sensitivity for black outlines & creases
  lineWidth: number; // 0.6..3.5 px
  lineColor: string; // default '#0B0B0C'
  showPolygons: boolean;
  showGradients: boolean;
  showLines: boolean;
  seamlessMirror: boolean; // mirrors tile seamlessly for repeat tiling
}

export const DEFAULT_IMAGE_MATERIAL_OPTIONS: ImageMaterialOptions = {
  colorCount: 6,
  polygonSimplify: 38,
  gradientDepth: 75,
  lineThreshold: 42,
  lineWidth: 1.4,
  lineColor: '#0B0B0C',
  showPolygons: true,
  showGradients: true,
  showLines: true,
  seamlessMirror: false,
};

export interface ImageMaterialDNA {
  palette: string[]; // sorted darkest -> lightest
  weights: number[]; // fractional area per palette color
  dominantAngleDeg: number; // -90..90 computed from Sobel structure tensor
  anisotropy: number; // 0 (isotropic/spotted) .. 1 (strong directional fibers like wood/metal)
  edgeDensity: number; // 0..1
  contrast: number; // 0..1
  scaleFreq: number; // estimated spatial pattern frequency (2..10)
}

export interface ThreeLayerMaterialSvgResult {
  width: number;
  height: number;
  /** Full combined 3-layer SVG (respects showPolygons / showGradients / showLines) */
  svgMarkup: string;
  /** Seamless <pattern> wrapped SVG */
  seamlessSvgMarkup: string;
  /** Isolated Layer 1 SVG (Color-separated Polygons only) */
  polygonsOnlySvg: string;
  /** Isolated Layer 2 SVG (Extracted Gradients & Depth only) */
  gradientsOnlySvg: string;
  /** Isolated Layer 3 SVG (Black Outline Lines & Creases only) */
  linesOnlySvg: string;
  palette: string[];
  dna: ImageMaterialDNA;
  stats: {
    polygonCount: number;
    gradientCount: number;
    lineCount: number;
    kbSize: string;
  };
}

export interface GeneratedMaterialVariationItem {
  id: string;
  seed: number;
  titleAr: string;
  styleTag: string;
  result: ThreeLayerMaterialSvgResult;
}

interface Pt {
  x: number;
  y: number;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [c(r), c(g), c(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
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
  const v = parseInt(full, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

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

// =========================================================================
// 1. POLYGON SIMPLIFICATION (Douglas-Peucker for closed rings & open lines)
// =========================================================================
function pointLineDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function simplifyOpenPolyline(pts: Pt[], eps: number): Pt[] {
  if (pts.length <= 2 || eps <= 0.05) return pts;
  let maxDist = 0;
  let splitIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointLineDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      splitIdx = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyOpenPolyline(pts.slice(0, splitIdx + 1), eps);
    const right = simplifyOpenPolyline(pts.slice(splitIdx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function simplifyClosedRing(pts: Pt[], eps: number): Pt[] {
  if (pts.length <= 4) return pts;
  // Remove collinear points first
  const clean: Pt[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (Math.abs(cross) > 0.01) clean.push(curr);
  }
  if (clean.length <= 3 || eps <= 0.1) return clean;
  // Split ring into two halves at farthest vertex from index 0
  let farIdx = Math.floor(clean.length / 2);
  let maxD = -1;
  for (let i = 1; i < clean.length; i++) {
    const d = (clean[i].x - clean[0].x) ** 2 + (clean[i].y - clean[0].y) ** 2;
    if (d > maxD) {
      maxD = d;
      farIdx = i;
    }
  }
  const h1 = simplifyOpenPolyline(clean.slice(0, farIdx + 1), eps);
  const h2 = simplifyOpenPolyline([...clean.slice(farIdx), clean[0]], eps);
  const merged = [...h1.slice(0, -1), ...h2.slice(0, -1)];
  return merged.length >= 3 ? merged : clean;
}

function polygonArea(pts: Pt[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(area) * 0.5;
}

// =========================================================================
// 2. DIRECTED BOUNDARY CONTOUR TRACER FOR BINARY CLUSTER MASK
// =========================================================================
function traceMaskContours(mask: Uint8Array, w: number, h: number): Pt[][] {
  // Collect directed grid edges around mask===1 cells (clockwise exterior, ccw holes)
  const edgesByStart = new Map<number, number[]>();
  const keyOf = (x: number, y: number) => y * (w + 1) + x;

  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const k1 = keyOf(x1, y1);
    const k2 = keyOf(x2, y2);
    let arr = edgesByStart.get(k1);
    if (!arr) {
      arr = [];
      edgesByStart.set(k1, arr);
    }
    arr.push(k2);
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === 0) continue;
      if (y === 0 || mask[(y - 1) * w + x] === 0) addEdge(x, y, x + 1, y);
      if (x === w - 1 || mask[y * w + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || mask[(y + 1) * w + x] === 0) addEdge(x + 1, y + 1, x, y + 1);
      if (x === 0 || mask[y * w + (x - 1)] === 0) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Pt[][] = [];
  for (const [startKey, nexts] of edgesByStart.entries()) {
    while (nexts.length > 0) {
      const loop: Pt[] = [];
      let curr = startKey;
      let next = nexts.pop()!;
      loop.push({ x: curr % (w + 1), y: Math.floor(curr / (w + 1)) });

      let guard = 0;
      while (next !== startKey && guard < w * h * 4) {
        guard++;
        loop.push({ x: next % (w + 1), y: Math.floor(next / (w + 1)) });
        const candidates = edgesByStart.get(next);
        if (!candidates || candidates.length === 0) break;
        curr = next;
        next = candidates.pop()!;
      }
      if (loop.length >= 4) {
        loops.push(loop);
      }
    }
  }
  return loops;
}

// =========================================================================
// 3. K-MEANS COLOR QUANTIZATION + PER-CLUSTER DIRECTIONAL GRADIENT FITTING
// =========================================================================
interface ColorClusterData {
  centerHex: string;
  lightHex: string;
  darkHex: string;
  gradX1: number;
  gradY1: number;
  gradX2: number;
  gradY2: number;
  count: number;
  luma: number;
}

function quantizeImageColors(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  kRaw: number
): { labels: Int16Array; clusters: ColorClusterData[] } {
  const total = w * h;
  const k = Math.max(2, Math.min(10, Math.round(kRaw)));

  // Deterministic spread initialization using luminance quantiles
  const samples: { r: number; g: number; b: number; l: number }[] = [];
  const step = Math.max(1, Math.floor(total / 2500));
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 20) continue;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    samples.push({ r, g, b, l: 0.299 * r + 0.587 * g + 0.114 * b });
  }
  if (samples.length === 0) {
    samples.push({ r: 120, g: 120, b: 120, l: 120 });
  }
  samples.sort((a, b) => a.l - b.l);

  const centers: [number, number, number][] = [];
  for (let c = 0; c < k; c++) {
    const idx = Math.min(
      samples.length - 1,
      Math.floor(((c + 0.5) / k) * samples.length)
    );
    centers.push([samples[idx].r, samples[idx].g, samples[idx].b]);
  }

  const labels = new Int16Array(total);
  // 7 fast K-means iterations
  for (let iter = 0; iter < 7; iter++) {
    const sumR = new Float64Array(k);
    const sumG = new Float64Array(k);
    const sumB = new Float64Array(k);
    const cnt = new Int32Array(k);

    for (let i = 0; i < total; i++) {
      const o = i * 4;
      if (data[o + 3] < 20) {
        labels[i] = -1;
        continue;
      }
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const dr = r - centers[c][0];
        const dg = g - centers[c][1];
        const db = b - centers[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[i] = bestC;
      sumR[bestC] += r;
      sumG[bestC] += g;
      sumB[bestC] += b;
      cnt[bestC]++;
    }

    for (let c = 0; c < k; c++) {
      if (cnt[c] > 0) {
        centers[c][0] = sumR[c] / cnt[c];
        centers[c][1] = sumG[c] / cnt[c];
        centers[c][2] = sumB[c] / cnt[c];
      }
    }
  }

  // Fit real per-cluster light-to-dark linear gradient direction & color stops from actual pixels!
  const sumX = new Float64Array(k);
  const sumY = new Float64Array(k);
  const sumL = new Float64Array(k);
  const cnt = new Int32Array(k);
  const minRgb: [number, number, number][] = Array.from({ length: k }, () => [255, 255, 255]);
  const maxRgb: [number, number, number][] = Array.from({ length: k }, () => [0, 0, 0]);
  const minL = new Float64Array(k).fill(999);
  const maxL = new Float64Array(k).fill(-1);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const c = labels[idx];
      if (c < 0) continue;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      sumX[c] += x;
      sumY[c] += y;
      sumL[c] += l;
      cnt[c]++;
      if (l < minL[c]) {
        minL[c] = l;
        minRgb[c] = [r, g, b];
      }
      if (l > maxL[c]) {
        maxL[c] = l;
        maxRgb[c] = [r, g, b];
      }
    }
  }

  // Compute covariance of (x, y) with luminance to find true highlight -> shadow vector per cluster!
  const covXL = new Float64Array(k);
  const covYL = new Float64Array(k);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const c = labels[idx];
      if (c < 0 || cnt[c] === 0) continue;
      const o = idx * 4;
      const l = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
      const dl = l - sumL[c] / cnt[c];
      covXL[c] += (x - sumX[c] / cnt[c]) * dl;
      covYL[c] += (y - sumY[c] / cnt[c]) * dl;
    }
  }

  const rawClusters: (ColorClusterData & { oldIdx: number })[] = [];
  for (let c = 0; c < k; c++) {
    const centerHex = rgbToHex(centers[c][0], centers[c][1], centers[c][2]);
    const lightHex =
      cnt[c] > 0
        ? mixHexColors(centerHex, rgbToHex(maxRgb[c][0], maxRgb[c][1], maxRgb[c][2]), 0.65)
        : mixHexColors(centerHex, '#ffffff', 0.18);
    const darkHex =
      cnt[c] > 0
        ? mixHexColors(centerHex, rgbToHex(minRgb[c][0], minRgb[c][1], minRgb[c][2]), 0.65)
        : mixHexColors(centerHex, '#000000', 0.22);

    const ang = Math.atan2(covYL[c], covXL[c]);
    const dx = Math.cos(ang) * 45;
    const dy = Math.sin(ang) * 45;

    rawClusters.push({
      oldIdx: c,
      centerHex,
      lightHex,
      darkHex,
      gradX1: Math.round(50 + dx),
      gradY1: Math.round(50 + dy),
      gradX2: Math.round(50 - dx),
      gradY2: Math.round(50 - dy),
      count: cnt[c],
      luma: 0.299 * centers[c][0] + 0.587 * centers[c][1] + 0.114 * centers[c][2],
    });
  }

  // Sort clusters darkest -> lightest for deterministic layering & clean DNA palette
  rawClusters.sort((a, b) => a.luma - b.luma);
  const remap = new Int16Array(k);
  rawClusters.forEach((rc, newIdx) => {
    remap[rc.oldIdx] = newIdx;
  });
  for (let i = 0; i < total; i++) {
    if (labels[i] >= 0) labels[i] = remap[labels[i]];
  }

  return { labels, clusters: rawClusters };
}

// =========================================================================
// 4. SOBEL BLACK OUTLINES & CREASE LINE TRACER + STRUCTURE TENSOR DNA
// =========================================================================
function extractBlackOutlineLinesAndDNA(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  lineThreshold: number,
  simplifyEps: number
): {
  polylines: Pt[][];
  dominantAngleDeg: number;
  anisotropy: number;
  edgeDensity: number;
  contrast: number;
} {
  const total = w * h;
  const gray = new Float32Array(total);
  let meanL = 0;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const l = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    gray[i] = l;
    meanL += l;
  }
  meanL /= Math.max(1, total);

  let varL = 0;
  for (let i = 0; i < total; i++) {
    const d = gray[i] - meanL;
    varL += d * d;
  }
  const contrast = Math.min(1, Math.sqrt(varL / Math.max(1, total)) / 92);

  const mag = new Float32Array(total);
  const gxArr = new Float32Array(total);
  const gyArr = new Float32Array(total);
  let jxx = 0;
  let jyy = 0;
  let jxy = 0;
  let maxMag = 1;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const gx =
        -gray[idx - w - 1] +
        gray[idx - w + 1] -
        2 * gray[idx - 1] +
        2 * gray[idx + 1] -
        gray[idx + w - 1] +
        gray[idx + w + 1];
      const gy =
        -gray[idx - w - 1] -
        2 * gray[idx - w] -
        gray[idx - w + 1] +
        gray[idx + w - 1] +
        2 * gray[idx + w] +
        gray[idx + w + 1];

      // Also detect dark narrow valleys/creases (pixel darker than its 4-neighbors)
      const avgNb =
        (gray[idx - 1] + gray[idx + 1] + gray[idx - w] + gray[idx + w]) * 0.25;
      const valleyBoost = Math.max(0, (avgNb - gray[idx]) * 3.8);

      const m = Math.hypot(gx, gy) + valleyBoost;
      mag[idx] = m;
      gxArr[idx] = gx;
      gyArr[idx] = gy;
      if (m > maxMag) maxMag = m;

      jxx += gx * gx;
      jyy += gy * gy;
      jxy += gx * gy;
    }
  }

  // Structure tensor gives dominant fiber/edge orientation & anisotropy!
  // Note: Gradient is perpendicular to fiber direction, so add 90 deg for fiber direction.
  const gradAngleRad = 0.5 * Math.atan2(2 * jxy, jxx - jyy);
  let fiberAngleDeg = ((gradAngleRad * 180) / Math.PI + 90) % 180;
  if (fiberAngleDeg > 90) fiberAngleDeg -= 180;
  if (fiberAngleDeg < -90) fiberAngleDeg += 180;
  const trace = jxx + jyy + 1e-6;
  const anisotropy = Math.min(1, Math.hypot(jxx - jyy, 2 * jxy) / trace);

  // Threshold edge pixels with non-maximum suppression for crisp 1px lines
  // Higher slider (10..90) => MORE lines (lower threshold)
  const normThresh = Math.max(0.08, 0.52 - (lineThreshold / 100) * 0.42);
  const absThresh = maxMag * normThresh;

  const edgeMask = new Uint8Array(total);
  let edgeCount = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const m = mag[idx];
      if (m < absThresh) continue;
      // Directional non-maximum suppression
      const ax = Math.abs(gxArr[idx]);
      const ay = Math.abs(gyArr[idx]);
      let n1 = 0;
      let n2 = 0;
      if (ax >= ay) {
        n1 = mag[idx - 1];
        n2 = mag[idx + 1];
      } else {
        n1 = mag[idx - w];
        n2 = mag[idx + w];
      }
      if (m >= n1 && m >= n2) {
        edgeMask[idx] = 1;
        edgeCount++;
      }
    }
  }

  // Trace connected 8-neighbor chains into clean polylines
  const visited = new Uint8Array(total);
  const polylines: Pt[][] = [];
  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  const traceFrom = (sx: number, sy: number): Pt[] => {
    const chain: Pt[] = [{ x: sx + 0.5, y: sy + 0.5 }];
    visited[sy * w + sx] = 1;
    let cx = sx;
    let cy = sy;
    for (let step = 0; step < 300; step++) {
      let bestX = -1;
      let bestY = -1;
      let bestM = -1;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx <= 0 || nx >= w - 1 || ny <= 0 || ny >= h - 1) continue;
        const nIdx = ny * w + nx;
        if (edgeMask[nIdx] === 1 && visited[nIdx] === 0) {
          if (mag[nIdx] > bestM) {
            bestM = mag[nIdx];
            bestX = nx;
            bestY = ny;
          }
        }
      }
      if (bestX < 0) break;
      visited[bestY * w + bestX] = 1;
      chain.push({ x: bestX + 0.5, y: bestY + 0.5 });
      cx = bestX;
      cy = bestY;
    }
    return chain;
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (edgeMask[idx] === 1 && visited[idx] === 0) {
        const chain = traceFrom(x, y);
        if (chain.length >= 3) {
          const simplified = simplifyOpenPolyline(chain, Math.max(0.65, simplifyEps));
          if (simplified.length >= 2) {
            polylines.push(simplified);
          }
        }
      }
    }
  }

  return {
    polylines,
    dominantAngleDeg: Math.round(fiberAngleDeg),
    anisotropy,
    edgeDensity: Math.min(1, edgeCount / Math.max(1, total * 0.16)),
    contrast,
  };
}

// =========================================================================
// 5. CORE EXTRACTOR: IMAGE CANVAS/ELEMENT -> 3-LAYER SVG MATERIAL!
// =========================================================================
export function extractMaterialFromImage(
  source: HTMLImageElement | HTMLCanvasElement,
  options: ImageMaterialOptions = DEFAULT_IMAGE_MATERIAL_OPTIONS
): ThreeLayerMaterialSvgResult {
  const srcW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;

  // Working resolution balanced for fast crisp tracing & small SVG file size
  const maxGrid = 124;
  const scale = Math.min(maxGrid / Math.max(1, srcW), maxGrid / Math.max(1, srcH), 1);
  const gw = Math.max(32, Math.round(srcW * scale));
  const gh = Math.max(32, Math.round(srcH * scale));

  // Output viewBox scaled cleanly to 256px max dimension
  const outScale = 256 / Math.max(gw, gh);
  const outW = Math.round(gw * outScale);
  const outH = Math.round(gh * outScale);

  const work = document.createElement('canvas');
  work.width = gw;
  work.height = gh;
  const wCtx = work.getContext('2d');
  if (wCtx) {
    if (options.seamlessMirror) {
      // 2x2 mirrored tile inside working canvas -> guarantees 100% seamless edges on ANY photo!
      const hw = Math.ceil(gw / 2);
      const hh = Math.ceil(gh / 2);
      wCtx.drawImage(source, 0, 0, hw, hh);
      wCtx.save();
      wCtx.translate(gw, 0);
      wCtx.scale(-1, 1);
      wCtx.drawImage(source, 0, 0, hw, hh);
      wCtx.restore();
      wCtx.save();
      wCtx.translate(0, gh);
      wCtx.scale(1, -1);
      wCtx.drawImage(source, 0, 0, hw, hh);
      wCtx.restore();
      wCtx.save();
      wCtx.translate(gw, gh);
      wCtx.scale(-1, -1);
      wCtx.drawImage(source, 0, 0, hw, hh);
      wCtx.restore();
    } else {
      wCtx.drawImage(source, 0, 0, gw, gh);
    }
  }

  const imgData = wCtx ? wCtx.getImageData(0, 0, gw, gh).data : new Uint8ClampedArray(gw * gh * 4);

  // Step 1: K-Means Color Separation + Per-Cluster Real Gradient Extraction
  const { labels, clusters } = quantizeImageColors(imgData, gw, gh, options.colorCount);

  // Step 2: Trace & simplify polygons for each separated color layer
  const simplifyEps = 0.45 + (options.polygonSimplify / 100) * 2.4;
  const gradStrength = Math.max(0, Math.min(1, options.gradientDepth / 100));

  const gradDefs: string[] = [];
  const flatPolygonEls: string[] = [];
  const shadedPolygonEls: string[] = [];
  const gradientOnlyEls: string[] = [];

  clusters.forEach((cl, cIdx) => {
    const cLight = mixHexColors(cl.centerHex, cl.lightHex, gradStrength);
    const cDark = mixHexColors(cl.centerHex, cl.darkHex, gradStrength);
    gradDefs.push(
      `    <linearGradient id="matGrad${cIdx}" x1="${cl.gradX1}%" y1="${cl.gradY1}%" x2="${cl.gradX2}%" y2="${cl.gradY2}%">` +
        `<stop offset="0%" stop-color="${cLight}" />` +
        `<stop offset="52%" stop-color="${cl.centerHex}" />` +
        `<stop offset="100%" stop-color="${cDark}" />` +
        `</linearGradient>`
    );

    const mask = new Uint8Array(gw * gh);
    for (let i = 0; i < gw * gh; i++) {
      if (labels[i] === cIdx) mask[i] = 1;
    }
    const loops = traceMaskContours(mask, gw, gh);
    const minArea = 1.6 + (options.polygonSimplify / 100) * 6;

    for (const loop of loops) {
      const simp = simplifyClosedRing(loop, simplifyEps);
      if (simp.length < 3 || polygonArea(simp) < minArea) continue;
      const ptsAttr = simp
        .map((p) => `${fmt(p.x * outScale)},${fmt(p.y * outScale)}`)
        .join(' ');
      flatPolygonEls.push(
        `      <polygon points="${ptsAttr}" fill="${cl.centerHex}" stroke="${cl.centerHex}" stroke-width="0.6" stroke-linejoin="round" />`
      );
      shadedPolygonEls.push(
        `      <polygon points="${ptsAttr}" fill="url(#matGrad${cIdx})" stroke="${cl.centerHex}" stroke-width="0.55" stroke-linejoin="round" />`
      );
      gradientOnlyEls.push(
        `      <polygon points="${ptsAttr}" fill="url(#matGrad${cIdx})" opacity="0.92" />`
      );
    }
  });

  // Global ambient depth radial gradient derived from image contrast
  gradDefs.push(
    `    <radialGradient id="matDepthSheen" cx="35%" cy="28%" r="78%">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="${(0.18 * gradStrength).toFixed(2)}" />` +
      `<stop offset="60%" stop-color="#ffffff" stop-opacity="0" />` +
      `<stop offset="100%" stop-color="#000000" stop-opacity="${(0.24 * gradStrength).toFixed(2)}" />` +
      `</radialGradient>`
  );

  // Step 3: Extract Black Outlines & Crease Lines Layer (Sobel + Valley Detection)
  const { polylines, dominantAngleDeg, anisotropy, edgeDensity, contrast } =
    extractBlackOutlineLinesAndDNA(imgData, gw, gh, options.lineThreshold, simplifyEps * 0.72);

  const lineEls: string[] = [];
  for (const chain of polylines) {
    const d = chain
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x * outScale)} ${fmt(p.y * outScale)}`)
      .join(' ');
    lineEls.push(
      `      <path d="${d}" fill="none" stroke="${options.lineColor}" stroke-width="${options.lineWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.86" />`
    );
  }

  // Base background fill (most frequent cluster color so there are zero transparent pinholes)
  let dominantCluster = clusters[0];
  for (const cl of clusters) {
    if (cl.count > dominantCluster.count) dominantCluster = cl;
  }
  const baseFillHex = dominantCluster?.centerHex ?? '#6b4c35';

  // Assemble the 3 cleanly labeled SVG groups!
  const activePolygons = options.showGradients ? shadedPolygonEls : flatPolygonEls;
  const defsXml = `  <defs>\n${gradDefs.join('\n')}\n  </defs>`;

  const innerCombined = [
    options.showPolygons
      ? `    <rect width="${outW}" height="${outH}" fill="${baseFillHex}" />\n    <g id="layer-polygons" data-layer="Polygons Color Separation">\n${activePolygons.join('\n')}\n    </g>`
      : '',
    options.showGradients
      ? `    <g id="layer-gradients" data-layer="Gradients Shading">\n${
          options.showPolygons
            ? `      <rect width="${outW}" height="${outH}" fill="url(#matDepthSheen)" />`
            : `${gradientOnlyEls.join('\n')}\n      <rect width="${outW}" height="${outH}" fill="url(#matDepthSheen)" />`
        }\n    </g>`
      : '',
    options.showLines
      ? `    <g id="layer-lines" data-layer="Black Outlines & Creases">\n${lineEls.join('\n')}\n    </g>`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}">`,
    defsXml,
    innerCombined,
    `</svg>`,
  ].join('\n');

  const seamlessSvgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW * 2} ${outH * 2}" width="${outW * 2}" height="${outH * 2}">`,
    `  <defs>`,
    ...gradDefs,
    `    <pattern id="lamaMatPattern" width="${outW}" height="${outH}" patternUnits="userSpaceOnUse">`,
    innerCombined,
    `    </pattern>`,
    `  </defs>`,
    `  <rect width="100%" height="100%" fill="url(#lamaMatPattern)" />`,
    `</svg>`,
  ].join('\n');

  // Individual isolated SVGs for the 3-Layer Inspector AND "Insert 3 Separate Layers onto Canvas"!
  const polygonsOnlySvg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}">`,
    `  <rect width="${outW}" height="${outH}" fill="${baseFillHex}" />`,
    `  <g id="layer-polygons">\n${flatPolygonEls.join('\n')}\n  </g>`,
    `</svg>`,
  ].join('\n');

  const gradientsOnlySvg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}">`,
    defsXml,
    `  <g id="layer-gradients">\n${gradientOnlyEls.join('\n')}\n    <rect width="${outW}" height="${outH}" fill="url(#matDepthSheen)" />\n  </g>`,
    `</svg>`,
  ].join('\n');

  const linesOnlySvg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}">`,
    `  <g id="layer-lines">\n${lineEls.join('\n')}\n  </g>`,
    `</svg>`,
  ].join('\n');

  const totalPix = Math.max(
    1,
    clusters.reduce((acc, c) => acc + c.count, 0)
  );
  const dna: ImageMaterialDNA = {
    palette: clusters.map((c) => c.centerHex),
    weights: clusters.map((c) => c.count / totalPix),
    dominantAngleDeg,
    anisotropy,
    edgeDensity,
    contrast,
    scaleFreq: Math.max(2, Math.min(10, Math.round(3 + edgeDensity * 6))),
  };

  const kbSize = (new TextEncoder().encode(svgMarkup).length / 1024).toFixed(1);

  return {
    width: outW,
    height: outH,
    svgMarkup,
    seamlessSvgMarkup,
    polygonsOnlySvg,
    gradientsOnlySvg,
    linesOnlySvg,
    palette: dna.palette,
    dna,
    stats: {
      polygonCount: flatPolygonEls.length,
      gradientCount: gradDefs.length,
      lineCount: lineEls.length,
      kbSize,
    },
  };
}

// =========================================================================
// 6. SIMILAR MATERIAL VARIATIONS GENERATOR FROM EXTRACTED PHOTO DNA!
// Synthesizes 6 brand-new sibling shapes/patterns matching the uploaded photo's
// exact colors, area proportions, fiber angle, anisotropy, and crack density,
// then runs the exact same 3-Layer SVG Extractor on each!
// =========================================================================
function synthesizeDnaVariationCanvas(
  dna: ImageMaterialDNA,
  seed: number,
  mode: 'fibers' | 'organic-cells' | 'layered-veins' | 'geometric-mosaic' | 'wood-knots' | 'woven-cross',
  size = 120
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const out = img.data;
  const rng = mulberry32(seed * 6133 + 17);
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;
  const phase3 = rng() * Math.PI * 2;

  // Build cumulative color lookup table matching the photo's exact palette weights!
  const paletteRgb = (dna.palette.length >= 2 ? dna.palette : ['#2E1809', '#6B4223', '#B07B4B']).map(
    hexToRgb
  );
  const cdf: number[] = [];
  let acc = 0;
  for (let i = 0; i < paletteRgb.length; i++) {
    acc += dna.weights[i] ?? 1 / paletteRgb.length;
    cdf.push(acc);
  }
  const norm = acc || 1;
  for (let i = 0; i < cdf.length; i++) cdf[i] /= norm;

  const sampleDnaColor = (tRaw: number): [number, number, number] => {
    const t = Math.max(0, Math.min(0.999, tRaw));
    for (let i = 0; i < cdf.length; i++) {
      if (t <= cdf[i]) {
        const prev = i === 0 ? 0 : cdf[i - 1];
        const frac = (t - prev) / Math.max(0.001, cdf[i] - prev);
        const c1 = paletteRgb[i];
        const c2 = paletteRgb[Math.min(paletteRgb.length - 1, i + 1)];
        return [
          c1[0] + (c2[0] - c1[0]) * frac * 0.35,
          c1[1] + (c2[1] - c1[1]) * frac * 0.35,
          c1[2] + (c2[2] - c1[2]) * frac * 0.35,
        ];
      }
    }
    return paletteRgb[paletteRgb.length - 1];
  };

  // Pre-generate tile-periodic Voronoi/knot centers for organic/knot modes
  const cellCount = mode === 'geometric-mosaic' ? 14 : 9;
  const centers: { u: number; v: number; val: number }[] = [];
  for (let i = 0; i < cellCount; i++) {
    centers.push({ u: rng(), v: rng(), val: rng() });
  }

  const ang = (dna.dominantAngleDeg * Math.PI) / 180;
  const cosA = Math.cos(ang);
  const sinA = Math.sin(ang);
  const TAU = Math.PI * 2;
  const freq = Math.max(2, Math.min(7, Math.round(dna.scaleFreq * 0.7)));

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Rotated periodic coordinates aligned to photo's dominant direction
      const ru = u * cosA - v * sinA;
      const rv = u * sinA + v * cosA;

      let field = 0.5;
      if (mode === 'fibers') {
        const warp =
          0.35 * Math.sin(TAU * (u * 2 + v * 1) + phase1) +
          0.2 * Math.cos(TAU * (u * 3 - v * 2) + phase2);
        field =
          0.5 +
          0.36 * Math.sin(TAU * (rv * freq + warp * 0.65) + phase1) +
          0.14 * Math.sin(TAU * (rv * (freq * 2) + ru * 1) + phase3);
      } else if (mode === 'wood-knots') {
        let knotPull = 0;
        for (let k = 0; k < 3; k++) {
          let du = Math.abs(u - centers[k].u);
          let dv = Math.abs(v - centers[k].v);
          if (du > 0.5) du = 1 - du;
          if (dv > 0.5) dv = 1 - dv;
          const d = Math.hypot(du, dv * 0.65);
          knotPull += Math.exp(-d * 9) * 1.1;
        }
        field =
          0.5 +
          0.42 * Math.sin(TAU * (rv * (freq * 0.9) + knotPull + 0.18 * Math.sin(TAU * ru * 2 + phase2)) + phase1);
      } else if (mode === 'organic-cells') {
        let d1 = 9;
        let d2 = 9;
        let bestVal = 0.5;
        for (const c of centers) {
          let du = Math.abs(u - c.u);
          let dv = Math.abs(v - c.v);
          if (du > 0.5) du = 1 - du;
          if (dv > 0.5) dv = 1 - dv;
          const d = Math.hypot(du, dv);
          if (d < d1) {
            d2 = d1;
            d1 = d;
            bestVal = c.val;
          } else if (d < d2) {
            d2 = d;
          }
        }
        const border = Math.min(1, (d2 - d1) * 7.5);
        field = bestVal * 0.72 + border * 0.28;
      } else if (mode === 'layered-veins') {
        const w1 = Math.sin(TAU * (u * 2 + v * 2) + phase1) * 0.45;
        const w2 = Math.cos(TAU * (u * 3 - v * 3) + phase2) * 0.25;
        const vein = Math.sin(TAU * (ru * 2 + rv * 1 + w1 + w2) + phase3);
        field = Math.pow(Math.abs(vein), 0.72);
      } else if (mode === 'geometric-mosaic') {
        let d1 = 9;
        let d2 = 9;
        let bestVal = 0.5;
        for (const c of centers) {
          let du = Math.abs(u - c.u);
          let dv = Math.abs(v - c.v);
          if (du > 0.5) du = 1 - du;
          if (dv > 0.5) dv = 1 - dv;
          // Manhattan / sharp crystalline distance for bold polygon facets
          const d = du * 0.85 + dv * 0.85 + Math.max(du, dv) * 0.35;
          if (d < d1) {
            d2 = d1;
            d1 = d;
            bestVal = c.val;
          } else if (d < d2) {
            d2 = d;
          }
        }
        const edge = d2 - d1 < 0.04 ? 0.05 : 1;
        field = bestVal * edge;
      } else {
        // woven-cross
        const s1 = 0.5 + 0.5 * Math.sin(TAU * ru * (freq + 2) + phase1);
        const s2 = 0.5 + 0.5 * Math.sin(TAU * rv * (freq + 2) + phase2);
        field = s1 * 0.55 + s2 * 0.45;
      }

      const [r, g, b] = sampleDnaColor(field);
      const o = (y * size + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function generateSimilarMaterialVariations(
  dna: ImageMaterialDNA,
  options: ImageMaterialOptions,
  batchSeed: number
): GeneratedMaterialVariationItem[] {
  const recipes: {
    mode: Parameters<typeof synthesizeDnaVariationCanvas>[2];
    titleAr: string;
    styleTag: string;
  }[] = [
    { mode: 'fibers', titleAr: 'ألياف مطابقة للاتجاه', styleTag: 'Fibers' },
    { mode: 'wood-knots', titleAr: 'عقد وتموجات عضوية', styleTag: 'Knots' },
    { mode: 'organic-cells', titleAr: 'بقع وخلايا طبيعية', styleTag: 'Organic' },
    { mode: 'layered-veins', titleAr: 'عروق وطبقات رخامية', styleTag: 'Veins' },
    { mode: 'geometric-mosaic', titleAr: 'مضلعات بلورية حادة', styleTag: 'Low-Poly' },
    { mode: 'woven-cross', titleAr: 'نسيج متقاطع متجه', styleTag: 'Woven' },
  ];

  return recipes.map((rec, i) => {
    const seed = batchSeed * 31 + i * 17 + 7;
    const synthCanvas = synthesizeDnaVariationCanvas(dna, seed, rec.mode, 112);
    const result = extractMaterialFromImage(synthCanvas, {
      ...options,
      seamlessMirror: false,
    });
    return {
      id: `var-${seed}-${rec.mode}`,
      seed,
      titleAr: rec.titleAr,
      styleTag: rec.styleTag,
      result,
    };
  });
}

/**
 * Generates a realistic photographic-like sample texture canvas (Wood, Marble, Leather, Stone)
 * so the user can test Image -> 3-Layer SVG Material Extraction immediately in 1 click!
 */
export function createSampleMaterialPhotoCanvas(
  kind: 'wood' | 'marble' | 'leather' | 'stone'
): HTMLCanvasElement {
  const dnaMap: Record<typeof kind, { dna: ImageMaterialDNA; mode: Parameters<typeof synthesizeDnaVariationCanvas>[2]; seed: number }> = {
    wood: {
      dna: {
        palette: ['#2A1508', '#4E2B12', '#7A4922', '#A66B38', '#C98F58'],
        weights: [0.14, 0.22, 0.28, 0.22, 0.14],
        dominantAngleDeg: 8,
        anisotropy: 0.85,
        edgeDensity: 0.65,
        contrast: 0.72,
        scaleFreq: 5,
      },
      mode: 'wood-knots',
      seed: 104,
    },
    marble: {
      dna: {
        palette: ['#3B414C', '#7F8692', '#C5C9D0', '#E5E7EB', '#F8F9FA'],
        weights: [0.09, 0.14, 0.22, 0.28, 0.27],
        dominantAngleDeg: -34,
        anisotropy: 0.68,
        edgeDensity: 0.55,
        contrast: 0.68,
        scaleFreq: 4,
      },
      mode: 'layered-veins',
      seed: 209,
    },
    leather: {
      dna: {
        palette: ['#1C1412', '#3B261E', '#623F2F', '#8A5D46', '#B38368'],
        weights: [0.18, 0.26, 0.26, 0.18, 0.12],
        dominantAngleDeg: 0,
        anisotropy: 0.22,
        edgeDensity: 0.7,
        contrast: 0.64,
        scaleFreq: 6,
      },
      mode: 'organic-cells',
      seed: 315,
    },
    stone: {
      dna: {
        palette: ['#4D463D', '#797062', '#A59A89', '#C8BFAF', '#E2DCD0'],
        weights: [0.12, 0.22, 0.28, 0.24, 0.14],
        dominantAngleDeg: 18,
        anisotropy: 0.35,
        edgeDensity: 0.62,
        contrast: 0.58,
        scaleFreq: 5,
      },
      mode: 'geometric-mosaic',
      seed: 421,
    },
  };
  const cfg = dnaMap[kind];
  return synthesizeDnaVariationCanvas(cfg.dna, cfg.seed, cfg.mode, 140);
}

/**
 * Maps an extracted ImageMaterialDNA directly into ProceduralVectorTextureConfig
 * so it wraps smoothly onto the 3D Revolve SVG object!
 */
export function dnaToProceduralTextureConfig(
  dna: ImageMaterialDNA,
  current: ProceduralVectorTextureConfig
): ProceduralVectorTextureConfig {
  const pal = dna.palette;
  const darkColor = pal[0] ?? current.darkColor;
  const midColor = pal[Math.floor(pal.length / 2)] ?? current.midColor;
  const baseColor = pal[pal.length - 1] ?? current.baseColor;
  return {
    ...current,
    darkColor,
    midColor,
    baseColor,
    waveAmplitude: Math.round(25 + (1 - dna.anisotropy) * 55),
    lineDensity: Math.round(30 + dna.edgeDensity * 65),
    gradientDepth: Math.round(45 + dna.contrast * 50),
  };
}
