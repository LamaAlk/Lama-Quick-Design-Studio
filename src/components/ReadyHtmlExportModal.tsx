import React, { useEffect, useMemo, useState } from 'react';
import { buildReadyHtmlCode } from '../utils/revolve3DSvg';
import { Check, Code2, Copy, Download, Eye, FileCode2, X } from 'lucide-react';

export interface ReadyHtmlSourceItem {
  id: 'custom' | 'active-vector' | 'full-page';
  label: string;
  description: string;
  markup: string;
  title: string;
}

interface ReadyHtmlExportModalProps {
  open: boolean;
  sources: ReadyHtmlSourceItem[];
  initialSourceId?: ReadyHtmlSourceItem['id'];
  onClose: () => void;
}

export const ReadyHtmlExportModal: React.FC<ReadyHtmlExportModalProps> = ({
  open,
  sources,
  initialSourceId,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<ReadyHtmlSourceItem['id']>(
    initialSourceId ?? sources[0]?.id ?? 'full-page'
  );
  useEffect(() => {
    if (open) {
      setSelectedId(initialSourceId ?? sources[0]?.id ?? 'full-page');
    }
  }, [open, initialSourceId, sources]);
  const [background, setBackground] = useState<'dark' | 'light' | 'transparent'>('dark');
  const [interactiveTilt, setInteractiveTilt] = useState<boolean>(true);
  const [responsiveCenter, setResponsiveCenter] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('code');
  const [copied, setCopied] = useState(false);

  const activeSource = useMemo(() => {
    const found = sources.find((s) => s.id === selectedId);
    return found ?? sources[0] ?? null;
  }, [sources, selectedId]);

  const htmlCode = useMemo(() => {
    if (!activeSource) return '';
    return buildReadyHtmlCode(activeSource.markup, activeSource.title, {
      background,
      interactiveTilt,
      responsiveCenter,
    });
  }, [activeSource, background, interactiveTilt, responsiveCenter]);

  const kbSize = useMemo(
    () => (new TextEncoder().encode(htmlCode).length / 1024).toFixed(1),
    [htmlCode]
  );

  if (!open || !activeSource) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lama-design-${activeSource.id}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      onClick={onClose}
      dir="rtl"
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] bg-[var(--studio-panel)] border border-[var(--studio-border)] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[var(--studio-text)]"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--studio-border)] flex items-center justify-between gap-2 bg-[var(--studio-topbar)]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#1F1F1F] text-white flex items-center justify-center shrink-0">
              <FileCode2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13px] font-bold truncate">
                استخراج كود HTML جاهز (Standalone HTML + SVG)
              </h2>
              <p className="text-[10px] text-[var(--studio-text-muted)] truncate">
                كود HTML نقي ومستقل جاهز للنسخ أو التنزيل والفتح مباشرة في أي متصفح
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-mono text-[10px] font-bold"
            >
              {kbSize} KB
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-[var(--studio-surface-hover)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Source Selector + Options */}
        <div className="px-4 py-2.5 border-b border-[var(--studio-border)] bg-[var(--studio-panel-alt)] flex flex-col gap-2">
          {sources.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {sources.map((src) => {
                const active = src.id === activeSource.id;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setSelectedId(src.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0084ff] border-[#0084ff] text-white'
                        : 'bg-[var(--studio-surface)] border-[var(--studio-border)] text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                    }`}
                  >
                    {src.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[var(--studio-surface)] p-0.5 rounded-md border border-[var(--studio-border)]">
                {(['dark', 'light', 'transparent'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBackground(bg)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                      background === bg
                        ? 'bg-[#1F1F1F] text-white'
                        : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                    }`}
                  >
                    {bg === 'dark' ? 'خلفية داكنة' : bg === 'light' ? 'خلفية فاتحة' : 'شفافة'}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={interactiveTilt}
                  onChange={(e) => setInteractiveTilt(e.target.checked)}
                  className="accent-[#0084ff]"
                />
                <span>تفاعل ميلان 3D بالماوس</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={responsiveCenter}
                  onChange={(e) => setResponsiveCenter(e.target.checked)}
                  className="accent-[#0084ff]"
                />
                <span>توسيط متجاوب</span>
              </label>
            </div>

            <div className="flex items-center gap-1 bg-[var(--studio-surface)] p-0.5 rounded-md border border-[var(--studio-border)]">
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  viewMode === 'code'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)]'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>الكود</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-[#0084ff] text-white'
                    : 'text-[var(--studio-text-muted)]'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>معاينة حية</span>
              </button>
            </div>
          </div>
        </div>

        {/* Code / Live HTML Preview Body */}
        <div className="flex-1 min-h-[260px] max-h-[46vh] overflow-hidden bg-[#0B0B0C] flex flex-col">
          {viewMode === 'code' ? (
            <textarea
              readOnly
              dir="ltr"
              value={htmlCode}
              className="w-full h-full min-h-[260px] p-3 bg-[#0B0B0C] text-[#E4E4E7] font-mono text-[11px] leading-relaxed resize-none focus:outline-none studio-scrollbar"
            />
          ) : (
            <iframe
              title="Ready HTML Preview"
              srcDoc={htmlCode}
              sandbox="allow-scripts"
              className="w-full h-full min-h-[260px] border-0 bg-transparent"
            />
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-[var(--studio-border)] bg-[var(--studio-topbar)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10.5px] text-[var(--studio-text-muted)]">
            {activeSource.description}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-[var(--studio-border)] bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم نسخ الكود ✓' : 'نسخ كود HTML'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="px-3.5 py-1.5 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل ملف HTML جاهز</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
