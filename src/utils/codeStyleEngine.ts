import {
  BlendModeId,
  CodeStylePass,
  CodeStylePreset,
  DEFAULT_EFFECTS,
  DEFAULT_TRANSFORM_3D,
  RasterLayer,
  Transform3D,
} from '../types/editor';
import { cloneCanvas, createCanvas, getContentBounds } from './canvasOps';
import { clamp, hexToRgb, rgbToHex } from './color';

export interface SvgShapePreset {
  id: string;
  name: string;
  arabicName: string;
  viewBox: { x: number; y: number; w: number; h: number };
  paths: string[];
  strokeOnly?: boolean;
}

export const SVG_SHAPE_PRESETS: SvgShapePreset[] = [
  {
    id: 'lightning',
    name: 'Lightning',
    arabicName: 'برق نيون',
    viewBox: { x: 0, y: 0, w: 100, h: 140 },
    paths: [
      'M 64 4 L 18 66 C 16 69 18 73 22 73 L 47 73 L 26 134 C 25 137 29 139 31 136 L 84 62 C 86 59 84 55 80 55 L 55 55 L 70 7 C 71 4 66 1 64 4 Z',
    ],
  },
  {
    id: 'ring',
    name: 'Glow Ring',
    arabicName: 'حلقة متوهجة',
    viewBox: { x: 0, y: 0, w: 100, h: 100 },
    paths: [
      'M 50 12 A 38 38 0 1 0 50 88 A 38 38 0 1 0 50 12 Z M 50 22 A 28 28 0 1 1 50 78 A 28 28 0 1 1 50 22 Z',
    ],
  },
  {
    id: 'folder',
    name: 'Glass Folder',
    arabicName: 'مجلد زجاجي',
    viewBox: { x: 0, y: 0, w: 120, h: 96 },
    paths: [
      'M 14 14 L 44 14 C 50 14 54 18 58 24 L 62 30 C 65 34 69 36 74 36 L 106 36 C 113 36 117 41 116 48 L 112 82 C 111 89 106 92 99 92 L 21 92 C 14 92 9 89 8 82 L 4 24 C 3 18 8 14 14 14 Z',
    ],
  },
  {
    id: 'card',
    name: '3D Card',
    arabicName: 'بطاقة 3D',
    viewBox: { x: 0, y: 0, w: 100, h: 120 },
    paths: [
      'M 16 6 L 84 6 C 91 6 96 11 96 18 L 96 102 C 96 109 91 114 84 114 L 16 114 C 9 114 4 109 4 102 L 4 18 C 4 11 9 6 16 6 Z',
    ],
  },
  {
    id: 'star',
    name: 'Star',
    arabicName: 'نجمة',
    viewBox: { x: 0, y: 0, w: 100, h: 100 },
    paths: [
      'M 50 6 L 63 34 L 94 38 L 71 60 L 77 91 L 50 76 L 23 91 L 29 60 L 6 38 L 37 34 Z',
    ],
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    arabicName: 'مسدس',
    viewBox: { x: 0, y: 0, w: 100, h: 100 },
    paths: ['M 50 6 L 89 28 L 89 72 L 50 94 L 11 72 L 11 28 Z'],
  },
  {
    id: 'heart',
    name: 'Heart',
    arabicName: 'قلب',
    viewBox: { x: 0, y: 0, w: 100, h: 100 },
    paths: [
      'M 50 88 C 47 85 10 60 10 34 C 10 18 22 8 36 8 C 44 8 48 13 50 18 C 52 13 56 8 64 8 C 78 8 90 18 90 34 C 90 60 53 85 50 88 Z',
    ],
  },
  {
    id: 'crown',
    name: 'Crown',
    arabicName: 'تاج',
    viewBox: { x: 0, y: 0, w: 110, h: 86 },
    paths: [
      'M 10 74 L 6 24 L 34 44 L 55 12 L 76 44 L 104 24 L 100 74 Z',
    ],
  },
];

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const [ar, ag, ab] = hexToRgb(hexA) ?? [255, 255, 255];
  const [br, bg, bb] = hexToRgb(hexB) ?? [255, 255, 255];
  return rgbToHex(
    Math.round(ar + (br - ar) * ratio),
    Math.round(ag + (bg - ag) * ratio),
    Math.round(ab + (bb - ab) * ratio)
  );
}

function rgbaFromHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex) ?? [255, 255, 255];
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

export function buildNeonSuperchargedPreset(accentColor = '#F0D22F'): CodeStylePreset {
  const hotWhite = mixHex(accentColor, '#FFFFFF', 0.84);
  const midBright = mixHex(accentColor, '#FFFFFF', 0.32);
  const deepGlow = mixHex(accentColor, '#FF8A00', 0.45);
  return {
    id: 'neon-supercharged',
    name: 'Supercharged Neon (5-Layer)',
    arabicName: 'توهج النيون الفائق (5 طبقات)',
    description:
      'النمط الكودي الخماسي للبرق والنيون: إطار ضبابي + طبقة Plus Lighter + تدرج شعاعي بظلال داخلية وخارجية + هالتين إضاءة Hard Light و Plus Lighter.',
    accentColor,
    passes: [
      {
        name: '1 Layer · White Rim Blur 10',
        fillType: 'none',
        strokeColor: '#FFFFFF',
        strokeWidth: 4.5,
        opacity: 100,
        blur: 10,
        blendMode: 'source-over',
      },
      {
        name: '2 Layer · Plus-Lighter Core Blur 20',
        fillType: 'solid',
        fillColor: '#FFFFFF',
        opacity: 60,
        blur: 20,
        blendMode: 'lighter',
      },
      {
        name: '3 Layer · Radial Core + Dual Drop & Inner Shadow',
        fillType: 'radial-gradient',
        gradientStops: [
          { offset: 0, color: hotWhite },
          { offset: 0.58, color: midBright },
          { offset: 1, color: accentColor },
        ],
        opacity: 100,
        blur: 0.5,
        blendMode: 'source-over',
        dropShadows: [
          { color: accentColor, offsetX: 0, offsetY: 0, blur: 15, opacity: 38 },
          { color: deepGlow, offsetX: 0, offsetY: 0, blur: 60, opacity: 26 },
        ],
        innerShadow: {
          color: hotWhite,
          blur: 18,
          opacity: 100,
        },
      },
      {
        name: '4 Layer · Ambient Halo Blur 110 (Hard Light)',
        fillType: 'ambient-glow',
        gradientStops: [
          { offset: 0, color: rgbaFromHex(accentColor, 0.72) },
          { offset: 0.55, color: rgbaFromHex(deepGlow, 0.28) },
          { offset: 1, color: rgbaFromHex(deepGlow, 0) },
        ],
        opacity: 82,
        blur: 48,
        blendMode: 'hard-light',
        scale: 2.35,
      },
      {
        name: '5 Layer · Radial Bloom Blur 50 (Plus Lighter)',
        fillType: 'ambient-glow',
        gradientStops: [
          { offset: 0, color: rgbaFromHex(midBright, 0.78) },
          { offset: 0.5, color: rgbaFromHex(accentColor, 0.36) },
          { offset: 1, color: rgbaFromHex(accentColor, 0) },
        ],
        opacity: 76,
        blur: 28,
        blendMode: 'lighter',
        scale: 1.75,
      },
    ],
  };
}

export function buildSmokedGlassPreset(accentColor = '#27272A'): CodeStylePreset {
  const darkBase = mixHex(accentColor, '#09090B', 0.55);
  const midSmoke = mixHex(accentColor, '#52525B', 0.38);
  return {
    id: 'smoked-glass',
    name: 'Smoked Frosted Glass',
    arabicName: 'الزجاج المدخن المصنفر (المجلد)',
    description:
      'نمط الزجاج الداكن المصنفر مع حافة مضيئة وظل ناعم وانعكاس زجاجي علوي جاهز للتطبيق على أي مجلد أو شكل SVG.',
    accentColor,
    passes: [
      {
        name: '1 Layer · Frosted Rim Specular',
        fillType: 'none',
        strokeColor: '#FFFFFF',
        strokeWidth: 2.2,
        opacity: 48,
        blur: 0.8,
        blendMode: 'screen',
      },
      {
        name: '2 Layer · Smoked Translucent Body',
        fillType: 'linear-gradient',
        gradientStops: [
          { offset: 0, color: rgbaFromHex(midSmoke, 0.54) },
          { offset: 0.52, color: rgbaFromHex(accentColor, 0.72) },
          { offset: 1, color: rgbaFromHex(darkBase, 0.9) },
        ],
        opacity: 94,
        blur: 0,
        blendMode: 'source-over',
        dropShadows: [
          { color: '#000000', offsetX: 0, offsetY: 14, blur: 28, opacity: 24 },
        ],
        innerShadow: {
          color: '#FFFFFF',
          blur: 14,
          opacity: 36,
        },
      },
      {
        name: '3 Layer · Soft Glass Sheen Veil',
        fillType: 'radial-gradient',
        gradientStops: [
          { offset: 0, color: 'rgba(255,255,255,0.28)' },
          { offset: 0.6, color: 'rgba(255,255,255,0.06)' },
          { offset: 1, color: 'rgba(255,255,255,0)' },
        ],
        opacity: 70,
        blur: 8,
        blendMode: 'screen',
      },
    ],
  };
}

export function buildPurple3DGlassPreset(accentColor = '#6D54F5'): CodeStylePreset {
  const lightTop = mixHex(accentColor, '#C4B5FD', 0.42);
  const deepBot = mixHex(accentColor, '#312E81', 0.42);
  return {
    id: 'purple-3d-glass',
    name: '3D Frosted Glass Card',
    arabicName: 'بطاقة زجاجية ثلاثية الأبعاد',
    description:
      'نمط البطاقات الزجاجية البنفسجية المائلة بزاوية 3D مع لمعة زجاجية متحركة وظل عمق ثلاثي الأبعاد.',
    accentColor,
    transform3d: {
      rotateX: 5,
      rotateY: -28,
      rotateZ: 1,
      perspective: 920,
      depthShadow: 26,
      sheen: 68,
    },
    passes: [
      {
        name: '1 Layer · Glass Edge Rim',
        fillType: 'none',
        strokeColor: '#F3E8FF',
        strokeWidth: 2,
        opacity: 68,
        blur: 0.6,
        blendMode: 'screen',
      },
      {
        name: '2 Layer · Translucent Indigo Glass',
        fillType: 'linear-gradient',
        gradientStops: [
          { offset: 0, color: rgbaFromHex(lightTop, 0.92) },
          { offset: 0.55, color: rgbaFromHex(accentColor, 0.86) },
          { offset: 1, color: rgbaFromHex(deepBot, 0.92) },
        ],
        opacity: 92,
        blur: 0,
        blendMode: 'source-over',
        innerShadow: {
          color: '#FFFFFF',
          blur: 14,
          opacity: 42,
        },
        dropShadows: [
          { color: deepBot, offsetX: -8, offsetY: 14, blur: 24, opacity: 24 },
        ],
      },
    ],
  };
}

export function getDefaultCodeStylePresets(): CodeStylePreset[] {
  return [
    buildNeonSuperchargedPreset('#F0D22F'),
    buildSmokedGlassPreset('#2A2A30'),
    buildPurple3DGlassPreset('#6D54F5'),
    {
      ...buildNeonSuperchargedPreset('#38BDF8'),
      id: 'cyber-cyan-neon',
      name: 'Cyber Cyan Neon (5-Layer)',
      arabicName: 'نيون سماوي كهربائي (5 طبقات)',
      description: 'نفس النمط الكودي الخماسي للنيون بلون سماوي كهربائي متوهج لأي أيقونة أو مسار SVG.',
    },
  ];
}

export function recolorCodeStylePreset(
  preset: CodeStylePreset,
  newAccent: string
): CodeStylePreset {
  if (preset.id === 'neon-supercharged' || preset.id === 'cyber-cyan-neon') {
    const rebuilt = buildNeonSuperchargedPreset(newAccent);
    return {
      ...rebuilt,
      id: preset.id,
      name: preset.name,
      arabicName: preset.arabicName,
      description: preset.description,
    };
  }
  if (preset.id === 'smoked-glass') {
    return buildSmokedGlassPreset(newAccent);
  }
  if (preset.id === 'purple-3d-glass') {
    return buildPurple3DGlassPreset(newAccent);
  }
  return { ...preset, accentColor: newAccent };
}

/**
 * Extracts drawable Path2D strings + viewBox from either:
 * - Full <svg viewBox="...">...</svg> markup (supports <path>, <circle>, <ellipse>, <rect>, <polygon>)
 * - Raw SVG path d="M ..." string
 */
export function parseSvgInput(
  rawInput: string,
  fallbackPreset?: SvgShapePreset
): { paths: string[]; viewBox: { x: number; y: number; w: number; h: number } } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    const fb = fallbackPreset ?? SVG_SHAPE_PRESETS[0];
    return { paths: fb.paths, viewBox: fb.viewBox };
  }

  // Raw path string (e.g. "M 50 4 L 90 90 ...")
  if (!trimmed.includes('<')) {
    const clean = trimmed.replace(/^d\s*=\s*["']?|["']$/g, '').trim();
    return {
      paths: [clean],
      viewBox: { x: 0, y: 0, w: 100, h: 100 },
    };
  }

  const paths: string[] = [];
  let viewBox = { x: 0, y: 0, w: 100, h: 100 };

  const vbMatch = trimmed.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch) {
    const nums = vbMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !isNaN(n));
    if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
      viewBox = { x: nums[0], y: nums[1], w: nums[2], h: nums[3] };
    }
  } else {
    const wMatch = trimmed.match(/\bwidth\s*=\s*["'](\d+(?:\.\d+)?)/i);
    const hMatch = trimmed.match(/\bheight\s*=\s*["'](\d+(?:\.\d+)?)/i);
    if (wMatch && hMatch) {
      viewBox = { x: 0, y: 0, w: Number(wMatch[1]) || 100, h: Number(hMatch[1]) || 100 };
    }
  }

  // Extract <path d="...">
  const pathRegex = /<path[^>]*\bd\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = pathRegex.exec(trimmed)) !== null) {
    paths.push(m[1]);
  }

  // Extract <circle cx cy r>
  const circleRegex = /<circle([^>]*)>/gi;
  while ((m = circleRegex.exec(trimmed)) !== null) {
    const attrs = m[1];
    const cx = Number(attrs.match(/cx\s*=\s*["']([^"']+)["']/i)?.[1] ?? 50);
    const cy = Number(attrs.match(/cy\s*=\s*["']([^"']+)["']/i)?.[1] ?? 50);
    const r = Number(attrs.match(/\br\s*=\s*["']([^"']+)["']/i)?.[1] ?? 25);
    if (r > 0) {
      paths.push(
        `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`
      );
    }
  }

  // Extract <rect x y width height rx>
  const rectRegex = /<rect([^>]*)>/gi;
  while ((m = rectRegex.exec(trimmed)) !== null) {
    const attrs = m[1];
    const x = Number(attrs.match(/\bx\s*=\s*["']([^"']+)["']/i)?.[1] ?? 0);
    const y = Number(attrs.match(/\by\s*=\s*["']([^"']+)["']/i)?.[1] ?? 0);
    const w = Number(attrs.match(/\bwidth\s*=\s*["']([^"']+)["']/i)?.[1] ?? 80);
    const h = Number(attrs.match(/\bheight\s*=\s*["']([^"']+)["']/i)?.[1] ?? 80);
    const rx = Math.min(
      Number(attrs.match(/\brx\s*=\s*["']([^"']+)["']/i)?.[1] ?? 0),
      w / 2,
      h / 2
    );
    if (w > 0 && h > 0) {
      if (rx > 0) {
        paths.push(
          `M ${x + rx} ${y} L ${x + w - rx} ${y} Q ${x + w} ${y} ${x + w} ${y + rx} L ${x + w} ${y + h - rx} Q ${x + w} ${y + h} ${x + w - rx} ${y + h} L ${x + rx} ${y + h} Q ${x} ${y + h} ${x} ${y + h - rx} L ${x} ${y + rx} Q ${x} ${y} ${x + rx} ${y} Z`
        );
      } else {
        paths.push(`M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`);
      }
    }
  }

  // Extract <polygon points="...">
  const polyRegex = /<polygon[^>]*\bpoints\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((m = polyRegex.exec(trimmed)) !== null) {
    const nums = m[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => !isNaN(n));
    if (nums.length >= 6) {
      let d = `M ${nums[0]} ${nums[1]}`;
      for (let i = 2; i < nums.length - 1; i += 2) {
        d += ` L ${nums[i]} ${nums[i + 1]}`;
      }
      paths.push(`${d} Z`);
    }
  }

  if (paths.length === 0) {
    const fb = fallbackPreset ?? SVG_SHAPE_PRESETS[0];
    return { paths: fb.paths, viewBox: fb.viewBox };
  }
  return { paths, viewBox };
}

/**
 * Renders a single CodeStylePass onto a canvas for either an SVG path set or an existing silhouette mask canvas.
 */
function renderSinglePass(
  pass: CodeStylePass,
  width: number,
  height: number,
  targetBox: { cx: number; cy: number; w: number; h: number },
  drawShape: (ctx: CanvasRenderingContext2D, mode: 'fill' | 'stroke', strokeW?: number) => void,
  silhouetteCanvas?: HTMLCanvasElement | null
): HTMLCanvasElement {
  const out = createCanvas(width, height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  const { cx, cy, w, h } = targetBox;
  const maxR = Math.max(w, h) * 0.65;

  // Ambient glow halo pass (Layers 4 & 5 in the Neon recipe!)
  if (pass.fillType === 'ambient-glow') {
    const radScale = pass.scale ?? 1.8;
    const rx = Math.max(24, w * 0.55 * radScale);
    const ry = Math.max(24, h * 0.55 * radScale);
    const haloBuf = createCanvas(width, height);
    const hCtx = haloBuf.getContext('2d');
    if (hCtx) {
      hCtx.save();
      if (pass.blur > 0) {
        hCtx.filter = `blur(${Math.min(72, pass.blur)}px)`;
      }
      const grad = hCtx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      const stops = pass.gradientStops ?? [
        { offset: 0, color: 'rgba(240, 210, 47, 0.7)' },
        { offset: 1, color: 'rgba(240, 210, 47, 0)' },
      ];
      for (const s of stops) grad.addColorStop(clamp(s.offset, 0, 1), s.color);
      hCtx.fillStyle = grad;
      hCtx.beginPath();
      hCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      hCtx.fill();
      hCtx.restore();
    }
    ctx.drawImage(haloBuf, 0, 0);
    return out;
  }

  // Build fill style
  const createFillStyle = (c: CanvasRenderingContext2D): string | CanvasGradient => {
    if (pass.fillType === 'solid') return pass.fillColor ?? '#FFFFFF';
    if (pass.fillType === 'radial-gradient') {
      const g = c.createRadialGradient(cx, cy - h * 0.08, Math.max(2, maxR * 0.05), cx, cy, maxR);
      const stops = pass.gradientStops ?? [
        { offset: 0, color: '#FFFDE5' },
        { offset: 1, color: '#F0D22F' },
      ];
      for (const s of stops) g.addColorStop(clamp(s.offset, 0, 1), s.color);
      return g;
    }
    if (pass.fillType === 'linear-gradient') {
      const g = c.createLinearGradient(cx - w * 0.4, cy - h * 0.5, cx + w * 0.4, cy + h * 0.5);
      const stops = pass.gradientStops ?? [
        { offset: 0, color: '#7C5CFF' },
        { offset: 1, color: '#3B28A8' },
      ];
      for (const s of stops) g.addColorStop(clamp(s.offset, 0, 1), s.color);
      return g;
    }
    return 'transparent';
  };

  // Draw onto working buffer so blur, drop shadows, and inner shadows compose cleanly
  const work = createCanvas(width, height);
  const wCtx = work.getContext('2d');
  if (!wCtx) return out;

  // 1. Multiple drop shadows underneath
  if (pass.dropShadows && pass.dropShadows.length > 0) {
    for (const sh of pass.dropShadows) {
      wCtx.save();
      wCtx.shadowColor = rgbaFromHex(sh.color, sh.opacity / 100);
      wCtx.shadowBlur = sh.blur;
      wCtx.shadowOffsetX = sh.offsetX;
      wCtx.shadowOffsetY = sh.offsetY;
      if (silhouetteCanvas) {
        wCtx.drawImage(silhouetteCanvas, 0, 0);
      } else {
        wCtx.fillStyle = sh.color;
        drawShape(wCtx, 'fill');
      }
      wCtx.restore();
    }
  }

  // 2. Main fill
  if (pass.fillType !== 'none') {
    const fillBuf = createCanvas(width, height);
    const fCtx = fillBuf.getContext('2d');
    if (fCtx) {
      if (silhouetteCanvas) {
        fCtx.drawImage(silhouetteCanvas, 0, 0);
        fCtx.globalCompositeOperation = 'source-in';
        fCtx.fillStyle = createFillStyle(fCtx);
        fCtx.fillRect(0, 0, width, height);
      } else {
        fCtx.fillStyle = createFillStyle(fCtx);
        drawShape(fCtx, 'fill');
      }

      // 3. Optional Inner Shadow (e.g. #FFFDE5 blur 18 opacity 100% from Image 3!)
      if (pass.innerShadow && pass.innerShadow.opacity > 0) {
        const inv = createCanvas(width, height);
        const iCtx = inv.getContext('2d');
        if (iCtx) {
          iCtx.fillStyle = '#000000';
          iCtx.fillRect(0, 0, width, height);
          iCtx.globalCompositeOperation = 'destination-out';
          if (silhouetteCanvas) {
            iCtx.drawImage(silhouetteCanvas, 0, 0);
          } else {
            drawShape(iCtx, 'fill');
          }
          const innerBuf = createCanvas(width, height);
          const ibCtx = innerBuf.getContext('2d');
          if (ibCtx) {
            ibCtx.shadowColor = rgbaFromHex(
              pass.innerShadow.color,
              pass.innerShadow.opacity / 100
            );
            ibCtx.shadowBlur = pass.innerShadow.blur;
            ibCtx.shadowOffsetX = 0;
            ibCtx.shadowOffsetY = 0;
            // Draw inverted cutout far offscreen so only its shadow lands inside the shape!
            ibCtx.drawImage(inv, 0, 0);
            ibCtx.globalCompositeOperation = 'source-in';
            ibCtx.fillStyle = rgbaFromHex(
              pass.innerShadow.color,
              pass.innerShadow.opacity / 100
            );
            ibCtx.fillRect(0, 0, width, height);

            // Re-mask to inner shape
            fCtx.save();
            fCtx.globalCompositeOperation = 'source-atop';
            fCtx.shadowColor = rgbaFromHex(
              pass.innerShadow.color,
              pass.innerShadow.opacity / 100
            );
            fCtx.shadowBlur = pass.innerShadow.blur;
            fCtx.drawImage(inv, -width * 2, 0);
            // Direct inner edge glow via blurred inverse stroke
            fCtx.filter = `blur(${Math.max(2, pass.innerShadow.blur * 0.45)}px)`;
            fCtx.strokeStyle = rgbaFromHex(
              pass.innerShadow.color,
              (pass.innerShadow.opacity / 100) * 0.85
            );
            fCtx.lineWidth = Math.max(3, pass.innerShadow.blur * 0.4);
            if (!silhouetteCanvas) {
              drawShape(fCtx, 'stroke', Math.max(3, pass.innerShadow.blur * 0.4));
            }
            fCtx.restore();
          }
        }
      }

      wCtx.drawImage(fillBuf, 0, 0);
    }
  }

  // 4. Optional Stroke
  if (pass.strokeColor && (pass.strokeWidth ?? 0) > 0) {
    wCtx.save();
    wCtx.strokeStyle = pass.strokeColor;
    wCtx.lineWidth = pass.strokeWidth ?? 3;
    wCtx.lineJoin = 'round';
    wCtx.lineCap = 'round';
    if (silhouetteCanvas) {
      // Create edge outline of raster silhouette using slight dilation difference
      const edgeBuf = createCanvas(width, height);
      const eCtx = edgeBuf.getContext('2d');
      if (eCtx) {
        const r = Math.max(1, Math.round((pass.strokeWidth ?? 3) * 0.6));
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          eCtx.drawImage(silhouetteCanvas, Math.cos(ang) * r, Math.sin(ang) * r);
        }
        eCtx.globalCompositeOperation = 'destination-out';
        eCtx.drawImage(silhouetteCanvas, 0, 0);
        eCtx.globalCompositeOperation = 'source-in';
        eCtx.fillStyle = pass.strokeColor;
        eCtx.fillRect(0, 0, width, height);
        wCtx.drawImage(edgeBuf, 0, 0);
      }
    } else {
      drawShape(wCtx, 'stroke', pass.strokeWidth ?? 3);
    }
    wCtx.restore();
  }

  // 5. Final pass blur
  ctx.save();
  if (pass.blur > 0) {
    ctx.filter = `blur(${Math.min(64, pass.blur)}px)`;
  }
  ctx.drawImage(work, 0, 0);
  ctx.restore();

  return out;
}

let codeLayerSeq = 1;
function makeLayerId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${codeLayerSeq++}`;
}

/**
 * Applies a CodeStylePreset to ANY SVG path or <svg> markup, producing either:
 * - Separate editable layers (matching the exact multi-layer recipe: e.g. 5 layers for Neon!)
 * - Or a single merged RasterLayer
 */
export function buildLayersFromCodeStyleSvg(
  preset: CodeStylePreset,
  svgInput: string,
  canvasWidth: number,
  canvasHeight: number,
  options: {
    cx?: number;
    cy?: number;
    targetSize?: number;
    separateLayers?: boolean;
    labelPrefix?: string;
    fallbackPreset?: SvgShapePreset;
  } = {}
): RasterLayer[] {
  const { paths, viewBox } = parseSvgInput(svgInput, options.fallbackPreset);
  const cx = options.cx ?? canvasWidth * 0.5;
  const cy = options.cy ?? canvasHeight * 0.46;
  const targetSize = options.targetSize ?? Math.min(canvasWidth, canvasHeight) * 0.34;
  const scale = targetSize / Math.max(viewBox.w, viewBox.h, 1);
  const drawW = viewBox.w * scale;
  const drawH = viewBox.h * scale;
  const originX = cx - drawW / 2 - viewBox.x * scale;
  const originY = cy - drawH / 2 - viewBox.y * scale;

  const path2ds: Path2D[] = [];
  for (const d of paths) {
    try {
      path2ds.push(new Path2D(d));
    } catch {
      // Ignore malformed sub-paths
    }
  }
  if (path2ds.length === 0) return [];

  const drawShape = (
    ctx: CanvasRenderingContext2D,
    mode: 'fill' | 'stroke',
    strokeW?: number
  ) => {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(scale, scale);
    if (mode === 'stroke' && strokeW !== undefined) {
      ctx.lineWidth = strokeW / Math.max(0.15, scale);
    }
    for (const p of path2ds) {
      if (mode === 'fill') ctx.fill(p, 'evenodd');
      else ctx.stroke(p);
    }
    ctx.restore();
  };

  const t3d: Transform3D = {
    ...DEFAULT_TRANSFORM_3D,
    ...(preset.transform3d ?? {}),
  };

  const targetBox = { cx, cy, w: drawW, h: drawH };
  const prefix = options.labelPrefix ?? preset.arabicName;

  if (options.separateLayers !== false) {
    // Return top-to-bottom UI order (pass[0] is Layer 1 on top, pass[last] is ambient glow on bottom!)
    return preset.passes.map((pass) => {
      const c = renderSinglePass(pass, canvasWidth, canvasHeight, targetBox, drawShape);
      return {
        id: makeLayerId('codefx'),
        name: `${pass.name}`,
        type: 'raster',
        visible: true,
        locked: false,
        opacity: clamp(pass.opacity, 0, 100),
        blendMode: pass.blendMode as BlendModeId,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        effects: { ...DEFAULT_EFFECTS },
        transform3d: { ...t3d },
        canvas: c,
        originalCanvas: cloneCanvas(c),
        maskCanvas: null,
        maskEnabled: true,
        maskInverted: false,
        editMaskMode: false,
      };
    });
  }

  // Single merged layer: draw bottom pass -> top pass
  const merged = createCanvas(canvasWidth, canvasHeight);
  const mCtx = merged.getContext('2d');
  if (mCtx) {
    for (let i = preset.passes.length - 1; i >= 0; i--) {
      const pass = preset.passes[i];
      const passCanvas = renderSinglePass(pass, canvasWidth, canvasHeight, targetBox, drawShape);
      mCtx.save();
      mCtx.globalAlpha = clamp(pass.opacity, 0, 100) / 100;
      mCtx.globalCompositeOperation = pass.blendMode;
      mCtx.drawImage(passCanvas, 0, 0);
      mCtx.restore();
    }
  }
  return [
    {
      id: makeLayerId('codefx'),
      name: `${prefix}`,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      effects: { ...DEFAULT_EFFECTS },
      transform3d: { ...t3d },
      canvas: merged,
      originalCanvas: cloneCanvas(merged),
      maskCanvas: null,
      maskEnabled: true,
      maskInverted: false,
      editMaskMode: false,
    },
  ];
}

/**
 * Applies ANY CodeStylePreset directly onto an existing RasterLayer's alpha silhouette!
 */
export function applyCodeStyleToRasterLayer(
  preset: CodeStylePreset,
  sourceLayer: RasterLayer,
  canvasWidth: number,
  canvasHeight: number,
  separateLayers = true
): RasterLayer[] {
  const silhouette = createCanvas(canvasWidth, canvasHeight);
  const sCtx = silhouette.getContext('2d');
  if (!sCtx) return [];
  sCtx.save();
  sCtx.translate(sourceLayer.x, sourceLayer.y);
  sCtx.scale(sourceLayer.scaleX, sourceLayer.scaleY);
  sCtx.drawImage(sourceLayer.canvas, 0, 0);
  sCtx.restore();

  const bounds = getContentBounds(silhouette);
  if (!bounds) return [];

  const targetBox = {
    cx: bounds.x + bounds.width / 2,
    cy: bounds.y + bounds.height / 2,
    w: bounds.width,
    h: bounds.height,
  };

  const t3d: Transform3D = {
    ...(sourceLayer.transform3d ?? DEFAULT_TRANSFORM_3D),
    ...(preset.transform3d ?? {}),
  };

  const noopDraw = () => {};

  if (separateLayers) {
    return preset.passes.map((pass) => {
      const c = renderSinglePass(pass, canvasWidth, canvasHeight, targetBox, noopDraw, silhouette);
      return {
        id: makeLayerId('codefx'),
        name: `${sourceLayer.name} · ${pass.name}`,
        type: 'raster',
        visible: true,
        locked: false,
        opacity: clamp(pass.opacity, 0, 100),
        blendMode: pass.blendMode,
        x: 0,
        y: 0,
        scaleX: 1,
        scaleY: 1,
        effects: { ...DEFAULT_EFFECTS },
        transform3d: { ...t3d },
        canvas: c,
        originalCanvas: cloneCanvas(c),
        maskCanvas: null,
        maskEnabled: true,
        maskInverted: false,
        editMaskMode: false,
      };
    });
  }

  const merged = createCanvas(canvasWidth, canvasHeight);
  const mCtx = merged.getContext('2d');
  if (mCtx) {
    for (let i = preset.passes.length - 1; i >= 0; i--) {
      const pass = preset.passes[i];
      const passCanvas = renderSinglePass(
        pass,
        canvasWidth,
        canvasHeight,
        targetBox,
        noopDraw,
        silhouette
      );
      mCtx.save();
      mCtx.globalAlpha = clamp(pass.opacity, 0, 100) / 100;
      mCtx.globalCompositeOperation = pass.blendMode;
      mCtx.drawImage(passCanvas, 0, 0);
      mCtx.restore();
    }
  }

  return [
    {
      id: makeLayerId('codefx'),
      name: `${sourceLayer.name} (${preset.arabicName})`,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      effects: { ...DEFAULT_EFFECTS },
      transform3d: { ...t3d },
      canvas: merged,
      originalCanvas: cloneCanvas(merged),
      maskCanvas: null,
      maskEnabled: true,
      maskInverted: false,
      editMaskMode: false,
    },
  ];
}

export function serializeCodeStyle(preset: CodeStylePreset): string {
  const clean = {
    id: preset.id,
    name: preset.arabicName,
    accentColor: preset.accentColor,
    ...(preset.transform3d ? { transform3d: preset.transform3d } : {}),
    layers: preset.passes.map((p, idx) => ({
      layer: idx + 1,
      name: p.name,
      fillType: p.fillType,
      ...(p.fillColor ? { fillColor: p.fillColor } : {}),
      ...(p.gradientStops ? { gradientStops: p.gradientStops } : {}),
      ...(p.strokeColor ? { strokeColor: p.strokeColor, strokeWidth: p.strokeWidth } : {}),
      opacity: p.opacity,
      blur: p.blur,
      blendMode: p.blendMode === 'lighter' ? 'plus-lighter' : p.blendMode,
      ...(p.dropShadows ? { dropShadows: p.dropShadows } : {}),
      ...(p.innerShadow ? { innerShadow: p.innerShadow } : {}),
      ...(p.scale ? { scale: p.scale } : {}),
    })),
  };
  return JSON.stringify(clean, null, 2);
}

export function parseEditedCodeStyle(
  jsonText: string,
  basePreset: CodeStylePreset
): { preset: CodeStylePreset | null; error: string | null } {
  try {
    const raw = JSON.parse(jsonText);
    const rawLayers = Array.isArray(raw.layers) ? raw.layers : Array.isArray(raw.passes) ? raw.passes : null;
    if (!rawLayers || rawLayers.length === 0) {
      return { preset: null, error: 'يجب أن يحتوي الكود على مصفوفة layers' };
    }
    const passes: CodeStylePass[] = rawLayers.map((item: Record<string, unknown>, idx: number) => {
      const bmRaw = String(item.blendMode ?? 'source-over');
      const bm: BlendModeId =
        bmRaw === 'plus-lighter'
          ? 'lighter'
          : bmRaw === 'normal'
          ? 'source-over'
          : (bmRaw as BlendModeId);
      return {
        name: String(item.name ?? `${idx + 1} Layer`),
        fillType: (item.fillType as CodeStylePass['fillType']) ?? 'solid',
        fillColor: item.fillColor ? String(item.fillColor) : undefined,
        gradientStops: Array.isArray(item.gradientStops)
          ? (item.gradientStops as { offset: number; color: string }[])
          : undefined,
        strokeColor: item.strokeColor ? String(item.strokeColor) : undefined,
        strokeWidth: item.strokeWidth !== undefined ? Number(item.strokeWidth) : undefined,
        opacity: clamp(Number(item.opacity ?? 100), 0, 100),
        blur: Math.max(0, Number(item.blur ?? 0)),
        blendMode: bm,
        dropShadows: Array.isArray(item.dropShadows)
          ? (item.dropShadows as CodeStylePass['dropShadows'])
          : undefined,
        innerShadow:
          item.innerShadow && typeof item.innerShadow === 'object'
            ? (item.innerShadow as CodeStylePass['innerShadow'])
            : undefined,
        scale: item.scale !== undefined ? Number(item.scale) : undefined,
      };
    });
    return {
      preset: {
        ...basePreset,
        accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : basePreset.accentColor,
        transform3d:
          raw.transform3d && typeof raw.transform3d === 'object'
            ? (raw.transform3d as Partial<Transform3D>)
            : basePreset.transform3d,
        passes,
      },
      error: null,
    };
  } catch (err) {
    return {
      preset: null,
      error: err instanceof Error ? err.message : 'صيغة JSON غير صحيحة',
    };
  }
}
