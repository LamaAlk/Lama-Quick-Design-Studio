export type VectorShapeCategory =
  | 'all'
  | 'rectangles'
  | 'geometric'
  | 'ui'
  | 'social'
  | 'media'
  | 'arrows'
  | 'maps'
  | 'imported';

export interface VectorShapeItem {
  id: string;
  arName: string;
  enName: string;
  category: Exclude<VectorShapeCategory, 'all'>;
  /** Normalized 0..100 viewBox SVG path string(s) */
  paths: string[];
  /** Optional default stroke-only icons (still fillable or strokable) */
  defaultStrokeOnly?: boolean;
  /** Optional crisp badge label inside preview (e.g. "A" for Text Frame from screenshot) */
  innerText?: string;
}

export const VECTOR_SHAPE_CATEGORIES: { id: VectorShapeCategory; arLabel: string; enLabel: string }[] = [
  { id: 'all', arLabel: 'الكل', enLabel: 'All' },
  { id: 'rectangles', arLabel: 'مستطيلات وزوايا', enLabel: 'Rects' },
  { id: 'geometric', arLabel: 'هندسية', enLabel: 'Shapes' },
  { id: 'ui', arLabel: 'واجهة', enLabel: 'UI' },
  { id: 'social', arLabel: 'سوشيال', enLabel: 'Social' },
  { id: 'media', arLabel: 'وسائط وأعمال', enLabel: 'Media' },
  { id: 'arrows', arLabel: 'أسهم', enLabel: 'Arrows' },
  { id: 'maps', arLabel: 'خرائط', enLabel: 'Maps' },
  { id: 'imported', arLabel: 'مستوردة', enLabel: 'Imported' },
];

/**
 * Curated 85+ SVG Vector Shapes & Famous Icons Library (normalized 0..100 viewBox).
 * First category reproduces every corner-variant rectangle, oval, and text frame from the user's reference strip!
 */
export const VECTOR_SHAPES_LIBRARY: VectorShapeItem[] = [
  // =========================================================================
  // 1. RECTANGLES & CORNER VARIANTS (Exact PowerPoint / Reference Strip!)
  // =========================================================================
  {
    id: 'rect-sharp',
    arName: 'مستطيل حاد',
    enName: 'Rectangle',
    category: 'rectangles',
    paths: ['M 8 18 L 92 18 L 92 82 L 8 82 Z'],
  },
  {
    id: 'rect-rounded',
    arName: 'مستطيل دائري',
    enName: 'Rounded Rectangle',
    category: 'rectangles',
    paths: ['M 24 18 L 76 18 Q 92 18 92 34 L 92 66 Q 92 82 76 82 L 24 82 Q 8 82 8 66 L 8 34 Q 8 18 24 18 Z'],
  },
  {
    id: 'oval-ellipse',
    arName: 'بيضاوي / دائرة',
    enName: 'Oval / Circle',
    category: 'rectangles',
    paths: ['M 50 16 A 42 34 0 1 0 50 84 A 42 34 0 1 0 50 16 Z'],
  },
  {
    id: 'heart-parametric',
    arName: 'قلب (قابل للتحكم بالزاوية)',
    enName: 'Heart (Angle & Tip)',
    category: 'rectangles',
    paths: ['M 50 88 C 50 88 12 62 12 36 C 12 20 24 12 36 12 C 44 12 48 18 50 24 C 52 18 56 12 64 12 C 76 12 88 20 88 36 C 88 62 50 88 50 88 Z'],
  },
  {
    id: 'rect-snip-single',
    arName: 'شطف زاوية واحدة',
    enName: 'Snip Single Corner',
    category: 'rectangles',
    paths: ['M 8 18 L 70 18 L 92 40 L 92 82 L 8 82 Z'],
  },
  {
    id: 'rect-snip-top-two',
    arName: 'شطف زاويتين علويتين',
    enName: 'Snip Same-Side Corners',
    category: 'rectangles',
    paths: ['M 28 18 L 72 18 L 92 38 L 92 82 L 8 82 L 8 38 Z'],
  },
  {
    id: 'rect-snip-diagonal',
    arName: 'شطف قطري متقابل',
    enName: 'Snip Diagonal Corners',
    category: 'rectangles',
    paths: ['M 8 18 L 70 18 L 92 40 L 92 82 L 30 82 L 8 60 Z'],
  },
  {
    id: 'rect-snip-and-round',
    arName: 'شطف وتدوير معاً',
    enName: 'Snip & Round Corner',
    category: 'rectangles',
    paths: ['M 26 18 L 70 18 L 92 40 L 92 82 L 8 82 L 8 36 Q 8 18 26 18 Z'],
  },
  {
    id: 'rect-round-single',
    arName: 'تدوير زاوية واحدة',
    enName: 'Round Single Corner',
    category: 'rectangles',
    paths: ['M 8 18 L 70 18 Q 92 18 92 40 L 92 82 L 8 82 Z'],
  },
  {
    id: 'rect-round-top-two',
    arName: 'تدوير زاويتين علويتين',
    enName: 'Round Same-Side Corners',
    category: 'rectangles',
    paths: ['M 28 18 L 72 18 Q 92 18 92 38 L 92 82 L 8 82 L 8 38 Q 8 18 28 18 Z'],
  },
  {
    id: 'rect-round-diagonal',
    arName: 'تدوير قطري متقابل',
    enName: 'Round Diagonal Corners',
    category: 'rectangles',
    paths: ['M 8 18 L 70 18 Q 92 18 92 40 L 92 82 L 30 82 Q 8 82 8 60 Z'],
  },
  {
    id: 'rect-text-frame',
    arName: 'إطار مربع نص',
    enName: 'Text Box Frame',
    category: 'rectangles',
    paths: [
      'M 14 18 L 86 18 L 86 82 L 14 82 Z M 22 26 L 22 74 L 78 74 L 78 26 Z',
      'M 10 14 L 22 14 L 22 26 L 10 26 Z M 78 14 L 90 14 L 90 26 L 78 26 Z M 10 74 L 22 74 L 22 86 L 10 86 Z M 78 74 L 90 74 L 90 86 L 78 86 Z',
    ],
    innerText: 'A',
  },
  {
    id: 'rect-capsule',
    arName: 'كبسولة / حبة',
    enName: 'Capsule Pill',
    category: 'rectangles',
    paths: ['M 32 22 L 68 22 A 28 28 0 0 1 68 78 L 32 78 A 28 28 0 0 1 32 22 Z'],
  },
  {
    id: 'rect-scallop-corners',
    arName: 'مستطيل بزوايا مقوّسة للداخل',
    enName: 'Scalloped Ticket',
    category: 'rectangles',
    paths: ['M 22 18 L 78 18 A 14 14 0 0 0 92 32 L 92 68 A 14 14 0 0 0 78 82 L 22 82 A 14 14 0 0 0 8 68 L 8 32 A 14 14 0 0 0 22 18 Z'],
  },
  {
    id: 'rect-card-notch',
    arName: 'بطاقة تقنية مشطوفة',
    enName: 'Tech Cut Card',
    category: 'rectangles',
    paths: ['M 16 14 L 62 14 L 70 22 L 92 22 L 92 74 L 80 86 L 8 86 L 8 22 Z'],
  },

  // =========================================================================
  // 2. GEOMETRIC & DECORATIVE VECTOR SHAPES
  // =========================================================================
  {
    id: 'geo-circle',
    arName: 'دائرة كاملة',
    enName: 'Circle',
    category: 'geometric',
    paths: ['M 50 10 A 40 40 0 1 0 50 90 A 40 40 0 1 0 50 10 Z'],
  },
  {
    id: 'geo-ring',
    arName: 'حلقة مفرّغة',
    enName: 'Donut Ring',
    category: 'geometric',
    paths: ['M 50 10 A 40 40 0 1 0 50 90 A 40 40 0 1 0 50 10 Z M 50 26 A 24 24 0 1 1 50 74 A 24 24 0 1 1 50 26 Z'],
  },
  {
    id: 'geo-triangle',
    arName: 'مثلث',
    enName: 'Triangle',
    category: 'geometric',
    paths: ['M 50 12 L 90 84 L 10 84 Z'],
  },
  {
    id: 'geo-diamond',
    arName: 'معيّن',
    enName: 'Diamond',
    category: 'geometric',
    paths: ['M 50 8 L 90 50 L 50 92 L 10 50 Z'],
  },
  {
    id: 'geo-parallelogram',
    arName: 'متوازي أضلاع',
    enName: 'Parallelogram',
    category: 'geometric',
    paths: ['M 24 20 L 92 20 L 76 80 L 8 80 Z'],
  },
  {
    id: 'geo-trapezoid',
    arName: 'شبه منحرف',
    enName: 'Trapezoid',
    category: 'geometric',
    paths: ['M 24 20 L 76 20 L 92 80 L 8 80 Z'],
  },
  {
    id: 'geo-pentagon',
    arName: 'خماسي',
    enName: 'Pentagon',
    category: 'geometric',
    paths: ['M 50 10 L 90 39 L 75 86 L 25 86 L 10 39 Z'],
  },
  {
    id: 'geo-hexagon',
    arName: 'سداسي',
    enName: 'Hexagon',
    category: 'geometric',
    paths: ['M 50 8 L 88 29 L 88 71 L 50 92 L 12 71 L 12 29 Z'],
  },
  {
    id: 'geo-octagon',
    arName: 'ثماني',
    enName: 'Octagon',
    category: 'geometric',
    paths: ['M 33 10 L 67 10 L 90 33 L 90 67 L 67 90 L 33 90 L 10 67 L 10 33 Z'],
  },
  {
    id: 'geo-star5',
    arName: 'نجمة خماسية',
    enName: 'Star 5',
    category: 'geometric',
    paths: ['M 50 8 L 62 36 L 92 39 L 69 59 L 76 90 L 50 74 L 24 90 L 31 59 L 8 39 L 38 36 Z'],
  },
  {
    id: 'geo-star4',
    arName: 'نجمة رباعية بريق',
    enName: 'Sparkle 4-Point',
    category: 'geometric',
    paths: ['M 50 6 Q 54 46 94 50 Q 54 54 50 94 Q 46 54 6 50 Q 46 46 50 6 Z'],
  },
  {
    id: 'geo-star8',
    arName: 'نجمة ثمانية إسلامية',
    enName: 'Octagram Star',
    category: 'geometric',
    paths: ['M 50 6 L 61 23 L 81 19 L 77 39 L 94 50 L 77 61 L 81 81 L 61 77 L 50 94 L 39 77 L 19 81 L 23 61 L 6 50 L 23 39 L 19 19 L 39 23 Z'],
  },
  {
    id: 'geo-heart',
    arName: 'قلب',
    enName: 'Heart',
    category: 'geometric',
    paths: ['M 50 86 C 46 82 10 58 10 34 C 10 19 22 10 35 10 C 43 10 48 15 50 20 C 52 15 57 10 65 10 C 78 10 90 19 90 34 C 90 58 54 82 50 86 Z'],
  },
  {
    id: 'geo-arch',
    arName: 'قوس معماري',
    enName: 'Arch Window',
    category: 'geometric',
    paths: ['M 16 90 L 16 44 A 34 34 0 0 1 84 44 L 84 90 Z'],
  },
  {
    id: 'geo-crescent',
    arName: 'هلال',
    enName: 'Crescent',
    category: 'geometric',
    paths: ['M 62 12 A 38 38 0 1 0 86 72 A 29 29 0 1 1 62 12 Z'],
  },
  {
    id: 'geo-drop',
    arName: 'قطرة',
    enName: 'Water Drop',
    category: 'geometric',
    paths: ['M 50 10 C 66 34 82 48 82 64 A 32 32 0 1 1 18 64 C 18 48 34 34 50 10 Z'],
  },
  {
    id: 'geo-leaf',
    arName: 'ورقة نبات',
    enName: 'Leaf',
    category: 'geometric',
    paths: ['M 84 16 C 46 16 18 38 18 76 L 18 84 L 26 84 C 64 84 84 56 84 16 Z'],
  },
  {
    id: 'geo-cloud',
    arName: 'سحابة',
    enName: 'Cloud',
    category: 'geometric',
    paths: ['M 28 76 L 74 76 A 16 16 0 0 0 76 44 A 22 22 0 0 0 34 38 A 18 18 0 0 0 28 76 Z'],
  },
  {
    id: 'geo-speech',
    arName: 'فقاعة محادثة',
    enName: 'Speech Bubble',
    category: 'geometric',
    paths: ['M 20 18 L 80 18 Q 92 18 92 30 L 92 60 Q 92 72 80 72 L 42 72 L 22 86 L 26 72 L 20 72 Q 8 72 8 60 L 8 30 Q 8 18 20 18 Z'],
  },
  {
    id: 'geo-shield',
    arName: 'درع',
    enName: 'Shield',
    category: 'geometric',
    paths: ['M 50 10 L 84 22 L 84 48 C 84 70 68 84 50 92 C 32 84 16 70 16 48 L 16 22 Z'],
  },
  {
    id: 'geo-crown',
    arName: 'تاج ملكي',
    enName: 'Crown',
    category: 'geometric',
    paths: ['M 12 78 L 8 30 L 32 50 L 50 20 L 68 50 L 92 30 L 88 78 Z'],
  },
  {
    id: 'geo-bolt',
    arName: 'برق / طاقة',
    enName: 'Lightning Bolt',
    category: 'geometric',
    paths: ['M 58 8 L 22 54 L 46 54 L 38 92 L 78 44 L 54 44 Z'],
  },
  {
    id: 'geo-plus',
    arName: 'زائد / صليب',
    enName: 'Plus Cross',
    category: 'geometric',
    paths: ['M 38 14 L 62 14 L 62 38 L 86 38 L 86 62 L 62 62 L 62 86 L 38 86 L 38 62 L 14 62 L 14 38 L 38 38 Z'],
  },
  {
    id: 'geo-ribbon',
    arName: 'شارة شريط',
    enName: 'Bookmark Ribbon',
    category: 'geometric',
    paths: ['M 24 12 L 76 12 Q 82 12 82 18 L 82 88 L 50 68 L 18 88 L 18 18 Q 18 12 24 12 Z'],
  },

  // =========================================================================
  // 3. FAMOUS UI & INTERFACE ICONS
  // =========================================================================
  {
    id: 'ui-home',
    arName: 'الرئيسية',
    enName: 'Home',
    category: 'ui',
    paths: ['M 50 12 L 88 46 L 78 46 L 78 86 L 58 86 L 58 60 L 42 60 L 42 86 L 22 86 L 22 46 L 12 46 Z'],
  },
  {
    id: 'ui-search',
    arName: 'بحث',
    enName: 'Search',
    category: 'ui',
    paths: ['M 44 16 A 26 26 0 1 0 44 68 A 26 26 0 1 0 44 16 Z M 44 26 A 16 16 0 1 1 44 58 A 16 16 0 1 1 44 26 Z', 'M 60 64 L 66 58 L 88 80 L 82 86 Z'],
  },
  {
    id: 'ui-user',
    arName: 'مستخدم / ملف شخصي',
    enName: 'User Profile',
    category: 'ui',
    paths: ['M 50 14 A 16 16 0 1 0 50 46 A 16 16 0 1 0 50 14 Z', 'M 18 84 C 18 64 32 54 50 54 C 68 54 82 64 82 84 Z'],
  },
  {
    id: 'ui-settings',
    arName: 'إعدادات (ترس)',
    enName: 'Settings Gear',
    category: 'ui',
    paths: ['M 44 10 L 56 10 L 59 21 A 30 30 0 0 1 68 25 L 78 19 L 86 27 L 80 37 A 30 30 0 0 1 84 46 L 94 49 L 94 61 L 83 64 A 30 30 0 0 1 79 73 L 85 83 L 77 91 L 67 85 A 30 30 0 0 1 58 89 L 55 98 L 43 98 L 40 87 A 30 30 0 0 1 31 83 L 21 89 L 13 81 L 19 71 A 30 30 0 0 1 15 62 L 6 59 L 6 47 L 17 44 A 30 30 0 0 1 21 35 L 15 25 L 23 17 L 33 23 A 30 30 0 0 1 42 19 Z M 50 38 A 16 16 0 1 0 50 70 A 16 16 0 1 0 50 38 Z'],
  },
  {
    id: 'ui-bell',
    arName: 'جرس إشعارات',
    enName: 'Notification Bell',
    category: 'ui',
    paths: ['M 50 12 C 34 12 24 24 24 40 L 24 62 L 14 74 L 86 74 L 76 62 L 76 40 C 76 24 66 12 50 12 Z', 'M 40 78 A 10 10 0 0 0 60 78 Z'],
  },
  {
    id: 'ui-check',
    arName: 'علامة صح',
    enName: 'Checkmark',
    category: 'ui',
    paths: ['M 14 52 L 24 42 L 42 60 L 78 22 L 88 32 L 42 80 Z'],
  },
  {
    id: 'ui-check-circle',
    arName: 'توثيق / صح دائري',
    enName: 'Verified Check',
    category: 'ui',
    paths: ['M 50 10 A 40 40 0 1 0 50 90 A 40 40 0 1 0 50 10 Z M 44 68 L 28 52 L 35 45 L 44 54 L 66 32 L 73 39 Z'],
  },
  {
    id: 'ui-lock',
    arName: 'قفل أمان',
    enName: 'Lock',
    category: 'ui',
    paths: ['M 24 46 L 76 46 Q 82 46 82 52 L 82 84 Q 82 90 76 90 L 24 90 Q 18 90 18 84 L 18 52 Q 18 46 24 46 Z', 'M 32 46 L 32 32 A 18 18 0 0 1 68 32 L 68 46 L 59 46 L 59 32 A 9 9 0 0 0 41 32 L 41 46 Z'],
  },
  {
    id: 'ui-eye',
    arName: 'عين / معاينة',
    enName: 'Eye View',
    category: 'ui',
    paths: ['M 8 50 C 20 28 36 22 50 22 C 64 22 80 28 92 50 C 80 72 64 78 50 78 C 36 78 20 72 8 50 Z M 50 36 A 14 14 0 1 0 50 64 A 14 14 0 1 0 50 36 Z'],
  },
  {
    id: 'ui-location',
    arName: 'موقع / دبوس خريطة',
    enName: 'Map Pin',
    category: 'ui',
    paths: ['M 50 10 C 31 10 18 23 18 41 C 18 64 50 92 50 92 C 50 92 82 64 82 41 C 82 23 69 10 50 10 Z M 50 28 A 12 12 0 1 1 50 52 A 12 12 0 1 1 50 28 Z'],
  },
  {
    id: 'ui-calendar',
    arName: 'تقويم',
    enName: 'Calendar',
    category: 'ui',
    paths: ['M 18 22 L 82 22 Q 88 22 88 28 L 88 82 Q 88 88 82 88 L 18 88 Q 12 88 12 82 L 12 28 Q 12 22 18 22 Z M 22 42 L 22 78 L 78 78 L 78 42 Z', 'M 28 12 L 36 12 L 36 26 L 28 26 Z M 64 12 L 72 12 L 72 26 L 64 26 Z'],
  },
  {
    id: 'ui-clock',
    arName: 'ساعة / وقت',
    enName: 'Clock',
    category: 'ui',
    paths: ['M 50 10 A 40 40 0 1 0 50 90 A 40 40 0 1 0 50 10 Z M 50 20 A 30 30 0 1 1 50 80 A 30 30 0 1 1 50 20 Z', 'M 46 28 L 54 28 L 54 50 L 68 58 L 64 65 L 46 54 Z'],
  },
  {
    id: 'ui-download',
    arName: 'تحميل',
    enName: 'Download',
    category: 'ui',
    paths: ['M 44 14 L 56 14 L 56 52 L 70 52 L 50 74 L 30 52 L 44 52 Z', 'M 14 78 L 86 78 L 86 88 L 14 88 Z'],
  },
  {
    id: 'ui-upload',
    arName: 'رفع ملف',
    enName: 'Upload',
    category: 'ui',
    paths: ['M 50 14 L 70 36 L 56 36 L 56 70 L 44 70 L 44 36 L 30 36 Z', 'M 14 78 L 86 78 L 86 88 L 14 88 Z'],
  },
  {
    id: 'ui-trash',
    arName: 'سلة حذف',
    enName: 'Trash',
    category: 'ui',
    paths: ['M 18 26 L 82 26 L 82 34 L 18 34 Z M 36 14 L 64 14 L 64 24 L 36 24 Z', 'M 24 38 L 76 38 L 72 88 L 28 88 Z'],
  },
  {
    id: 'ui-edit',
    arName: 'قلم تعديل',
    enName: 'Edit Pencil',
    category: 'ui',
    paths: ['M 16 84 L 22 62 L 68 16 L 84 32 L 38 78 Z M 74 10 L 90 26 L 86 30 L 70 14 Z'],
  },
  {
    id: 'ui-folder',
    arName: 'مجلد',
    enName: 'Folder',
    category: 'ui',
    paths: ['M 14 20 L 42 20 L 52 32 L 86 32 Q 92 32 92 38 L 92 78 Q 92 84 86 84 L 14 84 Q 8 84 8 78 L 8 26 Q 8 20 14 20 Z'],
  },
  {
    id: 'ui-grid',
    arName: 'شبكة لوحة تحكم',
    enName: 'Dashboard Grid',
    category: 'ui',
    paths: ['M 14 14 L 44 14 L 44 44 L 14 44 Z M 56 14 L 86 14 L 86 44 L 56 44 Z M 14 56 L 44 56 L 44 86 L 14 86 Z M 56 56 L 86 56 L 86 86 L 56 86 Z'],
  },
  {
    id: 'ui-layers',
    arName: 'طبقات',
    enName: 'Layers',
    category: 'ui',
    paths: ['M 50 14 L 90 34 L 50 54 L 10 34 Z', 'M 10 52 L 50 72 L 90 52 L 90 60 L 50 80 L 10 60 Z', 'M 10 68 L 50 88 L 90 68 L 90 76 L 50 96 L 10 76 Z'],
  },
  {
    id: 'ui-tag',
    arName: 'وسم / سعر',
    enName: 'Price Tag',
    category: 'ui',
    paths: ['M 14 14 L 48 14 L 88 54 L 54 88 L 14 48 Z M 30 24 A 6 6 0 1 0 30 36 A 6 6 0 1 0 30 24 Z'],
  },
  {
    id: 'ui-flag',
    arName: 'علم / علامة',
    enName: 'Flag',
    category: 'ui',
    paths: ['M 20 12 L 28 12 L 28 88 L 20 88 Z', 'M 32 16 L 84 16 L 72 34 L 84 52 L 32 52 Z'],
  },
  {
    id: 'ui-link',
    arName: 'رابط',
    enName: 'Link Chain',
    category: 'ui',
    paths: ['M 36 68 L 26 68 A 18 18 0 0 1 26 32 L 36 32 L 36 42 L 26 42 A 8 8 0 0 0 26 58 L 36 58 Z', 'M 64 32 L 74 32 A 18 18 0 0 1 74 68 L 64 68 L 64 58 L 74 58 A 8 8 0 0 0 74 42 L 64 42 Z', 'M 34 45 L 66 45 L 66 55 L 34 55 Z'],
  },

  // =========================================================================
  // 4. FAMOUS SOCIAL & COMMUNICATION ICONS
  // =========================================================================
  {
    id: 'soc-instagram',
    arName: 'إنستغرام',
    enName: 'Instagram',
    category: 'social',
    paths: [
      'M 28 12 L 72 12 Q 88 12 88 28 L 88 72 Q 88 88 72 88 L 28 88 Q 12 88 12 72 L 12 28 Q 12 12 28 12 Z M 28 21 Q 21 21 21 28 L 21 72 Q 21 79 28 79 L 72 79 Q 79 79 79 72 L 79 28 Q 79 21 72 21 Z',
      'M 50 32 A 18 18 0 1 0 50 68 A 18 18 0 1 0 50 32 Z M 50 41 A 9 9 0 1 1 50 59 A 9 9 0 1 1 50 41 Z',
      'M 70 26 A 4.5 4.5 0 1 0 70 35 A 4.5 4.5 0 1 0 70 26 Z',
    ],
  },
  {
    id: 'soc-x',
    arName: 'إكس (تويتر)',
    enName: 'X / Twitter',
    category: 'social',
    paths: ['M 14 14 L 36 14 L 54 40 L 76 14 L 86 14 L 59 46 L 88 86 L 66 86 L 46 58 L 22 86 L 12 86 L 41 52 Z'],
  },
  {
    id: 'soc-youtube',
    arName: 'يوتيوب',
    enName: 'YouTube',
    category: 'social',
    paths: ['M 22 22 L 78 22 Q 92 22 92 36 L 92 64 Q 92 78 78 78 L 22 78 Q 8 78 8 64 L 8 36 Q 8 22 22 22 Z M 42 36 L 42 64 L 66 50 Z'],
  },
  {
    id: 'soc-whatsapp',
    arName: 'واتساب',
    enName: 'WhatsApp',
    category: 'social',
    paths: ['M 50 10 A 38 38 0 1 0 18 70 L 12 90 L 33 84 A 38 38 0 0 0 50 86 A 38 38 0 0 0 50 10 Z M 37 32 C 40 32 43 39 42 42 C 40 44 38 45 40 49 C 43 54 48 58 53 61 C 57 63 58 61 60 59 C 63 58 69 61 69 64 C 69 68 63 72 57 71 C 45 69 32 56 30 44 C 29 38 33 32 37 32 Z'],
  },
  {
    id: 'soc-telegram',
    arName: 'تيليجرام / إرسال',
    enName: 'Telegram / Send',
    category: 'social',
    paths: ['M 10 48 L 88 16 L 74 84 L 48 64 L 36 74 L 38 56 L 72 30 L 32 52 Z'],
  },
  {
    id: 'soc-tiktok',
    arName: 'تيك توك',
    enName: 'TikTok Note',
    category: 'social',
    paths: ['M 54 12 L 66 12 C 67 24 75 31 86 33 L 86 45 C 77 45 70 42 66 38 L 66 64 A 22 22 0 1 1 44 42 L 44 54 A 10 10 0 1 0 54 64 Z'],
  },
  {
    id: 'soc-snapchat',
    arName: 'سناب شات',
    enName: 'Snapchat Ghost',
    category: 'social',
    paths: ['M 50 12 C 34 12 26 24 26 42 L 26 48 L 16 52 L 24 58 C 21 68 14 74 10 76 C 18 82 28 80 34 82 C 40 84 44 88 50 88 C 56 88 60 84 66 82 C 72 80 82 82 90 76 C 86 74 79 68 76 58 L 84 52 L 74 48 L 74 42 C 74 24 66 12 50 12 Z'],
  },
  {
    id: 'soc-linkedin',
    arName: 'لينكدإن',
    enName: 'LinkedIn',
    category: 'social',
    paths: ['M 18 14 L 82 14 Q 86 14 86 18 L 86 82 Q 86 86 82 86 L 18 86 Q 14 86 14 82 L 14 18 Q 14 14 18 14 Z M 26 40 L 26 74 L 36 74 L 36 40 Z M 31 24 A 5.5 5.5 0 1 0 31 35 A 5.5 5.5 0 1 0 31 24 Z M 45 40 L 45 74 L 55 74 L 55 56 C 55 50 64 49 64 56 L 64 74 L 74 74 L 74 53 C 74 39 58 38 55 45 L 55 40 Z'],
  },
  {
    id: 'soc-github',
    arName: 'قيت هب',
    enName: 'GitHub',
    category: 'social',
    paths: ['M 50 10 A 40 40 0 0 0 37 88 C 39 88 40 87 40 86 L 40 77 C 29 79 27 72 27 72 C 25 67 22 66 22 66 C 18 63 22 63 22 63 C 26 64 29 68 29 68 C 33 74 39 72 41 71 C 41 68 42 66 44 65 C 35 64 26 61 26 46 C 26 41 28 38 30 35 C 29 34 28 29 31 24 C 31 24 35 23 41 28 C 44 27 47 26 50 26 C 53 26 56 27 59 28 C 65 23 69 24 69 24 C 72 29 71 34 70 35 C 72 38 74 41 74 46 C 74 61 65 64 56 65 C 58 67 60 70 60 75 L 60 86 C 60 87 61 88 63 88 A 40 40 0 0 0 50 10 Z'],
  },
  {
    id: 'soc-mail',
    arName: 'بريد إلكتروني',
    enName: 'Email Envelope',
    category: 'social',
    paths: ['M 12 22 L 88 22 L 88 78 L 12 78 Z M 18 28 L 50 52 L 82 28 Z'],
  },
  {
    id: 'soc-phone',
    arName: 'هاتف / اتصال',
    enName: 'Phone Call',
    category: 'social',
    paths: ['M 24 14 L 40 14 L 46 34 L 36 42 C 42 54 46 58 58 64 L 66 54 L 86 60 L 86 76 C 86 84 78 88 70 86 C 36 78 18 54 14 26 C 13 18 18 14 24 14 Z'],
  },
  {
    id: 'soc-globe',
    arName: 'موقع ويب / عالم',
    enName: 'Web Globe',
    category: 'social',
    paths: ['M 50 10 A 40 40 0 1 0 50 90 A 40 40 0 1 0 50 10 Z M 50 18 A 32 32 0 1 1 50 82 A 32 32 0 1 1 50 18 Z', 'M 14 46 L 86 46 L 86 54 L 14 54 Z', 'M 50 14 C 34 28 34 72 50 86 C 66 72 66 28 50 14 Z M 50 22 C 58 34 58 66 50 78 C 42 66 42 34 50 22 Z'],
  },
  {
    id: 'soc-share',
    arName: 'مشاركة',
    enName: 'Share Nodes',
    category: 'social',
    paths: ['M 72 14 A 11 11 0 1 0 72 36 A 11 11 0 1 0 72 14 Z M 26 39 A 11 11 0 1 0 26 61 A 11 11 0 1 0 26 39 Z M 72 64 A 11 11 0 1 0 72 86 A 11 11 0 1 0 72 64 Z', 'M 34 45 L 64 27 L 67 32 L 37 50 Z M 37 50 L 67 68 L 64 73 L 34 55 Z'],
  },
  {
    id: 'soc-wifi',
    arName: 'واي فاي',
    enName: 'Wi-Fi',
    category: 'social',
    paths: ['M 50 72 A 7 7 0 1 0 50 86 A 7 7 0 1 0 50 72 Z', 'M 32 62 A 24 24 0 0 1 68 62 L 62 68 A 16 16 0 0 0 38 68 Z', 'M 18 48 A 42 42 0 0 1 82 48 L 76 54 A 34 34 0 0 0 24 54 Z', 'M 6 36 A 58 58 0 0 1 94 36 L 88 42 A 50 50 0 0 0 12 42 Z'],
  },

  // =========================================================================
  // 5. MEDIA, TECH & BUSINESS ICONS
  // =========================================================================
  {
    id: 'med-play',
    arName: 'تشغيل',
    enName: 'Play',
    category: 'media',
    paths: ['M 24 14 L 84 50 L 24 86 Z'],
  },
  {
    id: 'med-pause',
    arName: 'إيقاف مؤقت',
    enName: 'Pause',
    category: 'media',
    paths: ['M 22 16 L 42 16 L 42 84 L 22 84 Z M 58 16 L 78 16 L 78 84 L 58 84 Z'],
  },
  {
    id: 'med-music',
    arName: 'موسيقى',
    enName: 'Music Note',
    category: 'media',
    paths: ['M 40 22 L 84 14 L 84 68 A 12 12 0 1 1 74 56 L 74 28 L 48 33 L 48 74 A 12 12 0 1 1 38 62 Z'],
  },
  {
    id: 'med-camera',
    arName: 'كاميرا تصوير',
    enName: 'Camera',
    category: 'media',
    paths: ['M 14 28 L 32 28 L 38 16 L 62 16 L 68 28 L 86 28 Q 92 28 92 34 L 92 78 Q 92 84 86 84 L 14 84 Q 8 84 8 78 L 8 34 Q 8 28 14 28 Z M 50 40 A 16 16 0 1 0 50 72 A 16 16 0 1 0 50 40 Z'],
  },
  {
    id: 'med-mic',
    arName: 'مايكروفون',
    enName: 'Microphone',
    category: 'media',
    paths: ['M 50 12 A 14 14 0 0 1 64 26 L 64 50 A 14 14 0 0 1 36 50 L 36 26 A 14 14 0 0 1 50 12 Z', 'M 24 48 L 31 48 A 19 19 0 0 0 69 48 L 76 48 A 26 26 0 0 1 54 74 L 54 84 L 66 84 L 66 90 L 34 90 L 34 84 L 46 84 L 46 74 A 26 26 0 0 1 24 48 Z'],
  },
  {
    id: 'med-headphones',
    arName: 'سماعات رأس',
    enName: 'Headphones',
    category: 'media',
    paths: ['M 16 54 A 34 34 0 0 1 84 54 L 84 78 Q 84 86 76 86 L 68 86 L 68 56 L 76 56 A 26 26 0 0 0 24 56 L 32 56 L 32 86 L 24 86 Q 16 86 16 78 Z'],
  },
  {
    id: 'med-sun',
    arName: 'شمس / إضاءة',
    enName: 'Sun',
    category: 'media',
    paths: ['M 50 30 A 20 20 0 1 0 50 70 A 20 20 0 1 0 50 30 Z', 'M 46 8 L 54 8 L 54 22 L 46 22 Z M 46 78 L 54 78 L 54 92 L 46 92 Z M 8 46 L 22 46 L 22 54 L 8 54 Z M 78 46 L 92 46 L 92 54 L 78 54 Z M 18 24 L 24 18 L 34 28 L 28 34 Z M 66 72 L 72 66 L 82 76 L 76 82 Z M 76 18 L 82 24 L 72 34 L 66 28 Z M 28 66 L 34 72 L 24 82 L 18 76 Z'],
  },
  {
    id: 'med-flame',
    arName: 'شعلة / ترند',
    enName: 'Flame Fire',
    category: 'media',
    paths: ['M 52 10 C 62 28 80 38 80 58 A 30 30 0 1 1 20 58 C 20 44 28 32 36 26 C 35 36 42 40 46 36 C 48 26 48 18 52 10 Z'],
  },
  {
    id: 'med-rocket',
    arName: 'صاروخ / إطلاق',
    enName: 'Rocket',
    category: 'media',
    paths: ['M 50 8 C 66 22 72 42 68 64 L 82 76 L 66 76 L 58 84 L 42 84 L 34 76 L 18 76 L 32 64 C 28 42 34 22 50 8 Z M 50 32 A 7 7 0 1 0 50 46 A 7 7 0 1 0 50 32 Z'],
  },
  {
    id: 'med-trophy',
    arName: 'كأس / إنجاز',
    enName: 'Trophy',
    category: 'media',
    paths: ['M 26 14 L 74 14 L 74 42 C 74 56 64 64 54 66 L 54 78 L 70 78 L 70 86 L 30 86 L 30 78 L 46 78 L 46 66 C 36 64 26 56 26 42 Z M 12 20 L 22 20 L 22 42 L 16 42 Q 12 42 12 36 Z M 78 20 L 88 20 L 88 36 Q 88 42 84 42 L 78 42 Z'],
  },
  {
    id: 'med-cart',
    arName: 'سلة تسوق',
    enName: 'Shopping Cart',
    category: 'media',
    paths: ['M 10 18 L 24 18 L 34 62 L 78 62 L 88 28 L 28 28 L 30 36 L 78 36 L 72 54 L 40 54 L 30 12 L 10 12 Z', 'M 38 72 A 7 7 0 1 0 38 86 A 7 7 0 1 0 38 72 Z M 70 72 A 7 7 0 1 0 70 86 A 7 7 0 1 0 70 72 Z'],
  },
  {
    id: 'med-bag',
    arName: 'حقيبة متجر',
    enName: 'Shopping Bag',
    category: 'media',
    paths: ['M 20 30 L 80 30 L 86 86 L 14 86 Z', 'M 34 30 A 16 16 0 0 1 66 30 L 58 30 A 8 8 0 0 0 42 30 Z'],
  },
  {
    id: 'med-card',
    arName: 'بطاقة دفع',
    enName: 'Credit Card',
    category: 'media',
    paths: ['M 14 22 L 86 22 Q 92 22 92 28 L 92 72 Q 92 78 86 78 L 14 78 Q 8 78 8 72 L 8 28 Q 8 22 14 22 Z M 14 36 L 14 46 L 86 46 L 86 36 Z'],
  },
  {
    id: 'med-chart',
    arName: 'رسم بياني',
    enName: 'Bar Chart',
    category: 'media',
    paths: ['M 16 54 L 32 54 L 32 86 L 16 86 Z M 42 32 L 58 32 L 58 86 L 42 86 Z M 68 14 L 84 14 L 84 86 L 68 86 Z'],
  },
  {
    id: 'med-code',
    arName: 'كود برمجي',
    enName: 'Code Brackets',
    category: 'media',
    paths: ['M 34 26 L 10 50 L 34 74 L 40 68 L 22 50 L 40 32 Z', 'M 66 26 L 90 50 L 66 74 L 60 68 L 78 50 L 60 32 Z', 'M 54 18 L 62 20 L 46 82 L 38 80 Z'],
  },
  {
    id: 'med-bulb',
    arName: 'فكرة / مصباح',
    enName: 'Idea Bulb',
    category: 'media',
    paths: ['M 50 10 A 26 26 0 0 0 34 57 L 36 68 L 64 68 L 66 57 A 26 26 0 0 0 50 10 Z', 'M 38 74 L 62 74 L 60 82 L 40 82 Z M 43 86 L 57 86 L 55 92 L 45 92 Z'],
  },
  {
    id: 'med-image',
    arName: 'أيقونة صورة',
    enName: 'Photo Frame',
    category: 'media',
    paths: ['M 14 18 L 86 18 Q 90 18 90 22 L 90 78 Q 90 82 86 82 L 14 82 Q 10 82 10 78 L 10 22 Q 10 18 14 18 Z M 18 72 L 38 48 L 54 64 L 68 50 L 82 72 Z M 34 30 A 7 7 0 1 0 34 44 A 7 7 0 1 0 34 30 Z'],
  },

  // =========================================================================
  // 6. ARROWS & DIRECTIONAL VECTORS
  // =========================================================================
  {
    id: 'arr-right',
    arName: 'سهم يمين',
    enName: 'Arrow Right',
    category: 'arrows',
    paths: ['M 12 40 L 58 40 L 58 22 L 90 50 L 58 78 L 58 60 L 12 60 Z'],
  },
  {
    id: 'arr-left',
    arName: 'سهم يسار',
    enName: 'Arrow Left',
    category: 'arrows',
    paths: ['M 88 40 L 42 40 L 42 22 L 10 50 L 42 78 L 42 60 L 88 60 Z'],
  },
  {
    id: 'arr-up',
    arName: 'سهم أعلى',
    enName: 'Arrow Up',
    category: 'arrows',
    paths: ['M 40 88 L 40 42 L 22 42 L 50 10 L 78 42 L 60 42 L 60 88 Z'],
  },
  {
    id: 'arr-down',
    arName: 'سهم أسفل',
    enName: 'Arrow Down',
    category: 'arrows',
    paths: ['M 40 12 L 40 58 L 22 58 L 50 90 L 78 58 L 60 58 L 60 12 Z'],
  },
  {
    id: 'arr-double',
    arName: 'سهم باتجاهين',
    enName: 'Double Arrow',
    category: 'arrows',
    paths: ['M 10 50 L 34 26 L 34 41 L 66 41 L 66 26 L 90 50 L 66 74 L 66 59 L 34 59 L 34 74 Z'],
  },
  {
    id: 'arr-up-right',
    arName: 'سهم مائل للأعلى',
    enName: 'Diagonal Arrow',
    category: 'arrows',
    paths: ['M 24 18 L 82 18 L 82 76 L 68 76 L 68 42 L 26 84 L 16 74 L 58 32 L 24 32 Z'],
  },
  {
    id: 'arr-curved',
    arName: 'سهم دائري منحني',
    enName: 'Curved Return',
    category: 'arrows',
    paths: ['M 36 16 L 12 36 L 36 56 L 36 42 L 60 42 C 72 42 76 52 76 62 C 76 72 68 76 56 76 L 34 76 L 34 86 L 58 86 C 78 86 88 74 88 60 C 88 42 76 30 58 30 L 36 30 Z'],
  },
  {
    id: 'arr-chevron',
    arName: 'سهم شيفرون عريض',
    enName: 'Chevron Ribbon',
    category: 'arrows',
    paths: ['M 14 20 L 62 20 L 88 50 L 62 80 L 14 80 L 40 50 Z'],
  },
];

export function buildParametricHeartPath(cornerRoundness = 0): string {
  // cornerRoundness: 0 (sharp classic point) .. 40 (soft rounded heart tip & fuller lobes)
  const t = Math.max(0, Math.min(1, cornerRoundness / 40));
  const dipY = (24 - t * 6).toFixed(1);
  const tipOffset = (t * 9).toFixed(1);
  const leftTipX = (50 - t * 6.5).toFixed(1);
  const rightTipX = (50 + t * 6.5).toFixed(1);
  const tipY = (88 - t * 3.5).toFixed(1);
  const ctrlLowY = (88 - t * 1.5).toFixed(1);
  if (t <= 0.02) {
    return `M 50 88 C 50 88 12 62 12 36 C 12 20 24 12 36 12 C 44 12 48 18 50 ${dipY} C 52 18 56 12 64 12 C 76 12 88 20 88 36 C 88 62 50 88 50 88 Z`;
  }
  return `M ${leftTipX} ${tipY} Q 50 ${(Number(ctrlLowY) + Number(tipOffset) * 0.25).toFixed(1)} ${rightTipX} ${tipY} C 74 72 88 56 88 36 C 88 20 76 12 64 12 C 56 12 52 18 50 ${dipY} C 48 18 44 12 36 12 C 24 12 12 20 12 36 C 12 56 26 72 ${leftTipX} ${tipY} Z`;
}

export function resolveShapePaths(item: VectorShapeItem, cornerRoundness = 0): string[] {
  if (item.id === 'heart-parametric' || item.id === 'geo-heart') {
    return [buildParametricHeartPath(cornerRoundness)];
  }
  if (item.id === 'rect-sharp' || item.id === 'rect-rounded') {
    const r = Math.max(0, Math.min(32, item.id === 'rect-rounded' ? Math.max(8, cornerRoundness * 0.8) : cornerRoundness * 0.8));
    if (r <= 0.5) return ['M 8 18 L 92 18 L 92 82 L 8 82 Z'];
    const x1 = (8 + r).toFixed(1);
    const x2 = (92 - r).toFixed(1);
    const y1 = (18 + r).toFixed(1);
    const y2 = (82 - r).toFixed(1);
    return [`M ${x1} 18 L ${x2} 18 Q 92 18 92 ${y1} L 92 ${y2} Q 92 82 ${x2} 82 L ${x1} 82 Q 8 82 8 ${y2} L 8 ${y1} Q 8 18 ${x1} 18 Z`];
  }
  return item.paths;
}

export function buildShapeSvgMarkup(
  item: VectorShapeItem,
  color: string,
  style: 'fill' | 'stroke' | 'both',
  strokeWidth = 3,
  size = 220,
  rotationDeg = 0,
  cornerRoundness = 0
): string {
  const fill = style === 'stroke' ? 'none' : color;
  const stroke = style === 'fill' ? 'none' : color;
  const sw = ((strokeWidth / Math.max(40, size)) * 100).toFixed(2);
  const resolvedPaths = resolveShapePaths(item, cornerRoundness);
  const pathTags = resolvedPaths
    .map(
      (d) =>
        `    <path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" />`
    )
    .join('\n');
  const textTag = item.innerText
    ? `\n    <text x="50" y="61" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="38" fill="${color}">${item.innerText}</text>`
    : '';
  const rotAttr = rotationDeg ? ` transform="rotate(${rotationDeg} 50 50)"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">\n  <g${rotAttr}>\n${pathTags}${textTag}\n  </g>\n</svg>`;
}

