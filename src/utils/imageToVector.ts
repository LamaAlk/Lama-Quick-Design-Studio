export interface VectorizeOptions {
  mode: 'gradient' | 'color' | 'mono';
  colorCount: number; // 2..12 (or target shape count in gradient mode, e.g., 5!)
  gradientSensitivity?: number; // 10..80 (higher = merges smoother gradient transitions into 1 shape)
  monoThreshold: number; // 20..235
  /** Smart Polygon Reduction strength (0 = detailed, 100 = ultra-clean low-poly) */
  polygonReduction: number; // 0..100
  smoothCurves: boolean;
  ignoreWhiteBg: boolean;
  minAreaPx: number; // filter micro specks
  monoColor: string;
}

export interface VectorizedGradientStop {
  offset: number; // 0..100
  color: string;
}

export interface VectorizedGradientDef {
  id: string;
  type: 'linear' | 'radial';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx?: number;
  cy?: number;
  r?: number;
  stops: VectorizedGradientStop[];
}

export interface VectorizedPathLayer {
  color: string;
  gradient?: VectorizedGradientDef;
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
  gradientCount: number;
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
 * Perceptual weighted RGB distance (fast approximation of CIE Delta-E).
 */
function perceptualDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/**
 * Gradient-Coherent Region Segmentation:
 * Groups pixels connected by smooth color transitions (small local neighbor color step)
 * into unified regions so gradients are NOT chopped into dozens of flat stripes!
 * Then agglomeratively merges tiny or smoothly-bordering regions down to `targetShapes` (e.g. 5).
 */
function segmentGradientRegions(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  targetShapes: number,
  sensitivity: number,
  ignoreWhiteBg: boolean
): { labels: Int32Array; regionIds: number[]; regionCount: number } {
  const total = w * h;
  const fg = new Uint8Array(total);
  let fgCount = 0;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const a = data[o + 3];
    if (a < 64) continue;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    if (ignoreWhiteBg && r > 240 && g > 240 && b > 240) continue;
    fg[i] = 1;
    fgCount++;
  }

  const labels = new Int32Array(total).fill(-1);
  if (fgCount === 0) return { labels, regionIds: [], regionCount: 0 };

  // Local step threshold: pixels whose immediate neighbor differs by less than `stepThresh`
  // belong to the same smooth gradient surface, even if color drifts significantly across the full shape!
  const stepThresh = 10 + (Math.max(10, Math.min(80, sensitivity)) / 80) * 34;

  // Stage 1: Flood-fill smooth gradient surfaces (Union-Find over 4-connected neighbors)
  const parent = new Int32Array(total);
  const rank = new Uint8Array(total);
  for (let i = 0; i < total; i++) parent[i] = i;

  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    let curr = x;
    while (curr !== r) {
      const nxt = parent[curr];
      parent[curr] = r;
      curr = nxt;
    }
    return r;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    if (rank[ra] < rank[rb]) parent[ra] = rb;
    else if (rank[ra] > rank[rb]) parent[rb] = ra;
    else {
      parent[rb] = ra;
      rank[ra]++;
    }
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      const o = i * 4;
      const r1 = data[o];
      const g1 = data[o + 1];
      const b1 = data[o + 2];

      if (x + 1 < w && fg[i + 1]) {
        const o2 = (i + 1) * 4;
        if (perceptualDist(r1, g1, b1, data[o2], data[o2 + 1], data[o2 + 2]) <= stepThresh) {
          unite(i, i + 1);
        }
      }
      if (y + 1 < h && fg[i + w]) {
        const o2 = (i + w) * 4;
        if (perceptualDist(r1, g1, b1, data[o2], data[o2 + 1], data[o2 + 2]) <= stepThresh) {
          unite(i, i + w);
        }
      }
    }
  }

  // Assign compact region indices 0..R-1
  const rootToRegion = new Map<number, number>();
  interface RegionStats {
    id: number;
    alive: boolean;
    count: number;
    sumR: number;
    sumG: number;
    sumB: number;
    sumX: number;
    sumY: number;
    neighbors: Map<number, { count: number; boundaryDiffSum: number }>;
  }
  const regions: RegionStats[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      const root = find(i);
      let rid = rootToRegion.get(root);
      if (rid === undefined) {
        rid = regions.length;
        rootToRegion.set(root, rid);
        regions.push({
          id: rid,
          alive: true,
          count: 0,
          sumR: 0,
          sumG: 0,
          sumB: 0,
          sumX: 0,
          sumY: 0,
          neighbors: new Map(),
        });
      }
      labels[i] = rid;
      const reg = regions[rid];
      const o = i * 4;
      reg.count++;
      reg.sumR += data[o];
      reg.sumG += data[o + 1];
      reg.sumB += data[o + 2];
      reg.sumX += x;
      reg.sumY += y;
    }
  }

  // Build Region Adjacency Graph (RAG) recording exact boundary color jump between touching regions
  const linkNeighbor = (a: number, b: number, diff: number) => {
    if (a === b || a < 0 || b < 0) return;
    const ra = regions[a];
    const rb = regions[b];
    let ea = ra.neighbors.get(b);
    if (!ea) {
      ea = { count: 0, boundaryDiffSum: 0 };
      ra.neighbors.set(b, ea);
    }
    ea.count++;
    ea.boundaryDiffSum += diff;

    let eb = rb.neighbors.get(a);
    if (!eb) {
      eb = { count: 0, boundaryDiffSum: 0 };
      rb.neighbors.set(a, eb);
    }
    eb.count++;
    eb.boundaryDiffSum += diff;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const la = labels[i];
      if (la < 0) continue;
      const o1 = i * 4;
      if (x + 1 < w) {
        const lb = labels[i + 1];
        if (lb >= 0 && lb !== la) {
          const o2 = (i + 1) * 4;
          const d = perceptualDist(
            data[o1],
            data[o1 + 1],
            data[o1 + 2],
            data[o2],
            data[o2 + 1],
            data[o2 + 2]
          );
          linkNeighbor(la, lb, d);
        }
      }
      if (y + 1 < h) {
        const lb = labels[i + w];
        if (lb >= 0 && lb !== la) {
          const o2 = (i + w) * 4;
          const d = perceptualDist(
            data[o1],
            data[o1 + 1],
            data[o1 + 2],
            data[o2],
            data[o2 + 1],
            data[o2 + 2]
          );
          linkNeighbor(la, lb, d);
        }
      }
    }
  }

  // Disjoint-set for region merges so merging stays fast O(N log N)
  const regParent = new Int32Array(regions.length);
  for (let i = 0; i < regions.length; i++) regParent[i] = i;
  const findReg = (r: number): number => {
    let curr = r;
    while (regParent[curr] !== curr) curr = regParent[curr];
    while (r !== curr) {
      const nxt = regParent[r];
      regParent[r] = curr;
      r = nxt;
    }
    return curr;
  };

  let aliveCount = regions.length;
  const minKeepSize = Math.max(8, Math.round(fgCount * 0.004));

  const mergeRegions = (keepId: number, absorbId: number) => {
    const keep = regions[keepId];
    const absorb = regions[absorbId];
    if (!keep.alive || !absorb.alive || keepId === absorbId) return;

    keep.count += absorb.count;
    keep.sumR += absorb.sumR;
    keep.sumG += absorb.sumG;
    keep.sumB += absorb.sumB;
    keep.sumX += absorb.sumX;
    keep.sumY += absorb.sumY;

    absorb.alive = false;
    regParent[absorbId] = keepId;
    aliveCount--;

    keep.neighbors.delete(absorbId);
    for (const [nbIdRaw, edge] of absorb.neighbors) {
      const nbId = findReg(nbIdRaw);
      if (nbId === keepId || !regions[nbId].alive) continue;
      regions[nbId].neighbors.delete(absorbId);

      const curKeepEdge = keep.neighbors.get(nbId) || { count: 0, boundaryDiffSum: 0 };
      curKeepEdge.count += edge.count;
      curKeepEdge.boundaryDiffSum += edge.boundaryDiffSum;
      keep.neighbors.set(nbId, curKeepEdge);

      const curNbEdge = regions[nbId].neighbors.get(keepId) || { count: 0, boundaryDiffSum: 0 };
      curNbEdge.count += edge.count;
      curNbEdge.boundaryDiffSum += edge.boundaryDiffSum;
      regions[nbId].neighbors.set(keepId, curNbEdge);
    }
    absorb.neighbors.clear();
  };

  // Stage 2a: First absorb tiny noise specks into their smoothest touching neighbor
  for (let r = 0; r < regions.length; r++) {
    const reg = regions[r];
    if (!reg.alive || reg.count >= minKeepSize || reg.neighbors.size === 0) continue;
    let bestNb = -1;
    let bestCost = Infinity;
    for (const [nbRaw, edge] of reg.neighbors) {
      const nb = findReg(nbRaw);
      if (!regions[nb].alive || nb === r) continue;
      const avgBoundaryDiff = edge.boundaryDiffSum / Math.max(1, edge.count);
      if (avgBoundaryDiff < bestCost) {
        bestCost = avgBoundaryDiff;
        bestNb = nb;
      }
    }
    if (bestNb !== -1) {
      mergeRegions(bestNb, r);
    }
  }

  // Stage 2b: Agglomeratively merge the smoothest-transitioning adjacent regions until <= targetShapes!
  const desiredCount = Math.max(2, Math.min(12, targetShapes));
  while (aliveCount > desiredCount) {
    let bestA = -1;
    let bestB = -1;
    let bestScore = Infinity;

    for (let i = 0; i < regions.length; i++) {
      const ra = regions[i];
      if (!ra.alive) continue;
      for (const [nbRaw, edge] of ra.neighbors) {
        const j = findReg(nbRaw);
        if (j <= i || !regions[j].alive) continue;
        const rb = regions[j];

        // Boundary jump is weighted heavily so smooth gradient regions merge first while crisp edges stay intact!
        const boundaryJump = edge.boundaryDiffSum / Math.max(1, edge.count);
        const meanDiff = perceptualDist(
          ra.sumR / ra.count,
          ra.sumG / ra.count,
          ra.sumB / ra.count,
          rb.sumR / rb.count,
          rb.sumG / rb.count,
          rb.sumB / rb.count
        );
        // Slightly prefer merging smaller regions before merging two giant distinct objects
        const sizeFactor = Math.min(ra.count, rb.count) / Math.max(1, fgCount);
        const score = boundaryJump * 0.72 + meanDiff * 0.28 + sizeFactor * 55;
        if (score < bestScore) {
          bestScore = score;
          bestA = i;
          bestB = j;
        }
      }
    }

    if (bestA === -1 || bestB === -1) {
      // Disconnected islands: merge the two closest-color alive regions so we still respect targetShapes
      let bestColorDist = Infinity;
      for (let i = 0; i < regions.length; i++) {
        const ra = regions[i];
        if (!ra.alive) continue;
        for (let j = i + 1; j < regions.length; j++) {
          const rb = regions[j];
          if (!rb.alive) continue;
          const d = perceptualDist(
            ra.sumR / ra.count,
            ra.sumG / ra.count,
            ra.sumB / ra.count,
            rb.sumR / rb.count,
            rb.sumG / rb.count,
            rb.sumB / rb.count
          );
          if (d < bestColorDist) {
            bestColorDist = d;
            bestA = i;
            bestB = j;
          }
        }
      }
      if (bestA === -1 || bestB === -1) break;
    }

    if (regions[bestA].count >= regions[bestB].count) {
      mergeRegions(bestA, bestB);
    } else {
      mergeRegions(bestB, bestA);
    }
  }

  // Final pass: remap pixel labels to compact 0..K-1 region indices
  const aliveRegions = regions.filter((r) => r.alive).sort((a, b) => b.count - a.count);
  const finalMap = new Map<number, number>();
  aliveRegions.forEach((r, idx) => finalMap.set(r.id, idx));

  for (let i = 0; i < total; i++) {
    if (labels[i] < 0) continue;
    const root = findReg(labels[i]);
    labels[i] = finalMap.get(root) ?? -1;
  }

  return {
    labels,
    regionIds: aliveRegions.map((_, idx) => idx),
    regionCount: aliveRegions.length,
  };
}

/**
 * Fits an optimal SVG Linear or Radial Gradient to a shape region's pixels using
 * closed-form 2D least-squares RGB plane regression!
 * Returns `null` if the region is actually a flat uniform solid color.
 */
function fitGradientToRegion(
  data: Uint8ClampedArray,
  gw: number,
  gh: number,
  mask: Uint8Array,
  scaleX: number,
  scaleY: number,
  gradId: string
): { fallbackColor: string; gradient?: VectorizedGradientDef } {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const xs: number[] = [];
  const ys: number[] = [];
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (!mask[i]) continue;
      const o = i * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      n++;
      sumX += x;
      sumY += y;
      sumR += r;
      sumG += g;
      sumB += b;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      xs.push(x);
      ys.push(y);
      rs.push(r);
      gs.push(g);
      bs.push(b);
    }
  }

  if (n === 0) return { fallbackColor: '#18181b' };

  const meanX = sumX / n;
  const meanY = sumY / n;
  const meanR = sumR / n;
  const meanG = sumG / n;
  const meanB = sumB / n;
  const fallbackColor = rgbToHex(meanR, meanG, meanB);

  if (n < 12) return { fallbackColor };

  // Compute 2x2 spatial covariance & cross-covariance with RGB channels
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  let sxr = 0;
  let syr = 0;
  let sxg = 0;
  let syg = 0;
  let sxb = 0;
  let syb = 0;
  let totalColorVar = 0;

  for (let k = 0; k < n; k++) {
    const dx = xs[k] - meanX;
    const dy = ys[k] - meanY;
    const dr = rs[k] - meanR;
    const dg = gs[k] - meanG;
    const db = bs[k] - meanB;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
    sxr += dx * dr;
    syr += dy * dr;
    sxg += dx * dg;
    syg += dy * dg;
    sxb += dx * db;
    syb += dy * db;
    totalColorVar += dr * dr + dg * dg + db * db;
  }

  const rmsSpread = Math.sqrt(totalColorVar / Math.max(1, n));
  // If color variation is tiny, keep a crisp solid flat fill
  if (rmsSpread < 11) {
    return { fallbackColor };
  }

  const det = sxx * syy - sxy * sxy;
  let ux = 1;
  let uy = 0;
  if (Math.abs(det) > 1e-4) {
    const brx = (syy * sxr - sxy * syr) / det;
    const bry = (sxx * syr - sxy * sxr) / det;
    const bgx = (syy * sxg - sxy * syg) / det;
    const bgy = (sxx * syg - sxy * sxg) / det;
    const bbx = (syy * sxb - sxy * syb) / det;
    const bby = (sxx * syb - sxy * sxb) / det;

    // Principal eigenvector of J^T J (dominant color gradient axis in 2D)
    const a = brx * brx + bgx * bgx + bbx * bbx;
    const b = brx * bry + bgx * bgy + bbx * bby;
    const d = bry * bry + bgy * bgy + bby * bby;
    const theta = 0.5 * Math.atan2(2 * b, a - d);
    ux = Math.cos(theta);
    uy = Math.sin(theta);
  }

  // Project all region pixels along dominant axis u = (ux, uy)
  let minProj = Infinity;
  let maxProj = -Infinity;
  for (let k = 0; k < n; k++) {
    const proj = (xs[k] - meanX) * ux + (ys[k] - meanY) * uy;
    if (proj < minProj) minProj = proj;
    if (proj > maxProj) maxProj = proj;
  }
  const projSpan = Math.max(1e-3, maxProj - minProj);

  // Sample 3 clean stops (0%, 50%, 100%) along linear axis & compute linear fit quality
  const linBins = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let k = 0; k < n; k++) {
    const t = ((xs[k] - meanX) * ux + (ys[k] - meanY) * uy - minProj) / projSpan;
    const bIdx = t < 0.22 ? 0 : t > 0.78 ? 2 : t >= 0.38 && t <= 0.62 ? 1 : -1;
    if (bIdx >= 0) {
      linBins[bIdx][0] += rs[k];
      linBins[bIdx][1] += gs[k];
      linBins[bIdx][2] += bs[k];
      linBins[bIdx][3] += 1;
    }
  }

  const linStopRGB = linBins.map((bin) =>
    bin[3] > 0 ? [bin[0] / bin[3], bin[1] / bin[3], bin[2] / bin[3]] : [meanR, meanG, meanB]
  );

  // Measure linear residual error
  let linErr = 0;
  for (let k = 0; k < n; k++) {
    const t = Math.max(0, Math.min(1, ((xs[k] - meanX) * ux + (ys[k] - meanY) * uy - minProj) / projSpan));
    let pr: number;
    let pg: number;
    let pb: number;
    if (t <= 0.5) {
      const f = t * 2;
      pr = linStopRGB[0][0] + (linStopRGB[1][0] - linStopRGB[0][0]) * f;
      pg = linStopRGB[0][1] + (linStopRGB[1][1] - linStopRGB[0][1]) * f;
      pb = linStopRGB[0][2] + (linStopRGB[1][2] - linStopRGB[0][2]) * f;
    } else {
      const f = (t - 0.5) * 2;
      pr = linStopRGB[1][0] + (linStopRGB[2][0] - linStopRGB[1][0]) * f;
      pg = linStopRGB[1][1] + (linStopRGB[2][1] - linStopRGB[1][1]) * f;
      pb = linStopRGB[1][2] + (linStopRGB[2][2] - linStopRGB[1][2]) * f;
    }
    linErr += (rs[k] - pr) ** 2 + (gs[k] - pg) ** 2 + (bs[k] - pb) ** 2;
  }

  // Also test Radial Gradient centered at brightest/most-contrasting interior point (e.g. glossy sphere/glow)
  let peakX = meanX;
  let peakY = meanY;
  let maxLum = -1;
  for (let k = 0; k < n; k++) {
    const lum = rs[k] * 0.299 + gs[k] * 0.587 + bs[k] * 0.114;
    if (lum > maxLum) {
      maxLum = lum;
      peakX = xs[k];
      peakY = ys[k];
    }
  }
  // Blend peak slightly toward centroid so highlight stays clean & stable
  const rcx = peakX * 0.65 + meanX * 0.35;
  const rcy = peakY * 0.65 + meanY * 0.35;
  let maxRad = 1;
  for (let k = 0; k < n; k++) {
    const d = Math.hypot(xs[k] - rcx, ys[k] - rcy);
    if (d > maxRad) maxRad = d;
  }
  const radBins = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let k = 0; k < n; k++) {
    const t = Math.hypot(xs[k] - rcx, ys[k] - rcy) / maxRad;
    const bIdx = t < 0.28 ? 0 : t > 0.74 ? 2 : t >= 0.4 && t <= 0.62 ? 1 : -1;
    if (bIdx >= 0) {
      radBins[bIdx][0] += rs[k];
      radBins[bIdx][1] += gs[k];
      radBins[bIdx][2] += bs[k];
      radBins[bIdx][3] += 1;
    }
  }
  const radStopRGB = radBins.map((bin) =>
    bin[3] > 0 ? [bin[0] / bin[3], bin[1] / bin[3], bin[2] / bin[3]] : [meanR, meanG, meanB]
  );

  let radErr = 0;
  for (let k = 0; k < n; k++) {
    const t = Math.max(0, Math.min(1, Math.hypot(xs[k] - rcx, ys[k] - rcy) / maxRad));
    let pr: number;
    let pg: number;
    let pb: number;
    if (t <= 0.5) {
      const f = t * 2;
      pr = radStopRGB[0][0] + (radStopRGB[1][0] - radStopRGB[0][0]) * f;
      pg = radStopRGB[0][1] + (radStopRGB[1][1] - radStopRGB[0][1]) * f;
      pb = radStopRGB[0][2] + (radStopRGB[1][2] - radStopRGB[0][2]) * f;
    } else {
      const f = (t - 0.5) * 2;
      pr = radStopRGB[1][0] + (radStopRGB[2][0] - radStopRGB[1][0]) * f;
      pg = radStopRGB[1][1] + (radStopRGB[2][1] - radStopRGB[1][1]) * f;
      pb = radStopRGB[1][2] + (radStopRGB[2][2] - radStopRGB[1][2]) * f;
    }
    radErr += (rs[k] - pr) ** 2 + (gs[k] - pg) ** 2 + (bs[k] - pb) ** 2;
  }

  const useRadial =
    radErr < linErr * 0.84 &&
    perceptualDist(
      radStopRGB[0][0],
      radStopRGB[0][1],
      radStopRGB[0][2],
      radStopRGB[2][0],
      radStopRGB[2][1],
      radStopRGB[2][2]
    ) >= 18;

  if (useRadial) {
    const s0 = rgbToHex(radStopRGB[0][0], radStopRGB[0][1], radStopRGB[0][2]);
    const s1 = rgbToHex(radStopRGB[1][0], radStopRGB[1][1], radStopRGB[1][2]);
    const s2 = rgbToHex(radStopRGB[2][0], radStopRGB[2][1], radStopRGB[2][2]);
    return {
      fallbackColor: s1,
      gradient: {
        id: gradId,
        type: 'radial',
        x1: minX * scaleX,
        y1: minY * scaleY,
        x2: maxX * scaleX,
        y2: maxY * scaleY,
        cx: +(rcx * scaleX).toFixed(1),
        cy: +(rcy * scaleY).toFixed(1),
        r: +(maxRad * ((scaleX + scaleY) * 0.5)).toFixed(1),
        stops: [
          { offset: 0, color: s0 },
          { offset: 50, color: s1 },
          { offset: 100, color: s2 },
        ],
      },
    };
  }

  // Check if linear stop spread is genuinely noticeable
  const linSpread = perceptualDist(
    linStopRGB[0][0],
    linStopRGB[0][1],
    linStopRGB[0][2],
    linStopRGB[2][0],
    linStopRGB[2][1],
    linStopRGB[2][2]
  );
  if (linSpread < 16) {
    return { fallbackColor };
  }

  const x1 = (meanX + ux * minProj) * scaleX;
  const y1 = (meanY + uy * minProj) * scaleY;
  const x2 = (meanX + ux * maxProj) * scaleX;
  const y2 = (meanY + uy * maxProj) * scaleY;

  const s0 = rgbToHex(linStopRGB[0][0], linStopRGB[0][1], linStopRGB[0][2]);
  const s1 = rgbToHex(linStopRGB[1][0], linStopRGB[1][1], linStopRGB[1][2]);
  const s2 = rgbToHex(linStopRGB[2][0], linStopRGB[2][1], linStopRGB[2][2]);

  return {
    fallbackColor: s1,
    gradient: {
      id: gradId,
      type: 'linear',
      x1: +x1.toFixed(1),
      y1: +y1.toFixed(1),
      x2: +x2.toFixed(1),
      y2: +y2.toFixed(1),
      stops: [
        { offset: 0, color: s0 },
        { offset: 50, color: s1 },
        { offset: 100, color: s2 },
      ],
    },
  };
}

/**
 * Converts any HTMLCanvasElement or HTMLImageElement into a clean gradient-aware,
 * multi-color, or monochrome SVG with real-time Smart Polygon Reduction.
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
      gradientCount: 0,
    };
  }
  wCtx.drawImage(source, 0, 0, gw, gh);
  const imgData = wCtx.getImageData(0, 0, gw, gh).data;

  const scaleX = safeW / gw;
  const scaleY = safeH / gh;

  const rawLayers: {
    color: string;
    gradient?: VectorizedGradientDef;
    mask: Uint8Array;
    pixelCount: number;
  }[] = [];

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
  } else if (options.mode === 'gradient') {
    const targetShapes = Math.max(2, Math.min(12, options.colorCount));
    const sensitivity = options.gradientSensitivity ?? 36;
    const { labels, regionCount } = segmentGradientRegions(
      imgData,
      gw,
      gh,
      targetShapes,
      sensitivity,
      options.ignoreWhiteBg
    );
    const masks = Array.from({ length: regionCount }, () => new Uint8Array(gw * gh));
    const counts = new Int32Array(regionCount);
    for (let i = 0; i < labels.length; i++) {
      const lbl = labels[i];
      if (lbl >= 0 && lbl < regionCount) {
        masks[lbl][i] = 1;
        counts[lbl]++;
      }
    }
    for (let r = 0; r < regionCount; r++) {
      if (counts[r] <= 0) continue;
      const fitted = fitGradientToRegion(
        imgData,
        gw,
        gh,
        masks[r],
        scaleX,
        scaleY,
        `vg_${r}`
      );
      rawLayers.push({
        color: fitted.fallbackColor,
        gradient: fitted.gradient,
        mask: masks[r],
        pixelCount: counts[r],
      });
    }
    // Paint largest backdrop regions first, smaller foreground gradient shapes on top
    rawLayers.sort((a, b) => b.pixelCount - a.pixelCount);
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
  let gradientCount = 0;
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
      if (layer.gradient) gradientCount++;
      paths.push({
        color: layer.color,
        gradient: layer.gradient,
        d: layerPathParts.join(' '),
        rings: simplifiedRings,
      });
    }
  }

  const reductionPercent =
    rawVertexCount > 0
      ? Math.max(0, Math.min(99, Math.round((1 - reducedVertexCount / rawVertexCount) * 100)))
      : 0;

  const defsLines: string[] = [];
  for (const p of paths) {
    const g = p.gradient;
    if (!g) continue;
    const stopsMarkup = g.stops
      .map((s) => `      <stop offset="${s.offset}%" stop-color="${s.color}" />`)
      .join('\n');
    if (g.type === 'radial') {
      defsLines.push(
        `    <radialGradient id="${g.id}" gradientUnits="userSpaceOnUse" cx="${g.cx}" cy="${g.cy}" r="${g.r}">\n${stopsMarkup}\n    </radialGradient>`
      );
    } else {
      defsLines.push(
        `    <linearGradient id="${g.id}" gradientUnits="userSpaceOnUse" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">\n${stopsMarkup}\n    </linearGradient>`
      );
    }
  }

  const svgPathsMarkup = paths
    .map((p) => {
      const fillRef = p.gradient ? `url(#${p.gradient.id})` : p.color;
      return `  <path d="${p.d}" fill="${fillRef}" fill-rule="evenodd" stroke="${fillRef}" stroke-width="0.35" stroke-linejoin="round" />`;
    })
    .join('\n');

  const svgLines = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}">`,
  ];
  if (defsLines.length > 0) {
    svgLines.push('  <defs>');
    svgLines.push(defsLines.join('\n'));
    svgLines.push('  </defs>');
  }
  svgLines.push(svgPathsMarkup);
  svgLines.push('</svg>');

  const svgMarkup = svgLines.join('\n');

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
    gradientCount,
  };
}

/**
 * Helper to build a standalone SVG string for a single vectorized shape layer
 * (preserving its exact linear or radial gradient definition!).
 */
export function buildSingleVectorShapeSvg(
  layer: VectorizedPathLayer,
  width: number,
  height: number
): string {
  const g = layer.gradient;
  const fillRef = g ? `url(#${g.id})` : layer.color;
  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
  ];
  if (g) {
    const stopsMarkup = g.stops
      .map((s) => `      <stop offset="${s.offset}%" stop-color="${s.color}" />`)
      .join('\n');
    lines.push('  <defs>');
    if (g.type === 'radial') {
      lines.push(
        `    <radialGradient id="${g.id}" gradientUnits="userSpaceOnUse" cx="${g.cx}" cy="${g.cy}" r="${g.r}">\n${stopsMarkup}\n    </radialGradient>`
      );
    } else {
      lines.push(
        `    <linearGradient id="${g.id}" gradientUnits="userSpaceOnUse" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">\n${stopsMarkup}\n    </linearGradient>`
      );
    }
    lines.push('  </defs>');
  }
  lines.push(
    `  <path d="${layer.d}" fill="${fillRef}" fill-rule="evenodd" stroke="${fillRef}" stroke-width="0.35" stroke-linejoin="round" />`
  );
  lines.push('</svg>');
  return lines.join('\n');
}
