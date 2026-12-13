import JSZip from 'jszip';
import { EditorLayer, EditorPage, EffectLayer, RasterLayer } from '../types/editor';
import { createCanvas, renderComposite } from './canvasOps';
import { renderLayerToPageCanvas } from './shapeBooleanOps';

/**
 * تحويل تصميم الصفحة إلى صفحة ويب HTML مقروءة:
 * كل طبقة عنصر مستقل بموضع مطلق، النصوص نصوص حقيقية، الصور ملفات في assets/.
 */

export interface WebAsset {
  path: string; // assets/layer-01.png
  dataUrl: string;
}

export interface WebPageBuild {
  html: string; // يشير إلى assets/
  previewHtml: string; // نفس الصفحة مع الصور مضمّنة للمعاينة
  assets: WebAsset[];
  designDataUrl: string; // لقطة كاملة للتصميم
  layersJson: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BLEND_CSS: Record<string, string> = {
  'source-over': 'normal',
};

const blendCss = (b: string) => BLEND_CSS[b] ?? b;

/** أصغر مستطيل يحوي البكسلات غير الشفافة */
const alphaBounds = (c: HTMLCanvasElement) => {
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const { width: w, height: h } = c;
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (d[row + x * 4 + 3] > 2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
};

const cropToDataUrl = (c: HTMLCanvasElement, b: { x: number; y: number; w: number; h: number }) => {
  const out = createCanvas(b.w, b.h);
  out.getContext('2d')?.drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  return out.toDataURL('image/png');
};

const filterCss = (l: EditorLayer) => {
  const e = l.effects;
  if (!e) return '';
  const parts: string[] = [];
  if (e.brightness !== 100) parts.push(`brightness(${e.brightness}%)`);
  if (e.contrast !== 100) parts.push(`contrast(${e.contrast}%)`);
  if (e.saturate !== 100) parts.push(`saturate(${e.saturate}%)`);
  if (e.hueRotate) parts.push(`hue-rotate(${e.hueRotate}deg)`);
  if (l.type === 'raster' && e.blur) parts.push(`blur(${e.blur}px)`);
  if (e.invert) parts.push(`invert(${e.invert}%)`);
  if (e.sepia) parts.push(`sepia(${e.sepia}%)`);
  if (e.grayscale) parts.push(`grayscale(${e.grayscale}%)`);
  return parts.join(' ');
};

const slug = (i: number) => `layer-${String(i).padStart(2, '0')}`;

export function buildWebPage(page: EditorPage, title = 'تصميم'): WebPageBuild {
  const W = Math.round(page.width);
  const H = Math.round(page.height);
  const assets: WebAsset[] = [];
  const blocks: string[] = [];
  const css: string[] = [];
  const meta: unknown[] = [];

  // الطبقات مخزنة من الأعلى للأسفل؛ HTML يرسم من الأسفل للأعلى
  const ordered = [...page.layers].reverse();
  let n = 0;
  let clipBase: HTMLCanvasElement | null = null;
  ordered.forEach((layer, zi) => {
    if (!layer.clipToBelow) {
      clipBase =
        layer.type === 'raster' && layer.visible ? renderLayerToPageCanvas(layer as RasterLayer, W, H) : null;
    }
    if (!layer.visible || layer.opacity <= 0) return;
    n += 1;
    const id = slug(n);
    const common: string[] = [`z-index: ${zi + 1};`];
    if (layer.opacity < 100) common.push(`opacity: ${(layer.opacity / 100).toFixed(2)};`);
    if (layer.blendMode && layer.blendMode !== 'source-over') common.push(`mix-blend-mode: ${blendCss(layer.blendMode)};`);
    const f = filterCss(layer);
    if (f) common.push(`filter: ${f};`);

    if (layer.type === 'raster') {
      const r = layer as RasterLayer;
      const pageCanvas = renderLayerToPageCanvas(r, W, H);
      // طبقة مقصوصة داخل شكل الطبقة التي تحتها
      if (layer.clipToBelow && clipBase) {
        const cctx = pageCanvas.getContext('2d');
        if (cctx) {
          cctx.save();
          cctx.globalCompositeOperation = 'destination-in';
          cctx.drawImage(clipBase, 0, 0);
          cctx.restore();
        }
      }
      const b = alphaBounds(pageCanvas);
      if (!b) return;
      const pos = `left: ${b.x}px; top: ${b.y}px; width: ${b.w}px; height: ${b.h}px;`;
      const t = r.textMeta;
      if (t && t.content.trim()) {
        css.push(
          `#${id} { ${pos} ${common.join(' ')} font-family: ${JSON.stringify(t.fontFamily)}, sans-serif; font-size: ${Math.round(t.fontSize * (r.scaleY || 1))}px; font-weight: ${t.bold ? 700 : 400}; font-style: ${t.italic ? 'italic' : 'normal'}; text-align: ${t.align}; color: ${t.color}; line-height: 1.25; white-space: pre-wrap; margin: 0; }`
        );
        blocks.push(`  <!-- ${esc(layer.name)} -->\n  <p id="${id}" class="layer text" data-name="${esc(layer.name)}">${esc(t.content)}</p>`);
        meta.push({ id, name: layer.name, kind: 'text', x: b.x, y: b.y, width: b.w, height: b.h, text: t });
        return;
      }
      const path = `assets/${id}.png`;
      assets.push({ path, dataUrl: cropToDataUrl(pageCanvas, b) });
      css.push(`#${id} { ${pos} ${common.join(' ')} }`);
      blocks.push(`  <!-- ${esc(layer.name)} -->\n  <img id="${id}" class="layer" data-name="${esc(layer.name)}" src="${path}" alt="${esc(layer.name)}" />`);
      meta.push({ id, name: layer.name, kind: 'image', src: path, x: b.x, y: b.y, width: b.w, height: b.h, opacity: layer.opacity, blendMode: layer.blendMode });
      return;
    }

    // طبقة مؤثرات: تُترجم إلى نافذة زجاجية/ضبابية فوق ما تحتها
    const ef = layer as EffectLayer;
    const m = ef.mask;
    const stack = (ef.effectStack ?? []).filter((s) => s.enabled);
    const blurItem = stack.find((s) => s.kind === 'blur' || s.kind === 'frosted-glass');
    const blurPx = Math.max(ef.effects?.blur ?? 0, blurItem ? Math.round(blurItem.intensity / 4) : 0);
    const radius =
      m.shape === 'circle' ? '50%' : m.borderRadius ? `${Math.round(m.borderRadius)}px` : '0';
    const back: string[] = [];
    if (blurPx) back.push(`blur(${blurPx}px)`);
    const fb = filterCss({ ...ef, effects: { ...ef.effects, blur: 0 } } as EditorLayer);
    if (fb) back.push(fb);
    css.push(
      `#${id} { left: ${Math.round(m.x)}px; top: ${Math.round(m.y)}px; width: ${Math.round(m.width)}px; height: ${Math.round(m.height)}px; border-radius: ${radius}; z-index: ${zi + 1};${layer.opacity < 100 ? ` opacity: ${(layer.opacity / 100).toFixed(2)};` : ''}${back.length ? ` backdrop-filter: ${back.join(' ')}; -webkit-backdrop-filter: ${back.join(' ')};` : ''} }`
    );
    blocks.push(`  <!-- ${esc(layer.name)} (مؤثر: ${esc(stack.map((s) => s.label).join('، ') || 'ضبابي')}) -->\n  <div id="${id}" class="layer effect" data-name="${esc(layer.name)}"></div>`);
    meta.push({ id, name: layer.name, kind: 'effect', x: m.x, y: m.y, width: m.width, height: m.height, shape: m.shape, effects: stack.map((s) => ({ kind: s.kind, intensity: s.intensity })) });
  });

  const head = (styles: string) => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f2f2f2; }
    /* لوحة الصفحة بالمقاس الأصلي ${W}×${H} */
    .page { position: relative; width: ${W}px; height: ${H}px; margin: 0 auto; overflow: hidden; background: transparent; }
    .layer { position: absolute; display: block; }
${styles}
  </style>
</head>`;

  const styles = css.map((c) => `    ${c}`).join('\n');
  const body = `<body>
  <main class="page" data-width="${W}" data-height="${H}">
${blocks.join('\n')}
  </main>
</body>
</html>
`;
  const html = `${head(styles)}\n${body}`;
  let previewHtml = html;
  for (const a of assets) previewHtml = previewHtml.split(`src="${a.path}"`).join(`src="${a.dataUrl}"`);

  const comp = createCanvas(W, H);
  renderComposite(comp, page.layers, W, H);
  const designDataUrl = comp.toDataURL('image/png');

  const layersJson = JSON.stringify({ page: { name: page.name, width: W, height: H }, layers: meta }, null, 2);
  return { html, previewHtml, assets, designDataUrl, layersJson };
}

const dataUrlToBytes = (u: string) => {
  const b64 = u.split(',')[1] ?? '';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const AI_README = (W: number, H: number, count: number) => `# تعليمات للذكاء الاصطناعي المسؤول عن الموقع

هذه الحزمة صُدّرت من «Lama | Quick Design Studio» وتحتوي تصميم صفحة ويب جاهز للتنفيذ.

## الملفات
- \`index.html\`: الصفحة مكتوبة بـ HTML و CSS مقروء. كل طبقة عنصر مستقل (\`.layer\`) بموضع مطلق داخل \`.page\` بمقاس ${W}×${H} بكسل.
- \`assets/\`: صور الطبقات مقصوصة على حدودها (PNG شفاف).
- \`design.png\`: لقطة كاملة للتصميم كما يجب أن يظهر (المرجع البصري).
- \`layers.json\`: بيانات كل طبقة (النوع، الموضع، المقاس، النص، المؤثرات).

## المطلوب
1. طابق \`design.png\` بصرياً.
2. استخدم \`index.html\` كنقطة بداية؛ النصوص نصوص حقيقية (\`p.text\`) ويمكن تعديلها.
3. طبقات \`.effect\` نوافذ زجاجية/ضبابية (\`backdrop-filter\`) فوق ما تحتها.
4. عند تحويلها لموقع متجاوب: حافظ على النسب (${W}:${H}) والترتيب (z-index) ثم حوّل المواضع المطلقة إلى تخطيط مرن عند الحاجة.

عدد الطبقات: ${count}
`;

export async function downloadWebPackage(page: EditorPage, build: WebPageBuild) {
  const zip = new JSZip();
  zip.file('index.html', build.html);
  for (const a of build.assets) zip.file(a.path, dataUrlToBytes(a.dataUrl));
  zip.file('design.png', dataUrlToBytes(build.designDataUrl));
  zip.file('layers.json', build.layersJson);
  zip.file('README-AI.md', AI_README(Math.round(page.width), Math.round(page.height), build.assets.length));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(page.name || 'design').replace(/[^\p{L}\p{N}_-]+/gu, '-')}-web.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
