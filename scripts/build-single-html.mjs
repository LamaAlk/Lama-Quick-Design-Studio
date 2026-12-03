import { build as esbuild } from 'esbuild';
import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const distAssetsDir = path.join(rootDir, 'dist', 'assets');
const publicDir = path.join(rootDir, 'public');

if (!fs.existsSync(distAssetsDir)) {
  throw new Error('dist/assets not found — run vite build first.');
}

const cssFiles = fs
  .readdirSync(distAssetsDir)
  .filter((f) => f.endsWith('.css'))
  .sort();

if (cssFiles.length === 0) {
  throw new Error('No compiled CSS file found in dist/assets.');
}

const cssContent = cssFiles
  .map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8'))
  .join('\n')
  .replace(/<\/style/gi, '<\\/style');

const result = await esbuild({
  entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  write: false,
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  loader: {
    '.css': 'empty',
  },
});

const jsCode = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="ar">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Lama | Quick Design Studio</title>
  <meta name="description" content="Lama | Quick Design Studio — Standalone Single-File HTML Image & Layer Editor" />
  <style id="lama-standalone-css">${cssContent}</style>
</head>
<body class="bg-[var(--studio-bg)] text-[var(--studio-text)] antialiased overflow-hidden">
  <div id="root"></div>
  <script id="lama-standalone-js">${jsCode}</script>
</body>
</html>`;

fs.mkdirSync(publicDir, { recursive: true });
const outPublic = path.join(publicDir, 'lama-quick-design-studio.html');
fs.writeFileSync(outPublic, html, 'utf8');

const outDist = path.join(rootDir, 'dist', 'lama-quick-design-studio.html');
fs.writeFileSync(outDist, html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);

// Also generate a dedicated Save-to-Device downloader page so clicking the link saves directly to iPad/PC local storage
const downloaderHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>حفظ Lama | Quick Design Studio على جهازك</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #1f2023;
      color: #f3f4f6;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #26282c;
      border: 1px solid #383b43;
      border-radius: 16px;
      padding: 24px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0,0,0,0.45);
    }
    h1 { margin: 0 0 8px; font-size: 19px; }
    p { margin: 0 0 18px; font-size: 13.5px; color: #b6bcc8; line-height: 1.7; }
    .btn {
      width: 100%;
      padding: 13px 18px;
      border: 1px solid #c8a96a;
      border-radius: 10px;
      background: #18191c;
      color: #f5e1b5;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn:active { transform: translateY(1px); }
    .status {
      margin-top: 14px;
      font-size: 12.5px;
      color: #a6adb9;
      min-height: 20px;
    }
    .meta {
      margin-top: 12px;
      font-size: 11.5px;
      color: #8f96a3;
      direction: ltr;
      font-family: ui-monospace, monospace;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Lama | Quick Design Studio</h1>
    <p>اضغطي الزر لحفظ ملف التطبيق مباشرةً داخل جهازك (بدون إنترنت). بعد الحفظ افتحي الملف مباشرةً من <b>تطبيق الملفات ← التنزيلات</b> في الآيباد أو من المجلد الذي اخترتِه.</p>
    <button id="saveBtn" class="btn">حفظ الملف على جهازي (.html)</button>
    <a id="directLink" href="/download" download="lama-quick-design-studio.html" style="display:block;margin-top:10px;padding:10px 14px;border-radius:10px;background:#2f323a;color:#e5e7eb;text-decoration:none;font-size:13px;font-weight:600;border:1px solid #444854;">تنزيل مباشر سريع (iPad / Safari)</a>
    <div id="status" class="status">جاهز للتنزيل — اضغطي أي زر بالأعلى للحفظ الفوري.</div>
    <div class="meta">lama-quick-design-studio.html (${sizeKb} KB)</div>
  </div>
  <script>
    let cachedText = null;
    const statusEl = document.getElementById('status');
    async function loadBundle() {
      if (cachedText) return cachedText;
      const res = await fetch('/lama-quick-design-studio.html', { cache: 'no-store' });
      if (!res.ok) throw new Error('تعذر تحميل الملف');
      cachedText = await res.text();
      return cachedText;
    }
    function forceDownload(text) {
      const blob = new Blob([text], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lama-quick-design-studio.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    async function saveToDevice(usePicker) {
      try {
        statusEl.textContent = 'جاري الحفظ على جهازك...';
        const text = await loadBundle();
        if (usePicker && typeof window.showSaveFilePicker === 'function') {
          try {
            const handle = await window.showSaveFilePicker({
              suggestedName: 'lama-quick-design-studio.html',
              types: [{ description: 'HTML File', accept: { 'text/html': ['.html'] } }],
            });
            const writable = await handle.createWritable();
            await writable.write(text);
            await writable.close();
            statusEl.textContent = 'تم حفظ الملف في المسار الذي اخترتِه على جهازك بنجاح.';
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') {
              statusEl.textContent = 'تم إلغاء الاختيار — يمكنك الضغط مجدداً للحفظ.';
              return;
            }
          }
        }
        forceDownload(text);
        statusEl.textContent = 'تم بدء تنزيل الملف على جهازك (تحققي من مجلد التنزيلات / الملفات).';
      } catch (e) {
        window.location.href = '/download';
      }
    }
    document.getElementById('saveBtn').addEventListener('click', () => saveToDevice(true));
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(publicDir, 'save-to-device.html'), downloaderHtml, 'utf8');
fs.writeFileSync(path.join(rootDir, 'dist', 'save-to-device.html'), downloaderHtml, 'utf8');

console.log(`Generated standalone single-file HTML (${sizeKb} KB) + save-to-device.html -> ${outPublic}`);

