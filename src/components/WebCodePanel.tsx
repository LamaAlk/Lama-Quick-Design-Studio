import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileCode2, RefreshCw } from 'lucide-react';
import { EditorPage } from '../types/editor';
import { buildWebPage, downloadWebPackage, WebPageBuild } from '../utils/webPageExport';

interface WebCodePanelProps {
  page: EditorPage;
  revision: number;
}

/** تبويب «كود HTML»: يحوّل رسومات الصفحة إلى كود مقروء مع معاينة وتنزيل */
export const WebCodePanel: React.FC<WebCodePanelProps> = ({ page, revision }) => {
  const [build, setBuild] = useState<WebPageBuild | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  const regenerate = useCallback(() => {
    try {
      setError('');
      setBuild(buildWebPage(page, page.name || 'تصميم'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر التحويل');
    }
  }, [page]);

  // تحديث تلقائي عند فتح التبويب وعند تغيّر الرسم
  useEffect(() => {
    const t = window.setTimeout(regenerate, 120);
    return () => window.clearTimeout(t);
  }, [regenerate, revision]);

  useLayoutEffect(() => {
    const el = previewBoxRef.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      setScale(Math.min(1, (r.width - 16) / page.width, (r.height - 16) / page.height));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page.width, page.height]);

  const handleCopy = () => {
    if (!build) return;
    navigator.clipboard?.writeText(build.html).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const handleDownloadZip = async () => {
    if (!build) return;
    setBusy(true);
    try {
      await downloadWebPackage(page, build);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadHtml = () => {
    if (!build) return;
    const blob = new Blob([build.previewHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const btn =
    'h-7 px-2.5 rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text)] flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap';

  return (
    <div dir="rtl" className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--studio-bg)]">
      <div className="shrink-0 flex flex-wrap items-center gap-1.5 px-2 py-1.5 border-b border-[var(--studio-border)] bg-[var(--studio-panel-alt)]">
        <button type="button" onClick={regenerate} className={btn} title="إعادة توليد الكود من الرسم الحالي">
          <RefreshCw className="w-3 h-3" />
          <span>تحديث</span>
        </button>
        <button type="button" onClick={handleCopy} disabled={!build} className={btn}>
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          <span>نسخ الكود</span>
        </button>
        <button type="button" onClick={handleDownloadHtml} disabled={!build} className={btn} title="ملف HTML واحد والصور مضمّنة داخله">
          <FileCode2 className="w-3 h-3" />
          <span>تنزيل HTML</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={!build || busy}
          className={`${btn} !bg-[#1F1F1F] !text-white !border-[#1F1F1F]`}
          title="حزمة: index.html + صور الطبقات + design.png + layers.json + تعليمات للذكاء الاصطناعي"
        >
          <Download className="w-3 h-3" />
          <span>{busy ? 'يجهّز…' : 'تنزيل الكود والتصميم (للذكاء الاصطناعي)'}</span>
        </button>
        <span className="ms-auto text-[var(--studio-text-muted)] font-mono" dir="ltr">
          {Math.round(page.width)}×{Math.round(page.height)} · {build ? build.assets.length : 0} img
        </span>
      </div>

      {error && <div className="px-3 py-1 text-rose-600">{error}</div>}

      <div className="flex-1 min-h-0 grid grid-cols-2">
        <pre
          dir="ltr"
          className="m-0 min-h-0 overflow-auto p-3 bg-[#141518] text-[#e6e6e6] font-mono text-[11px] leading-[16px] whitespace-pre select-text"
        >
          {build?.html ?? ''}
        </pre>
        <div ref={previewBoxRef} className="relative min-h-0 overflow-hidden flex items-center justify-center bg-[var(--studio-bg)]">
          {build && (
            <div
              dir="ltr"
              style={{
                width: page.width * scale,
                height: page.height * scale,
              }}
              className="relative overflow-hidden shadow-lg bg-white"
            >
              <iframe
                title="معاينة الصفحة"
                srcDoc={build.previewHtml}
                style={{
                  width: page.width,
                  height: page.height,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                  border: 0,
                  display: 'block',
                  position: 'absolute',
                  left: 0,
                  top: 0,
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
