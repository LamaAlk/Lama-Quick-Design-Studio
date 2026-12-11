import { build as esbuild } from 'esbuild';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';

const rootDir = process.cwd();
const distAssetsDir = path.join(rootDir, 'dist', 'assets');
const publicDir = path.join(rootDir, 'public');
const docsDir = path.join(rootDir, 'docs');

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

const bootstrapGuardScript = `window.__LAMA_STANDALONE__ = true;
window.addEventListener('error', function (ev) {
  var root = document.getElementById('root');
  if (root && root.childElementCount === 0) {
    root.innerHTML = '<div dir="rtl" style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#141418;color:#f4f4f5;font-family:system-ui,sans-serif;padding:24px;"><div style="max-width:460px;background:#1c1c22;border:1px solid #2e2e36;border-radius:12px;padding:20px;"><h2 style="margin:0 0 8px;font-size:16px;">تعذر تشغيل الاستوديو في المتصفح</h2><p style="margin:0 0 12px;font-size:13px;color:#a1a1aa;line-height:1.6;">حدّث الصفحة أو افتحها في متصفح حديث (Chrome / Safari / Edge).</p><pre dir="ltr" style="margin:0;padding:10px;border-radius:8px;background:#111115;color:#fca5a5;font-size:11px;overflow:auto;white-space:pre-wrap;">' + String(ev.message || 'Unknown startup error') + '</pre></div></div>';
  }
});`;

const html = `<!doctype html>
<html lang="ar" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="theme-color" content="#141418" />
  <title>Lama | Quick Design Studio</title>
  <meta name="description" content="Lama | Quick Design Studio — Standalone Single-File HTML Image, Vector, 3D SVG, Color Filters & Material Forge Studio" />
  <meta property="og:title" content="Lama | Quick Design Studio" />
  <meta property="og:description" content="استوديو تصميم متكامل في ملف HTML واحد: طبقات، فلاتر واستبدال ألوان، قلم فيكتور، تدوير 3D SVG، وصانع متيريال SVG ثلاثي الطبقات حتى دقة 4K." />
  <meta property="og:type" content="website" />
  <style id="lama-standalone-css">${cssContent}
  html, body { overscroll-behavior: none; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; }
  </style>
  <script>${bootstrapGuardScript}</script>
</head>
<body class="bg-[var(--studio-bg)] text-[var(--studio-text)] antialiased overflow-hidden overscroll-none">
  <div id="root"></div>
  <script id="lama-standalone-js">${jsCode}</script>
</body>
</html>`;

// 1) Write plain static root assets so GitHub Pages /(root) runs as plain HTML with ZERO GitHub Actions!
fs.writeFileSync(path.join(rootDir, 'app-bundle.css'), cssContent, 'utf8');
fs.writeFileSync(path.join(rootDir, 'app-bundle.js'), jsCode, 'utf8');
fs.writeFileSync(path.join(rootDir, '.nojekyll'), '', 'utf8');
fs.writeFileSync(path.join(rootDir, '404.html'), html, 'utf8');

// 2) Write clean standalone HTML to public/ and dist/ (including static /download/ paths so static hosts never 404!)
fs.mkdirSync(publicDir, { recursive: true });
fs.mkdirSync(path.join(publicDir, 'download'), { recursive: true });
fs.mkdirSync(path.join(rootDir, 'dist', 'download'), { recursive: true });

const outPublic = path.join(publicDir, 'lama-quick-design-studio.html');
fs.writeFileSync(outPublic, html, 'utf8');
fs.writeFileSync(path.join(publicDir, 'download', 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(publicDir, 'download', 'lama-ipad.html'), html, 'utf8');

const outDist = path.join(rootDir, 'dist', 'lama-quick-design-studio.html');
fs.writeFileSync(outDist, html, 'utf8');
fs.writeFileSync(path.join(rootDir, 'dist', 'download', 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(rootDir, 'dist', 'download', 'lama-ipad.html'), html, 'utf8');

// 3) Write clean GitHub Pages /docs folder (Deploy from branch: main / docs — zero build step!)
fs.rmSync(docsDir, { recursive: true, force: true });
fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(docsDir, '404.html'), html, 'utf8');
fs.writeFileSync(path.join(docsDir, '.nojekyll'), '', 'utf8');

// 4) Build ready-to-upload GitHub Pages ZIP (index.html + 404.html + .nojekyll + README.md)
const zip = new JSZip();
zip.file('index.html', html);
zip.file('404.html', html);
zip.file('.nojekyll', '');
zip.file(
  'README.md',
  `# Lama | Quick Design Studio — GitHub Pages Ready

## خطوات النشر السريع على GitHub Pages (بدون أخطاء بناء)
1. أنشئ مستودعاً عاماً (**Public**) على GitHub (أو امسح الملفات القديمة في مستودعك الحالي).
2. ارفع الملفات الموجودة داخل هذه الحزمة (\`index.html\` و \`404.html\` و \`.nojekyll\`) إلى الفرع \`main\`.
3. افتح **Settings -> Pages -> Build and deployment**.
4. اختر **Source: Deploy from a branch** ثم الفرع **main** والمجلد **/(root)** ثم اضغط **Save**.
5. انتظر 30 إلى 60 ثانية ثم افتح رابط الموقع الكامل (\`https://<username>.github.io/<repo-name>/\`).
`
);
const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(path.join(publicDir, 'github-pages-site.zip'), zipBuffer);
fs.writeFileSync(path.join(publicDir, 'download', 'github-pages-site.zip'), zipBuffer);
fs.writeFileSync(path.join(rootDir, 'dist', 'github-pages-site.zip'), zipBuffer);
fs.writeFileSync(path.join(rootDir, 'dist', 'download', 'github-pages-site.zip'), zipBuffer);

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
const zipKb = (zipBuffer.byteLength / 1024).toFixed(1);

// 5) Generate clean GitHub Pages & Device Download Center (/save-to-device.html)
const downloaderHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>مركز تحميل ونشر Lama | Quick Design Studio على GitHub Pages</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #141418;
      color: #f4f4f5;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 560px;
      background: #1c1c22;
      border: 1px solid #2e2e38;
      border-radius: 14px;
      padding: 24px;
    }
    h1 { margin: 0 0 6px; font-size: 19px; color: #ffffff; }
    .sub { margin: 0 0 18px; font-size: 13px; color: #a1a1aa; line-height: 1.65; }
    .actions { display: grid; grid-template-columns: 1fr; gap: 10px; }
    .btn-primary {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 13px 16px;
      border: 0;
      border-radius: 9px;
      background: #0084ff;
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-primary:hover { background: #0073e6; }
    .btn-secondary {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 11px 16px;
      border: 1px solid #3a3a48;
      border-radius: 9px;
      background: #25252e;
      color: #f4f4f5;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-secondary:hover { background: #2f2f3b; }
    .steps {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid #2b2b34;
      font-size: 12.5px;
      color: #d4d4d8;
      line-height: 1.8;
    }
    .steps h2 { margin: 0 0 8px; font-size: 13.5px; color: #ffffff; }
    .steps ol { margin: 0; padding-right: 18px; }
    .steps li { margin-bottom: 4px; }
    .meta {
      margin-top: 14px;
      font-size: 11.5px;
      color: #8f96a3;
      direction: ltr;
      font-family: ui-monospace, monospace;
      display: flex;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Lama | Quick Design Studio</h1>
    <p class="sub">نسخة مستقلة بالكامل في ملف <b>index.html</b> واحد خالٍ من مشاكل الصفحة البيضاء وخطأ 404. جاهز للنشر المباشر على GitHub Pages أو التشغيل على الآيباد بدون إنترنت.</p>
    <div class="actions">
      <a href="./lama-quick-design-studio.html" download="index.html" class="btn-primary">تحميل ملف index.html لـ GitHub Pages (${sizeKb} KB)</a>
      <a href="./github-pages-site.zip" download="github-pages-site.zip" class="btn-secondary">تحميل حزمة النشر الكاملة ZIP (${zipKb} KB · index.html + 404.html + .nojekyll)</a>
    </div>
    <div class="steps">
      <h2>طريقة النشر في 4 خطوات (مضمونة بدون أخطاء):</h2>
      <ol>
        <li>تأكد أن مستودعك في GitHub عام <b>Public</b> (وليس Private).</li>
        <li>ارفع ملف <b>index.html</b> (أو فك ضغط الـ ZIP وارفع ملفاته) مباشرة على الفرع <b>main</b>.</li>
        <li>افتح <b>Settings ← Pages</b> واختر <b>Deploy from a branch</b> ثم <b>main</b> ثم <b>/(root)</b> واضغط <b>Save</b>.</li>
        <li>انتظر 45 ثانية وافتح الرابط الكامل <code>https://username.github.io/repo-name/</code>.</li>
      </ol>
    </div>
    <div class="meta">
      <span>index.html (${sizeKb} KB)</span>
      <span>github-pages-site.zip (${zipKb} KB)</span>
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(publicDir, 'save-to-device.html'), downloaderHtml, 'utf8');
fs.writeFileSync(path.join(rootDir, 'dist', 'save-to-device.html'), downloaderHtml, 'utf8');

console.log(
  `Clean build ready: index.html (${sizeKb} KB), github-pages-site.zip (${zipKb} KB), and /docs/ (index.html + 404.html + .nojekyll)`
);
