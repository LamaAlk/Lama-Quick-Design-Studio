import {
  DEFAULT_EFFECTS,
  DEFAULT_TRANSFORM_3D,
  EditorLayer,
  EditorPage,
  EffectLayer,
  RasterLayer,
  SVG_MASK_PRESETS,
  Transform3D,
} from '../types/editor';
import { cloneCanvas, createCanvas } from './canvasOps';
import {
  buildLayersFromCodeStyleSvg,
  buildNeonSuperchargedPreset,
  SVG_SHAPE_PRESETS,
} from './codeStyleEngine';

let idCounter = 1;
export function nextId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${idCounter++}`;
}

export function createBlankRasterLayer(
  width: number,
  height: number,
  name = 'طبقة جديدة'
): RasterLayer {
  const canvas = createCanvas(width, height);
  return {
    id: nextId('layer'),
    name,
    type: 'raster',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'source-over',
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    effects: { ...DEFAULT_EFFECTS },
    transform3d: { ...DEFAULT_TRANSFORM_3D },
    canvas,
    originalCanvas: cloneCanvas(canvas),
    maskCanvas: null,
    maskEnabled: true,
    maskInverted: false,
    editMaskMode: false,
  };
}

export function createEffectLayer(
  width: number,
  height: number,
  name = 'طبقة تأثير مستقلة',
  shape: 'rect' | 'circle' | 'svg' | 'custom-selection' = 'circle',
  customMask?: HTMLCanvasElement | null
): EffectLayer {
  return {
    id: nextId('fx'),
    name,
    type: 'effect',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'source-over',
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    effects: {
      ...DEFAULT_EFFECTS,
      brightness: 110,
      contrast: 112,
      saturate: 128,
      blur: 2,
    },
    transform3d: { ...DEFAULT_TRANSFORM_3D },
    mask: {
      shape,
      x: Math.round(width * 0.56),
      y: Math.round(height * 0.16),
      width: Math.round(Math.min(width, height) * 0.32),
      height: Math.round(Math.min(width, height) * 0.32),
      borderRadius: shape === 'rect' ? 24 : 0,
      svgPath: SVG_MASK_PRESETS[0].path,
      svgPresetName: SVG_MASK_PRESETS[0].name,
      customMaskCanvas: customMask ? cloneCanvas(customMask) : null,
      feather: 10,
      invertMask: false,
    },
  };
}

export function createFrostedGlassWindowEffectLayer(
  width: number,
  height: number,
  name = 'نافذة بلر زجاجية (FX)'
): EffectLayer {
  const winW = Math.round(width * 0.56);
  const winH = Math.round(height * 0.56);
  return {
    id: nextId('fx'),
    name,
    type: 'effect',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'source-over',
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    effects: {
      ...DEFAULT_EFFECTS,
      blur: 22,
      brightness: 92,
      contrast: 106,
      saturate: 128,
      tintColor: '#1f1a17',
      tintAmount: 36,
    },
    transform3d: { ...DEFAULT_TRANSFORM_3D },
    mask: {
      shape: 'rect',
      x: Math.round((width - winW) / 2),
      y: Math.round((height - winH) / 2),
      width: winW,
      height: winH,
      borderRadius: 26,
      svgPath: SVG_MASK_PRESETS[0].path,
      svgPresetName: SVG_MASK_PRESETS[0].name,
      customMaskCanvas: null,
      feather: 0,
      invertMask: false,
    },
  };
}

export function cloneLayer(layer: EditorLayer, nameSuffix = ' Copy'): EditorLayer {
  const t3d = layer.transform3d ? { ...layer.transform3d } : { ...DEFAULT_TRANSFORM_3D };
  if (layer.type === 'raster') {
    return {
      ...layer,
      id: nextId('layer'),
      name: `${layer.name}${nameSuffix}`,
      effects: { ...layer.effects },
      transform3d: t3d,
      canvas: cloneCanvas(layer.canvas),
      originalCanvas: cloneCanvas(layer.originalCanvas),
      maskCanvas: layer.maskCanvas ? cloneCanvas(layer.maskCanvas) : null,
      textMeta: layer.textMeta ? { ...layer.textMeta } : undefined,
    };
  }
  return {
    ...layer,
    id: nextId('fx'),
    name: `${layer.name}${nameSuffix}`,
    effects: { ...layer.effects },
    transform3d: t3d,
    mask: {
      ...layer.mask,
      customMaskCanvas: layer.mask.customMaskCanvas
        ? cloneCanvas(layer.mask.customMaskCanvas)
        : null,
    },
  };
}

export function clonePage(page: EditorPage, newName: string): EditorPage {
  const clonedLayers = page.layers.map((l) => cloneLayer(l, ''));
  return {
    id: nextId('page'),
    name: newName,
    width: page.width,
    height: page.height,
    layers: clonedLayers,
    activeLayerId: clonedLayers[0]?.id ?? null,
  };
}

export function createBlankPage(name: string, width = 960, height = 620): EditorPage {
  const bg = createBlankRasterLayer(width, height, 'الخلفية البيضاء');
  const ctx = bg.canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  bg.originalCanvas = cloneCanvas(bg.canvas);
  return {
    id: nextId('page'),
    name,
    width,
    height,
    layers: [bg],
    activeLayerId: bg.id,
  };
}

/**
 * Helper to draw a crisp Arabic Glass Card onto a raster layer canvas (flat local art),
 * which is then projected live in true 3D via layer.transform3d!
 */
function buildArabic3DCardLayer(
  width: number,
  height: number,
  cfg: {
    layerName: string;
    x: number;
    y: number;
    cardW: number;
    cardH: number;
    titleLine1: string;
    titleLine2?: string;
    subtitle: string;
    numberBadge?: string;
    footerTag?: string;
    pillText?: string;
    showDots?: boolean;
    showSideBars?: 'left' | 'right';
    variant: 'clear-glass' | 'royal-purple' | 'smoked-indigo' | 'lavender-vivid' | 'bezel-industrial';
    opacity: number;
    transform3d: Transform3D;
  }
): RasterLayer {
  const layer = createBlankRasterLayer(width, height, cfg.layerName);
  const ctx = layer.canvas.getContext('2d')!;
  const { x, y, cardW, cardH } = cfg;
  const r = 24;

  ctx.save();
  // Card body fill by variant
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, r);

  if (cfg.variant === 'clear-glass') {
    const g = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
    g.addColorStop(0, 'rgba(38, 36, 62, 0.42)');
    g.addColorStop(0.48, 'rgba(72, 62, 130, 0.28)');
    g.addColorStop(1, 'rgba(26, 25, 42, 0.56)');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (cfg.variant === 'royal-purple') {
    const g = ctx.createLinearGradient(x, y, x + cardW * 0.85, y + cardH);
    g.addColorStop(0, '#6B57F5');
    g.addColorStop(0.55, '#543CE2');
    g.addColorStop(1, '#3E27B8');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (cfg.variant === 'smoked-indigo') {
    const g = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
    g.addColorStop(0, 'rgba(42, 39, 76, 0.84)');
    g.addColorStop(0.52, 'rgba(30, 28, 56, 0.78)');
    g.addColorStop(1, 'rgba(18, 17, 36, 0.88)');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (cfg.variant === 'lavender-vivid') {
    const g = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
    g.addColorStop(0, '#8A74FF');
    g.addColorStop(0.55, '#725BF4');
    g.addColorStop(1, '#5942DC');
    ctx.fillStyle = g;
    ctx.fill();
  } else if (cfg.variant === 'bezel-industrial') {
    // Outer dark glossy bezel + inner vibrant purple panel
    ctx.fillStyle = '#181822';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 10, cardW - 20, cardH - 20, r - 6);
    const g = ctx.createLinearGradient(x + 10, y + 10, x + cardW - 10, y + cardH - 10);
    g.addColorStop(0, '#6454D6');
    g.addColorStop(0.55, '#7B6CE8');
    g.addColorStop(1, '#5849C4');
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Soft internal frosted header glass band (matches reference card glass zones)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, r);
  ctx.clip();

  if (cfg.variant === 'clear-glass' || cfg.variant === 'smoked-indigo') {
    const band = ctx.createLinearGradient(x, y + 12, x + cardW, y + 96);
    band.addColorStop(0, 'rgba(139, 124, 255, 0.24)');
    band.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.roundRect(x + 12, y + 14, cardW - 24, 82, 14);
    ctx.fill();
  }

  // Subtle top-left glass specular glow inside card
  const spec = ctx.createRadialGradient(
    x + cardW * 0.24,
    y + cardH * 0.14,
    8,
    x + cardW * 0.24,
    y + cardH * 0.14,
    cardW * 0.8
  );
  spec.addColorStop(0, 'rgba(255,255,255,0.28)');
  spec.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
  ctx.fillRect(x, y, cardW, cardH);
  ctx.restore();

  // Crisp luminous glass border rim
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, cardW - 2, cardH - 2, r);
  const rim = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
  rim.addColorStop(0, 'rgba(255,255,255,0.72)');
  rim.addColorStop(0.45, 'rgba(196,181,253,0.34)');
  rim.addColorStop(1, 'rgba(255,255,255,0.16)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Decorative vertical accent bars (like Front & Card 04 in reference!)
  if (cfg.showSideBars) {
    const bx = cfg.showSideBars === 'left' ? x + 22 : x + cardW - 34;
    const by = cfg.showSideBars === 'left' ? y + cardH - 110 : y + 26;
    ctx.fillStyle =
      cfg.variant === 'clear-glass'
        ? 'rgba(116, 102, 255, 0.78)'
        : 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.roundRect(bx, by, 4, 48, 2);
    ctx.roundRect(bx, by + 56, 4, 24, 2);
    ctx.roundRect(bx + 8, by + 12, 4, 68, 2);
    ctx.fill();
  }

  // Decorative 3 dots (like Card 03 in reference!)
  if (cfg.showDots) {
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = `rgba(255,255,255,${0.85 - d * 0.2})`;
      ctx.beginPath();
      ctx.arc(x + 28 + d * 12, y + 92, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Arabic RTL Typography
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  const textRightX = x + cardW - 22;

  ctx.fillStyle =
    cfg.variant === 'clear-glass'
      ? '#EDE9FE'
      : cfg.variant === 'smoked-indigo'
      ? '#C4B5FD'
      : '#FFFFFF';
  ctx.font = '800 28px "Segoe UI", Tahoma, Arial, sans-serif';
  ctx.fillText(cfg.titleLine1, textRightX, y + 24);

  if (cfg.titleLine2) {
    ctx.font = '800 26px "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.fillText(cfg.titleLine2, textRightX, y + 58);
  }

  const subY = cfg.titleLine2 ? y + 96 : y + 64;
  ctx.fillStyle =
    cfg.variant === 'clear-glass'
      ? 'rgba(221, 214, 254, 0.9)'
      : 'rgba(243, 240, 255, 0.84)';
  ctx.font = '500 13px "Segoe UI", Tahoma, Arial, sans-serif';
  ctx.fillText(cfg.subtitle, textRightX, subY);

  // Pill badge (like Card 02 in reference!)
  if (cfg.pillText) {
    const pw = 96;
    const ph = 24;
    const px = textRightX - pw;
    const py = subY + 32;
    ctx.fillStyle = 'rgba(124, 92, 255, 0.42)';
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#EDE9FE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.fillText(cfg.pillText, px + pw / 2, py + ph / 2);
  }

  // Large Editorial Number (01, 02, 03, 04) at bottom-left
  if (cfg.numberBadge) {
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.font = '300 50px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle =
      cfg.variant === 'smoked-indigo'
        ? 'rgba(196, 181, 253, 0.9)'
        : 'rgba(255, 255, 255, 0.92)';
    ctx.fillText(cfg.numberBadge, x + 22, y + cardH - 16);
  }

  // Footer tag on front glass card (لمى 089)
  if (cfg.footerTag) {
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = '700 14px "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.fillStyle = '#A78BFA';
    ctx.fillText(cfg.footerTag, textRightX, y + cardH - 18);
  }

  ctx.restore();

  layer.opacity = cfg.opacity;
  layer.transform3d = { ...cfg.transform3d };
  layer.originalCanvas = cloneCanvas(layer.canvas);
  return layer;
}

/**
 * PAGE 1: Arabic 3D Floating Glass Cards on Crisp White Background (User Request 1!)
 * Demonstrates: 3D Angle Control (Rx/Ry/Rz/Perspective/DepthShadow/Sheen), Glass Opacity,
 * Multi-Layer Depth Stack, and a Live Independent Effect Layer (Scope B).
 */
export function createArabic3DCardsPage(width = 960, height = 620): EditorPage {
  // Pure White Studio Background with subtle floor depth glow
  const bgLayer = createBlankRasterLayer(width, height, 'الخلفية البيضاء');
  const bgCtx = bgLayer.canvas.getContext('2d')!;
  bgCtx.fillStyle = '#FFFFFF';
  bgCtx.fillRect(0, 0, width, height);

  // Subtle violet-tinted studio floor reflection beneath the 5 diagonal floating cards
  const floorGlow = bgCtx.createRadialGradient(
    width * 0.52,
    height * 0.64,
    24,
    width * 0.52,
    height * 0.64,
    width * 0.48
  );
  floorGlow.addColorStop(0, 'rgba(109, 84, 245, 0.08)');
  floorGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.03)');
  floorGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  bgCtx.fillStyle = floorGlow;
  bgCtx.fillRect(0, 0, width, height);
  bgLayer.originalCanvas = cloneCanvas(bgLayer.canvas);

  // Card 04 (Back-Right): Industrial Design
  const card04 = buildArabic3DCardLayer(width, height, {
    layerName: '04 · التصميم الصناعي (3D)',
    x: 684,
    y: 112,
    cardW: 208,
    cardH: 236,
    titleLine1: 'التصميم',
    titleLine2: 'الصناعي',
    subtitle: 'تشكيل مستقبلي دقيق',
    numberBadge: '04',
    showSideBars: 'left',
    variant: 'bezel-industrial',
    opacity: 98,
    transform3d: {
      rotateX: 5,
      rotateY: -22,
      rotateZ: -2,
      perspective: 980,
      depthShadow: 22,
      sheen: 54,
    },
  });

  // Card 03: Product Design
  const card03 = buildArabic3DCardLayer(width, height, {
    layerName: '03 · تصميم المنتجات (3D)',
    x: 538,
    y: 168,
    cardW: 214,
    cardH: 248,
    titleLine1: 'تصميم',
    titleLine2: 'المنتجات',
    subtitle: 'ابتكار يتجدد كل يوم',
    numberBadge: '03',
    showDots: true,
    variant: 'lavender-vivid',
    opacity: 94,
    transform3d: {
      rotateX: 5,
      rotateY: -25,
      rotateZ: -1,
      perspective: 950,
      depthShadow: 26,
      sheen: 68,
    },
  });

  // Card 02: User Experience (Smoked Glass)
  const card02 = buildArabic3DCardLayer(width, height, {
    layerName: '02 · تجربة المستخدم (زجاج)',
    x: 376,
    y: 214,
    cardW: 218,
    cardH: 256,
    titleLine1: 'تجربة',
    titleLine2: 'المستخدم',
    subtitle: 'تفاعلات ذكية وسلسة',
    pillText: 'استلهم دائماً',
    numberBadge: '02',
    variant: 'smoked-indigo',
    opacity: 84,
    transform3d: {
      rotateX: 4,
      rotateY: -28,
      rotateZ: 0,
      perspective: 920,
      depthShadow: 24,
      sheen: 60,
    },
  });

  // Card 01: Graphic Design
  const card01 = buildArabic3DCardLayer(width, height, {
    layerName: '01 · التصميم الجرافيكي (3D)',
    x: 218,
    y: 262,
    cardW: 224,
    cardH: 266,
    titleLine1: 'التصميم',
    titleLine2: 'الجرافيكي',
    subtitle: 'صناعة بصريات ملهمة',
    numberBadge: '01',
    variant: 'royal-purple',
    opacity: 94,
    transform3d: {
      rotateX: 4,
      rotateY: -31,
      rotateZ: 1,
      perspective: 890,
      depthShadow: 30,
      sheen: 72,
    },
  });

  // Front Clear Frosted Glass Card: Design
  const cardFront = buildArabic3DCardLayer(width, height, {
    layerName: 'بطاقة التصميم الزجاجية (3D)',
    x: 78,
    y: 306,
    cardW: 214,
    cardH: 264,
    titleLine1: 'التصميم',
    subtitle: 'حيث تلتقي الأفكار',
    footerTag: 'لمى 089',
    showSideBars: 'left',
    variant: 'clear-glass',
    opacity: 82,
    transform3d: {
      rotateX: 5,
      rotateY: -34,
      rotateZ: 2,
      perspective: 860,
      depthShadow: 20,
      sheen: 82,
    },
  });

  // Independent Effect Layer (Scope B) — Specular Light & Saturation Optical Lens
  const fxLayer = createEffectLayer(width, height, 'عدسة إضاءة زجاجية (FX)', 'circle');
  fxLayer.effects = {
    ...DEFAULT_EFFECTS,
    brightness: 110,
    contrast: 108,
    saturate: 124,
    blur: 0,
  };
  fxLayer.mask.x = 560;
  fxLayer.mask.y = 135;
  fxLayer.mask.width = 180;
  fxLayer.mask.height = 180;
  fxLayer.mask.feather = 18;

  return {
    id: nextId('page'),
    name: 'بطاقات 3D',
    width,
    height,
    // Top-to-bottom UI order
    layers: [fxLayer, cardFront, card01, card02, card03, card04, bgLayer],
    activeLayerId: card01.id,
  };
}

/**
 * PAGE 2: Supercharged Neon Card + 5-Layer Luminous Code Style Recipe (Design 2!)
 * Uses our actual Code Style Engine to generate the 5 real editable Neon layers!
 */
export function createSuperchargedNeonPage(width = 960, height = 620): EditorPage {
  // 1. Deep Obsidian Studio Backdrop with soft warm top aura
  const bgLayer = createBlankRasterLayer(width, height, 'خلفية الاستوديو الداكنة');
  const bgCtx = bgLayer.canvas.getContext('2d')!;
  bgCtx.fillStyle = '#0B0B0F';
  bgCtx.fillRect(0, 0, width, height);
  const ambient = bgCtx.createRadialGradient(
    width * 0.5,
    height * 0.36,
    20,
    width * 0.5,
    height * 0.38,
    390
  );
  ambient.addColorStop(0, 'rgba(180, 160, 45, 0.28)');
  ambient.addColorStop(0.45, 'rgba(85, 76, 26, 0.14)');
  ambient.addColorStop(1, 'rgba(11, 11, 15, 0)');
  bgCtx.fillStyle = ambient;
  bgCtx.fillRect(0, 0, width, height);
  bgLayer.originalCanvas = cloneCanvas(bgLayer.canvas);

  // 2. Translucent Olive-Gold Frosted Back Card
  const backCard = createBlankRasterLayer(width, height, 'البطاقة الزجاجية الذهبية');
  const bCtx = backCard.canvas.getContext('2d')!;
  const cw = 300;
  const ch = 365;
  const cx = Math.round((width - cw) / 2);
  const cy = Math.round((height - ch) / 2 + 24);
  bCtx.save();
  bCtx.beginPath();
  bCtx.roundRect(cx, cy, cw, ch, 18);
  const cardGrad = bCtx.createLinearGradient(cx, cy, cx, cy + ch);
  cardGrad.addColorStop(0, 'rgba(148, 134, 52, 0.52)');
  cardGrad.addColorStop(0.55, 'rgba(104, 94, 34, 0.44)');
  cardGrad.addColorStop(1, 'rgba(52, 48, 22, 0.56)');
  bCtx.fillStyle = cardGrad;
  bCtx.fill();
  bCtx.strokeStyle = 'rgba(255, 245, 175, 0.32)';
  bCtx.lineWidth = 1.5;
  bCtx.stroke();
  bCtx.restore();
  backCard.originalCanvas = cloneCanvas(backCard.canvas);

  // 3. The 5 REAL Editable Neon Lightning Bolt Layers via Code Style Engine!
  const neonPreset = buildNeonSuperchargedPreset('#F0D22F');
  const boltShape = SVG_SHAPE_PRESETS[0]; // Lightning
  const boltLayers = buildLayersFromCodeStyleSvg(
    neonPreset,
    boltShape.paths[0],
    width,
    height,
    {
      cx: width * 0.5,
      cy: cy + 54,
      targetSize: 220,
      separateLayers: true,
      fallbackPreset: boltShape,
    }
  );

  // 4. Glowing Neon Ring (same Code Style Engine, single merged layer for crisp overlap!)
  const ringShape = SVG_SHAPE_PRESETS[1]; // Glow Ring
  const ringLayers = buildLayersFromCodeStyleSvg(
    neonPreset,
    ringShape.paths[0],
    width,
    height,
    {
      cx: cx + cw - 76,
      cy: cy + 190,
      targetSize: 78,
      separateLayers: false,
      labelPrefix: 'حلقة النيون المضيئة (Code Style)',
      fallbackPreset: ringShape,
    }
  );

  // 5. Crisp Light Silver-White Notched Front Tech Sleeve (Arabic Copy + Barcode!)
  const pocketLayer = createBlankRasterLayer(width, height, 'بطاقة الواجهة · فائق السرعة');
  const pCtx = pocketLayer.canvas.getContext('2d')!;
  const py = cy + 178;
  const ph = ch - 178;
  pCtx.save();
  pCtx.beginPath();
  pCtx.moveTo(cx, py + 12);
  pCtx.quadraticCurveTo(cx, py, cx + 12, py);
  pCtx.lineTo(cx + cw * 0.48, py);
  pCtx.lineTo(cx + cw * 0.54, py + 18);
  pCtx.lineTo(cx + cw * 0.86, py + 18);
  pCtx.lineTo(cx + cw * 0.92, py);
  pCtx.lineTo(cx + cw - 8, py);
  pCtx.quadraticCurveTo(cx + cw, py, cx + cw, py + 8);
  pCtx.lineTo(cx + cw, py + ph - 74);
  pCtx.lineTo(cx + cw - 16, py + ph - 58);
  pCtx.lineTo(cx + cw - 16, py + ph - 14);
  pCtx.quadraticCurveTo(cx + cw - 16, py + ph, cx + cw - 30, py + ph);
  pCtx.lineTo(cx + 14, py + ph);
  pCtx.quadraticCurveTo(cx, py + ph, cx, py + ph - 14);
  pCtx.closePath();

  const pGrad = pCtx.createLinearGradient(cx, py, cx, py + ph);
  pGrad.addColorStop(0, 'rgba(246, 248, 240, 0.94)');
  pGrad.addColorStop(0.55, 'rgba(222, 226, 230, 0.92)');
  pGrad.addColorStop(1, 'rgba(186, 194, 204, 0.94)');
  pCtx.fillStyle = pGrad;
  pCtx.fill();

  // Warm yellow light spill onto the white pocket from the neon bolt & ring!
  pCtx.save();
  pCtx.clip();
  const spill = pCtx.createRadialGradient(cx + cw * 0.62, py + 10, 8, cx + cw * 0.58, py + 24, 170);
  spill.addColorStop(0, 'rgba(255, 248, 175, 0.72)');
  spill.addColorStop(0.55, 'rgba(240, 210, 47, 0.22)');
  spill.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = spill;
  pCtx.fillRect(cx, py, cw, ph);
  pCtx.restore();

  pCtx.strokeStyle = 'rgba(255,255,255,0.85)';
  pCtx.lineWidth = 1.4;
  pCtx.stroke();

  // Micro spec label
  pCtx.font = '600 9px monospace';
  pCtx.fillStyle = 'rgba(60, 68, 82, 0.55)';
  pCtx.fillText('0.872ms · LAMA-FX', cx + 18, py + 24);

  // Arabic Headline & Subtitle
  pCtx.direction = 'rtl';
  pCtx.textAlign = 'right';
  pCtx.textBaseline = 'top';
  pCtx.fillStyle = '#181B22';
  pCtx.font = '800 24px "Segoe UI", Tahoma, Arial, sans-serif';
  pCtx.fillText('فائق السرعة', cx + cw - 24, py + 62);

  pCtx.fillStyle = '#475569';
  pCtx.font = '500 12px "Segoe UI", Tahoma, Arial, sans-serif';
  pCtx.fillText('اختبر سرعة التصميم والأنماط الكودية', cx + cw - 24, py + 96);
  pCtx.fillText('بتأثيرات نيون متعددة الطبقات', cx + cw - 24, py + 114);

  // Crisp Tech Barcode Strip at bottom
  const barY = py + ph - 28;
  let bx = cx + 20;
  const barWidths = [3, 1.5, 5, 2, 1.5, 4, 2, 6, 1.5, 2, 4, 1.5, 3, 2, 5, 1.5, 2, 3, 5, 1.5, 3, 2, 4, 2, 1.5, 5, 2, 3, 1.5, 4, 2, 2];
  pCtx.fillStyle = '#2A3342';
  for (let i = 0; i < barWidths.length && bx < cx + cw - 36; i++) {
    const bw = barWidths[i];
    if (i % 2 === 0) {
      pCtx.fillRect(bx, barY, bw, 13);
    }
    bx += bw + 3.2;
  }
  pCtx.restore();
  pocketLayer.originalCanvas = cloneCanvas(pocketLayer.canvas);

  return {
    id: nextId('page'),
    name: 'توهج النيون (5 طبقات)',
    width,
    height,
    // Top-to-bottom UI order: Ring -> Pocket -> 5 Neon Bolt Layers -> Golden Back Card -> Dark BG
    layers: [...ringLayers, pocketLayer, ...boltLayers, backCard, bgLayer],
    activeLayerId: boltLayers[2]?.id ?? boltLayers[0]?.id ?? pocketLayer.id,
  };
}

/**
 * PAGE 3: Smoked Frosted Glass Folder on White Background (Image 1!)
 * Demonstrates: White Background, Independent Frosted Blur Effect Layer (Scope B),
 * Smoked Glass Overlay, and Fanned Document Layers.
 */
export function createSmokedGlassFolderPage(width = 960, height = 620): EditorPage {
  const bgLayer = createBlankRasterLayer(width, height, 'الخلفية البيضاء');
  const bgCtx = bgLayer.canvas.getContext('2d')!;
  bgCtx.fillStyle = '#F8F9FB';
  bgCtx.fillRect(0, 0, width, height);
  bgLayer.originalCanvas = cloneCanvas(bgLayer.canvas);

  const fx = 285;
  const fy = 152;
  const fw = 390;
  const fh = 310;

  // Folder dark obsidian backplate
  const backPlate = createBlankRasterLayer(width, height, 'خلفية المجلد الداكنة');
  const bpCtx = backPlate.canvas.getContext('2d')!;
  bpCtx.save();
  bpCtx.shadowColor = 'rgba(0, 0, 0, 0.22)';
  bpCtx.shadowBlur = 34;
  bpCtx.shadowOffsetY = 18;
  bpCtx.fillStyle = '#1E1F24';
  bpCtx.beginPath();
  bpCtx.roundRect(fx + 14, fy, fw - 28, fh, 26);
  bpCtx.fill();
  bpCtx.restore();
  bpCtx.strokeStyle = 'rgba(255,255,255,0.14)';
  bpCtx.lineWidth = 2;
  bpCtx.beginPath();
  bpCtx.roundRect(fx + 15, fy + 1, fw - 30, fh - 2, 25);
  bpCtx.stroke();
  backPlate.originalCanvas = cloneCanvas(backPlate.canvas);

  // 3 Fanned Crisp Document Sheets inside the folder
  const docsLayer = createBlankRasterLayer(width, height, 'الأوراق الداخلية');
  const dCtx = docsLayer.canvas.getContext('2d')!;
  const drawDocSheet = (angleDeg: number, dx: number, dy: number, fill: string) => {
    dCtx.save();
    dCtx.translate(fx + fw / 2 + dx, fy + 145 + dy);
    dCtx.rotate((angleDeg * Math.PI) / 180);
    dCtx.shadowColor = 'rgba(0,0,0,0.14)';
    dCtx.shadowBlur = 12;
    dCtx.shadowOffsetY = 4;
    dCtx.fillStyle = fill;
    dCtx.beginPath();
    dCtx.roundRect(-96, -135, 192, 236, 16);
    dCtx.fill();
    dCtx.shadowColor = 'transparent';
    // Document header & text lines
    dCtx.fillStyle = '#CBD5E1';
    dCtx.beginPath();
    dCtx.roundRect(-72, -104, 144, 12, 6);
    dCtx.fill();
    dCtx.fillStyle = '#E2E8F0';
    for (let r = 0; r < 6; r++) {
      dCtx.beginPath();
      dCtx.roundRect(-72, -74 + r * 22, r % 2 === 0 ? 124 : 92, 9, 4);
      dCtx.fill();
    }
    dCtx.restore();
  };
  drawDocSheet(8, 52, 22, '#E5E7EB');
  drawDocSheet(1, 10, 6, '#F1F5F9');
  drawDocSheet(-9, -42, 0, '#FFFFFF');
  docsLayer.originalCanvas = cloneCanvas(docsLayer.canvas);

  // Scope B Independent Effect Layer: Frosted Glass Backdrop Blur!
  const frontFlapSvg =
    'M 8 10 L 42 10 C 48 10 52 15 56 22 L 60 28 C 63 32 67 34 72 34 L 93 34 C 98 34 100 39 99 45 L 95 90 C 94 96 90 99 84 99 L 16 99 C 10 99 6 96 5 90 L 1 20 C 0 14 3 10 8 10 Z';
  const frostFx = createEffectLayer(width, height, 'ضبابية الزجاج المصنفر (FX)', 'svg');
  frostFx.effects = {
    ...DEFAULT_EFFECTS,
    blur: 9,
    brightness: 96,
    contrast: 104,
  };
  frostFx.mask = {
    shape: 'svg',
    x: fx,
    y: fy + 66,
    width: fw,
    height: fh - 60,
    svgPath: frontFlapSvg,
    svgPresetName: 'Folder Glass Flap',
    customMaskCanvas: null,
    feather: 1,
    invertMask: false,
  };

  // Smoked Translucent Front Flap Overlay
  const flapLayer = createBlankRasterLayer(width, height, 'غلاف الزجاج المدخن');
  const fCtx = flapLayer.canvas.getContext('2d')!;
  fCtx.save();
  fCtx.translate(fx, fy + 66);
  fCtx.scale(fw / 100, (fh - 60) / 100);
  const flapPath = new Path2D(frontFlapSvg);
  const flapGrad = fCtx.createLinearGradient(0, 8, 0, 100);
  flapGrad.addColorStop(0, 'rgba(64, 66, 74, 0.42)');
  flapGrad.addColorStop(0.45, 'rgba(32, 34, 40, 0.64)');
  flapGrad.addColorStop(1, 'rgba(14, 15, 18, 0.90)');
  fCtx.fillStyle = flapGrad;
  fCtx.fill(flapPath);

  // Top glass rim specular line
  fCtx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  fCtx.lineWidth = 0.85;
  fCtx.stroke(flapPath);
  fCtx.restore();
  flapLayer.originalCanvas = cloneCanvas(flapLayer.canvas);

  return {
    id: nextId('page'),
    name: 'المجلد الزجاجي',
    width,
    height,
    layers: [flapLayer, frostFx, docsLayer, backPlate, bgLayer],
    activeLayerId: flapLayer.id,
  };
}

/**
 * PAGE 4: Blurred Room Backdrop + Floating Frosted-Glass Blur Windows (Smart Home Dashboard)
 * Demonstrates the exact real-time recipe inside Lama Studio:
 *   1. Background image layer with live Gaussian Blur (6px)
 *   2. Left Vertical Dock Independent Effect Layer (Rounded Rect FX Blur 22px + Smoked Tint)
 *   3. Main Dashboard Window Independent Effect Layer (Rounded Rect FX Blur 24px + Smoked Tint)
 *   4. Crisp Glass Rim & Specular Sheen Layer + Dock Icons
 *   5. Inner Frosted Widget Cards Independent Effect Layer (Multi-Card FX Blur 14px + Bright Glass Lift)
 *   6. Editable Smart Home UI Cards & Typography Layer
 */
export function createGlassBlurWindowsPage(width = 960, height = 620): EditorPage {
  // 1. Cozy Modern Living Room Backdrop (with live editable Effects Blur!)
  const bgLayer = createBlankRasterLayer(width, height, '1 · خلفية الغرفة (بلر)');
  const bg = bgLayer.canvas.getContext('2d')!;

  // Base warm architectural wall-to-floor ambient gradient
  const roomGrad = bg.createLinearGradient(0, 0, width, height);
  roomGrad.addColorStop(0, '#5a4d45');
  roomGrad.addColorStop(0.28, '#3d3028');
  roomGrad.addColorStop(0.62, '#2a201b');
  roomGrad.addColorStop(1, '#584434');
  bg.fillStyle = roomGrad;
  bg.fillRect(0, 0, width, height);

  // Ceiling plane with warm recessed downlights
  const ceilGrad = bg.createLinearGradient(0, 0, 0, 150);
  ceilGrad.addColorStop(0, '#6a5b52');
  ceilGrad.addColorStop(0.7, '#4d413a');
  ceilGrad.addColorStop(1, 'rgba(42, 33, 28, 0)');
  bg.fillStyle = ceilGrad;
  bg.fillRect(0, 0, width, 150);

  // Bright recessed ceiling light halos
  const drawLampGlow = (lx: number, ly: number, r: number, a: number) => {
    const g = bg.createRadialGradient(lx, ly, 4, lx, ly, r);
    g.addColorStop(0, `rgba(255, 246, 224, ${a})`);
    g.addColorStop(0.35, `rgba(255, 224, 178, ${a * 0.45})`);
    g.addColorStop(1, 'rgba(255, 210, 150, 0)');
    bg.fillStyle = g;
    bg.beginPath();
    bg.arc(lx, ly, r, 0, Math.PI * 2);
    bg.fill();
  };
  drawLampGlow(235, 32, 130, 0.78);
  drawLampGlow(535, 28, 120, 0.72);
  drawLampGlow(815, 22, 150, 0.52);

  // Left sunlit balcony glass window streaming crisp daylight
  const winGrad = bg.createLinearGradient(0, 120, 115, 420);
  winGrad.addColorStop(0, '#cfd8de');
  winGrad.addColorStop(0.55, '#eef3f5');
  winGrad.addColorStop(1, '#b6bec2');
  bg.fillStyle = winGrad;
  bg.fillRect(0, 145, 76, 300);
  // Dark window mullion frame
  bg.fillStyle = '#2b2623';
  bg.fillRect(58, 135, 16, 315);
  bg.fillRect(0, 278, 76, 12);

  // Warm vertical wood paneling behind the glass dashboard (crisp architectural slats)
  const woodGrad = bg.createLinearGradient(110, 110, 960, 440);
  woodGrad.addColorStop(0, '#7c5c43');
  woodGrad.addColorStop(0.42, '#5a3f2d');
  woodGrad.addColorStop(0.76, '#38271d');
  woodGrad.addColorStop(1, '#201814');
  bg.fillStyle = woodGrad;
  bg.fillRect(92, 110, 868, 340);

  // Crisp vertical architectural wood slat lines so blur contrast inside FX windows is unmistakable
  for (let sx = 104; sx < 730; sx += 18) {
    bg.fillStyle = 'rgba(18, 12, 8, 0.34)';
    bg.fillRect(sx, 112, 3, 336);
    bg.fillStyle = 'rgba(255, 224, 188, 0.08)';
    bg.fillRect(sx + 3, 112, 1.5, 336);
  }

  // Right dark media wall / TV silhouette + warm LED wall strip
  bg.fillStyle = '#141211';
  bg.beginPath();
  bg.roundRect(740, 195, 220, 215, 12);
  bg.fill();
  const tvWallGlow = bg.createLinearGradient(730, 190, 730, 430);
  tvWallGlow.addColorStop(0, 'rgba(246, 196, 128, 0.55)');
  tvWallGlow.addColorStop(0.5, 'rgba(222, 164, 96, 0.25)');
  tvWallGlow.addColorStop(1, 'rgba(246, 196, 128, 0)');
  bg.fillStyle = tvWallGlow;
  bg.fillRect(718, 192, 24, 240);

  // Warm oak floor & creamy area rug in bottom section
  const floorGrad = bg.createLinearGradient(0, 435, width, height);
  floorGrad.addColorStop(0, '#7d6754');
  floorGrad.addColorStop(0.45, '#b69d83');
  floorGrad.addColorStop(0.8, '#8a6c52');
  floorGrad.addColorStop(1, '#4c382a');
  bg.fillStyle = floorGrad;
  bg.fillRect(0, 435, width, height - 435);

  // Soft sunlit rug glow in lower middle
  const rugGlow = bg.createRadialGradient(470, 560, 24, 470, 560, 260);
  rugGlow.addColorStop(0, 'rgba(235, 224, 206, 0.72)');
  rugGlow.addColorStop(0.6, 'rgba(195, 172, 146, 0.35)');
  rugGlow.addColorStop(1, 'rgba(120, 96, 76, 0)');
  bg.fillStyle = rugGlow;
  bg.fillRect(140, 435, 680, 185);

  // Cozy foreground caramel & cream sofa cushions (bottom-left)
  const sofa1 = bg.createLinearGradient(0, 390, 290, 620);
  sofa1.addColorStop(0, '#d2a26f');
  sofa1.addColorStop(0.52, '#a77647');
  sofa1.addColorStop(1, '#5d3e24');
  bg.fillStyle = sofa1;
  bg.beginPath();
  bg.moveTo(0, 405);
  bg.quadraticCurveTo(135, 395, 205, 485);
  bg.quadraticCurveTo(260, 545, 245, 620);
  bg.lineTo(0, 620);
  bg.closePath();
  bg.fill();

  const pillow = bg.createLinearGradient(0, 475, 195, 620);
  pillow.addColorStop(0, '#efe1cf');
  pillow.addColorStop(0.55, '#cbb193');
  pillow.addColorStop(1, '#7c6248');
  bg.fillStyle = pillow;
  bg.beginPath();
  bg.ellipse(68, 575, 138, 92, -0.22, 0, Math.PI * 2);
  bg.fill();

  // Dark sculptural coffee table & warm decorative accents in lower center
  bg.fillStyle = '#231d19';
  bg.beginPath();
  bg.ellipse(510, 515, 118, 42, 0, 0, Math.PI * 2);
  bg.fill();
  drawLampGlow(510, 495, 68, 0.42);

  // Keep background crisp & sharp (blur: 0) — the floating FX Effect Layers on top dynamically blur whatever lies beneath them!
  bgLayer.name = '1 · خلفية الغرفة (واضحة)';
  bgLayer.effects = {
    ...DEFAULT_EFFECTS,
    blur: 0,
    brightness: 100,
    contrast: 106,
    saturate: 110,
  };
  bgLayer.originalCanvas = cloneCanvas(bgLayer.canvas);

  // Layout coordinates for the visionOS floating glass system
  const dock = { x: 96, y: 118, w: 44, h: 374, r: 22 };
  const main = { x: 158, y: 88, w: 706, h: 444, r: 28 };

  // 2. Left Vertical Dock Frosted Glass Effect Layer (Live Backdrop Blur!)
  const dockFx = createEffectLayer(width, height, '2 · بلر الشريط الجانبي (FX)', 'rect');
  dockFx.effects = {
    ...DEFAULT_EFFECTS,
    blur: 22,
    brightness: 88,
    contrast: 106,
    saturate: 128,
    tintColor: '#1f1a17',
    tintAmount: 42,
  };
  dockFx.mask = {
    shape: 'rect',
    x: dock.x,
    y: dock.y,
    width: dock.w,
    height: dock.h,
    borderRadius: dock.r,
    svgPath: SVG_MASK_PRESETS[0].path,
    svgPresetName: SVG_MASK_PRESETS[0].name,
    customMaskCanvas: null,
    feather: 0,
    invertMask: false,
  };

  // 3. Main Dashboard Window Frosted Glass Effect Layer (Live Backdrop Blur!)
  const mainFx = createEffectLayer(width, height, '3 · بلر النافذة الرئيسية (FX)', 'rect');
  mainFx.effects = {
    ...DEFAULT_EFFECTS,
    blur: 24,
    brightness: 84,
    contrast: 108,
    saturate: 126,
    tintColor: '#221c18',
    tintAmount: 44,
  };
  mainFx.mask = {
    shape: 'rect',
    x: main.x,
    y: main.y,
    width: main.w,
    height: main.h,
    borderRadius: main.r,
    svgPath: SVG_MASK_PRESETS[0].path,
    svgPresetName: SVG_MASK_PRESETS[0].name,
    customMaskCanvas: null,
    feather: 0,
    invertMask: false,
  };

  // 4. Glass Shells, Luminous Borders & Left Dock Icons
  const shellLayer = createBlankRasterLayer(width, height, '4 · إطارات ولمعة الزجاج');
  const sCtx = shellLayer.canvas.getContext('2d')!;

  const drawGlassShell = (x: number, y: number, w: number, h: number, r: number) => {
    sCtx.save();
    // Soft ambient float drop shadow behind glass window
    sCtx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    sCtx.shadowBlur = 32;
    sCtx.shadowOffsetY = 14;
    sCtx.beginPath();
    sCtx.roundRect(x, y, w, h, r);
    const bodyGrad = sCtx.createLinearGradient(x, y, x + w, y + h);
    bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    bodyGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
    bodyGrad.addColorStop(1, 'rgba(18, 16, 14, 0.24)');
    sCtx.fillStyle = bodyGrad;
    sCtx.fill();
    sCtx.restore();

    // Crisp specular edge rim
    sCtx.save();
    sCtx.beginPath();
    sCtx.roundRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r);
    const rim = sCtx.createLinearGradient(x, y, x + w, y + h);
    rim.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    rim.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
    rim.addColorStop(1, 'rgba(255, 255, 255, 0.26)');
    sCtx.strokeStyle = rim;
    sCtx.lineWidth = 1.4;
    sCtx.stroke();
    sCtx.restore();
  };

  drawGlassShell(dock.x, dock.y, dock.w, dock.h, dock.r);
  drawGlassShell(main.x, main.y, main.w, main.h, main.r);

  // Left Vertical Dock Icons
  const dockCx = dock.x + dock.w / 2;
  // Active top icon halo
  sCtx.save();
  sCtx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  sCtx.beginPath();
  sCtx.arc(dockCx, dock.y + 42, 16, 0, Math.PI * 2);
  sCtx.fill();
  // 4-square dashboard grid icon
  sCtx.fillStyle = '#FFFFFF';
  const gx = dockCx - 6.5;
  const gy = dock.y + 35.5;
  sCtx.beginPath();
  sCtx.roundRect(gx, gy, 5.5, 5.5, 1.5);
  sCtx.roundRect(gx + 7.5, gy, 5.5, 5.5, 1.5);
  sCtx.roundRect(gx, gy + 7.5, 5.5, 5.5, 1.5);
  sCtx.roundRect(gx + 7.5, gy + 7.5, 5.5, 5.5, 1.5);
  sCtx.fill();

  // Settings gear icon
  const gearY = dock.y + 92;
  sCtx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  sCtx.lineWidth = 2.2;
  sCtx.beginPath();
  sCtx.arc(dockCx, gearY, 5.5, 0, Math.PI * 2);
  sCtx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    sCtx.beginPath();
    sCtx.moveTo(dockCx + Math.cos(a) * 6.5, gearY + Math.sin(a) * 6.5);
    sCtx.lineTo(dockCx + Math.cos(a) * 9, gearY + Math.sin(a) * 9);
    sCtx.stroke();
  }

  // Calendar icon
  const calY = dock.y + 138;
  sCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  sCtx.beginPath();
  sCtx.roundRect(dockCx - 7, calY - 6, 14, 13, 3);
  sCtx.fill();
  sCtx.fillStyle = '#2d2622';
  sCtx.font = '700 8px sans-serif';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('1', dockCx, calY + 1.5);

  // User profile icon
  const usrY = dock.y + 184;
  sCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  sCtx.beginPath();
  sCtx.arc(dockCx, usrY - 4, 4, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.beginPath();
  sCtx.arc(dockCx, usrY + 8, 7.5, Math.PI, Math.PI * 2);
  sCtx.fill();

  // Bottom Theme Toggle Pill (Sun / Moon)
  sCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  sCtx.beginPath();
  sCtx.roundRect(dockCx - 13, dock.y + dock.h - 68, 26, 56, 13);
  sCtx.fill();
  // Sun icon
  const sunY = dock.y + dock.h - 54;
  sCtx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  sCtx.lineWidth = 1.4;
  sCtx.beginPath();
  sCtx.arc(dockCx, sunY, 3.8, 0, Math.PI * 2);
  sCtx.stroke();
  // Active dark circle around moon
  const moonY = dock.y + dock.h - 26;
  sCtx.fillStyle = 'rgba(20, 20, 24, 0.78)';
  sCtx.beginPath();
  sCtx.arc(dockCx, moonY, 10.5, 0, Math.PI * 2);
  sCtx.fill();
  sCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  sCtx.lineWidth = 1.5;
  sCtx.beginPath();
  sCtx.arc(dockCx, moonY, 4.5, 0.4, Math.PI * 1.65);
  sCtx.stroke();
  sCtx.restore();
  shellLayer.originalCanvas = cloneCanvas(shellLayer.canvas);

  // Inner widget card rectangles
  const heroCard = { x: 178, y: 106, w: 428, h: 174, r: 20 };
  const acCard = { x: 178, y: 294, w: 174, h: 218, r: 20 };
  const tvCard = { x: 366, y: 294, w: 240, h: 102, r: 20 };
  const notif1 = { x: 366, y: 426, w: 240, h: 40, r: 12 };
  const notif2 = { x: 366, y: 472, w: 240, h: 40, r: 12 };
  const calCard = { x: 626, y: 152, w: 218, h: 206, r: 20 };
  const actCards = [
    { x: 626, y: 400, w: 66, h: 112, r: 16 },
    { x: 702, y: 400, w: 66, h: 112, r: 16 },
    { x: 778, y: 400, w: 66, h: 112, r: 16 },
  ];

  // 5. Inner Frosted Widget Cards Effect Layer (2nd-level glass blur lift!)
  const cardsMaskCanvas = createCanvas(width, height);
  const cmCtx = cardsMaskCanvas.getContext('2d')!;
  cmCtx.fillStyle = '#ffffff';
  for (const box of [acCard, tvCard, notif1, notif2, calCard, ...actCards]) {
    cmCtx.beginPath();
    cmCtx.roundRect(box.x, box.y, box.w, box.h, box.r);
    cmCtx.fill();
  }
  const innerCardsFx = createEffectLayer(
    width,
    height,
    '5 · بلر البطاقات الداخلية (FX)',
    'custom-selection',
    cardsMaskCanvas
  );
  innerCardsFx.effects = {
    ...DEFAULT_EFFECTS,
    blur: 12,
    brightness: 120,
    contrast: 103,
    saturate: 118,
    tintColor: '#ffffff',
    tintAmount: 10,
  };
  innerCardsFx.mask.feather = 0;

  // 6. Smart Home Frosted UI Cards & Content Layer
  const uiLayer = createBlankRasterLayer(width, height, '6 · محتوى وبطاقات الواجهة');
  const u = uiLayer.canvas.getContext('2d')!;

  const drawGlassCardSurface = (
    box: { x: number; y: number; w: number; h: number; r: number },
    topAlpha = 0.2,
    botAlpha = 0.1
  ) => {
    u.save();
    u.beginPath();
    u.roundRect(box.x, box.y, box.w, box.h, box.r);
    const g = u.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
    g.addColorStop(0, `rgba(255, 255, 255, ${topAlpha})`);
    g.addColorStop(1, `rgba(255, 255, 255, ${botAlpha})`);
    u.fillStyle = g;
    u.fill();
    u.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    u.lineWidth = 1;
    u.stroke();
    u.restore();
  };

  // --- A. Top-Left Room Hero Photo Card + Frosted Music Overlay ---
  u.save();
  u.beginPath();
  u.roundRect(heroCard.x, heroCard.y, heroCard.w, heroCard.h, heroCard.r);
  u.clip();
  // Cozy dark architectural bedroom interior
  const bedBg = u.createLinearGradient(heroCard.x, heroCard.y, heroCard.x + heroCard.w, heroCard.y + heroCard.h);
  bedBg.addColorStop(0, '#3a393d');
  bedBg.addColorStop(0.55, '#25262a');
  bedBg.addColorStop(1, '#16171a');
  u.fillStyle = bedBg;
  u.fillRect(heroCard.x, heroCard.y, heroCard.w, heroCard.h);

  // Tufted fabric headboard panels
  u.fillStyle = '#33353b';
  u.fillRect(heroCard.x + 12, heroCard.y + 34, 290, 96);
  u.strokeStyle = 'rgba(0,0,0,0.4)';
  u.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    u.beginPath();
    u.moveTo(heroCard.x + 12 + i * 72, heroCard.y + 34);
    u.lineTo(heroCard.x + 12 + i * 72, heroCard.y + 130);
    u.stroke();
  }
  // Soft folded bed duvet & pillows
  const duvetGrad = u.createLinearGradient(heroCard.x + 70, heroCard.y + 92, heroCard.x + 390, heroCard.y + 180);
  duvetGrad.addColorStop(0, '#4f5561');
  duvetGrad.addColorStop(0.5, '#3b414c');
  duvetGrad.addColorStop(1, '#262b33');
  u.fillStyle = duvetGrad;
  u.beginPath();
  u.moveTo(heroCard.x, heroCard.y + 135);
  u.quadraticCurveTo(heroCard.x + 150, heroCard.y + 92, heroCard.x + 315, heroCard.y + 112);
  u.quadraticCurveTo(heroCard.x + 380, heroCard.y + 122, heroCard.x + heroCard.w, heroCard.y + 146);
  u.lineTo(heroCard.x + heroCard.w, heroCard.y + heroCard.h);
  u.lineTo(heroCard.x, heroCard.y + heroCard.h);
  u.closePath();
  u.fill();

  // Warm bedside lamp glow on left
  const bedLamp = u.createRadialGradient(heroCard.x + 88, heroCard.y + 96, 4, heroCard.x + 88, heroCard.y + 96, 95);
  bedLamp.addColorStop(0, 'rgba(255, 224, 170, 0.34)');
  bedLamp.addColorStop(1, 'rgba(255, 224, 170, 0)');
  u.fillStyle = bedLamp;
  u.fillRect(heroCard.x, heroCard.y, 200, 174);

  // Top frosted room selector bar
  u.fillStyle = 'rgba(24, 24, 28, 0.56)';
  u.beginPath();
  u.roundRect(heroCard.x + 12, heroCard.y + 10, 324, 24, 12);
  u.fill();
  // Active white room capsule
  u.fillStyle = '#FFFFFF';
  u.beginPath();
  u.roundRect(heroCard.x + 14, heroCard.y + 12, 74, 20, 10);
  u.fill();
  // Room tab labels
  u.direction = 'rtl';
  u.textAlign = 'center';
  u.textBaseline = 'middle';
  u.font = '700 9.5px "Segoe UI", Tahoma, sans-serif';
  u.fillStyle = '#18181B';
  u.fillText('غرفة النوم', heroCard.x + 51, heroCard.y + 22);
  u.fillStyle = 'rgba(255,255,255,0.86)';
  u.font = '500 9.5px "Segoe UI", Tahoma, sans-serif';
  const roomTabs = ['المعيشة', 'المطبخ', 'الحمام', 'المكتب'];
  roomTabs.forEach((lbl, idx) => {
    u.fillText(lbl, heroCard.x + 118 + idx * 62, heroCard.y + 22);
  });
  // Top-right "+" frosted button
  u.fillStyle = 'rgba(255,255,255,0.22)';
  u.beginPath();
  u.roundRect(heroCard.x + 350, heroCard.y + 10, 38, 24, 12);
  u.fill();
  u.fillStyle = '#FFFFFF';
  u.font = '700 13px sans-serif';
  u.fillText('+', heroCard.x + 369, heroCard.y + 22.5);

  // Bottom frosted glass music player bar inside hero card
  const mp = { x: heroCard.x + 12, y: heroCard.y + 118, w: 320, h: 44, r: 13 };
  u.fillStyle = 'rgba(255, 255, 255, 0.22)';
  u.beginPath();
  u.roundRect(mp.x, mp.y, mp.w, mp.h, mp.r);
  u.fill();
  u.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  u.lineWidth = 1;
  u.stroke();
  // Album art thumbnail
  const albGrad = u.createLinearGradient(mp.x + 8, mp.y + 7, mp.x + 38, mp.y + 37);
  albGrad.addColorStop(0, '#38bdf8');
  albGrad.addColorStop(1, '#1e3a8a');
  u.fillStyle = albGrad;
  u.beginPath();
  u.roundRect(mp.x + 8, mp.y + 7, 30, 30, 7);
  u.fill();
  // Track title & progress
  u.direction = 'ltr';
  u.textAlign = 'left';
  u.fillStyle = '#FFFFFF';
  u.font = '700 10px "Segoe UI", sans-serif';
  u.fillText('Ambient Lounge', mp.x + 46, mp.y + 15);
  u.fillStyle = 'rgba(255,255,255,0.75)';
  u.font = '500 8.5px "Segoe UI", sans-serif';
  u.fillText('Lama Studio · Live Mix', mp.x + 46, mp.y + 26);
  // Progress track
  u.fillStyle = 'rgba(255,255,255,0.28)';
  u.beginPath();
  u.roundRect(mp.x + 46, mp.y + 34, 210, 3, 1.5);
  u.fill();
  u.fillStyle = '#FFFFFF';
  u.beginPath();
  u.roundRect(mp.x + 46, mp.y + 34, 72, 3, 1.5);
  u.fill();
  u.beginPath();
  u.arc(mp.x + 118, mp.y + 35.5, 4, 0, Math.PI * 2);
  u.fill();
  u.restore();
  // Hero card thin glass outline
  u.strokeStyle = 'rgba(255,255,255,0.22)';
  u.lineWidth = 1;
  u.beginPath();
  u.roundRect(heroCard.x, heroCard.y, heroCard.w, heroCard.h, heroCard.r);
  u.stroke();

  // --- B. Bottom-Left AC Thermostat Frosted Card ---
  drawGlassCardSurface(acCard, 0.22, 0.11);
  u.save();
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#FFFFFF';
  u.font = '700 12px "Segoe UI", Tahoma, sans-serif';
  u.fillText('المكيف', acCard.x + acCard.w - 14, acCard.y + 22);
  u.fillStyle = 'rgba(255,255,255,0.7)';
  u.font = '500 9.5px "Segoe UI", Tahoma, sans-serif';
  u.fillText('غرفة المعيشة', acCard.x + acCard.w - 14, acCard.y + 37);

  // Power button icon (top-left of AC card)
  u.strokeStyle = 'rgba(255,255,255,0.85)';
  u.lineWidth = 1.5;
  u.beginPath();
  u.arc(acCard.x + 22, acCard.y + 24, 6.5, -Math.PI * 0.28, Math.PI * 1.28);
  u.stroke();
  u.beginPath();
  u.moveTo(acCard.x + 22, acCard.y + 15.5);
  u.lineTo(acCard.x + 22, acCard.y + 22);
  u.stroke();

  // Luminous circular thermostat dial
  const dialCx = acCard.x + acCard.w / 2;
  const dialCy = acCard.y + 108;
  const dialR = 46;
  u.strokeStyle = 'rgba(255,255,255,0.22)';
  u.lineWidth = 6;
  u.lineCap = 'round';
  u.beginPath();
  u.arc(dialCx, dialCy, dialR, Math.PI * 0.78, Math.PI * 2.22);
  u.stroke();

  // Active cool sky-blue arc
  const arcGrad = u.createLinearGradient(dialCx - dialR, dialCy + 20, dialCx + 10, dialCy - dialR);
  arcGrad.addColorStop(0, '#38bdf8');
  arcGrad.addColorStop(1, '#93c5fd');
  u.strokeStyle = arcGrad;
  u.lineWidth = 6;
  u.beginPath();
  u.arc(dialCx, dialCy, dialR, Math.PI * 0.78, Math.PI * 1.18);
  u.stroke();

  // White dial knob
  const knobAng = Math.PI * 1.18;
  u.fillStyle = '#FFFFFF';
  u.beginPath();
  u.arc(dialCx + Math.cos(knobAng) * dialR, dialCy + Math.sin(knobAng) * dialR, 6.5, 0, Math.PI * 2);
  u.fill();

  // Large temperature readout
  u.direction = 'ltr';
  u.textAlign = 'center';
  u.textBaseline = 'middle';
  u.fillStyle = '#FFFFFF';
  u.font = '300 30px "Segoe UI", sans-serif';
  u.fillText('19°', dialCx + 3, dialCy + 2);

  // Min / Max ticks
  u.fillStyle = 'rgba(255,255,255,0.72)';
  u.font = '600 9px monospace';
  u.fillText('16', dialCx - 38, dialCy + 44);
  u.fillText('28', dialCx + 38, dialCy + 44);

  // Minus / Plus glass circles
  const btnY = acCard.y + 166;
  for (const [bx, sym] of [
    [dialCx - 18, '−'],
    [dialCx + 18, '+'],
  ] as [number, string][]) {
    u.fillStyle = 'rgba(255,255,255,0.22)';
    u.beginPath();
    u.arc(bx, btnY, 10.5, 0, Math.PI * 2);
    u.fill();
    u.fillStyle = '#FFFFFF';
    u.font = '700 13px sans-serif';
    u.fillText(sym, bx, btnY + 0.5);
  }

  // Bottom Mode & Timer labels
  u.direction = 'rtl';
  u.fillStyle = 'rgba(255,255,255,0.76)';
  u.font = '500 9px "Segoe UI", Tahoma, sans-serif';
  u.fillText('الوضع', acCard.x + acCard.w - 44, acCard.y + 198);
  u.fillText('المؤقت', acCard.x + 44, acCard.y + 198);
  u.restore();

  // --- C. Smart TV Frosted Card ---
  drawGlassCardSurface(tvCard, 0.2, 0.1);
  u.save();
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#FFFFFF';
  u.font = '700 12px "Segoe UI", Tahoma, sans-serif';
  u.fillText('التلفاز', tvCard.x + tvCard.w - 14, tvCard.y + 22);
  u.fillStyle = 'rgba(255,255,255,0.72)';
  u.font = '500 9.5px "Segoe UI", Tahoma, sans-serif';
  u.fillText('Smart TV · متصل', tvCard.x + tvCard.w - 14, tvCard.y + 37);

  // Power button icon
  u.strokeStyle = 'rgba(255,255,255,0.85)';
  u.lineWidth = 1.5;
  u.beginPath();
  u.arc(tvCard.x + 22, tvCard.y + 24, 6.5, -Math.PI * 0.28, Math.PI * 1.28);
  u.stroke();
  u.beginPath();
  u.moveTo(tvCard.x + 22, tvCard.y + 15.5);
  u.lineTo(tvCard.x + 22, tvCard.y + 22);
  u.stroke();

  // 4 sleek streaming app tiles
  const appTiles = [
    { bg: '#111113', fg: '#ef4444', label: 'N' },
    { bg: '#e11d48', fg: '#ffffff', label: 'TV' },
    { bg: '#2e1065', fg: '#e9d5ff', label: 'HD' },
    { bg: 'rgba(255,255,255,0.18)', fg: '#ffffff', label: '+' },
  ];
  u.direction = 'ltr';
  u.textAlign = 'center';
  u.textBaseline = 'middle';
  appTiles.forEach((tile, i) => {
    const tx = tvCard.x + 18 + i * 42;
    const ty = tvCard.y + 56;
    u.fillStyle = tile.bg;
    u.beginPath();
    u.roundRect(tx, ty, 32, 32, 9);
    u.fill();
    u.strokeStyle = 'rgba(255,255,255,0.18)';
    u.lineWidth = 1;
    u.stroke();
    u.fillStyle = tile.fg;
    u.font = '800 13px "Segoe UI", sans-serif';
    u.fillText(tile.label, tx + 16, ty + 16.5);
  });
  u.restore();

  // --- D. Notifications Stack ---
  u.save();
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#f59e0b';
  u.beginPath();
  u.roundRect(tvCard.x + tvCard.w - 4, 406, 3, 12, 1.5);
  u.fill();
  u.fillStyle = '#FFFFFF';
  u.font = '700 11px "Segoe UI", Tahoma, sans-serif';
  u.fillText('الإشعارات', tvCard.x + tvCard.w - 11, 415);
  u.restore();

  const drawNotifRow = (
    box: { x: number; y: number; w: number; h: number; r: number },
    title: string,
    desc: string,
    badgeBg: string,
    badgeChar: string
  ) => {
    drawGlassCardSurface(box, 0.22, 0.12);
    u.save();
    u.fillStyle = badgeBg;
    u.beginPath();
    u.roundRect(box.x + box.w - 32, box.y + 8, 24, 24, 7);
    u.fill();
    u.fillStyle = '#FFFFFF';
    u.font = '700 11px sans-serif';
    u.textAlign = 'center';
    u.textBaseline = 'middle';
    u.fillText(badgeChar, box.x + box.w - 20, box.y + 20.5);

    u.direction = 'rtl';
    u.textAlign = 'right';
    u.textBaseline = 'top';
    u.fillStyle = '#FFFFFF';
    u.font = '700 9.5px "Segoe UI", Tahoma, sans-serif';
    u.fillText(title, box.x + box.w - 40, box.y + 8);
    u.fillStyle = 'rgba(255,255,255,0.72)';
    u.font = '500 8.5px "Segoe UI", Tahoma, sans-serif';
    u.fillText(desc, box.x + box.w - 40, box.y + 22);
    u.restore();
  };

  drawNotifRow(notif1, 'مؤشر اللياقة', 'تبقى ١٣٠٠ خطوة لإكمال هدف اليوم', '#16a34a', '✓');
  drawNotifRow(notif2, 'المنزل الذكي', 'تم تفعيل وضع الإضاءة المسائية الهادئة', '#475569', '⌂');

  // --- E. Right Column: Profile Row ---
  u.save();
  // Avatar circle
  const avGrad = u.createLinearGradient(812, 104, 844, 136);
  avGrad.addColorStop(0, '#f5d0a9');
  avGrad.addColorStop(1, '#9a6b48');
  u.fillStyle = avGrad;
  u.beginPath();
  u.arc(826, 122, 16, 0, Math.PI * 2);
  u.fill();
  u.strokeStyle = 'rgba(255,255,255,0.65)';
  u.lineWidth = 1.5;
  u.stroke();
  u.fillStyle = '#FFFFFF';
  u.font = '700 12px "Segoe UI", Tahoma, sans-serif';
  u.textAlign = 'center';
  u.textBaseline = 'middle';
  u.fillText('س', 826, 123);

  // User name
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#FFFFFF';
  u.font = '700 12px "Segoe UI", Tahoma, sans-serif';
  u.fillText('سارة ⌄', 802, 123);

  // Options "..." glass circle
  u.fillStyle = 'rgba(255,255,255,0.22)';
  u.beginPath();
  u.arc(640, 122, 12, 0, Math.PI * 2);
  u.fill();
  u.fillStyle = '#FFFFFF';
  u.font = '700 12px sans-serif';
  u.textAlign = 'center';
  u.fillText('···', 640, 122.5);
  u.restore();

  // --- F. Right Column: Calendar Frosted Card ---
  drawGlassCardSurface(calCard, 0.22, 0.11);
  u.save();
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#FFFFFF';
  u.font = '700 11.5px "Segoe UI", Tahoma, sans-serif';
  u.fillText('أكتوبر 2026', calCard.x + calCard.w - 14, calCard.y + 22);

  // Nav arrows
  for (const [ax, ch] of [
    [calCard.x + 22, '‹'],
    [calCard.x + 42, '›'],
  ] as [number, string][]) {
    u.strokeStyle = 'rgba(255,255,255,0.45)';
    u.lineWidth = 1;
    u.beginPath();
    u.arc(ax, calCard.y + 19, 7.5, 0, Math.PI * 2);
    u.stroke();
    u.fillStyle = '#FFFFFF';
    u.textAlign = 'center';
    u.textBaseline = 'middle';
    u.font = '600 10px sans-serif';
    u.fillText(ch, ax, calCard.y + 19);
  }

  // Weekdays & calendar numbers
  const daysHdr = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const calRows = [
    ['29', '30', '1', '2', '3', '4', '5'],
    ['6', '7', '8', '9', '10', '11', '12'],
    ['13', '14', '15', '16', '17', '18', '19'],
    ['20', '21', '22', '23', '24', '25', '26'],
    ['27', '28', '29', '30', '31', '1', '2'],
  ];
  const colStep = (calCard.w - 26) / 7;
  const startX = calCard.x + 13 + colStep / 2;

  u.direction = 'ltr';
  u.textAlign = 'center';
  u.textBaseline = 'middle';
  u.font = '600 8.5px "Segoe UI", sans-serif';
  u.fillStyle = 'rgba(255,255,255,0.6)';
  daysHdr.forEach((d, c) => {
    u.fillText(d, startX + c * colStep, calCard.y + 44);
  });

  // Green range bar for days 13..18 (row 2, col 0..5)
  u.fillStyle = 'rgba(34, 197, 94, 0.34)';
  u.beginPath();
  u.roundRect(startX - 11, calCard.y + 114 - 10, colStep * 5 + 22, 20, 10);
  u.fill();

  calRows.forEach((row, rIdx) => {
    const ry = calCard.y + 66 + rIdx * 24;
    row.forEach((val, cIdx) => {
      const rx = startX + cIdx * colStep;
      // Blue highlight on day 10
      if (rIdx === 1 && cIdx === 4) {
        u.fillStyle = '#3b82f6';
        u.beginPath();
        u.arc(rx, ry, 10, 0, Math.PI * 2);
        u.fill();
      }
      // Green endpoints on 13 & 18
      if (rIdx === 2 && (cIdx === 0 || cIdx === 5)) {
        u.fillStyle = '#22c55e';
        u.beginPath();
        u.arc(rx, ry, 10, 0, Math.PI * 2);
        u.fill();
      }
      // Coral red highlight on 29
      if (rIdx === 4 && cIdx === 2) {
        u.fillStyle = '#ef4444';
        u.beginPath();
        u.arc(rx, ry, 10, 0, Math.PI * 2);
        u.fill();
      }
      const muted = (rIdx === 0 && cIdx < 2) || (rIdx === 4 && cIdx > 4);
      u.fillStyle = muted ? 'rgba(255,255,255,0.42)' : '#FFFFFF';
      u.font = '600 9.5px "Segoe UI", sans-serif';
      u.fillText(val, rx, ry + 0.5);
    });
  });
  u.restore();

  // --- G. Right Column: Activity Title + 3 Mini Frosted Cards ---
  u.save();
  u.direction = 'rtl';
  u.textAlign = 'right';
  u.fillStyle = '#22c55e';
  u.beginPath();
  u.roundRect(calCard.x + calCard.w - 4, 376, 3, 12, 1.5);
  u.fill();
  u.fillStyle = '#FFFFFF';
  u.font = '700 11px "Segoe UI", Tahoma, sans-serif';
  u.fillText('النشاط', calCard.x + calCard.w - 11, 385);
  u.restore();

  actCards.forEach((card) => drawGlassCardSurface(card, 0.22, 0.1));

  // Mini Card 1: Steps circular ring
  {
    const c = actCards[0];
    const cx = c.x + c.w / 2;
    const cy = c.y + 44;
    u.save();
    u.strokeStyle = 'rgba(255,255,255,0.18)';
    u.lineWidth = 5;
    u.beginPath();
    u.arc(cx, cy, 20, 0, Math.PI * 2);
    u.stroke();
    u.strokeStyle = '#3b82f6';
    u.lineCap = 'round';
    u.beginPath();
    u.arc(cx, cy, 20, -Math.PI * 0.5, Math.PI * 1.12);
    u.stroke();
    u.fillStyle = '#FFFFFF';
    u.font = '700 9.5px monospace';
    u.textAlign = 'center';
    u.textBaseline = 'middle';
    u.fillText('8,653', cx, cy + 0.5);
    u.direction = 'rtl';
    u.fillStyle = 'rgba(255,255,255,0.82)';
    u.font = '600 9px "Segoe UI", Tahoma, sans-serif';
    u.fillText('الخطوات', cx, c.y + 92);
    u.restore();
  }

  // Mini Card 2: Sleep bar graph
  {
    const c = actCards[1];
    const cx = c.x + c.w / 2;
    u.save();
    u.fillStyle = '#FFFFFF';
    u.font = '700 9.5px "Segoe UI", Tahoma, sans-serif';
    u.textAlign = 'center';
    u.fillText('8 ساعات', cx, c.y + 20);
    const bars = [12, 22, 16, 28, 19, 25, 14, 21];
    bars.forEach((bh, idx) => {
      u.fillStyle = idx % 2 === 0 ? '#60a5fa' : '#3b82f6';
      u.beginPath();
      u.roundRect(c.x + 11 + idx * 5.6, c.y + 66 - bh, 3.6, bh, 1.8);
      u.fill();
    });
    u.direction = 'rtl';
    u.fillStyle = 'rgba(255,255,255,0.82)';
    u.font = '600 9px "Segoe UI", Tahoma, sans-serif';
    u.fillText('النوم', cx, c.y + 92);
    u.restore();
  }

  // Mini Card 3: Heart Rate ECG pulse
  {
    const c = actCards[2];
    const cx = c.x + c.w / 2;
    u.save();
    u.fillStyle = '#FFFFFF';
    u.font = '700 9px monospace';
    u.textAlign = 'center';
    u.fillText('104 bpm', cx, c.y + 20);
    u.strokeStyle = '#ef4444';
    u.lineWidth = 1.8;
    u.lineJoin = 'round';
    u.beginPath();
    u.moveTo(c.x + 8, c.y + 52);
    u.lineTo(c.x + 19, c.y + 52);
    u.lineTo(c.x + 24, c.y + 40);
    u.lineTo(c.x + 30, c.y + 64);
    u.lineTo(c.x + 36, c.y + 34);
    u.lineTo(c.x + 42, c.y + 58);
    u.lineTo(c.x + 48, c.y + 52);
    u.lineTo(c.x + 58, c.y + 52);
    u.stroke();
    u.direction = 'rtl';
    u.fillStyle = 'rgba(255,255,255,0.82)';
    u.font = '600 9px "Segoe UI", Tahoma, sans-serif';
    u.fillText('النبض', cx, c.y + 92);
    u.restore();
  }

  uiLayer.originalCanvas = cloneCanvas(uiLayer.canvas);

  return {
    id: nextId('page'),
    name: 'نوافذ بلر زجاجية',
    width,
    height,
    // Top-to-bottom UI order so users can inspect & toggle every glass blur step!
    layers: [uiLayer, innerCardsFx, shellLayer, mainFx, dockFx, bgLayer],
    activeLayerId: mainFx.id,
  };
}

/**
 * Generates the initial 4-Page Showcase Document:
 * - Page 1: Arabic 3D Floating Glass Cards on White Background
 * - Page 2: Supercharged 5-Layer Neon Card (Code Style Engine)
 * - Page 3: Smoked Frosted Glass Folder on White Background
 * - Page 4: Blurred Background + Frosted Glass Blur Windows Dashboard
 */
export function createStarterPages(width = 960, height = 620): EditorPage[] {
  return [
    createArabic3DCardsPage(width, height),
    createSuperchargedNeonPage(width, height),
    createSmokedGlassFolderPage(width, height),
    createGlassBlurWindowsPage(width, height),
  ];
}

export function createStarterPage(width = 960, height = 620): EditorPage {
  return createArabic3DCardsPage(width, height);
}
