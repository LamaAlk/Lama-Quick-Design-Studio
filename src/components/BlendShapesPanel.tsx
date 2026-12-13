import React, { useEffect, useState } from 'react';
import { EditorLayer } from '../types/editor';

interface BlendShapesPanelProps {
  layers: EditorLayer[];
  activeLayerId: string | null;
  onBlend: (idA: string, idB: string, steps: number) => void;
}

/** مزج شكلين (Blend): الشكل الأول يتكرر ويتحول تدريجياً إلى الثاني */
export const BlendShapesPanel: React.FC<BlendShapesPanelProps> = ({ layers, activeLayerId, onBlend }) => {
  const [idA, setIdA] = useState('');
  const [idB, setIdB] = useState('');
  const [steps, setSteps] = useState(8);

  useEffect(() => {
    const ids = layers.map((l) => l.id);
    const a = ids.includes(idA) ? idA : activeLayerId && ids.includes(activeLayerId) ? activeLayerId : ids[0] ?? '';
    const b = ids.includes(idB) && idB !== a ? idB : ids.find((x) => x !== a) ?? '';
    if (a !== idA) setIdA(a);
    if (b !== idB) setIdB(b);
  }, [layers, activeLayerId, idA, idB]);

  const label = (l: EditorLayer, i: number) => `${layers.length - i}. ${l.name}`;
  const sel =
    'flex-1 min-w-0 px-1 py-1 rounded border border-[var(--studio-border)] bg-[var(--studio-input)] text-[10px]';

  return (
    <div dir="rtl" className="m-2 mb-0 rounded-lg p-2 border border-[var(--studio-border)] bg-[var(--studio-panel)] flex flex-col gap-1.5 text-[10px]">
      <div className="flex items-center justify-between">
        <span className="font-bold text-[10.5px]">مزج شكلين (Blend)</span>
        <span className="text-[var(--studio-text-muted)]">{layers.length} شكل</span>
      </div>
      {layers.length < 2 ? (
        <div className="text-[var(--studio-text-muted)] leading-snug">
          أضف شكلين فيكتور (من الأشكال أو البنتول) ثم اخترهما هنا ليتكرر الأول ويتحول تدريجياً إلى الثاني.
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1">
            <span className="w-10 shrink-0">الأول</span>
            <select value={idA} onChange={(e) => setIdA(e.target.value)} className={sel}>
              {layers.map((l, i) => (
                <option key={l.id} value={l.id}>
                  {label(l, i)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-10 shrink-0">الثاني</span>
            <select value={idB} onChange={(e) => setIdB(e.target.value)} className={sel}>
              {layers.map((l, i) => (
                <option key={l.id} value={l.id} disabled={l.id === idA}>
                  {label(l, i)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5" dir="ltr">
            <input
              type="range"
              min={1}
              max={100}
              value={Math.min(100, steps)}
              onChange={(e) => setSteps(Number(e.target.value))}
              className="flex-1 studio-slider"
            />
            <input
              type="number"
              min={1}
              max={500}
              value={steps}
              onChange={(e) => setSteps(Math.max(1, Number(e.target.value) || 1))}
              className="w-12 px-1 py-0.5 rounded border border-[var(--studio-border)] bg-[var(--studio-input)] font-mono text-center"
            />
            <span dir="rtl" className="shrink-0">خطوات</span>
          </div>
          <button
            type="button"
            disabled={!idA || !idB || idA === idB}
            onClick={() => onBlend(idA, idB, steps)}
            className="w-full py-1.5 rounded-md bg-[#1F1F1F] text-white font-bold disabled:opacity-40 cursor-pointer"
          >
            إنشاء المزج
          </button>
        </>
      )}
    </div>
  );
};
