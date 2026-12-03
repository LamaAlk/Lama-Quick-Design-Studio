import JSZip from 'jszip';
import { EditorPage, ExtractedSwatch } from '../types/editor';
import { createCanvas, renderComposite } from './canvasOps';

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode canvas PNG'));
    }, 'image/png');
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Exports all pages, composite PNGs, individual raster layer PNGs,
 * extracted color palette JSON, and project metadata as a downloadable .zip archive.
 */
export async function exportProjectAsZip(
  pages: EditorPage[],
  palette: ExtractedSwatch[],
  customSwatches: string[]
): Promise<void> {
  const zip = new JSZip();

  const manifest: Record<string, unknown> = {
    application: 'ChromaLayer Studio',
    exportedAt: new Date().toISOString(),
    pages: [] as unknown[],
    extractedPalette: palette,
    customSwatches,
  };

  const pageSummaries: unknown[] = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const page = pages[pIdx];
    const safePageName = page.name.replace(/[^a-z0-9_-]/gi, '_') || `page_${pIdx + 1}`;
    const pageFolder = zip.folder(safePageName);
    if (!pageFolder) continue;

    // Composite render
    const comp = createCanvas(page.width, page.height);
    renderComposite(comp, page.layers, page.width, page.height);
    const compBlob = await canvasToBlob(comp);
    pageFolder.file('composite.png', compBlob);

    const layersFolder = pageFolder.folder('layers');
    const layerMeta = [];

    for (let lIdx = 0; lIdx < page.layers.length; lIdx++) {
      const layer = page.layers[lIdx];
      const safeLayerName = `${String(lIdx + 1).padStart(2, '0')}_${layer.name.replace(/[^a-z0-9_-]/gi, '_')}`;
      if (layer.type === 'raster' && layersFolder) {
        const blob = await canvasToBlob(layer.canvas);
        layersFolder.file(`${safeLayerName}.png`, blob);
        if (layer.maskCanvas) {
          const maskBlob = await canvasToBlob(layer.maskCanvas);
          layersFolder.file(`${safeLayerName}_mask.png`, maskBlob);
        }
      }
      layerMeta.push({
        id: layer.id,
        name: layer.name,
        type: layer.type,
        visible: layer.visible,
        locked: layer.locked,
        opacity: layer.opacity,
        blendMode: layer.blendMode,
        x: layer.x,
        y: layer.y,
        scaleX: layer.scaleX,
        scaleY: layer.scaleY,
        effects: layer.effects,
        mask: layer.type === 'effect' ? { ...layer.mask, customMaskCanvas: undefined } : undefined,
      });
    }

    pageSummaries.push({
      name: page.name,
      width: page.width,
      height: page.height,
      layers: layerMeta,
    });
  }

  manifest.pages = pageSummaries;
  zip.file('project.json', JSON.stringify(manifest, null, 2));
  zip.file('palette.json', JSON.stringify({ extracted: palette, swatches: customSwatches }, null, 2));

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, 'chromalayer-project.zip');
}

/**
 * Packages a self-contained single-page Vanilla HTML/CSS/JS version of the
 * Image & Layer Editor (index.html + styles.css + app.js + README.md) into a .zip download.
 */
export async function exportStandaloneAppAsZip(): Promise<void> {
  const zip = new JSZip();

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ChromaLayer Studio — Standalone Single-Page Editor</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="topbar">
    <div class="brand">ChromaLayer Studio</div>
    <div class="top-actions">
      <label class="btn">Upload Image<input id="fileInput" type="file" accept="image/*" hidden /></label>
      <button class="btn" id="btnPrevPage">Prev Page (Ctrl+&larr;)</button>
      <span id="pageIndicator" class="mono">Page 1 / 1</span>
      <button class="btn" id="btnNextPage">Next Page (Ctrl+&rarr;)</button>
      <button class="btn primary" id="btnDownloadPng">Export PNG</button>
    </div>
  </header>
  <main class="workspace">
    <aside class="panel left">
      <h3>Color &amp; Palette</h3>
      <input type="color" id="colorPicker" value="#2a9d8f" />
      <button class="btn full" id="btnExtractPalette">Extract Palette from Layer</button>
      <div id="swatchGrid" class="swatches"></div>
      <h3>Brush Engine (0.5px+)</h3>
      <select id="brushPreset">
        <option value="soft-round">Soft Round</option>
        <option value="hard-edge">Hard Edge</option>
        <option value="airbrush">Airbrush</option>
        <option value="calligraphy">Calligraphy</option>
        <option value="scatter">Scatter</option>
      </select>
      <label>Size: <span id="sizeVal" class="mono">12.0px</span>
        <input id="brushSize" type="range" min="0.5" max="120" step="0.5" value="12" />
      </label>
      <label>Tapering: <span id="taperVal" class="mono">35%</span>
        <input id="brushTaper" type="range" min="0" max="100" value="35" />
      </label>
      <label>Opacity: <span id="opVal" class="mono">100%</span>
        <input id="brushOpacity" type="range" min="1" max="100" value="100" />
      </label>
    </aside>
    <section class="viewport">
      <div class="toolbar">
        <button data-tool="move" class="tool active">Move</button>
        <button data-tool="magic-wand" class="tool">Magic Wand</button>
        <button data-tool="select-brush" class="tool">Sel Brush</button>
        <button data-tool="lasso" class="tool">Lasso</button>
        <button data-tool="select-rect" class="tool">Rect Sel</button>
        <button data-tool="select-circle" class="tool">Circle Sel</button>
        <button data-tool="pen" class="tool">Bezier Pen (Enter)</button>
        <button data-tool="brush" class="tool">Brush</button>
        <button data-tool="eraser" class="tool">Eraser</button>
        <button data-tool="restore" class="tool">Restore</button>
        <button data-tool="slice-line" class="tool">Line Slice (Ctrl+&uarr;)</button>
        <button data-tool="slice-poly" class="tool">Poly Slice (Ctrl+&darr;)</button>
        <button id="btnInvertSel" class="tool">Invert Sel</button>
      </div>
      <div class="canvas-stage">
        <canvas id="compositeCanvas" width="960" height="620"></canvas>
        <canvas id="overlayCanvas" width="960" height="620"></canvas>
      </div>
    </section>
    <aside class="panel right">
      <h3>Layers &amp; Blend Modes</h3>
      <div class="row">
        <select id="blendMode">
          <option value="source-over">Normal</option>
          <option value="screen">Light (Screen)</option>
          <option value="multiply">Shadow (Multiply)</option>
          <option value="difference">Invert (Difference)</option>
        </select>
        <input id="layerOpacity" type="range" min="0" max="100" value="100" />
      </div>
      <div class="row">
        <button class="btn" id="btnAddRaster">+ Layer</button>
        <button class="btn" id="btnAddEffect">+ Effect Lens</button>
      </div>
      <div id="layersList" class="layers-list"></div>
      <h3>Selection &amp; Masking</h3>
      <div class="stack">
        <button class="btn" id="btnSelToMask">Selection &rarr; Layer Mask</button>
        <button class="btn" id="btnSaveEraseOut">Save Sel to New Layer (Keep Inside)</button>
        <button class="btn" id="btnSaveEraseIn">Save Sel to New Layer (Erase Inside)</button>
        <button class="btn" id="btnRemoveBg">Background Removal Crop</button>
      </div>
    </aside>
  </main>
  <script src="./app.js"></script>
</body>
</html>`;

  const css = `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #26262a; color: #ececef; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
.topbar { height: 48px; background: #1a1a1e; border-bottom: 1px solid #35353d; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
.brand { font-weight: 700; letter-spacing: -0.02em; }
.top-actions { display: flex; align-items: center; gap: 8px; }
.workspace { flex: 1; display: grid; grid-template-columns: 240px 1fr 270px; min-height: 0; }
.panel { background: #1d1d21; border-right: 1px solid #32323a; padding: 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.panel.right { border-right: 0; border-left: 1px solid #32323a; }
.panel h3 { margin: 8px 0 2px; font-size: 12px; color: #a1a1aa; font-weight: 600; }
.viewport { display: flex; flex-direction: column; align-items: center; background: #2e2e33; padding: 10px; gap: 10px; overflow: auto; }
.toolbar { display: flex; flex-wrap: wrap; gap: 6px; background: #1d1d21; padding: 6px 10px; border: 1px solid #35353d; border-radius: 8px; }
.tool, .btn { background: #2b2b31; color: #e4e4e7; border: 1px solid #3f3f48; border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
.tool.active, .btn.primary { background: #1b6d96; border-color: #38bdf8; color: #fff; }
.canvas-stage { position: relative; width: 960px; height: 620px; background: repeating-conic-gradient(#a1a1aa 0% 25%, #d4d4d8 0% 50%) 50% / 16px 16px; box-shadow: 0 20px 50px rgba(0,0,0,0.45); }
.canvas-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
#overlayCanvas { pointer-events: none; }
.swatches { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.swatch { height: 24px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.2); cursor: pointer; }
.layers-list { display: flex; flex-direction: column; gap: 6px; }
.layer-item { background: #27272c; border: 1px solid #383842; border-radius: 6px; padding: 8px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; font-size: 12px; }
.layer-item.active { border-color: #38bdf8; background: #1d3240; }
.row { display: flex; gap: 6px; align-items: center; }
.stack { display: flex; flex-direction: column; gap: 6px; }
.mono { font-family: ui-monospace, monospace; font-size: 12px; }
label { font-size: 12px; color: #d4d4d8; display: flex; flex-direction: column; gap: 4px; }
select, input[type="range"] { width: 100%; background: #2b2b31; color: #fff; border: 1px solid #3f3f48; border-radius: 4px; padding: 4px; }`;

  const js = `// ChromaLayer Studio — Standalone Single-Page HTML5 Canvas Engine
const W = 960, H = 620;
const compCanvas = document.getElementById('compositeCanvas');
const compCtx = compCanvas.getContext('2d');
const overlayCanvas = document.getElementById('overlayCanvas');
const ovCtx = overlayCanvas.getContext('2d');

let activeTool = 'brush';
let color = '#2a9d8f';
let brushPreset = 'soft-round';
let brushSize = 12;
let brushTaper = 35;
let brushOpacity = 100;
let selectionMask = null;
let pages = [];
let pageIdx = 0;

function makeCanvas(w = W, h = H) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function cloneC(src) {
  const c = makeCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c;
}
function createLayer(name, type = 'raster') {
  const c = makeCanvas();
  return { id: Math.random().toString(36).slice(2), name, type, visible: true, opacity: 100, blend: 'source-over', x: 0, y: 0, canvas: c, original: cloneC(c), mask: null, fx: { hue: 140, contrast: 120, blur: 0, shape: 'circle', mx: 520, my: 140, mw: 220, mh: 220 } };
}
function initPage(name) {
  const bg = createLayer('Background');
  const g = bg.canvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#102436'); grad.addColorStop(0.6, '#1f4a5c'); grad.addColorStop(1, '#e07a5f');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f4b942'; g.beginPath(); g.arc(320, 260, 88, 0, Math.PI * 2); g.fill();
  bg.original = cloneC(bg.canvas);
  const fg = createLayer('Subject');
  const fgCtx = fg.canvas.getContext('2d');
  fgCtx.fillStyle = '#2a9d8f'; fgCtx.fillRect(360, 150, 220, 310);
  fg.original = cloneC(fg.canvas);
  const fx = createLayer('Effect Lens', 'effect');
  return { name, layers: [fx, fg, bg], activeId: fg.id };
}
pages.push(initPage('Page 1'));

function currentPage() { return pages[pageIdx]; }
function activeLayer() { return currentPage().layers.find(l => l.id === currentPage().activeId) || currentPage().layers[0]; }

function render() {
  compCtx.clearRect(0, 0, W, H);
  const layers = currentPage().layers;
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]; if (!l.visible) continue;
    if (l.type === 'raster') {
      const tmp = makeCanvas(); const tc = tmp.getContext('2d');
      tc.drawImage(l.canvas, l.x, l.y);
      if (l.mask) { tc.globalCompositeOperation = 'destination-in'; tc.drawImage(l.mask, l.x, l.y); }
      compCtx.save(); compCtx.globalAlpha = l.opacity / 100; compCtx.globalCompositeOperation = l.blend;
      compCtx.drawImage(tmp, 0, 0); compCtx.restore();
    } else {
      const flt = makeCanvas(); const fc = flt.getContext('2d');
      fc.filter = 'hue-rotate(' + l.fx.hue + 'deg) contrast(' + l.fx.contrast + '%) blur(' + l.fx.blur + 'px)';
      fc.drawImage(compCanvas, 0, 0);
      const mk = makeCanvas(); const mc = mk.getContext('2d');
      mc.fillStyle = '#fff'; mc.beginPath();
      mc.ellipse(l.fx.mx + l.x + l.fx.mw/2, l.fx.my + l.y + l.fx.mh/2, l.fx.mw/2, l.fx.mh/2, 0, 0, Math.PI*2); mc.fill();
      fc.globalCompositeOperation = 'destination-in'; fc.drawImage(mk, 0, 0);
      compCtx.save(); compCtx.globalAlpha = l.opacity / 100; compCtx.globalCompositeOperation = l.blend;
      compCtx.drawImage(flt, 0, 0); compCtx.restore();
    }
  }
  ovCtx.clearRect(0, 0, W, H);
  if (selectionMask) { ovCtx.save(); ovCtx.globalAlpha = 0.28; ovCtx.drawImage(selectionMask, 0, 0); ovCtx.restore(); }
  document.getElementById('pageIndicator').textContent = currentPage().name + ' (' + (pageIdx+1) + '/' + pages.length + ')';
  renderLayerUI();
}

function renderLayerUI() {
  const list = document.getElementById('layersList'); list.innerHTML = '';
  currentPage().layers.forEach(l => {
    const el = document.createElement('div');
    el.className = 'layer-item' + (l.id === currentPage().activeId ? ' active' : '');
    el.innerHTML = '<span>' + l.name + (l.type === 'effect' ? ' [FX]' : '') + '</span><span>' + l.opacity + '%</span>';
    el.onclick = () => { currentPage().activeId = l.id; render(); };
    list.appendChild(el);
  });
}

let dragging = false, lastX = 0, lastY = 0, strokeDist = 0;
compCanvas.addEventListener('pointerdown', (e) => {
  const r = compCanvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
  dragging = true; lastX = x; lastY = y; strokeDist = 0;
  if (activeTool === 'select-rect') { selectionMask = makeCanvas(); }
});
compCanvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const r = compCanvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
  const l = activeLayer();
  if (activeTool === 'move' && l) {
    l.x += x - lastX; l.y += y - lastY; lastX = x; lastY = y; render(); return;
  }
  if ((activeTool === 'brush' || activeTool === 'eraser') && l && l.type === 'raster') {
    const ctx = l.canvas.getContext('2d');
    strokeDist += Math.hypot(x - lastX, y - lastY);
    const sz = Math.max(0.5, brushSize * Math.max(0.15, 1 - (brushTaper/100) * Math.min(0.85, strokeDist/350)));
    ctx.save(); ctx.globalAlpha = brushOpacity / 100;
    ctx.globalCompositeOperation = activeTool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color; ctx.lineWidth = sz; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lastX - l.x, lastY - l.y); ctx.lineTo(x - l.x, y - l.y); ctx.stroke();
    ctx.restore(); lastX = x; lastY = y; render();
  }
});
window.addEventListener('pointerup', () => { dragging = false; });

document.querySelectorAll('[data-tool]').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); activeTool = btn.dataset.tool;
  };
});
document.getElementById('colorPicker').oninput = e => { color = e.target.value; };
document.getElementById('brushPreset').onchange = e => { brushPreset = e.target.value; };
document.getElementById('brushSize').oninput = e => { brushSize = parseFloat(e.target.value); document.getElementById('sizeVal').textContent = brushSize.toFixed(1) + 'px'; };
document.getElementById('brushTaper').oninput = e => { brushTaper = parseInt(e.target.value); document.getElementById('taperVal').textContent = brushTaper + '%'; };
document.getElementById('brushOpacity').oninput = e => { brushOpacity = parseInt(e.target.value); document.getElementById('opVal').textContent = brushOpacity + '%'; };
document.getElementById('blendMode').onchange = e => { const l = activeLayer(); if (l) { l.blend = e.target.value; render(); } };
document.getElementById('layerOpacity').oninput = e => { const l = activeLayer(); if (l) { l.opacity = parseInt(e.target.value); render(); } };
document.getElementById('btnAddRaster').onclick = () => { const nl = createLayer('Layer ' + (currentPage().layers.length + 1)); currentPage().layers.unshift(nl); currentPage().activeId = nl.id; render(); };
document.getElementById('btnAddEffect').onclick = () => { const nl = createLayer('Effect Lens', 'effect'); currentPage().layers.unshift(nl); currentPage().activeId = nl.id; render(); };
document.getElementById('btnNextPage').onclick = () => { if (pageIdx === pages.length - 1) pages.push(initPage('Page ' + (pages.length + 1))); pageIdx++; render(); };
document.getElementById('btnPrevPage').onclick = () => { if (pageIdx === 0) pages.unshift(initPage('Page ' + (pages.length + 1))); else pageIdx--; render(); };
document.getElementById('btnDownloadPng').onclick = () => { const a = document.createElement('a'); a.href = compCanvas.toDataURL('image/png'); a.download = 'chromalayer-export.png'; a.click(); };
document.getElementById('fileInput').onchange = e => {
  const file = e.target.files[0]; if (!file) return;
  const img = new Image(); img.onload = () => {
    const nl = createLayer(file.name.replace(/\\.[^.]+$/, ''));
    const scale = Math.min(W / img.width, H / img.height, 1);
    nl.canvas.getContext('2d').drawImage(img, (W - img.width*scale)/2, (H - img.height*scale)/2, img.width*scale, img.height*scale);
    nl.original = cloneC(nl.canvas); currentPage().layers.unshift(nl); currentPage().activeId = nl.id; render();
  }; img.src = URL.createObjectURL(file);
};
render();`;

  const readme = `# ChromaLayer Studio — Standalone Single-Page Web App

Open \`index.html\` in any modern browser to run the standalone HTML/CSS/JS edition locally.
For the complete React/TypeScript Studio with all Bezier curve handles, Magic Wand, Palette Extractor, Line/Polygon Slicing, and Effect Mask shapes, use the live ChromaLayer Studio web app.
`;

  zip.file('index.html', html);
  zip.file('styles.css', css);
  zip.file('app.js', js);
  zip.file('README.md', readme);

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'chromalayer-standalone-app.zip');
}

async function saveHtmlTextToDevice(htmlText: string, filename: string): Promise<void> {
  // 1. Native Save As picker (lets user choose exact local folder/path on their device!)
  const win = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName?: string;
      types?: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<{
      createWritable: () => Promise<{
        write: (data: string | Blob) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'HTML Application',
            accept: { 'text/html': ['.html'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(htmlText);
      await writable.close();
      return;
    } catch (err) {
      // If user explicitly cancelled the Save dialog, stop quietly; otherwise fall through to download
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }
  }

  // 2. iPad Safari & fallback: application/octet-stream forces local file download instead of opening in a browser tab
  const blob = new Blob([htmlText], { type: 'application/octet-stream' });
  triggerDownload(blob, filename);
}

/**
 * Downloads the complete self-contained single-file HTML version of
 * Lama | Quick Design Studio directly to the user's device (all CSS & JS inlined — works 100% offline via file://).
 */
export async function exportStandaloneHtmlFile(): Promise<void> {
  // 1. If already running inside the standalone single-file HTML offline, reconstruct it cleanly
  const inlineCss = document.getElementById('lama-standalone-css');
  const inlineJs = document.getElementById('lama-standalone-js');
  if (inlineCss && inlineJs) {
    const reconstructed = `<!doctype html>
<html lang="ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Lama | Quick Design Studio</title>
  <style id="lama-standalone-css">${inlineCss.textContent ?? ''}</style>
</head>
<body class="bg-[var(--studio-bg)] text-[var(--studio-text)] antialiased overflow-hidden">
  <div id="root"></div>
  <script id="lama-standalone-js">${inlineJs.textContent ?? ''}</script>
</body>
</html>`;
    await saveHtmlTextToDevice(reconstructed, 'lama-quick-design-studio.html');
    return;
  }

  // 2. Fetch the pre-bundled complete single-file HTML served from /lama-quick-design-studio.html
  try {
    const res = await fetch('/lama-quick-design-studio.html', { cache: 'no-store' });
    if (res.ok) {
      const htmlText = await res.text();
      if (htmlText.includes('lama-standalone-js')) {
        await saveHtmlTextToDevice(htmlText, 'lama-quick-design-studio.html');
        return;
      }
    }
  } catch {
    // Fallback below if network fetch is unavailable
  }

  // 3. Minimal fallback if single-file bundle was not built yet
  const fallbackHtml = `<!doctype html>
<html lang="ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lama | Quick Design Studio</title>
</head>
<body style="font-family:system-ui,sans-serif;padding:24px;background:#F7F7F7;color:#1F1F1F;">
  <h2>Lama | Quick Design Studio</h2>
  <p>Please open the hosted application to download the latest complete HTML bundle.</p>
</body>
</html>`;
  await saveHtmlTextToDevice(fallbackHtml, 'lama-quick-design-studio.html');
}
