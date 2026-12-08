import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Globe,
  Loader2,
  X,
} from 'lucide-react';

interface GitHubPublishModalProps {
  open: boolean;
  lang: 'en' | 'ar';
  onClose: () => void;
  onNotify?: (message: string) => void;
}

type PublishPath = 'single-root' | 'repo-docs';

function isStandaloneStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { __LAMA_STANDALONE__?: boolean };
  return (
    Boolean(w.__LAMA_STANDALONE__) ||
    window.location.protocol === 'file:' ||
    window.location.hostname.endsWith('.github.io')
  );
}

async function fetchStandaloneHtmlText(): Promise<string> {
  if (!isStandaloneStaticHost()) {
    const res = await fetch('/lama-quick-design-studio.html', { cache: 'no-store' });
    if (res.ok) {
      const txt = await res.text();
      if (txt.includes('lama-standalone-js') && txt.length > 50000) {
        return txt;
      }
    }
  }
  // Fallback when already running inside the standalone single-file HTML
  return `<!doctype html>\n${document.documentElement.outerHTML}`;
}

export const GitHubPublishModal: React.FC<GitHubPublishModalProps> = ({
  open,
  lang,
  onClose,
  onNotify,
}) => {
  const isAr = lang === 'ar';
  const [publishPath, setPublishPath] = useState<PublishPath>('single-root');
  const [githubUser, setGithubUser] = useState<string>('');
  const [githubRepo, setGithubRepo] = useState<string>('lama-design-studio');
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
  });
  const [downloadingHtml, setDownloadingHtml] = useState<boolean>(false);
  const [downloadingZip, setDownloadingZip] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const cleanUser = githubUser.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9-]/g, '');
  const cleanRepo = githubRepo.trim().replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9._-]/g, '');

  const computedPagesUrl = useMemo(() => {
    const u = cleanUser || 'username';
    const r = cleanRepo || 'lama-design-studio';
    if (r.toLowerCase() === `${u.toLowerCase()}.github.io`) {
      return `https://${u}.github.io/`;
    }
    return `https://${u}.github.io/${r}/`;
  }, [cleanUser, cleanRepo]);

  if (!open) return null;

  const toggleStep = (stepNum: number) => {
    setCheckedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadIndexHtml = async () => {
    if (downloadingHtml) return;
    setDownloadingHtml(true);
    try {
      if (!isStandaloneStaticHost()) {
        // Direct server attachment download (guaranteed filename="index.html")
        const a = document.createElement('a');
        a.href = '/download/index.html';
        a.download = 'index.html';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const htmlText = await fetchStandaloneHtmlText();
        triggerBlobDownload(new Blob([htmlText], { type: 'text/html;charset=utf-8' }), 'index.html');
      }
      setCheckedSteps((prev) => ({ ...prev, 2: true }));
      onNotify?.(
        isAr
          ? 'تم تحميل ملف index.html المستقل الجاهز للنشر على GitHub Pages'
          : 'Downloaded standalone index.html for GitHub Pages'
      );
    } catch {
      onNotify?.(isAr ? 'تعذر تحميل ملف index.html حالياً' : 'Failed to download index.html');
    } finally {
      window.setTimeout(() => setDownloadingHtml(false), 450);
    }
  };

  const handleDownloadGitHubZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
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
      setCheckedSteps((prev) => ({ ...prev, 2: true }));
      onNotify?.(
        isAr
          ? 'تم تحميل حزمة github-pages-site.zip (تضم index.html + 404.html + .nojekyll)'
          : 'Downloaded github-pages-site.zip (index.html + 404.html + .nojekyll)'
      );
    } catch {
      onNotify?.(isAr ? 'تعذر إنشاء حزمة النشر ZIP' : 'Failed to generate GitHub Pages ZIP');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(computedPagesUrl);
      setCopiedUrl(true);
      onNotify?.(isAr ? 'تم نسخ رابط GitHub Pages' : 'Copied GitHub Pages URL');
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const steps =
    publishPath === 'single-root'
      ? [
          {
            num: 1,
            title: isAr ? 'اجعل المستودع عاماً (Public)' : 'Make the repository Public',
            detail: isAr
              ? 'في GitHub أنشئ مستودعاً جديداً (أو افتح المستودع الحالي ← Settings ← Change visibility ← Make public) لأن GitHub Pages المجاني لا يعمل على المستودع الخاص Private.'
              : 'Create a new Public repository on GitHub (or switch visibility to Public in Settings). Free GitHub Pages requires a Public repo.',
          },
          {
            num: 2,
            title: isAr ? 'امسح الملفات القديمة وارفع index.html وحده' : 'Clean old files & upload index.html',
            detail: isAr
              ? 'اضغط زر "تحميل index.html" بالأعلى، ثم داخل المستودع اضغط Add file ← Upload files واسحب ملف index.html (أو ملفات الـ ZIP) مباشرة إلى الفرع main ثم اضغط Commit changes.'
              : 'Download index.html above, then in your repository click Add file -> Upload files, drop index.html onto branch main, and click Commit changes.',
          },
          {
            num: 3,
            title: isAr ? 'فعّل النشر من الفرع main / (root)' : 'Enable Pages from main / (root)',
            detail: isAr
              ? 'اذهب إلى Settings ← Pages. تحت Source اختر Deploy from a branch، وتحت Branch اختر main والمجلد /(root) ثم اضغط Save.'
              : 'Go to Settings -> Pages. Under Source choose Deploy from a branch, select branch main and folder /(root), then click Save.',
          },
          {
            num: 4,
            title: isAr ? 'افتح الرابط الكامل مع اسم المستودع' : 'Open the full repo URL after 45s',
            detail: isAr
              ? 'انتظر 30 إلى 60 ثانية حتى يظهر مربع الرابط الأخضر أعلى صفحة Pages، ثم افتح الرابط الكامل بالأسفل (مع اسم المستودع) واضغط Ctrl+Shift+R لتحديث الكاش.'
              : 'Wait 30–60 seconds for the live banner in Pages settings, then open the full URL below and hard-refresh (Ctrl+Shift+R).',
          },
        ]
      : [
          {
            num: 1,
            title: isAr ? 'ادفع التحديث الجديد للمستودع (Push)' : 'Push the updated workspace to GitHub',
            detail: isAr
              ? 'تم مسح ملفات GitHub Actions القديمة المسببة للأخطاء، وتوليد مجلد docs/ نظيف يحتوي على index.html و 404.html و .nojekyll جاهز للعمل فوراً.'
              : 'Conflicting GitHub Actions workflows were cleaned and a fresh self-contained /docs folder (index.html, 404.html, .nojekyll) was built automatically.',
          },
          {
            num: 2,
            title: isAr ? 'تأكد أن المستودع Public' : 'Confirm repository is Public',
            detail: isAr
              ? 'افتح Settings ← General ← Danger Zone وتأكد أن المستودع Public لكي يتمكن GitHub Pages من النشر المجاني.'
              : 'Check Settings -> General -> Danger Zone and make sure the repository visibility is Public.',
          },
          {
            num: 3,
            title: isAr ? 'اختر المجلد /docs وليس /(root)!' : 'Select folder /docs (NOT /(root))!',
            detail: isAr
              ? 'افتح Settings ← Pages ← Deploy from a branch، اختر الفرع main ثم غيّر المجلد من /(root) إلى /docs ثم اضغط Save. (اختيار /(root) في مستودع التطوير هو السبب المباشر للصفحة البيضاء!).'
              : 'Open Settings -> Pages -> Deploy from a branch, pick main and change folder from /(root) to /docs, then click Save.',
          },
          {
            num: 4,
            title: isAr ? 'افتح الرابط بعد دقيقة بدون كاش قديم' : 'Open your live URL after 60 seconds',
            detail: isAr
              ? 'بعد دقيقة واحدة افتح الرابط الكامل المتولد بالأسفل واضغط تحديث قسري (Ctrl+Shift+R أو في نافذة خاصة Incognito).'
              : 'Wait ~60 seconds, then visit the generated URL below in a fresh tab or hard-refresh.',
          },
        ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto studio-scrollbar rounded-xl bg-[#16161A] border border-[#2D2D36] text-[#F4F4F5] shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#272730] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white leading-snug truncate">
              {isAr ? 'مركز نشر الموقع على GitHub Pages' : 'GitHub Pages Publishing Center'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              {isAr
                ? 'ملف index.html واحد مستقل بدون أخطاء بناء · خالٍ من الصفحة البيضاء وخطأ 404'
                : 'Self-contained single index.html · Zero build errors · No blank page or 404'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-5">
          {/* Primary Download Strip */}
          <div className="rounded-lg border border-[#2C2C36] bg-[#1E1E24] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA]">
              <span className="font-semibold text-white">
                {isAr ? '1. حمّل ملفات الموقع الجاهزة للنشر الفوري' : '1. Download Ready-to-Publish Files'}
              </span>
              <span className="font-mono tabular-nums text-[11px]">
                index.html · 404.html · .nojekyll
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={downloadingHtml}
                onClick={handleDownloadIndexHtml}
                className="px-4 py-2.5 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {downloadingHtml ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isAr ? 'تحميل ملف index.html واحد لـ GitHub' : 'Download Single index.html'}
                </span>
              </button>

              <button
                type="button"
                disabled={downloadingZip}
                onClick={handleDownloadGitHubZip}
                className="px-4 py-2.5 rounded-lg bg-[#272730] hover:bg-[#32323E] border border-[#3B3B48] disabled:opacity-60 text-[#F4F4F5] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {downloadingZip ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderArchive className="w-4 h-4" />
                )}
                <span>
                  {isAr ? 'تحميل حزمة النشر الكاملة (ZIP)' : 'Download Full Package (ZIP)'}
                </span>
              </button>
            </div>
          </div>

          {/* Publish Path Switcher */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                {isAr ? '2. اختر طريقة الرفع واتبع الخطوات' : '2. Choose Upload Method & Follow Steps'}
              </span>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111115] border border-[#272730]">
                <button
                  type="button"
                  onClick={() => setPublishPath('single-root')}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    publishPath === 'single-root'
                      ? 'bg-[#272730] text-white'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {isAr ? 'رفع index.html في main / root' : 'Upload index.html (main / root)'}
                </button>
                <button
                  type="button"
                  onClick={() => setPublishPath('repo-docs')}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    publishPath === 'repo-docs'
                      ? 'bg-[#272730] text-white'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {isAr ? 'نفس المستودع عبر main / docs' : 'Same Repo via main / docs'}
                </button>
              </div>
            </div>

            {/* Interactive 4-Step Checklist */}
            <div className="rounded-lg border border-[#272730] divide-y divide-[#25252E] overflow-hidden">
              {steps.map((step) => {
                const done = Boolean(checkedSteps[step.num]);
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => toggleStep(step.num)}
                    className={`w-full text-start px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      done ? 'bg-[#16221C]' : 'bg-[#19191F] hover:bg-[#202028]'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#71717A]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span className="font-mono tabular-nums text-[#71717A]">0{step.num}.</span>
                        <span className={done ? 'line-through text-[#A1A1AA]' : ''}>
                          {step.title}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#A1A1AA] leading-relaxed mt-1">
                        {step.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live GitHub Pages URL Builder (prevents 404 mistake) */}
          <div className="rounded-lg border border-[#2C2C36] bg-[#1B1B21] p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Globe className="w-4 h-4 text-[#0084ff]" />
              <span>
                {isAr
                  ? '3. مولّد رابط موقعك الصحيح (لتجنب خطأ 404)'
                  : '3. Exact GitHub Pages URL Builder'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" dir="ltr">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[#A1A1AA]">GitHub Username</span>
                <input
                  type="text"
                  value={githubUser}
                  onChange={(e) => setGithubUser(e.target.value)}
                  placeholder="your-username"
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-[#2F2F3A] text-xs font-mono text-white focus:outline-none focus:border-[#0084ff]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[#A1A1AA]">Repository Name</span>
                <input
                  type="text"
                  value={githubRepo}
                  onChange={(e) => setGithubRepo(e.target.value)}
                  placeholder="lama-design-studio"
                  className="px-3 py-2 rounded-lg bg-[#111115] border border-[#2F2F3A] text-xs font-mono text-white focus:outline-none focus:border-[#0084ff]"
                />
              </label>
            </div>

            <div
              dir="ltr"
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#111115] border border-[#2A2A34]"
            >
              <span className="text-xs font-mono text-[#7DD3FC] truncate">{computedPagesUrl}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-2.5 py-1 rounded bg-[#24242E] hover:bg-[#31313F] text-[11px] font-semibold text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
                {cleanUser && (
                  <a
                    href={computedPagesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded bg-[#0084ff] hover:bg-[#0073e6] text-[11px] font-semibold text-white flex items-center gap-1 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فتح' : 'Open'}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Root-Cause Diagnostic Table */}
          <div className="rounded-lg border border-[#272730] bg-[#141418] p-3.5 text-[11.5px] text-[#A1A1AA] flex flex-col gap-2">
            <div className="text-xs font-bold text-white">
              {isAr
                ? 'لماذا كانت تظهر الصفحة البيضاء أو خطأ 404 سابقاً؟'
                : 'Why did a blank page or 404 appear before?'}
            </div>
            <div className="grid grid-cols-1 gap-1.5 leading-relaxed">
              <div>
                <strong className="text-[#E4E4E7]">{isAr ? 'صفحة بيضاء: ' : 'Blank page: '}</strong>
                {isAr
                  ? 'نشر مجلد المشروع الخام عبر main / (root) يجعل المتصفح يحاول قراءة ملف TypeScript غير مبني. الحل: إما رفع ملف index.html المستقل وحده في /(root)، أو اختيار المجلد /docs عند رفع المستودع الكامل.'
                  : 'Serving raw source files from main / (root) fails because browsers cannot run unbuilt TypeScript. Upload the standalone index.html to /(root) OR select /docs for the full repo.'}
              </div>
              <div>
                <strong className="text-[#E4E4E7]">{isAr ? 'خطأ 404: ' : '404 Error: '}</strong>
                {isAr
                  ? 'يحدث عند نسيان تفعيل Branch من None إلى main، أو أن المستودع Private، أو فتح الرابط بدون اسم المستودع في النهاية.'
                  : 'Happens when Branch is still None, the repository is Private, or the repository name is missing from the URL.'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
