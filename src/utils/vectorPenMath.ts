import { BezierPoint, VectorCornerStyle, VectorPenSettings } from '../types/editor';

function ptDist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function hasHandleOut(p: BezierPoint): boolean {
  return ptDist(p.x, p.y, p.outX, p.outY) > 1.25;
}

function hasHandleIn(p: BezierPoint): boolean {
  return ptDist(p.x, p.y, p.inX, p.inY) > 1.25;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

/**
 * Builds an exact SVG path string `d` from BezierPoint[] supporting:
 *  - Full cubic Bezier curves wherever handles have been pulled (e.g. via Ctrl+D Pull Mode)
 *  - 4 geometric corner styles on straight-line vertices:
 *      1. 'sharp'   — crisp pointed corner (حادة)
 *      2. 'round'   — smooth rounded fillet (دائرية)
 *      3. 'bevel'   — crisp diagonal chamfer (مشطوفة)
 *      4. 'scallop' — inward concave arc notch (مقوّسة للداخل)
 */
export function buildVectorPenSvgPath(
  points: BezierPoint[],
  closed: boolean,
  cornerStyle: VectorCornerStyle,
  cornerRadius: number
): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;

  const globalRadius = Math.max(0, cornerRadius);

  // Compute corner entry/exit points for each sharp straight-line vertex (supports per-corner overrides!)
  interface VertexCut {
    cut: boolean;
    style: VectorCornerStyle;
    entryX: number;
    entryY: number;
    exitX: number;
    exitY: number;
    radius: number;
    cross: number; // orientation sign for concave scallop arc sweep
  }

  const cuts: VertexCut[] = points.map((p) => ({
    cut: false,
    style: p.cornerStyle ?? cornerStyle,
    entryX: p.x,
    entryY: p.y,
    exitX: p.x,
    exitY: p.y,
    radius: 0,
    cross: 0,
  }));

  if (n >= 3) {
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const prev = points[(i - 1 + n) % n];
      const curr = points[i];
      const next = points[(i + 1) % n];

      const localStyle = curr.cornerStyle ?? cornerStyle;
      const localRadius = Math.max(0, curr.cornerRadius ?? globalRadius);
      if (localStyle === 'sharp' || localRadius <= 0.5) continue;

      // Only apply corner styling to sharp vertices without Bezier curve handles on incoming/outgoing segments
      if (hasHandleOut(prev) || hasHandleIn(curr) || hasHandleOut(curr) || hasHandleIn(next)) {
        continue;
      }

      const v1x = prev.x - curr.x;
      const v1y = prev.y - curr.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);
      if (len1 < 3 || len2 < 3) continue;

      const u1x = v1x / len1;
      const u1y = v1y / len1;
      const u2x = v2x / len2;
      const u2y = v2y / len2;

      const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
      // Nearly collinear — skip corner cut
      if (dot < -0.985 || dot > 0.985) continue;

      const maxTrim = Math.min(len1, len2) * 0.44;
      const trim = Math.min(localRadius, maxTrim);
      if (trim < 1.2) continue;

      const cross = u1x * u2y - u1y * u2x;
      cuts[i] = {
        cut: true,
        style: localStyle,
        entryX: curr.x + u1x * trim,
        entryY: curr.y + u1y * trim,
        exitX: curr.x + u2x * trim,
        exitY: curr.y + u2y * trim,
        radius: trim,
        cross,
      };
    }
  }

  const appendCornerJoin = (i: number): string => {
    const c = cuts[i];
    const curr = points[i];
    if (!c.cut) return '';
    if (c.style === 'bevel') {
      return ` L ${fmt(c.exitX)} ${fmt(c.exitY)}`;
    }
    if (c.style === 'round') {
      return ` Q ${fmt(curr.x)} ${fmt(curr.y)}, ${fmt(c.exitX)} ${fmt(c.exitY)}`;
    }
    if (c.style === 'scallop') {
      // Inward concave circular arc curving toward the interior of the angle
      const sweep = c.cross > 0 ? 1 : 0;
      return ` A ${fmt(c.radius)} ${fmt(c.radius)} 0 0 ${sweep} ${fmt(c.exitX)} ${fmt(c.exitY)}`;
    }
    return '';
  };

  const startX = closed && cuts[0].cut ? cuts[0].exitX : points[0].x;
  const startY = closed && cuts[0].cut ? cuts[0].exitY : points[0].y;
  let d = `M ${fmt(startX)} ${fmt(startY)}`;

  const segmentCount = closed ? n : n - 1;
  for (let s = 0; s < segmentCount; s++) {
    const i0 = s;
    const i1 = (s + 1) % n;
    const p0 = points[i0];
    const p1 = points[i1];
    const targetX = cuts[i1].cut ? cuts[i1].entryX : p1.x;
    const targetY = cuts[i1].cut ? cuts[i1].entryY : p1.y;

    const curved = hasHandleOut(p0) || hasHandleIn(p1);
    if (curved) {
      d += ` C ${fmt(p0.outX)} ${fmt(p0.outY)}, ${fmt(p1.inX)} ${fmt(p1.inY)}, ${fmt(targetX)} ${fmt(targetY)}`;
    } else {
      d += ` L ${fmt(targetX)} ${fmt(targetY)}`;
    }

    if (cuts[i1].cut) {
      d += appendCornerJoin(i1);
    }
  }

  if (closed) {
    d += ' Z';
  }
  return d;
}

export function buildVectorPenSvgDocument(
  pathD: string,
  width: number,
  height: number,
  color: string,
  settings: VectorPenSettings
): string {
  const resolvedFill = settings.fillColor || color;
  const resolvedStroke = settings.strokeColor || color;
  const fill = settings.fillEnabled ? resolvedFill : 'none';
  const stroke = settings.strokeEnabled ? resolvedStroke : 'none';
  const lineJoin =
    settings.cornerStyle === 'round'
      ? 'round'
      : settings.cornerStyle === 'bevel'
      ? 'bevel'
      : 'miter';
  const lineCap = settings.cornerStyle === 'round' ? 'round' : 'square';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `  <path d="${pathD}" fill="${fill}" stroke="${stroke}" stroke-width="${settings.strokeWidth}" stroke-linejoin="${lineJoin}" stroke-linecap="${lineCap}" />`,
    `</svg>`,
  ].join('\n');
}

export function renderVectorPenToCanvas(
  ctx: CanvasRenderingContext2D,
  pathD: string,
  color: string,
  settings: VectorPenSettings
): void {
  if (!pathD) return;
  const p2d = new Path2D(pathD);
  const resolvedFill = settings.fillColor || color;
  const resolvedStroke = settings.strokeColor || color;
  ctx.save();
  ctx.lineJoin =
    settings.cornerStyle === 'round'
      ? 'round'
      : settings.cornerStyle === 'bevel'
      ? 'bevel'
      : 'miter';
  ctx.lineCap = settings.cornerStyle === 'round' ? 'round' : 'butt';
  ctx.miterLimit = 6;
  if (settings.fillEnabled) {
    ctx.fillStyle = resolvedFill;
    ctx.fill(p2d, 'evenodd');
  }
  if (settings.strokeEnabled) {
    ctx.strokeStyle = resolvedStroke;
    ctx.lineWidth = Math.max(1, settings.strokeWidth);
    ctx.stroke(p2d);
  }
  ctx.restore();
}

/**
 * Reverses a BezierPoint array while swapping each vertex's in/out tangent handles
 * so the geometric curve remains mathematically identical.
 */
export function reverseBezierPoints(points: BezierPoint[]): BezierPoint[] {
  return [...points].reverse().map((pt) => ({
    ...pt,
    inX: pt.outX,
    inY: pt.outY,
    outX: pt.inX,
    outY: pt.inY,
  }));
}

/**
 * Connects or merges (welds) two selected points — either across two separate shapes
 * or between two points on the same open path.
 * Automatically reports `closed: true` whenever the resulting contour becomes closed.
 */
export function joinOrMergeVectorPaths(
  pathA: BezierPoint[],
  idxA: number,
  pathB: BezierPoint[],
  idxB: number,
  mode: 'connect' | 'merge',
  samePath: boolean
): { points: BezierPoint[]; closed: boolean } {
  const clonePt = (p: BezierPoint): BezierPoint => ({ ...p });

  if (samePath) {
    const pts = pathA.map(clonePt);
    const n = pts.length;
    if (n < 2) return { points: pts, closed: false };

    const a = Math.max(0, Math.min(n - 1, idxA));
    const b = Math.max(0, Math.min(n - 1, idxB));
    if (a === b) return { points: pts, closed: false };

    const low = Math.min(a, b);
    const high = Math.max(a, b);

    // Connecting two endpoints (or two vertices on the same path) closes the contour!
    if (mode === 'connect') {
      // If user picked two interior points on a longer open path, slice the sub-loop between them
      if (low === 0 && high === n - 1) {
        return { points: pts, closed: n >= 3 };
      }
      const subLoop = pts.slice(low, high + 1);
      return { points: subLoop.length >= 2 ? subLoop : pts, closed: subLoop.length >= 3 };
    }

    // Merge / weld two points on the same path into one midpoint node
    const pLow = pts[low];
    const pHigh = pts[high];
    const midX = (pLow.x + pHigh.x) / 2;
    const midY = (pLow.y + pHigh.y) / 2;
    const welded: BezierPoint = {
      x: midX,
      y: midY,
      inX: midX + (pHigh.inX - pHigh.x),
      inY: midY + (pHigh.inY - pHigh.y),
      outX: midX + (pLow.outX - pLow.x),
      outY: midY + (pLow.outY - pLow.y),
      cornerStyle: pLow.cornerStyle ?? pHigh.cornerStyle,
      cornerRadius: pLow.cornerRadius ?? pHigh.cornerRadius,
    };

    if (low === 0 && high === n - 1) {
      const next = [welded, ...pts.slice(1, n - 1)];
      return { points: next, closed: next.length >= 3 };
    }

    // Weld two points inside the path -> loop becomes closed
    const subLoop = [welded, ...pts.slice(low + 1, high)];
    return { points: subLoop, closed: subLoop.length >= 3 };
  }

  // Two separate paths: orient Path A so selected point idxA is at the tail,
  // and orient Path B so selected point idxB is at the head.
  const rawA = pathA.map(clonePt);
  const rawB = pathB.map(clonePt);
  if (rawA.length === 0) return { points: rawB, closed: false };
  if (rawB.length === 0) return { points: rawA, closed: false };

  let orderedA: BezierPoint[];
  if (idxA === rawA.length - 1) {
    orderedA = rawA;
  } else if (idxA === 0) {
    orderedA = reverseBezierPoints(rawA);
  } else {
    // Reorder so idxA is the last vertex
    orderedA = [...rawA.slice(idxA + 1), ...rawA.slice(0, idxA + 1)];
  }

  let orderedB: BezierPoint[];
  if (idxB === 0) {
    orderedB = rawB;
  } else if (idxB === rawB.length - 1) {
    orderedB = reverseBezierPoints(rawB);
  } else {
    // Reorder so idxB is the first vertex
    orderedB = [...rawB.slice(idxB), ...rawB.slice(0, idxB)];
  }

  let combined: BezierPoint[];
  if (mode === 'merge') {
    const tailA = orderedA[orderedA.length - 1];
    const headB = orderedB[0];
    const midX = (tailA.x + headB.x) / 2;
    const midY = (tailA.y + headB.y) / 2;
    const welded: BezierPoint = {
      x: midX,
      y: midY,
      inX: midX + (tailA.inX - tailA.x),
      inY: midY + (tailA.inY - tailA.y),
      outX: midX + (headB.outX - headB.x),
      outY: midY + (headB.outY - headB.y),
      cornerStyle: tailA.cornerStyle ?? headB.cornerStyle,
      cornerRadius: tailA.cornerRadius ?? headB.cornerRadius,
    };
    combined = [...orderedA.slice(0, -1), welded, ...orderedB.slice(1)];
  } else {
    combined = [...orderedA, ...orderedB];
  }

  // If the opposite ends of the newly combined path already meet (within 14px), close & weld into a closed shape!
  let closed = false;
  if (combined.length >= 3) {
    const first = combined[0];
    const last = combined[combined.length - 1];
    if (ptDist(first.x, first.y, last.x, last.y) <= 14) {
      const mx = (first.x + last.x) / 2;
      const my = (first.y + last.y) / 2;
      combined[0] = {
        ...first,
        x: mx,
        y: my,
        inX: mx + (last.inX - last.x),
        inY: my + (last.inY - last.y),
        outX: mx + (first.outX - first.x),
        outY: my + (first.outY - first.y),
      };
      combined = combined.slice(0, -1);
      closed = combined.length >= 3;
    }
  }

  return { points: combined, closed };
}

/**
 * Splits a straight-edged closed vector polygon along an infinite straight line (p1 -> p2)
 * using Sutherland–Hodgman half-plane clipping, returning two clean editable BezierPoint[] polygons!
 * Returns null if the shape has curved Bezier handles or does not intersect the line on both sides.
 */
export function splitVectorPolygonByLine(
  points: BezierPoint[],
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): {
  polyA: BezierPoint[];
  polyB: BezierPoint[];
  normal: { x: number; y: number };
} | null {
  if (points.length < 3) return null;
  // Preserve curved shapes via pixel-exact canvas slicing so Bezier curves aren't flattened
  for (const pt of points) {
    if (hasHandleIn(pt) || hasHandleOut(pt)) return null;
  }

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return null;

  const nx = -dy / len;
  const ny = dx / len;

  const signedDist = (p: { x: number; y: number }) => (p.x - p1.x) * nx + (p.y - p1.y) * ny;

  const clipHalfPlane = (sign: 1 | -1): BezierPoint[] => {
    const out: BezierPoint[] = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const curr = points[i];
      const next = points[(i + 1) % n];
      const dCurr = signedDist(curr) * sign;
      const dNext = signedDist(next) * sign;
      const inCurr = dCurr >= -1e-4;
      const inNext = dNext >= -1e-4;

      if (inCurr && inNext) {
        out.push({ ...next, inX: next.x, inY: next.y, outX: next.x, outY: next.y });
      } else if (inCurr && !inNext) {
        const denom = dCurr - dNext;
        const t = Math.abs(denom) > 1e-6 ? dCurr / denom : 0.5;
        const ix = curr.x + (next.x - curr.x) * t;
        const iy = curr.y + (next.y - curr.y) * t;
        out.push({ x: ix, y: iy, inX: ix, inY: iy, outX: ix, outY: iy });
      } else if (!inCurr && inNext) {
        const denom = dCurr - dNext;
        const t = Math.abs(denom) > 1e-6 ? dCurr / denom : 0.5;
        const ix = curr.x + (next.x - curr.x) * t;
        const iy = curr.y + (next.y - curr.y) * t;
        out.push({ x: ix, y: iy, inX: ix, inY: iy, outX: ix, outY: iy });
        out.push({ ...next, inX: next.x, inY: next.y, outX: next.x, outY: next.y });
      }
    }

    // Deduplicate near-identical consecutive vertices
    const cleaned: BezierPoint[] = [];
    for (const pt of out) {
      const prev = cleaned[cleaned.length - 1];
      if (!prev || ptDist(prev.x, prev.y, pt.x, pt.y) > 0.75) {
        cleaned.push(pt);
      }
    }
    if (
      cleaned.length > 2 &&
      ptDist(cleaned[0].x, cleaned[0].y, cleaned[cleaned.length - 1].x, cleaned[cleaned.length - 1].y) <=
        0.75
    ) {
      cleaned.pop();
    }
    return cleaned;
  };

  const polyA = clipHalfPlane(1);
  const polyB = clipHalfPlane(-1);
  if (polyA.length < 3 || polyB.length < 3) return null;

  return { polyA, polyB, normal: { x: nx, y: ny } };
}

