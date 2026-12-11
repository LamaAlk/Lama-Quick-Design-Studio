import JSZip from 'jszip';

export function isStandaloneStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { __LAMA_STANDALONE__?: boolean };
  return (
    Boolean(w.__LAMA_STANDALONE__) ||
    window.location.protocol === 'file:' ||
    window.location.hostname.endsWith('.github.io')
  );
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function fetchStandaloneHtmlText(): Promise<string> {
  if (!isStandaloneStaticHost()) {
    const candidates = [
      './lama-quick-design-studio.html',
      '/lama-quick-design-studio.html',
      './download/index.html',
      '/download/index.html',
    ];
    for (const candidate of candidates) {
      try {
        const res = await fetch(candidate, { cache: 'no-store' });
        if (!res.ok) continue;
        const txt = await res.text();
        if (txt.includes('lama-standalone-js') && txt.length > 50_000) {
          return txt;
        }
      } catch {
        // try next static candidate
      }
    }
  }

  // Fallback when already running inside the standalone single-file HTML
  return `<!doctype html>\n${document.documentElement.outerHTML}`;
}

export async function downloadStandaloneIndexHtml(filename = 'index.html'): Promise<void> {
  const htmlText = await fetchStandaloneHtmlText();
  const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

export async function downloadGitHubPagesZip(): Promise<void> {
  const htmlText = await fetchStandaloneHtmlText();
  const zip = new JSZip();
  zip.file('index.html', htmlText);
  zip.file('404.html', htmlText);
  zip.file('.nojekyll', '');
  zip.file(
    'README.md',
    `# Lama | Quick Design Studio\n\n## خطوات النشر السريع على GitHub Pages\n1. تأكد أن المستودع **Public**.\n2. ارفع الملفات الموجودة هنا (\`index.html\` و \`404.html\` و \`.nojekyll\`) إلى الفرع \`main\`.\n3. افتح **Settings -> Pages -> Build and deployment**.\n4. اختر **Deploy from a branch** ثم الفرع **main** والمجلد **/(root)** ثم اضغط **Save**.\n5. انتظر 30–60 ثانية وافتح الرابط الكامل لموقعك.\n`
  );
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerBlobDownload(blob, 'github-pages-site.zip');
}
