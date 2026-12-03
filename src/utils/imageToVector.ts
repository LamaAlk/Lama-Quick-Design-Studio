export interface VectorizeOptions {
  mode: 'color' | 'mono';
  colorCount: number; // 2..12
  monoThreshold: number; // 20..235
  /** Smart Polygon Reduction strength (0 = detailed, 100 = ultra-clean low-poly) */
  polygonReduction: number; // 0..100
  smoothCurves: boolean;
  ignoreWhiteBg: boolean;
  minAreaPx: number; // filter micro specks
  monoColor: string;
}

export interface VectorizedPathLayer {
  color: string;
  d: string;
  rings: { x: number; y: number }[][];
}

export interface VectorizeResult {
  svgMarkup: string;
  paths: VectorizedPathLayer[];
  width: number;
  height: number;
  rawVertexCount: number;
  reducedVertexCount: number;
  reductionPercent: number;
  pathCount: number;
  palette: string[];
}

interface Pt {
  x: number;
  y: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function polygonSignedArea(pts: Pt[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function perpendicularDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function douglasPeuckerOpen(pts: Pt[], epsilon: number): Pt[] {
  if (pts.length <= 2) return pts;
  let maxDist = -1;
  let splitIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpendicularDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      splitIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = douglasPeuckerOpen(pts.slice(0, splitIdx + 1), epsilon);
    const right = douglasPeuckerOpen(pts.slice(splitIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Smart Polygon Reduction (تقليل عدد البوليجونز الذكي):
 * Stage 1: Remove exact collinear points on pixel grid
 * Stage 2: Closed-ring Douglas-Peucker split at farthest antipodal vertices
 * Stage 3: Visvalingam-Whyatt effective-area pruning for visually smart low-poly output
 */
function simplifyPolygonSmart(ring: Pt[], reductionPercent: number): Pt[] {
  if (ring.length <= 3) return ring;

  // Stage 1: Remove collinear grid points
  const noCollinear: Pt[] = [];
  for (let i = 0; i < ring.length; i++) {
    const prev = ring[(i - 1 + ring.length) % ring.length];
    const curr = ring[i];
    const next = ring[(i + 1) % ring.length];
    const cross = (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (Math.abs(cross) > 1e-4) {
      noCollinear.push(curr);
    }
  }
  if (noCollinear.length <= 3) return noCollinear;

  // Gentle 1-pass Chaikin-like corner de-staircasing for pixel steps before DP when reduction > 12%
  let working = noCollinear;
  if (reductionPercent >= 12) {
    const destair: Pt[] = [];
    for (let i = 0; i < working.length; i++) {
      const prev = working[(i - 1 + working.length) % working.length];
      const curr = working[i];
      const next = working[(i + 1) % working.length];
      const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
      if (d1 <= 1.45 && d2 <= 1.45) {
        destair.push({
          x: prev.x * 0.25 + curr.x * 0.5 + next.x * 0.25,
          y: prev.y * 0.25 + curr.y * 0.5 + next.y * 0.25,
        });
      } else {
        destair.push(curr);
      }
    }
    working = destair;
  }

  // Stage 2: Closed-ring Douglas-Peucker
  const norm = Math.max(0, Math.min(100, reductionPercent)) / 100;
  // Exponential epsilon curve: 0% -> 0.35px, 50% -> 1.8px, 100% -> 7.2px
  const epsilon = 0.35 + norm * norm * 6.85;

  // Find farthest vertex from index 0 to cleanly split the closed loop into 2 open chains
  let farIdx = Math.floor(working.length / 2);
  let maxD = -1;
  for (let i = 1; i < working.length; i++) {
    const d = Math.hypot(working[i].x - working[0].x, working[i].y - working[0].y);
    if (d > maxD) {
      maxD = d;
      farIdx = i;
    }
  }
  const chainA = working.slice(0, farIdx + 1);
  const chainB = [...working.slice(farIdx), working[0]];
  const simpA = douglasPeuckerOpen(chainA, epsilon);
  const simpB = douglasPeuckerOpen(chainB, epsilon);
  const combined = [...simpA.slice(0, -1), ...simpB.slice(0, -1)];

  if (combined.length <= 3) return combined;

  // Stage 3: Visvalingam-Whyatt area-weighted smart vertex pruning
  const areaThreshold = norm * norm * 16.0;
  const pts = [...combined];
  if (areaThreshold > 0.25) {
    while (pts.length > 3) {
      let minArea = Infinity;
      let minIdx = -1;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[(i - 1 + pts.length) % pts.length];
        const b = pts[i];
        const c = pts[(i + 1) % pts.length];
        const triArea = Math.abs((a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) * 0.5);
        if (triArea < minArea) {
          minArea = triArea;
          minIdx = i;
        }
      }
      if (minIdx >= 0 && minArea < areaThreshold) {
        pts.splice(minIdx, 1);
      } else {
        break;
      }
    }
  }

  return pts;
}

/**
 * Extracts all closed outer & hole boundary loops from a binary mask grid (w x h)
 * using exact directed pixel-edge walking.
 */
function extractMaskContours(mask: Uint8Array, w: number, h: number): Pt[][] {
  // Map from vertex key "x,y" -> list of outgoing directed edges (tx, ty)
  const edges = new Map<number, number[]>();
  const stride = w + 1;
  const keyOf = (x: number, y: number) => y * stride + x;

  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const k0 = keyOf(x0, y0);
    const k1 = keyOf(x1, y1);
    let list = edges.get(k0);
    if (!list) {
      list = [];
      edges.set(k0, list);
    }
    list.push(k1);
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === 0) continue;
      // Clockwise around foreground pixel
      if (y === 0 || mask[(y - 1) * w + x] === 0) addEdge(x, y, x + 1, y);
      if (x === w - 1 || mask[y * w + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || mask[(y + 1) * w + x] === 0) addEdge(x + 1, y + 1, x, y + 1);
      if (x === 0 || mask[y * w + (x - 1)] === 0) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Pt[][] = [];
  for (const [startKey] of edges) {
    while (true) {
      const startList = edges.get(startKey);
      if (!startList || startList.length === 0) break;

      const ring: Pt[] = [];
      let curr = startKey;
      let prevDirX = 1;
      let prevDirY = 0;

      let guard = 0;
      const maxSteps = w * h * 4 + 8;
      while (guard++ < maxSteps) {
        const list = edges.get(curr);
        if (!list || list.length === 0) break;
        const cx = curr % stride;
        const cy = (curr - cx) / stride;
        ring.push({ x: cx, y: cy });

        // Prefer continuing straight or turning right cleanly at saddle vertices
        let pickIdx = 0;
        if (list.length > 1) {
          let bestScore = -99;
          for (let i = 0; i < list.length; i++) {
            const nk = list[i];
            const nx = nk % stride;
            const ny = (nk - nx) / stride;
            const dx = nx - cx;
            const dy = ny - cy;
            const cross = prevDirX * dy - prevDirY * dx;
            const dot = prevDirX * dx + prevDirY * dy;
            const score = cross > 0 ? 3 : dot > 0 ? 2 : 1;
            if (score > bestScore) {
              bestScore = score;
              pickIdx = i;
            }
          }
        }
        const nextKey = list.splice(pickIdx, 1)[0];
        const nx = nextKey % stride;
        const ny = (nextKey - nx) / stride;
        prevDirX = nx - cx;
        prevDirY = ny - cy;
        curr = nextKey;
        if (curr === startKey) break;
      }

      if (ring.length >= 3) {
        loops.push(ring);
      }
    }
  }

  return loops;
}

function ringToSvgPath(pts: Pt[], scaleX: number, scaleY: number, smooth: boolean): string {
  if (pts.length < 3) return '';
  const f = (n: number) => n.toFixed(1);

  if (!smooth) {
    let d = `M ${f(pts[0].x * scaleX)} ${f(pts[0].y * scaleY)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${f(pts[i].x * scaleX)} ${f(pts[i].y * scaleY)}`;
    }
    return `${d} Z`;
  }

  // Corner-preserving quadratic midpoint curve fitting:
  // Sharp corners (< 82 deg) stay crisp; softer bends become smooth quadratic curves!
  const n = pts.length;
  const scaled = pts.map((p) => ({ x: p.x * scaleX, y: p.y * scaleY }));
  const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 });

  const m0 = mid(scaled[n - 1], scaled[0]);
  let d = `M ${f(m0.x)} ${f(m0.y)}`;

  for (let i = 0; i < n; i++) {
    const prev = scaled[(i - 1 + n) % n];
    const curr = scaled[i];
    const next = scaled[(i + 1) % n];
    const mNext = mid(curr, next);

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const cosAng = (v1x * v2x + v1y * v2y) / (l1 * l2);

    if (cosAng > 0.22) {
      // Sharp corner — keep crisp apex
      d += ` L ${f(curr.x)} ${f(curr.y)} L ${f(mNext.x)} ${f(mNext.y)}`;
    } else {
      d += ` Q ${f(curr.x)} ${f(curr.y)}, ${f(mNext.x)} ${f(mNext.y)}`;
    }
  }
  return `${d} Z`;
}

/**
 * Lightweight K-Means color quantization on foreground pixels.
 */
function quantizePixelsKMeans(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  k: number,
  ignoreWhiteBg: boolean
): { labels: Int16Array; centers: [number, number, number][] } {
  const total = w * h;
  const labels = new Int16Array(total).fill(-1);
  const samplePixels: [number, number, number][] = [];

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const a = data[o + 3];
    if (a < 64) continue;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    if (ignoreWhiteBg && r > 240 && g > 240 && b > 240) continue;
    labels[i] = 0;
    if (samplePixels.length < 4000) {
      samplePixels.push([r, g, b]);
    }
  }

  if (samplePixels.length === 0) {
    return { labels, centers: [] };
  }

  const numColors = Math.max(1, Math.min(k, samplePixels.length));
  // Deterministic farthest-point seeding (K-Means++ deterministic) for crisp reproducible palettes
  const centers: [number, number, number][] = [samplePixels[0]];
  while (centers.length < numColors) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < samplePixels.length; i += Math.max(1, Math.floor(samplePixels.length / 600))) {
      const p = samplePixels[i];
      let minD = Infinity;
      for (const c of centers) {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    centers.push([...samplePixels[bestIdx]]);
  }

  // 6 fast iterations of K-Means on sampled pixels
  const sums = Array.from({ length: numColors }, () => [0, 0, 0, 0]);
  for (let iter = 0; iter < 6; iter++) {
    for (let c = 0; c < numColors; c++) {
      sums[c][0] = 0;
      sums[c][1] = 0;
      sums[c][2] = 0;
      sums[c][3] = 0;
    }
    for (let i = 0; i < samplePixels.length; i++) {
      const p = samplePixels[i];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < numColors; c++) {
        const cc = centers[c];
        const d = (p[0] - cc[0]) ** 2 + (p[1] - cc[1]) ** 2 + (p[2] - cc[2]) ** 2;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      sums[bestC][0] += p[0];
      sums[bestC][1] += p[1];
      sums[bestC][2] += p[2];
      sums[bestC][3] += 1;
    }
    for (let c = 0; c < numColors; c++) {
      if (sums[c][3] > 0) {
        centers[c] = [
          sums[c][0] / sums[c][3],
          sums[c][1] / sums[c][3],
          sums[c][2] / sums[c][3],
        ];
      }
    }
  }

  // Assign every foreground pixel to nearest centroid
  for (let i = 0; i < total; i++) {
    if (labels[i] === -1) continue;
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < numColors; c++) {
      const cc = centers[c];
      const d = (r - cc[0]) ** 2 + (g - cc[1]) ** 2 + (b - cc[2]) ** 2;
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    labels[i] = bestC;
  }

  return { labels, centers };
}

/**
 * Converts any HTMLCanvasElement or HTMLImageElement into a clean multi-color or monochrome SVG
 * with real-time Smart Polygon Reduction.
 */
export function vectorizeImageSource(
  source: HTMLCanvasElement | HTMLImageElement,
  options: VectorizeOptions
): VectorizeResult {
  const srcW = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width;
  const srcH = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height;
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);

  // Downscale to crisp working trace grid (max 190px side) for instant real-time slider interaction
  const maxGrid = 190;
  const ratio = Math.min(1, maxGrid / Math.max(safeW, safeH));
  const gw = Math.max(8, Math.round(safeW * ratio));
  const gh = Math.max(8, Math.round(safeH * ratio));

  const work = document.createElement('canvas');
  work.width = gw;
  work.height = gh;
  const wCtx = work.getContext('2d');
  if (!wCtx) {
    return {
      svgMarkup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}"></svg>`,
      paths: [],
      width: safeW,
      height: safeH,
      rawVertexCount: 0,
      reducedVertexCount: 0,
      reductionPercent: 0,
      pathCount: 0,
      palette: [],
    };
  }
  wCtx.drawImage(source, 0, 0, gw, gh);
  const imgData = wCtx.getImageData(0, 0, gw, gh).data;

  const scaleX = safeW / gw;
  const scaleY = safeH / gh;

  const rawLayers: { color: string; mask: Uint8Array; pixelCount: number }[] = [];

  if (options.mode === 'mono') {
    const mask = new Uint8Array(gw * gh);
    let count = 0;
    for (let i = 0; i < gw * gh; i++) {
      const o = i * 4;
      const a = imgData[o + 3];
      if (a < 64) continue;
      const lum = imgData[o] * 0.299 + imgData[o + 1] * 0.587 + imgData[o + 2] * 0.114;
      if (lum <= options.monoThreshold) {
        mask[i] = 1;
        count++;
      }
    }
    if (count > 0) {
      rawLayers.push({ color: options.monoColor || '#18181b', mask, pixelCount: count });
    }
  } else {
    const { labels, centers } = quantizePixelsKMeans(
      imgData,
      gw,
      gh,
      Math.max(2, Math.min(12, options.colorCount)),
      options.ignoreWhiteBg
    );
    const masks = centers.map(() => new Uint8Array(gw * gh));
    const counts = centers.map(() => 0);
    for (let i = 0; i < labels.length; i++) {
      const lbl = labels[i];
      if (lbl >= 0) {
        masks[lbl][i] = 1;
        counts[lbl]++;
      }
    }
    for (let c = 0; c < centers.length; c++) {
      if (counts[c] > 0) {
        rawLayers.push({
          color: rgbToHex(centers[c][0], centers[c][1], centers[c][2]),
          mask: masks[c],
          pixelCount: counts[c],
        });
      }
    }
    // Paint largest backdrop regions first, smaller details on top
    rawLayers.sort((a, b) => b.pixelCount - a.pixelCount);
  }

  let rawVertexCount = 0;
  let reducedVertexCount = 0;
  let pathCount = 0;
  const paths: VectorizedPathLayer[] = [];
  const palette: string[] = [];

  for (const layer of rawLayers) {
    const loops = extractMaskContours(layer.mask, gw, gh);
    const layerPathParts: string[] = [];
    const simplifiedRings: Pt[][] = [];

    for (const loop of loops) {
      const absArea = Math.abs(polygonSignedArea(loop));
      if (absArea < Math.max(1.2, options.minAreaPx)) continue;

      rawVertexCount += loop.length;
      const simplified = simplifyPolygonSmart(loop, options.polygonReduction);
      if (simplified.length < 3) continue;

      reducedVertexCount += simplified.length;
      pathCount++;

      const scaledRing = simplified.map((p) => ({ x: p.x * scaleX, y: p.y * scaleY }));
      simplifiedRings.push(scaledRing);
      layerPathParts.push(ringToSvgPath(simplified, scaleX, scaleY, options.smoothCurves));
    }

    if (layerPathParts.length > 0) {
      palette.push(layer.color);
      paths.push({
        color: layer.color,
        d: layerPathParts.join(' '),
        rings: simplifiedRings,
      });
    }
  }

  const reductionPercent =
    rawVertexCount > 0
      ? Math.max(0, Math.min(99, Math.round((1 - reducedVertexCount / rawVertexCount) * 100)))
      : 0;

  const svgPathsMarkup = paths
    .map(
      (p) =>
        `  <path d="${p.d}" fill="${p.color}" fill-rule="evenodd" stroke="${p.color}" stroke-width="0.35" stroke-linejoin="round" />`
    )
    .join('\n');

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}">`,
    svgPathsMarkup,
    `</svg>`,
  ].join('\n');

  return {
    svgMarkup,
    paths,
    width: safeW,
    height: safeH,
    rawVertexCount,
    reducedVertexCount,
    reductionPercent,
    pathCount,
    palette,
  };
}
