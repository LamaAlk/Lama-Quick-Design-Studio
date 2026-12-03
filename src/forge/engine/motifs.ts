import { MotifConfig, MotifPresetId } from '../types/studio';

export interface MotifDefinition {
  id: MotifPresetId;
  label: string;
  description: string;
  svgPath: string;
  detailPaths?: string[];
}

export const MOTIF_PRESETS: MotifDefinition[] = [
  {
    id: 'horse',
    label: 'حصان راكض',
    description: 'ظل عضوي لحصان يندمج بسلاسة في اتجاه الفراء وتضاريس الجلد',
    // Clean, recognizable galloping horse silhouette in 0..100 coordinate space
    svgPath:
      'M 79 20 C 75 18 71 21 67 24 C 62 28 58 34 52 37 C 44 40 34 39 26 42 C 20 44 15 49 12 56 C 10 60 7 63 5 66 C 8 67 13 64 16 59 C 18 55 21 53 24 53 C 23 60 19 68 14 75 C 12 78 13 80 16 80 C 19 79 23 72 28 63 C 31 58 34 56 37 56 C 41 56 46 57 52 57 C 54 63 56 70 59 77 C 61 81 65 81 65 77 C 64 71 62 63 61 56 C 65 59 70 66 76 72 C 79 75 83 73 81 69 C 76 62 72 54 70 46 C 74 42 78 38 82 35 C 86 33 91 34 94 31 C 95 29 92 26 88 25 C 86 22 84 18 82 15 C 80 15 79 17 79 20 Z',
    detailPaths: [
      'M 76 23 C 71 24 65 28 60 33',
      'M 25 46 C 34 45 45 45 55 44',
    ],
  },
  {
    id: 'building',
    label: 'مبنى معماري',
    description: 'واجهة معمارية متدرجة بنوافذ محفورة وبروز طبقي',
    svgPath:
      'M 18 88 L 18 38 L 32 38 L 32 22 L 44 22 L 44 12 L 56 12 L 56 22 L 68 22 L 68 34 L 82 34 L 82 88 Z',
    detailPaths: [
      'M 26 46 L 34 46 L 34 54 L 26 54 Z',
      'M 26 62 L 34 62 L 34 70 L 26 70 Z',
      'M 42 32 L 58 32 L 58 40 L 42 40 Z',
      'M 42 46 L 58 46 L 58 54 L 42 54 Z',
      'M 42 62 L 58 62 L 58 70 L 42 70 Z',
      'M 66 46 L 74 46 L 74 54 L 66 54 Z',
      'M 66 62 L 74 62 L 74 70 L 66 70 Z',
      'M 44 76 L 56 76 L 56 88 L 44 88 Z',
    ],
  },
  {
    id: 'stag',
    label: 'أيل متوّج',
    description: 'تشكيل رأسي بقرون دقيقة مناسب للفراء والجلد المنقوش',
    svgPath:
      'M 50 86 C 42 86 38 78 37 68 L 33 56 C 28 52 24 48 25 44 C 26 42 32 43 36 45 L 39 40 C 31 35 23 28 19 18 C 21 17 24 22 28 26 C 27 20 28 14 31 11 C 33 12 32 20 34 27 C 37 22 40 16 43 14 C 44 16 42 25 43 33 L 50 35 L 57 33 C 58 25 56 16 57 14 C 60 16 63 22 66 27 C 68 20 67 12 69 11 C 72 14 73 20 72 26 C 76 22 79 17 81 18 C 77 28 69 35 61 40 L 64 45 C 68 43 74 42 75 44 C 76 48 72 52 67 56 L 63 68 C 62 78 58 86 50 86 Z',
  },
  {
    id: 'fern',
    label: 'سعفة نباتية',
    description: 'أوراق متناظرة مثالية لقصاصات الورق القطني والزخرفة',
    svgPath:
      'M 50 10 C 53 18 58 24 66 26 C 58 28 54 31 52 36 C 59 35 67 36 74 40 C 64 42 57 45 52 50 C 61 49 71 51 79 56 C 68 58 58 60 52 65 C 61 65 70 67 76 72 C 66 74 56 75 51 80 L 51 90 L 49 90 L 49 80 C 44 75 34 74 24 72 C 30 67 39 65 48 65 C 42 60 32 58 21 56 C 29 51 39 49 48 50 C 43 45 36 42 26 40 C 33 36 41 35 48 36 C 46 31 42 28 34 26 C 42 24 47 18 50 10 Z',
  },
  {
    id: 'archway',
    label: 'قوس معماري',
    description: 'بوابة مقوسة كلاسيكية ملائمة لبطاقات الورق متعددة الطبقات',
    svgPath:
      'M 22 88 L 22 44 C 22 24 34 12 50 12 C 66 12 78 24 78 44 L 78 88 L 66 88 L 66 44 C 66 31 59 23 50 23 C 41 23 34 31 34 44 L 34 88 Z',
    detailPaths: [
      'M 39 88 L 39 46 C 39 36 44 30 50 30 C 56 30 61 36 61 46 L 61 88 Z',
    ],
  },
  {
    id: 'crest',
    label: 'شعار هندسي',
    description: 'ختم درعي هندسي للنقش الغائر على الجلد والورق الشبكي',
    svgPath:
      'M 50 10 L 82 24 L 82 54 C 82 72 67 84 50 91 C 33 84 18 72 18 54 L 18 24 Z',
    detailPaths: [
      'M 50 22 L 70 31 L 70 52 C 70 64 60 73 50 78 C 40 73 30 64 30 52 L 30 31 Z',
    ],
  },
];

export function resolveMotifPath(motif: MotifConfig): {
  mainPath: string;
  detailPaths: string[];
  label: string;
} {
  if (motif.preset === 'custom' && motif.customSvgPath && motif.customSvgPath.trim().startsWith('M')) {
    return {
      mainPath: motif.customSvgPath.trim(),
      detailPaths: [],
      label: motif.customPrompt || 'Custom Motif',
    };
  }
  const found = MOTIF_PRESETS.find((p) => p.id === motif.preset) ?? MOTIF_PRESETS[0];
  return {
    mainPath: found.svgPath,
    detailPaths: found.detailPaths ?? [],
    label: found.label,
  };
}

/**
 * Rasterizes the motif mask (0..255 white on black, with feathered edge option)
 * into an offscreen canvas of the requested resolution.
 * Supports single centered hero embed or brick-offset seamless tiling.
 */
export function buildMotifMaskCanvas(
  motif: MotifConfig,
  size: number,
  featherPx: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  if (!motif.enabled) return canvas;

  const { mainPath, detailPaths } = resolveMotifPath(motif);
  let mainPath2D: Path2D;
  try {
    mainPath2D = new Path2D(mainPath);
  } catch {
    mainPath2D = new Path2D(MOTIF_PRESETS[0].svgPath);
  }

  const details2D: Path2D[] = [];
  for (const d of detailPaths) {
    try {
      details2D.push(new Path2D(d));
    } catch {
      // ignore malformed subpath
    }
  }

  const repeat = motif.blendMode === 'tiled_pattern' ? Math.max(2, Math.round(motif.repeat)) : Math.max(1, Math.round(motif.repeat));
  const cell = size / repeat;
  const motifDrawScale = (cell / 100) * motif.scale * 0.84;
  const rotRad = (motif.rotation * Math.PI) / 180;

  ctx.save();
  if (featherPx > 0) {
    ctx.filter = `blur(${featherPx}px)`;
  }

  for (let gy = -1; gy <= repeat; gy++) {
    for (let gx = -1; gx <= repeat; gx++) {
      const staggerX = repeat > 1 && Math.abs(gy) % 2 === 1 ? cell * 0.5 : 0;
      const cx = (gx + 0.5) * cell + staggerX;
      const cy = (gy + 0.5) * cell;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotRad);
      ctx.scale(motifDrawScale, motifDrawScale);
      ctx.translate(-50, -50);

      ctx.fillStyle = '#FFFFFF';
      ctx.fill(mainPath2D);

      if (details2D.length > 0) {
        if (motif.preset === 'building') {
          // Windows carved into architectural tower
          ctx.fillStyle = '#555555';
          for (const dp of details2D) ctx.fill(dp);
        } else if (motif.preset === 'archway' || motif.preset === 'crest') {
          ctx.fillStyle = '#8A8A8A';
          for (const dp of details2D) ctx.fill(dp);
        } else {
          ctx.strokeStyle = '#BBBBBB';
          ctx.lineWidth = 2.4;
          for (const dp of details2D) ctx.stroke(dp);
        }
      }
      ctx.restore();
    }
  }
  ctx.restore();

  return canvas;
}
