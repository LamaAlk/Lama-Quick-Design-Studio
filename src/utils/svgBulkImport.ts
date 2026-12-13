import type { VectorShapeItem } from './vectorShapesLibrary';
import type { BezierPoint } from '../types/editor';

/**
 * استيراد أشكال SVG جماعياً: يقرأ ملفاً (SVG أو HTML أو نص يحتوي SVG)
 * ويستخرج كل الأشكال كمسارات مطبَّعة على مساحة 0..100.
 */

type Mat = [number, number, number, number, number, number]; // a b c d e f

const apply = (m: Mat, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

type Seg = { c: 'M' | 'L' | 'C' | 'Q' | 'Z'; p: number[] };

const tokenize = (d: string): (string | number)[] => {
  const out: (string | number)[] = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) out.push(m[1] ? m[1] : parseFloat(m[2]));
  return out;
};

// تحويل قوس إلى منحنيات بيزيه مكعبة
const arcToCubics = (
  x1: number, y1: number, rx: number, ry: number, phiDeg: number,
  fa: number, fs: number, x2: number, y2: number
): number[][] => {
  if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]];
  const phi = (phiDeg * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den));
  if (fa === fs) co = -co;
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  if (fs && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2)));
  const step = dt / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const pt = (t: number): [number, number] => [
    cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  ];
  const der = (t: number): [number, number] => [
    -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  ];
  const res: number[][] = [];
  let t = t1;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pt(t), [bx, by] = pt(t + step);
    const [dax, day] = der(t), [dbx, dby] = der(t + step);
    res.push([ax + k * dax, ay + k * day, bx - k * dbx, by - k * dby, bx, by]);
    t += step;
  }
  return res;
};

/** يحوّل مسار SVG إلى أوامر مطلقة M/L/C/Q/Z */
const normalizePath = (d: string): Seg[] => {
  const t = tokenize(d);
  const segs: Seg[] = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  let lcx = 0, lcy = 0, lqx = 0, lqy = 0, prev = '';
  const num = () => (typeof t[i] === 'number' ? (t[i++] as number) : NaN);
  while (i < t.length) {
    if (typeof t[i] === 'string') cmd = t[i++] as string;
    else if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'Z') {
      segs.push({ c: 'Z', p: [] }); x = sx; y = sy; prev = 'Z';
      cmd = '';
      continue;
    }
    if (C === 'M') {
      const nx = num() + ox, ny = num() + oy; if (isNaN(nx) || isNaN(ny)) break;
      x = sx = nx; y = sy = ny; segs.push({ c: 'M', p: [x, y] });
      cmd = rel ? 'l' : 'L'; prev = 'M'; continue;
    }
    if (C === 'L') {
      const nx = num() + ox, ny = num() + oy; if (isNaN(nx) || isNaN(ny)) break;
      x = nx; y = ny; segs.push({ c: 'L', p: [x, y] }); prev = 'L'; continue;
    }
    if (C === 'H') { const v = num(); if (isNaN(v)) break; x = v + ox; segs.push({ c: 'L', p: [x, y] }); prev = 'L'; continue; }
    if (C === 'V') { const v = num(); if (isNaN(v)) break; y = v + oy; segs.push({ c: 'L', p: [x, y] }); prev = 'L'; continue; }
    if (C === 'C' || C === 'S') {
      let x1: number, y1: number;
      if (C === 'C') { x1 = num() + ox; y1 = num() + oy; }
      else { x1 = prev === 'C' ? 2 * x - lcx : x; y1 = prev === 'C' ? 2 * y - lcy : y; }
      const x2 = num() + ox, y2 = num() + oy, ex = num() + ox, ey = num() + oy;
      if ([x1, y1, x2, y2, ex, ey].some(isNaN)) break;
      segs.push({ c: 'C', p: [x1, y1, x2, y2, ex, ey] });
      lcx = x2; lcy = y2; x = ex; y = ey; prev = 'C'; continue;
    }
    if (C === 'Q' || C === 'T') {
      let qx: number, qy: number;
      if (C === 'Q') { qx = num() + ox; qy = num() + oy; }
      else { qx = prev === 'Q' ? 2 * x - lqx : x; qy = prev === 'Q' ? 2 * y - lqy : y; }
      const ex = num() + ox, ey = num() + oy;
      if ([qx, qy, ex, ey].some(isNaN)) break;
      segs.push({ c: 'Q', p: [qx, qy, ex, ey] });
      lqx = qx; lqy = qy; x = ex; y = ey; prev = 'Q'; continue;
    }
    if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), fa = num(), fs = num();
      const ex = num() + ox, ey = num() + oy;
      if ([rx, ry, rot, fa, fs, ex, ey].some(isNaN)) break;
      for (const c of arcToCubics(x, y, rx, ry, rot, fa, fs, ex, ey)) segs.push({ c: 'C', p: c });
      x = ex; y = ey; prev = 'A'; continue;
    }
    i++;
  }
  return segs;
};

const fmt = (n: number) => +n.toFixed(2);

const n = (v: string | null, def = 0) => {
  const f = v == null ? NaN : parseFloat(v);
  return isNaN(f) ? def : f;
};

/** يحوّل أي عنصر رسومي إلى نص مسار */
const elementToD = (el: Element): string | null => {
  const tag = el.tagName.toLowerCase();
  const a = (k: string) => el.getAttribute(k);
  if (tag === 'path') return a('d');
  if (tag === 'rect') {
    const x = n(a('x')), y = n(a('y')), w = n(a('width')), h = n(a('height'));
    if (w <= 0 || h <= 0) return null;
    let rx = n(a('rx'), NaN), ry = n(a('ry'), NaN);
    if (isNaN(rx)) rx = isNaN(ry) ? 0 : ry;
    if (isNaN(ry)) ry = rx;
    rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
  }
  if (tag === 'circle' || tag === 'ellipse') {
    const cx = n(a('cx')), cy = n(a('cy'));
    const rx = tag === 'circle' ? n(a('r')) : n(a('rx'));
    const ry = tag === 'circle' ? n(a('r')) : n(a('ry'));
    if (rx <= 0 || ry <= 0) return null;
    return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  }
  if (tag === 'line') return `M${n(a('x1'))} ${n(a('y1'))}L${n(a('x2'))} ${n(a('y2'))}`;
  if (tag === 'polygon' || tag === 'polyline') {
    const pts = (a('points') || '').trim().split(/[\s,]+/).map(parseFloat).filter((v) => !isNaN(v));
    if (pts.length < 4) return null;
    let d = `M${pts[0]} ${pts[1]}`;
    for (let k = 2; k + 1 < pts.length; k += 2) d += `L${pts[k]} ${pts[k + 1]}`;
    return tag === 'polygon' ? d + 'Z' : d;
  }
  return null;
};

const parseTransform = (s: string | null): Mat => {
  let m: Mat = [1, 0, 0, 1, 0, 0];
  if (!s) return m;
  const mul = (A: Mat, B: Mat): Mat => [
    A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
    A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
    A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
  ];
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let r: RegExpExecArray | null;
  while ((r = re.exec(s))) {
    const v = r[2].split(/[\s,]+/).filter(Boolean).map(parseFloat);
    let t: Mat = [1, 0, 0, 1, 0, 0];
    if (r[1] === 'matrix' && v.length >= 6) t = [v[0], v[1], v[2], v[3], v[4], v[5]];
    else if (r[1] === 'translate') t = [1, 0, 0, 1, v[0] || 0, v[1] || 0];
    else if (r[1] === 'scale') t = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
    else if (r[1] === 'rotate') {
      const ang = ((v[0] || 0) * Math.PI) / 180, c = Math.cos(ang), sn = Math.sin(ang);
      const cx = v[1] || 0, cy = v[2] || 0;
      t = mul(mul([1, 0, 0, 1, cx, cy], [c, sn, -sn, c, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else if (r[1] === 'skewX') t = [1, 0, Math.tan(((v[0] || 0) * Math.PI) / 180), 1, 0, 0];
    else if (r[1] === 'skewY') t = [1, Math.tan(((v[0] || 0) * Math.PI) / 180), 0, 1, 0, 0];
    m = mul(m, t);
  }
  return m;
};

const mulM = (A: Mat, B: Mat): Mat => [
  A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
  A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
  A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
];

const DRAWABLE = 'path,rect,circle,ellipse,line,polygon,polyline';

/** يجمع المسارات المحوّلة لعنصر (مع أبنائه) بإحداثيات الجذر */
const collectSegs = (root: Element, base: Mat): Seg[] => {
  const out: Seg[] = [];
  const walk = (el: Element, m: Mat) => {
    const tag = el.tagName.toLowerCase();
    if (['defs', 'clippath', 'mask', 'style', 'script', 'title', 'desc', 'metadata', 'pattern', 'lineargradient', 'radialgradient', 'filter', 'symbol', 'text'].includes(tag)) return;
    if (el.getAttribute('display') === 'none') return;
    const mm = mulM(m, parseTransform(el.getAttribute('transform')));
    if (DRAWABLE.split(',').includes(tag)) {
      const d = elementToD(el);
      if (!d) return;
      for (const s of normalizePath(d)) {
        const p: number[] = [];
        for (let k = 0; k < s.p.length; k += 2) {
          const [px, py] = apply(mm, s.p[k], s.p[k + 1]);
          p.push(px, py);
        }
        out.push({ c: s.c, p });
      }
      return;
    }
    for (const ch of Array.from(el.children)) walk(ch, mm);
  };
  walk(root, base);
  return out;
};

const segsToNormalizedD = (segs: Seg[]): string | null => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of segs) for (let k = 0; k < s.p.length; k += 2) {
    minX = Math.min(minX, s.p[k]); maxX = Math.max(maxX, s.p[k]);
    minY = Math.min(minY, s.p[k + 1]); maxY = Math.max(maxY, s.p[k + 1]);
  }
  if (!isFinite(minX)) return null;
  const w = maxX - minX, h = maxY - minY;
  const span = Math.max(w, h);
  if (span <= 0) return null;
  const sc = 84 / span;
  const offX = 8 + (84 - w * sc) / 2, offY = 8 + (84 - h * sc) / 2;
  let d = '';
  for (const s of segs) {
    if (s.c === 'Z') { d += 'Z '; continue; }
    const p: number[] = [];
    for (let k = 0; k < s.p.length; k += 2) p.push(fmt(offX + (s.p[k] - minX) * sc), fmt(offY + (s.p[k + 1] - minY) * sc));
    d += `${s.c} ${p.join(' ')} `;
  }
  return d.trim();
};

const baseName = (file: string) => file.replace(/\.[^.]+$/, '');

/**
 * يستخرج الأشكال من نص ملف.
 * splitElements=true: كل عنصر أعلى مستوى داخل كل SVG شكل مستقل.
 * splitElements=false: كل SVG (أو symbol) شكل واحد.
 */
export function extractSvgShapesFromText(
  text: string,
  fileName: string,
  splitElements: boolean
): VectorShapeItem[] {
  const doc = new DOMParser().parseFromString(text, /<svg[\s>]/i.test(text) && !/<html[\s>]/i.test(text) && /^\s*(<\?xml|<svg|<!DOCTYPE svg)/i.test(text) ? 'image/svg+xml' : 'text/html');
  let svgs = Array.from(doc.querySelectorAll('svg')).filter((s) => !s.parentElement?.closest('svg'));
  if (svgs.length === 0 && doc.documentElement?.tagName.toLowerCase() === 'svg') svgs = [doc.documentElement as unknown as SVGSVGElement];
  const groups: { el: Element; label: string }[] = [];
  const name = baseName(fileName);
  svgs.forEach((svg, si) => {
    const symbols = Array.from(svg.querySelectorAll('symbol'));
    symbols.forEach((sym, k) => groups.push({ el: sym, label: sym.getAttribute('id') || `${name} ${si + 1}-${k + 1}` }));
    if (splitElements) {
      let kids = Array.from(svg.children).filter((c) => !['defs', 'style', 'title', 'desc', 'metadata', 'symbol'].includes(c.tagName.toLowerCase()));
      // غلاف g وحيد → ننزل داخله
      while (kids.length === 1 && kids[0].tagName.toLowerCase() === 'g' && kids[0].children.length > 1) {
        kids = Array.from(kids[0].children).map((c) => c);
        // نحتفظ بتحويل الغلاف عبر عنصر الأب لاحقاً
      }
      kids.forEach((k, ki) => groups.push({ el: k, label: k.getAttribute('id') || `${name} ${svgs.length > 1 ? si + 1 + '-' : ''}${ki + 1}` }));
    } else {
      groups.push({ el: svg, label: svg.getAttribute('id') || (svgs.length > 1 ? `${name} ${si + 1}` : name) });
    }
  });

  const items: VectorShapeItem[] = [];
  const stamp = Date.now().toString(36);
  groups.forEach((g, gi) => {
    // تحويلات الآباء (الأغلفة) حتى جذر SVG
    let base: Mat = [1, 0, 0, 1, 0, 0];
    const chain: Element[] = [];
    let p = g.el.parentElement;
    while (p && p.tagName.toLowerCase() !== 'svg') { chain.unshift(p); p = p.parentElement; }
    for (const c of chain) base = mulM(base, parseTransform(c.getAttribute('transform')));
    const segs = collectSegs(g.el, base);
    const d = segsToNormalizedD(segs);
    if (!d) return;
    items.push({
      id: `imp-${stamp}-${items.length}-${gi}`,
      arName: g.label.slice(0, 40),
      enName: g.label.slice(0, 40),
      category: 'imported',
      paths: [d],
    });
  });
  return items;
}

const STORE_KEY = 'lqds.importedShapes.v1';

export function loadImportedShapes(): VectorShapeItem[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveImportedShapes(items: VectorShapeItem[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(items));
  } catch {
    /* ignore quota */
  }
}

/**
 * يحوّل مسار SVG إلى مسارات فرعية من نقاط بيزيه قابلة للتحرير بأداة البنتول.
 * transform: دالة تحويل الإحداثيات (مثلاً من فضاء الشكل 0..100 إلى إحداثيات الطبقة).
 */
export function pathDToBezierSubpaths(
  d: string,
  transform: (x: number, y: number) => [number, number] = (x, y) => [x, y]
): BezierPoint[][] {
  const segs = normalizePath(d);
  const out: BezierPoint[][] = [];
  let cur: BezierPoint[] = [];
  const mk = (x: number, y: number): BezierPoint => {
    const [tx, ty] = transform(x, y);
    return { x: tx, y: ty, inX: tx, inY: ty, outX: tx, outY: ty };
  };
  const flush = () => {
    if (cur.length >= 2) {
      const a = cur[0];
      const b = cur[cur.length - 1];
      // نقطة الإغلاق المكررة تُدمج مع نقطة البداية
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-3) {
        a.inX = b.inX;
        a.inY = b.inY;
        cur.pop();
      }
      if (cur.length >= 2) out.push(cur);
    }
    cur = [];
  };
  let lx = 0;
  let ly = 0;
  for (const s of segs) {
    if (s.c === 'M') {
      flush();
      cur.push(mk(s.p[0], s.p[1]));
      lx = s.p[0];
      ly = s.p[1];
    } else if (s.c === 'L') {
      cur.push(mk(s.p[0], s.p[1]));
      lx = s.p[0];
      ly = s.p[1];
    } else if (s.c === 'C' || s.c === 'Q') {
      let c1x: number, c1y: number, c2x: number, c2y: number, ex: number, ey: number;
      if (s.c === 'C') {
        [c1x, c1y, c2x, c2y, ex, ey] = s.p;
      } else {
        const [qx, qy] = s.p;
        ex = s.p[2];
        ey = s.p[3];
        c1x = lx + (2 / 3) * (qx - lx);
        c1y = ly + (2 / 3) * (qy - ly);
        c2x = ex + (2 / 3) * (qx - ex);
        c2y = ey + (2 / 3) * (qy - ey);
      }
      if (cur.length === 0) cur.push(mk(lx, ly));
      const prev = cur[cur.length - 1];
      const [o1x, o1y] = transform(c1x, c1y);
      prev.outX = o1x;
      prev.outY = o1y;
      const np = mk(ex, ey);
      const [i2x, i2y] = transform(c2x, c2y);
      np.inX = i2x;
      np.inY = i2y;
      cur.push(np);
      lx = ex;
      ly = ey;
    } else if (s.c === 'Z') {
      flush();
    }
  }
  flush();
  return out;
}
