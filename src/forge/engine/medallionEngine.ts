import {
  ManufacturingType,
  MedallionConfig,
  MedallionMaterialType,
  PBRCanvasSet,
} from '../types/studio';
import { MOTIF_PRESETS } from './motifs';

export interface ManufacturingTypeMeta {
  id: ManufacturingType;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  hasPerimeterStitching: boolean;
  isPuffedFront: boolean;
  backIsFlat: boolean;
}

export const MANUFACTURING_TYPES: ManufacturingTypeMeta[] = [
  {
    id: 'layered_applique',
    labelAr: 'طبقات مقصوصة ومتراكبة',
    labelEn: 'Layered Appliqué',
    descriptionAr:
      'قطع مسطحة من الجلد أو القماش مقصوصة بدقة ومتراكبة فوق بعضها ومثبتة بالخياطة أو اللصق لصنع عمق ملموس وتباين لوني واضح.',
    hasPerimeterStitching: true,
    isPuffedFront: false,
    backIsFlat: true,
  },
  {
    id: 'cutout_recessed',
    labelAr: 'طبقات مفرغة وغائرة',
    labelEn: 'Cut-Out / Recessed Layers',
    descriptionAr:
      'تفريغ الأشكال من الطبقة العلوية لإظهار طبقة سفلية بلون أو ملمس مختلف أسفلها، ثم كبس الطبقتين بإحكام في قطعة واحدة متماسكة.',
    hasPerimeterStitching: true,
    isPuffedFront: false,
    backIsFlat: true,
  },
  {
    id: 'heat_pressed',
    labelAr: 'مكبوس حرارياً',
    labelEn: 'Heat-Pressed / Embossed',
    descriptionAr:
      'دمج وتشكيل طبقات الجلد أو القماش بقوالب معدنية ساخنة لإغلاق الحواف وطباعة تفاصيل حادة وبارزة بدون خياطة ظاهرة.',
    hasPerimeterStitching: false,
    isPuffedFront: false,
    backIsFlat: true,
  },
  {
    id: 'puffed_3d',
    labelAr: 'حشو بارز منتفخ من جهة واحدة',
    labelEn: 'Puffed / Quilted 3D',
    descriptionAr:
      'وضع حشوة إسفنجية أو ألياف بين طبقتين وخياطة الحواف لإنتاج وجه أمامي ناعم ومنتفخ يشبه الوسادة مع خلفية مسطحة تماماً.',
    hasPerimeterStitching: true,
    isPuffedFront: true,
    backIsFlat: true,
  },
  {
    id: 'puff_embroidery',
    labelAr: 'تطريز بارز مجسم',
    labelEn: '3D Puff Embroidery',
    descriptionAr:
      'وضع طبقة فوم فوق الخامة الأساسية وتغطيتها بتطريز كثيف ومتقارب بالخيوط لإنتاج رسومات أو رموز مجسمة وصلبة من جهة واحدة.',
    hasPerimeterStitching: true,
    isPuffedFront: false,
    backIsFlat: true,
  },
  {
    id: 'molded_3d_relief',
    labelAr: 'نقش بارز مقولب',
    labelEn: 'Molded 3D Relief',
    descriptionAr:
      'كبس الجلد المرطّب أو القماش السميك داخل قالب منحوت لتشكيل نقش نحتي بارز ثلاثي الأبعاد على الوجه الأمامي مع إبقاء الخلفية مسطحة.',
    hasPerimeterStitching: true,
    isPuffedFront: false,
    backIsFlat: true,
  },
];

export const MEDALLION_MATERIALS: Array<{
  id: MedallionMaterialType;
  labelAr: string;
  labelEn: string;
  roughness: number;
  sheen: number;
  clearcoat: number;
}> = [
  { id: 'leather', labelAr: 'جلد طبيعي', labelEn: 'Leather', roughness: 0.48, sheen: 0.25, clearcoat: 0.16 },
  { id: 'fabric', labelAr: 'قماش منسوج', labelEn: 'Fabric', roughness: 0.84, sheen: 0.65, clearcoat: 0.0 },
  { id: 'felt', labelAr: 'لباد صوفي', labelEn: 'Felt', roughness: 0.94, sheen: 0.85, clearcoat: 0.0 },
  { id: 'embroidery', labelAr: 'تطريز خيوط', labelEn: 'Embroidery', roughness: 0.54, sheen: 0.92, clearcoat: 0.06 },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(n)) return [160, 110, 75];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy);
  const b = hash2d(ix + 1, iy);
  const c = hash2d(ix, iy + 1);
  const d = hash2d(ix + 1, iy + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

function fbm(x: number, y: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

/**
 * Extracts a crisp binary/soft element mask and optional color image from either
 * the user's uploaded reference image or a built-in vector silhouette.
 */
async function buildElementLayers(
  config: MedallionConfig,
  size: number,
  softBlurPx: number,
): Promise<{
  sharpMask: Float32Array;
  softMask: Float32Array;
  colorData: Uint8ClampedArray | null;
}> {
  const sharpCanvas = document.createElement('canvas');
  sharpCanvas.width = sharpCanvas.height = size;
  const sCtx = sharpCanvas.getContext('2d')!;
  sCtx.clearRect(0, 0, size, size);

  const softCanvas = document.createElement('canvas');
  softCanvas.width = softCanvas.height = size;
  const softCtx = softCanvas.getContext('2d')!;
  softCtx.clearRect(0, 0, size, size);

  let colorData: Uint8ClampedArray | null = null;

  if (config.elementImage?.dataUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = config.elementImage!.dataUrl;
    });

    if (img) {
      const drawW = size * 0.64 * config.elementScale;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const w = aspect >= 1 ? drawW : drawW * aspect;
      const h = aspect >= 1 ? drawW / aspect : drawW;
      const dx = (size - w) / 2;
      const dy = (size - h) / 2;

      // Capture image pixels
      const tmp = document.createElement('canvas');
      tmp.width = tmp.height = size;
      const tCtx = tmp.getContext('2d')!;
      tCtx.drawImage(img, dx, dy, w, h);
      const raw = tCtx.getImageData(0, 0, size, size);
      colorData = raw.data;

      // Detect if image has meaningful transparency; if opaque, isolate foreground via luminance contrast against corner pixel
      let transparentCount = 0;
      for (let i = 3; i < raw.data.length; i += 16) {
        if (raw.data[i] < 220) transparentCount++;
      }
      const hasAlpha = transparentCount > (size * size) / 64;

      // Sample corner pixel of the drawn image for opaque background removal
      const cornerIdx = (Math.floor(dy + 2) * size + Math.floor(dx + 2)) * 4;
      const bgR = raw.data[cornerIdx] ?? 255;
      const bgG = raw.data[cornerIdx + 1] ?? 255;
      const bgB = raw.data[cornerIdx + 2] ?? 255;

      const maskImg = sCtx.createImageData(size, size);
      for (let i = 0; i < size * size; i++) {
        const p4 = i * 4;
        const a = raw.data[p4 + 3] / 255;
        let m = 0;
        if (hasAlpha) {
          m = a;
        } else if (a > 0.1) {
          const dist = Math.hypot(
            raw.data[p4] - bgR,
            raw.data[p4 + 1] - bgG,
            raw.data[p4 + 2] - bgB,
          );
          m = Math.max(0, Math.min(1, (dist - 22) / 55));
        }
        const v = Math.round(m * 255);
        maskImg.data[p4] = v;
        maskImg.data[p4 + 1] = v;
        maskImg.data[p4 + 2] = v;
        maskImg.data[p4 + 3] = v;
      }
      sCtx.putImageData(maskImg, 0, 0);
    }
  } else {
    const preset = MOTIF_PRESETS.find((m) => m.id === config.elementPreset) ?? MOTIF_PRESETS[0];
    const scale = (size / 100) * 0.68 * config.elementScale;

    sCtx.save();
    sCtx.translate(size / 2, size / 2);
    sCtx.scale(scale, scale);
    sCtx.translate(-50, -50);
    sCtx.fillStyle = '#FFFFFF';
    sCtx.fill(new Path2D(preset.svgPath));
    if (preset.detailPaths) {
      if (preset.id === 'building') {
        sCtx.globalCompositeOperation = 'destination-out';
        for (const dp of preset.detailPaths) sCtx.fill(new Path2D(dp));
      } else if (preset.id === 'archway' || preset.id === 'crest') {
        sCtx.fillStyle = '#9A9A9A';
        for (const dp of preset.detailPaths) sCtx.fill(new Path2D(dp));
      }
    }
    sCtx.restore();
  }

  // Create blurred soft mask for organic bevels, molded 3D relief, and pillow puffing
  softCtx.save();
  softCtx.filter = `blur(${Math.max(2, softBlurPx)}px)`;
  softCtx.drawImage(sharpCanvas, 0, 0);
  softCtx.restore();

  const sharpData = sCtx.getImageData(0, 0, size, size).data;
  const softData = softCtx.getImageData(0, 0, size, size).data;

  const sharpMask = new Float32Array(size * size);
  const softMask = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    sharpMask[i] = sharpData[i * 4 + 3] / 255;
    softMask[i] = softData[i * 4 + 3] / 255;
  }

  return { sharpMask, softMask, colorData };
}

async function loadCoverImageData(
  dataUrl: string,
  size: number,
): Promise<Uint8ClampedArray | null> {
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = dataUrl;
  });
  if (!img) return null;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const srcAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  let drawW = size;
  let drawH = size;
  let dx = 0;
  let dy = 0;
  if (srcAspect > 1) {
    drawW = size * srcAspect;
    dx = -(drawW - size) / 2;
  } else {
    drawH = size / Math.max(0.01, srcAspect);
    dy = -(drawH - size) / 2;
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
  return ctx.getImageData(0, 0, size, size).data;
}

/**
 * Converts any user-uploaded reference image into a complete PBR Canvas Set
 * (Albedo, Height, Sobel Normal, Roughness, AO) so it can wrap onto 3D leather straps.
 */
export async function renderReferenceImagePBR(
  dataUrl: string,
  size = 512,
): Promise<PBRCanvasSet | null> {
  const pixels = await loadCoverImageData(dataUrl, size);
  if (!pixels) return null;

  const albedo = document.createElement('canvas');
  albedo.width = albedo.height = size;
  const aCtx = albedo.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);
  aImg.data.set(pixels);
  aCtx.putImageData(aImg, 0, 0);

  const heightField = new Float32Array(size * size);
  const roughField = new Float32Array(size * size);
  const aoField = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const p4 = i * 4;
    const lum = (pixels[p4] * 0.299 + pixels[p4 + 1] * 0.587 + pixels[p4 + 2] * 0.114) / 255;
    heightField[i] = lum;
    roughField[i] = Math.min(0.92, Math.max(0.28, 0.72 - lum * 0.25));
    aoField[i] = Math.min(1, Math.max(0.55, 0.72 + lum * 0.28));
  }

  const displacement = document.createElement('canvas');
  displacement.width = displacement.height = size;
  const dCtx = displacement.getContext('2d')!;
  const dImg = dCtx.createImageData(size, size);

  const normal = document.createElement('canvas');
  normal.width = normal.height = size;
  const nCtx = normal.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughness = document.createElement('canvas');
  roughness.width = roughness.height = size;
  const rCtx = roughness.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const ao = document.createElement('canvas');
  ao.width = ao.height = size;
  const aoCtx = ao.getContext('2d')!;
  const aoImg = aoCtx.createImageData(size, size);

  const sampleH = (x: number, y: number) => {
    const cx = (x + size) % size;
    const cy = (y + size) % size;
    return heightField[cy * size + cx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p4 = idx * 4;

      const hv = Math.round(heightField[idx] * 255);
      dImg.data[p4] = hv;
      dImg.data[p4 + 1] = hv;
      dImg.data[p4 + 2] = hv;
      dImg.data[p4 + 3] = 255;

      const rv = Math.round(roughField[idx] * 255);
      rImg.data[p4] = rv;
      rImg.data[p4 + 1] = rv;
      rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;

      const av = Math.round(aoField[idx] * 255);
      aoImg.data[p4] = av;
      aoImg.data[p4 + 1] = av;
      aoImg.data[p4 + 2] = av;
      aoImg.data[p4 + 3] = 255;

      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const rVal = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const bVal = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dx = (tr + 2 * rVal + br - (tl + 2 * l + bl)) * 2.4;
      const dy = (bl + 2 * bVal + br - (tl + 2 * t + tr)) * 2.4;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;
      nImg.data[p4] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  return { size, albedo, displacement, normal, roughness, ao };
}

/**
 * Evaluates micro-texture (color shade, height, roughness) for the chosen base material:
 * Leather, Fabric, Felt, or Embroidery.
 */
function sampleBaseMaterial(
  mat: MedallionMaterialType,
  u: number,
  v: number,
): { shade: number; microH: number; rough: number } {
  if (mat === 'leather') {
    const pebble = fbm(u * 38, v * 38, 3);
    const pore = hash2d(Math.floor(u * 180), Math.floor(v * 180));
    const crease = fbm(u * 9, v * 14, 2);
    return {
      shade: 0.88 + pebble * 0.18 + crease * 0.06,
      microH: pebble * 0.65 + pore * 0.18 + crease * 0.17,
      rough: 0.44 + (1 - pebble) * 0.22,
    };
  }
  if (mat === 'fabric') {
    // Diagonal twill canvas weave
    const warp = Math.sin(u * 210) * 0.5 + 0.5;
    const weft = Math.sin(v * 210) * 0.5 + 0.5;
    const twill = Math.sin((u + v) * 140) * 0.5 + 0.5;
    const weave = warp * 0.35 + weft * 0.35 + twill * 0.3;
    const slub = fbm(u * 28, v * 28, 2);
    return {
      shade: 0.86 + weave * 0.22 + (slub - 0.5) * 0.08,
      microH: weave * 0.8 + slub * 0.2,
      rough: 0.78 + (1 - weave) * 0.16,
    };
  }
  if (mat === 'felt') {
    // Matted organic wool fibers
    const fuzz1 = fbm(u * 54, v * 54, 3);
    const fuzz2 = hash2d(Math.floor(u * 260), Math.floor(v * 260));
    const fiber = Math.sin(u * 95 + fuzz1 * 8) * 0.5 + 0.5;
    return {
      shade: 0.84 + fuzz1 * 0.22 + (fuzz2 - 0.5) * 0.12,
      microH: fuzz1 * 0.55 + fiber * 0.25 + fuzz2 * 0.2,
      rough: 0.9 + (1 - fuzz1) * 0.08,
    };
  }
  // embroidery: Dense satin thread stitches with strong specular ribs
  const threadRib = Math.pow(Math.abs(Math.sin((u * 0.85 + v * 0.52) * 195)), 0.65);
  const twist = Math.sin(v * 320 + u * 20) * 0.5 + 0.5;
  return {
    shade: 0.8 + threadRib * 0.34,
    microH: threadRib * 0.82 + twist * 0.18,
    rough: 0.34 + (1 - threadRib) * 0.38,
  };
}

/**
 * Generates a full PBR Canvas Set (Albedo, Displacement/Relief, Normal, Roughness, AO)
 * tailored specifically to the Medallion's selected Material + Element + Manufacturing Type.
 */
export async function renderMedallionPBRMaps(
  config: MedallionConfig,
  size = 512,
): Promise<PBRCanvasSet> {
  const fieldSize = Math.min(size, 512);
  const blurRadius =
    config.manufacturingType === 'molded_3d_relief'
      ? fieldSize * 0.032
      : config.manufacturingType === 'puffed_3d'
        ? fieldSize * 0.025
        : config.manufacturingType === 'puff_embroidery'
          ? fieldSize * 0.016
          : config.manufacturingType === 'heat_pressed'
            ? fieldSize * 0.01
            : fieldSize * 0.006;

  const [{ sharpMask, softMask, colorData }, matRefData] = await Promise.all([
    buildElementLayers(config, fieldSize, blurRadius),
    config.materialReferenceImage?.dataUrl
      ? loadCoverImageData(config.materialReferenceImage.dataUrl, fieldSize)
      : Promise.resolve(null),
  ]);

  const baseRgb = hexToRgb(config.baseColor);
  const accRgb = hexToRgb(config.accentColor);
  const stitchRgb = hexToRgb(config.stitchColor);

  const heightField = new Float32Array(fieldSize * fieldSize);
  const roughField = new Float32Array(fieldSize * fieldSize);
  const aoField = new Float32Array(fieldSize * fieldSize);

  const aField = document.createElement('canvas');
  aField.width = aField.height = fieldSize;
  const aCtx = aField.getContext('2d')!;
  const aImg = aCtx.createImageData(fieldSize, fieldSize);

  const depth = config.reliefDepth;
  const mType = config.manufacturingType;

  for (let y = 0; y < fieldSize; y++) {
    const v = y / fieldSize;
    for (let x = 0; x < fieldSize; x++) {
      const u = x / fieldSize;
      const idx = y * fieldSize + x;
      const p4 = idx * 4;

      const sharp = sharpMask[idx];
      const soft = softMask[idx];
      // Edge ring detector (for stitching, cut walls, heat-press grooves)
      const edgeRim = Math.min(1, Math.abs(sharp - soft) * 3.8);

      const matSample = sampleBaseMaterial(config.material, u, v);

      // Determine element color (uploaded image tint blended cleanly, or accent color)
      let elR = accRgb[0];
      let elG = accRgb[1];
      let elB = accRgb[2];
      if (colorData && sharp > 0.15) {
        const imgA = colorData[p4 + 3] / 255;
        if (imgA > 0.2) {
          elR = lerp(accRgb[0], colorData[p4], 0.78);
          elG = lerp(accRgb[1], colorData[p4 + 1], 0.78);
          elB = lerp(accRgb[2], colorData[p4 + 2], 0.78);
        }
      }

      let r = baseRgb[0] * matSample.shade;
      let g = baseRgb[1] * matSample.shade;
      let b = baseRgb[2] * matSample.shade;
      let h = 0.42 + (matSample.microH - 0.5) * 0.08;
      let rough = matSample.rough;
      let occ = 0.94 + matSample.microH * 0.06;

      if (matRefData) {
        const refR = matRefData[p4];
        const refG = matRefData[p4 + 1];
        const refB = matRefData[p4 + 2];
        const refLum = (refR * 0.299 + refG * 0.587 + refB * 0.114) / 255;
        r = lerp(r, refR * (0.88 + matSample.microH * 0.2), 0.82);
        g = lerp(g, refG * (0.88 + matSample.microH * 0.2), 0.82);
        b = lerp(b, refB * (0.88 + matSample.microH * 0.2), 0.82);
        h += (refLum - 0.5) * 0.09;
      }

      if (mType === 'layered_applique') {
        // Die-cut stacked flat layer on top with stepped crisp edge & fine appliqué edge stitches
        const stackStep = sharp > 0.45 ? 1 : 0;
        const innerMat = sampleBaseMaterial(config.material, u + 0.17, v + 0.23);
        const stitchDash = Math.sin((u * 90 + v * 90) * Math.PI) > 0.15 ? 1 : 0;
        const innerStitch = sharp > 0.6 && soft < 0.88 && edgeRim > 0.22 && stitchDash ? 1 : 0;

        if (stackStep) {
          r = elR * innerMat.shade;
          g = elG * innerMat.shade;
          b = elB * innerMat.shade;
          h = 0.44 + depth * 0.42 + (innerMat.microH - 0.5) * 0.07;
          rough = innerMat.rough;
          if (innerStitch) {
            r = stitchRgb[0];
            g = stitchRgb[1];
            b = stitchRgb[2];
            h += 0.06;
          }
        } else {
          // Subtle drop shadow under the stacked appliqué edge
          const shadow = Math.max(0, soft - sharp) * 1.8;
          occ = Math.max(0.35, occ - shadow * 0.55);
          r *= 1 - shadow * 0.35;
          g *= 1 - shadow * 0.35;
          b *= 1 - shadow * 0.35;
        }
      } else if (mType === 'cutout_recessed') {
        // Top layer punched out to reveal contrasting recessed base layer underneath
        const inCutout = sharp > 0.48;
        const underMat = sampleBaseMaterial(
          config.material === 'leather' ? 'fabric' : 'leather',
          u * 1.15,
          v * 1.15,
        );
        if (inCutout) {
          const wallAO = Math.min(1, (1 - soft) * 2.2);
          r = elR * underMat.shade * (1 - wallAO * 0.42);
          g = elG * underMat.shade * (1 - wallAO * 0.42);
          b = elB * underMat.shade * (1 - wallAO * 0.42);
          h = Math.max(0.05, 0.46 - depth * 0.38 + (underMat.microH - 0.5) * 0.06);
          rough = underMat.rough;
          occ = Math.max(0.3, 0.82 - wallAO * 0.5);
        } else {
          // Flush top layer with crisp beveled cutout rim catchlight
          h = 0.52 + (matSample.microH - 0.5) * 0.08 + edgeRim * 0.04;
        }
      } else if (mType === 'heat_pressed') {
        // Heated metal mold: sharp recessed channels + darkened thermal patina + glossy compressed floor (no stitches)
        const pressMask = Math.min(1, sharp * 0.85 + edgeRim * 0.65);
        const burnish = 1 - pressMask * 0.34;
        r = lerp(r, baseRgb[0] * 0.56, pressMask * 0.72) * burnish;
        g = lerp(g, baseRgb[1] * 0.48, pressMask * 0.72) * burnish;
        b = lerp(b, baseRgb[2] * 0.42, pressMask * 0.72) * burnish;
        // Sharp pressed channel around perimeter of motif + raised inner boss
        h = 0.52 - edgeRim * depth * 0.34 - sharp * depth * 0.24 + (matSample.microH - 0.5) * 0.04;
        rough = lerp(matSample.rough, 0.24, pressMask * 0.75); // Heat-sealed sheen!
        occ = Math.max(0.32, occ - edgeRim * 0.45 - sharp * 0.18);
      } else if (mType === 'puffed_3d') {
        // Pillow-like quilted puffing: element swells softly with quilted seam tucking around contour
        const quiltSeam = edgeRim;
        const puffDome = Math.pow(Math.max(0, soft), 0.7) * (1 - quiltSeam * 0.45);
        r = lerp(r, elR * matSample.shade, sharp * 0.85) * (1 - quiltSeam * 0.24);
        g = lerp(g, elG * matSample.shade, sharp * 0.85) * (1 - quiltSeam * 0.24);
        b = lerp(b, elB * matSample.shade, sharp * 0.85) * (1 - quiltSeam * 0.24);
        h = 0.36 + puffDome * depth * 0.56 - quiltSeam * 0.14 + (matSample.microH - 0.5) * 0.06;
        occ = Math.max(0.38, occ - quiltSeam * 0.42);
      } else if (mType === 'puff_embroidery') {
        // Rigid 3D foam-backed raised element densely wrapped in parallel satin embroidery thread stitches
        const satinAngle = 0.55;
        const threadCoord = u * Math.cos(satinAngle) + v * Math.sin(satinAngle);
        const stitchWave = Math.pow(Math.abs(Math.sin(threadCoord * 235)), 0.55);
        const domeProfile = Math.pow(Math.max(0, soft), 0.55);

        if (sharp > 0.35 || soft > 0.48) {
          const blend = Math.min(1, sharp * 0.85 + Math.max(0, soft - 0.45) * 2.0);
          const sheenBoost = 0.82 + stitchWave * 0.36;
          r = lerp(r, elR * sheenBoost, blend);
          g = lerp(g, elG * sheenBoost, blend);
          b = lerp(b, elB * sheenBoost, blend);
          h =
            0.35 +
            domeProfile * depth * 0.58 +
            stitchWave * 0.075 * blend;
          rough = lerp(matSample.rough, 0.28 + (1 - stitchWave) * 0.32, blend);
          occ = Math.max(0.38, 0.92 - edgeRim * 0.35);
        } else {
          occ = Math.max(0.45, occ - soft * 0.4);
        }
      } else {
        // molded_3d_relief: Continuous organic bas-relief pressed into a carved mold (same material stretches smoothly over sculpture)
        const reliefCurve = Math.pow(Math.max(0, soft), 0.78);
        const ridgeHighlight = 0.92 + reliefCurve * 0.22;
        const valleyShade = 1 - edgeRim * 0.22;
        r = baseRgb[0] * matSample.shade * ridgeHighlight * valleyShade;
        g = baseRgb[1] * matSample.shade * ridgeHighlight * valleyShade;
        b = baseRgb[2] * matSample.shade * ridgeHighlight * valleyShade;
        h = 0.32 + reliefCurve * depth * 0.64 + (matSample.microH - 0.5) * 0.06;
        // High molded peaks get subtly burnished smoother
        rough = Math.max(0.22, matSample.rough - reliefCurve * 0.16);
        occ = Math.max(0.36, occ - edgeRim * 0.38);
      }

      aImg.data[p4] = Math.max(0, Math.min(255, r));
      aImg.data[p4 + 1] = Math.max(0, Math.min(255, g));
      aImg.data[p4 + 2] = Math.max(0, Math.min(255, b));
      aImg.data[p4 + 3] = 255;

      heightField[idx] = Math.max(0.02, Math.min(0.98, h));
      roughField[idx] = Math.max(0.08, Math.min(0.98, rough));
      aoField[idx] = Math.max(0.2, Math.min(1, occ));
    }
  }

  aCtx.putImageData(aImg, 0, 0);

  // Build Displacement, Sobel Normal, Roughness, and AO canvases
  const dField = document.createElement('canvas');
  const nField = document.createElement('canvas');
  const rField = document.createElement('canvas');
  const oField = document.createElement('canvas');
  dField.width = dField.height = fieldSize;
  nField.width = nField.height = fieldSize;
  rField.width = rField.height = fieldSize;
  oField.width = oField.height = fieldSize;

  const dCtx = dField.getContext('2d')!;
  const nCtx = nField.getContext('2d')!;
  const rCtx = rField.getContext('2d')!;
  const oCtx = oField.getContext('2d')!;

  const dImg = dCtx.createImageData(fieldSize, fieldSize);
  const nImg = nCtx.createImageData(fieldSize, fieldSize);
  const rImg = rCtx.createImageData(fieldSize, fieldSize);
  const oImg = oCtx.createImageData(fieldSize, fieldSize);

  const normalGain = mType === 'heat_pressed' || mType === 'cutout_recessed' ? 6.2 : 4.8;

  for (let y = 0; y < fieldSize; y++) {
    const ym1 = Math.max(0, y - 1);
    const yp1 = Math.min(fieldSize - 1, y + 1);
    for (let x = 0; x < fieldSize; x++) {
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(fieldSize - 1, x + 1);
      const idx = y * fieldSize + x;
      const p4 = idx * 4;

      const hv = Math.round(heightField[idx] * 255);
      dImg.data[p4] = dImg.data[p4 + 1] = dImg.data[p4 + 2] = hv;
      dImg.data[p4 + 3] = 255;

      const rv = Math.round(roughField[idx] * 255);
      rImg.data[p4] = rImg.data[p4 + 1] = rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;

      const ov = Math.round(aoField[idx] * 255);
      oImg.data[p4] = oImg.data[p4 + 1] = oImg.data[p4 + 2] = ov;
      oImg.data[p4 + 3] = 255;

      const tl = heightField[ym1 * fieldSize + xm1];
      const t = heightField[ym1 * fieldSize + x];
      const tr = heightField[ym1 * fieldSize + xp1];
      const l = heightField[y * fieldSize + xm1];
      const rV = heightField[y * fieldSize + xp1];
      const bl = heightField[yp1 * fieldSize + xm1];
      const bV = heightField[yp1 * fieldSize + x];
      const br = heightField[yp1 * fieldSize + xp1];

      const dx = (tr + 2 * rV + br - (tl + 2 * l + bl)) * normalGain;
      const dy = (bl + 2 * bV + br - (tl + 2 * t + tr)) * normalGain;
      const inv = 1 / Math.hypot(dx, dy, 1.0);

      nImg.data[p4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  oCtx.putImageData(oImg, 0, 0);

  const scaleTo = (src: HTMLCanvasElement) => {
    if (size === fieldSize) return src;
    const out = document.createElement('canvas');
    out.width = out.height = size;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, size, size);
    return out;
  };

  return {
    size,
    albedo: scaleTo(aField),
    displacement: scaleTo(dField),
    normal: scaleTo(nField),
    roughness: scaleTo(rField),
    ao: scaleTo(oField),
  };
}
