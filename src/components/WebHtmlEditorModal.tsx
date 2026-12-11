import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderGit2,
  Globe,
  ImagePlus,
  Loader2,
  Monitor,
  MousePointerClick,
  RefreshCw,
  Rocket,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';

interface GitHubTreeFile {
  path: string;
  size: number;
  sha: string;
}

interface LaunchResult {
  liveUrl?: string;
  pagesUrl?: string;
  commitUrl?: string;
  fileUrl?: string;
  pushedToGitHub?: boolean;
  needsTokenHint?: boolean;
}

interface WebHtmlEditorModalProps {
  open: boolean;
  lang: 'en' | 'ar';
  onClose: () => void;
  onCaptureCanvasDataUrl?: () => string | null;
  onNotify?: (message: string) => void;
}

type SourceTab = 'github' | 'url' | 'local';
type LayoutView = 'split' | 'code' | 'preview';

const STARTER_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>صفحة ويب جديدة</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
      background: #0f172a;
      color: #f8fafc;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 32px;
    }
    .card {
      max-width: 680px;
      width: 100%;
      background: linear-gradient(145deg, #1e293b, #0f172a);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 20px;
      padding: 40px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
    }
    h1 { font-size: 32px; margin-bottom: 14px; color: #ffffff; }
    p { font-size: 16px; line-height: 1.8; color: #cbd5e1; margin-bottom: 24px; }
    .btn {
      display: inline-block;
      background: #0084ff;
      color: #fff;
      text-decoration: none;
      padding: 12px 24px;
      border-radius: 10px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <main class="card">
    <h1>مرحباً بك في محرر صفحات الويب</h1>
    <p>عدّل النصوص والتصميم مباشرة هنا أو اسحب أي صفحة من GitHub، ثم اضغط زر «حفظ وإطلاق» لنشر تعديلك فوراً.</p>
    <a class="btn" href="#start">ابدأ الآن</a>
  </main>
</body>
</html>`;

const VISUAL_BRIDGE_MARKER = 'data-lama-visual-bridge';

function stripVisualBridge(rawHtml: string): string {
  return rawHtml
    .replace(
      /<script[^>]*data-lama-visual-bridge[^>]*>[\s\S]*?<\/script>/gi,
      ''
    )
    .replace(
      /<style[^>]*data-lama-visual-bridge[^>]*>[\s\S]*?<\/style>/gi,
      ''
    )
    .replace(/\s+contenteditable="(?:true|false)"/gi, '')
    .replace(/\s+data-lama-editing="1"/gi, '');
}

function buildPreviewSrcDoc(html: string, visualEdit: boolean): string {
  const clean = stripVisualBridge(html);
  if (!visualEdit) return clean;

  const bridgeBlock = `<style ${VISUAL_BRIDGE_MARKER}="1">
  [data-lama-editing="1"] { outline: 2px dashed #0084ff !important; outline-offset: 2px !important; }
  body *:hover { outline: 1px dotted rgba(0, 132, 255, 0.55); cursor: text; }
</style>
<script ${VISUAL_BRIDGE_MARKER}="1">
(function() {
  var syncTimer = null;
  function emitSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function() {
      var clone = document.documentElement.cloneNode(true);
      clone.querySelectorAll('[${VISUAL_BRIDGE_MARKER}]').forEach(function(n) { n.remove(); });
      clone.querySelectorAll('[contenteditable]').forEach(function(n) { n.removeAttribute('contenteditable'); });
      clone.querySelectorAll('[data-lama-editing]').forEach(function(n) { n.removeAttribute('data-lama-editing'); });
      var doctype = document.doctype ? '<!DOCTYPE ' + document.doctype.name + '>\\n' : '<!DOCTYPE html>\\n';
      window.parent.postMessage({ type: 'lama-visual-html-sync', html: doctype + clone.outerHTML }, '*');
    }, 180);
  }
  document.addEventListener('click', function(e) {
    var target = e.target;
    if (!target || target === document.body || target === document.documentElement) return;
    if (target.tagName === 'A') e.preventDefault();
    document.querySelectorAll('[data-lama-editing="1"]').forEach(function(el) {
      el.removeAttribute('data-lama-editing');
      el.removeAttribute('contenteditable');
    });
    target.setAttribute('contenteditable', 'true');
    target.setAttribute('data-lama-editing', '1');
    target.focus();
  }, true);
  document.addEventListener('input', emitSync, true);
  document.addEventListener('blur', emitSync, true);
})();
</script>`;

  if (/<\/body>/i.test(clean)) {
    return clean.replace(/<\/body>/i, `${bridgeBlock}\n</body>`);
  }
  return `${clean}\n${bridgeBlock}`;
}

function parseGitHubShortcutUrl(raw: string): {
  owner: string;
  repo: string;
  branch?: string;
  path?: string;
} | null {
  const trimmed = raw.trim();
  const blobMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)\/(?:blob|tree)\/([^/\s#?]+)(?:\/([^#?]+))?/i
  );
  if (blobMatch) {
    return {
      owner: blobMatch[1],
      repo: blobMatch[2].replace(/\.git$/i, ''),
      branch: blobMatch[3],
      path: blobMatch[4] ? decodeURIComponent(blobMatch[4]) : undefined,
    };
  }
  const repoMatch = trimmed.match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (repoMatch) {
    return {
      owner: repoMatch[1],
      repo: repoMatch[2].replace(/\.git$/i, ''),
    };
  }
  const shortMatch = trimmed.match(/^([a-zA-Z0-9-]+)\/([a-zA-Z0-9._-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }
  return null;
}

export const WebHtmlEditorModal: React.FC<WebHtmlEditorModalProps> = ({
  open,
  lang,
  onClose,
  onCaptureCanvasDataUrl,
  onNotify,
}) => {
  const isAr = lang === 'ar';
  const [sourceTab, setSourceTab] = useState<SourceTab>('github');
  const [layoutView, setLayoutView] = useState<LayoutView>('split');
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [visualEdit, setVisualEdit] = useState<boolean>(false);

  // Code state
  const [htmlCode, setHtmlCode] = useState<string>(STARTER_HTML);
  const [docTitle, setDocTitle] = useState<string>('index.html');
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // GitHub repo state
  const [ghQuickUrl, setGhQuickUrl] = useState<string>('');
  const [ghOwner, setGhOwner] = useState<string>('');
  const [ghRepo, setGhRepo] = useState<string>('');
  const [ghBranch, setGhBranch] = useState<string>('main');
  const [ghFilePath, setGhFilePath] = useState<string>('index.html');
  const [ghFileSha, setGhFileSha] = useState<string>('');
  const [ghFiles, setGhFiles] = useState<GitHubTreeFile[]>([]);
  const [ghTokenConfigured, setGhTokenConfigured] = useState<boolean>(false);
  const [commitMessage, setCommitMessage] = useState<string>('');

  // Public webpage URL fetch state
  const [webUrl, setWebUrl] = useState<string>('');

  // Live launch state
  const [livePageId, setLivePageId] = useState<string>('');
  const [launchResult, setLaunchResult] = useState<LaunchResult | null>(null);

  // UI feedback states
  const [loading, setLoading] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const skipNextSrcDocRef = useRef<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<string>(() =>
    buildPreviewSrcDoc(STARTER_HTML, false)
  );

  // Check whether server-side GITHUB_TOKEN is available
  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/github/status')
      .then((r) => (r.ok ? r.json() : { configured: false }))
      .then((data: { configured?: boolean }) => {
        if (active) setGhTokenConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setGhTokenConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  // Debounced iframe srcDoc refresh (skipped when update came from visual typing inside the iframe itself)
  useEffect(() => {
    if (!open) return;
    if (skipNextSrcDocRef.current) {
      skipNextSrcDocRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setPreviewDoc(buildPreviewSrcDoc(htmlCode, visualEdit));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [htmlCode, visualEdit, open]);

  // Receive visual edit HTML updates strictly from our sandboxed preview iframe
  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const payload = event.data as { type?: string; html?: string } | null;
      if (payload?.type === 'lama-visual-html-sync' && typeof payload.html === 'string') {
        skipNextSrcDocRef.current = true;
        setHtmlCode(stripVisualBridge(payload.html));
        setIsDirty(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open]);

  const handleLoadGitHubFile = useCallback(
    async (owner: string, repo: string, branch: string, filePath: string) => {
      if (!owner.trim() || !repo.trim() || !filePath.trim()) {
        setErrorMsg('يرجى إدخال اسم المستخدم والمستودع ومسار الملف');
        return;
      }
      setLoading(true);
      setErrorMsg('');
      try {
        const qs = new URLSearchParams({
          owner: owner.trim(),
          repo: repo.trim(),
          branch: branch.trim() || 'main',
          path: filePath.trim(),
        });
        const res = await fetch(`/api/github/file?${qs.toString()}`);
        const data = (await res.json()) as {
          error?: string;
          content?: string;
          sha?: string;
          path?: string;
        };
        if (!res.ok) {
          setErrorMsg(data.error || 'تعذر جلب الملف من GitHub');
          return;
        }
        const loaded = typeof data.content === 'string' ? data.content : '';
        setHtmlCode(loaded);
        setGhFilePath(data.path || filePath.trim());
        setGhFileSha(data.sha || '');
        setDocTitle(data.path || filePath.trim());
        setIsDirty(false);
        setLaunchResult(null);
        onNotify?.(`تم فتح ${data.path || filePath} من GitHub للتحرير`);
      } catch {
        setErrorMsg('تعذر الاتصال بالخادم لقراءة الملف');
      } finally {
        setLoading(false);
      }
    },
    [onNotify]
  );

  const handleBrowseGitHubRepo = useCallback(async () => {
    let targetOwner = ghOwner.trim();
    let targetRepo = ghRepo.trim();
    let targetBranch = ghBranch.trim() || 'main';
    let targetPath: string | undefined;

    if (ghQuickUrl.trim()) {
      const parsed = parseGitHubShortcutUrl(ghQuickUrl);
      if (parsed) {
        targetOwner = parsed.owner;
        targetRepo = parsed.repo;
        if (parsed.branch) targetBranch = parsed.branch;
        if (parsed.path) targetPath = parsed.path;
        setGhOwner(targetOwner);
        setGhRepo(targetRepo);
        setGhBranch(targetBranch);
        if (targetPath) setGhFilePath(targetPath);
      }
    }

    if (!targetOwner || !targetRepo) {
      setErrorMsg('أدخل رابط مستودع GitHub أو اسم المستخدم واسم المستودع');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({
        owner: targetOwner,
        repo: targetRepo,
        branch: targetBranch,
      });
      const res = await fetch(`/api/github/tree?${qs.toString()}`);
      const data = (await res.json()) as { error?: string; files?: GitHubTreeFile[] };
      if (!res.ok) {
        setErrorMsg(data.error || 'تعذر تصفح ملفات المستودع');
        setGhFiles([]);
        return;
      }
      const files = Array.isArray(data.files) ? data.files : [];
      setGhFiles(files);

      const autoFile =
        targetPath ||
        files.find((f) => f.path.toLowerCase() === 'index.html')?.path ||
        files.find((f) => /\.html?$/i.test(f.path))?.path;
      if (autoFile) {
        await handleLoadGitHubFile(targetOwner, targetRepo, targetBranch, autoFile);
      } else {
        onNotify?.(`تم العثور على ${files.length} ملفاً في المستودع`);
      }
    } catch {
      setErrorMsg('تعذر الاتصال بـ GitHub حالياً');
    } finally {
      setLoading(false);
    }
  }, [ghQuickUrl, ghOwner, ghRepo, ghBranch, handleLoadGitHubFile, onNotify]);

  const handleFetchWebPage = useCallback(async () => {
    const trimmed = webUrl.trim();
    if (!trimmed) {
      setErrorMsg('أدخل رابط صفحة الويب (مثال: https://example.com)');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/web-html/fetch?url=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as { error?: string; content?: string; title?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'تعذر جلب صفحة الويب');
        return;
      }
      setHtmlCode(data.content || '');
      setDocTitle(data.title || 'page.html');
      setGhFileSha('');
      setIsDirty(false);
      setLaunchResult(null);
      onNotify?.('تم استيراد كود صفحة الويب بنجاح — يمكنك تعديله الآن');
    } catch {
      setErrorMsg('تعذر تحميل كود الصفحة');
    } finally {
      setLoading(false);
    }
  }, [webUrl, onNotify]);

  const handleUploadLocalHtml = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setHtmlCode(text);
      setDocTitle(file.name || 'page.html');
      setGhFileSha('');
      setIsDirty(false);
      setLaunchResult(null);
      onNotify?.(`تم فتح الملف ${file.name}`);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleInsertCanvasArtwork = () => {
    const dataUrl = onCaptureCanvasDataUrl?.();
    if (!dataUrl) {
      setErrorMsg('تعذر التقاط تصميم اللوحة الحالية');
      return;
    }
    const imgTag = `\n  <figure style="margin:20px auto;text-align:center;">\n    <img src="${dataUrl}" alt="تصميم استوديو لما" style="max-width:100%;height:auto;border-radius:12px;" />\n  </figure>\n`;
    setHtmlCode((prev) =>
      /<\/body>/i.test(prev) ? prev.replace(/<\/body>/i, `${imgTag}</body>`) : `${prev}${imgTag}`
    );
    setIsDirty(true);
    onNotify?.('تم إدراج تصميم اللوحة الحالية داخل صفحة HTML ✓');
  };

  const handleDownloadHtml = () => {
    const clean = stripVisualBridge(htmlCode);
    const blob = new Blob([clean], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const baseName = (docTitle.split('/').pop() || 'index.html').replace(/[^a-zA-Z0-9._-]/g, '_');
    a.download = /\.html?$/i.test(baseName) ? baseName : `${baseName}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('تم تحميل ملف HTML المعدّل');
  };

  const handleCopyLink = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify?.('تم نسخ الرابط');
      window.setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  // Primary "حفظ وإطلاق" action: launches live preview URL + pushes commit directly to GitHub when connected
  const handleSaveAndLaunch = async () => {
    const cleanHtml = stripVisualBridge(htmlCode);
    if (!cleanHtml.trim()) {
      setErrorMsg('كود HTML فارغ');
      return;
    }
    setPublishing(true);
    setErrorMsg('');
    const nextResult: LaunchResult = {};

    try {
      // 1) Always save & launch to an instant live URL on the server
      const launchRes = await fetch('/api/web-html/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          html: cleanHtml,
          title: docTitle || 'صفحة ويب',
          pageId: livePageId || undefined,
        }),
      });
      const launchData = (await launchRes.json()) as {
        id?: string;
        url?: string;
        error?: string;
      };
      if (launchRes.ok && launchData.url) {
        if (launchData.id) setLivePageId(launchData.id);
        nextResult.liveUrl = `${window.location.origin}${launchData.url}`;
      } else if (!launchRes.ok) {
        setErrorMsg(launchData.error || 'تعذر إطلاق المعاينة الحية');
      }

      // 2) If a GitHub repo & file are specified, push commit directly to GitHub!
      const hasGitHubTarget = Boolean(ghOwner.trim() && ghRepo.trim() && ghFilePath.trim());
      if (sourceTab === 'github' && hasGitHubTarget) {
        const pubRes = await fetch('/api/github/publish', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner: ghOwner.trim(),
            repo: ghRepo.trim(),
            branch: ghBranch.trim() || 'main',
            path: ghFilePath.trim(),
            sha: ghFileSha || undefined,
            message:
              commitMessage.trim() || `تحديث ${ghFilePath.trim()} عبر محرر الويب في استوديو لما`,
            content: cleanHtml,
          }),
        });
        const pubData = (await pubRes.json()) as {
          ok?: boolean;
          sha?: string;
          commitUrl?: string;
          fileUrl?: string;
          pagesUrl?: string;
          error?: string;
          needsToken?: boolean;
        };

        if (pubRes.ok && pubData.ok) {
          if (pubData.sha) setGhFileSha(pubData.sha);
          nextResult.pushedToGitHub = true;
          nextResult.commitUrl = pubData.commitUrl;
          nextResult.fileUrl = pubData.fileUrl;
          nextResult.pagesUrl = pubData.pagesUrl;
          onNotify?.('تم حفظ التعديل ورفعه وإطلاقه على GitHub بنجاح ✓');
        } else if (pubData.needsToken) {
          nextResult.needsTokenHint = true;
          onNotify?.('تم الحفظ والإطلاق على رابط المعاينة الحي! (أضف GITHUB_TOKEN في الإعدادات للرفع المباشر لـ GitHub)');
        } else {
          setErrorMsg(pubData.error || 'تعذر رفع التعديل على GitHub');
        }
      } else if (nextResult.liveUrl) {
        onNotify?.('تم حفظ الصفحة وإطلاقها مباشرة بنجاح ✓');
      }

      setLaunchResult(nextResult);
      setIsDirty(false);
    } catch {
      setErrorMsg('حدث خطأ أثناء الحفظ والإطلاق');
    } finally {
      setPublishing(false);
    }
  };

  const hasGitHubTarget = useMemo(
    () => Boolean(sourceTab === 'github' && ghOwner.trim() && ghRepo.trim() && ghFilePath.trim()),
    [sourceTab, ghOwner, ghRepo, ghFilePath]
  );

  if (!open) return null;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1320px] h-[92vh] rounded-2xl bg-[var(--studio-panel)] border border-[var(--studio-border)] text-[var(--studio-text)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-4 py-2.5 border-b border-[var(--studio-border)] bg-[var(--studio-panel-alt)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#0084ff]/15 text-[#0084ff] flex items-center justify-center shrink-0">
              <FileCode2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold truncate">
                  {isAr ? 'محرر صفحات الويب HTML و GitHub' : 'Web HTML & GitHub Live Editor'}
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[var(--studio-text-muted)] truncate max-w-[180px]">
                  {docTitle}
                  {isDirty ? ' •' : ''}
                </span>
              </div>
              <p className="text-[11px] text-[var(--studio-text-muted)] truncate">
                {isAr
                  ? 'افتح أي صفحة HTML أو ملف من GitHub، عدّل بالكود أو بالنقر المرئي، ثم اضغط «حفظ وإطلاق»'
                  : 'Open any HTML page or GitHub file, edit via code or visually, then Save & Launch'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadHtml}
              title="تحميل ملف HTML المعدّل"
              className="h-8 px-2.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تحميل HTML</span>
            </button>

            <button
              type="button"
              disabled={publishing}
              onClick={handleSaveAndLaunch}
              className="h-8 px-3.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              {publishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Rocket className="w-3.5 h-3.5" />
              )}
              <span>
                {hasGitHubTarget && ghTokenConfigured
                  ? 'حفظ وإطلاق إلى GitHub'
                  : 'حفظ وإطلاق'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-lg text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Source Loader Strip (GitHub | Web URL | Local HTML) */}
        <div className="px-4 py-2 border-b border-[var(--studio-border)] bg-[var(--studio-surface)] flex flex-col gap-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Source Tabs */}
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--studio-panel)] border border-[var(--studio-border)]">
              <button
                type="button"
                onClick={() => setSourceTab('github')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  sourceTab === 'github'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                <FolderGit2 className="w-3.5 h-3.5" />
                <span>من GitHub</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('url')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  sourceTab === 'url'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>من رابط ويب</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('local')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  sourceTab === 'local'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>ملف HTML محلي</span>
              </button>
            </div>

            {/* Editor Mode & Visual Edit Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVisualEdit((v) => !v)}
                title="فعّل التعديل المباشر بالنقر على النصوص داخل المعاينة"
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  visualEdit
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-[var(--studio-panel)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>{visualEdit ? 'التحرير المرئي: مفعّل' : 'تحرير مرئي بالنقر'}</span>
              </button>

              {onCaptureCanvasDataUrl && (
                <button
                  type="button"
                  onClick={handleInsertCanvasArtwork}
                  title="إدراج تصميم اللوحة الحالية كصورة داخل الصفحة"
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-[var(--studio-border)] bg-[var(--studio-panel)] hover:bg-[var(--studio-surface-hover)] flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#0084ff]" />
                  <span>إدراج تصميم اللوحة</span>
                </button>
              )}

              <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--studio-panel)] border border-[var(--studio-border)]">
                <button
                  type="button"
                  onClick={() => setLayoutView('split')}
                  title="عرض مقسوم: كود ومعاينة"
                  className={`px-2 py-1 rounded text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer ${
                    layoutView === 'split'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] shadow-xs'
                      : 'text-[var(--studio-text-muted)]'
                  }`}
                >
                  <Columns2 className="w-3 h-3" />
                  <span>مقسوم</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutView('code')}
                  title="الكود فقط"
                  className={`px-2 py-1 rounded text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer ${
                    layoutView === 'code'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] shadow-xs'
                      : 'text-[var(--studio-text-muted)]'
                  }`}
                >
                  <Code2 className="w-3 h-3" />
                  <span>كود</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutView('preview')}
                  title="المعاينة فقط"
                  className={`px-2 py-1 rounded text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer ${
                    layoutView === 'preview'
                      ? 'bg-[var(--studio-surface)] text-[var(--studio-text)] shadow-xs'
                      : 'text-[var(--studio-text-muted)]'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>معاينة</span>
                </button>
              </div>

              {layoutView !== 'code' && (
                <div className="inline-flex items-center p-0.5 rounded-md bg-[var(--studio-panel)] border border-[var(--studio-border)]">
                  <button
                    type="button"
                    onClick={() => setViewportMode('desktop')}
                    title="عرض سطح المكتب"
                    className={`p-1 rounded cursor-pointer ${
                      viewportMode === 'desktop'
                        ? 'bg-[var(--studio-surface)] text-[var(--studio-text)]'
                        : 'text-[var(--studio-text-muted)]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewportMode('mobile')}
                    title="عرض الجوال"
                    className={`p-1 rounded cursor-pointer ${
                      viewportMode === 'mobile'
                        ? 'bg-[var(--studio-surface)] text-[var(--studio-text)]'
                        : 'text-[var(--studio-text-muted)]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Source-Specific Inputs */}
          {sourceTab === 'github' && (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5" dir="ltr">
                <input
                  type="text"
                  value={ghQuickUrl}
                  onChange={(e) => {
                    setGhQuickUrl(e.target.value);
                    const parsed = parseGitHubShortcutUrl(e.target.value);
                    if (parsed) {
                      setGhOwner(parsed.owner);
                      setGhRepo(parsed.repo);
                      if (parsed.branch) setGhBranch(parsed.branch);
                      if (parsed.path) setGhFilePath(parsed.path);
                    }
                  }}
                  placeholder="https://github.com/user/repo/blob/main/index.html"
                  className="md:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-[11px] font-mono focus:outline-none focus:border-[#0084ff]"
                />
                <input
                  type="text"
                  value={ghOwner}
                  onChange={(e) => setGhOwner(e.target.value)}
                  placeholder="Owner"
                  className="md:col-span-2 px-2 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-[11px] font-mono focus:outline-none focus:border-[#0084ff]"
                />
                <input
                  type="text"
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  placeholder="Repo"
                  className="md:col-span-2 px-2 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-[11px] font-mono focus:outline-none focus:border-[#0084ff]"
                />
                <input
                  type="text"
                  value={ghBranch}
                  onChange={(e) => setGhBranch(e.target.value)}
                  placeholder="main"
                  className="md:col-span-1 px-2 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-[11px] font-mono focus:outline-none focus:border-[#0084ff]"
                />
                <input
                  type="text"
                  value={ghFilePath}
                  onChange={(e) => setGhFilePath(e.target.value)}
                  placeholder="index.html"
                  className="md:col-span-2 px-2 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-[11px] font-mono focus:outline-none focus:border-[#0084ff]"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleBrowseGitHubRepo}
                  className="md:col-span-1 px-2.5 py-1.5 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] disabled:opacity-50 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>جلب</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {ghFiles.length > 0 ? (
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full py-0.5" dir="ltr">
                    {ghFiles.slice(0, 18).map((f) => (
                      <button
                        key={f.path}
                        type="button"
                        onClick={() => handleLoadGitHubFile(ghOwner, ghRepo, ghBranch, f.path)}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-mono border shrink-0 cursor-pointer transition-colors ${
                          ghFilePath === f.path
                            ? 'bg-[#0084ff] border-[#0084ff] text-white'
                            : 'bg-[var(--studio-panel)] border-[var(--studio-border)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                        }`}
                      >
                        {f.path}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-[10.5px] text-[var(--studio-text-muted)]">
                    الصق رابط المستودع أو ملف HTML من GitHub واضغط «جلب» لتصفح ملفاته وتحريرها
                  </span>
                )}

                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  placeholder="رسالة الحفظ (Commit message) اختيارية..."
                  className="w-full sm:w-64 px-2 py-1 rounded-md bg-[var(--studio-input)] border border-[var(--studio-border)] text-[10.5px] focus:outline-none focus:border-[#0084ff]"
                />
              </div>
            </div>
          )}

          {sourceTab === 'url' && (
            <div className="flex items-center gap-2" dir="ltr">
              <input
                type="url"
                value={webUrl}
                onChange={(e) => setWebUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleFetchWebPage();
                }}
                placeholder="https://example.com"
                className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--studio-input)] border border-[var(--studio-border)] text-xs font-mono focus:outline-none focus:border-[#0084ff]"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleFetchWebPage}
                className="px-3.5 py-1.5 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
                <span>سحب الصفحة للتحرير</span>
              </button>
            </div>
          )}

          {sourceTab === 'local' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,.svg,.txt,text/html"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadLocalHtml(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>رفع ملف HTML من جهازك</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setHtmlCode(STARTER_HTML);
                  setDocTitle('index.html');
                  setGhFileSha('');
                  setIsDirty(false);
                }}
                className="px-3 py-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-panel)] hover:bg-[var(--studio-surface-hover)] text-xs font-semibold cursor-pointer"
              >
                قالب HTML جاهز جديد
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="px-3 py-1.5 rounded-lg bg-rose-500/12 border border-rose-500/35 text-rose-500 text-[11px] font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Save & Launch Result Banner */}
          {launchResult && (launchResult.liveUrl || launchResult.pagesUrl || launchResult.commitUrl) && (
            <div className="px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-bold text-emerald-500 flex items-center gap-1 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  {launchResult.pushedToGitHub
                    ? 'تم الحفظ والرفع على GitHub وإطلاق الصفحة:'
                    : 'تم الحفظ وإطلاق الصفحة مباشرة:'}
                </span>

                {launchResult.liveUrl && (
                  <div className="flex items-center gap-1" dir="ltr">
                    <a
                      href={launchResult.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[#0084ff] underline truncate max-w-[260px]"
                    >
                      {launchResult.liveUrl}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(launchResult.liveUrl!, 'live')}
                      className="px-1.5 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'live' ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>نسخ</span>
                    </button>
                    <a
                      href={launchResult.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-1.5 py-0.5 rounded bg-[#0084ff] text-white text-[10px] font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>فتح</span>
                    </a>
                  </div>
                )}

                {launchResult.pagesUrl && (
                  <a
                    href={launchResult.pagesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10.5px] font-bold flex items-center gap-1"
                  >
                    <Globe className="w-3 h-3" />
                    <span>GitHub Pages</span>
                  </a>
                )}

                {launchResult.commitUrl && (
                  <a
                    href={launchResult.commitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-0.5 rounded bg-[var(--studio-surface)] border border-[var(--studio-border)] text-[10.5px] font-semibold flex items-center gap-1"
                  >
                    <FolderGit2 className="w-3 h-3" />
                    <span>عرض الـ Commit</span>
                  </a>
                )}
              </div>

              {launchResult.needsTokenHint && (
                <span className="text-[10.5px] text-[var(--studio-text-muted)]">
                  للرفع المباشر على مستودع GitHub: أضف <code className="font-mono">GITHUB_TOKEN</code> في{' '}
                  <strong>Settings → Secrets</strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Main Split Workspace: HTML Code Editor + Sandboxed Live Preview */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {layoutView !== 'preview' && (
            <div
              className={`${
                layoutView === 'split' ? 'w-1/2 border-e border-[var(--studio-border)]' : 'w-full'
              } flex flex-col min-h-0 bg-[#121318] text-[#e5e7eb]`}
              dir="ltr"
            >
              <div className="px-3 py-1.5 border-b border-white/10 text-[10.5px] font-mono text-slate-400 flex items-center justify-between shrink-0">
                <span>HTML / CSS / JS Source</span>
                <span>{htmlCode.length.toLocaleString()} chars</span>
              </div>
              <textarea
                value={htmlCode}
                onChange={(e) => {
                  setHtmlCode(e.target.value);
                  setIsDirty(true);
                }}
                spellCheck={false}
                aria-label="محرر كود HTML"
                className="flex-1 w-full resize-none bg-transparent p-3 font-mono text-[12px] leading-[1.6] text-[#f1f5f9] focus:outline-none studio-scrollbar"
              />
            </div>
          )}

          {layoutView !== 'code' && (
            <div
              className={`${
                layoutView === 'split' ? 'w-1/2' : 'w-full'
              } flex flex-col min-h-0 bg-[var(--studio-panel-alt)]`}
            >
              <div className="px-3 py-1.5 border-b border-[var(--studio-border)] text-[10.5px] text-[var(--studio-text-muted)] flex items-center justify-between shrink-0">
                <span>
                  {visualEdit
                    ? 'انقر على أي نص داخل المعاينة لتعديله مباشرة'
                    : 'معاينة حية معزولة (Sandboxed Preview)'}
                </span>
                <span className="font-mono">{viewportMode === 'mobile' ? '390px' : '100%'}</span>
              </div>
              <div className="flex-1 min-h-0 overflow-auto flex justify-center p-2 bg-[#0b0c10]/35">
                <iframe
                  ref={iframeRef}
                  title="Live HTML Preview"
                  srcDoc={previewDoc}
                  sandbox="allow-scripts allow-forms"
                  className={`h-full bg-white rounded-lg border border-[var(--studio-border)] shadow-md transition-all ${
                    viewportMode === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                  }`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
