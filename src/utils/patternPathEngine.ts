import { BezierPoint, PatternBrushSettings } from '../types/editor';

export interface PolyPt {
  x: number;
  y: number;
}

export type StarterPatternPreset = 'arabesque' | 'chain' | 'leaves' | 'ribbon';

/**
 * Generates crisp, transparent starter pattern tile PNG data URLs so the user can
 * immediately draw with Pattern Brush or apply Pattern Path right away.
 */
export function buildStarterPatternDataUrl(
  preset: StarterPatternPreset,
  accentHex = '#c8a96a'
): string {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, c.width, c.height);
  ctx.save();

  if (preset === 'arabesque') {
    const grad = ctx.createLinearGradient(0, 8, 0, 56);
    grad.addColorStop(0, '#f3dc9b');
    grad.addColorStop(0.5, accentHex);
    grad.addColorStop(1, '#7c5c26');
    ctx.strokeStyle = grad;
    ctx.fillStyle = grad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Seamless twin arabesque wave + central diamond rosette
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.bezierCurveTo(22, 8, 42, 8, 64, 32);
    ctx.bezierCurveTo(86, 56, 106, 56, 128, 32);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.bezierCurveTo(22, 56, 42, 56, 64, 32);
    ctx.bezierCurveTo(86, 8, 106, 8, 128, 32);
    ctx.stroke();

    // Central diamond jewel
    ctx.beginPath();
    ctx.moveTo(32, 22);
    ctx.lineTo(42, 32);
    ctx.lineTo(32, 42);
    ctx.lineTo(22, 32);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(96, 22);
    ctx.lineTo(106, 32);
    ctx.lineTo(96, 42);
    ctx.lineTo(86, 32);
    ctx.closePath();
    ctx.fill();
  } else if (preset === 'chain') {
    const grad = ctx.createLinearGradient(0, 12, 0, 52);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.45, '#94a3b8');
    grad.addColorStop(1, '#334155');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';

    // Interlocking oval chain links
    ctx.beginPath();
    ctx.roundRect(6, 16, 62, 32, 16);
    ctx.stroke();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(48, 32);
    ctx.lineTo(120, 32);
    ctx.stroke();
  } else if (preset === 'leaves') {
    // Organic botanical vine with mirrored leaves
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.quadraticCurveTo(64, 24, 128, 32);
    ctx.stroke();

    const drawLeaf = (cx: number, cy: number, ang: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, -12, 34, 0);
      ctx.quadraticCurveTo(16, 12, 0, 0);
      ctx.fill();
      ctx.restore();
    };
    drawLeaf(24, 29, -0.55, '#22c55e');
    drawLeaf(56, 31, 0.55, '#16a34a');
    drawLeaf(86, 29, -0.5, '#4ade80');
  } else {
    // Braided geometric ribbon
    const g1 = ctx.createLinearGradient(0, 10, 0, 54);
    g1.addColorStop(0, '#38bdf8');
    g1.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(64, 10);
    ctx.lineTo(128, 16);
    ctx.lineTo(128, 48);
    ctx.lineTo(64, 54);
    ctx.lineTo(0, 48);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.lineTo(64, 32);
    ctx.lineTo(128, 24);
    ctx.moveTo(0, 40);
    ctx.lineTo(64, 32);
    ctx.lineTo(128, 40);
    ctx.stroke();
  }

  ctx.restore();
  return c.toDataURL('image/png');
}

/**
 * Tightly trims transparent margins from an image or canvas so a captured layer or uploaded
 * image becomes a clean seamless Pattern Tile with zero wasted padding.
 */
export function trimImageToPatternDataUrl(
  source: HTMLCanvasElement | HTMLImageElement,
  maxTileSide = 256
): string {
  const srcW =
    source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width;
  const srcH =
    source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height;
  if (srcW < 1 || srcH < 1) return '';

  const tmp = document.createElement('canvas');
  tmp.width = srcW;
  tmp.height = srcH;
  const tctx = tmp.getContext('2d');
  if (!tctx) return '';
  tctx.drawImage(source, 0, 0);

  const img = tctx.getImageData(0, 0, srcW, srcH);
  const d = img.data;
  let minX = srcW;
  let minY = srcH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const a = d[(y * srcW + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    minX = 0;
    minY = 0;
    maxX = srcW - 1;
    maxY = srcH - 1;
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);
  const scale = Math.min(1, maxTileSide / Math.max(cropW, cropH));
  const outW = Math.max(2, Math.round(cropW * scale));
  const outH = Math.max(2, Math.round(cropH * scale));

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d');
  if (!octx) return '';
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(tmp, minX, minY, cropW, cropH, 0, 0, outW, outH);
  return out.toDataURL('image/png');
}

/**
 * Samples a BezierPoint[] vector path (open or closed, straight or cubic Bezier) into
 * an evenly spaced dense polyline for smooth tangent rotation & curved pattern warping.
 */
export function sampleBezierPointsToPolyline(
  points: BezierPoint[],
  closed: boolean,
  stepPx = 2.5
): PolyPt[] {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) return [{ x: points[0].x, y: points[0].y }];

  const result: PolyPt[] = [];
  const segCount = closed ? n : n - 1;

  for (let s = 0; s < segCount; s++) {
    const p0 = points[s];
    const p1 = points[(s + 1) % n];

    const hasCurve =
      Math.hypot(p0.outX - p0.x, p0.outY - p0.y) > 1.2 ||
      Math.hypot(p1.inX - p1.x, p1.inY - p1.y) > 1.2;

    if (!hasCurve) {
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const steps = Math.max(1, Math.ceil(dist / stepPx));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        result.push({
          x: p0.x + (p1.x - p0.x) * t,
          y: p0.y + (p1.y - p0.y) * t,
        });
      }
    } else {
      // Approximate cubic arc length via control polygon for crisp uniform subdivisions
      const chord = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const poly =
        Math.hypot(p0.outX - p0.x, p0.outY - p0.y) +
        Math.hypot(p1.inX - p0.outX, p1.inY - p0.outY) +
        Math.hypot(p1.x - p1.inX, p1.y - p1.inY);
      const approxLen = (chord + poly) * 0.5;
      const steps = Math.max(8, Math.ceil(approxLen / stepPx));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const mt = 1 - t;
        const mt2 = mt * mt;
        const t2 = t * t;
        const x =
          mt2 * mt * p0.x +
          3 * mt2 * t * p0.outX +
          3 * mt * t2 * p1.inX +
          t2 * t * p1.x;
        const y =
          mt2 * mt * p0.y +
          3 * mt2 * t * p0.outY +
          3 * mt * t2 * p1.inY +
          t2 * t * p1.y;
        result.push({ x, y });
      }
    }
  }

  const endPt = closed ? points[0] : points[n - 1];
  result.push({ x: endPt.x, y: endPt.y });
  return result;
}

/**
 * Smooths raw freehand pointer points slightly so tangent rotation along a hand-drawn stroke
 * stays silky smooth without jittery twists.
 */
export function smoothPolylineForPattern(pts: PolyPt[]): PolyPt[] {
  if (pts.length <= 2) return pts;
  const out: PolyPt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    out.push({
      x: pts[i - 1].x * 0.22 + pts[i].x * 0.56 + pts[i + 1].x * 0.22,
      y: pts[i - 1].y * 0.22 + pts[i].y * 0.56 + pts[i + 1].y * 0.22,
    });
  }
  out.push(pts[pts.length - 1]);
  return out;
}

interface ArcTable {
  pts: PolyPt[];
  cumDist: number[];
  totalLen: number;
}

function buildArcTable(pts: PolyPt[]): ArcTable {
  const cumDist: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cumDist.push(total);
  }
  return { pts, cumDist, totalLen: total };
}

function sampleAtArcDistance(
  table: ArcTable,
  s: number,
  closed: boolean
): { x: number; y: number; angle: number } {
  const { pts, cumDist, totalLen } = table;
  if (pts.length < 2 || totalLen < 1e-4) {
    return { x: pts[0]?.x ?? 0, y: pts[0]?.y ?? 0, angle: 0 };
  }

  const clampedS = closed
    ? ((s % totalLen) + totalLen) % totalLen
    : Math.max(0, Math.min(totalLen, s));

  // Binary search segment containing clampedS
  let lo = 0;
  let hi = cumDist.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumDist[mid] <= clampedS) lo = mid;
    else hi = mid;
  }

  const segLen = Math.max(1e-6, cumDist[hi] - cumDist[lo]);
  const frac = (clampedS - cumDist[lo]) / segLen;
  const x = pts[lo].x + (pts[hi].x - pts[lo].x) * frac;
  const y = pts[lo].y + (pts[hi].y - pts[lo].y) * frac;

  // Compute smoothed tangent over a ±5px lookahead window for silky rotation around bends!
  const look = Math.min(6, totalLen * 0.08);
  const samplePosOnly = (distVal: number): PolyPt => {
    const cs = closed
      ? ((distVal % totalLen) + totalLen) % totalLen
      : Math.max(0, Math.min(totalLen, distVal));
    let a = 0;
    let b = cumDist.length - 1;
    while (a + 1 < b) {
      const m = (a + b) >> 1;
      if (cumDist[m] <= cs) a = m;
      else b = m;
    }
    const sl = Math.max(1e-6, cumDist[b] - cumDist[a]);
    const f = (cs - cumDist[a]) / sl;
    return {
      x: pts[a].x + (pts[b].x - pts[a].x) * f,
      y: pts[a].y + (pts[b].y - pts[a].y) * f,
    };
  };

  const pPrev = samplePosOnly(clampedS - look);
  const pNext = samplePosOnly(clampedS + look);
  const dx = pNext.x - pPrev.x;
  const dy = pNext.y - pPrev.y;
  const angle =
    Math.hypot(dx, dy) > 1e-4
      ? Math.atan2(dy, dx)
      : Math.atan2(pts[hi].y - pts[lo].y, pts[hi].x - pts[lo].x);

  return { x, y, angle };
}

/**
 * Renders any pattern image seamlessly along a polyline path with full rotation awareness:
 * - When `settings.bendAlongCurve` is ON (and `followPathRotation` is ON): warps the image
 *   in thin vertical micro-strips mapped to the local curve tangent & normal so ornaments,
 *   chains, ropes, and borders bend smoothly around turns and circles!
 * - When `settings.bendAlongCurve` is OFF: stamps rotated pattern tiles cleanly at exact
 *   arc-length spacing intervals.
 */
export function renderPatternAlongPolyline(
  ctx: CanvasRenderingContext2D,
  tileSource: HTMLImageElement | HTMLCanvasElement,
  rawPolyline: PolyPt[],
  settings: PatternBrushSettings,
  closed = false
): void {
  if (rawPolyline.length < 2) return;
  const imgW =
    tileSource instanceof HTMLCanvasElement
      ? tileSource.width
      : tileSource.naturalWidth || tileSource.width;
  const imgH =
    tileSource instanceof HTMLCanvasElement
      ? tileSource.height
      : tileSource.naturalHeight || tileSource.height;
  if (imgW < 1 || imgH < 1) return;

  const polyline = smoothPolylineForPattern(rawPolyline);
  const table = buildArcTable(polyline);
  if (table.totalLen < 2) return;

  const tileH = Math.max(8, settings.size);
  const aspect = imgW / imgH;
  const tileW = Math.max(8, tileH * aspect);
  const spacingRatio = Math.max(0.15, Math.min(2.5, settings.spacing / 100));
  const stepDist = tileW * spacingRatio;
  const extraRad = (settings.angleOffset * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, settings.opacity / 100));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const useBend = Boolean(settings.bendAlongCurve && settings.followPathRotation);

  if (useBend) {
    // True curved-ribbon slice warping!
    // If closed, gently adjust repeat count so tiles close seamlessly around the full loop!
    let effectiveStep = stepDist;
    if (closed && table.totalLen >= tileW * 0.8) {
      const exactRepeats = Math.max(1, Math.round(table.totalLen / stepDist));
      effectiveStep = table.totalLen / exactRepeats;
    }

    const slicePx = Math.max(1.8, Math.min(3.2, tileW / 24));
    const drawTileW = Math.min(tileW, effectiveStep * 1.03);
    const numSlices = Math.max(4, Math.ceil(drawTileW / slicePx));
    const sliceW = drawTileW / numSlices;
    const srcSliceW = imgW / numSlices;

    let tileIndex = 0;
    for (let baseS = 0; baseS + sliceW * 0.5 < table.totalLen; baseS += effectiveStep) {
      const flipY = settings.flipAlternate && tileIndex % 2 === 1 ? -1 : 1;
      for (let k = 0; k < numSlices; k++) {
        const sCenter = baseS + (k + 0.5) * sliceW;
        if (!closed && sCenter > table.totalLen) break;

        const { x, y, angle } = sampleAtArcDistance(table, sCenter, closed);
        const sx = k * srcSliceW;
        // Slight 0.65px overlap prevents any sub-pixel hairlines around tight outer curves!
        const overlap = 0.65;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + extraRad);
        if (flipY === -1) ctx.scale(1, -1);
        ctx.drawImage(
          tileSource,
          sx,
          0,
          Math.max(0.5, srcSliceW),
          imgH,
          -(sliceW * 0.5 + overlap * 0.5),
          -tileH * 0.5,
          sliceW + overlap,
          tileH
        );
        ctx.restore();
      }
      tileIndex++;
    }
  } else {
    // Clean arc-length rotated tile stamping
    let effectiveStep = stepDist;
    if (closed && table.totalLen >= stepDist) {
      const exactRepeats = Math.max(1, Math.round(table.totalLen / stepDist));
      effectiveStep = table.totalLen / exactRepeats;
    }

    let tileIndex = 0;
    for (let s = tileW * 0.5; s <= table.totalLen; s += effectiveStep) {
      const { x, y, angle } = sampleAtArcDistance(table, s, closed);
      const flipY = settings.flipAlternate && tileIndex % 2 === 1 ? -1 : 1;
      const rot = (settings.followPathRotation ? angle : 0) + extraRad;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      if (flipY === -1) ctx.scale(1, -1);
      ctx.drawImage(tileSource, -tileW * 0.5, -tileH * 0.5, tileW, tileH);
      ctx.restore();
      tileIndex++;
    }
  }

  ctx.restore();
}

const tileCache = new Map<string, HTMLImageElement>();

export function getCachedPatternImage(
  dataUrl: string | null,
  onLoaded?: (img: HTMLImageElement) => void
): HTMLImageElement | null {
  if (!dataUrl) return null;
  const existing = tileCache.get(dataUrl);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return existing;
  }
  if (!existing) {
    const img = new Image();
    img.onload = () => {
      onLoaded?.(img);
    };
    img.src = dataUrl;
    tileCache.set(dataUrl, img);
  }
  return null;
}
