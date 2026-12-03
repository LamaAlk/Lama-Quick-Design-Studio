import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Check,
  ImagePlus,
  Layers,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  UserModelAsset,
  UserReferenceAsset,
  UserReferenceKind,
} from '../types/studio';
import {
  formatBytes,
  readFileAsModelAsset,
  readFileAsReferenceAsset,
} from '../engine/userLibrary';

interface ReferencesModelsViewProps {
  references: UserReferenceAsset[];
  models: UserModelAsset[];
  activeTextureRefName: string | null;
  activeMedallionRefName: string | null;
  activeMedallionMatRefName: string | null;
  activeStrapRefName: string | null;
  activeModelId: string | null;
  onAddReferences: (items: UserReferenceAsset[]) => void;
  onRemoveReference: (id: string) => void;
  onToggleReferenceKind: (id: string) => void;
  onApplyReferenceToTexture: (item: UserReferenceAsset) => void;
  onApplyReferenceToMedallion: (item: UserReferenceAsset) => void;
  onApplyReferenceToMedallionMaterial: (item: UserReferenceAsset) => void;
  onApplyReferenceToStrap: (item: UserReferenceAsset) => void;
  onAddModels: (items: UserModelAsset[]) => void;
  onRemoveModel: (id: string) => void;
  onApplyModelToViewport: (item: UserModelAsset) => void;
}

export const ReferencesModelsView: React.FC<ReferencesModelsViewProps> = ({
  references,
  models,
  activeTextureRefName,
  activeMedallionRefName,
  activeMedallionMatRefName,
  activeStrapRefName,
  activeModelId,
  onAddReferences,
  onRemoveReference,
  onToggleReferenceKind,
  onApplyReferenceToTexture,
  onApplyReferenceToMedallion,
  onApplyReferenceToMedallionMaterial,
  onApplyReferenceToStrap,
  onAddModels,
  onRemoveModel,
  onApplyModelToViewport,
}) => {
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const modelInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadKind, setUploadKind] = useState<UserReferenceKind>('material_ref');
  const [draggingRef, setDraggingRef] = useState(false);
  const [draggingModel, setDraggingModel] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleReferenceFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const added: UserReferenceAsset[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) {
        setUploadError(`الملف "${file.name}" ليس صورة مدعومة (PNG / JPG / WebP / SVG).`);
        continue;
      }
      const asset = await readFileAsReferenceAsset(file, uploadKind);
      if (asset) added.push(asset);
    }
    if (added.length > 0) {
      onAddReferences(added);
    }
  };

  const handleModelFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const added: UserModelAsset[] = [];
    for (const file of Array.from(fileList)) {
      const asset = await readFileAsModelAsset(file);
      if (!asset) {
        setUploadError(`الملف "${file.name}" غير مدعوم. الصيغ المدعومة للنماذج ثلاثية الأبعاد هي GLB و GLTF و OBJ.`);
        continue;
      }
      added.push(asset);
    }
    if (added.length > 0) {
      onAddModels(added);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar bg-[#0B0B0C] p-6 lg:p-8 text-right">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/8 pb-5">
          <div>
            <h1 className="text-xl font-bold text-[#F2F3F5] font-display">
              مراجعي ونماذجي
            </h1>
            <p className="mt-1 text-sm text-[#9CA3AF] max-w-2xl leading-relaxed">
              ارفع صورك المرجعية (خامات، أقمشة، جلود، شعارات، رسومات) ونماذجك ثلاثية الأبعاد (GLB / GLTF / OBJ) لتطبيقها مباشرة على مولّد الخامات أو مولّد الميداليات ومعاينتها بالإضاءة الواقعية.
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#A1A1AA] shrink-0 font-mono tabular-nums">
            <span>{references.length} مرجع محفوظ</span>
            <span aria-hidden="true">·</span>
            <span>{models.length} نموذج 3D</span>
          </div>
        </div>

        {uploadError && (
          <div className="flex items-start gap-2.5 p-3 rounded bg-[#1C1C1F] border border-[#52525B] text-xs text-[#E4E4E7]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4D4D8]" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Dual Drag-and-Drop Input Zones */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Zone A: Upload Reference Images */}
          <div className="rounded-lg bg-[#151517] border border-white/8 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-[#F4F4F5]" />
                  <h2 className="text-sm font-semibold text-[#F2F3F5]">إدخال المراجع (صور خامات أو عناصر)</h2>
                </div>
                <span className="text-[11px] font-mono text-[#8A8A93]" dir="ltr">
                  PNG · JPG · WEBP · SVG
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setUploadKind('material_ref')}
                  className={`px-3 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    uploadKind === 'material_ref'
                      ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B]'
                  }`}
                >
                  مرجع خامة / نسيج
                </button>
                <button
                  type="button"
                  onClick={() => setUploadKind('element_ref')}
                  className={`px-3 py-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                    uploadKind === 'element_ref'
                      ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                      : 'bg-[#1C1F25] text-[#C5C9D1] hover:bg-[#27272B]'
                  }`}
                >
                  صورة عنصر / شعار ميدالية
                </button>
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingRef(true);
              }}
              onDragLeave={() => setDraggingRef(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingRef(false);
                void handleReferenceFiles(e.dataTransfer.files);
              }}
              onClick={() => refInputRef.current?.click()}
              className={`rounded-md border border-dashed p-6 text-center transition-colors cursor-pointer ${
                draggingRef
                  ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                  : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60 hover:bg-[#181B21]'
              }`}
            >
              <Upload className="w-6 h-6 mx-auto text-[#F4F4F5] mb-2" />
              <div className="text-xs font-semibold text-[#F2F3F5]">
                اسحب صور المراجع وأفلتها هنا، أو اضغط للاختيار من جهازك
              </div>
              <p className="mt-1 text-[11px] text-[#9CA3AF]">
                يمكنك رفع عدة صور دفعة واحدة وتطبيقها على مولّد الخامات أو الميداليات بنقرة واحدة.
              </p>
              <input
                ref={refInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  void handleReferenceFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>
          </div>

          {/* Zone B: Upload 3D Models */}
          <div className="rounded-lg bg-[#151517] border border-white/8 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-[#F4F4F5]" />
                  <h2 className="text-sm font-semibold text-[#F2F3F5]">إدخال النماذج ثلاثية الأبعاد (نماذجي 3D)</h2>
                </div>
                <span className="text-[11px] font-mono text-[#8A8A93]" dir="ltr">
                  GLB · GLTF · OBJ
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                ارفع مجسمك الخاص (حقيبة، ميدالية، عبوة، قطعة جلدية أو منتج) ليتم ضبط حجمه تلقائياً وتلبيسه بأي خامة مولّدة مع خرائط التضاريس والإضاءة.
              </p>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingModel(true);
              }}
              onDragLeave={() => setDraggingModel(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingModel(false);
                void handleModelFiles(e.dataTransfer.files);
              }}
              onClick={() => modelInputRef.current?.click()}
              className={`rounded-md border border-dashed p-6 text-center transition-colors cursor-pointer ${
                draggingModel
                  ? 'border-[#F4F4F5] bg-[#F4F4F5]/10'
                  : 'border-white/15 bg-[#121214] hover:border-[#F4F4F5]/60 hover:bg-[#181B21]'
              }`}
            >
              <Box className="w-6 h-6 mx-auto text-[#F4F4F5] mb-2" />
              <div className="text-xs font-semibold text-[#F2F3F5]">
                اسحب ملف نموذج ثلاثي الأبعاد هنا، أو اضغط لرفعه من جهازك
              </div>
              <p className="mt-1 text-[11px] text-[#9CA3AF]">
                يدعم ملفات GLB و GLTF و OBJ مع توليد إحداثيات الإكساء (UV) تلقائياً عند الحاجة.
              </p>
              <input
                ref={modelInputRef}
                type="file"
                accept=".glb,.gltf,.obj"
                multiple
                onChange={(e) => {
                  void handleModelFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Saved References Gallery */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">
              مكتبة مراجعي المحفوظة ({references.length})
            </h3>
            <span className="text-xs text-[#8A8A93]">
              تحفظ محلياً في متصفحك لسرعة الوصول
            </span>
          </div>

          {references.length === 0 ? (
            <div className="rounded-lg border border-white/8 bg-[#141416] p-8 text-center">
              <p className="text-xs text-[#9CA3AF]">
                لم تقم برفع أي مراجع بعد. اسحب صورة خامة أو شعار في صندوق "إدخال المراجع" بالأعلى للبدء.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {references.map((item) => {
                const isTextureActive = activeTextureRefName === item.name;
                const isMedallionActive = activeMedallionRefName === item.name;
                const isMedallionMatActive = activeMedallionMatRefName === item.name;
                const isStrapActive = activeStrapRefName === item.name;
                return (
                  <div
                    key={item.id}
                    className="rounded-lg bg-[#151517] border border-white/8 overflow-hidden flex flex-col"
                  >
                    <div className="relative h-40 bg-[#101216] flex items-center justify-center overflow-hidden">
                      <img
                        src={item.dataUrl}
                        alt={item.name}
                        className="w-full h-full object-contain p-2"
                      />
                    </div>
                    <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F2F3F5] truncate">
                            {item.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleReferenceKind(item.id)}
                            className="mt-1 text-[11px] text-[#F4F4F5] hover:text-[#D4D4D8] transition-colors cursor-pointer"
                            title="اضغط لتبديل التصنيف"
                          >
                            {item.kind === 'material_ref'
                              ? 'تصنيف: مرجع خامة (اضغط للتغيير)'
                              : 'تصنيف: عنصر ميدالية (اضغط للتغيير)'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveReference(item.id)}
                          className="p-1.5 text-[#8A8A93] hover:text-[#E4E4E7] transition-colors cursor-pointer shrink-0"
                          title="حذف المرجع"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => onApplyReferenceToTexture(item)}
                          className={`flex items-center justify-center gap-1 px-2 py-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isTextureActive
                              ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                              : 'bg-[#1E222A] text-[#D6D9DF] hover:bg-[#2A2F3A]'
                          }`}
                        >
                          {isTextureActive ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          <span>خامة عامة</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onApplyReferenceToMedallionMaterial(item)}
                          className={`flex items-center justify-center gap-1 px-2 py-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isMedallionMatActive
                              ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                              : 'bg-[#1E222A] text-[#D6D9DF] hover:bg-[#2A2F3A]'
                          }`}
                        >
                          {isMedallionMatActive ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Layers className="w-3 h-3" />
                          )}
                          <span>خامة للميدالية</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onApplyReferenceToMedallion(item)}
                          className={`flex items-center justify-center gap-1 px-2 py-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isMedallionActive
                              ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                              : 'bg-[#1E222A] text-[#D6D9DF] hover:bg-[#2A2F3A]'
                          }`}
                        >
                          {isMedallionActive ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <ImagePlus className="w-3 h-3" />
                          )}
                          <span>شعار للميدالية</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onApplyReferenceToStrap(item)}
                          className={`flex items-center justify-center gap-1 px-2 py-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isStrapActive
                              ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                              : 'bg-[#1E222A] text-[#D6D9DF] hover:bg-[#2A2F3A]'
                          }`}
                        >
                          {isStrapActive ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Layers className="w-3 h-3" />
                          )}
                          <span>خامة للشريط</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Saved 3D Models Gallery */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F2F3F5]">
              مكتبة نماذجي ثلاثية الأبعاد ({models.length})
            </h3>
            <span className="text-xs text-[#8A8A93]">
              يمكن تلبيس أي نموذج بخامات القسم الأول وإضاءة الاستوديو
            </span>
          </div>

          {models.length === 0 ? (
            <div className="rounded-lg border border-white/8 bg-[#141416] p-8 text-center">
              <p className="text-xs text-[#9CA3AF]">
                لم تقم برفع أي نماذج ثلاثية الأبعاد بعد. اسحب ملف GLB أو GLTF أو OBJ في صندوق "إدخال النماذج" بالأعلى لعرضه مباشرة في الاستوديو.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {models.map((model) => {
                const isActive = activeModelId === model.id;
                return (
                  <div
                    key={model.id}
                    className={`rounded-lg bg-[#151517] border p-4 flex flex-col justify-between gap-4 ${
                      isActive ? 'border-[#F4F4F5]' : 'border-white/8'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded bg-[#1C2028] border border-white/8 flex items-center justify-center shrink-0">
                          <Box className="w-5 h-5 text-[#F4F4F5]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F2F3F5] truncate">
                            {model.name}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] font-mono text-[#9CA3AF]" dir="ltr">
                            <span>{model.format.toUpperCase()}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatBytes(model.sizeBytes)}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveModel(model.id)}
                        className="p-1.5 text-[#8A8A93] hover:text-[#E4E4E7] transition-colors cursor-pointer shrink-0"
                        title="حذف النموذج"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplyModelToViewport(model)}
                      className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                          : 'bg-[#222630] text-[#F2F3F5] hover:bg-[#2C313E]'
                      }`}
                    >
                      {isActive ? <Check className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'معروض الآن — افتح معاينة 3D' : 'معاينة وتلبيس الخامة (3D)'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
