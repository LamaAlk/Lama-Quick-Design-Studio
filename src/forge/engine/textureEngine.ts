import {
  LeatherPreset,
  MaterialCategory,
  MaterialVariation,
  MotifConfig,
  PBRCanvasSet,
} from '../types/studio';
import { buildMotifMaskCanvas, resolveMotifPath } from './motifs';

export interface CategoryMeta {
  id: MaterialCategory;
  label: string;
  group: 'جلود وفراء الحيوانات' | 'الورق والتجليد' | 'الشبكات الهندسية';
  defaultRoughness: number;
  defaultMetalness: number;
  defaultSheen: number;
  defaultDisplacement: number;
}

export const MATERIAL_CATEGORIES: CategoryMeta[] = [
  {
    id: 'cowhide',
    label: 'جلد بقر وفراء',
    group: 'جلود وفراء الحيوانات',
    defaultRoughness: 0.72,
    defaultMetalness: 0.02,
    defaultSheen: 0.65,
    defaultDisplacement: 0.14,
  },
  {
    id: 'tiger',
    label: 'فراء النمر',
    group: 'جلود وفراء الحيوانات',
    defaultRoughness: 0.78,
    defaultMetalness: 0.0,
    defaultSheen: 0.85,
    defaultDisplacement: 0.18,
  },
  {
    id: 'zebra',
    label: 'جلد الحمار الوحشي',
    group: 'جلود وفراء الحيوانات',
    defaultRoughness: 0.68,
    defaultMetalness: 0.02,
    defaultSheen: 0.72,
    defaultDisplacement: 0.15,
  },
  {
    id: 'fur_pelt',
    label: 'فراء وشعر طويل',
    group: 'جلود وفراء الحيوانات',
    defaultRoughness: 0.84,
    defaultMetalness: 0.0,
    defaultSheen: 0.92,
    defaultDisplacement: 0.22,
  },
  {
    id: 'paper_card',
    label: 'بطاقات وقصاصات ورق',
    group: 'الورق والتجليد',
    defaultRoughness: 0.88,
    defaultMetalness: 0.0,
    defaultSheen: 0.15,
    defaultDisplacement: 0.16,
  },
  {
    id: 'spiral_wire',
    label: 'أسلاك دفاتر لولبية',
    group: 'الورق والتجليد',
    defaultRoughness: 0.34,
    defaultMetalness: 0.78,
    defaultSheen: 0.1,
    defaultDisplacement: 0.24,
  },
  {
    id: 'dotted_grid',
    label: 'ورق نقطي منقط',
    group: 'الشبكات الهندسية',
    defaultRoughness: 0.9,
    defaultMetalness: 0.0,
    defaultSheen: 0.08,
    defaultDisplacement: 0.08,
  },
  {
    id: 'graph_paper',
    label: 'ورق مربعات بياني',
    group: 'الشبكات الهندسية',
    defaultRoughness: 0.89,
    defaultMetalness: 0.0,
    defaultSheen: 0.08,
    defaultDisplacement: 0.08,
  },
];

// Deterministic PRNG (Mulberry32)
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(n)) return [180, 165, 150];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Fast tileable 2D periodic value noise
function createTileableNoise(seed: number) {
  const rand = mulberry32(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = rand();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  const hash = (ix: number, iy: number, period: number) => {
    const x = ((ix % period) + period) % period;
    const y = ((iy % period) + period) % period;
    return vals[perm[(perm[x & 255] + (y & 255)) & 255]];
  };

  const sample = (u: number, v: number, period: number) => {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = hash(ix, iy, period);
    const n10 = hash(ix + 1, iy, period);
    const n01 = hash(ix, iy + 1, period);
    const n11 = hash(ix + 1, iy + 1, period);
    return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
  };

  const fbm = (u: number, v: number, basePeriod: number, octaves = 4) => {
    let total = 0;
    let amp = 0.5;
    let norm = 0;
    let period = Math.max(2, Math.round(basePeriod));
    for (let o = 0; o < octaves; o++) {
      total += sample(u, v, period) * amp;
      norm += amp;
      amp *= 0.5;
      period *= 2;
    }
    return total / norm;
  };

  return { sample, fbm };
}

/**
 * Generates 10 randomized, tactile material variations locally for instant boot or local re-seeding.
 */
export function createSeededVariations(
  category: MaterialCategory,
  batchSeed = Date.now(),
): MaterialVariation[] {
  const rand = mulberry32(batchSeed);

  const presets: Record<
    MaterialCategory,
    Array<{ name: string; base: string; sec: string; acc: string; note: string }>
  > = {
    cowhide: [
      { name: 'كريمي كستنائي', base: '#EAE3D6', sec: '#4B2E1E', acc: '#8A5B3C', note: 'بقع دافئة مع شعيرات متجهة' },
      { name: 'هولشتاين أسود', base: '#F1EFEA', sec: '#1C1B1A', acc: '#57534E', note: 'تباين عالٍ أبيض وفحمي' },
      { name: 'بريندل سرجي', base: '#C79E74', sec: '#3A2417', acc: '#7E4D2E', note: 'فراء كثيف بمسام واضحة' },
      { name: 'بالومينو ذهبي', base: '#DFC49C', sec: '#8B6239', acc: '#B89062', note: 'فراء قصير دافئ بلمعة طبيعية' },
      { name: 'رمادي مدخن', base: '#CFCBC4', sec: '#4F4944', acc: '#857C73', note: 'تدرجات صخرية وبنية ناعمة' },
      { name: 'هايلاند خريفي', base: '#B97848', sec: '#4A2511', acc: '#D9A77A', note: 'شعيرات خشنة بلون النحاس' },
      { name: 'طباشيري وبني', base: '#F4F1EA', sec: '#5E4332', acc: '#A3836C', note: 'جلد مبيض بدرجة فنية هادئة' },
      { name: 'إسبريسو منقط', base: '#3B2820', sec: '#E4D8C7', acc: '#795743', note: 'أرضية داكنة مع جزر كريمية' },
      { name: 'قرفة ناعم', base: '#D4A57A', sec: '#6D3E23', acc: '#EBD4B9', note: 'ملمس ناعم بشعيرات دقيقة' },
      { name: 'فحمي مرقط', base: '#2D2B2A', sec: '#8E857B', acc: '#CFC7BD', note: 'كسوة فحمية بتباين متدرج' },
    ],
    tiger: [
      { name: 'بنغالي عنبري', base: '#D67B2C', sec: '#191412', acc: '#F0D9BE', note: 'خطوط متشعبة بارزة وعميقة' },
      { name: 'سيبيري مغري', base: '#C98A49', sec: '#241B15', acc: '#EAE0D2', note: 'فراء شتوي كثيف فاتح الأطراف' },
      { name: 'نمر أبيض ملكي', base: '#ECEAE5', sec: '#2B2724', acc: '#C9C1B6', note: 'فراء عاجي بخطوط فحمية' },
      { name: 'سومطري عميق', base: '#B85A1D', sec: '#15110F', acc: '#DFB68A', note: 'خطوط متقاربة عالية الكثافة' },
      { name: 'تابي ذهبي', base: '#E4AE6C', sec: '#6B3E1C', acc: '#F5E7D2', note: 'تموجات قرفية دافئة وناعمة' },
      { name: 'نحاسي سافانا', base: '#C46C2B', sec: '#2B1A11', acc: '#E5C39E', note: 'شعيرات ممشطة باتجاه موحد' },
      { name: 'نمر رمادي', base: '#B5ADA3', sec: '#22201E', acc: '#E2DCD3', note: 'دراسة لونية معمارية هادئة' },
      { name: 'زعفراني بارز', base: '#DF8E35', sec: '#211813', acc: '#F2E0C4', note: 'بروز تضاريسي قوي للخطوط' },
      { name: 'سينا محروق', base: '#A64E1F', sec: '#16110E', acc: '#D8A97F', note: 'ظلال عميقة في جذور الفراء' },
      { name: 'بنغالي جليدي', base: '#DED8CE', sec: '#372E28', acc: '#F7F4EE', note: 'درجات شامبانيا فاتحة متناغمة' },
    ],
    zebra: [
      { name: 'عاجي السهول', base: '#EFECE6', sec: '#18181A', acc: '#4A4642', note: 'أشرطة عضوية عالية التباين' },
      { name: 'غريفي دقيق', base: '#F3F1EB', sec: '#141416', acc: '#6A655E', note: 'خطوط رفيعة ومتقاربة للغاية' },
      { name: 'بورتشيل مظلل', base: '#EAE3D6', sec: '#231F1D', acc: '#8B7968', note: 'خطوط ظل دافئة بين الشرائط' },
      { name: 'حبر الجبال', base: '#F5F4F0', sec: '#1A1C20', acc: '#50555E', note: 'تفرعات واضحة وشعيرات قصيرة' },
      { name: 'رملي صحراوي', base: '#DFD2BE', sec: '#2E2620', acc: '#99826B', note: 'جلد عضوي بدرجات الرمل الدافئ' },
      { name: 'سبج لامع', base: '#202022', sec: '#EAE8E2', acc: '#6B6863', note: 'تخطيط معكوس بأرضية داكنة' },
      { name: 'فضي بارد', base: '#D6D8DC', sec: '#27292E', acc: '#7E828A', note: 'ملمس أردوازي باتجاه موحد' },
      { name: 'سيبيا أرشيفي', base: '#E4D8C5', sec: '#3A2B20', acc: '#94785E', note: 'طابع كلاسيكي دافئ وناعم' },
      { name: 'تموج طباشيري', base: '#F0EFEA', sec: '#2C2A28', acc: '#746F69', note: 'خطوط عريضة بانسيابية طبيعية' },
      { name: 'غسق السافانا', base: '#CFC6B8', sec: '#1E1B1A', acc: '#665C52', note: 'تباين متزن بدرجات الغسق' },
    ],
    fur_pelt: [
      { name: 'صوف قطبي', base: '#EAE6DF', sec: '#BEB6AA', acc: '#F7F5F0', note: 'خصلات شتوية كثيفة وممشطة' },
      { name: 'ذئب رمادي', base: '#8B8378', sec: '#332E29', acc: '#CFC8BC', note: 'طبقات شعر متدرجة الأطراف' },
      { name: 'ثعلب أحمر', base: '#C25B28', sec: '#4D2210', acc: '#E6B98E', note: 'خصلات حريرية دافئة ومتدلية' },
      { name: 'سمور ليلي', base: '#26211F', sec: '#110E0D', acc: '#5C4E47', note: 'فراء داكن بلمعان استوديو' },
      { name: 'ألباكا شوفاني', base: '#D6C7B2', sec: '#8F7A61', acc: '#EFE7DA', note: 'ألياف مطفية متموجة وناعمة' },
      { name: 'وشق فضي', base: '#B4B0A8', sec: '#57524C', acc: '#DEDAD2', note: 'أطراف فاتحة ببريق ناعم' },
      { name: 'منك إسبريسو', base: '#4A362B', sec: '#241711', acc: '#856754', note: 'شعيرات دقيقة داكنة ومصقولة' },
      { name: 'بايسون ترابي', base: '#593F2D', sec: '#2B1D14', acc: '#99755A', note: 'تجمعات صوفية ثقيلة وبارزة' },
      { name: 'شنشيلا ضبابي', base: '#C7C8CC', sec: '#52555C', acc: '#E9EAED', note: 'تدرج مخملي فضي بارد' },
      { name: 'وبر الجمل', base: '#C99E67', sec: '#7C572F', acc: '#E5CA9F', note: 'كسوة فاخرة باتجاه ممشط' },
    ],
    paper_card: [
      { name: 'قطني أرشيفي', base: '#F2EDE4', sec: '#DCD4C6', acc: '#B8AC99', note: 'قصاصات ورق 400 جم بطبقات' },
      { name: 'كرافت مقصوص', base: '#C7A175', sec: '#9F7A52', acc: '#E0C4A1', note: 'كرتون ليفي طبيعي بحواف بارزة' },
      { name: 'رمادي معارض', base: '#34383F', sec: '#24272D', acc: '#555B66', note: 'طبقات ورق متحفي مطفي' },
      { name: 'عاجي محفور', base: '#EAE6DC', sec: '#CFC8B9', acc: '#9C9382', note: 'بروز طباعة غائر بحواف حادة' },
      { name: 'ورق تيراكوتا', base: '#C97B5D', sec: '#9E583E', acc: '#E0A890', note: 'طبقات مقصوصة بدرجات فخارية' },
      { name: 'ورق مريمية', base: '#B8C2B4', sec: '#8E9B89', acc: '#D5DDD2', note: 'ألياف نباتية مضغوطة وناعمة' },
      { name: 'حبر فحمي', base: '#212328', sec: '#16181C', acc: '#3F434D', note: 'قصاصات ورقية سوداء عميقة' },
      { name: 'أصفر مغري', base: '#D8B46C', sec: '#AE8B47', acc: '#ECD29C', note: 'تدرجات بطاقات مقصوصة دافئة' },
      { name: 'أزرق هندسي', base: '#2A415E', sec: '#1D2F45', acc: '#4A688C', note: 'طبقات ورق معماري نيلي' },
      { name: 'رقّ كتاني', base: '#E4DAC8', sec: '#C5B69D', acc: '#F4EFE4', note: 'ألياف متقاطعة وبروز بطاقات' },
    ],
    spiral_wire: [
      { name: 'سلك كروم مزدوج', base: '#EAE7DF', sec: '#B8BDC4', acc: '#2A2D33', note: 'حلقات كروم لامعة على ورق كريمي' },
      { name: 'نحاس مصقول', base: '#EFECE4', sec: '#C9A255', acc: '#3B3224', note: 'سلك نحاسي دافئ وثقوب دقيقة' },
      { name: 'سلك أسود مطفي', base: '#E3DFD6', sec: '#2C2E33', acc: '#151618', note: 'حلقات معدنية مطلية بالأسود' },
      { name: 'تيتانيوم داكن', base: '#232830', sec: '#9BA3AE', acc: '#101318', note: 'سلك تيتانيوم على كرتون داكن' },
      { name: 'تجليد نحاس أحمر', base: '#F0EAE0', sec: '#B86E4B', acc: '#3A241A', note: 'حلقات نحاسية بارزة الإضاءة' },
      { name: 'معدن غانميتال', base: '#D8DADF', sec: '#4D535E', acc: '#1D2026', note: 'سلك فولاذي مؤكسد مزدوج' },
      { name: 'ذهب وردي', base: '#F3ECE7', sec: '#C99384', acc: '#3D2B27', note: 'لولب معدني وردي على ورق قطني' },
      { name: 'كرافت وفولاذ', base: '#C6A278', sec: '#9FA5AD', acc: '#3A2E22', note: 'سلك صناعي على دفتر كرافت' },
      { name: 'سبج وذهب', base: '#1E2024', sec: '#D4AF5F', acc: '#0E0F12', note: 'سلك ذهبي فاخر على غلاف أسود' },
      { name: 'نيكل أرشيفي', base: '#E5E7EB', sec: '#A8B0BA', acc: '#2E333B', note: 'حلقات نيكل مصقولة بدقة عالية' },
    ],
    dotted_grid: [
      { name: 'عاجي نقطي 5مم', base: '#F3EFE6', sec: '#8A8478', acc: '#C5BEB0', note: 'ورق 120 جم بنقاط معايرة دافئة' },
      { name: 'أبيض معماري', base: '#EFF1F4', sec: '#6D7A8A', acc: '#B8C2CE', note: 'ورق رسم هندسي بنقاط أردوازية' },
      { name: 'فحمي ليلي', base: '#1F2227', sec: '#7C8594', acc: '#444A54', note: 'نقاط فضية على ورق أسود مطفي' },
      { name: 'رملي دافئ', base: '#E8DFCF', sec: '#7D6A54', acc: '#C0B19B', note: 'ورق غير مبيض بملمس ليفي واضح' },
      { name: 'سماوي تقني', base: '#EEF3F5', sec: '#3A7B99', acc: '#98BDCE', note: 'نقاط زرقاء تقنية للتخطيط' },
      { name: 'كرافت منقط', base: '#C7A57E', sec: '#4D3A27', acc: '#947452', note: 'نقاط حبر داكن على ورق كرافت' },
      { name: 'أخضر ميداني', base: '#E4ECE6', sec: '#4C6B5A', acc: '#9CB3A6', note: 'دفتر مساحي بنقاط خضراء هادئة' },
      { name: 'عنبر سيبيا', base: '#EFE5D2', sec: '#946134', acc: '#CBB192', note: 'نقاط بحبر قديم على ورق دافئ' },
      { name: 'جرافيت رمادي', base: '#2D3138', sec: '#B5BCC7', acc: '#5E6673', note: 'نقاط طباشيرية على خلفية داكنة' },
      { name: 'ورق صحفي', base: '#DFDCD2', sec: '#5E5B55', acc: '#A8A398', note: 'ملمس ألياف عالٍ بسطح مطفي' },
    ],
    graph_paper: [
      { name: 'أخضر هندسي', base: '#EEF2EA', sec: '#4D7C5F', acc: '#8BB39A', note: 'شبكة رئيسية وفرعية بنسبة 5:1' },
      { name: 'سماوي مساحي', base: '#EFF4F7', sec: '#35749C', acc: '#8CB8D1', note: 'ورق مليمتري دقيق للرسومات' },
      { name: 'سيبيا تخطيطي', base: '#F3ECE0', sec: '#8E623E', acc: '#C9AE92', note: 'مربعات معمارية بدرجة دافئة' },
      { name: 'سبج رقمي', base: '#1B1E23', sec: '#5A6778', acc: '#343C47', note: 'شبكة رسم داكنة للاستوديو' },
      { name: 'مرجاني سويسري', base: '#F5EFEA', sec: '#B85B4A', acc: '#DBA397', note: 'شبكة تحريرية بخطوط مرجانية' },
      { name: 'مخطط أزرق', base: '#223A59', sec: '#9AC0E5', acc: '#4E75A1', note: 'خطوط بيضاء دقيقة على أزرق داكن' },
      { name: 'جرافيت متري', base: '#ECEEEF', sec: '#565D68', acc: '#A6ACB5', note: 'ورق بياني محايد للقياسات' },
      { name: 'مانيلا مليمتري', base: '#EAE0C8', sec: '#6D6552', acc: '#B2A890', note: 'ورق مانيلا أرشيفي عالي السماكة' },
      { name: 'زيتوني هادئ', base: '#E8ECE3', sec: '#5F6B4E', acc: '#A3AE94', note: 'مربعات ميدانية بنعومة ألياف' },
      { name: 'فحمي وذهبي', base: '#232428', sec: '#C9964A', acc: '#6E5632', note: 'خطوط نحاسية رفيعة على قطن أسود' },
    ],
  };

  const meta = MATERIAL_CATEGORIES.find((m) => m.id === category) ?? MATERIAL_CATEGORIES[0];
  const list = presets[category];

  return list.map((p, idx) => ({
    id: `seed-${category}-${batchSeed}-${idx}`,
    index: idx + 1,
    name: p.name,
    category,
    seed: Math.floor(10000 + rand() * 890000),
    baseColor: p.base,
    secondaryColor: p.sec,
    accentColor: p.acc,
    patternScale: Number((0.75 + rand() * 1.45).toFixed(2)),
    patternDensity: Number((0.35 + rand() * 0.55).toFixed(2)),
    fiberAngle: Math.round(rand() * 165),
    fiberLength: Number((0.35 + rand() * 0.6).toFixed(2)),
    displacementDepth: Number((0.45 + rand() * 0.5).toFixed(2)),
    roughnessBase: Number(
      Math.max(0.15, Math.min(0.95, meta.defaultRoughness + (rand() - 0.5) * 0.16)).toFixed(2),
    ),
    metalnessBase: Number(
      Math.max(0, Math.min(0.96, meta.defaultMetalness + (rand() - 0.5) * 0.12)).toFixed(2),
    ),
    microNoise: Number((0.35 + rand() * 0.55).toFixed(2)),
    variationNote: p.note,
    aiGenerated: false,
  }));
}

/**
 * Generates a full PBR Canvas Set (Albedo, Displacement/Terrain, Normal, Roughness, AO)
 * at any requested resolution (e.g., 512 for live preview, 4096 for 4K production export).
 */
export function renderPBRMaps(
  variation: MaterialVariation,
  motif: MotifConfig,
  size = 512,
): PBRCanvasSet {
  const albedo = document.createElement('canvas');
  const displacement = document.createElement('canvas');
  const normal = document.createElement('canvas');
  const roughness = document.createElement('canvas');
  const ao = document.createElement('canvas');

  albedo.width = albedo.height = size;
  displacement.width = displacement.height = size;
  normal.width = normal.height = size;
  roughness.width = roughness.height = size;
  ao.width = ao.height = size;

  // Compute base pixel field at capped internal resolution for smooth high-speed 4K upscaling + crisp 4K vector/fiber overlay
  const fieldSize = Math.min(size, 512);
  const heightField = new Float32Array(fieldSize * fieldSize);
  const roughField = new Float32Array(fieldSize * fieldSize);
  const aoField = new Float32Array(fieldSize * fieldSize);

  const albedoField = document.createElement('canvas');
  albedoField.width = albedoField.height = fieldSize;
  const albedoFieldCtx = albedoField.getContext('2d')!;
  const albedoImg = albedoFieldCtx.createImageData(fieldSize, fieldSize);
  const aData = albedoImg.data;

  const baseRgb = hexToRgb(variation.baseColor);
  const secRgb = hexToRgb(variation.secondaryColor);
  const accRgb = hexToRgb(variation.accentColor);

  const noise = createTileableNoise(variation.seed);
  const noise2 = createTileableNoise(variation.seed + 1337);

  // Build motif mask at fieldSize if enabled
  let motifData: Uint8ClampedArray | null = null;
  if (motif.enabled) {
    const feather =
      motif.blendMode === 'fur_embed'
        ? Math.max(2, fieldSize * 0.012)
        : motif.blendMode === 'terrain_emboss'
          ? Math.max(2, fieldSize * 0.008)
          : 0.5;
    const mCanvas = buildMotifMaskCanvas(motif, fieldSize, feather);
    motifData = mCanvas.getContext('2d')!.getImageData(0, 0, fieldSize, fieldSize).data;
  }

  const scale = variation.patternScale;
  const density = variation.patternDensity;
  const angleRad = (variation.fiberAngle * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  for (let y = 0; y < fieldSize; y++) {
    const v = y / fieldSize;
    for (let x = 0; x < fieldSize; x++) {
      const u = x / fieldSize;
      const idx = y * fieldSize + x;
      const p4 = idx * 4;

      // Rotated directional coordinates for hair/fiber grain
      const ru = u * cosA - v * sinA;
      const rv = u * sinA + v * cosA;
      const micro = noise2.fbm(u, v, 24, 3);
      const fineFiber = noise.sample(ru * 1.0, rv * 6.0, Math.round(14 + variation.fiberLength * 18));

      let r = baseRgb[0];
      let g = baseRgb[1];
      let b = baseRgb[2];
      let h = 0.5;
      let rough = variation.roughnessBase;
      let occ = 1.0;

      if (variation.category === 'cowhide') {
        const warpX = (noise2.fbm(u, v, 3, 3) - 0.5) * 0.22;
        const warpY = (noise.fbm(u + 0.37, v + 0.19, 3, 3) - 0.5) * 0.22;
        const patchVal = noise.fbm(u + warpX, v + warpY, Math.max(2, Math.round(2.5 * scale)), 4);
        const threshold = 0.36 + (1 - density) * 0.24;
        const edgeJitter = (fineFiber - 0.5) * 0.065;
        const patchMask = smoothstep(threshold - 0.035, threshold + 0.035, patchVal + edgeJitter);
        const midMask = smoothstep(threshold - 0.11, threshold - 0.02, patchVal) * (1 - patchMask);

        const strand = fineFiber * 0.7 + micro * 0.3;
        const shade = 0.86 + strand * 0.28;

        r = lerp(lerp(baseRgb[0], accRgb[0], midMask * 0.55), secRgb[0], patchMask) * shade;
        g = lerp(lerp(baseRgb[1], accRgb[1], midMask * 0.55), secRgb[1], patchMask) * shade;
        b = lerp(lerp(baseRgb[2], accRgb[2], midMask * 0.55), secRgb[2], patchMask) * shade;

        h = 0.35 + strand * 0.42 + patchMask * 0.12 + (micro - 0.5) * 0.15;
        rough = variation.roughnessBase + (0.5 - strand) * 0.18 + patchMask * 0.06;
        occ = 0.76 + strand * 0.24;
      } else if (variation.category === 'tiger') {
        const warp = (noise2.fbm(u, v, 4, 3) - 0.5) * 0.35;
        const freq = Math.max(3, Math.round(5.5 * scale));
        const stripePhase = Math.sin((u * freq + warp * 2.2) * Math.PI * 2);
        const taper = noise.fbm(u * 0.8, v * 1.4, 4, 3);
        const stripeMask = smoothstep(0.32 - density * 0.28, 0.52 - density * 0.18, stripePhase * 0.5 + 0.5 - taper * 0.32);

        const bellyBlend = smoothstep(0.65, 1.0, Math.abs(v - 0.5) * 2.0) * 0.55;
        const coatR = lerp(baseRgb[0], accRgb[0], bellyBlend);
        const coatG = lerp(baseRgb[1], accRgb[1], bellyBlend);
        const coatB = lerp(baseRgb[2], accRgb[2], bellyBlend);

        const furRidge = noise.fbm(ru * 1.0, rv * 4.5, 18, 3);
        const strandShade = 0.82 + furRidge * 0.36;

        r = lerp(coatR, secRgb[0], stripeMask) * strandShade;
        g = lerp(coatG, secRgb[1], stripeMask) * strandShade;
        b = lerp(coatB, secRgb[2], stripeMask) * strandShade;

        h = 0.28 + furRidge * 0.55 + (1 - stripeMask) * 0.1;
        rough = variation.roughnessBase + (0.5 - furRidge) * 0.18;
        occ = 0.7 + furRidge * 0.3;
      } else if (variation.category === 'zebra') {
        const warp = (noise2.fbm(u, v, 3, 3) - 0.5) * 0.42;
        const fork = Math.sin((v * 2.0 + warp) * Math.PI * 2) * 0.16;
        const freq = Math.max(4, Math.round(7.0 * scale));
        const wave = Math.sin(((u + fork) * freq + warp * 2.6) * Math.PI * 2);
        const stripe = smoothstep(-0.08 + (0.5 - density) * 0.25, 0.08 + (0.5 - density) * 0.25, wave + (fineFiber - 0.5) * 0.12);
        const shadowBand = smoothstep(0.55, 0.9, Math.abs(wave)) * (1 - stripe) * 0.25;

        const hairShade = 0.88 + fineFiber * 0.24;
        r = lerp(lerp(baseRgb[0], accRgb[0], shadowBand), secRgb[0], stripe) * hairShade;
        g = lerp(lerp(baseRgb[1], accRgb[1], shadowBand), secRgb[1], stripe) * hairShade;
        b = lerp(lerp(baseRgb[2], accRgb[2], shadowBand), secRgb[2], stripe) * hairShade;

        h = 0.38 + fineFiber * 0.38 + stripe * 0.1;
        rough = variation.roughnessBase - stripe * 0.08 + (0.5 - fineFiber) * 0.12;
        occ = 0.78 + fineFiber * 0.22;
      } else if (variation.category === 'fur_pelt') {
        const clump = noise.fbm(ru, rv * 3.0, Math.round(6 * scale), 4);
        const wisps = noise2.fbm(ru * 2.0, rv * 9.0, 22, 3);
        const combined = clump * 0.62 + wisps * 0.38;
        const tipHighlight = smoothstep(0.58, 0.92, combined);
        const rootDark = smoothstep(0.08, 0.45, combined);

        r = lerp(secRgb[0], lerp(baseRgb[0], accRgb[0], tipHighlight), rootDark);
        g = lerp(secRgb[1], lerp(baseRgb[1], accRgb[1], tipHighlight), rootDark);
        b = lerp(secRgb[2], lerp(baseRgb[2], accRgb[2], tipHighlight), rootDark);

        h = 0.15 + combined * 0.8;
        rough = variation.roughnessBase + (1 - tipHighlight) * 0.12;
        occ = 0.52 + rootDark * 0.48;
      } else if (variation.category === 'paper_card') {
        // Multi-layer topographic die-cut paper cards with cotton pulp grain
        const terrain = noise.fbm(u, v, Math.max(2, Math.round(2.4 * scale)), 4);
        const levels = Math.max(3, Math.round(3 + density * 4));
        const stepped = Math.floor(terrain * levels) / levels;
        const frac = (terrain * levels) % 1;
        const dropShadow = smoothstep(0.0, 0.14, frac);
        const deckle = (micro - 0.5) * 0.07;

        const layerShade = 0.84 + stepped * 0.22;
        const edgeMix = (1 - dropShadow) * 0.45;
        const pulp = (noise2.fbm(u, v, 36, 3) - 0.5) * variation.microNoise * 22;

        const baseLayerR = lerp(secRgb[0], baseRgb[0], stepped);
        const baseLayerG = lerp(secRgb[1], baseRgb[1], stepped);
        const baseLayerB = lerp(secRgb[2], baseRgb[2], stepped);

        r = lerp(baseLayerR * layerShade, accRgb[0] * 0.55, edgeMix) + pulp;
        g = lerp(baseLayerG * layerShade, accRgb[1] * 0.55, edgeMix) + pulp;
        b = lerp(baseLayerB * layerShade, accRgb[2] * 0.55, edgeMix) + pulp;

        h = 0.18 + stepped * 0.68 + deckle + (micro - 0.5) * 0.08;
        rough = Math.min(0.96, variation.roughnessBase + (micro - 0.5) * 0.1);
        occ = 0.62 + dropShadow * 0.38;
      } else if (variation.category === 'spiral_wire') {
        // Metallic twin-loop notebook spiral coils + punched paper binding edge
        const loops = Math.max(5, Math.round(7 * scale));
        const ly = (v * loops) % 1;
        const paperGrain = (micro - 0.5) * 14;

        // Spine seam at u = 0.5
        const distFromSpine = Math.abs(u - 0.5);
        const wireSpan = 0.2 + density * 0.1;
        const inWireX = distFromSpine < wireSpan;

        // Twin wire strands per pitch
        const strandA = Math.abs(ly - 0.36);
        const strandB = Math.abs(ly - 0.64);
        const wireRadius = 0.095;
        const distWire = Math.min(strandA, strandB);
        const onWire = inWireX && distWire < wireRadius;

        // Punched square/round holes at the ends of the wire
        const holeCenterA = Math.hypot((u - (0.5 - wireSpan)) * 1.0, (ly - 0.5) / loops);
        const holeCenterB = Math.hypot((u - (0.5 + wireSpan)) * 1.0, (ly - 0.5) / loops);
        const inHole = holeCenterA < 0.028 || holeCenterB < 0.028;

        // Gutter shadow in the center seam
        const gutter = smoothstep(0.0, 0.055, distFromSpine);

        if (onWire) {
          const cylNorm = Math.sqrt(Math.max(0, 1 - (distWire / wireRadius) ** 2));
          const bendArch = Math.cos((distFromSpine / wireSpan) * (Math.PI * 0.5));
          const spec = Math.pow(cylNorm, 2.2) * 0.55 + 0.55;
          r = secRgb[0] * spec + cylNorm * 32;
          g = secRgb[1] * spec + cylNorm * 32;
          b = secRgb[2] * spec + cylNorm * 32;
          h = 0.52 + cylNorm * 0.32 + bendArch * 0.16;
          rough = Math.max(0.12, variation.roughnessBase * 0.45);
          occ = 0.72 + cylNorm * 0.28;
        } else if (inHole) {
          r = accRgb[0] * 0.4;
          g = accRgb[1] * 0.4;
          b = accRgb[2] * 0.4;
          h = 0.08;
          rough = 0.92;
          occ = 0.32;
        } else {
          // Cast wire shadow on paper
          const shadowDist = Math.min(Math.abs(ly - 0.41), Math.abs(ly - 0.69));
          const wireCastShadow =
            distFromSpine < wireSpan + 0.03 && shadowDist < wireRadius * 1.15 ? 0.76 : 1.0;
          const seamShade = 0.72 + gutter * 0.28;
          r = (baseRgb[0] + paperGrain) * seamShade * wireCastShadow;
          g = (baseRgb[1] + paperGrain) * seamShade * wireCastShadow;
          b = (baseRgb[2] + paperGrain) * seamShade * wireCastShadow;
          h = 0.32 * seamShade + (micro - 0.5) * 0.06;
          rough = 0.88;
          occ = seamShade * wireCastShadow;
        }
      } else if (variation.category === 'dotted_grid') {
        const cells = Math.max(6, Math.round(12 * scale));
        const gx = (u * cells) % 1;
        const gy = (v * cells) % 1;
        const dx = gx - 0.5;
        const dy = gy - 0.5;
        const dist = Math.hypot(dx, dy);
        const dotR = 0.065 + density * 0.045;
        const dotMask = 1 - smoothstep(dotR - 0.02, dotR + 0.02, dist);

        // Subtle cross-index marker every 5 cells
        const isMajorX = Math.floor(u * cells) % 5 === 0;
        const isMajorY = Math.floor(v * cells) % 5 === 0;
        const majorRing =
          isMajorX && isMajorY
            ? (1 - smoothstep(dotR * 1.45, dotR * 1.75, dist)) * 0.45
            : 0;

        const paperTooth = (micro - 0.5) * variation.microNoise * 20;
        const inkMix = Math.min(1, dotMask + majorRing);

        r = lerp(baseRgb[0] + paperTooth, secRgb[0], inkMix);
        g = lerp(baseRgb[1] + paperTooth, secRgb[1], inkMix);
        b = lerp(baseRgb[2] + paperTooth, secRgb[2], inkMix);

        h = 0.5 + (micro - 0.5) * 0.26 - inkMix * 0.06;
        rough = lerp(variation.roughnessBase, variation.roughnessBase - 0.14, inkMix);
        occ = 0.92 + micro * 0.08 - inkMix * 0.08;
      } else {
        // graph_paper
        const cells = Math.max(8, Math.round(16 * scale));
        const gx = (u * cells) % 1;
        const gy = (v * cells) % 1;
        const distX = Math.min(gx, 1 - gx);
        const distY = Math.min(gy, 1 - gy);

        const isMajorX = Math.round(u * cells) % 5 === 0;
        const isMajorY = Math.round(v * cells) % 5 === 0;

        const minorW = 0.032 + density * 0.025;
        const majorW = minorW * 1.75;

        const lineX = 1 - smoothstep(0, isMajorX ? majorW : minorW, distX);
        const lineY = 1 - smoothstep(0, isMajorY ? majorW : minorW, distY);
        const majorMask = Math.max(isMajorX ? lineX : 0, isMajorY ? lineY : 0);
        const minorMask = Math.max(lineX, lineY);

        const paperTooth = (micro - 0.5) * variation.microNoise * 18;
        let outR = baseRgb[0] + paperTooth;
        let outG = baseRgb[1] + paperTooth;
        let outB = baseRgb[2] + paperTooth;

        outR = lerp(outR, accRgb[0], minorMask * 0.65);
        outG = lerp(outG, accRgb[1], minorMask * 0.65);
        outB = lerp(outB, accRgb[2], minorMask * 0.65);

        outR = lerp(outR, secRgb[0], majorMask * 0.85);
        outG = lerp(outG, secRgb[1], majorMask * 0.85);
        outB = lerp(outB, secRgb[2], majorMask * 0.85);

        r = outR;
        g = outG;
        b = outB;
        h = 0.5 + (micro - 0.5) * 0.24 - majorMask * 0.05;
        rough = lerp(variation.roughnessBase, variation.roughnessBase - 0.12, majorMask);
        occ = 0.93 + micro * 0.07 - majorMask * 0.06;
      }

      // Seamless Feature / Motif Overlay Integration
      if (motif.enabled && motifData) {
        const mRaw = motifData[p4] / 255;
        if (mRaw > 0.01) {
          const str = motif.strength;
          const motifTint = motif.contrast >= 0 ? 1 : -1;
          const tintAmt = Math.abs(motif.contrast);

          if (motif.blendMode === 'fur_embed') {
            // Embed directly into fur/hair follicles using directional fiber modulation
            const furMod = 0.55 + fineFiber * 0.9;
            const m = Math.min(1, mRaw * furMod * str);
            const targetR = motifTint > 0 ? lerp(accRgb[0], 245, 0.35 * tintAmt) : lerp(secRgb[0], 18, 0.45 * tintAmt);
            const targetG = motifTint > 0 ? lerp(accRgb[1], 240, 0.35 * tintAmt) : lerp(secRgb[1], 16, 0.45 * tintAmt);
            const targetB = motifTint > 0 ? lerp(accRgb[2], 232, 0.35 * tintAmt) : lerp(secRgb[2], 15, 0.45 * tintAmt);

            r = lerp(r, targetR * (0.85 + fineFiber * 0.28), m * 0.82);
            g = lerp(g, targetG * (0.85 + fineFiber * 0.28), m * 0.82);
            b = lerp(b, targetB * (0.85 + fineFiber * 0.28), m * 0.82);
            h = Math.min(1, h + m * 0.24 * (0.7 + fineFiber * 0.6));
            rough = Math.max(0.12, rough - m * 0.14);
            occ = Math.max(0.35, occ - mRaw * (1 - mRaw) * 0.65 * str);
          } else if (motif.blendMode === 'terrain_emboss') {
            // Sculpted terrain relief height & micro-shadow
            const lift = mRaw * str * (motif.contrast >= 0 ? 0.34 : -0.32);
            h = Math.max(0.02, Math.min(0.98, h + lift));
            const bevelRim = mRaw * (1 - mRaw) * 4.0 * str;
            r = lerp(r, r * (motif.contrast >= 0 ? 1.14 : 0.84), mRaw * str * 0.55) - bevelRim * 18;
            g = lerp(g, g * (motif.contrast >= 0 ? 1.14 : 0.84), mRaw * str * 0.55) - bevelRim * 18;
            b = lerp(b, b * (motif.contrast >= 0 ? 1.14 : 0.84), mRaw * str * 0.55) - bevelRim * 18;
            occ = Math.max(0.3, occ - bevelRim * 0.35);
            rough = Math.max(0.15, rough - mRaw * 0.12 * str);
          } else if (motif.blendMode === 'tiled_pattern') {
            // Patterned surface weave / ink absorption
            const grainBreakup = 0.72 + micro * 0.42;
            const m = Math.min(1, mRaw * str * grainBreakup);
            const patR = motif.contrast >= 0 ? accRgb[0] : secRgb[0];
            const patG = motif.contrast >= 0 ? accRgb[1] : secRgb[1];
            const patB = motif.contrast >= 0 ? accRgb[2] : secRgb[2];
            r = lerp(r, patR, m * 0.72);
            g = lerp(g, patG, m * 0.72);
            b = lerp(b, patB, m * 0.72);
            h = Math.max(0.02, Math.min(0.98, h + m * 0.12));
            rough = Math.max(0.15, rough - m * 0.1);
          } else {
            // cutout_inlay: crisp recessed paper/hide inlay with cast shadow edge
            const cutDepth = mRaw * str;
            r = lerp(r, secRgb[0] * 0.92, cutDepth * 0.78);
            g = lerp(g, secRgb[1] * 0.92, cutDepth * 0.78);
            b = lerp(b, secRgb[2] * 0.92, cutDepth * 0.78);
            h = Math.max(0.02, h - cutDepth * 0.42);
            occ = Math.max(0.25, occ - cutDepth * 0.38);
          }
        }
      }

      aData[p4] = Math.max(0, Math.min(255, r));
      aData[p4 + 1] = Math.max(0, Math.min(255, g));
      aData[p4 + 2] = Math.max(0, Math.min(255, b));
      aData[p4 + 3] = 255;

      heightField[idx] = Math.max(0, Math.min(1, h));
      roughField[idx] = Math.max(0.05, Math.min(1, rough));
      aoField[idx] = Math.max(0.15, Math.min(1, occ));
    }
  }

  albedoFieldCtx.putImageData(albedoImg, 0, 0);

  // Build Displacement, Normal (Sobel gradient), Roughness, AO field canvases
  const dispFieldCanvas = document.createElement('canvas');
  const normFieldCanvas = document.createElement('canvas');
  const roughFieldCanvas = document.createElement('canvas');
  const aoFieldCanvas = document.createElement('canvas');
  dispFieldCanvas.width = dispFieldCanvas.height = fieldSize;
  normFieldCanvas.width = normFieldCanvas.height = fieldSize;
  roughFieldCanvas.width = roughFieldCanvas.height = fieldSize;
  aoFieldCanvas.width = aoFieldCanvas.height = fieldSize;

  const dispCtx = dispFieldCanvas.getContext('2d')!;
  const normCtx = normFieldCanvas.getContext('2d')!;
  const roughCtx = roughFieldCanvas.getContext('2d')!;
  const aoCtx = aoFieldCanvas.getContext('2d')!;

  const dispImg = dispCtx.createImageData(fieldSize, fieldSize);
  const normImg = normCtx.createImageData(fieldSize, fieldSize);
  const roughImg = roughCtx.createImageData(fieldSize, fieldSize);
  const aoImg = aoCtx.createImageData(fieldSize, fieldSize);

  const normalStrength = 2.6 + variation.displacementDepth * 4.5;

  for (let y = 0; y < fieldSize; y++) {
    const ym1 = (y - 1 + fieldSize) % fieldSize;
    const yp1 = (y + 1) % fieldSize;
    for (let x = 0; x < fieldSize; x++) {
      const xm1 = (x - 1 + fieldSize) % fieldSize;
      const xp1 = (x + 1) % fieldSize;
      const idx = y * fieldSize + x;
      const p4 = idx * 4;

      const hv = Math.round(heightField[idx] * 255);
      dispImg.data[p4] = hv;
      dispImg.data[p4 + 1] = hv;
      dispImg.data[p4 + 2] = hv;
      dispImg.data[p4 + 3] = 255;

      const rv = Math.round(roughField[idx] * 255);
      roughImg.data[p4] = rv;
      roughImg.data[p4 + 1] = rv;
      roughImg.data[p4 + 2] = rv;
      roughImg.data[p4 + 3] = 255;

      const av = Math.round(aoField[idx] * 255);
      aoImg.data[p4] = av;
      aoImg.data[p4 + 1] = av;
      aoImg.data[p4 + 2] = av;
      aoImg.data[p4 + 3] = 255;

      // Sobel gradient for crisp tangent-space normal map
      const tl = heightField[ym1 * fieldSize + xm1];
      const t = heightField[ym1 * fieldSize + x];
      const tr = heightField[ym1 * fieldSize + xp1];
      const l = heightField[y * fieldSize + xm1];
      const rVal = heightField[y * fieldSize + xp1];
      const bl = heightField[yp1 * fieldSize + xm1];
      const bVal = heightField[yp1 * fieldSize + x];
      const br = heightField[yp1 * fieldSize + xp1];

      const dx = (tr + 2 * rVal + br - (tl + 2 * l + bl)) * normalStrength;
      const dy = (bl + 2 * bVal + br - (tl + 2 * t + tr)) * normalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      normImg.data[p4] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normImg.data[p4 + 3] = 255;
    }
  }

  dispCtx.putImageData(dispImg, 0, 0);
  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  // Upscale smoothly to target size (e.g. 512 live or 4096x4096 export)
  const copyScaled = (src: HTMLCanvasElement, dst: HTMLCanvasElement) => {
    const ctx = dst.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, size, size);
  };

  copyScaled(albedoField, albedo);
  copyScaled(dispFieldCanvas, displacement);
  copyScaled(normFieldCanvas, normal);
  copyScaled(roughFieldCanvas, roughness);
  copyScaled(aoFieldCanvas, ao);

  // High-resolution vector & micro-strand detail pass at full target resolution!
  // This makes 4K (4096x4096) exports razor-sharp on hair follicles, grid dots, graph lines, spiral wires, and motifs.
  const aCtx = albedo.getContext('2d')!;
  const dCtx = displacement.getContext('2d')!;
  const rand = mulberry32(variation.seed + 9991);

  if (
    variation.category === 'cowhide' ||
    variation.category === 'tiger' ||
    variation.category === 'zebra' ||
    variation.category === 'fur_pelt'
  ) {
    // Draw fine directional hair/fur strokes at native resolution
    const strokeCount = size >= 2048 ? 16000 : 2800;
    const baseLen = (size / 512) * (10 + variation.fiberLength * 24);
    const strokeW = Math.max(0.8, size / 700);
    aCtx.save();
    dCtx.save();
    aCtx.lineCap = 'round';
    dCtx.lineCap = 'round';
    for (let i = 0; i < strokeCount; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const jitter = (rand() - 0.5) * 0.34;
      const ang = angleRad + jitter;
      const len = baseLen * (0.55 + rand() * 0.85);
      const ex = sx + Math.cos(ang) * len;
      const ey = sy + Math.sin(ang) * len;
      const bright = rand() > 0.45;
      aCtx.strokeStyle = bright ? 'rgba(255,255,255,0.085)' : 'rgba(15,12,10,0.095)';
      aCtx.lineWidth = strokeW * (0.6 + rand() * 0.9);
      aCtx.beginPath();
      aCtx.moveTo(sx, sy);
      aCtx.lineTo(ex, ey);
      aCtx.stroke();

      dCtx.strokeStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
      dCtx.lineWidth = strokeW;
      dCtx.beginPath();
      dCtx.moveTo(sx, sy);
      dCtx.lineTo(ex, ey);
      dCtx.stroke();
    }
    aCtx.restore();
    dCtx.restore();
  } else if (variation.category === 'dotted_grid' && size >= 1024) {
    // Crisp high-res architectural dot overlay at 4K
    const cells = Math.max(6, Math.round(12 * scale));
    const step = size / cells;
    const dotR = step * (0.045 + density * 0.03);
    aCtx.save();
    aCtx.fillStyle = variation.secondaryColor;
    aCtx.globalAlpha = 0.72;
    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        aCtx.beginPath();
        aCtx.arc((gx + 0.5) * step, (gy + 0.5) * step, dotR, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
    aCtx.restore();
  } else if (variation.category === 'graph_paper' && size >= 1024) {
    // Crisp 4K drafting hairlines
    const cells = Math.max(8, Math.round(16 * scale));
    const step = size / cells;
    aCtx.save();
    for (let i = 0; i <= cells; i++) {
      const pos = i * step;
      const major = i % 5 === 0;
      aCtx.strokeStyle = major ? variation.secondaryColor : variation.accentColor;
      aCtx.globalAlpha = major ? 0.6 : 0.35;
      aCtx.lineWidth = major ? size * 0.0018 : size * 0.0009;
      aCtx.beginPath();
      aCtx.moveTo(pos, 0);
      aCtx.lineTo(pos, size);
      aCtx.moveTo(0, pos);
      aCtx.lineTo(size, pos);
      aCtx.stroke();
    }
    aCtx.restore();
  }

  return { size, albedo, displacement, normal, roughness, ao };
}

/**
 * Generates a dedicated PBR texture set for Section 2 Leather Straps (Full-grain, Pebbled, Cordovan, Suede).
 */
export function renderLeatherPBR(preset: Exclude<LeatherPreset, 'active_material'>, size = 512): PBRCanvasSet {
  const palette: Record<
    Exclude<LeatherPreset, 'active_material'>,
    { base: string; sec: string; acc: string; rough: number; grain: number }
  > = {
    saddle_tan: { base: '#9E5D34', sec: '#6D3A1B', acc: '#C27E4E', rough: 0.52, grain: 0.65 },
    espresso_bridle: { base: '#3F271B', sec: '#24140D', acc: '#61402F', rough: 0.44, grain: 0.55 },
    obsidian_pebble: { base: '#1E2023', sec: '#111215', acc: '#363A40', rough: 0.56, grain: 0.9 },
    oxblood_cordovan: { base: '#5E1F22', sec: '#370F12', acc: '#843438', rough: 0.36, grain: 0.45 },
    olive_suede: { base: '#535C44', sec: '#383F2D', acc: '#727D5F', rough: 0.86, grain: 0.8 },
  };

  const cfg = palette[preset];
  const baseRgb = hexToRgb(cfg.base);
  const secRgb = hexToRgb(cfg.sec);
  const accRgb = hexToRgb(cfg.acc);

  const albedo = document.createElement('canvas');
  const displacement = document.createElement('canvas');
  const normal = document.createElement('canvas');
  const roughness = document.createElement('canvas');
  const ao = document.createElement('canvas');
  albedo.width = albedo.height = size;
  displacement.width = displacement.height = size;
  normal.width = normal.height = size;
  roughness.width = roughness.height = size;
  ao.width = ao.height = size;

  const aCtx = albedo.getContext('2d')!;
  const dCtx = displacement.getContext('2d')!;
  const nCtx = normal.getContext('2d')!;
  const rCtx = roughness.getContext('2d')!;
  const oCtx = ao.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const dImg = dCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const oImg = oCtx.createImageData(size, size);

  const noise1 = createTileableNoise(preset.length * 4129 + 77);
  const noise2 = createTileableNoise(preset.length * 9187 + 331);
  const heightField = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;

      // Pebble cellular ridges + organic hide creases
      const pebbleRaw = noise1.fbm(u, v, 28, 3);
      const pebble = Math.pow(smoothstep(0.28, 0.78, pebbleRaw), 0.75);
      const crease = noise2.fbm(u * 1.0, v * 0.4, 8, 3);
      const pore = noise2.sample(u, v, 64);

      const h = Math.max(0.05, Math.min(0.95, 0.35 + pebble * 0.42 * cfg.grain + crease * 0.16 + pore * 0.08));
      heightField[idx] = h;

      const r = lerp(secRgb[0], lerp(baseRgb[0], accRgb[0], crease * 0.55), 0.35 + pebble * 0.65);
      const g = lerp(secRgb[1], lerp(baseRgb[1], accRgb[1], crease * 0.55), 0.35 + pebble * 0.65);
      const b = lerp(secRgb[2], lerp(baseRgb[2], accRgb[2], crease * 0.55), 0.35 + pebble * 0.65);

      aImg.data[p4] = Math.min(255, Math.max(0, r));
      aImg.data[p4 + 1] = Math.min(255, Math.max(0, g));
      aImg.data[p4 + 2] = Math.min(255, Math.max(0, b));
      aImg.data[p4 + 3] = 255;

      const hv = Math.round(h * 255);
      dImg.data[p4] = dImg.data[p4 + 1] = dImg.data[p4 + 2] = hv;
      dImg.data[p4 + 3] = 255;

      const rv = Math.round(Math.max(0.18, Math.min(0.96, cfg.rough + (0.5 - pebble) * 0.18)) * 255);
      rImg.data[p4] = rImg.data[p4 + 1] = rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;

      const ov = Math.round((0.68 + pebble * 0.32) * 255);
      oImg.data[p4] = oImg.data[p4 + 1] = oImg.data[p4 + 2] = ov;
      oImg.data[p4 + 3] = 255;
    }
  }

  for (let y = 0; y < size; y++) {
    const ym1 = (y - 1 + size) % size;
    const yp1 = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm1 = (x - 1 + size) % size;
      const xp1 = (x + 1) % size;
      const p4 = (y * size + x) * 4;
      const dx = (heightField[y * size + xp1] - heightField[y * size + xm1]) * 4.5;
      const dy = (heightField[yp1 * size + x] - heightField[ym1 * size + x]) * 4.5;
      const inv = 1 / Math.hypot(dx, dy, 1);
      nImg.data[p4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  dCtx.putImageData(dImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  oCtx.putImageData(oImg, 0, 0);

  return { size, albedo, displacement, normal, roughness, ao };
}

/**
 * Generates a true Scalable Vector Graphic (SVG) representation (4096x4096 viewBox)
 * of the active material & embedded motif for print, CAD, or infinite-resolution workflows.
 */
export function generateMaterialSVG(
  variation: MaterialVariation,
  motif: MotifConfig,
): string {
  const W = 4096;
  const rand = mulberry32(variation.seed);
  const elements: string[] = [];

  // Background stock
  elements.push(`<rect width="${W}" height="${W}" fill="${variation.baseColor}" />`);

  if (variation.category === 'dotted_grid') {
    const cells = Math.max(6, Math.round(12 * variation.patternScale));
    const step = W / cells;
    const r = Number((step * (0.045 + variation.patternDensity * 0.032)).toFixed(2));
    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        const cx = Number(((gx + 0.5) * step).toFixed(2));
        const cy = Number(((gy + 0.5) * step).toFixed(2));
        const major = gx % 5 === 0 && gy % 5 === 0;
        elements.push(
          `<circle cx="${cx}" cy="${cy}" r="${major ? (r * 1.45).toFixed(2) : r}" fill="${variation.secondaryColor}" opacity="${major ? '0.9' : '0.75'}" />`,
        );
      }
    }
  } else if (variation.category === 'graph_paper') {
    const cells = Math.max(8, Math.round(16 * variation.patternScale));
    const step = W / cells;
    for (let i = 0; i <= cells; i++) {
      const pos = Number((i * step).toFixed(2));
      const major = i % 5 === 0;
      const stroke = major ? variation.secondaryColor : variation.accentColor;
      const width = major ? 6 : 2.5;
      const op = major ? '0.8' : '0.45';
      elements.push(
        `<line x1="${pos}" y1="0" x2="${pos}" y2="${W}" stroke="${stroke}" stroke-width="${width}" opacity="${op}" />`,
      );
      elements.push(
        `<line x1="0" y1="${pos}" x2="${W}" y2="${pos}" stroke="${stroke}" stroke-width="${width}" opacity="${op}" />`,
      );
    }
  } else if (variation.category === 'spiral_wire') {
    const loops = Math.max(5, Math.round(7 * variation.patternScale));
    const pitch = W / loops;
    const wireW = W * (0.38 + variation.patternDensity * 0.16);
    const x0 = (W - wireW) / 2;
    elements.push(
      `<line x1="${W / 2}" y1="0" x2="${W / 2}" y2="${W}" stroke="${variation.accentColor}" stroke-width="24" opacity="0.35" />`,
    );
    for (let i = 0; i < loops; i++) {
      const cy = (i + 0.5) * pitch;
      // Punched holes
      elements.push(
        `<circle cx="${x0.toFixed(1)}" cy="${cy.toFixed(1)}" r="46" fill="${variation.accentColor}" />`,
      );
      elements.push(
        `<circle cx="${(x0 + wireW).toFixed(1)}" cy="${cy.toFixed(1)}" r="46" fill="${variation.accentColor}" />`,
      );
      // Twin metallic wire coils
      for (const dy of [-pitch * 0.13, pitch * 0.13]) {
        const y = cy + dy;
        elements.push(
          `<rect x="${x0.toFixed(1)}" y="${(y - 28).toFixed(1)}" width="${wireW.toFixed(1)}" height="56" rx="28" fill="url(#wireGrad)" stroke="${variation.accentColor}" stroke-width="6" />`,
        );
      }
    }
  } else if (variation.category === 'paper_card') {
    const layers = Math.max(4, Math.round(4 + variation.patternDensity * 4));
    for (let l = 0; l < layers; l++) {
      const yBase = (l + 0.8) * (W / (layers + 1));
      const pts: string[] = [`M 0 ${W}`, `L 0 ${yBase.toFixed(1)}`];
      const segs = 7;
      for (let s = 1; s <= segs; s++) {
        const px = (s / segs) * W;
        const py = yBase + (rand() - 0.5) * (W * 0.14);
        const cx = ((s - 0.5) / segs) * W;
        pts.push(`Q ${cx.toFixed(1)} ${(py + (rand() - 0.5) * 180).toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
      pts.push(`L ${W} ${W} Z`);
      const t = l / Math.max(1, layers - 1);
      const bRgb = hexToRgb(variation.baseColor);
      const sRgb = hexToRgb(variation.secondaryColor);
      const fill = rgbToHex(lerp(bRgb[0], sRgb[0], t), lerp(bRgb[1], sRgb[1], t), lerp(bRgb[2], sRgb[2], t));
      elements.push(`<path d="${pts.join(' ')}" fill="${fill}" filter="url(#paperShadow)" />`);
    }
  } else {
    // Organic hide/fur vector contours (cowhide, tiger, zebra, fur_pelt)
    if (variation.category === 'cowhide') {
      const patchCount = Math.round(8 + variation.patternDensity * 10);
      for (let i = 0; i < patchCount; i++) {
        const cx = rand() * W;
        const cy = rand() * W;
        const rad = (260 + rand() * 520) / Math.sqrt(variation.patternScale);
        const pts = 9;
        let d = '';
        for (let p = 0; p < pts; p++) {
          const a = (p / pts) * Math.PI * 2;
          const rr = rad * (0.62 + rand() * 0.55);
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          d += p === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        d += ' Z';
        elements.push(`<path d="${d}" fill="${variation.secondaryColor}" opacity="0.92" />`);
      }
    } else {
      const stripes = Math.max(6, Math.round(9 * variation.patternScale));
      const step = W / stripes;
      for (let i = 0; i < stripes; i++) {
        const xBase = i * step + step * 0.25;
        const thick = step * (0.28 + variation.patternDensity * 0.28);
        const sway1 = (rand() - 0.5) * 320;
        const sway2 = (rand() - 0.5) * 320;
        const d = `M ${xBase.toFixed(1)} 0 C ${(xBase + sway1).toFixed(1)} ${W * 0.33}, ${(xBase + sway2).toFixed(1)} ${W * 0.66}, ${xBase.toFixed(1)} ${W} L ${(xBase + thick).toFixed(1)} ${W} C ${(xBase + thick + sway2).toFixed(1)} ${W * 0.66}, ${(xBase + thick + sway1).toFixed(1)} ${W * 0.33}, ${(xBase + thick).toFixed(1)} 0 Z`;
        elements.push(`<path d="${d}" fill="${variation.secondaryColor}" opacity="0.9" />`);
      }
    }
  }

  // Embed Motif SVG Layer if enabled
  if (motif.enabled) {
    const { mainPath, detailPaths } = resolveMotifPath(motif);
    const repeat = motif.blendMode === 'tiled_pattern' ? Math.max(2, Math.round(motif.repeat)) : Math.max(1, Math.round(motif.repeat));
    const cell = W / repeat;
    const sc = (cell / 100) * motif.scale * 0.84;
    const fillCol = motif.contrast >= 0 ? variation.accentColor : variation.secondaryColor;

    for (let gy = 0; gy < repeat; gy++) {
      for (let gx = 0; gx < repeat; gx++) {
        const cx = (gx + 0.5) * cell;
        const cy = (gy + 0.5) * cell;
        const transform = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${motif.rotation}) scale(${sc.toFixed(3)}) translate(-50 -50)`;
        elements.push(
          `<g transform="${transform}" opacity="${(0.45 + motif.strength * 0.5).toFixed(2)}"><path d="${mainPath}" fill="${fillCol}" />${detailPaths
            .map((dp) => `<path d="${dp}" fill="${variation.baseColor}" opacity="0.5" />`)
            .join('')}</g>`,
        );
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}">
  <defs>
    <linearGradient id="wireGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.85" />
      <stop offset="45%" stop-color="${variation.secondaryColor}" />
      <stop offset="100%" stop-color="${variation.accentColor}" />
    </linearGradient>
    <filter id="paperShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="-18" stdDeviation="24" flood-color="#000000" flood-opacity="0.28" />
    </filter>
  </defs>
  ${elements.join('\n  ')}
</svg>`;
}
