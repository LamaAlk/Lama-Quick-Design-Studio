import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Images,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import {
  LightingPresetId,
  MaterialCategory,
  MaterialVariation,
  MedallionConfig,
  MotifConfig,
  PBRCanvasSet,
  PBRChannelView,
  PreviewMeshShape,
  ReferenceMaterialImage,
  ShaderLightingConfig,
  StrapConfig,
  StudioSection,
  UserModelAsset,
  UserReferenceAsset,
} from './types/studio';
import {
  createSeededVariations,
  MATERIAL_CATEGORIES,
  renderPBRMaps,
} from './engine/textureEngine';
import {
  deleteUserModel,
  deleteUserReference,
  loadUserModels,
  loadUserReferences,
  readFileAsReferenceAsset,
  saveUserModel,
  saveUserReference,
} from './engine/userLibrary';
import { MaterialViewport3D } from './components/MaterialViewport3D';
import { StrapViewport3D, StrapViewportHandle } from './components/StrapViewport3D';
import { MedallionViewport3D } from './components/MedallionViewport3D';
import { InspectorPanel, QuickUploadTarget } from './components/InspectorPanel';
import { ExportStudioView } from './components/ExportStudioView';
import { ReferencesModelsView } from './components/ReferencesModelsView';
import { ProceduralVectorTextureStudio } from './components/ProceduralVectorTextureStudio';
import {
  DEFAULT_PROCEDURAL_TEXTURE_CONFIG,
  ProceduralVectorTextureConfig,
} from '../utils/proceduralVectorTextures';

interface MaterialForgeWorkspaceProps {
  compact?: boolean;
  onSendToStudioLibrary: (title: string, dataUrl: string) => void;
  proceduralTexture?: ProceduralVectorTextureConfig;
  onChangeProceduralTexture?: (next: ProceduralVectorTextureConfig) => void;
  onInsertVectorSvgToCanvas?: (svgMarkup: string, label: string) => void;
  onCaptureActiveLayerCanvas?: () => HTMLCanvasElement | null;
  onInsertThreeLayersIntoCanvas?: (layers: { label: string; svgMarkup: string }[]) => void;
  onApplyProceduralTo3D?: (config: ProceduralVectorTextureConfig) => void;
  onExportHtmlCode?: (svgMarkup: string, title: string) => void;
}

const DEFAULT_LIGHTING: ShaderLightingConfig = {
  preset: 'studio',
  keyIntensity: 1.6,
  keyColor: '#ffffff',
  keyAzimuth: 38,
  keyElevation: 48,
  fillIntensity: 0.72,
  rimIntensity: 0.95,
  envIntensity: 1.15,
  exposure: 1.08,
  roughnessScale: 1.0,
  metalnessOffset: 0.0,
  displacementScale: 0.14,
  normalStrength: 1.25,
  clearcoat: 0.08,
  sheen: 0.6,
  anisotropy: 0.25,
};

const LIGHTING_PRESET_MAP: Record<LightingPresetId, Partial<ShaderLightingConfig>> = {
  studio: {
    preset: 'studio',
    keyIntensity: 1.6,
    keyColor: '#ffffff',
    keyAzimuth: 38,
    keyElevation: 48,
    fillIntensity: 0.72,
    rimIntensity: 0.95,
    envIntensity: 1.15,
    exposure: 1.08,
  },
  golden: {
    preset: 'golden',
    keyIntensity: 2.05,
    keyColor: '#f4f4f5',
    keyAzimuth: 62,
    keyElevation: 24,
    fillIntensity: 0.45,
    rimIntensity: 1.6,
    envIntensity: 0.95,
    exposure: 1.1,
  },
  daylight: {
    preset: 'daylight',
    keyIntensity: 1.7,
    keyColor: '#fafafa',
    keyAzimuth: 22,
    keyElevation: 64,
    fillIntensity: 1.05,
    rimIntensity: 0.7,
    envIntensity: 1.35,
    exposure: 1.04,
  },
  noir: {
    preset: 'noir',
    keyIntensity: 2.35,
    keyColor: '#ffffff',
    keyAzimuth: 112,
    keyElevation: 32,
    fillIntensity: 0.18,
    rimIntensity: 1.9,
    envIntensity: 0.55,
    exposure: 1.0,
  },
};

const DEFAULT_MOTIF: MotifConfig = {
  enabled: false,
  preset: 'horse',
  customPrompt: '',
  customSvgPath: null,
  blendMode: 'fur_embed',
  scale: 0.85,
  repeat: 1,
  strength: 0.78,
  rotation: 0,
  contrast: 0.55,
};

const DEFAULT_STRAP: StrapConfig = {
  lengthPreset: 'medium',
  lengthCm: 34,
  widthMm: 20,
  thicknessMm: 3.0,
  pixelMode: true,
  pixelStandardDpi: 96,
  referenceImage: null,
  hardware: 'lobster_clasp',
  hardwareFinish: 'chrome',
  leatherPreset: 'obsidian_pebble',
  stitchColor: '#E4E4E7',
  showStitching: true,
  stiffness: 0.9,
  flexBending: 0.62,
  gravity: 9.8,
  damping: 0.985,
};

const DEFAULT_MEDALLION: MedallionConfig = {
  material: 'leather',
  manufacturingType: 'layered_applique',
  shape: 'round',
  elementPreset: 'horse',
  elementImage: null,
  materialReferenceImage: null,
  attachedStrapEnabled: true,
  strapLengthPreset: 'medium',
  strapLengthCm: 34,
  strapWidthMm: 20,
  medallionDiameterCm: 6.5,
  pixelMode: true,
  pixelStandardDpi: 96,
  baseColor: '#222225',
  accentColor: '#E4E4E7',
  stitchColor: '#D4D4D8',
  hardware: 'split_keyring',
  hardwareFinish: 'chrome',
  elementScale: 0.85,
  reliefDepth: 0.72,
  thicknessMm: 5.2,
};

export const MaterialForgeWorkspace: React.FC<MaterialForgeWorkspaceProps> = ({
  compact = false,
  onSendToStudioLibrary,
  proceduralTexture: controlledProceduralTexture,
  onChangeProceduralTexture,
  onInsertVectorSvgToCanvas,
  onCaptureActiveLayerCanvas,
  onInsertThreeLayersIntoCanvas,
  onApplyProceduralTo3D,
  onExportHtmlCode,
}) => {
  const [section, setSection] = useState<StudioSection>('vector_svg');
  const [localProceduralTexture, setLocalProceduralTexture] =
    useState<ProceduralVectorTextureConfig>(DEFAULT_PROCEDURAL_TEXTURE_CONFIG);
  const activeProceduralTexture = controlledProceduralTexture ?? localProceduralTexture;
  const handleProceduralTextureChange =
    onChangeProceduralTexture ?? setLocalProceduralTexture;
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [quickSending, setQuickSending] = useState(false);
  const [quickSent, setQuickSent] = useState(false);
  const [quickDownloading, setQuickDownloading] = useState(false);

  // User Library State (My References & 3D Models)
  const [userReferences, setUserReferences] = useState<UserReferenceAsset[]>([]);
  const [userModels, setUserModels] = useState<UserModelAsset[]>([]);
  const [activeCustomModelId, setActiveCustomModelId] = useState<string | null>(null);

  // Section 1 State
  const [category, setCategory] = useState<MaterialCategory>('cowhide');
  const [materialPrompt, setMaterialPrompt] = useState('');
  const [referenceImage, setReferenceImage] = useState<ReferenceMaterialImage | null>(null);
  const [variations, setVariations] = useState<MaterialVariation[]>(() =>
    createSeededVariations('cowhide', 202611),
  );
  const [activeVariationId, setActiveVariationId] = useState<string>(
    () => variations[0]?.id ?? '',
  );
  const [motif, setMotif] = useState<MotifConfig>(DEFAULT_MOTIF);
  const [meshShape, setMeshShape] = useState<PreviewMeshShape>('orb');
  const [channelView, setChannelView] = useState<PBRChannelView>('lit');

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  // Section 2 State
  const [strapConfig, setStrapConfig] = useState<StrapConfig>(DEFAULT_STRAP);
  const strapViewportRef = useRef<StrapViewportHandle | null>(null);

  // Section 3 (Medallion) State
  const [medallionConfig, setMedallionConfig] = useState<MedallionConfig>(DEFAULT_MEDALLION);

  // Shader Lighting State
  const [lighting, setLighting] = useState<ShaderLightingConfig>(DEFAULT_LIGHTING);

  useEffect(() => {
    void loadUserReferences().then((refs) => setUserReferences(refs));
    void loadUserModels().then((mods) => {
      setUserModels(mods);
      if (mods.length > 0) {
        setActiveCustomModelId((prev) => prev ?? mods[0].id);
      }
    });
  }, []);

  const activeCustomModel = useMemo(
    () => userModels.find((m) => m.id === activeCustomModelId) ?? null,
    [userModels, activeCustomModelId],
  );

  const activeVariation = useMemo(
    () => variations.find((v) => v.id === activeVariationId) ?? variations[0],
    [variations, activeVariationId],
  );

  // Live 512x512 PBR Canvas Map Set synchronized with active variation & motif
  const [previewMaps, setPreviewMaps] = useState<PBRCanvasSet | null>(null);

  useEffect(() => {
    if (!activeVariation) return;
    const maps = renderPBRMaps(activeVariation, motif, 512);
    setPreviewMaps(maps);
  }, [activeVariation, motif]);

  const handleCategoryChange = useCallback((nextCategory: MaterialCategory) => {
    setCategory(nextCategory);
    setAiError(null);
    setAiSummary(null);
    const seeded = createSeededVariations(nextCategory, Date.now());
    setVariations(seeded);
    setActiveVariationId(seeded[0].id);

    const meta = MATERIAL_CATEGORIES.find((m) => m.id === nextCategory);
    if (meta) {
      setLighting((prev) => ({
        ...prev,
        displacementScale: meta.defaultDisplacement,
        sheen: meta.defaultSheen,
        anisotropy: nextCategory === 'spiral_wire' ? 0.72 : 0.2,
      }));
    }
  }, []);

  const handleSeedLocal = useCallback(() => {
    setAiError(null);
    setAiSummary('تم توليد 10 تنويعات إجرائية عشوائية بنجاح.');
    const seeded = createSeededVariations(category, Date.now() + Math.floor(Math.random() * 99999));
    setVariations(seeded);
    setActiveVariationId(seeded[0].id);
  }, [category]);

  const handleGenerateAI = useCallback(async () => {
    setIsGenerating(true);
    setAiError(null);
    try {
      const res = await fetch('/api/generate-variations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materialCategory: category,
          prompt: materialPrompt,
          motifEnabled: motif.enabled,
          motifPreset: motif.preset,
          motifCustomPrompt: motif.customPrompt,
          referenceImageBase64: referenceImage?.base64 ?? null,
          referenceImageMimeType: referenceImage?.mimeType ?? null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `تعذّر الطلب (${res.status})`);
      }

      if (Array.isArray(data.variations) && data.variations.length > 0) {
        setVariations(data.variations);
        setActiveVariationId(data.variations[0].id);
      }
      if (typeof data.motifSvgPath === 'string' && data.motifSvgPath.startsWith('M')) {
        setMotif((prev) => ({ ...prev, customSvgPath: data.motifSvgPath }));
      }
      setAiSummary(data.aiNotes || 'تم توليد 10 تنويعات خامات بالذكاء الاصطناعي.');
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'تعذّر الاتصال بخدمة التوليد بالذكاء الاصطناعي. يمكنك إعادة المحاولة أو استخدام التوليد العشوائي.',
      );
    } finally {
      setIsGenerating(false);
    }
  }, [category, materialPrompt, motif.enabled, motif.preset, motif.customPrompt, referenceImage]);

  const handleQuickSendToLibrary = useCallback(() => {
    if (!activeVariation || quickSending) return;
    setQuickSending(true);
    window.setTimeout(() => {
      try {
        const highRes = renderPBRMaps(activeVariation, motif, 1024);
        const dataUrl = highRes.albedo.toDataURL('image/png');
        onSendToStudioLibrary(`خامة — ${activeVariation.name}`, dataUrl);
        setQuickSent(true);
        window.setTimeout(() => setQuickSent(false), 1800);
      } finally {
        setQuickSending(false);
      }
    }, 20);
  }, [activeVariation, motif, onSendToStudioLibrary, quickSending]);

  const handleQuickDownloadTexture = useCallback(() => {
    if (!activeVariation || quickDownloading) return;
    setQuickDownloading(true);
    window.setTimeout(() => {
      try {
        const highRes = renderPBRMaps(activeVariation, motif, 4096);
        const slug =
          `${activeVariation.category}-${activeVariation.name}`
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'material-texture';
        highRes.albedo.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${slug}-albedo-4096x4096.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          }
          setQuickDownloading(false);
        }, 'image/png');
      } catch {
        setQuickDownloading(false);
      }
    }, 25);
  }, [activeVariation, motif, quickDownloading]);

  const handleMotifChange = useCallback((patch: Partial<MotifConfig>) => {
    setMotif((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStrapChange = useCallback((patch: Partial<StrapConfig>) => {
    setStrapConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleMedallionChange = useCallback((patch: Partial<MedallionConfig>) => {
    setMedallionConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleAddReferences = useCallback((items: UserReferenceAsset[]) => {
    setUserReferences((prev) => [...items, ...prev]);
    items.forEach((item) => {
      void saveUserReference(item);
    });
  }, []);

  const handleRemoveReference = useCallback((id: string) => {
    setUserReferences((prev) => prev.filter((item) => item.id !== id));
    void deleteUserReference(id);
  }, []);

  const handleToggleReferenceKind = useCallback((id: string) => {
    setUserReferences((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated: UserReferenceAsset = {
          ...item,
          kind: item.kind === 'material_ref' ? 'element_ref' : 'material_ref',
        };
        void saveUserReference(updated);
        return updated;
      }),
    );
  }, []);

  const handleApplyReferenceToTexture = useCallback((item: UserReferenceAsset) => {
    setReferenceImage({
      name: item.name,
      dataUrl: item.dataUrl,
      base64: item.base64,
      mimeType: item.mimeType,
    });
    setSection('texture');
  }, []);

  const handleApplyReferenceToMedallion = useCallback((item: UserReferenceAsset) => {
    setMedallionConfig((prev) => ({
      ...prev,
      elementImage: {
        name: item.name,
        dataUrl: item.dataUrl,
      },
    }));
    setSection('medallion');
  }, []);

  const handleApplyReferenceToMedallionMaterial = useCallback((item: UserReferenceAsset) => {
    setMedallionConfig((prev) => ({
      ...prev,
      materialReferenceImage: {
        name: item.name,
        dataUrl: item.dataUrl,
      },
    }));
    setSection('medallion');
  }, []);

  const handleApplyReferenceToStrap = useCallback((item: UserReferenceAsset) => {
    setStrapConfig((prev) => ({
      ...prev,
      referenceImage: {
        name: item.name,
        dataUrl: item.dataUrl,
      },
    }));
    setSection('strap');
  }, []);

  const handleQuickUploadReference = useCallback(
    async (file: File, target: QuickUploadTarget) => {
      const kind = target === 'medallion_element_ref' ? 'element_ref' : 'material_ref';
      const asset = await readFileAsReferenceAsset(file, kind);
      if (!asset) return;
      setUserReferences((prev) => [asset, ...prev]);
      void saveUserReference(asset);
      if (target === 'texture_ref') {
        setReferenceImage({
          name: asset.name,
          dataUrl: asset.dataUrl,
          base64: asset.base64,
          mimeType: asset.mimeType,
        });
      } else if (target === 'medallion_element_ref') {
        setMedallionConfig((prev) => ({
          ...prev,
          elementImage: {
            name: asset.name,
            dataUrl: asset.dataUrl,
          },
        }));
      } else if (target === 'medallion_material_ref') {
        setMedallionConfig((prev) => ({
          ...prev,
          materialReferenceImage: {
            name: asset.name,
            dataUrl: asset.dataUrl,
          },
        }));
      } else if (target === 'strap_ref') {
        setStrapConfig((prev) => ({
          ...prev,
          referenceImage: {
            name: asset.name,
            dataUrl: asset.dataUrl,
          },
        }));
      }
    },
    [],
  );

  const handleAddModels = useCallback((items: UserModelAsset[]) => {
    setUserModels((prev) => [...items, ...prev]);
    items.forEach((item) => {
      void saveUserModel(item);
    });
    if (items[0]) {
      setActiveCustomModelId(items[0].id);
    }
  }, []);

  const handleRemoveModel = useCallback(
    (id: string) => {
      setUserModels((prev) => prev.filter((item) => item.id !== id));
      void deleteUserModel(id);
      if (activeCustomModelId === id) {
        setActiveCustomModelId(null);
        setMeshShape((prev) => (prev === 'custom_model' ? 'orb' : prev));
      }
    },
    [activeCustomModelId],
  );

  const handleApplyModelToViewport = useCallback((item: UserModelAsset) => {
    setActiveCustomModelId(item.id);
    setMeshShape('custom_model');
    setSection('texture');
  }, []);

  const handleLightingChange = useCallback((patch: Partial<ShaderLightingConfig>) => {
    setLighting((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyLightingPreset = useCallback((preset: LightingPresetId) => {
    setLighting((prev) => ({ ...prev, ...LIGHTING_PRESET_MAP[preset] }));
  }, []);

  const navItems: Array<{ id: StudioSection; label: string }> = [
    { id: 'vector_svg', label: 'خامات SVG فيكتور' },
    { id: 'texture', label: 'خامات PBR' },
    { id: 'medallion', label: 'الميداليات' },
    { id: 'strap', label: 'الأحزمة' },
    { id: 'shader', label: 'الإضاءة' },
    { id: 'library', label: 'مراجعي' },
    { id: 'export', label: 'التصدير' },
  ];

  return (
    <div
      dir="rtl"
      className="flex-1 min-h-0 w-full flex flex-col bg-[#0B0B0C] text-[#F4F4F5] overflow-hidden"
    >
      {/* Monochrome Sub-Navigation & Direct Texture Actions Bar */}
      <div className="px-2.5 py-1.5 border-b border-white/10 bg-[#111113] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0B0B0C] font-bold'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/8'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={quickSending}
            onClick={handleQuickSendToLibrary}
            title="نقل الخامة الحالية إلى مكتبة صور الاستديو"
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-white text-[#0B0B0C] text-[10.5px] font-bold hover:bg-[#E4E4E7] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            {quickSending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : quickSent ? (
              <Check className="w-3 h-3" />
            ) : (
              <Images className="w-3 h-3" />
            )}
            <span>{quickSent ? 'نُقلت للمكتبة ✓' : 'نقل للمكتبة'}</span>
          </button>

          <button
            type="button"
            disabled={quickDownloading}
            onClick={handleQuickDownloadTexture}
            title="تحميل الخامة الحالية بدقة 4K PNG على جهازك"
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#242428] border border-white/15 text-[#F4F4F5] text-[10.5px] font-semibold hover:bg-[#323237] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
          >
            {quickDownloading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Download className="w-3 h-3" />
            )}
            <span>تحميل الخامة</span>
          </button>
        </div>
      </div>

      {/* Main Material Generator Workspace */}
      <main
        className={`flex-1 min-h-0 flex ${
          compact ? 'flex-col' : 'flex-row'
        } relative overflow-hidden`}
      >
        {section === 'vector_svg' ? (
          <ProceduralVectorTextureStudio
            config={activeProceduralTexture}
            onChangeConfig={handleProceduralTextureChange}
            onSendToStudioLibrary={onSendToStudioLibrary}
            onCaptureActiveLayerCanvas={onCaptureActiveLayerCanvas}
            onInsertIntoCanvas={onInsertVectorSvgToCanvas}
            onInsertThreeLayersIntoCanvas={onInsertThreeLayersIntoCanvas}
            onApplyTo3DRevolve={onApplyProceduralTo3D}
            onExportHtmlCode={onExportHtmlCode}
          />
        ) : section === 'export' ? (
          <ExportStudioView
            variation={activeVariation}
            motif={motif}
            lighting={lighting}
            strapConfig={strapConfig}
            previewMaps={previewMaps}
            onSendToStudioLibrary={onSendToStudioLibrary}
          />
        ) : section === 'library' ? (
          <ReferencesModelsView
            references={userReferences}
            models={userModels}
            activeTextureRefName={referenceImage?.name ?? null}
            activeMedallionRefName={medallionConfig.elementImage?.name ?? null}
            activeMedallionMatRefName={medallionConfig.materialReferenceImage?.name ?? null}
            activeStrapRefName={strapConfig.referenceImage?.name ?? null}
            activeModelId={activeCustomModelId}
            onAddReferences={handleAddReferences}
            onRemoveReference={handleRemoveReference}
            onToggleReferenceKind={handleToggleReferenceKind}
            onApplyReferenceToTexture={handleApplyReferenceToTexture}
            onApplyReferenceToMedallion={handleApplyReferenceToMedallion}
            onApplyReferenceToMedallionMaterial={handleApplyReferenceToMedallionMaterial}
            onApplyReferenceToStrap={handleApplyReferenceToStrap}
            onAddModels={handleAddModels}
            onRemoveModel={handleRemoveModel}
            onApplyModelToViewport={handleApplyModelToViewport}
          />
        ) : (
          <>
            {/* 3D Viewport Stage */}
            <div
              className={`relative min-w-0 flex ${
                compact
                  ? inspectorOpen
                    ? 'h-[44%] min-h-[230px] shrink-0'
                    : 'flex-1 min-h-[260px]'
                  : 'flex-1 h-full'
              }`}
            >
              {section === 'strap' ? (
                <StrapViewport3D
                  ref={strapViewportRef}
                  strapConfig={strapConfig}
                  lighting={lighting}
                  activeMaterialMaps={previewMaps}
                />
              ) : section === 'medallion' ? (
                <MedallionViewport3D
                  config={medallionConfig}
                  lighting={lighting}
                  onSendToStudioLibrary={onSendToStudioLibrary}
                />
              ) : (
                <MaterialViewport3D
                  variation={activeVariation}
                  maps={previewMaps}
                  lighting={lighting}
                  meshShape={meshShape}
                  onMeshShapeChange={setMeshShape}
                  channelView={channelView}
                  onChannelViewChange={setChannelView}
                  activeCustomModel={activeCustomModel}
                />
              )}

              {/* Monochrome Inspector Collapse Toggle */}
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                className="flex items-center gap-1.5 absolute top-3 left-3 z-20 px-2.5 py-1 rounded bg-[#141416]/90 border border-white/15 text-[11px] font-medium text-[#D4D4D8] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                title={inspectorOpen ? 'إخفاء الإعدادات' : 'إظهار الإعدادات'}
              >
                {inspectorOpen ? (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" />
                    <span>إخفاء الإعدادات</span>
                  </>
                ) : (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" />
                    <span>الإعدادات</span>
                  </>
                )}
              </button>
            </div>

            {/* Monochrome Docked Inspector */}
            {inspectorOpen && (
              <InspectorPanel
                section={section}
                compact={compact}
                category={category}
                onCategoryChange={handleCategoryChange}
                materialPrompt={materialPrompt}
                onMaterialPromptChange={setMaterialPrompt}
                referenceImage={referenceImage}
                onReferenceImageChange={setReferenceImage}
                variations={variations}
                activeVariation={activeVariation}
                onSelectVariation={(v) => setActiveVariationId(v.id)}
                motif={motif}
                onMotifChange={handleMotifChange}
                isGenerating={isGenerating}
                aiError={aiError}
                aiSummary={aiSummary}
                onGenerateAI={handleGenerateAI}
                onSeedLocal={handleSeedLocal}
                strapConfig={strapConfig}
                onStrapChange={handleStrapChange}
                onStrapPullUp={() => strapViewportRef.current?.pullUp()}
                onStrapDropDown={() => strapViewportRef.current?.dropDown()}
                onStrapSwing={() => strapViewportRef.current?.swing()}
                medallionConfig={medallionConfig}
                onMedallionChange={handleMedallionChange}
                userReferences={userReferences}
                userModels={userModels}
                onOpenLibrary={() => setSection('library')}
                onQuickUploadReference={handleQuickUploadReference}
                onSelectSavedRefForTexture={(item) =>
                  setReferenceImage({
                    name: item.name,
                    dataUrl: item.dataUrl,
                    base64: item.base64,
                    mimeType: item.mimeType,
                  })
                }
                onSelectSavedRefForMedallion={(item) =>
                  setMedallionConfig((prev) => ({
                    ...prev,
                    elementImage: { name: item.name, dataUrl: item.dataUrl },
                  }))
                }
                onSelectSavedRefForMedallionMaterial={(item) =>
                  setMedallionConfig((prev) => ({
                    ...prev,
                    materialReferenceImage: { name: item.name, dataUrl: item.dataUrl },
                  }))
                }
                onSelectSavedRefForStrap={(item) =>
                  setStrapConfig((prev) => ({
                    ...prev,
                    referenceImage: { name: item.name, dataUrl: item.dataUrl },
                  }))
                }
                lighting={lighting}
                onLightingChange={handleLightingChange}
                onApplyLightingPreset={handleApplyLightingPreset}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};
