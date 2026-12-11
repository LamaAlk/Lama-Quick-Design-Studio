import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class StudioErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error || 'Unexpected error'),
    };
  }

  componentDidCatch(error: unknown) {
    console.error('Lama Studio runtime error:', error);
  }

  handleResetStorageAndReload = () => {
    try {
      window.localStorage.clear();
    } catch {
      // ignore storage restrictions
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-[#141418] text-[#F4F4F5] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-xl border border-[#2E2E36] bg-[#1C1C22] p-6 flex flex-col gap-4">
          <div className="text-base font-bold text-white">
            حدث خطأ مؤقت أثناء تشغيل الاستوديو
          </div>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            تم إيقاف الشاشة البيضاء تلقائيًا لحماية جلستك. يمكنك إعادة التحميل أو تصفير البيانات
            المحلية المؤقتة لتشغيل التطبيق فورًا.
          </p>
          <pre
            dir="ltr"
            className="text-[11px] font-mono bg-[#111115] border border-[#2A2A32] rounded-lg p-3 text-[#FCA5A5] overflow-x-auto whitespace-pre-wrap break-words"
          >
            {this.state.message}
          </pre>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 py-2 px-3 rounded-lg bg-[#0084ff] hover:bg-[#0073e6] text-white text-xs font-bold cursor-pointer"
            >
              إعادة التحميل
            </button>
            <button
              type="button"
              onClick={this.handleResetStorageAndReload}
              className="flex-1 py-2 px-3 rounded-lg bg-[#27272F] hover:bg-[#32323D] border border-[#3A3A46] text-[#E4E4E7] text-xs font-semibold cursor-pointer"
            >
              تصفير الذاكرة المؤقتة وإعادة الفتح
            </button>
          </div>
        </div>
      </div>
    );
  }
}

const win = window as unknown as { __LAMA_APP_MOUNTED__?: boolean };
if (!win.__LAMA_APP_MOUNTED__) {
  win.__LAMA_APP_MOUNTED__ = true;
  createRoot(document.getElementById('root')!).render(
    <StudioErrorBoundary>
      <App />
    </StudioErrorBoundary>
  );
}
