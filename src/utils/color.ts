import { ColorHSL, ExtractedSwatch } from '../types/editor';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hn < 60) {
    r = c; g = x; b = 0;
  } else if (hn < 120) {
    r = x; g = c; b = 0;
  } else if (hn < 180) {
    r = 0; g = c; b = x;
  } else if (hn < 240) {
    r = 0; g = x; b = c;
  } else if (hn < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  if (h < 0) h += 360;

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hslToHex(color: ColorHSL): string {
  const [r, g, b] = hslToRgb(color.h, color.s, color.l);
  return rgbToHex(r, g, b);
}

export function hslToRgbaString(color: ColorHSL, overrideAlpha?: number): string {
  const [r, g, b] = hslToRgb(color.h, color.s, color.l);
  const alpha = overrideAlpha !== undefined ? overrideAlpha : clamp(color.a, 0, 100) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

export function hexToHsl(hex: string, alpha = 100): ColorHSL | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return { h, s, l, a: alpha };
}

/**
 * Extracts a curated dominant color palette from an HTMLCanvasElement
 * using spatial downsampling + k-means clustering in RGB space.
 */
export function extractPaletteFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  swatchCount = 10
): ExtractedSwatch[] {
  const sampleSize = 72;
  const tmp = document.createElement('canvas');
  tmp.width = sampleSize;
  tmp.height = sampleSize;
  const ctx = tmp.getContext('2d');
  if (!ctx) return [];

  ctx.drawImage(sourceCanvas, 0, 0, sampleSize, sampleSize);
  const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

  const pixels: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 32) {
      pixels.push([data[i], data[i + 1], data[i + 2]]);
    }
  }

  if (pixels.length === 0) return [];

  // Initialize centroids with spread sampling (k-means++ inspired)
  const k = Math.min(swatchCount, pixels.length);
  const centroids: [number, number, number][] = [pixels[0]];

  while (centroids.length < k) {
    let bestIdx = 0;
    let bestDist = -1;
    const step = Math.max(1, Math.floor(pixels.length / 250));
    for (let i = 0; i < pixels.length; i += step) {
      const p = pixels[i];
      let minD = Infinity;
      for (const c of centroids) {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    if (bestDist < 120) break;
    centroids.push([...pixels[bestIdx]]);
  }

  const assignments = new Int32Array(pixels.length);

  for (let iter = 0; iter < 10; iter++) {
    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let bestC = 0;
      let minD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const ctr = centroids[c];
        const d = (p[0] - ctr[0]) ** 2 + (p[1] - ctr[1]) ** 2 + (p[2] - ctr[2]) ** 2;
        if (d < minD) {
          minD = d;
          bestC = c;
        }
      }
      assignments[i] = bestC;
      sums[bestC][0] += p[0];
      sums[bestC][1] += p[1];
      sums[bestC][2] += p[2];
      sums[bestC][3] += 1;
    }

    for (let c = 0; c < centroids.length; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          sums[c][0] / sums[c][3],
          sums[c][1] / sums[c][3],
          sums[c][2] / sums[c][3],
        ];
      }
    }
  }

  const counts = new Array(centroids.length).fill(0);
  for (let i = 0; i < assignments.length; i++) {
    counts[assignments[i]]++;
  }

  const total = pixels.length;
  const results: ExtractedSwatch[] = centroids
    .map((c, idx) => ({
      hex: rgbToHex(c[0], c[1], c[2]),
      percentage: Math.round((counts[idx] / total) * 100),
      count: counts[idx],
    }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ hex, percentage }) => ({ hex, percentage }));

  // Deduplicate very similar hexes
  const deduped: ExtractedSwatch[] = [];
  for (const item of results) {
    if (!deduped.some((d) => d.hex.toLowerCase() === item.hex.toLowerCase())) {
      deduped.push(item);
    }
  }
  return deduped;
}

export const DEFAULT_SWATCH_PALETTES: { name: string; colors: string[] }[] = [
  {
    name: 'Studio Core',
    colors: [
      '#586575', '#6b7280', '#71717a', '#7c7877', '#807067',
      '#f97316', '#f59e0b', '#eab308', '#65c418', '#22c55e',
      '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#7c69ff',
      '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#1f3a34',
    ],
  },
  {
    name: 'Editorial Earth',
    colors: [
      '#1c1917', '#44403c', '#78716c', '#a8a29e', '#e7e5e4',
      '#7f1d1d', '#b91c1c', '#d97706', '#ca8a04', '#4d7c0f',
      '#14532d', '#115e59', '#0e7490', '#1d4ed8', '#312e81',
      '#581c87', '#831843', '#9f1239', '#f5f0e6', '#ffffff',
    ],
  },
  {
    name: 'Cinema Grade',
    colors: [
      '#0b132b', '#1c2541', '#3a506b', '#5bc0be', '#e0fbfc',
      '#1a1423', '#3d314a', '#684756', '#96705b', '#ab8476',
      '#2b2d42', '#8d99ae', '#edf2f4', '#ef233c', '#d90429',
      '#003049', '#d62828', '#f77f00', '#fcbf49', '#eae2b7',
    ],
  },
];
