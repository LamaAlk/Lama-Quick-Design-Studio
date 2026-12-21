import { BezierPoint, VectorCornerStyle } from '../types/editor';

/** عمليات نقاط الفيكتور: إضافة، إزالة، حالة الزاوية، فصل نقطة، قطع خط */

const flat = (x: number, y: number): BezierPoint => ({ x, y, inX: x, inY: y, outX: x, outY: y });
const mid = (a: number, b: number) => (a + b) / 2;
const curvedHandle = (p: BezierPoint, hx: number, hy: number) => Math.hypot(hx - p.x, hy - p.y) > 1.25;

export function isPointCurved(p: BezierPoint): boolean {
  return curvedHandle(p, p.inX, p.inY) || curvedHandle(p, p.outX, p.outY);
}

/** يضيف نقطة في منتصف الخط التالي للنقطة المحددة (أو أطول خط) بدون تغيير الشكل */
export function addPointOnSegment(
  points: BezierPoint[],
  closed: boolean,
  selected: number | null
): { points: BezierPoint[]; index: number } | null {
  const n = points.length;
  if (n < 2) return null;
  const segCount = closed ? n : n - 1;
  let seg = 0;
  if (selected !== null && selected >= 0 && selected < n) {
    seg = Math.min(selected, segCount - 1);
  } else {
    let best = -1;
    for (let s = 0; s < segCount; s++) {
      const a = points[s];
      const b = points[(s + 1) % n];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > best) {
        best = d;
        seg = s;
      }
    }
  }
  const i1 = (seg + 1) % n;
  const p0 = { ...points[seg] };
  const p1 = { ...points[i1] };
  let added: BezierPoint;
  if (curvedHandle(p0, p0.outX, p0.outY) || curvedHandle(p1, p1.inX, p1.inY)) {
    // De Casteljau عند t = 0.5
    const ax = mid(p0.x, p0.outX), ay = mid(p0.y, p0.outY);
    const bx = mid(p0.outX, p1.inX), by = mid(p0.outY, p1.inY);
    const cx = mid(p1.inX, p1.x), cy = mid(p1.inY, p1.y);
    const dx = mid(ax, bx), dy = mid(ay, by);
    const ex = mid(bx, cx), ey = mid(by, cy);
    const x = mid(dx, ex), y = mid(dy, ey);
    p0.outX = ax;
    p0.outY = ay;
    p1.inX = cx;
    p1.inY = cy;
    added = { x, y, inX: dx, inY: dy, outX: ex, outY: ey };
  } else {
    added = flat(mid(p0.x, p1.x), mid(p0.y, p1.y));
  }
  const next = [...points];
  next[seg] = p0;
  next[i1] = p1;
  next.splice(seg + 1, 0, added);
  return { points: next, index: seg + 1 };
}

export function setCornerState(
  points: BezierPoint[],
  closed: boolean,
  idx: number,
  state: 'sharp' | 'smooth',
  fallbackStyle: VectorCornerStyle
): BezierPoint[] {
  const pt = points[idx];
  if (!pt) return points;
  const next = [...points];
  if (state === 'sharp') {
    next[idx] = { ...pt, inX: pt.x, inY: pt.y, outX: pt.x, outY: pt.y, cornerStyle: 'sharp' };
    return next;
  }
  const n = points.length;
  const a = closed || idx > 0 ? points[(idx - 1 + n) % n] : pt;
  const b = closed || idx < n - 1 ? points[(idx + 1) % n] : pt;
  const tx = (b.x - a.x) * 0.22;
  const ty = (b.y - a.y) * 0.22;
  next[idx] = {
    ...pt,
    inX: pt.x - tx,
    inY: pt.y - ty,
    outX: pt.x + tx,
    outY: pt.y + ty,
    cornerStyle: fallbackStyle === 'sharp' ? undefined : fallbackStyle,
  };
  return next;
}

/** يبعد طرف الفصل قليلاً نحو جاره حتى يظهر الانفصال ولا يلتحم تلقائياً */
function pullToward(p: BezierPoint, q: BezierPoint, gap: number): BezierPoint {
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  if (d < 1e-3) return { ...p };
  const k = Math.min(gap, d * 0.4) / d;
  const dx = (q.x - p.x) * k;
  const dy = (q.y - p.y) * k;
  return {
    ...p,
    x: p.x + dx,
    y: p.y + dy,
    inX: p.inX + dx,
    inY: p.inY + dy,
    outX: p.outX + dx,
    outY: p.outY + dy,
  };
}

/** مسار مفتوح واحد، أو قطعتان عند انقسام مسار مفتوح */
export interface PathBreak {
  main: BezierPoint[];
  extra: BezierPoint[] | null;
}

/** فصل النقطة المحددة إلى نقطتين */
export function separateAtPoint(
  points: BezierPoint[],
  closed: boolean,
  idx: number,
  gap: number
): PathBreak | null {
  const n = points.length;
  if (idx < 0 || idx >= n || n < 2) return null;
  if (closed) {
    const main = [...points.slice(idx), ...points.slice(0, idx), { ...points[idx] }];
    const last = main.length - 1;
    main[last] = pullToward(main[last], main[last - 1], gap);
    return { main, extra: null };
  }
  if (idx === 0 || idx === n - 1) return null;
  const extra = points.slice(idx).map((p) => ({ ...p }));
  extra[0] = pullToward(extra[0], extra[1], gap);
  return { main: points.slice(0, idx + 1), extra };
}

/** قطع الخط الذي بعد النقطة المحددة */
export function cutSegmentAfter(
  points: BezierPoint[],
  closed: boolean,
  idx: number
): PathBreak | null {
  const n = points.length;
  if (idx < 0 || idx >= n || n < 2) return null;
  if (closed) {
    return { main: [...points.slice(idx + 1), ...points.slice(0, idx + 1)], extra: null };
  }
  const seg = Math.min(idx, n - 2);
  const a = points.slice(0, seg + 1);
  const b = points.slice(seg + 1);
  if (a.length >= 2) return { main: a, extra: b.length >= 2 ? b : null };
  return b.length >= 2 ? { main: b, extra: null } : null;
}
