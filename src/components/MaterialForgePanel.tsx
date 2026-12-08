import React from 'react';
import { Layers, Maximize2, Minimize2, X } from 'lucide-react';
import { MaterialForgeWorkspace } from '../forge/MaterialForgeWorkspace';
import { ProceduralVectorTextureConfig } from '../utils/proceduralVectorTextures';

interface MaterialForgePanelProps {
  panelWidth: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onAddGeneratedToLibrary: (title: string, dataUrl: string) => void;
  proceduralTexture: ProceduralVectorTextureConfig;
  onChangeProceduralTexture: (next: ProceduralVectorTextureConfig) => void;
  onInsertVectorSvgToCanvas: (svgMarkup: string, label: string) => void;
  onCaptureActiveLayerCanvas: () => HTMLCanvasElement | null;
  onInsertThreeLayersIntoCanvas: (layers: { label: string; svgMarkup: string }[]) => void;
  onApplyProceduralTo3D: (config: ProceduralVectorTextureConfig) => void;
  onExportHtmlCode: (svgMarkup: string, title: string) => void;
  onClose: () => void;
}

export const MaterialForgePanel: React.FC<MaterialForgePanelProps> = ({
  panelWidth,
  isExpanded,
  onToggleExpand,
  onAddGeneratedToLibrary,
  proceduralTexture,
  onChangeProceduralTexture,
  onInsertVectorSvgToCanvas,
  onCaptureActiveLayerCanvas,
  onInsertThreeLayersIntoCanvas,
  onApplyProceduralTo3D,
  onExportHtmlCode,
  onClose,
}) => {
  return (
    <section
      style={{ width: `${panelWidth}px` }}
      dir="rtl"
      className="flex flex-col shrink-0 h-full bg-[#0B0B0C] text-[#F4F4F5] border-r border-[#27272A] select-none overflow-hidden"
    >
      {/* Standalone Monochrome Header for Material Maker */}
      <div className="px-3 py-2 bg-[#09090B] border-b border-[#27272A] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-white text-[#09090B] flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold text-white leading-tight truncate">
              صانع المتيريال · الخامات المتجهة SVG و PBR
            </div>
            <div className="text-[9.5px] text-[#A1A1AA] leading-tight truncate">
              خامات متجهة إجرائية (مضلعات + تدرجات + خطوط) وتطبيقها على مجسمات 3D
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'إعادة الحجم العادي' : 'توسيع مساحة صانع المتيريال'}
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="إغلاق صانع المتيريال"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Monochrome Material Forge Workspace */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <MaterialForgeWorkspace
          compact={panelWidth < 740}
          onSendToStudioLibrary={onAddGeneratedToLibrary}
          proceduralTexture={proceduralTexture}
          onChangeProceduralTexture={onChangeProceduralTexture}
          onInsertVectorSvgToCanvas={onInsertVectorSvgToCanvas}
          onCaptureActiveLayerCanvas={onCaptureActiveLayerCanvas}
          onInsertThreeLayersIntoCanvas={onInsertThreeLayersIntoCanvas}
          onApplyProceduralTo3D={onApplyProceduralTo3D}
          onExportHtmlCode={onExportHtmlCode}
        />
      </div>
    </section>
  );
};
