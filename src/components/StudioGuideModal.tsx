import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleAlert,
  Crop,
  Eraser,
  FlipHorizontal2,
  History,
  Keyboard,
  Lasso,
  Layers,
  MousePointer2,
  Paintbrush,
  PenTool,
  Plus,
  Scan,
  Scissors,
  Slash,
  Sparkles,
  Square,
  Stamp,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';

export type GuideModalTab = 'vector' | 'blur-windows' | 'tools' | 'gestures' | 'materials3d';

interface StudioGuideModalProps {
  open: boolean;
  lang: 'en' | 'ar';
  initialTab?: GuideModalTab;
  onClose: () => void;
  onOpenBlurWindowsPage?: () => void;
  onAddBlurWindowFx?: () => void;
}

interface GuideToolItem {
  icon: React.ReactNode;
  arName: string;
  enName: string;
  arDesc: string;
  enDesc: string;
}

const CIRCLE1_GUIDE: GuideToolItem[] = [
  {
    icon: <Scan className="w-4 h-4" />,
    arName: 'تحديد الخلفية',
    enName: 'Background Select',
    arDesc: 'يحدد خلفية التصميم تلقائياً بضغطة واحدة.',
    enDesc: 'Automatically selects the background with one click.',
  },
  {
    icon: <Wand2 className="w-4 h-4" />,
    arName: 'حسب اللون',
    enName: 'Color Range',
    arDesc: 'يحدد المناطق المتشابهة لونياً مع التحكم بالمدى اللوني.',
    enDesc: 'Selects matching color areas with adjustable tolerance.',
  },
  {
    icon: <Paintbrush className="w-4 h-4" />,
    arName: 'فرشاة التحديد',
    enName: 'Select Brush',
    arDesc: 'يرسم منطقة التحديد يدوياً بالفرشاة.',
    enDesc: 'Paints a custom selection mask freehand.',
  },
  {
    icon: <Lasso className="w-4 h-4" />,
    arName: 'تحديد حر',
    enName: 'Lasso',
    arDesc: 'يرسم تحديداً حراً حول أي شكل أو عنصر.',
    enDesc: 'Draws a freeform selection outline around any area.',
  },
  {
    icon: <Slash className="w-4 h-4" />,
    arName: 'خط فاصل',
    enName: 'Split Line',
    arDesc: 'يقسم التحديد بخط مستقيم إلى نصفين.',
    enDesc: 'Splits a selection cleanly along a straight line.',
  },
  {
    icon: <Square className="w-4 h-4" />,
    arName: 'مربع / زاوية',
    enName: 'Rect + Radius',
    arDesc: 'تحديد مستطيل مع تحكم باستدارة الزوايا.',
    enDesc: 'Rectangular selection with adjustable corner radius.',
  },
  {
    icon: <PenTool className="w-4 h-4" />,
    arName: 'قلم بيزييه',
    enName: 'Bezier Pen',
    arDesc: 'تحديد دقيق بالمنحنيات (اضغط Enter لإتمام التحديد).',
    enDesc: 'Precision Bezier curve selection (press Enter to finish).',
  },
  {
    icon: <FlipHorizontal2 className="w-4 h-4" />,
    arName: 'عكس التحديد',
    enName: 'Invert Selection',
    arDesc: 'يعكس المنطقة المحددة لتحديد ما خارجها.',
    enDesc: 'Swaps selected and unselected areas.',
  },
];

const CIRCLE2_GUIDE: GuideToolItem[] = [
  {
    icon: <Scissors className="w-4 h-4" />,
    arName: 'فصل',
    enName: 'Separate',
    arDesc: 'يفصل الجزء المحدد إلى طبقة جديدة ويمسح مكانه من الأصل.',
    enDesc: 'Cuts the selection onto a new independent layer.',
  },
  {
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="3" width="14" height="14" rx="3" />
        <circle cx="10" cy="10" r="3.4" fill="currentColor" />
      </svg>
    ),
    arName: 'تحويل لماسك',
    enName: 'To Mask',
    arDesc: 'يحول التحديد إلى قناع إخفاء (Mask) على الطبقة النشطة.',
    enDesc: 'Applies the active selection as a non-destructive layer mask.',
  },
  {
    icon: <Layers className="w-4 h-4" />,
    arName: 'لطبقة أخرى',
    enName: 'New Layer',
    arDesc: 'ينسخ الجزء المحدد إلى طبقة جديدة مع إبقاء الأصل.',
    enDesc: 'Copies the selection to a new layer while keeping the original.',
  },
  {
    icon: <Paintbrush className="w-4 h-4" />,
    arName: 'فرشاة الرسم',
    enName: 'Brush',
    arDesc: 'للرسم الحر واستخدام فرش الخط العربي العشر.',
    enDesc: 'Freehand painting and all 10 Arabic calligraphy brushes.',
  },
  {
    icon: <Eraser className="w-4 h-4" />,
    arName: 'ممحاة',
    enName: 'Eraser',
    arDesc: 'مسح الأجزاء غير المرغوبة من الطبقة النشطة.',
    enDesc: 'Erases pixels from the currently selected layer.',
  },
  {
    icon: <Sparkles className="w-4 h-4" />,
    arName: 'إخفاء ذكي',
    enName: 'Smart Hide',
    arDesc: 'يمسح أي عنصر ويدمج مكانه تلقائياً مع الخلفية.',
    enDesc: 'Removes objects and blends them seamlessly into the background.',
  },
  {
    icon: <Stamp className="w-4 h-4" />,
    arName: 'فرشة النسخ',
    enName: 'Clone Stamp',
    arDesc: 'تنسخ نسيجاً أو جزءاً من الصورة إلى مكان آخر.',
    enDesc: 'Samples and clones texture or details onto another area.',
  },
  {
    icon: <History className="w-4 h-4" />,
    arName: 'فرشة الاستعادة',
    enName: 'Restore Brush',
    arDesc: 'تستعيد الصورة الأصلية في المناطق التي تمسح فوقها.',
    enDesc: 'Restores original pixels wherever you paint.',
  },
  {
    icon: <Crop className="w-4 h-4" />,
    arName: 'قص مستطيل',
    enName: 'Rect Crop',
    arDesc: 'قص أبعاد الصفحة داخل إطار مستطيل.',
    enDesc: 'Crops the canvas cleanly to a rectangular frame.',
  },
];

interface ShortcutGuideItem {
  keys: React.ReactNode;
  arTitle: string;
  enTitle: string;
  arDesc: string;
  enDesc: string;
}

const KEYBOARD_GUIDE: ShortcutGuideItem[] = [
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
        <span className="text-[10px] opacity-60">+</span>
        <KeyBadge>C</KeyBadge>
        <span className="text-[10px] opacity-50">/</span>
        <KeyBadge>V</KeyBadge>
      </span>
    ),
    arTitle: 'نسخ ولصق فوري',
    enTitle: 'Instant Copy & Paste',
    arDesc: 'نسخ ولصق الطبقات أو التحديدات، كما يلصق Ctrl+V أي صورة منسوخة من باينترست مباشرة في المكتبة الذكية.',
    enDesc: 'Copy/paste selections or layers, and paste copied Pinterest images directly into Smart Library.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
        <span className="text-[10px] opacity-60">+</span>
        <KeyBadge>D</KeyBadge>
      </span>
    ),
    arTitle: 'تكرار مع السحب أو الأسهم',
    enTitle: 'Hold-Duplicate + Drag / Arrows',
    arDesc: 'اضغط مع الاستمرار على Ctrl+D ثم اسحب العنصر أو اضغط ← أو → لتكراره فوراً في نفس الاتجاه.',
    enDesc: 'Hold Ctrl+D then drag or press Left/Right arrow to duplicate the item immediately.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
        <span className="text-[10px] opacity-60">+</span>
        <KeyBadge>A</KeyBadge>
      </span>
    ),
    arTitle: 'تحديد الكل',
    enTitle: 'Select All',
    arDesc: 'يحدد كامل مساحة الصفحة النشطة بضغطة واحدة.',
    enDesc: 'Selects the entire active canvas area.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
        <span className="text-[10px] opacity-60">+</span>
        <KeyBadge>Z</KeyBadge>
        <span className="text-[10px] opacity-50">/</span>
        <KeyBadge>Y</KeyBadge>
      </span>
    ),
    arTitle: 'تراجع وإعادة',
    enTitle: 'Undo & Redo',
    arDesc: 'التراجع عن آخر تعديل (Ctrl+Z) أو إعادته (Ctrl+Y).',
    enDesc: 'Undo the last edit (Ctrl+Z) or redo it (Ctrl+Y).',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>
          <MousePointer2 className="w-3 h-3" />
        </KeyBadge>
        <KeyBadge>Esc</KeyBadge>
      </span>
    ),
    arTitle: 'الخروج والعودة للسهم (فوق ←)',
    enTitle: 'Exit to Arrow Tool (Above ←)',
    arDesc: 'يخرج فوراً من أي أداة أو وضع نشط ويعود لأداة السهم والتحريك.',
    enDesc: 'Exits any active tool or mode and returns to the Move/Arrow tool.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>
          <span className="inline-flex items-center gap-0.5 text-rose-300">
            <Trash2 className="w-3 h-3" />
            Del
          </span>
        </KeyBadge>
      </span>
    ),
    arTitle: 'حذف سريع (فوق →)',
    enTitle: 'Delete Key (Above →)',
    arDesc: 'يحذف الجزء المحدد داخل الطبقة، أو يحذف الطبقة النشطة إذا لم يوجد تحديد.',
    enDesc: 'Deletes the selected pixels, or removes the active layer when nothing is selected.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Shift ⇧</KeyBadge>
      </span>
    ),
    arTitle: 'مفتاح التقييد والإضافة (ضغط مستمر)',
    enTitle: 'Hold Shift Modifier',
    arDesc: 'إضافة إلى التحديد الحالي، قفل المحور الأفقي/العمودي أثناء التحريك، وقفل النسبة عند التكبير.',
    enDesc: 'Adds to selections, locks axis movement, and preserves aspect ratio while resizing.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
      </span>
    ),
    arTitle: 'مفتاح الطرح والالتقاط (ضغط مستمر)',
    enTitle: 'Hold Ctrl Modifier',
    arDesc: 'طرح من التحديد، التقاط أي صورة من «اكسبلور» للمكتبة الذكية، وتفعيل اختصارات الأسهم.',
    enDesc: 'Subtracts from selections, captures hovered Explore images to Library, and enables arrow combos.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-0.5" dir="ltr">
        <KeyBadge>
          <ArrowUp className="w-3 h-3" />
        </KeyBadge>
        <KeyBadge>
          <ArrowDown className="w-3 h-3" />
        </KeyBadge>
        <KeyBadge>
          <ArrowLeft className="w-3 h-3" />
        </KeyBadge>
        <KeyBadge>
          <ArrowRight className="w-3 h-3" />
        </KeyBadge>
      </span>
    ),
    arTitle: 'أسهم التحريك الدقيق + خطوة السهم (px)',
    enTitle: 'Accelerating Arrow Pad + Step (px)',
    arDesc: 'تحريك العنصر بالبكسل المحدد في خانة «خطوة السهم» مع تسارع تلقائي عند الضغط المستمر.',
    enDesc: 'Nudges the layer by your custom pixel step with automatic hold acceleration.',
  },
  {
    keys: (
      <span className="inline-flex items-center gap-1" dir="ltr">
        <KeyBadge>Ctrl</KeyBadge>
        <span className="text-[10px] opacity-60">+</span>
        <KeyBadge>↑ ↓ ← →</KeyBadge>
      </span>
    ),
    arTitle: 'اختصارات Ctrl مع الأسهم',
    enTitle: 'Ctrl + Arrow Combos',
    arDesc: 'Ctrl+↑ قص بخط · Ctrl+↓ قص بمضلع · Ctrl+← الصفحة السابقة · Ctrl+→ الصفحة التالية.',
    enDesc: 'Ctrl+↑ Slice Line · Ctrl+↓ Slice Polygon · Ctrl+← Previous Page · Ctrl+→ Next Page.',
  },
  {
    keys: (
      <KeyBadge>
        <Volume2 className="w-3 h-3 text-[#c8a96a]" />
      </KeyBadge>
    ),
    arTitle: 'صوت الكيبورد الميكانيكي',
    enTitle: 'Mechanical Key Sound Toggle',
    arDesc: 'لتشغيل أو كتم صوت نقرات الكيبورد المدمج في الشريط الأيمن.',
    enDesc: 'Toggles the tactile mechanical click sound for the on-screen keyboard deck.',
  },
];

interface BlurStepItem {
  num: string;
  arTitle: string;
  enTitle: string;
  arWhere: string;
  enWhere: string;
  arBody: string;
  enBody: string;
}

const BLUR_WINDOW_STEPS: BlurStepItem[] = [
  {
    num: '01',
    arTitle: 'ضع الخلفية أو أي عناصر واضحة بالأسفل',
    enTitle: 'Place Your Sharp Background or Elements Below',
    arWhere: 'ملف ← استيراد  ·  خلفية واضحة (Blur: 0px)',
    enWhere: 'File -> Import  ·  Sharp Background (Blur: 0px)',
    arBody:
      'استورد صورة الغرفة أو أي تصميم كطبقة سفلية واضحة تماماً (بدون بلر على الخلفية نفسها). طبقة المؤثرات المستقلة (FX) التي ستضعها فوقها هي التي ستطبق البلر تلقائياً على أي شيء يقع تحت المربع فقط!',
    enBody:
      'Import your background photo or artwork as crisp, sharp layers underneath (no blur needed on the background itself). The Independent Effect Layer (FX) placed above will dynamically blur ONLY what sits underneath the window!',
  },
  {
    num: '02',
    arTitle: 'إضافة مربع بلر مستقل فوق أي طبقة (+ FX أو من الأشكال)',
    enTitle: 'Add a Live Blur Window Above Any Layer (+ FX)',
    arWhere: 'الطبقات ← + FX  ·  أو تبويب الأشكال ← إدراج كنافذة بلر',
    enWhere: 'Layers -> + FX  ·  or Shapes Tab -> Insert as Blur Window',
    arBody:
      'من تبويب «الطبقات» اضغط (+ FX) ثم اختر Rectangle واضبط «استدارة الزوايا» — أو من تبويب «الأشكال» فعّل خيار «إدراج كنافذة بلر (FX)» واضغط أي مستطيل أو شكل. عند تحريك المربع فوق أي عنصر بالأسفل سيموّهه فوراً!',
    enBody:
      'Click + FX in Layers and choose Rectangle + Corner Radius, or use the Shapes tab in Blur Window (FX) mode to insert any shape as a live blur window. Drag it anywhere and it blurs everything underneath in real time!',
  },
  {
    num: '03',
    arTitle: 'ضبط كثافة الضبابية ولون الزجاج المصنفر',
    enTitle: 'Dial In Frosted Glass Blur & Tint',
    arWhere: 'Gaussian Blur: 20–26px  ·  Color Tint: 35–44%',
    enWhere: 'Gaussian Blur: 20–26px  ·  Color Tint: 35–44%',
    arBody:
      'ارفع Gaussian Blur على طبقة الـ FX إلى 20–26px، واجعل Feather على 0px لحواف زجاجية حادة، ثم اختر لون تظليل داكن (#1f1a17) بنسبة Color Tint بين 35% و44% وارفع التشبع Saturation إلى 125% ليبدو الزجاج حياً فوق الخلفية.',
    enBody:
      'Set Gaussian Blur to 20–26px with Feather at 0px for crisp glass edges, apply a dark smoked Color Tint (#1f1a17 at 35–44%), and boost Saturation to ~125% so background colors glow through.',
  },
  {
    num: '04',
    arTitle: 'إضافة طبقة اللمعة والحدود الزجاجية المضيئة',
    enTitle: 'Add Luminous Glass Border & Specular Sheen',
    arWhere: 'طبقة جديدة فوق FX  ·  تدرج أبيض شفاف + إطار 1.5px',
    enWhere: 'New Raster Layer above FX  ·  Subtle White Rim',
    arBody:
      'أضف طبقة رسم جديدة فوق طبقة الـ FX، ارسم نفس إطار النافذة من تبويب «الأشكال» بوضع «إطار فقط» بلون أبيض شبه شفاف ليمنح النافذة إحساس الزجاج الحقيقي.',
    enBody:
      'Create a new layer above the FX layer and insert the same shape in Outline mode with translucent white to give the blur window a crisp specular glass rim.',
  },
  {
    num: '05',
    arTitle: 'بناء البطاقات الداخلية وتكرار النوافذ بسرعة',
    enTitle: 'Layer Inner Glass Cards & Duplicate Rapidly',
    arWhere: 'طبقة FX ثانية (Tint أبيض 10%)  ·  Ctrl + D للتكرار',
    enWhere: 'Second FX Layer (White Tint 10%)  ·  Hold Ctrl + D',
    arBody:
      'لبطاقات داخلية أفتح (مثل المكيف، التقويم، النشاط، والشريط الجانبي)، كرّر طبقة الـ FX باستمرار الضغط على Ctrl+D مع السحب، وارفع Brightness إلى 118% مع Color Tint أبيض 10%، ثم ضع طبقة محتوى الأيقونات فوقها.',
    enBody:
      'For lighter inner widget cards (thermostat, calendar, activity, side dock), duplicate your FX layer with Ctrl+D + drag, raise Brightness to 118% with a 10% white Tint, then place crisp UI icons and content on top.',
  },
];

const LAYER_STACK_BLUEPRINT = [
  { step: '6', ar: 'محتوى وبطاقات الواجهة (الأيقونات والأرقام)', en: 'UI Widgets & Content Layer', kind: 'Raster' },
  { step: '5', ar: 'بلر البطاقات الداخلية (Blur 12px · تفتيح أبيض)', en: 'Inner Cards Glass Blur (12px)', kind: 'FX' },
  { step: '4', ar: 'إطارات ولمعة الزجاج (حافة بيضاء رفيعة)', en: 'Glass Rim & Specular Sheen', kind: 'Raster' },
  { step: '3', ar: 'بلر النافذة الرئيسية (FX يطبق البلر على ما تحته)', en: 'Main Window Live Blur FX (24px)', kind: 'FX' },
  { step: '2', ar: 'بلر الشريط الجانبي (FX يطبق البلر على ما تحته)', en: 'Side Dock Live Blur FX (22px)', kind: 'FX' },
  { step: '1', ar: 'خلفية الغرفة الأصلية (واضحة تماماً · Blur 0)', en: 'Sharp Room Background (Blur 0px)', kind: 'Base' },
];

function KeyBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-1.5 py-0.5 rounded bg-[#15171b] border border-[#3a3f4a] text-[#f3f4f6] font-mono text-[10px] font-semibold inline-flex items-center justify-center min-w-[22px] leading-tight shadow-xs">
      {children}
    </span>
  );
}

export const StudioGuideModal: React.FC<StudioGuideModalProps> = ({
  open,
  lang,
  initialTab = 'tools',
  onClose,
  onOpenBlurWindowsPage,
  onAddBlurWindowFx,
}) => {
  const [activeTab, setActiveTab] = useState<GuideModalTab>(initialTab);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isAr = lang === 'ar';

  return (
    <div
      onClick={onClose}
      data-preserve-size="true"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 text-[12px] leading-[18px]"
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[86vh] bg-[var(--studio-panel)] border border-[var(--studio-border)] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[var(--studio-text)]"
      >
        {/* Modal Header */}
        <div className="px-4 py-3 bg-[var(--studio-topbar)] border-b border-[var(--studio-border)] flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="px-2.5 py-1 rounded-full bg-[var(--studio-accent)] text-white font-bold text-xs shrink-0">
                ! ()
              </div>
              <h2 className="text-sm font-bold leading-tight truncate">
                {isAr ? 'مركز التعليمات حسب الاختصاص' : 'Instructions Center by Specialty'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الدليل"
              className="p-1.5 rounded-lg text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 5 Specialty Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-0.5 rounded-lg bg-[var(--studio-panel-alt)] border border-[var(--studio-border)]">
            {(
              [
                { id: 'vector', label: 'الفيكتور و SVG' },
                { id: 'blur-windows', label: 'المؤثرات والضبابية والماسك' },
                { id: 'tools', label: 'معالجة الصورة والدوائر' },
                { id: 'gestures', label: 'الإيماءات والكيبورد' },
                { id: 'materials3d', label: 'الثريدي والخامات والواجهة' },
              ] as { id: GuideModalTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--studio-accent)] text-white'
                    : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-hover)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto studio-scrollbar p-4 sm:p-5 flex flex-col gap-4">
          {activeTab === 'vector' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  title: 'قلم الرسم بالفيكتور ووضعية الشد (Ctrl+D)',
                  body: 'انقر لإضافة نقاط مسار فيكتور حر، واضغط مع الاستمرار على Ctrl+D لسحب أذرع الانحناء وتشكيل الميلان بسلاسة. اختر من بين 4 أنواع زوايا (حادة، دائرية، مشطوفة، مقوّسة للداخل).',
                },
                {
                  title: 'منحنى بيزييه والقص الخطي',
                  body: 'أداة بيزييه لرسم المنحنيات الدقيقة وإتمامها بمفتاح Enter، وأدوات القطع الخطي والمضلعي لتقسيم أي عنصر إلى شرائح مستقلة.',
                },
                {
                  title: 'فرش الخط العربي (10 فرش)',
                  body: 'فرش خط عربي متجاوبة مع زاوية القلم والدوران، مع إمكانية تحويل أي خط مرسوم مباشرة إلى مسار فيكتور SVG نظيف.',
                },
                {
                  title: 'تدوير SVG ثلاثي الأبعاد (Revolve 3D)',
                  body: 'حوّل أي مقطع فيكتور ثنائي الأبعاد إلى مجسم 3D SVG قابل للدوران والتلوين مع حفظه كطبقة أو كود HTML جاهز.',
                },
                {
                  title: 'تحويل الصور إلى فيكتور (Image to Vector)',
                  body: 'من تبويب الفيكتور يمكنك التقاط الطبقة النشطة أو رفع صورة لتحويلها تلقائياً إلى مسارات SVG قابلة للتعديل والتصدير.',
                },
                {
                  title: 'الأشكال الجاهزة وتصدير SVG',
                  body: 'أدرج أشكالاً هندسية وقلوباً ونجوماً كطبقات فيكتور أو كنوافذ ضبابية مباشرة، ثم صدّر مسارك كملف SVG بضغطة واحدة.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1"
                >
                  <div className="text-[12px] font-bold">{card.title}</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>
          ) : activeTab === 'blur-windows' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1">
                  <div className="text-[12px] font-bold">طبقة الضبابية الحية المتحركة</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                    طبقة مؤثرات مستقلة لا تنسخ الصورة داخلها، بل تقرأ ما تحتها لحظياً — أينما سحبتها فوق أي شكل قديم أو جديد تمنحه ضبابية فورية.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1">
                  <div className="text-[12px] font-bold">مجموعة مؤثرات في طبقة واحدة (Multi-FX)</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                    اجمع أكثر من مؤثر داخل نفس الطبقة (ضبابية + زجاج بلوري + توهج + تدوير ألوان + تباين + صبغة) مع تحكم مستقل بشدة وتفعيل كل مؤثر.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1">
                  <div className="text-[12px] font-bold">الماسك الحاوي (↳ Clip to Below)</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                    اضغط رمز ↳ على أي طبقة رسم أو مؤثرات لحصرها تماماً داخل حدود شكل الطبقة التي أسفلها بدون أي خروج عن الشكل.
                  </p>
                </div>
              </div>
              {/* Visual Reference + Exact Layer Stack Blueprint */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                {/* Reference Preview */}
                <div className="md:col-span-6 rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] overflow-hidden flex flex-col">
                  <div className="relative flex-1 min-h-[175px] bg-[#1a1715]">
                    {!previewFailed ? (
                      <img
                        src="/assets/aistudio/image_b8be7697.png"
                        alt={
                          isAr
                            ? 'نموذج خلفية ضبابية وفوقها نوافذ بلر زجاجية'
                            : 'Blurred backdrop with frosted glass windows reference'
                        }
                        referrerPolicy="no-referrer"
                        onError={() => setPreviewFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#5a483b] via-[#2a201b] to-[#1a1512] flex items-center justify-center p-4">
                        <div className="w-4/5 h-28 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-xs text-white font-semibold">
                          {isAr ? 'خلفية ضبابية + نوافذ زجاج بلر' : 'Blurred Backdrop + Frosted Windows'}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="px-3 py-2 border-t border-[var(--studio-border-subtle)] flex items-center justify-between gap-2 text-[10.5px] text-[var(--studio-text-muted)]">
                    <span className="font-semibold text-[var(--studio-text)]">
                      {isAr ? 'النتيجة المستهدفة' : 'Target Glassmorphism Result'}
                    </span>
                    <span>{isAr ? 'خلفية Blur · نوافذ FX فوقها' : 'Backdrop Blur · Layered FX'}</span>
                  </div>
                </div>

                {/* Live Layer Stack Blueprint */}
                <div className="md:col-span-6 rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between border-b border-[var(--studio-border-subtle)] pb-1.5">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#c8a96a]" />
                      {isAr ? 'ترتيب الطبقات من الأعلى للأسفل' : 'Layer Stack (Top to Bottom)'}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--studio-text-muted)]">
                      {isAr ? '6 طبقات حقيقية' : '6 live layers'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5 flex-1 justify-center">
                    {LAYER_STACK_BLUEPRINT.map((row) => (
                      <div
                        key={row.step}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border-subtle)] text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[10px] font-bold text-[#c8a96a] tabular-nums shrink-0">
                            {row.step}.
                          </span>
                          <span className="truncate font-medium">
                            {isAr ? row.ar : row.en}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-[var(--studio-text-muted)] shrink-0">
                          {row.kind}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Bar: Open Live Page 4 or Insert Instant Blur Window FX */}
              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenBlurWindowsPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenBlurWindowsPage();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-[#c8a96a] hover:bg-[#d8bc82] text-[#141518] text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'افتح صفحة المثال التفاعلي (نوافذ بلر زجاجية)'
                        : 'Open Interactive Blur Windows Page'}
                    </span>
                  </button>
                )}
                {onAddBlurWindowFx && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddBlurWindowFx();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#c8a96a]" />
                    <span>
                      {isAr
                        ? 'أضف نافذة بلر (FX) على صفحتك الحالية الآن'
                        : 'Insert Ready Blur Window (FX) on Current Page'}
                    </span>
                  </button>
                )}
              </div>

              {/* 5 Clear Numbered Steps */}
              <section className="flex flex-col gap-2.5">
                <h3 className="text-xs font-bold tracking-wide">
                  {isAr
                    ? 'الخطوات العملية داخل التطبيق (خطوة بخطوة)'
                    : 'Step-by-Step Workflow Inside the App'}
                </h3>
                <div className="flex flex-col gap-2">
                  {BLUR_WINDOW_STEPS.map((step) => (
                    <div
                      key={step.num}
                      className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex items-start gap-3"
                    >
                      <div className="w-7 h-7 rounded-lg bg-[#1F1F1F] border border-[#c8a96a]/50 text-[#f5e1b5] font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                        {step.num}
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold">
                            {isAr ? step.arTitle : step.enTitle}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--studio-text-muted)]">
                            {isAr ? step.arWhere : step.enWhere}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                          {isAr ? step.arBody : step.enBody}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : activeTab === 'tools' ? (
            <>
              {/* SECTION 1: TWO CIRCULAR RADIAL TOOLS */}
              <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold tracking-wide">
                    {isAr
                      ? '01. الأدوات الدائرية العائمة (الدائرة الأولى والثانية)'
                      : '01. Floating Circular Tools (Wheel 1 & Wheel 2)'}
                  </h3>
                  <span className="text-[10.5px] text-[var(--studio-text-muted)]">
                    {isAr
                      ? 'اسحب المركز لتحريك الدائرة في أي مكان · اضغط المركز للطي أو الفتح'
                      : 'Drag center hub to move anywhere · Click center hub to collapse/expand'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Circle 1 Card */}
                  <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between border-b border-[var(--studio-border-subtle)] pb-2">
                      <span className="text-xs font-bold">
                        {isAr ? 'الدائرة ١ — تحديد' : 'Circle 1 — Selection (تحديد)'}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--studio-text-muted)]">
                        {CIRCLE1_GUIDE.length} {isAr ? 'أدوات' : 'tools'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {CIRCLE1_GUIDE.map((item) => (
                        <div
                          key={item.enName}
                          className="flex items-start gap-2.5 p-1.5 rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border-subtle)]"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#1F1F1F] border border-[#c8a96a]/45 text-[#f2d6a7] flex items-center justify-center shrink-0 mt-0.5">
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap text-[11.5px] font-bold">
                              <span>{item.arName}</span>
                              <span className="text-[10px] font-normal text-[var(--studio-text-muted)]" dir="ltr">
                                ({item.enName})
                              </span>
                            </div>
                            <p className="text-[10.5px] text-[var(--studio-text-muted)] leading-snug mt-0.5">
                              {isAr ? item.arDesc : item.enDesc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Circle 2 Card */}
                  <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between border-b border-[var(--studio-border-subtle)] pb-2">
                      <span className="text-xs font-bold">
                        {isAr ? 'الدائرة ٢ — أوامر وأدوات' : 'Circle 2 — Actions & Brushes (أوامر)'}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--studio-text-muted)]">
                        {CIRCLE2_GUIDE.length} {isAr ? 'أدوات' : 'tools'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {CIRCLE2_GUIDE.map((item) => (
                        <div
                          key={item.enName}
                          className="flex items-start gap-2.5 p-1.5 rounded-lg bg-[var(--studio-surface)] border border-[var(--studio-border-subtle)]"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#1F1F1F] border border-[#c8a96a]/45 text-[#f2d6a7] flex items-center justify-center shrink-0 mt-0.5">
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap text-[11.5px] font-bold">
                              <span>{item.arName}</span>
                              <span className="text-[10px] font-normal text-[var(--studio-text-muted)]" dir="ltr">
                                ({item.enName})
                              </span>
                            </div>
                            <p className="text-[10.5px] text-[var(--studio-text-muted)] leading-snug mt-0.5">
                              {isAr ? item.arDesc : item.enDesc}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </>
          ) : activeTab === 'gestures' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1">
                  <div className="text-[12px] font-bold">استناد الإصبع الصغير — اليسار (⇄)</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                    ضع الإصبع الصغير للاستناد في الجهة اليسرى (أو على زر ⇄ يسار اللوحة) مع الإصبعين الكبار لتحريك مساحة العمل يميناً ويساراً بسلاسة دون رسم خطوط غير مقصودة.
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1">
                  <div className="text-[12px] font-bold">استناد الإصبع الصغير — اليمين (⇅ 🔍)</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">
                    ضع الإصبع الصغير للاستناد في الجهة اليمنى (أو على زر ⇅ يمين اللوحة) مع الإصبعين الكبار للتكبير والتصغير (Pinch) وتحريك مساحة العمل للأعلى والأسفل.
                  </p>
                </div>
              </div>

              {/* KEYBOARD DECK & SHORTCUTS */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <Keyboard className="w-4 h-4 text-[var(--studio-text-muted)] shrink-0" />
                  <h3 className="text-xs font-bold tracking-wide">
                    لوحة المفاتيح المدمجة واختصارات الكيبورد
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEYBOARD_GUIDE.map((item) => (
                    <div
                      key={item.enTitle}
                      className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-2.5 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-bold truncate">
                          {isAr ? item.arTitle : item.enTitle}
                        </span>
                        <div className="shrink-0">{item.keys}</div>
                      </div>
                      <p className="text-[10.5px] text-[var(--studio-text-muted)] leading-snug">
                        {isAr ? item.arDesc : item.enDesc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                {
                  title: 'قائمة «إضافات» العلوية',
                  body: 'تجمع صانع المتيريال والخامات PBR، وخامات 3D للكتب (جلد الحيوانات + قمة/قاع + شعر)، وفلاتر واستبدال ألوان الصورة في مكان واحد.',
                },
                {
                  title: 'إدارة الزوايا 3D والأنماط الكودية',
                  body: 'من الشريط الأيمن (3D / Code) يمكنك إمالة أي طبقة بمنظور ثلاثي الأبعاد أو تطبيق أنماط SVG كودية فورية.',
                },
                {
                  title: 'التحكم بمقاسات الواجهة (مقاسات)',
                  body: 'من زر «مقاسات» بالأعلى تحكم مباشرة في حجم النص وارتفاع الأيقونات وارتفاع الأزرار وارتفاع الأسطر (مع استثناء أزرار الكيبورد).',
                },
                {
                  title: 'التصدير والنشر (HTML / PNG)',
                  body: 'زر «تحميل HTML» يجهز ملف index.html مستقل للرفع المباشر على GitHub Pages، ومن قائمة «ملف» يمكنك تصدير PNG أو كود HTML جاهز.',
                },
                {
                  title: 'رموز قائمة الطبقات',
                  body: 'رمز القطرة يعني طبقة ضبابية حية، رمز النجوم يعني مجموعة مؤثرات (Multi-FX)، ورمز ↳ يعني أن الطبقة مقصوصة داخل الماسك أسفلها.',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl bg-[var(--studio-panel-alt)] border border-[var(--studio-border)] p-3 flex flex-col gap-1"
                >
                  <div className="text-[12px] font-bold">{card.title}</div>
                  <p className="text-[11px] text-[var(--studio-text-muted)] leading-relaxed">{card.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
