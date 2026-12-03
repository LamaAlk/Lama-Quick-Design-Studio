import { BrushSettings, CalligraphyBrushId, StrokePoint } from '../types/editor';
import { clamp, hexToRgb } from './color';

export interface CalligraphyBrushPreset {
  id: CalligraphyBrushId;
  nameAr: string;
  nameEn: string;
  nibAngle: number; // degrees (-90..90)
  nibAspect: number; // thickness / width ratio (0.12..0.45)
  defaultTapering: number; // 0..100
  style: 'solid' | 'shadow' | 'broken' | 'twin' | 'sharp';
  twistStrength: number; // how strongly auto-rotation responds to stroke curves
  defaultProfile: number[]; // 16-station rotation offsets (-90..90)
}

export const DEFAULT_ROTATION_PROFILE: number[] = [
  0, 4, 8, 12, 10, 6, 0, -6, -10, -8, -4, 0, 5, 8, 4, 0,
];

export const ARABIC_CALLIGRAPHY_BRUSHES: CalligraphyBrushPreset[] = [
  {
    id: 'naskh-1',
    nameAr: 'خط النسخ',
    nameEn: 'Naskh Classic',
    nibAngle: -34,
    nibAspect: 0.24,
    defaultTapering: 22,
    style: 'solid',
    twistStrength: 0.55,
    defaultProfile: [0, 3, 6, 8, 6, 3, 0, -4, -6, -5, -2, 0, 4, 6, 3, 0],
  },
  {
    id: 'naskh-2',
    nameAr: 'خط النسخ ٢',
    nameEn: 'Naskh Broad',
    nibAngle: -38,
    nibAspect: 0.28,
    defaultTapering: 30,
    style: 'solid',
    twistStrength: 0.62,
    defaultProfile: [-4, 0, 5, 9, 10, 6, 2, -3, -7, -8, -4, 0, 4, 7, 5, 2],
  },
  {
    id: 'diwani-1',
    nameAr: 'الخط الديواني',
    nameEn: 'Diwani',
    nibAngle: -46,
    nibAspect: 0.22,
    defaultTapering: 42,
    style: 'solid',
    twistStrength: 0.82,
    defaultProfile: [-8, -2, 8, 16, 18, 12, 4, -6, -14, -15, -8, 0, 8, 14, 10, 2],
  },
  {
    id: 'diwani-2',
    nameAr: 'الخط الديواني ٢',
    nameEn: 'Diwani Sweep',
    nibAngle: -50,
    nibAspect: 0.2,
    defaultTapering: 52,
    style: 'solid',
    twistStrength: 0.92,
    defaultProfile: [-10, 0, 12, 22, 24, 16, 4, -8, -18, -20, -12, -2, 10, 18, 14, 4],
  },
  {
    id: 'diwani-sharp',
    nameAr: 'الخط الديواني بحادة',
    nameEn: 'Diwani Sharp',
    nibAngle: -54,
    nibAspect: 0.14,
    defaultTapering: 48,
    style: 'sharp',
    twistStrength: 0.88,
    defaultProfile: [-6, 4, 14, 20, 18, 10, 0, -10, -16, -14, -6, 2, 10, 16, 12, 6],
  },
  {
    id: 'farsi',
    nameAr: 'الخط الفارسي',
    nameEn: 'Farsi / Nastaliq',
    nibAngle: -58,
    nibAspect: 0.16,
    defaultTapering: 55,
    style: 'solid',
    twistStrength: 0.95,
    defaultProfile: [-12, -4, 10, 24, 28, 18, 4, -12, -24, -22, -10, 2, 14, 22, 14, 0],
  },
  {
    id: 'thuluth',
    nameAr: 'خط الثلث',
    nameEn: 'Thuluth',
    nibAngle: -42,
    nibAspect: 0.3,
    defaultTapering: 26,
    style: 'solid',
    twistStrength: 0.72,
    defaultProfile: [0, 5, 10, 14, 12, 6, 0, -6, -12, -10, -4, 2, 8, 12, 8, 2],
  },
  {
    id: 'shadow-line',
    nameAr: 'خط الظل',
    nameEn: 'Shadow Callig',
    nibAngle: -40,
    nibAspect: 0.26,
    defaultTapering: 32,
    style: 'shadow',
    twistStrength: 0.65,
    defaultProfile: [0, 4, 8, 12, 10, 5, 0, -5, -10, -8, -3, 1, 6, 9, 5, 0],
  },
  {
    id: 'sketch-broken',
    nameAr: 'خط رسومي متقطع',
    nameEn: 'Dry Bristle Sketch',
    nibAngle: -32,
    nibAspect: 0.22,
    defaultTapering: 62,
    style: 'broken',
    twistStrength: 0.5,
    defaultProfile: [-4, 2, 8, 6, 2, -2, -6, -4, 0, 6, 10, 6, 0, -4, -2, 0],
  },
  {
    id: 'dotted-twin',
    nameAr: 'خط نقطي مزدوج',
    nameEn: 'Twin Contour',
    nibAngle: -44,
    nibAspect: 0.15,
    defaultTapering: 38,
    style: 'twin',
    twistStrength: 0.75,
    defaultProfile: [-5, 0, 8, 14, 12, 4, -4, -10, -12, -6, 0, 6, 12, 10, 4, 0],
  },
];

export function getCalligraphyBrush(
  id?: CalligraphyBrushId | null
): CalligraphyBrushPreset | null {
  if (!id) return null;
  return ARABIC_CALLIGRAPHY_BRUSHES.find((b) => b.id === id) ?? null;
}

/** Smoothly samples the 16-station brush rotation curve at normalized stroke progress t in [0, 1]. */
export function sampleRotationProfile(profile: number[] | undefined, t: number): number {
  const arr = profile && profile.length >= 2 ? profile : DEFAULT_ROTATION_PROFILE;
  const clamped = clamp(t, 0, 1);
  const pos = clamped * (arr.length - 1);
  const i0 = Math.floor(pos);
  const i1 = Math.min(arr.length - 1, i0 + 1);
  const frac = pos - i0;
  // Smoothstep interpolation for natural calligraphic reed twist
  const s = frac * frac * (3 - 2 * frac);
  return arr[i0] * (1 - s) + arr[i1] * s;
}

/** Resamples and smooths a raw stroke path into evenly spaced centerline points. */
export function resampleAndSmoothPath(
  rawPoints: StrokePoint[],
  targetCount = 64
): StrokePoint[] {
  if (rawPoints.length < 2) return rawPoints.slice();

  // Compute cumulative arc length
  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < rawPoints.length; i++) {
    const d = Math.hypot(rawPoints[i].x - rawPoints[i - 1].x, rawPoints[i].y - rawPoints[i - 1].y);
    total += d;
    cumLen.push(total);
  }
  if (total < 1) return rawPoints.slice();

  const count = Math.max(8, Math.min(180, targetCount));
  const resampled: StrokePoint[] = [];
  let segIdx = 0;
  for (let k = 0; k < count; k++) {
    const targetDist = (k / (count - 1)) * total;
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetDist) {
      segIdx++;
    }
    const segLen = Math.max(1e-5, cumLen[segIdx + 1] - cumLen[segIdx]);
    const localT = clamp((targetDist - cumLen[segIdx]) / segLen, 0, 1);
    const p0 = rawPoints[segIdx];
    const p1 = rawPoints[segIdx + 1];
    resampled.push({
      x: p0.x + (p1.x - p0.x) * localT,
      y: p0.y + (p1.y - p0.y) * localT,
      pressure: (p0.pressure ?? 1) * (1 - localT) + (p1.pressure ?? 1) * localT,
    });
  }

  // Two gentle Laplacian smoothing passes (preserving exact start & end points)
  let current = resampled;
  for (let pass = 0; pass < 2; pass++) {
    const next: StrokePoint[] = [current[0]];
    for (let i = 1; i < current.length - 1; i++) {
      next.push({
        x: current[i - 1].x * 0.22 + current[i].x * 0.56 + current[i + 1].x * 0.22,
        y: current[i - 1].y * 0.22 + current[i].y * 0.56 + current[i + 1].y * 0.22,
        pressure: current[i].pressure,
      });
    }
    next.push(current[current.length - 1]);
    current = next;
  }

  return current;
}

/**
 * Automatically estimates the 16-station brush rotation curve (فرك القلم / نسبة التفاتات الفرشة)
 * directly from the centerline vector path tangents and local curvature!
 */
export function estimateRotationProfileFromPath(
  points: StrokePoint[],
  baseNibAngleDeg: number,
  twistStrength = 0.78
): number[] {
  const stations = 16;
  if (points.length < 3) {
    return new Array(stations).fill(0);
  }
  const smooth = resampleAndSmoothPath(points, 48);
  const tangents: number[] = [];
  for (let i = 0; i < smooth.length; i++) {
    const prev = smooth[Math.max(0, i - 1)];
    const next = smooth[Math.min(smooth.length - 1, i + 1)];
    tangents.push(Math.atan2(next.y - prev.y, next.x - prev.x));
  }

  // Unwrap tangent angles so curvature has no +/-PI jumps
  const unwrapped: number[] = [tangents[0]];
  for (let i = 1; i < tangents.length; i++) {
    let diff = tangents[i] - tangents[i - 1];
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    unwrapped.push(unwrapped[i - 1] + diff);
  }

  const meanAngle = unwrapped.reduce((acc, a) => acc + a, 0) / unwrapped.length;
  const profile: number[] = [];

  for (let s = 0; s < stations; s++) {
    const t = s / (stations - 1);
    const idx = Math.round(t * (unwrapped.length - 1));
    const prevIdx = Math.max(0, idx - 2);
    const nextIdx = Math.min(unwrapped.length - 1, idx + 2);
    const localCurveRad = unwrapped[nextIdx] - unwrapped[prevIdx];
    const relDirRad = unwrapped[idx] - meanAngle;

    // Combine local bend curvature + relative direction change into natural reed rotation delta (degrees)
    const rawDeg =
      ((localCurveRad * 180) / Math.PI) * 0.75 * twistStrength +
      ((relDirRad * 180) / Math.PI) * 0.35 * twistStrength;
    const clampedDeg = Math.round(clamp(rawDeg, -75, 75));
    // Slight harmonic blend with base nib angle polarity
    const signHint = baseNibAngleDeg < 0 ? 1 : -1;
    profile.push(Math.round(clamp(clampedDeg * signHint, -80, 80)));
  }

  // Smooth the 16 points gently so the graph reads like a natural calligraphic curve
  return profile.map((v, i, arr) => {
    const l = arr[Math.max(0, i - 1)];
    const r = arr[Math.min(arr.length - 1, i + 1)];
    return Math.round(l * 0.2 + v * 0.6 + r * 0.2);
  });
}

/** Computes the closed calligraphic vector shape outline (left & right ribbon edges). */
export function buildVectorShapeOutline(
  rawPoints: StrokePoint[],
  brush: BrushSettings
): { left: StrokePoint[]; right: StrokePoint[]; pathD: string } {
  const pts = resampleAndSmoothPath(rawPoints, 72);
  if (pts.length < 2) {
    return { left: [], right: [], pathD: '' };
  }

  const cal = getCalligraphyBrush(brush.calligraphyId);
  const baseNibDeg = cal ? cal.nibAngle : brush.nibAngle ?? -36;
  const aspect = cal ? cal.nibAspect : 0.24;
  const taperRatio = clamp(brush.tapering, 0, 100) / 100;

  const left: StrokePoint[] = [];
  const right: StrokePoint[] = [];

  for (let i = 0; i < pts.length; i++) {
    const t = i / (pts.length - 1);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const strokeDir = Math.atan2(next.y - prev.y, next.x - prev.x);

    // Taper curve: slight crisp entry + smooth tapered exit tail (like Arabic qalam!)
    const entryScale = t < 0.08 ? 0.65 + (t / 0.08) * 0.35 : 1;
    const exitScale =
      t > 0.55
        ? Math.max(0.08, 1 - taperRatio * Math.pow((t - 0.55) / 0.45, 1.35) * 0.92)
        : 1;
    const halfWidth = Math.max(0.6, (brush.size / 2) * entryScale * exitScale);

    // Effective nib angle: locked if rotationEnabled === false, else base + rotationProfile(t)
    const twistDeg = brush.rotationEnabled
      ? sampleRotationProfile(brush.rotationProfile, t)
      : 0;
    const nibRad = ((baseNibDeg + twistDeg) * Math.PI) / 180;

    // Project calligraphy nib perpendicular to stroke direction for authentic thick/thin variation
    const relAngle = nibRad - strokeDir;
    const perpProjection = Math.max(aspect, Math.abs(Math.sin(relAngle)));
    const effectiveHalf = halfWidth * perpProjection;

    const nx = Math.cos(nibRad);
    const ny = Math.sin(nibRad);
    // Blend between nib vector and stroke normal so sharp turns stay clean without self-folding
    const snx = -Math.sin(strokeDir);
    const sny = Math.cos(strokeDir);
    const ox = (nx * 0.72 + snx * 0.28) * effectiveHalf;
    const oy = (ny * 0.72 + sny * 0.28) * effectiveHalf;

    left.push({ x: pts[i].x + ox, y: pts[i].y + oy });
    right.push({ x: pts[i].x - ox, y: pts[i].y - oy });
  }

  const fmt = (n: number) => n.toFixed(1);
  const parts: string[] = [];
  parts.push(`M ${fmt(left[0].x)} ${fmt(left[0].y)}`);
  for (let i = 1; i < left.length; i++) {
    parts.push(`L ${fmt(left[i].x)} ${fmt(left[i].y)}`);
  }
  for (let i = right.length - 1; i >= 0; i--) {
    parts.push(`L ${fmt(right[i].x)} ${fmt(right[i].y)}`);
  }
  parts.push('Z');

  return { left, right, pathD: parts.join(' ') };
}

/** Converts a polyline into a smooth SVG Cubic Bezier centerline path (تحويل الخط إلى مسار فيكتور). */
export function buildSmoothCenterlineSvgPath(rawPoints: StrokePoint[]): string {
  const pts = resampleAndSmoothPath(rawPoints, 24);
  if (pts.length < 2) return '';
  const fmt = (n: number) => n.toFixed(1);
  let d = `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${fmt(cp1x)} ${fmt(cp1y)}, ${fmt(cp2x)} ${fmt(cp2y)}, ${fmt(p2.x)} ${fmt(p2.y)}`;
  }
  return d;
}

/** Builds downloadable SVG document for either a closed Vector Shape OR an editable Vector Path. */
export function buildVectorSvgDocument(
  kind: 'path' | 'shape',
  points: StrokePoint[],
  width: number,
  height: number,
  colorHex: string,
  brush: BrushSettings
): { pathD: string; svgMarkup: string } {
  if (kind === 'shape') {
    const { pathD } = buildVectorShapeOutline(points, brush);
    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <path d="${pathD}" fill="${colorHex}" fill-rule="nonzero" />\n</svg>`;
    return { pathD, svgMarkup };
  }
  const pathD = buildSmoothCenterlineSvgPath(points);
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <path d="${pathD}" fill="none" stroke="${colorHex}" stroke-width="${brush.size.toFixed(
    1
  )}" stroke-linecap="round" stroke-linejoin="round" />\n</svg>`;
  return { pathD, svgMarkup };
}

/**
 * Renders a full Arabic Calligraphy stroke (any of the 10 brushes) directly onto a 2D canvas,
 * respecting brush.rotationEnabled and brush.rotationProfile!
 */
export function renderCalligraphyStrokeOnCanvas(
  canvas: HTMLCanvasElement,
  rawPoints: StrokePoint[],
  brush: BrushSettings,
  colorHex: string,
  kind: 'path' | 'shape' = 'shape'
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || rawPoints.length < 2) return;

  const cal = getCalligraphyBrush(brush.calligraphyId);
  const style = cal?.style ?? 'solid';
  const alpha = clamp(brush.opacity, 1, 100) / 100;
  const rgb = hexToRgb(colorHex) || [18, 18, 20];

  ctx.save();
  ctx.globalAlpha = alpha;

  const { left, right, pathD } = buildVectorShapeOutline(rawPoints, brush);

  if (style === 'shadow') {
    // Draw soft parallel calligraphic shadow underneath (خط الظل)
    ctx.save();
    ctx.translate(brush.size * 0.16, brush.size * 0.24);
    ctx.fillStyle = `rgba(${Math.round(rgb[0] * 0.45)},${Math.round(rgb[1] * 0.45)},${Math.round(
      rgb[2] * 0.45
    )},0.42)`;
    try {
      ctx.fill(new Path2D(pathD));
    } catch {
      // fallback
    }
    ctx.restore();
  }

  if (style === 'twin') {
    // Draw twin crisp contour outlines (خط نقطي مزدوج)
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = Math.max(1.1, brush.size * 0.085);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    left.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.beginPath();
    right.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  } else if (style === 'broken') {
    // Multi-bristle dry ink calligraphic strands (خط رسومي متقطع)
    const strands = 6;
    for (let s = 0; s < strands; s++) {
      const frac = s / (strands - 1);
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.32 + (s % 2) * 0.45})`;
      ctx.lineWidth = Math.max(0.7, brush.size * 0.095);
      ctx.lineCap = 'round';
      ctx.beginPath();
      let penDown = false;
      for (let i = 0; i < left.length; i++) {
        const px = left[i].x * (1 - frac) + right[i].x * frac;
        const py = left[i].y * (1 - frac) + right[i].y * frac;
        const gap = Math.sin(i * 0.9 + s * 2.1) > -0.45;
        if (gap) {
          if (!penDown) {
            ctx.moveTo(px, py);
            penDown = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          penDown = false;
        }
      }
      ctx.stroke();
    }
  } else {
    // Solid / Sharp filled calligraphic shape
    ctx.fillStyle = colorHex;
    try {
      ctx.fill(new Path2D(pathD));
    } catch {
      ctx.beginPath();
      left.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      for (let i = right.length - 1; i >= 0; i--) {
        ctx.lineTo(right[i].x, right[i].y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // If converted specifically as a Vector Path (مسار فيكتور), draw a subtle crisp centerline guide along the stroke
  if (kind === 'path') {
    const centerD = buildSmoothCenterlineSvgPath(rawPoints);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 3]);
    try {
      ctx.stroke(new Path2D(centerD));
    } catch {
      // ignore
    }
    ctx.restore();
  }

  ctx.restore();
}

/** Generates a crisp SVG preview path for each of the 10 Arabic calligraphy brush cards. */
export function buildBrushPreviewSvgPath(preset: CalligraphyBrushPreset): {
  outlineD: string;
  leftD: string;
  rightD: string;
} {
  // Authentic calligraphic S-sweep curve from right to left (matching Arabic stroke direction!)
  const samplePts: StrokePoint[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const x = 14 + t * 132;
    const y = 26 + Math.sin(t * Math.PI * 1.15 - 0.3) * 6 - t * 6;
    samplePts.push({ x, y });
  }
  const fakeBrush: BrushSettings = {
    preset: 'calligraphy',
    calligraphyId: preset.id,
    size: 16,
    opacity: 100,
    tapering: preset.defaultTapering,
    cap: 'round',
    join: 'round',
    hardness: 95,
    nibAngle: preset.nibAngle,
    rotationEnabled: true,
    rotationProfile: preset.defaultProfile,
  };
  const { left, right, pathD } = buildVectorShapeOutline(samplePts, fakeBrush);
  const toLine = (arr: StrokePoint[]) =>
    arr.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return {
    outlineD: pathD,
    leftD: toLine(left),
    rightD: toLine(right),
  };
}
