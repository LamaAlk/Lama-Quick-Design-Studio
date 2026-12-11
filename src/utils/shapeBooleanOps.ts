import { RasterLayer } from '../types/editor';
import { createCanvas, isMaskNonEmpty } from './canvasOps';

/**
 * Renders a RasterLayer (applying its current position, scale, and active mask)
 * into a page-aligned canvas of size (pageWidth x pageHeight) for exact Boolean shape ops.
 */
export function renderLayerToPageCanvas(
  layer: RasterLayer,
  pageWidth: number,
  pageHeight: number
): HTMLCanvasElement {
  const out = createCanvas(pageWidth, pageHeight);
  const ctx = out.getContext('2d');
  if (!ctx) return out;

  // Prepare masked source if layer mask is enabled
  let src: HTMLCanvasElement = layer.canvas;
  if (layer.maskEnabled && layer.maskCanvas) {
    const masked = createCanvas(layer.canvas.width, layer.canvas.height);
    const mctx = masked.getContext('2d');
    if (mctx) {
      mctx.drawImage(layer.canvas, 0, 0);
      mctx.globalCompositeOperation = layer.maskInverted ? 'destination-out' : 'destination-in';
      mctx.drawImage(layer.maskCanvas, 0, 0);
      src = masked;
    }
  }

  ctx.save();
  ctx.translate(layer.x, layer.y);
  ctx.scale(layer.scaleX || 1, layer.scaleY || 1);
  ctx.drawImage(src, 0, 0);
  ctx.restore();
  return out;
}

/**
 * Subtract (قطع شكل من شكل): Removes `cutter` silhouette from `target` (target \ cutter).
 */
export function booleanSubtractCanvas(
  target: HTMLCanvasElement,
  cutter: HTMLCanvasElement
): HTMLCanvasElement {
  const out = createCanvas(target.width, target.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(target, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(cutter, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return out;
}

/**
 * Intersect (تقاطع شكلين): Keeps only the overlapping region of `a` and `b` (a ∩ b).
 */
export function booleanIntersectCanvas(
  a: HTMLCanvasElement,
  b: HTMLCanvasElement
): HTMLCanvasElement {
  const out = createCanvas(a.width, a.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(a, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(b, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return out;
}

/**
 * Unite (توحيد / دمج شكلين): Combines `base` and `top` into one unified silhouette (base ∪ top).
 */
export function booleanUniteCanvases(
  base: HTMLCanvasElement,
  top: HTMLCanvasElement
): HTMLCanvasElement {
  const out = createCanvas(base.width, base.height);
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.drawImage(base, 0, 0);
  ctx.drawImage(top, 0, 0);
  return out;
}

/**
 * Divide (تقسيم شكل من شكل): Splits two overlapping shapes into up to 3 independent pieces:
 *  - `onlyBase`: base \ top
 *  - `overlap`:  base ∩ top (colored from top over base)
 *  - `onlyTop`:  top \ base
 */
export function booleanDivideCanvases(
  base: HTMLCanvasElement,
  top: HTMLCanvasElement
): {
  onlyBase: HTMLCanvasElement | null;
  overlap: HTMLCanvasElement | null;
  onlyTop: HTMLCanvasElement | null;
} {
  const onlyBaseRaw = booleanSubtractCanvas(base, top);
  const onlyTopRaw = booleanSubtractCanvas(top, base);

  // Overlap carries the visual appearance of top composited over base inside their shared intersection
  const overlapRaw = createCanvas(base.width, base.height);
  const octx = overlapRaw.getContext('2d');
  if (octx) {
    octx.drawImage(base, 0, 0);
    octx.drawImage(top, 0, 0);
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(base, 0, 0);
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(top, 0, 0);
    octx.globalCompositeOperation = 'source-over';
  }

  return {
    onlyBase: isMaskNonEmpty(onlyBaseRaw) ? onlyBaseRaw : null,
    overlap: isMaskNonEmpty(overlapRaw) ? overlapRaw : null,
    onlyTop: isMaskNonEmpty(onlyTopRaw) ? onlyTopRaw : null,
  };
}
