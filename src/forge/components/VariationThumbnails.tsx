import React, { useEffect, useState } from 'react';
import { MaterialVariation, MotifConfig } from '../types/studio';
import { renderPBRMaps } from '../engine/textureEngine';

interface VariationThumbnailsProps {
  variations: MaterialVariation[];
  activeId: string;
  motif: MotifConfig;
  onSelect: (variation: MaterialVariation) => void;
}

export const VariationThumbnails: React.FC<VariationThumbnailsProps> = ({
  variations,
  activeId,
  motif,
  onSelect,
}) => {
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const nextThumbs: Record<string, string> = {};

    // Render crisp 96x96 preview thumbnails asynchronously across micro-frames so UI stays 60fps
    let idx = 0;
    const renderNext = () => {
      if (cancelled || idx >= variations.length) return;
      const v = variations[idx];
      const maps = renderPBRMaps(v, motif, 96);
      nextThumbs[v.id] = maps.albedo.toDataURL('image/jpeg', 0.88);
      idx++;
      if (idx === variations.length) {
        setThumbs({ ...nextThumbs });
      } else {
        requestAnimationFrame(renderNext);
      }
    };

    requestAnimationFrame(renderNext);
    return () => {
      cancelled = true;
    };
  }, [variations, motif]);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {variations.map((v) => {
        const isActive = v.id === activeId;
        const thumbUrl = thumbs[v.id];
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => onSelect(v)}
            className={`group text-right rounded-md overflow-hidden border transition-colors cursor-pointer ${
              isActive
                ? 'border-[#F4F4F5] bg-[#202023]'
                : 'border-white/8 bg-[#1A1A1C] hover:border-white/20'
            }`}
          >
            <div className="relative aspect-[16/10] w-full bg-[#111113] overflow-hidden">
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={v.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full"
                  style={{
                    background: `linear-gradient(135deg, ${v.baseColor} 0%, ${v.secondaryColor} 100%)`,
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <span className="absolute bottom-1.5 right-2 text-[11px] font-mono tabular-nums text-white/90">
                {String(v.index).padStart(2, '0')}
              </span>
            </div>
            <div className="px-2.5 py-2">
              <div className="text-xs font-medium text-[#F2F3F5] truncate">
                {v.name}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9CA3AF] truncate">
                {v.variationNote}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
