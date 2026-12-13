export type UITheme = '1' | '2';

export type WorkspaceModeTab = 'all' | 'vector' | 'effects' | 'photo' | 'materials3d';

export type GradientMode =
  | 'linear'
  | 'radial'
  | 'path'
  | 'point'
  | 'point-path'
  | 'point-path-directional';

export interface GradientStop {
  id: string;
  color: string;
  offset: number; // 0..1
  x: number; // 0..1 (used in multi-point / path modes)
  y: number; // 0..1
  spread?: number; // 0.15..3.0 (per-point glow / spread radius multiplier, default 1)
}

export interface GradientConfig {
  mode: GradientMode;
  stops: GradientStop[];
  startX: number; // 0..1
  startY: number; // 0..1
  endX: number; // 0..1
  endY: number; // 0..1
  intensity: number; // 0..100 (spread / smoothness / dot scale)
  opacity: number; // 0..100
}

export type FillMode = 'selection' | 'color';

export type ToolId =
  | 'move'
  | 'magic-wand'
  | 'select-brush'
  | 'lasso'
  | 'select-polygon'
  | 'select-split-line'
  | 'select-rect'
  | 'select-circle'
  | 'pen-bezier'
  | 'vector-pen'
  | 'pattern-brush'
  | 'brush'
  | 'fill'
  | 'eyedropper'
  | 'gradient'
  | 'eraser'
  | 'restore'
  | 'healing-brush'
  | 'clone-stamp'
  | 'crop-rect'
  | 'crop-color'
  | 'slice-line'
  | 'slice-polygon';

export interface PatternBrushSettings {
  imageDataUrl: string | null;
  imageName: string;
  size: number; // 12..180 px (tile height perpendicular to path)
  spacing: number; // 15..200 (% of tile width; 100 = seamless touching)
  followPathRotation: boolean; // rotate pattern to match path tangent angle
  bendAlongCurve: boolean; // slice-warp image seamlessly around curves & corners
  angleOffset: number; // -180..180 deg extra rotation
  flipAlternate: boolean; // alternate vertical flip per tile
  opacity: number; // 10..100
}

export type VectorCornerStyle = 'sharp' | 'round' | 'bevel' | 'scallop';

export interface VectorPenSettings {
  cornerStyle: VectorCornerStyle;
  cornerRadius: number; // 0..64 px
  strokeWidth: number; // 1..80 px
  strokeColor: string;
  fillColor: string;
  fillEnabled: boolean;
  strokeEnabled: boolean;
  closed: boolean;
  pullMode: boolean; // Curve tension/slope pull mode (also toggled/held via Ctrl+D!)
  editCornersMode: boolean; // Post-drawing interactive corner/vertex & angle editing mode
  joinPointsMode?: boolean; // Select 2 points across shapes (or same path) to Connect or Merge/Weld
  touchOffsetX?: number; // رسم بالإصبع: إزاحة الرسم عن الإصبع أفقياً (px شاشة)
  touchOffsetY?: number; // رسم بالإصبع: إزاحة الرسم عن الإصبع عمودياً (px شاشة)
}

export interface VectorPointRef {
  source: 'live' | 'layer';
  layerId?: string;
  pointIdx: number;
}

export type ShapeBooleanOp = 'subtract' | 'divide' | 'intersect' | 'unite';

export interface CloneStampSettings {
  sourcePoint: { x: number; y: number } | null;
  pickSourceMode: boolean;
  flipH: boolean;
  flipV: boolean;
  rotation: number; // -180..180 deg
  aligned: boolean;
}

export interface TextSettings {
  content: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  align: 'right' | 'center' | 'left';
  color: string;
}

export interface UploadedFontItem {
  name: string;
  family: string;
}

export interface WebImageResult {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  source: string;
  sourceUrl?: string;
  width?: number;
  height?: number;
}

export interface LibraryImageItem {
  id: string;
  title: string;
  src: string; // data URL or proxy-backed image URL
  originalUrl?: string;
  source?: string;
  addedAt: number;
  width?: number;
  height?: number;
}

export type SelectionActionId =
  | 'separate'
  | 'delete'
  | 'mask'
  | 'duplicate'
  | 'keep-new-layer';

export type SelectionBooleanMode = 'replace' | 'add' | 'subtract' | 'intersect';

export type BrushPresetId = 'soft-round' | 'hard-edge' | 'airbrush' | 'calligraphy' | 'scatter';

export type CalligraphyBrushId =
  | 'naskh-1'
  | 'naskh-2'
  | 'diwani-1'
  | 'diwani-2'
  | 'diwani-sharp'
  | 'farsi'
  | 'thuluth'
  | 'shadow-line'
  | 'sketch-broken'
  | 'dotted-twin';

export interface StrokePoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface VectorStrokeMeta {
  kind: 'path' | 'shape';
  points: StrokePoint[];
  svgPathD: string;
  svgMarkup: string;
  color: string;
  brushSnapshot: BrushSettings;
  bezierPoints?: BezierPoint[];
  vectorPenSettings?: VectorPenSettings;
  /** مصفوفة تحويل مسار الشكل (فضاء 0..100) إلى إحداثيات الطبقة [a,b,c,d,e,f] */
  shapeMatrix?: [number, number, number, number, number, number];
}

export type BlendModeId =
  | 'source-over'
  | 'screen'
  | 'multiply'
  | 'difference'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'lighter'
  | 'hard-light';

export interface BlendModeOption {
  id: BlendModeId;
  label: string;
  shortLabel: string;
}

export const BLEND_MODES: BlendModeOption[] = [
  { id: 'source-over', label: 'Normal', shortLabel: 'Normal' },
  { id: 'lighter', label: 'Plus Lighter (توهج)', shortLabel: 'Plus Lighter' },
  { id: 'hard-light', label: 'Hard Light (إضاءة قوية)', shortLabel: 'Hard Light' },
  { id: 'screen', label: 'Light (Screen)', shortLabel: 'Screen' },
  { id: 'multiply', label: 'Shadow (Multiply)', shortLabel: 'Multiply' },
  { id: 'difference', label: 'Invert (Difference)', shortLabel: 'Difference' },
  { id: 'overlay', label: 'Overlay', shortLabel: 'Overlay' },
  { id: 'darken', label: 'Darken', shortLabel: 'Darken' },
  { id: 'lighten', label: 'Lighten', shortLabel: 'Lighten' },
  { id: 'color-dodge', label: 'Color Dodge', shortLabel: 'Dodge' },
];

export interface Transform3D {
  rotateX: number; // -75 to 75 deg
  rotateY: number; // -75 to 75 deg
  rotateZ: number; // -180 to 180 deg
  perspective: number; // 350 to 2400 px
  depthShadow: number; // 0 to 60 px
  sheen: number; // 0 to 100 (specular glass sheen)
}

export const DEFAULT_TRANSFORM_3D: Transform3D = {
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
  perspective: 950,
  depthShadow: 0,
  sheen: 0,
};

export interface CodeStyleShadow {
  color: string;
  offsetX: number;
  offsetY: number;
  blur: number;
  opacity: number; // 0..100
}

export interface CodeStylePass {
  name: string;
  fillType: 'none' | 'solid' | 'radial-gradient' | 'linear-gradient' | 'ambient-glow';
  fillColor?: string;
  gradientStops?: { offset: number; color: string }[];
  strokeColor?: string;
  strokeWidth?: number;
  opacity: number; // 0..100
  blur: number; // px
  blendMode: BlendModeId;
  dropShadows?: CodeStyleShadow[];
  innerShadow?: {
    color: string;
    blur: number;
    opacity: number; // 0..100
  };
  scale?: number; // optional halo scale multiplier
}

export interface CodeStylePreset {
  id: string;
  name: string;
  arabicName: string;
  description: string;
  accentColor: string;
  transform3d?: Partial<Transform3D>;
  passes: CodeStylePass[];
}

export interface BrushSettings {
  preset: BrushPresetId;
  calligraphyId?: CalligraphyBrushId | null;
  size: number; // 0.5px to 120px
  opacity: number; // 0 to 100
  tapering: number; // 0 to 100
  cap: CanvasLineCap;
  join: CanvasLineJoin;
  hardness: number; // 0 to 100
  nibAngle: number; // -90..90 base nib angle in deg
  rotationEnabled: boolean; // toggle brush rotation along path
  rotationProfile: number[]; // 16-station twist/rotation offsets (-90..90 deg) along stroke 0..1
}

export interface ColorReplacePreviewConfig {
  enabled: boolean;
  fromColor: string;
  toColor: string;
  tolerance: number; // 5 to 120
  softness: number; // 0 to 100
  preserveLuminance: boolean;
}

export interface LayerEffects {
  brightness: number; // 0 to 200 (100 default)
  contrast: number; // 0 to 200 (100 default)
  saturate: number; // 0 to 200 (100 default)
  hueRotate: number; // -180 to 180 (0 default)
  blur: number; // 0 to 24 (0 default)
  invert: number; // 0 to 100 (0 default)
  sepia: number; // 0 to 100 (0 default)
  grayscale: number; // 0 to 100 (0 default)
  tintColor: string;
  tintAmount: number; // 0 to 100
  // Pro Image Color Editing & Grading
  exposure?: number; // -100 to 100 (0 default)
  highlights?: number; // -100 to 100 (0 default)
  shadows?: number; // -100 to 100 (0 default)
  temperature?: number; // -100 (cool blue) to 100 (warm amber)
  tintGM?: number; // -100 (green) to 100 (magenta)
  vibrance?: number; // -100 to 100 (0 default)
  redBalance?: number; // -100 to 100 (0 default)
  greenBalance?: number; // -100 to 100 (0 default)
  blueBalance?: number; // -100 to 100 (0 default)
  // Duotone Color Filter
  duotoneEnabled?: boolean;
  duotoneDark?: string;
  duotoneLight?: string;
  duotoneAmount?: number; // 0 to 100
  // Live Color Replacement Preview (non-destructive until baked/applied)
  colorReplace?: ColorReplacePreviewConfig;
}

export const DEFAULT_EFFECTS: LayerEffects = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hueRotate: 0,
  blur: 0,
  invert: 0,
  sepia: 0,
  grayscale: 0,
  tintColor: '#1b6d96',
  tintAmount: 0,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  tintGM: 0,
  vibrance: 0,
  redBalance: 0,
  greenBalance: 0,
  blueBalance: 0,
  duotoneEnabled: false,
  duotoneDark: '#0b1d45',
  duotoneLight: '#38bdf8',
  duotoneAmount: 85,
  colorReplace: undefined,
};

export type EffectMaskShape = 'rect' | 'circle' | 'svg' | 'custom-selection';

export interface EffectMaskConfig {
  shape: EffectMaskShape;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: number;
  svgPath: string; // normalized 0..100 viewBox path or raw SVG path
  svgPresetName?: string;
  customMaskCanvas?: HTMLCanvasElement | null;
  feather: number;
  invertMask: boolean;
}

export type EffectItemKind =
  | 'blur'
  | 'frosted-glass'
  | 'glow'
  | 'hue-shift'
  | 'contrast-punch'
  | 'invert'
  | 'grayscale'
  | 'sepia'
  | 'tint';

export interface EffectStackItem {
  id: string;
  kind: EffectItemKind;
  label: string;
  enabled: boolean;
  intensity: number; // 0..100 (or -180..180 for hue-shift)
  color?: string;
}

export interface BaseLayer {
  id: string;
  name: string;
  type: 'raster' | 'effect';
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 100
  blendMode: BlendModeId;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  effects: LayerEffects;
  transform3d?: Transform3D;
  /** When true, this layer (Raster OR Effect) is clipped strictly inside the shape of the base mask layer beneath it */
  clipToBelow?: boolean;
}

export interface RasterLayer extends BaseLayer {
  type: 'raster';
  canvas: HTMLCanvasElement;
  originalCanvas: HTMLCanvasElement; // preserved for Restore/Add brush
  maskCanvas: HTMLCanvasElement | null;
  maskEnabled: boolean;
  maskInverted: boolean;
  editMaskMode: boolean; // if true, brush/eraser paints directly on maskCanvas
  textMeta?: TextSettings;
  vectorStrokeMeta?: VectorStrokeMeta;
}

export interface EffectLayer extends BaseLayer {
  type: 'effect';
  mask: EffectMaskConfig;
  /** Optional multi-effect stack rendered dynamically over everything beneath this layer */
  effectStack?: EffectStackItem[];
}

export type EditorLayer = RasterLayer | EffectLayer;

export interface EditorPage {
  id: string;
  name: string;
  width: number;
  height: number;
  layers: EditorLayer[];
  activeLayerId: string | null;
}

export interface BezierPoint {
  x: number;
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
  cornerStyle?: VectorCornerStyle;
  cornerRadius?: number;
}

export interface ColorHSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..100
}

export interface ExtractedSwatch {
  hex: string;
  percentage: number;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ClipboardData {
  type: 'layer' | 'selection';
  name: string;
  canvas?: HTMLCanvasElement;
  effectLayer?: EffectLayer;
  x: number;
  y: number;
}

export const SVG_MASK_PRESETS: { name: string; path: string }[] = [
  {
    name: 'Heart (قلب)',
    path: 'M 50 89 C 46 86 10 61 10 34 C 10 18 22 9 35 9 C 43 9 48 14 50 19 C 52 14 57 9 65 9 C 78 9 90 18 90 34 C 90 61 54 86 50 89 Z',
  },
  {
    name: 'Star',
    path: 'M 50 4 L 63 35 L 97 38 L 71 60 L 79 94 L 50 76 L 21 94 L 29 60 L 3 38 L 37 35 Z',
  },
  {
    name: 'Diamond',
    path: 'M 50 4 L 96 50 L 50 96 L 4 50 Z',
  },
  {
    name: 'Hexagon',
    path: 'M 50 4 L 92 27 L 92 73 L 50 96 L 8 73 L 8 27 Z',
  },
  {
    name: 'Arch',
    path: 'M 10 95 L 10 45 A 40 40 0 0 1 90 45 L 90 95 Z',
  },
  {
    name: 'Wave Lens',
    path: 'M 6 30 C 28 5, 72 55, 94 25 L 94 75 C 72 98, 28 55, 6 82 Z',
  },
  {
    name: 'Organic Blob',
    path: 'M 48 8 C 76 6, 95 26, 92 53 C 89 80, 66 96, 40 92 C 15 88, 4 64, 9 38 C 14 14, 26 10, 48 8 Z',
  },
  {
    name: 'Glass Window',
    path: 'M 14 2 L 86 2 Q 98 2 98 14 L 98 86 Q 98 98 86 98 L 14 98 Q 2 98 2 86 L 2 14 Q 2 2 14 2 Z',
  },
  {
    name: 'Glass Pill',
    path: 'M 48 2 L 52 2 Q 96 2 96 18 L 96 82 Q 96 98 52 98 L 48 98 Q 4 98 4 82 L 4 18 Q 4 2 48 2 Z',
  },
];
