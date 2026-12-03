export type StudioSection = 'vector_svg' | 'library' | 'texture' | 'medallion' | 'strap' | 'shader' | 'export';

export type MaterialCategory =
  | 'cowhide'
  | 'tiger'
  | 'zebra'
  | 'fur_pelt'
  | 'paper_card'
  | 'spiral_wire'
  | 'dotted_grid'
  | 'graph_paper';

export type PreviewMeshShape = 'orb' | 'cloth' | 'plate' | 'cylinder' | 'custom_model';

export type PBRChannelView =
  | 'lit'
  | 'albedo'
  | 'displacement'
  | 'normal'
  | 'roughness'
  | 'ao';

export type MotifPresetId =
  | 'horse'
  | 'building'
  | 'stag'
  | 'fern'
  | 'archway'
  | 'crest'
  | 'custom';

export type MotifBlendMode =
  | 'fur_embed'
  | 'terrain_emboss'
  | 'tiled_pattern'
  | 'cutout_inlay';

export interface MotifConfig {
  enabled: boolean;
  preset: MotifPresetId;
  customPrompt: string;
  customSvgPath: string | null;
  blendMode: MotifBlendMode;
  scale: number; // 0.25 - 1.5
  repeat: number; // 1 - 6
  strength: number; // 0.1 - 1.0
  rotation: number; // -45 to 45 deg
  contrast: number; // -1 to 1 (darker or lighter motif integration)
}

export interface MaterialVariation {
  id: string;
  index: number;
  name: string;
  category: MaterialCategory;
  seed: number;
  baseColor: string;
  secondaryColor: string;
  accentColor: string;
  patternScale: number; // 0.5 - 3.0
  patternDensity: number; // 0.2 - 1.0
  fiberAngle: number; // 0 - 180 degrees
  fiberLength: number; // 0.2 - 1.0
  displacementDepth: number; // 0.1 - 1.0
  roughnessBase: number; // 0.1 - 0.95
  metalnessBase: number; // 0.0 - 1.0
  microNoise: number; // 0.1 - 1.0
  variationNote: string;
  aiGenerated?: boolean;
}

export type LightingPresetId = 'studio' | 'golden' | 'daylight' | 'noir';

export interface ShaderLightingConfig {
  preset: LightingPresetId;
  keyIntensity: number; // 0.2 - 3.0
  keyColor: string;
  keyAzimuth: number; // 0 - 360
  keyElevation: number; // 10 - 85
  fillIntensity: number; // 0.1 - 2.0
  rimIntensity: number; // 0.0 - 2.5
  envIntensity: number; // 0.1 - 2.5
  exposure: number; // 0.5 - 1.8
  roughnessScale: number; // 0.1 - 1.5
  metalnessOffset: number; // 0.0 - 1.0
  displacementScale: number; // 0.0 - 0.32
  normalStrength: number; // 0.0 - 3.0
  clearcoat: number; // 0.0 - 1.0
  sheen: number; // 0.0 - 1.0
  anisotropy: number; // 0.0 - 1.0
}

export type HardwareType =
  | 'lobster_clasp'
  | 'split_keyring'
  | 'carabiner'
  | 'd_ring'
  | 'trigger_snap';

export type HardwareFinish =
  | 'brushed_brass'
  | 'gunmetal'
  | 'chrome'
  | 'matte_black'
  | 'aged_copper';

export type LeatherPreset =
  | 'saddle_tan'
  | 'espresso_bridle'
  | 'obsidian_pebble'
  | 'oxblood_cordovan'
  | 'olive_suede'
  | 'active_material';

export type StrapLengthPreset =
  | 'very_short'
  | 'short'
  | 'medium'
  | 'long'
  | 'very_long';

export type PixelStandardDpi = 96 | 150 | 300;

export interface StrapConfig {
  lengthPreset: StrapLengthPreset;
  lengthCm: number; // 10 - 80
  widthMm: number; // 10 - 40
  thicknessMm: number; // 1.8 - 4.5
  pixelMode: boolean;
  pixelStandardDpi: PixelStandardDpi;
  referenceImage: ElementImageAsset | null;
  hardware: HardwareType;
  hardwareFinish: HardwareFinish;
  leatherPreset: LeatherPreset;
  stitchColor: string;
  showStitching: boolean;
  stiffness: number; // 0.3 - 1.0
  flexBending: number; // 0.1 - 0.95
  gravity: number; // 4.0 - 18.0
  damping: number; // 0.92 - 0.995
}

export type MedallionMaterialType = 'leather' | 'fabric' | 'felt' | 'embroidery';

export type ManufacturingType =
  | 'layered_applique'
  | 'cutout_recessed'
  | 'heat_pressed'
  | 'puffed_3d'
  | 'puff_embroidery'
  | 'molded_3d_relief';

export type MedallionShape = 'round' | 'shield' | 'rounded_tag' | 'oval';

export interface ElementImageAsset {
  name: string;
  dataUrl: string;
}

export interface MedallionConfig {
  material: MedallionMaterialType;
  manufacturingType: ManufacturingType;
  shape: MedallionShape;
  elementPreset: Exclude<MotifPresetId, 'custom'>;
  elementImage: ElementImageAsset | null;
  materialReferenceImage: ElementImageAsset | null;
  attachedStrapEnabled: boolean;
  strapLengthPreset: StrapLengthPreset;
  strapLengthCm: number;
  strapWidthMm: number;
  medallionDiameterCm: number;
  pixelMode: boolean;
  pixelStandardDpi: PixelStandardDpi;
  baseColor: string;
  accentColor: string;
  stitchColor: string;
  hardware: HardwareType;
  hardwareFinish: HardwareFinish;
  elementScale: number; // 0.35 - 1.15
  reliefDepth: number; // 0.2 - 1.0
  thicknessMm: number; // 3.0 - 10.0
}

export interface PBRCanvasSet {
  size: number;
  albedo: HTMLCanvasElement;
  displacement: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  roughness: HTMLCanvasElement;
  ao: HTMLCanvasElement;
}

export interface ReferenceMaterialImage {
  name: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export type UserReferenceKind = 'material_ref' | 'element_ref';

export interface UserReferenceAsset {
  id: string;
  name: string;
  kind: UserReferenceKind;
  dataUrl: string;
  base64: string;
  mimeType: string;
  notes: string;
  createdAt: number;
}

export type UserModelFormat = 'glb' | 'gltf' | 'obj';

export interface UserModelAsset {
  id: string;
  name: string;
  format: UserModelFormat;
  sizeBytes: number;
  buffer: ArrayBuffer;
  notes: string;
  createdAt: number;
}
