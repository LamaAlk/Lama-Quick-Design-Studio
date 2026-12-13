/**
 * مزج شكلين (Blend) — مثل أداة Blend في Illustrator:
 * يأخذ شكلين، ويولّد بينهما خطوات وسيطة يتحوّل فيها الشكل الأول تدريجياً إلى الثاني
 * (الحدود، الموضع، الحجم، اللون والشفافية).
 *
 * يعمل على أي طبقتين (فيكتور أو نقطية): يُستخرج الحدّ الخارجي لكل شكل من قناة الشفافية
 * بعد وضعه في مكانه على الصفحة، ثم يُعاد توزيع نقاط الحدّين بعدد متساوٍ وبنفس الاتجاه
 * ونفس نقطة البداية، ثم يُرسم كل شكل وسيط بالاستيفاء بينهما.
 */
import { createCanvas } from './canvasOps';

export interface Pt {
  x: number;
  y: number;
}

export interface BlendSource {
  outline: Pt[];
  color: [number, number, number];
  alpha: number; // 0..1 average opacity of the shape's pixels
}

export interface BlendOptions {
  /** عدد الخطوات الوسيطة (لا يشمل الشكلين الأصليين) */
  steps: number;
  /** «تدرّج ناعم»: يحسب عدد الخطوات تلقائياً حتى تختفي الفواصل بين الخطوات */
  smooth?: boolean;
  /** يجعل كل خطوة في طبقة مستقلة */
  separateLayers?: boolean;
}

const ALPHA_T = 96;
const SAMPLES = 360;

/** Largest connected opaque region of a page-size canvas → its outer boundary (page pixels). */
export function extractSource(canvas: HTMLCanvasElement): BlendSource | null {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !W || !H) return null;
  const full = ctx.getImageData(0, 0, W, H).data;

  // average colour + opacity of the visible pixels
  let r = 0, g = 0, b = 0, a = 0, n = 0;
  for (let i = 0; i < full.length; i += 4) {
    const al = full[i + 3];
    if (al < ALPHA_T) continue;
    r += full[i] * al; g += full[i + 1] * al; b += full[i + 2] * al; a += al; n++;
  }
  if (!n) return null;
  const color: [number, number, number] = [r / a, g / a, b / a];
  const alpha = a / n / 255;

  // work on a reduced grid for labelling/tracing (keeps it fast on large pages)
  const k = Math.max(1, Math.ceil(Math.max(W, H) / 900));
  const w = Math.ceil(W / k);
  const h = Math.ceil(H / k);
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = Math.min(W - 1, x * k + (k >> 1));
      const sy = Math.min(H - 1, y * k + (k >> 1));
      if (full[(sy * W + sx) * 4 + 3] >= ALPHA_T) m[y * w + x] = 1;
    }
  }

  // label components, keep the largest
  const lab = new Int32Array(w * h);
  let best = 0, bestSize = 0, cur = 0;
  const stack: number[] = [];
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || lab[i]) continue;
    cur++;
    let size = 0;
    stack.push(i);
    lab[i] = cur;
    while (stack.length) {
      const p = stack.pop()!;
      size++;
      const px = p % w, py = (p / w) | 0;
      if (px > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = cur; stack.push(p - 1); }
      if (px < w - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = cur; stack.push(p + 1); }
      if (py > 0 && m[p - w] && !lab[p - w]) { lab[p - w] = cur; stack.push(p - w); }
      if (py < h - 1 && m[p + w] && !lab[p + w]) { lab[p + w] = cur; stack.push(p + w); }
    }
    if (size > bestSize) { bestSize = size; best = cur; }
  }
  if (!best) return null;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === best;

  // Moore-neighbour boundary tracing of that component
  let start = -1;
  for (let i = 0; i < lab.length; i++) if (lab[i] === best) { start = i; break; }
  const sx = start % w, sy = (start / w) | 0;
  const dirs = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
  const pts: Pt[] = [];
  let cx = sx, cy = sy, back = 0; // came from the west
  const limit = w * h * 4;
  for (let guard = 0; guard < limit; guard++) {
    pts.push({ x: (cx + 0.5) * k, y: (cy + 0.5) * k });
    let found = false;
    for (let t = 1; t <= 8; t++) {
      const d = (back + t) % 8;
      const nx = cx + dirs[d][0], ny = cy + dirs[d][1];
      if (inside(nx, ny)) {
        back = (d + 4) % 8;
        cx = nx; cy = ny; found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy && pts.length > 2) break;
  }
  if (pts.length < 3) {
    const x = (sx + 0.5) * k, y = (sy + 0.5) * k, s = k;
    return { outline: [{ x: x - s, y: y - s }, { x: x + s, y: y - s }, { x: x + s, y: y + s }, { x: x - s, y: y + s }], color, alpha };
  }
  return { outline: smooth(pts, 2), color, alpha };
}

function smooth(p: Pt[], passes: number): Pt[] {
  let a = p;
  for (let s = 0; s < passes; s++) {
    const n = a.length;
    a = a.map((q, i) => {
      const l = a[(i - 1 + n) % n], r = a[(i + 1) % n];
      return { x: (l.x + 2 * q.x + r.x) / 4, y: (l.y + 2 * q.y + r.y) / 4 };
    });
  }
  return a;
}

function signedArea(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

/** Equal arc-length resampling of a closed outline. */
export function resample(p: Pt[], n = SAMPLES): Pt[] {
  const L: number[] = [0];
  for (let i = 1; i <= p.length; i++) {
    const a = p[i - 1], b = p[i % p.length];
    L.push(L[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = L[L.length - 1] || 1;
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * total;
    while (j < p.length - 1 && L[j + 1] < t) j++;
    const a = p[j], b = p[(j + 1) % p.length];
    const seg = L[j + 1] - L[j] || 1;
    const u = (t - L[j]) / seg;
    out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  }
  return out;
}

/** Same winding and best start point, so each point of A travels to its natural partner on B. */
export function correspond(a: Pt[], b: Pt[]): [Pt[], Pt[]] {
  const A = resample(a);
  let B = resample(b);
  if (Math.sign(signedArea(A)) !== Math.sign(signedArea(B))) B = B.slice().reverse();
  // compare shapes relative to their centres so the pairing follows the form, not the offset
  const ca = centroid(A), cb = centroid(B);
  let bestShift = 0, bestCost = Infinity;
  const n = A.length, stride = 3;
  for (let s = 0; s < n; s++) {
    let c = 0;
    for (let i = 0; i < n; i += stride) {
      const p = A[i], q = B[(i + s) % n];
      const dx = p.x - ca.x - (q.x - cb.x), dy = p.y - ca.y - (q.y - cb.y);
      c += dx * dx + dy * dy;
      if (c >= bestCost) break;
    }
    if (c < bestCost) { bestCost = c; bestShift = s; }
  }
  const Bs = B.map((_, i) => B[(i + bestShift) % n]);
  return [A, Bs];
}

function centroid(p: Pt[]): Pt {
  let x = 0, y = 0;
  for (const q of p) { x += q.x; y += q.y; }
  return { x: x / p.length, y: y / p.length };
}

/** How many steps make the blend look continuous (no gaps between neighbouring steps). */
export function smoothStepCount(A: Pt[], B: Pt[]): number {
  let d = 0;
  for (let i = 0; i < A.length; i++) d = Math.max(d, Math.hypot(B[i].x - A[i].x, B[i].y - A[i].y));
  return Math.max(4, Math.min(400, Math.ceil(d / 1.5)));
}

/** Builds the intermediate shapes. Returns one canvas (all steps) or one canvas per step. */
export function renderBlend(
  src: BlendSource,
  dst: BlendSource,
  pageW: number,
  pageH: number,
  opts: BlendOptions
): { canvases: HTMLCanvasElement[]; steps: number } {
  const [A, B] = correspond(src.outline, dst.outline);
  const steps = Math.max(1, Math.round(opts.smooth ? smoothStepCount(A, B) : opts.steps));
  const canvases: HTMLCanvasElement[] = [];
  let shared: HTMLCanvasElement | null = null;
  for (let s = 1; s <= steps; s++) {
    const t = s / (steps + 1);
    const c = opts.separateLayers ? createCanvas(pageW, pageH) : (shared ||= createCanvas(pageW, pageH));
    const ctx = c.getContext('2d');
    if (!ctx) continue;
    const col = src.color.map((v, i) => Math.round(v + (dst.color[i] - v) * t));
    const al = src.alpha + (dst.alpha - src.alpha) * t;
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${al.toFixed(3)})`;
    ctx.beginPath();
    for (let i = 0; i < A.length; i++) {
      const x = A[i].x + (B[i].x - A[i].x) * t;
      const y = A[i].y + (B[i].y - A[i].y) * t;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    if (opts.separateLayers) canvases.push(c);
  }
  if (!opts.separateLayers && shared) canvases.push(shared);
  return { canvases, steps };
}
