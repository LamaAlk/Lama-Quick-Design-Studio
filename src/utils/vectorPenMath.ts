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

  const effectiveRadius = Math.max(0, cornerRadius);
  const useCornerTransform = cornerStyle !== 'sharp' && effectiveRadius > 0.5 && n >= 3;

  // Compute corner entry/exit points for each sharp straight-line vertex
  interface VertexCut {
    cut: boolean;
    entryX: number;
    entryY: number;
    exitX: number;
    exitY: number;
    radius: number;
    cross: number; // orientation sign for concave scallop arc sweep
  }

  const cuts: VertexCut[] = points.map((p) => ({
    cut: false,
    entryX: p.x,
    entryY: p.y,
    exitX: p.x,
    exitY: p.y,
    radius: 0,
    cross: 0,
  }));

  if (useCornerTransform) {
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const prev = points[(i - 1 + n) % n];
      const curr = points[i];
      const next = points[(i + 1) % n];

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
      const trim = Math.min(effectiveRadius, maxTrim);
      if (trim < 1.2) continue;

      const cross = u1x * u2y - u1y * u2x;
      cuts[i] = {
        cut: true,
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
    if (cornerStyle === 'bevel') {
      return ` L ${fmt(c.exitX)} ${fmt(c.exitY)}`;
    }
    if (cornerStyle === 'round') {
      return ` Q ${fmt(curr.x)} ${fmt(curr.y)}, ${fmt(c.exitX)} ${fmt(c.exitY)}`;
    }
    if (cornerStyle === 'scallop') {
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
  const fill = settings.fillEnabled ? color : 'none';
  const stroke = settings.strokeEnabled ? color : 'none';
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
    ctx.fillStyle = color;
    ctx.fill(p2d, 'evenodd');
  }
  if (settings.strokeEnabled) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, settings.strokeWidth);
    ctx.stroke(p2d);
  }
  ctx.restore();
}
