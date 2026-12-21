import React from 'react';
import { CircleMinus, CirclePlus, Minus, Spline, Triangle, Unlink2 } from 'lucide-react';

export interface VectorPointToolsProps {
  vectorPenPointCount: number;
  /** null = لا توجد نقطة محددة */
  selectedPointCurved: boolean | null;
  selectedPointSharp: boolean;
  onAddVectorPoint: () => void;
  onRemoveVectorPoint: () => void;
  onSetCornerState: (state: 'sharp' | 'smooth') => void;
  onSeparateVectorPoint: () => void;
  onCutVectorSegment: () => void;
}

/** أزرار النقاط داخل الشريط العمودي بين الكانفاس والطبقات */
export const VectorPointStrip: React.FC<VectorPointToolsProps> = (p) => {
  const none = p.selectedPointCurved === null;
  const tools = [
    { label: 'إضافة', title: 'إضافة نقطة', Icon: CirclePlus, run: p.onAddVectorPoint, off: p.vectorPenPointCount < 2 },
    { label: 'إزالة', title: 'إزالة نقطة', Icon: CircleMinus, run: p.onRemoveVectorPoint, off: none || p.vectorPenPointCount <= 2 },
    { label: 'حادة', title: 'زاوية حادة', Icon: Triangle, run: () => p.onSetCornerState('sharp'), off: none, on: p.selectedPointSharp },
    { label: 'منحنية', title: 'زاوية منحنية', Icon: Spline, run: () => p.onSetCornerState('smooth'), off: none, on: p.selectedPointCurved === true },
    { label: 'فصل', title: 'فصل نقطة', Icon: Unlink2, run: p.onSeparateVectorPoint, off: none },
    { label: 'قطع', title: 'قطع خط', Icon: Minus, run: p.onCutVectorSegment, off: none },
  ];
  return (
    <div className="flex-1 min-h-0 w-full flex flex-col items-center gap-0.5">
      {tools.map(({ label, title, Icon, run, off, on }) => (
        <button
          key={title}
          type="button"
          disabled={off}
          onClick={run}
          title={title}
          aria-label={title}
          className={`w-9 flex-1 min-h-0 max-h-10 rounded flex flex-col items-center justify-center gap-px transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
            on ? 'bg-black/10' : 'hover:bg-black/5'
          } text-[var(--studio-strip-text)]`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[8px] font-semibold leading-none">{label}</span>
        </button>
      ))}
    </div>
  );
};
