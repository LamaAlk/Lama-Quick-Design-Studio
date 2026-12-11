import {
  BezierPoint,
  BrushSettings,
  CloneStampSettings,
  CropRect,
  EffectLayer,
  EffectStackItem,
  EditorLayer,
  GradientConfig,
  LayerEffects,
  RasterLayer,
  SelectionBooleanMode,
  Transform3D,
} from '../types/editor';
import { clamp, hexToRgb } from './color';
import { getCalligraphyBrush, sampleRotationProfile } from './calligraphyVector';
import { applyAdvancedColorGradingToCanvas, hasAdvancedPixelEffects } from './colorFilters';

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = createCanvas(source.width, source.height);
  const ctx = copy.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, 0, 0);
  }
  return copy;
}

export function buildFilterString(effects: LayerEffects): string {
  const parts: string[] = [];
  if (effects.brightness !== 100) parts.push(`brightness(${effects.brightness}%)`);
  if (effects.contrast !== 100) parts.push(`contrast(${effects.contrast}%)`);
  if (effects.saturate !== 100) parts.push(`saturate(${effects.saturate}%)`);
  if (effects.hueRotate !== 0) parts.push(`hue-rotate(${effects.hueRotate}deg)`);
  if (effects.blur > 0) parts.push(`blur(${effects.blur}px)`);
  if (effects.invert > 0) parts.push(`invert(${effects.invert}%)`);
  if (effects.sepia > 0) parts.push(`sepia(${effects.sepia}%)`);
  if (effects.grayscale > 0) parts.push(`grayscale(${effects.grayscale}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function hasActiveEffects(effects: LayerEffects): boolean {
  return (
    effects.brightness !== 100 ||
    effects.contrast !== 100 ||
    effects.saturate !== 100 ||
    effects.hueRotate !== 0 ||
    effects.blur > 0 ||
    effects.invert > 0 ||
    effects.sepia > 0 ||
    effects.grayscale > 0 ||
    effects.tintAmount > 0 ||
    hasAdvancedPixelEffects(effects)
  );
}

/**
 * Combines a new binary shape mask (canvas where alpha > 0 means selected)
 * into an existing selection mask canvas using Replace / Add / Subtract / Intersect.
 */
export function combineSelectionMasks(
  currentMask: HTMLCanvasElement | null,
  incomingMask: HTMLCanvasElement,
  mode: SelectionBooleanMode,
  width: number,
  height: number
): HTMLCanvasElement {
  const out = createCanvas(width, height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  if (!currentMask || mode === 'replace') {
    ctx.drawImage(incomingMask, 0, 0);
    return out;
  }

  ctx.drawImage(currentMask, 0, 0);
  if (mode === 'add') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(incomingMask, 0, 0);
  } else if (mode === 'subtract') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(incomingMask, 0, 0);
  } else if (mode === 'intersect') {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(incomingMask, 0, 0);
  }
  ctx.globalCompositeOperation = 'source-over';
  return out;
}

export function isMaskNonEmpty(mask: HTMLCanvasElement | null): boolean {
  if (!mask) return false;
  const ctx = mask.getContext('2d');
  if (!ctx) return false;
  const data = ctx.getImageData(0, 0, mask.width, mask.height).data;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] > 10) return true;
  }
  // Fine fallback pass
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 10) return true;
  }
  return false;
}

export function invertMaskCanvas(mask: HTMLCanvasElement): HTMLCanvasElement {
  const out = createCanvas(mask.width, mask.height);
  const ctx = out.getContext('2d');
  const srcCtx = mask.getContext('2d');
  if (!ctx || !srcCtx) return out;

  const src = srcCtx.getImageData(0, 0, mask.width, mask.height);
  const dst = ctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < src.data.length; i += 4) {
    const a = 255 - src.data[i + 3];
    dst.data[i] = 255;
    dst.data[i + 1] = 255;
    dst.data[i + 2] = 255;
    dst.data[i + 3] = a;
  }
  ctx.putImageData(dst, 0, 0);
  return out;
}

export function createFullSelectionMask(width: number, height: number): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  return c;
}

export function createRectSelectionMask(
  width: number,
  height: number,
  x: number,
  y: number,
  w: number,
  h: number,
  cornerRadius = 0
): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    if (cornerRadius > 0) {
      const r = Math.min(cornerRadius, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, w, h);
    }
  }
  return c;
}

/**
 * Split-Line Selection (رسم خط فاصل يقسم الشكل):
 * Draws a dividing line p1 -> p2 where one entire side becomes selected and the opposite remains unselected.
 */
export function createSplitLineSelectionMask(
  width: number,
  height: number,
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ext = Math.max(width, height) * 4;

  const lx1 = p1.x - (dx / len) * ext;
  const ly1 = p1.y - (dy / len) * ext;
  const lx2 = p2.x + (dx / len) * ext;
  const ly2 = p2.y + (dy / len) * ext;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lx1, ly1);
  ctx.lineTo(lx2, ly2);
  ctx.lineTo(lx2 + nx * ext, ly2 + ny * ext);
  ctx.lineTo(lx1 + nx * ext, ly1 + ny * ext);
  ctx.closePath();
  ctx.fill();
  return c;
}

/**
 * Select Background (تحديد الخلفية):
 * Automatically detects outer/corner background pixels via multi-seed flood fill and returns a selection mask.
 */
export function createBackgroundSelectionMask(
  sourceCanvas: HTMLCanvasElement,
  tolerance = 36
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = createCanvas(w, h);
  const srcCtx = sourceCanvas.getContext('2d');
  const outCtx = out.getContext('2d');
  if (!srcCtx || !outCtx) return out;

  const data = srcCtx.getImageData(0, 0, w, h).data;
  const outImg = outCtx.createImageData(w, h);
  const outData = outImg.data;
  const visited = new Uint8Array(w * h);
  const maxDistSq = (tolerance * 2.35) ** 2;

  const seeds = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w / 2), 0],
    [Math.floor(w / 2), h - 1],
    [0, Math.floor(h / 2)],
    [w - 1, Math.floor(h / 2)],
  ];

  const stack = new Int32Array(w * h);
  for (const [sx, sy] of seeds) {
    const startPos = sy * w + sx;
    if (visited[startPos]) continue;
    const sIdx = startPos * 4;
    const tr = data[sIdx];
    const tg = data[sIdx + 1];
    const tb = data[sIdx + 2];
    const ta = data[sIdx + 3];

    let sp = 0;
    stack[sp++] = startPos;
    visited[startPos] = 1;

    while (sp > 0) {
      const pos = stack[--sp];
      const px = pos % w;
      const py = (pos - px) / w;
      const idx = pos * 4;

      const dr = data[idx] - tr;
      const dg = data[idx + 1] - tg;
      const db = data[idx + 2] - tb;
      const da = data[idx + 3] - ta;
      if (dr * dr + dg * dg + db * db + da * da * 0.5 > maxDistSq) continue;

      outData[idx] = 255;
      outData[idx + 1] = 255;
      outData[idx + 2] = 255;
      outData[idx + 3] = 255;

      if (px > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack[sp++] = pos - 1; }
      if (px < w - 1 && !visited[pos + 1]) { visited[pos + 1] = 1; stack[sp++] = pos + 1; }
      if (py > 0 && !visited[pos - w]) { visited[pos - w] = 1; stack[sp++] = pos - w; }
      if (py < h - 1 && !visited[pos + w]) { visited[pos + w] = 1; stack[sp++] = pos + w; }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return out;
}

/**
 * Separates the selected region into an independent canvas while removing it cleanly from the source.
 */
export function separateSelectionFromCanvas(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  offsetX = 0,
  offsetY = 0
): { detached: HTMLCanvasElement; remainder: HTMLCanvasElement } {
  const detached = applySelectionErase(source, mask, true, offsetX, offsetY);
  const remainder = applySelectionErase(source, mask, false, offsetX, offsetY);
  return { detached, remainder };
}

export function createEllipseSelectionMask(
  width: number,
  height: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx && rx > 0.5 && ry > 0.5) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function createPolygonSelectionMask(
  width: number,
  height: number,
  points: { x: number; y: number }[]
): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx && points.length >= 3) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

export function createBezierSelectionMask(
  width: number,
  height: number,
  points: BezierPoint[]
): HTMLCanvasElement {
  const c = createCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx && points.length >= 2) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      ctx.bezierCurveTo(prev.outX, prev.outY, curr.inX, curr.inY, curr.x, curr.y);
    }
    // Close back to first anchor using last out-handle and first in-handle
    const last = points[points.length - 1];
    const first = points[0];
    ctx.bezierCurveTo(last.outX, last.outY, first.inX, first.inY, first.x, first.y);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

/**
 * Magic Wand (Select by Color) using either contiguous flood-fill or global color matching.
 */
export function createMagicWandMask(
  sourceCanvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance: number,
  contiguous: boolean
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = createCanvas(w, h);
  const srcCtx = sourceCanvas.getContext('2d');
  const outCtx = out.getContext('2d');
  if (!srcCtx || !outCtx) return out;

  const sx = clamp(Math.floor(startX), 0, w - 1);
  const sy = clamp(Math.floor(startY), 0, h - 1);

  const imgData = srcCtx.getImageData(0, 0, w, h).data;
  const targetIdx = (sy * w + sx) * 4;
  const tr = imgData[targetIdx];
  const tg = imgData[targetIdx + 1];
  const tb = imgData[targetIdx + 2];
  const ta = imgData[targetIdx + 3];

  const maxDistSq = (tolerance * 2.2) ** 2;
  const outImg = outCtx.createImageData(w, h);
  const outData = outImg.data;

  const matches = (idx: number) => {
    const dr = imgData[idx] - tr;
    const dg = imgData[idx + 1] - tg;
    const db = imgData[idx + 2] - tb;
    const da = imgData[idx + 3] - ta;
    return dr * dr + dg * dg + db * db + da * da * 0.5 <= maxDistSq;
  };

  if (!contiguous) {
    for (let i = 0; i < imgData.length; i += 4) {
      if (matches(i)) {
        outData[i] = 255;
        outData[i + 1] = 255;
        outData[i + 2] = 255;
        outData[i + 3] = 255;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
    return out;
  }

  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  stack[sp++] = sy * w + sx;
  visited[sy * w + sx] = 1;

  while (sp > 0) {
    const pos = stack[--sp];
    const px = pos % w;
    const py = (pos - px) / w;
    const pIdx = pos * 4;

    outData[pIdx] = 255;
    outData[pIdx + 1] = 255;
    outData[pIdx + 2] = 255;
    outData[pIdx + 3] = 255;

    if (px > 0) {
      const n = pos - 1;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (px < w - 1) {
      const n = pos + 1;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (py > 0) {
      const n = pos - w;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (py < h - 1) {
      const n = pos + w;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return out;
}

/**
 * Generates an overlay canvas showing marching ants edge pixels with adjustable borderThickness
 * plus subtle tint for any arbitrary pixel selection mask.
 */
export function renderSelectionOverlay(
  overlayCtx: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  dashOffset: number,
  showRubyTint = false,
  borderThickness = 2
): void {
  const w = mask.width;
  const h = mask.height;
  const mCtx = mask.getContext('2d');
  if (!mCtx) return;

  const maskData = mCtx.getImageData(0, 0, w, h).data;
  const outImg = overlayCtx.createImageData(w, h);
  const out = outImg.data;
  const phase = Math.floor(dashOffset) % 8;
  const rad = clamp(Math.round(borderThickness), 1, 14);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const selected = maskData[idx + 3] > 127;
      if (!selected) continue;

      let isBorder = false;
      if (x < rad || x >= w - rad || y < rad || y >= h - rad) {
        isBorder = true;
      } else {
        // Check horizontal & vertical neighborhood within rad for crisp adjustable border thickness
        if (
          maskData[(y * w + (x - rad)) * 4 + 3] <= 127 ||
          maskData[(y * w + (x + rad)) * 4 + 3] <= 127 ||
          maskData[((y - rad) * w + x) * 4 + 3] <= 127 ||
          maskData[((y + rad) * w + x) * 4 + 3] <= 127
        ) {
          isBorder = true;
        } else if (rad > 1) {
          const d = Math.max(1, Math.round(rad * 0.72));
          if (
            maskData[((y - d) * w + (x - d)) * 4 + 3] <= 127 ||
            maskData[((y - d) * w + (x + d)) * 4 + 3] <= 127 ||
            maskData[((y + d) * w + (x - d)) * 4 + 3] <= 127 ||
            maskData[((y + d) * w + (x + d)) * 4 + 3] <= 127
          ) {
            isBorder = true;
          }
        }
      }

      if (isBorder) {
        const stripe = ((x + y + phase) % 10) < 5;
        out[idx] = stripe ? 255 : 22;
        out[idx + 1] = stripe ? 235 : 22;
        out[idx + 2] = stripe ? 185 : 28;
        out[idx + 3] = 248;
      } else if (showRubyTint) {
        out[idx] = 56;
        out[idx + 1] = 189;
        out[idx + 2] = 248;
        out[idx + 3] = 54;
      }
    }
  }

  overlayCtx.putImageData(outImg, 0, 0);
}

/**
 * Computes bounding box of non-transparent pixels in a canvas.
 */
export function getContentBounds(
  canvas: HTMLCanvasElement
): { x: number; y: number; width: number; height: number } | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Advanced Brush Engine:
 * Supports 5 presets (Soft Round, Hard Edge, Airbrush, Calligraphy, Scatter),
 * sizes down to 0.5px, stroke tapering, opacity, erase, and restore-from-original.
 */
export function drawBrushSegment(
  targetCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  settings: BrushSettings,
  colorHex: string,
  strokeProgress: number, // 0..1+ distance progress used for tapering
  mode: 'paint' | 'erase' | 'restore' | 'select-add' | 'select-sub',
  originalCanvas?: HTMLCanvasElement | null,
  selectionMask?: HTMLCanvasElement | null
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const dist = Math.hypot(x1 - x0, y1 - y0);
  const angle = Math.atan2(y1 - y0, x1 - x0);

  // Tapering factor: smoothly scales size down as stroke progresses when tapering > 0
  const taperRatio = settings.tapering / 100;
  const taperCurve = Math.max(0.12, 1 - taperRatio * Math.min(0.88, strokeProgress * 0.85));
  const effectiveSize = Math.max(0.5, settings.size * taperCurve);
  const radius = effectiveSize / 2;

  const step = Math.max(0.35, effectiveSize * (settings.preset === 'scatter' ? 0.55 : 0.18));
  const steps = Math.max(1, Math.ceil(dist / step));

  // If painting with a selection mask active (for paint/erase/restore), stamp on a temp canvas & clip
  const useSelectionClip =
    selectionMask && (mode === 'paint' || mode === 'erase' || mode === 'restore');

  let drawCtx: CanvasRenderingContext2D = ctx;
  let tempCanvas: HTMLCanvasElement | null = null;

  if (useSelectionClip && selectionMask) {
    tempCanvas = createCanvas(targetCanvas.width, targetCanvas.height);
    const tCtx = tempCanvas.getContext('2d');
    if (!tCtx) return;
    drawCtx = tCtx;
  }

  const rgb = hexToRgb(colorHex) || [255, 255, 255];
  const baseAlpha = clamp(settings.opacity, 1, 100) / 100;

  drawCtx.save();
  if (!useSelectionClip) {
    if (mode === 'erase' || mode === 'select-sub') {
      drawCtx.globalCompositeOperation = 'destination-out';
    } else {
      drawCtx.globalCompositeOperation = 'source-over';
    }
  }

  const fillColor =
    mode === 'select-add' || mode === 'select-sub'
      ? `rgba(255,255,255,${baseAlpha})`
      : mode === 'erase' || mode === 'restore'
      ? `rgba(255,255,255,${baseAlpha})`
      : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${baseAlpha})`;

  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;

    if (settings.preset === 'hard-edge') {
      drawCtx.fillStyle = fillColor;
      drawCtx.beginPath();
      drawCtx.arc(px, py, radius, 0, Math.PI * 2);
      drawCtx.fill();
    } else if (settings.preset === 'soft-round') {
      if (radius < 1) {
        drawCtx.fillStyle = fillColor;
        drawCtx.fillRect(px - radius, py - radius, effectiveSize, effectiveSize);
      } else {
        const grad = drawCtx.createRadialGradient(px, py, radius * 0.1, px, py, radius);
        const a = baseAlpha * 0.45;
        if (mode === 'paint') {
          grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`);
          grad.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a * 0.55})`);
          grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
        } else {
          grad.addColorStop(0, `rgba(255,255,255,${a})`);
          grad.addColorStop(0.55, `rgba(255,255,255,${a * 0.55})`);
          grad.addColorStop(1, `rgba(255,255,255,0)`);
        }
        drawCtx.fillStyle = grad;
        drawCtx.beginPath();
        drawCtx.arc(px, py, radius, 0, Math.PI * 2);
        drawCtx.fill();
      }
    } else if (settings.preset === 'airbrush') {
      const particles = Math.max(4, Math.round(effectiveSize * 0.85));
      drawCtx.fillStyle =
        mode === 'paint'
          ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${baseAlpha * 0.25})`
          : `rgba(255,255,255,${baseAlpha * 0.25})`;
      for (let p = 0; p < particles; p++) {
        // Gaussian-like spread
        const r = radius * Math.sqrt(Math.random()) * (0.4 + Math.random() * 0.65);
        const theta = Math.random() * Math.PI * 2;
        const dotSize = Math.max(0.5, Math.min(2.2, effectiveSize * 0.08));
        drawCtx.fillRect(px + Math.cos(theta) * r, py + Math.sin(theta) * r, dotSize, dotSize);
      }
    } else if (settings.preset === 'calligraphy') {
      const cal = getCalligraphyBrush(settings.calligraphyId);
      const baseNibDeg = cal ? cal.nibAngle : settings.nibAngle ?? -36;
      const aspect = cal ? cal.nibAspect : 0.24;
      const twistDeg = settings.rotationEnabled
        ? sampleRotationProfile(settings.rotationProfile, clamp(strokeProgress, 0, 1))
        : 0;
      const nibRad =
        ((baseNibDeg + twistDeg) * Math.PI) / 180 +
        (settings.rotationEnabled ? Math.sin(angle) * 0.08 : 0);
      const style = cal?.style ?? 'solid';

      if (style === 'shadow' && mode === 'paint') {
        drawCtx.save();
        drawCtx.translate(px + radius * 0.28, py + radius * 0.42);
        drawCtx.rotate(nibRad);
        drawCtx.fillStyle = `rgba(${Math.round(rgb[0] * 0.45)},${Math.round(
          rgb[1] * 0.45
        )},${Math.round(rgb[2] * 0.45)},${baseAlpha * 0.35})`;
        drawCtx.beginPath();
        drawCtx.ellipse(0, 0, Math.max(0.5, radius), Math.max(0.35, radius * aspect), 0, 0, Math.PI * 2);
        drawCtx.fill();
        drawCtx.restore();
      }

      drawCtx.save();
      drawCtx.translate(px, py);
      drawCtx.rotate(nibRad);
      if (style === 'twin') {
        drawCtx.fillStyle = fillColor;
        const edgeR = Math.max(0.45, radius * 0.14);
        drawCtx.beginPath();
        drawCtx.arc(-radius * 0.78, 0, edgeR, 0, Math.PI * 2);
        drawCtx.arc(radius * 0.78, 0, edgeR, 0, Math.PI * 2);
        drawCtx.fill();
      } else if (style === 'broken') {
        for (let b = -2; b <= 2; b++) {
          if (Math.sin((px + py) * 0.14 + b * 2.1) < -0.35) continue;
          drawCtx.fillStyle =
            mode === 'paint'
              ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${baseAlpha * (0.45 + ((b + 2) % 2) * 0.45)})`
              : fillColor;
          drawCtx.beginPath();
          drawCtx.ellipse(
            (b / 2.2) * radius * 0.75,
            0,
            Math.max(0.45, radius * 0.22),
            Math.max(0.3, radius * aspect * 0.7),
            0,
            0,
            Math.PI * 2
          );
          drawCtx.fill();
        }
      } else if (style === 'sharp') {
        drawCtx.fillStyle = fillColor;
        const rw = Math.max(0.6, radius);
        const rh = Math.max(0.35, radius * aspect);
        drawCtx.beginPath();
        drawCtx.moveTo(-rw, -rh * 0.8);
        drawCtx.lineTo(rw, -rh);
        drawCtx.lineTo(rw, rh * 0.8);
        drawCtx.lineTo(-rw, rh);
        drawCtx.closePath();
        drawCtx.fill();
      } else {
        drawCtx.fillStyle = fillColor;
        drawCtx.beginPath();
        drawCtx.ellipse(0, 0, Math.max(0.5, radius), Math.max(0.35, radius * aspect), 0, 0, Math.PI * 2);
        drawCtx.fill();
      }
      drawCtx.restore();
    } else if (settings.preset === 'scatter') {
      const dabs = 3;
      for (let d = 0; d < dabs; d++) {
        const spread = effectiveSize * 0.85;
        const ox = (Math.random() - 0.5) * spread * 2;
        const oy = (Math.random() - 0.5) * spread * 2;
        const dabR = Math.max(0.4, radius * (0.25 + Math.random() * 0.55));
        drawCtx.fillStyle =
          mode === 'paint'
            ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${baseAlpha * (0.4 + Math.random() * 0.6)})`
            : `rgba(255,255,255,${baseAlpha * (0.4 + Math.random() * 0.6)})`;
        drawCtx.beginPath();
        drawCtx.arc(px + ox, py + oy, dabR, 0, Math.PI * 2);
        drawCtx.fill();
      }
    }
  }

  drawCtx.restore();

  if (mode === 'restore' && originalCanvas) {
    // Restore brush: copy original pixels only where the brush dab landed (and inside selection if any)
    const stamp = tempCanvas ?? createCanvas(targetCanvas.width, targetCanvas.height);
    if (!tempCanvas) {
      // We drew white onto targetCanvas? Wait—for restore we should always draw mask on tempCanvas first!
    }
    const stampCtx = stamp.getContext('2d');
    if (stampCtx && useSelectionClip && selectionMask) {
      stampCtx.globalCompositeOperation = 'destination-in';
      stampCtx.drawImage(selectionMask, 0, 0);
    }
    if (stampCtx) {
      stampCtx.globalCompositeOperation = 'source-in';
      stampCtx.drawImage(originalCanvas, 0, 0);
      stampCtx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(stamp, 0, 0);
    return;
  }

  if (useSelectionClip && tempCanvas && selectionMask) {
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      tCtx.globalCompositeOperation = 'destination-in';
      tCtx.drawImage(selectionMask, 0, 0);
      tCtx.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    if (mode === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
    } else {
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(tempCanvas, 0, 0);
    ctx.restore();
  }
}

/**
 * Dedicated Restore Brush helper that safely stamps originalCanvas pixels back onto targetCanvas
 */
export function drawRestoreBrushSegment(
  targetCanvas: HTMLCanvasElement,
  originalCanvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  settings: BrushSettings,
  strokeProgress: number,
  selectionMask?: HTMLCanvasElement | null
): void {
  const stamp = createCanvas(targetCanvas.width, targetCanvas.height);
  drawBrushSegment(stamp, x0, y0, x1, y1, settings, '#ffffff', strokeProgress, 'select-add');
  const sCtx = stamp.getContext('2d');
  if (!sCtx) return;
  if (selectionMask) {
    sCtx.globalCompositeOperation = 'destination-in';
    sCtx.drawImage(selectionMask, 0, 0);
  }
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.drawImage(originalCanvas, 0, 0);
  sCtx.globalCompositeOperation = 'source-over';

  const tCtx = targetCanvas.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(stamp, 0, 0);
  }
}

/**
 * Erases inside or outside a selection mask on a raster canvas.
 */
export function applySelectionErase(
  source: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  eraseOutside: boolean,
  offsetX = 0,
  offsetY = 0
): HTMLCanvasElement {
  const out = cloneCanvas(source);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.save();
  ctx.globalCompositeOperation = eraseOutside ? 'destination-in' : 'destination-out';
  ctx.drawImage(mask, -offsetX, -offsetY);
  ctx.restore();
  return out;
}

/**
 * Background Removal Crop:
 * Samples all four corners (and outer edges) and flood-fills matching background pixels out
 * with smooth anti-aliased edge feathering.
 */
export function removeBackgroundFromCanvas(
  source: HTMLCanvasElement,
  tolerance = 38
): HTMLCanvasElement {
  const out = cloneCanvas(source);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  const w = out.width;
  const h = out.height;
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  // Sample 4 corners to find background colors
  const seeds = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w / 2), 0],
    [Math.floor(w / 2), h - 1],
  ];

  const visited = new Uint8Array(w * h);
  const maxDistSq = (tolerance * 2.3) ** 2;
  const softDistSq = ((tolerance + 16) * 2.3) ** 2;

  for (const [sx, sy] of seeds) {
    const startPos = sy * w + sx;
    if (visited[startPos]) continue;
    const sIdx = startPos * 4;
    if (data[sIdx + 3] < 10) continue;

    const tr = data[sIdx];
    const tg = data[sIdx + 1];
    const tb = data[sIdx + 2];

    const stack = new Int32Array(w * h);
    let sp = 0;
    stack[sp++] = startPos;
    visited[startPos] = 1;

    while (sp > 0) {
      const pos = stack[--sp];
      const px = pos % w;
      const py = (pos - px) / w;
      const idx = pos * 4;

      const dr = data[idx] - tr;
      const dg = data[idx + 1] - tg;
      const db = data[idx + 2] - tb;
      const distSq = dr * dr + dg * dg + db * db;

      if (distSq <= maxDistSq) {
        data[idx + 3] = 0;
      } else if (distSq <= softDistSq) {
        const factor = (distSq - maxDistSq) / (softDistSq - maxDistSq);
        data[idx + 3] = Math.round(data[idx + 3] * factor);
        continue;
      } else {
        continue;
      }

      if (px > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack[sp++] = pos - 1; }
      if (px < w - 1 && !visited[pos + 1]) { visited[pos + 1] = 1; stack[sp++] = pos + 1; }
      if (py > 0 && !visited[pos - w]) { visited[pos - w] = 1; stack[sp++] = pos - w; }
      if (py < h - 1 && !visited[pos + w]) { visited[pos + w] = 1; stack[sp++] = pos + w; }
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/**
 * Crop by Color: removes or isolates all pixels matching a target RGB within tolerance.
 */
export function cropByColorOnCanvas(
  source: HTMLCanvasElement,
  targetRgb: [number, number, number],
  tolerance: number,
  keepMatchedColor: boolean
): HTMLCanvasElement {
  const out = cloneCanvas(source);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const data = img.data;
  const maxDistSq = (tolerance * 2.4) ** 2;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const dr = data[i] - targetRgb[0];
    const dg = data[i + 1] - targetRgb[1];
    const db = data[i + 2] - targetRgb[2];
    const match = dr * dr + dg * dg + db * db <= maxDistSq;

    if (keepMatchedColor ? !match : match) {
      data[i + 3] = 0;
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

/**
 * Line Slice Mode (Ctrl + ArrowUp):
 * Splits a raster layer along an arbitrary drawn line (p1 -> p2) into two independent canvases!
 */
export function sliceCanvasByLine(
  source: HTMLCanvasElement,
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): { sideA: HTMLCanvasElement; sideB: HTMLCanvasElement; normal: { x: number; y: number } } {
  const w = source.width;
  const h = source.height;
  const sideA = createCanvas(w, h);
  const sideB = createCanvas(w, h);

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Extend line far outside canvas bounds and build two giant half-plane polygons
  const ext = Math.max(w, h) * 4;
  const lx1 = p1.x - (dx / len) * ext;
  const ly1 = p1.y - (dy / len) * ext;
  const lx2 = p2.x + (dx / len) * ext;
  const ly2 = p2.y + (dy / len) * ext;

  const ctxA = sideA.getContext('2d');
  if (ctxA) {
    ctxA.save();
    ctxA.beginPath();
    ctxA.moveTo(lx1, ly1);
    ctxA.lineTo(lx2, ly2);
    ctxA.lineTo(lx2 + nx * ext, ly2 + ny * ext);
    ctxA.lineTo(lx1 + nx * ext, ly1 + ny * ext);
    ctxA.closePath();
    ctxA.clip();
    ctxA.drawImage(source, 0, 0);
    ctxA.restore();
  }

  const ctxB = sideB.getContext('2d');
  if (ctxB) {
    ctxB.save();
    ctxB.beginPath();
    ctxB.moveTo(lx1, ly1);
    ctxB.lineTo(lx2, ly2);
    ctxB.lineTo(lx2 - nx * ext, ly2 - ny * ext);
    ctxB.lineTo(lx1 - nx * ext, ly1 - ny * ext);
    ctxB.closePath();
    ctxB.clip();
    ctxB.drawImage(source, 0, 0);
    ctxB.restore();
  }

  return { sideA, sideB, normal: { x: nx, y: ny } };
}

/**
 * Polygon Slice Mode (Ctrl + ArrowDown):
 * Separates the drawn polygon area into its own canvas and punches it cleanly out of the original canvas.
 */
export function sliceCanvasByPolygon(
  source: HTMLCanvasElement,
  points: { x: number; y: number }[]
): { inside: HTMLCanvasElement; remainder: HTMLCanvasElement } {
  const w = source.width;
  const h = source.height;
  const inside = createCanvas(w, h);
  const remainder = cloneCanvas(source);

  const mask = createPolygonSelectionMask(w, h, points);

  const inCtx = inside.getContext('2d');
  if (inCtx) {
    inCtx.drawImage(source, 0, 0);
    inCtx.globalCompositeOperation = 'destination-in';
    inCtx.drawImage(mask, 0, 0);
    inCtx.globalCompositeOperation = 'source-over';
  }

  const remCtx = remainder.getContext('2d');
  if (remCtx) {
    remCtx.globalCompositeOperation = 'destination-out';
    remCtx.drawImage(mask, 0, 0);
    remCtx.globalCompositeOperation = 'source-over';
  }

  return { inside, remainder };
}

/**
 * Crops a canvas to a CropRect.
 */
export function cropCanvasToRect(source: HTMLCanvasElement, rect: CropRect): HTMLCanvasElement {
  const cw = Math.max(16, Math.round(rect.width));
  const ch = Math.max(16, Math.round(rect.height));
  const out = createCanvas(cw, ch);
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, -rect.x, -rect.y);
  }
  return out;
}

/**
 * Renders an Effect Layer's mask shape onto a mask canvas (white = apply effect).
 */
export function renderEffectLayerMask(
  layer: EffectLayer,
  canvasWidth: number,
  canvasHeight: number
): HTMLCanvasElement {
  const maskCanvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = maskCanvas.getContext('2d');
  if (!ctx) return maskCanvas;

  const { mask } = layer;
  const mx = mask.x + layer.x;
  const my = mask.y + layer.y;
  const mw = Math.max(1, mask.width * layer.scaleX);
  const mh = Math.max(1, mask.height * layer.scaleY);

  ctx.save();
  if (mask.feather > 0) {
    ctx.filter = `blur(${mask.feather}px)`;
  }

  if (mask.shape === 'custom-selection' && mask.customMaskCanvas) {
    ctx.translate(layer.x, layer.y);
    ctx.scale(layer.scaleX, layer.scaleY);
    ctx.drawImage(mask.customMaskCanvas, 0, 0);
  } else if (mask.shape === 'rect') {
    ctx.fillStyle = '#ffffff';
    const radius = Math.max(0, Math.min(mask.borderRadius ?? 0, mw / 2, mh / 2));
    if (radius > 0) {
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, radius);
      ctx.fill();
    } else {
      ctx.fillRect(mx, my, mw, mh);
    }
  } else if (mask.shape === 'circle') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(mx + mw / 2, my + mh / 2, mw / 2, mh / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mask.shape === 'svg') {
    ctx.fillStyle = '#ffffff';
    ctx.translate(mx, my);
    ctx.scale(mw / 100, mh / 100);
    try {
      const path2d = new Path2D(mask.svgPath);
      ctx.fill(path2d);
    } catch {
      ctx.fillRect(0, 0, 100, 100);
    }
  }
  ctx.restore();

  if (mask.invertMask) {
    return invertMaskCanvas(maskCanvas);
  }
  return maskCanvas;
}

/**
 * Renders an exact alpha silhouette mask for any base layer (Raster shape or Effect shape)
 * so layers clipped to it (`clipToBelow: true`) never render a single pixel outside its shape.
 */
function renderLayerSilhouetteMask(
  layer: EditorLayer,
  width: number,
  height: number
): HTMLCanvasElement {
  if (layer.type === 'effect') {
    return renderEffectLayerMask(layer, width, height);
  }
  const maskCanvas = createCanvas(width, height);
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return maskCanvas;

  // Render the raster layer's geometry (with its own transform & optional layer mask)
  renderSingleRasterLayer(mCtx, { ...layer, opacity: 100, blendMode: 'source-over' }, width, height);
  // Convert non-transparent pixels to solid mask alpha preserving anti-aliased edges
  mCtx.save();
  mCtx.globalCompositeOperation = 'source-in';
  mCtx.fillStyle = '#ffffff';
  mCtx.fillRect(0, 0, width, height);
  mCtx.restore();
  return maskCanvas;
}

/**
 * Main Layer Compositor:
 * Renders bottom-to-top:
 *  - Raster layers with position/scale transforms, element-level effects, tint, layer masks, opacity & blendMode
 *  - Independent Effect Layers that dynamically read everything rendered underneath them (zero stored image copies!),
 *    apply their single effects + multi-effect stack (`effectStack`), and composite back through their mask shape
 *  - Clipping Mask Containers (`clipToBelow: true`) so both Raster Layers AND Effect Layers stay strictly inside
 *    the exact silhouette of the base Mask Layer directly beneath them!
 */
export function renderComposite(
  targetCanvas: HTMLCanvasElement,
  layers: EditorLayer[],
  width: number,
  height: number
): void {
  if (targetCanvas.width !== width || targetCanvas.height !== height) {
    targetCanvas.width = width;
    targetCanvas.height = height;
  }
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  let clipBaseLayer: EditorLayer | null = null;
  let clipBaseHidden = false;
  let cachedClipMask: HTMLCanvasElement | null = null;

  // layers array is stored top-to-bottom for UI (index 0 = top layer), so iterate bottom-to-top
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    const isClipped = Boolean(layer.clipToBelow);

    if (!isClipped) {
      // This layer becomes the potential base mask container for any `clipToBelow` layers immediately above it
      clipBaseLayer = layer;
      cachedClipMask = null;
      clipBaseHidden = !layer.visible || layer.opacity <= 0;
      if (clipBaseHidden) continue;

      if (layer.type === 'raster') {
        renderSingleRasterLayer(ctx, layer, width, height);
      } else if (layer.type === 'effect') {
        renderIndependentEffectLayer(ctx, targetCanvas, layer, width, height, null);
      }
    } else {
      if (!layer.visible || layer.opacity <= 0) continue;
      if (!clipBaseLayer || clipBaseHidden) continue;

      if (!cachedClipMask) {
        cachedClipMask = renderLayerSilhouetteMask(clipBaseLayer, width, height);
      }

      if (layer.type === 'raster') {
        const clippedBuf = createCanvas(width, height);
        const cbCtx = clippedBuf.getContext('2d');
        if (cbCtx) {
          renderSingleRasterLayer(
            cbCtx,
            { ...layer, opacity: 100, blendMode: 'source-over' },
            width,
            height
          );
          cbCtx.save();
          cbCtx.globalCompositeOperation = 'destination-in';
          cbCtx.drawImage(cachedClipMask, 0, 0);
          cbCtx.restore();

          ctx.save();
          ctx.globalAlpha = clamp(layer.opacity, 0, 100) / 100;
          ctx.globalCompositeOperation = layer.blendMode;
          ctx.drawImage(clippedBuf, 0, 0);
          ctx.restore();
        }
      } else if (layer.type === 'effect') {
        renderIndependentEffectLayer(ctx, targetCanvas, layer, width, height, cachedClipMask);
      }
    }
  }
}

export function hasActive3DTransform(t?: Transform3D): boolean {
  if (!t) return false;
  return (
    Math.abs(t.rotateX) > 0.01 ||
    Math.abs(t.rotateY) > 0.01 ||
    Math.abs(t.rotateZ) > 0.01 ||
    t.depthShadow > 0 ||
    t.sheen > 0
  );
}

/**
 * Renders a 2D canvas with true 3D perspective projection (Rx, Ry, Rz + Perspective)
 * around the tight bounding box center of its artwork, plus optional grounded 3D shadow and specular glass sheen.
 */
export function renderCanvasWith3DTransform(
  destCtx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  t3d: Transform3D,
  offsetX: number,
  offsetY: number,
  scaleX: number,
  scaleY: number
): void {
  const bounds = getContentBounds(source);
  if (!bounds || bounds.width < 2 || bounds.height < 2) return;

  const deg = Math.PI / 180;
  const rx = clamp(t3d.rotateX, -78, 78) * deg;
  const ry = clamp(t3d.rotateY, -78, 78) * deg;
  const rz = clamp(t3d.rotateZ, -180, 180) * deg;
  const persp = Math.max(260, t3d.perspective || 950);

  const cosX = Math.cos(rx), sinX = Math.sin(rx);
  const cosY = Math.cos(ry), sinY = Math.sin(ry);
  const cosZ = Math.cos(rz), sinZ = Math.sin(rz);

  const bx = bounds.x;
  const by = bounds.y;
  const bw = bounds.width;
  const bh = bounds.height;
  const cx = offsetX + (bx + bw / 2) * scaleX;
  const cy = offsetY + (by + bh / 2) * scaleY;

  const projectPoint = (u: number, v: number) => {
    const lx = (u - 0.5) * bw * scaleX;
    const ly = (v - 0.5) * bh * scaleY;

    // Rx
    const y1 = ly * cosX;
    const z1 = ly * sinX;
    // Ry
    const x2 = lx * cosY + z1 * sinY;
    const z2 = -lx * sinY + z1 * cosY;
    // Rz
    const x3 = x2 * cosZ - y1 * sinZ;
    const y3 = x2 * sinZ + y1 * cosZ;

    const factor = persp / Math.max(110, persp - z2);
    return {
      x: cx + x3 * factor,
      y: cy + y3 * factor,
      su: bx + u * bw,
      sv: by + v * bh,
    };
  };

  // Build N x N projected mesh grid
  const N = Math.abs(t3d.rotateX) < 0.01 && Math.abs(t3d.rotateY) < 0.01 ? 2 : 10;
  const grid: { x: number; y: number; su: number; sv: number }[][] = [];
  for (let row = 0; row <= N; row++) {
    const rowPts: { x: number; y: number; su: number; sv: number }[] = [];
    const v = row / N;
    for (let col = 0; col <= N; col++) {
      rowPts.push(projectPoint(col / N, v));
    }
    grid.push(rowPts);
  }

  // Render projected mesh onto an offscreen buffer so depthShadow & specular sheen apply cleanly
  const outW = destCtx.canvas.width;
  const outH = destCtx.canvas.height;
  const meshBuf = createCanvas(outW, outH);
  const mCtx = meshBuf.getContext('2d');
  if (!mCtx) return;

  const drawTexturedTriangle = (
    p0: { x: number; y: number; su: number; sv: number },
    p1: { x: number; y: number; su: number; sv: number },
    p2: { x: number; y: number; su: number; sv: number }
  ) => {
    const du1 = p1.su - p0.su;
    const dv1 = p1.sv - p0.sv;
    const du2 = p2.su - p0.su;
    const dv2 = p2.sv - p0.sv;
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-6) return;

    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p0.x;
    const dy2 = p2.y - p0.y;

    const a = (dx1 * dv2 - dx2 * dv1) / det;
    const b = (dy1 * dv2 - dy2 * dv1) / det;
    const c = (dx2 * du1 - dx1 * du2) / det;
    const d = (dy2 * du1 - dy1 * du2) / det;
    const e = p0.x - a * p0.su - c * p0.sv;
    const f = p0.y - b * p0.su - d * p0.sv;

    // Slightly expand clip triangle by 0.65px from centroid to eliminate anti-alias hairlines
    const mcx = (p0.x + p1.x + p2.x) / 3;
    const mcy = (p0.y + p1.y + p2.y) / 3;
    const expand = (px: number, py: number) => {
      const vx = px - mcx;
      const vy = py - mcy;
      const vl = Math.hypot(vx, vy) || 1;
      return [px + (vx / vl) * 0.65, py + (vy / vl) * 0.65];
    };
    const [e0x, e0y] = expand(p0.x, p0.y);
    const [e1x, e1y] = expand(p1.x, p1.y);
    const [e2x, e2y] = expand(p2.x, p2.y);

    mCtx.save();
    mCtx.beginPath();
    mCtx.moveTo(e0x, e0y);
    mCtx.lineTo(e1x, e1y);
    mCtx.lineTo(e2x, e2y);
    mCtx.closePath();
    mCtx.clip();
    mCtx.transform(a, b, c, d, e, f);
    mCtx.drawImage(source, 0, 0);
    mCtx.restore();
  };

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const tl = grid[r][c];
      const tr = grid[r][c + 1];
      const br = grid[r + 1][c + 1];
      const bl = grid[r + 1][c];
      drawTexturedTriangle(tl, tr, br);
      drawTexturedTriangle(tl, br, bl);
    }
  }

  // Dynamic 3D Specular Glass Sheen that glides across the surface as rotateX/rotateY change!
  if (t3d.sheen > 0) {
    const sheenShift = (t3d.rotateY / 75) * bw * 0.55;
    const sheenYShift = (t3d.rotateX / 75) * bh * 0.35;
    const g = mCtx.createLinearGradient(
      cx - bw * 0.65 + sheenShift,
      cy - bh * 0.65 + sheenYShift,
      cx + bw * 0.65 + sheenShift,
      cy + bh * 0.45 + sheenYShift
    );
    const sAlpha = (clamp(t3d.sheen, 0, 100) / 100) * 0.42;
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.36, `rgba(255,255,255,${(sAlpha * 0.18).toFixed(3)})`);
    g.addColorStop(0.49, `rgba(255,255,255,${sAlpha.toFixed(3)})`);
    g.addColorStop(0.56, `rgba(255,255,255,${(sAlpha * 0.25).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.save();
    mCtx.globalCompositeOperation = 'source-atop';
    mCtx.fillStyle = g;
    mCtx.fillRect(0, 0, outW, outH);
    mCtx.restore();
  }

  // Optional grounded 3D Depth Shadow
  destCtx.save();
  if (t3d.depthShadow > 0) {
    const shBlur = Math.max(4, t3d.depthShadow * 0.9);
    const shOffX = Math.round(-t3d.rotateY * 0.32);
    const shOffY = Math.round(t3d.depthShadow * 0.55 + Math.abs(t3d.rotateX) * 0.2);
    destCtx.shadowColor = 'rgba(24, 22, 54, 0.24)';
    destCtx.shadowBlur = shBlur;
    destCtx.shadowOffsetX = shOffX;
    destCtx.shadowOffsetY = shOffY;
  }
  destCtx.drawImage(meshBuf, 0, 0);
  destCtx.restore();
}

function renderSingleRasterLayer(
  destCtx: CanvasRenderingContext2D,
  layer: RasterLayer,
  width: number,
  height: number
): void {
  const is3D = hasActive3DTransform(layer.transform3d);

  // Build element-local processed canvas (effects + tint + mask) before 2D or 3D placement
  const temp = createCanvas(width, height);
  const tCtx = temp.getContext('2d');
  if (!tCtx) return;

  const filterStr = buildFilterString(layer.effects);

  if (is3D && layer.transform3d) {
    // Prepare local layer canvas with effects/tint/mask in local coords, then project in true 3D!
    const localBuf = createCanvas(layer.canvas.width, layer.canvas.height);
    const lCtx = localBuf.getContext('2d');
    if (lCtx) {
      lCtx.save();
      if (filterStr !== 'none') lCtx.filter = filterStr;
      lCtx.drawImage(layer.canvas, 0, 0);
      lCtx.restore();

      if (hasAdvancedPixelEffects(layer.effects)) {
        applyAdvancedColorGradingToCanvas(localBuf, layer.effects);
      }

      if (layer.effects.tintAmount > 0) {
        lCtx.save();
        lCtx.globalCompositeOperation = 'source-atop';
        lCtx.globalAlpha = clamp(layer.effects.tintAmount, 0, 100) / 100;
        lCtx.fillStyle = layer.effects.tintColor;
        lCtx.fillRect(0, 0, localBuf.width, localBuf.height);
        lCtx.restore();
      }

      if (layer.maskCanvas && layer.maskEnabled) {
        const effectiveMask = layer.maskInverted
          ? invertMaskCanvas(layer.maskCanvas)
          : layer.maskCanvas;
        lCtx.save();
        lCtx.globalCompositeOperation = 'destination-in';
        lCtx.drawImage(effectiveMask, 0, 0);
        lCtx.restore();
      }

      renderCanvasWith3DTransform(
        tCtx,
        localBuf,
        layer.transform3d,
        layer.x,
        layer.y,
        layer.scaleX,
        layer.scaleY
      );
    }
  } else {
    tCtx.save();
    if (filterStr !== 'none') {
      tCtx.filter = filterStr;
    }
    tCtx.translate(layer.x, layer.y);
    tCtx.scale(layer.scaleX, layer.scaleY);
    tCtx.drawImage(layer.canvas, 0, 0);
    tCtx.restore();

    if (hasAdvancedPixelEffects(layer.effects)) {
      applyAdvancedColorGradingToCanvas(temp, layer.effects);
    }

    // Optional element-level color tint
    if (layer.effects.tintAmount > 0) {
      tCtx.save();
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.globalAlpha = clamp(layer.effects.tintAmount, 0, 100) / 100;
      tCtx.fillStyle = layer.effects.tintColor;
      tCtx.fillRect(0, 0, width, height);
      tCtx.restore();
    }

    // Apply non-destructive layer mask if present & enabled
    if (layer.maskCanvas && layer.maskEnabled) {
      const effectiveMask = layer.maskInverted
        ? invertMaskCanvas(layer.maskCanvas)
        : layer.maskCanvas;
      tCtx.save();
      tCtx.globalCompositeOperation = 'destination-in';
      tCtx.translate(layer.x, layer.y);
      tCtx.scale(layer.scaleX, layer.scaleY);
      tCtx.drawImage(effectiveMask, 0, 0);
      tCtx.restore();
    }
  }

  destCtx.save();
  destCtx.globalAlpha = clamp(layer.opacity, 0, 100) / 100;
  destCtx.globalCompositeOperation = layer.blendMode;
  destCtx.drawImage(temp, 0, 0);
  destCtx.restore();
}

function applyEffectStackItem(
  target: HTMLCanvasElement,
  item: EffectStackItem,
  width: number,
  height: number
): void {
  const ctx = target.getContext('2d');
  if (!ctx || !item.enabled) return;

  const snap = cloneCanvas(target);
  const strength = item.intensity;

  if (item.kind === 'blur') {
    const px = clamp((strength / 100) * 32, 0, 36);
    if (px <= 0.1) return;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `blur(${px.toFixed(1)}px)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'frosted-glass') {
    const px = 4 + (clamp(strength, 0, 100) / 100) * 22;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `blur(${px.toFixed(1)}px) saturate(135%) brightness(106%)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
    // Subtle translucent frosted glass veil
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.08 + (clamp(strength, 0, 100) / 100) * 0.22;
    ctx.fillStyle = item.color || '#e0f2fe';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (item.kind === 'glow') {
    const blurPx = 8 + (clamp(strength, 0, 100) / 100) * 22;
    const bloom = createCanvas(width, height);
    const bCtx = bloom.getContext('2d');
    if (bCtx) {
      bCtx.filter = `blur(${blurPx.toFixed(1)}px) brightness(${115 + Math.round(strength * 0.5)}%) saturate(150%)`;
      bCtx.drawImage(snap, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = clamp(strength, 0, 100) / 115;
      ctx.drawImage(bloom, 0, 0);
      ctx.restore();
    }
  } else if (item.kind === 'hue-shift') {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `hue-rotate(${Math.round(strength)}deg)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'contrast-punch') {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `contrast(${100 + Math.round(strength * 0.9)}%) saturate(${100 + Math.round(strength * 0.45)}%)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'invert') {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `invert(${clamp(Math.round(strength), 0, 100)}%)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'grayscale') {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `grayscale(${clamp(Math.round(strength), 0, 100)}%)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'sepia') {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.filter = `sepia(${clamp(Math.round(strength), 0, 100)}%)`;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
  } else if (item.kind === 'tint') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = clamp(strength, 0, 100) / 140;
    ctx.fillStyle = item.color || '#38bdf8';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function renderIndependentEffectLayer(
  destCtx: CanvasRenderingContext2D,
  compositeSoFar: HTMLCanvasElement,
  layer: EffectLayer,
  width: number,
  height: number,
  clipMaskBelow: HTMLCanvasElement | null
): void {
  // 1. Live non-destructive capture of EVERYTHING rendered underneath this layer (zero stored image copy!)
  const filtered = createCanvas(width, height);
  const fCtx = filtered.getContext('2d');
  if (!fCtx) return;

  const filterStr = buildFilterString(layer.effects);
  fCtx.save();
  if (filterStr !== 'none') {
    fCtx.filter = filterStr;
  }
  fCtx.drawImage(compositeSoFar, 0, 0);
  fCtx.restore();

  if (hasAdvancedPixelEffects(layer.effects)) {
    applyAdvancedColorGradingToCanvas(filtered, layer.effects);
  }

  if (layer.effects.tintAmount > 0) {
    fCtx.save();
    fCtx.globalCompositeOperation = 'source-atop';
    fCtx.globalAlpha = clamp(layer.effects.tintAmount, 0, 100) / 100;
    fCtx.fillStyle = layer.effects.tintColor;
    fCtx.fillRect(0, 0, width, height);
    fCtx.restore();
  }

  // 1b. Apply multi-effect stack items in sequence on the live backdrop!
  let hasFrostedGlass = false;
  if (layer.effectStack && layer.effectStack.length > 0) {
    for (const item of layer.effectStack) {
      if (!item.enabled) continue;
      if (item.kind === 'frosted-glass') hasFrostedGlass = true;
      applyEffectStackItem(filtered, item, width, height);
    }
  }

  // 2. Render customizable mask shape (Rectangle, Circle, SVG path, or Custom Cropped Selection)
  const maskCanvas = renderEffectLayerMask(layer, width, height);

  // If this Effect Layer is clipped inside a Mask Layer below (`clipToBelow: true`), intersect both masks!
  if (clipMaskBelow) {
    const mCtx = maskCanvas.getContext('2d');
    if (mCtx) {
      mCtx.save();
      mCtx.globalCompositeOperation = 'destination-in';
      mCtx.drawImage(clipMaskBelow, 0, 0);
      mCtx.restore();
    }
  }

  // 3. Clip filtered pixels strictly inside the mask shape
  fCtx.save();
  fCtx.globalCompositeOperation = 'destination-in';
  fCtx.drawImage(maskCanvas, 0, 0);
  fCtx.restore();

  // 4. Composite masked effect result over canvas with blend mode & opacity
  destCtx.save();
  if (layer.blendMode === 'source-over' && layer.opacity === 100) {
    destCtx.globalCompositeOperation = 'destination-out';
    destCtx.drawImage(maskCanvas, 0, 0);
    destCtx.globalCompositeOperation = 'source-over';
    destCtx.drawImage(filtered, 0, 0);
  } else {
    destCtx.globalAlpha = clamp(layer.opacity, 0, 100) / 100;
    destCtx.globalCompositeOperation = layer.blendMode;
    destCtx.drawImage(filtered, 0, 0);
  }

  // Optional delicate optical glass edge shimmer for frosted-glass lenses (clipped inside clipMaskBelow if active)
  if (hasFrostedGlass && !layer.mask.invertMask && layer.mask.shape !== 'custom-selection') {
    const { mask } = layer;
    const mx = mask.x + layer.x;
    const my = mask.y + layer.y;
    const mw = Math.max(1, mask.width * layer.scaleX);
    const mh = Math.max(1, mask.height * layer.scaleY);
    destCtx.globalCompositeOperation = 'source-over';
    destCtx.globalAlpha = 0.55 * (clamp(layer.opacity, 0, 100) / 100);
    destCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    destCtx.lineWidth = 1.6;
    if (mask.shape === 'circle') {
      destCtx.beginPath();
      destCtx.ellipse(mx + mw / 2, my + mh / 2, mw / 2 - 1, mh / 2 - 1, 0, 0, Math.PI * 2);
      destCtx.stroke();
    } else if (mask.shape === 'rect') {
      const r = Math.max(0, Math.min(mask.borderRadius ?? 0, mw / 2, mh / 2));
      destCtx.beginPath();
      destCtx.roundRect(mx + 0.8, my + 0.8, Math.max(1, mw - 1.6), Math.max(1, mh - 1.6), r);
      destCtx.stroke();
    } else if (mask.shape === 'svg') {
      destCtx.save();
      destCtx.translate(mx, my);
      destCtx.scale(mw / 100, mh / 100);
      destCtx.lineWidth = 1.8 / Math.max(0.4, Math.min(mw, mh) / 100);
      try {
        destCtx.stroke(new Path2D(mask.svgPath));
      } catch {
        // ignore invalid custom SVG path
      }
      destCtx.restore();
    }
  }
  destCtx.restore();
}

function interpolateStopsColor(
  stops: { color: string; offset: number; spread?: number }[],
  t: number
): [number, number, number] {
  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  if (sorted.length === 0) return [56, 189, 248];
  const clamped = clamp(t, 0, 1);
  if (clamped <= sorted[0].offset) return hexToRgb(sorted[0].color) || [56, 189, 248];
  if (clamped >= sorted[sorted.length - 1].offset) {
    return hexToRgb(sorted[sorted.length - 1].color) || [244, 114, 182];
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (clamped >= a.offset && clamped <= b.offset) {
      const span = Math.max(0.0001, b.offset - a.offset);
      const localT = (clamped - a.offset) / span;
      const sa = clamp(a.spread ?? 1, 0.15, 3);
      const sb = clamp(b.spread ?? 1, 0.15, 3);
      const weightedT = (sb * localT) / Math.max(0.0001, sa * (1 - localT) + sb * localT);
      const rgbA = hexToRgb(a.color) || [0, 0, 0];
      const rgbB = hexToRgb(b.color) || [255, 255, 255];
      return [
        Math.round(rgbA[0] + (rgbB[0] - rgbA[0]) * weightedT),
        Math.round(rgbA[1] + (rgbB[1] - rgbA[1]) * weightedT),
        Math.round(rgbA[2] + (rgbB[2] - rgbA[2]) * weightedT),
      ];
    }
  }
  return hexToRgb(sorted[0].color) || [56, 189, 248];
}

function addSpreadColorStops(
  grad: CanvasGradient,
  sortedStops: { color: string; offset: number; spread?: number }[]
): void {
  if (sortedStops.length === 0) return;
  const hasCustomSpread = sortedStops.some(
    (s) => s.spread !== undefined && Math.abs(s.spread - 1) > 0.02
  );
  if (!hasCustomSpread || sortedStops.length < 2) {
    for (const s of sortedStops) grad.addColorStop(clamp(s.offset, 0, 1), s.color);
    return;
  }

  for (let i = 0; i < sortedStops.length - 1; i++) {
    const a = sortedStops[i];
    const b = sortedStops[i + 1];
    const t0 = clamp(a.offset, 0, 1);
    const t1 = clamp(b.offset, 0, 1);
    const rgbA = hexToRgb(a.color) || [0, 0, 0];
    const rgbB = hexToRgb(b.color) || [255, 255, 255];
    const sa = clamp(a.spread ?? 1, 0.15, 3);
    const sb = clamp(b.spread ?? 1, 0.15, 3);
    const subSteps = 8;
    for (let k = 0; k < subSteps; k++) {
      const u = k / subSteps;
      const off = clamp(t0 + (t1 - t0) * u, 0, 1);
      const mix = (sb * u) / Math.max(0.0001, sa * (1 - u) + sb * u);
      const r = Math.round(rgbA[0] + (rgbB[0] - rgbA[0]) * mix);
      const g = Math.round(rgbA[1] + (rgbB[1] - rgbA[1]) * mix);
      const bl = Math.round(rgbA[2] + (rgbB[2] - rgbA[2]) * mix);
      grad.addColorStop(off, `rgb(${r},${g},${bl})`);
    }
  }
  const last = sortedStops[sortedStops.length - 1];
  grad.addColorStop(clamp(last.offset, 0, 1), last.color);
}

/**
 * Renders all 6 Gradient Modes onto a Canvas 2D Context:
 * 1. linear (خطي)
 * 2. radial (شعاعي)
 * 3. path (مساري — swept angular/conic path gradient)
 * 4. point (نقطي — 2D multi-point inverse-distance color mesh)
 * 5. point-path (نقطي مساري — stippled dotted gradient field along path)
 * 6. point-path-directional (نقطي مساري اتجاهي — directional oriented dash/dot vector flow)
 */
export function renderGradientToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: GradientConfig
): void {
  const sx = config.startX * width;
  const sy = config.startY * height;
  const ex = config.endX * width;
  const ey = config.endY * height;
  const sortedStops = [...config.stops].sort((a, b) => a.offset - b.offset);
  const spreadFactor = 0.4 + (config.intensity / 100) * 1.1;

  ctx.save();
  ctx.globalAlpha = clamp(config.opacity, 1, 100) / 100;

  if (config.mode === 'linear') {
    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    addSpreadColorStops(grad, sortedStops);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (config.mode === 'radial') {
    const radius = Math.max(12, Math.hypot(ex - sx, ey - sy) * spreadFactor);
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    addSpreadColorStops(grad, sortedStops);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (config.mode === 'path') {
    const cx = (sx + ex) / 2;
    const cy = (sy + ey) / 2;
    const angle = Math.atan2(ey - sy, ex - sx);
    if (typeof ctx.createConicGradient === 'function') {
      const grad = ctx.createConicGradient(angle, cx, cy);
      addSpreadColorStops(grad, sortedStops);
      if (sortedStops.length > 0) grad.addColorStop(1, sortedStops[0].color);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else {
      const grad = ctx.createLinearGradient(sx, sy, ex, ey);
      addSpreadColorStops(grad, sortedStops);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (config.mode === 'point') {
    const meshW = Math.min(180, Math.max(48, Math.round(width / 3)));
    const meshH = Math.min(140, Math.max(36, Math.round(height / 3)));
    const tmp = createCanvas(meshW, meshH);
    const tCtx = tmp.getContext('2d');
    if (tCtx) {
      const img = tCtx.createImageData(meshW, meshH);
      const data = img.data;
      const pts = sortedStops.map((s) => {
        const sp = clamp(s.spread ?? 1, 0.15, 3);
        return {
          x: s.x * meshW,
          y: s.y * meshH,
          invSpread: 1 / sp,
          gain: Math.pow(sp, 1.35),
          rgb: hexToRgb(s.color) || [56, 189, 248],
        };
      });
      const power = 1.4 + (1 - config.intensity / 100) * 2.2;

      for (let py = 0; py < meshH; py++) {
        for (let px = 0; px < meshW; px++) {
          let wSum = 0;
          let rAcc = 0;
          let gAcc = 0;
          let bAcc = 0;
          for (const pt of pts) {
            const dx = (px - pt.x) * pt.invSpread;
            const dy = (py - pt.y) * pt.invSpread;
            const d2 = dx * dx + dy * dy + 10;
            const w = pt.gain / Math.pow(d2, power * 0.5);
            wSum += w;
            rAcc += pt.rgb[0] * w;
            gAcc += pt.rgb[1] * w;
            bAcc += pt.rgb[2] * w;
          }
          const idx = (py * meshW + px) * 4;
          data[idx] = Math.round(rAcc / wSum);
          data[idx + 1] = Math.round(gAcc / wSum);
          data[idx + 2] = Math.round(bAcc / wSum);
          data[idx + 3] = 255;
        }
      }
      tCtx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tmp, 0, 0, width, height);
    }
  } else if (config.mode === 'point-path') {
    const baseGrad = ctx.createLinearGradient(sx, sy, ex, ey);
    addSpreadColorStops(baseGrad, sortedStops);
    ctx.save();
    ctx.globalAlpha *= 0.22;
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const dx = ex - sx;
    const dy = ey - sy;
    const lenSq = Math.max(1, dx * dx + dy * dy);
    const spacing = Math.max(
      5,
      Math.round(Math.min(width, height) * (0.045 - (config.intensity / 100) * 0.024))
    );

    for (let gy = spacing * 0.5; gy < height; gy += spacing) {
      for (let gx = spacing * 0.5; gx < width; gx += spacing) {
        const proj = clamp(((gx - sx) * dx + (gy - sy) * dy) / lenSq, 0, 1);
        const [r, g, b] = interpolateStopsColor(sortedStops, proj);
        const dotR = Math.max(0.8, spacing * 0.44 * (1 - proj * 0.65));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (config.mode === 'point-path-directional') {
    const baseGrad = ctx.createLinearGradient(sx, sy, ex, ey);
    addSpreadColorStops(baseGrad, sortedStops);
    ctx.save();
    ctx.globalAlpha *= 0.28;
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const dx = ex - sx;
    const dy = ey - sy;
    const lenSq = Math.max(1, dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const spacing = Math.max(
      6,
      Math.round(Math.min(width, height) * (0.055 - (config.intensity / 100) * 0.028))
    );

    for (let gy = spacing * 0.5; gy < height; gy += spacing) {
      for (let gx = spacing * 0.5; gx < width; gx += spacing) {
        const proj = clamp(((gx - sx) * dx + (gy - sy) * dy) / lenSq, 0, 1);
        const [r, g, b] = interpolateStopsColor(sortedStops, proj);
        const len = spacing * (0.3 + (1 - proj) * 0.58);
        const thick = Math.max(1.2, spacing * 0.24 * (1 - proj * 0.55));
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(angle);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.roundRect(-len / 2, -thick / 2, len, thick, thick / 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Applies a GradientConfig onto a raster canvas (clipped to optional selectionMask).
 */
export function applyGradientToCanvas(
  target: HTMLCanvasElement,
  config: GradientConfig,
  selectionMask?: HTMLCanvasElement | null,
  layerX = 0,
  layerY = 0
): HTMLCanvasElement {
  const out = cloneCanvas(target);
  const gradCanvas = createCanvas(target.width, target.height);
  const gCtx = gradCanvas.getContext('2d');
  if (!gCtx) return out;

  renderGradientToCanvas(gCtx, target.width, target.height, config);

  if (selectionMask) {
    gCtx.save();
    gCtx.globalCompositeOperation = 'destination-in';
    gCtx.drawImage(selectionMask, -layerX, -layerY);
    gCtx.restore();
  }

  const outCtx = out.getContext('2d');
  if (outCtx) {
    outCtx.drawImage(gradCanvas, 0, 0);
  }
  return out;
}

/**
 * Smart Content-Aware Healing / Hide Brush (فرشة الإخفاء الذكي):
 * Samples surrounding annular background pixels around each dab and smoothly inpaints
 * the brushed region with directional boundary interpolation + soft feathered falloff so
 * unwanted elements/marks blend into the surrounding background cleanly.
 */
export function drawHealingBrushSegment(
  targetCanvas: HTMLCanvasElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
  brush: BrushSettings,
  selectionMask?: HTMLCanvasElement | null,
  layerX = 0,
  layerY = 0
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const radius = Math.max(4, brush.size / 2);
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const step = Math.max(2, radius * 0.42);
  const steps = Math.max(1, Math.ceil(dist / step));
  const opacity = clamp(brush.opacity, 1, 100) / 100;

  let selData: Uint8ClampedArray | null = null;
  let selW = 0;
  let selH = 0;
  if (selectionMask) {
    const sCtx = selectionMask.getContext('2d');
    if (sCtx) {
      selData = sCtx.getImageData(0, 0, selectionMask.width, selectionMask.height).data;
      selW = selectionMask.width;
      selH = selectionMask.height;
    }
  }

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 1 : s / steps;
    const cx = from.x + (to.x - from.x) * t;
    const cy = from.y + (to.y - from.y) * t;

    const sampleR = Math.ceil(radius * 1.65);
    const rx0 = Math.max(0, Math.floor(cx - sampleR));
    const ry0 = Math.max(0, Math.floor(cy - sampleR));
    const rx1 = Math.min(w - 1, Math.ceil(cx + sampleR));
    const ry1 = Math.min(h - 1, Math.ceil(cy + sampleR));
    const rw = rx1 - rx0 + 1;
    const rh = ry1 - ry0 + 1;
    if (rw < 3 || rh < 3) continue;

    const img = ctx.getImageData(rx0, ry0, rw, rh);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;

    // Sample 16 surrounding ring anchor colors around the brush edge
    const ringCount = 16;
    const ringSamples: { x: number; y: number; r: number; g: number; b: number; a: number }[] = [];
    for (let k = 0; k < ringCount; k++) {
      const ang = (k / ringCount) * Math.PI * 2;
      const sx = clamp(Math.round(cx + Math.cos(ang) * radius * 1.38) - rx0, 0, rw - 1);
      const sy = clamp(Math.round(cy + Math.sin(ang) * radius * 1.38) - ry0, 0, rh - 1);
      const idx = (sy * rw + sx) * 4;
      ringSamples.push({
        x: sx + rx0,
        y: sy + ry0,
        r: src[idx],
        g: src[idx + 1],
        b: src[idx + 2],
        a: src[idx + 3],
      });
    }

    const rSq = radius * radius;
    for (let ly = 0; ly < rh; ly++) {
      const py = ly + ry0;
      const dy = py - cy;
      for (let lx = 0; lx < rw; lx++) {
        const px = lx + rx0;
        const dx = px - cx;
        const dSq = dx * dx + dy * dy;
        if (dSq > rSq) continue;

        if (selData) {
          const mx = Math.round(px + layerX);
          const my = Math.round(py + layerY);
          if (mx < 0 || my < 0 || mx >= selW || my >= selH || selData[(my * selW + mx) * 4 + 3] < 10) {
            continue;
          }
        }

        // Inverse-distance weighted directional blend from the outer ring preserves smooth gradients!
        let sumW = 0;
        let ar = 0;
        let ag = 0;
        let ab = 0;
        let aa = 0;
        for (let k = 0; k < ringCount; k++) {
          const rs = ringSamples[k];
          const wgt = 1 / Math.max(4, (px - rs.x) * (px - rs.x) + (py - rs.y) * (py - rs.y));
          sumW += wgt;
          ar += rs.r * wgt;
          ag += rs.g * wgt;
          ab += rs.b * wgt;
          aa += rs.a * wgt;
        }
        if (sumW <= 0) continue;

        const normDist = Math.sqrt(dSq) / radius;
        const falloff = Math.pow(1 - normDist, 1.15) * opacity;
        const idx = (ly * rw + lx) * 4;
        dst[idx] = Math.round(src[idx] * (1 - falloff) + (ar / sumW) * falloff);
        dst[idx + 1] = Math.round(src[idx + 1] * (1 - falloff) + (ag / sumW) * falloff);
        dst[idx + 2] = Math.round(src[idx + 2] * (1 - falloff) + (ab / sumW) * falloff);
        dst[idx + 3] = Math.round(src[idx + 3] * (1 - falloff) + (aa / sumW) * falloff);
      }
    }

    ctx.putImageData(img, rx0, ry0);
  }
}

/**
 * Clone Stamp Brush with Flip Horizontal / Flip Vertical & Rotation (فرشة النسخ مع العكس والتدوير):
 * Samples pixels from sourceAnchor (transformed by flipH, flipV, rotation) and stamps them
 * softly onto destination coordinates.
 */
export function drawCloneStampSegment(
  targetCanvas: HTMLCanvasElement,
  snapshotCanvas: HTMLCanvasElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
  sourceAnchor: { x: number; y: number },
  destAnchor: { x: number; y: number },
  brush: BrushSettings,
  cloneSettings: CloneStampSettings,
  selectionMask?: HTMLCanvasElement | null,
  layerX = 0,
  layerY = 0
): { lastSource: { x: number; y: number } } {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return { lastSource: sourceAnchor };

  const radius = Math.max(2, brush.size / 2);
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const step = Math.max(1.5, radius * 0.28);
  const steps = Math.max(1, Math.ceil(dist / step));
  const opacity = clamp(brush.opacity, 1, 100) / 100;
  const rad = (cloneSettings.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const fx = cloneSettings.flipH ? -1 : 1;
  const fy = cloneSettings.flipV ? -1 : 1;

  // Build reusable soft circular dab buffer
  const dabDim = Math.max(4, Math.ceil(radius * 2 + 4));
  const dabCanvas = createCanvas(dabDim, dabDim);
  const dCtx = dabCanvas.getContext('2d');
  if (!dCtx) return { lastSource: sourceAnchor };
  const half = dabDim / 2;

  let lastSource = { ...sourceAnchor };

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 1 : s / steps;
    const dx = from.x + (to.x - from.x) * t;
    const dy = from.y + (to.y - from.y) * t;

    // Displacement from destination stroke origin -> mapped into source space using inverse rotation + flip!
    const vx = dx - destAnchor.x;
    const vy = dy - destAnchor.y;
    const rx = vx * cos + vy * sin;
    const ry = -vx * sin + vy * cos;
    const sx = sourceAnchor.x + rx * fx;
    const sy = sourceAnchor.y + ry * fy;
    lastSource = { x: sx, y: sy };

    dCtx.clearRect(0, 0, dabDim, dabDim);
    dCtx.save();
    dCtx.translate(half, half);
    dCtx.rotate(rad);
    dCtx.scale(fx, fy);
    dCtx.drawImage(snapshotCanvas, -sx, -sy);
    dCtx.restore();

    // Soft feathered circular alpha mask
    dCtx.save();
    dCtx.globalCompositeOperation = 'destination-in';
    const feather = dCtx.createRadialGradient(half, half, radius * 0.25, half, half, radius);
    feather.addColorStop(0, `rgba(255,255,255,${opacity.toFixed(3)})`);
    feather.addColorStop(0.7, `rgba(255,255,255,${(opacity * 0.75).toFixed(3)})`);
    feather.addColorStop(1, 'rgba(255,255,255,0)');
    dCtx.fillStyle = feather;
    dCtx.fillRect(0, 0, dabDim, dabDim);
    dCtx.restore();

    if (selectionMask) {
      dCtx.save();
      dCtx.globalCompositeOperation = 'destination-in';
      dCtx.drawImage(selectionMask, -(dx - half) - layerX, -(dy - half) - layerY);
      dCtx.restore();
    }

    ctx.drawImage(dabCanvas, dx - half, dy - half);
  }

  return { lastSource };
}

/**
 * Fill either the active selection mask (or the entire target layer if no selection)
 * with a solid color and opacity, properly accounting for layer offset and scale.
 */
export function fillSelectionOnCanvas(
  targetCanvas: HTMLCanvasElement,
  colorHex: string,
  opacityPct: number,
  selectionMask: HTMLCanvasElement | null,
  layerX = 0,
  layerY = 0,
  layerScaleX = 1,
  layerScaleY = 1
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const alpha = clamp(opacityPct / 100, 0.01, 1);

  if (!selectionMask) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  const fillStamp = createCanvas(w, h);
  const fCtx = fillStamp.getContext('2d');
  if (!fCtx) return;

  const sx = Math.abs(layerScaleX) < 0.001 ? 1 : layerScaleX;
  const sy = Math.abs(layerScaleY) < 0.001 ? 1 : layerScaleY;

  fCtx.save();
  fCtx.scale(1 / sx, 1 / sy);
  fCtx.translate(-layerX, -layerY);
  fCtx.drawImage(selectionMask, 0, 0);
  fCtx.restore();

  fCtx.save();
  fCtx.globalCompositeOperation = 'source-in';
  fCtx.globalAlpha = alpha;
  fCtx.fillStyle = colorHex;
  fCtx.fillRect(0, 0, w, h);
  fCtx.restore();

  ctx.save();
  ctx.drawImage(fillStamp, 0, 0);
  ctx.restore();
}

/**
 * Flood-fill matching color pixels (contiguous or global color match) on the target layer,
 * optionally constrained by an active selection mask.
 */
export function floodFillByColorOnCanvas(
  targetCanvas: HTMLCanvasElement,
  sampleSourceCanvas: HTMLCanvasElement,
  pageClickX: number,
  pageClickY: number,
  colorHex: string,
  tolerance: number,
  contiguous: boolean,
  opacityPct: number,
  selectionMask: HTMLCanvasElement | null,
  layerX = 0,
  layerY = 0,
  layerScaleX = 1,
  layerScaleY = 1
): void {
  const colorMask = createMagicWandMask(
    sampleSourceCanvas,
    pageClickX,
    pageClickY,
    tolerance,
    contiguous
  );

  // Intersect with active selection mask if present
  if (selectionMask) {
    const mCtx = colorMask.getContext('2d');
    if (mCtx) {
      mCtx.save();
      mCtx.globalCompositeOperation = 'destination-in';
      mCtx.drawImage(selectionMask, 0, 0);
      mCtx.restore();
    }
  }

  fillSelectionOnCanvas(
    targetCanvas,
    colorHex,
    opacityPct,
    colorMask,
    layerX,
    layerY,
    layerScaleX,
    layerScaleY
  );
}

/**
 * Samples the exact visible composite pixel color at page coordinates (x, y).
 * Returns uppercase hex (#RRGGBB) or null if out of bounds / fully transparent.
 */
export function sampleCompositePixelHex(
  compositeCanvas: HTMLCanvasElement | null,
  x: number,
  y: number
): string | null {
  if (!compositeCanvas) return null;
  const ctx = compositeCanvas.getContext('2d');
  if (!ctx) return null;
  const px = clamp(Math.floor(x), 0, Math.max(0, compositeCanvas.width - 1));
  const py = clamp(Math.floor(y), 0, Math.max(0, compositeCanvas.height - 1));
  const data = ctx.getImageData(px, py, 1, 1).data;
  if (data[3] === 0) return null;
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(data[0])}${toHex(data[1])}${toHex(data[2])}`.toUpperCase();
}


