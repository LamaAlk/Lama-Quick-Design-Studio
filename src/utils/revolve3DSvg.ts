// 3D Revolve (Lathe) SVG Engine
// Draw half of a 2D silhouette profile along the central axis -> Revolve 360° around itself -> True crisp 3D SVG!
// Supports UV-mapped Procedural Vector Textures (Wood/Marble/Metal/Stone) + Specular Lighting + Standalone HTML Export.

import {
  DEFAULT_PROCEDURAL_TEXTURE_CONFIG,
  ProceduralVectorTextureConfig,
  mixHexColors,
  sampleProceduralTextureColor,
} from './proceduralVectorTextures';

export interface ProfilePoint2D {
  /** Normalized radial distance from the vertical central axis [0..1] */
  r: number;
  /** Normalized vertical coordinate [0 = top .. 1 = bottom] */
  y: number;
}

export interface Revolve3DSettings {
  revolveAngle: number; // 30..360 deg (default 360)
  radialSegments: number; // 12..44 (default 28)
  profileSubdivisions: number; // 1..4 Catmull-Rom subdivisions per segment
  smoothProfile: boolean;
  rotX: number; // pitch (-75..75 deg)
  rotY: number; // yaw (-180..180 deg)
  rotZ: number; // roll (-45..45 deg)
  lightAzimuth: number; // -180..180 deg
  lightElevation: number; // -60..85 deg
  specular: number; // 0..100
  ambient: number; // 10..70
  rimLight: number; // 0..100
  showWireframe: boolean;
  showShadow: boolean;
  showTextureLines: boolean;
  useProceduralTexture: boolean;
  solidColor: string;
}

export const DEFAULT_REVOLVE_3D_SETTINGS: Revolve3DSettings = {
  revolveAngle: 360,
  radialSegments: 28,
  profileSubdivisions: 3,
  smoothProfile: true,
  rotX: 22,
  rotY: -28,
  rotZ: 0,
  lightAzimuth: -38,
  lightElevation: 42,
  specular: 58,
  ambient: 26,
  rimLight: 45,
  showWireframe: false,
  showShadow: true,
  showTextureLines: true,
  useProceduralTexture: true,
  solidColor: '#8B5A2B',
};

export interface RevolveProfilePreset {
  id: string;
  arName: string;
  enName: string;
  points: ProfilePoint2D[];
}

export const REVOLVE_PROFILE_PRESETS: RevolveProfilePreset[] = [
  {
    // Exact wooden pot with lid silhouette from the user's Illustrator 3D tutorial screenshot!
    id: 'pot-lid',
    arName: 'قدر بغطاء',
    enName: 'Pot & Lid',
    points: [
      { r: 0.0, y: 0.08 },
      { r: 0.11, y: 0.09 },
      { r: 0.11, y: 0.15 },
      { r: 0.06, y: 0.18 },
      { r: 0.44, y: 0.25 },
      { r: 0.56, y: 0.30 },
      { r: 0.48, y: 0.33 },
      { r: 0.50, y: 0.36 },
      { r: 0.66, y: 0.44 },
      { r: 0.72, y: 0.62 },
      { r: 0.64, y: 0.80 },
      { r: 0.44, y: 0.90 },
      { r: 0.0, y: 0.92 },
    ],
  },
  {
    id: 'vase',
    arName: 'مزهرية',
    enName: 'Vase',
    points: [
      { r: 0.28, y: 0.08 },
      { r: 0.22, y: 0.14 },
      { r: 0.18, y: 0.26 },
      { r: 0.42, y: 0.44 },
      { r: 0.56, y: 0.62 },
      { r: 0.48, y: 0.80 },
      { r: 0.30, y: 0.91 },
      { r: 0.0, y: 0.92 },
    ],
  },
  {
    id: 'cup',
    arName: 'كوب قهوة',
    enName: 'Cup',
    points: [
      { r: 0.42, y: 0.16 },
      { r: 0.46, y: 0.18 },
      { r: 0.44, y: 0.55 },
      { r: 0.36, y: 0.84 },
      { r: 0.28, y: 0.90 },
      { r: 0.0, y: 0.90 },
    ],
  },
  {
    id: 'goblet',
    arName: 'كأس فاخر',
    enName: 'Goblet',
    points: [
      { r: 0.42, y: 0.08 },
      { r: 0.46, y: 0.24 },
      { r: 0.38, y: 0.42 },
      { r: 0.14, y: 0.52 },
      { r: 0.08, y: 0.62 },
      { r: 0.08, y: 0.80 },
      { r: 0.36, y: 0.89 },
      { r: 0.36, y: 0.93 },
      { r: 0.0, y: 0.93 },
    ],
  },
  {
    id: 'bottle',
    arName: 'قارورة',
    enName: 'Bottle',
    points: [
      { r: 0.14, y: 0.07 },
      { r: 0.16, y: 0.11 },
      { r: 0.13, y: 0.14 },
      { r: 0.14, y: 0.32 },
      { r: 0.38, y: 0.44 },
      { r: 0.42, y: 0.86 },
      { r: 0.36, y: 0.92 },
      { r: 0.0, y: 0.92 },
    ],
  },
  {
    id: 'chess',
    arName: 'قطعة شطرنج',
    enName: 'Chess Pawn',
    points: [
      { r: 0.0, y: 0.08 },
      { r: 0.18, y: 0.12 },
      { r: 0.22, y: 0.22 },
      { r: 0.12, y: 0.30 },
      { r: 0.24, y: 0.35 },
      { r: 0.14, y: 0.40 },
      { r: 0.20, y: 0.68 },
      { r: 0.38, y: 0.82 },
      { r: 0.44, y: 0.91 },
      { r: 0.0, y: 0.92 },
    ],
  },
  {
    id: 'lamp',
    arName: 'مصباح',
    enName: 'Lamp',
    points: [
      { r: 0.22, y: 0.10 },
      { r: 0.54, y: 0.44 },
      { r: 0.46, y: 0.46 },
      { r: 0.10, y: 0.48 },
      { r: 0.10, y: 0.72 },
      { r: 0.34, y: 0.86 },
      { r: 0.38, y: 0.92 },
      { r: 0.0, y: 0.92 },
    ],
  },
];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around Y (yaw)
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = p.x * cosY + p.z * sinY;
  const y1 = p.y;
  const z1 = -p.x * sinY + p.z * cosY;

  // Rotate around X (pitch)
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const x2 = x1;
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  // Rotate around Z (roll)
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  return {
    x: x2 * cosZ - y2 * sinZ,
    y: x2 * sinZ + y2 * cosZ,
    z: z2,
  };
}

function subdivideProfile(points: ProfilePoint2D[], subs: number, smooth: boolean): ProfilePoint2D[] {
  if (points.length < 2) return points;
  if (!smooth || subs <= 1) return points;
  const out: ProfilePoint2D[] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    for (let s = 0; s < subs; s++) {
      const t = s / subs;
      const t2 = t * t;
      const t3 = t2 * t;
      const r =
        0.5 *
        (2 * p1.r +
          (-p0.r + p2.r) * t +
          (2 * p0.r - 5 * p1.r + 4 * p2.r - p3.r) * t2 +
          (-p0.r + 3 * p1.r - 3 * p2.r + p3.r) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ r: Math.max(0, r), y });
    }
  }
  out.push(points[n - 1]);
  return out;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0';
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const v = parseInt(full, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function toHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return '#' + [c(r), c(g), c(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export interface Revolve3DSvgResult {
  svgMarkup: string;
  polygonCount: number;
  kbSize: string;
}

/**
 * Generates a pure, self-contained 3D SVG by revolving the user's 2D half-profile around the Y-axis.
 * Uses painter's-algorithm Z-sorted polygons + Blinn-Phong lighting + UV-mapped Procedural Vector Textures!
 */
export function generateRevolve3DSvg(
  rawProfile: ProfilePoint2D[],
  settings: Revolve3DSettings,
  textureConfig: ProceduralVectorTextureConfig = DEFAULT_PROCEDURAL_TEXTURE_CONFIG,
  viewSize = 480
): Revolve3DSvgResult {
  const profile = subdivideProfile(
    rawProfile.length >= 2 ? rawProfile : REVOLVE_PROFILE_PRESETS[0].points,
    settings.profileSubdivisions,
    settings.smoothProfile
  );

  const rings = profile.length;
  const segs = Math.max(10, Math.min(48, Math.round(settings.radialSegments)));
  const maxTheta = (Math.max(30, Math.min(360, settings.revolveAngle)) * Math.PI) / 180;
  const isFullCircle = settings.revolveAngle >= 359;

  const rx = (settings.rotX * Math.PI) / 180;
  const ry = (settings.rotY * Math.PI) / 180;
  const rz = (settings.rotZ * Math.PI) / 180;

  // Light direction in camera space
  const laz = (settings.lightAzimuth * Math.PI) / 180;
  const lel = (settings.lightElevation * Math.PI) / 180;
  const lightDir = normalize3({
    x: Math.cos(lel) * Math.sin(laz),
    y: -Math.sin(lel),
    z: Math.cos(lel) * Math.cos(laz),
  });
  const viewDir: Vec3 = { x: 0, y: 0, z: 1 };
  const halfVec = normalize3({
    x: lightDir.x + viewDir.x,
    y: lightDir.y + viewDir.y,
    z: lightDir.z + viewDir.z,
  });

  // Compute profile vertical center so object rotates around its geometric center
  let minY = Infinity;
  let maxY = -Infinity;
  let maxR = 0.1;
  for (const pt of profile) {
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (pt.r > maxR) maxR = pt.r;
  }
  const midY = (minY + maxY) / 2;
  const spanY = Math.max(0.2, maxY - minY);
  const scaleNorm = 1 / Math.max(spanY, maxR * 2.05);

  // Build 3D vertex grid [ring][seg]
  const verts3D: Vec3[][] = [];
  const proj2D: { x: number; y: number; z: number }[][] = [];
  const camDist = 3.2;
  const focal = viewSize * 1.18;
  const cx = viewSize / 2;
  const cy = viewSize / 2;

  for (let i = 0; i < rings; i++) {
    verts3D[i] = [];
    proj2D[i] = [];
    const r = Math.max(0, profile[i].r) * scaleNorm;
    const y = (profile[i].y - midY) * scaleNorm;

    for (let j = 0; j <= segs; j++) {
      const theta = (j / segs) * maxTheta;
      const pLocal: Vec3 = {
        x: r * Math.cos(theta),
        y,
        z: r * Math.sin(theta),
      };
      const pRot = rotatePoint(pLocal, rx, ry, rz);
      verts3D[i][j] = pRot;

      const persp = focal / Math.max(0.6, camDist - pRot.z);
      proj2D[i][j] = {
        x: cx + pRot.x * persp,
        y: cy + pRot.y * persp,
        z: pRot.z,
      };
    }
  }

  interface RenderFace {
    z: number;
    pointsAttr: string;
    fill: string;
    stroke: string;
    strokeWidth: number;
    grainLine?: string;
    grainColor?: string;
  }

  const faces: RenderFace[] = [];
  const amb = Math.max(0.08, Math.min(0.75, settings.ambient / 100));
  const specWeight = (settings.specular / 100) * 0.72;
  const rimWeight = (settings.rimLight / 100) * 0.35;

  for (let i = 0; i < rings - 1; i++) {
    const vCoord = (i + 0.5) / Math.max(1, rings - 1);
    for (let j = 0; j < segs; j++) {
      const uCoord = (j + 0.5) / segs;

      const v00 = verts3D[i][j];
      const v10 = verts3D[i][j + 1];
      const v11 = verts3D[i + 1][j + 1];
      const v01 = verts3D[i + 1][j];

      const p00 = proj2D[i][j];
      const p10 = proj2D[i][j + 1];
      const p11 = proj2D[i + 1][j + 1];
      const p01 = proj2D[i + 1][j];

      // Degenerate pole check (r === 0 on both endpoints)
      const edgeA = sub3(v10, v00);
      const edgeB = sub3(v01, v00);
      let normal = cross3(edgeB, edgeA);
      const nLen = Math.hypot(normal.x, normal.y, normal.z);
      if (nLen < 1e-6) {
        const edgeC = sub3(v11, v10);
        normal = cross3(edgeC, sub3(v01, v11));
      }
      const nUnit = normalize3(normal);

      // Determine front vs back face relative to camera view direction (+Z)
      const facing = nUnit.z;
      if (isFullCircle && facing < -0.14) {
        // Cull interior hidden backfaces on closed 360° shapes for tiny SVG size!
        continue;
      }

      // Flip normal if rendering inside of an open/cutaway revolve (< 360°)
      const shadeNormal =
        facing >= 0 ? nUnit : { x: -nUnit.x, y: -nUnit.y, z: -nUnit.z };
      const isInterior = facing < 0;

      // Sample base albedo from Procedural Vector Texture (or solid color)
      const baseHex = settings.useProceduralTexture
        ? sampleProceduralTextureColor(uCoord * 2, vCoord * 1.4, textureConfig)
        : settings.solidColor;
      const [br, bg, bb] = parseHex(baseHex);

      // Diffuse Lambert + Soft Wrap Lighting + Specular + Rim
      const ndl = Math.max(0, dot3(shadeNormal, lightDir));
      const wrapDiffuse = Math.max(0, (dot3(shadeNormal, lightDir) + 0.35) / 1.35);
      const ndh = Math.max(0, dot3(shadeNormal, halfVec));
      const spec = Math.pow(ndh, 22) * specWeight * (isInterior ? 0.25 : 1);
      const rim = Math.pow(1 - Math.abs(shadeNormal.z), 3.0) * rimWeight * (isInterior ? 0.2 : 1);

      // Subtle vertical ambient occlusion near crevices/base
      const ao = isInterior ? 0.62 : 0.88 + 0.12 * (1 - vCoord * 0.45);
      const diffuseFactor = (amb + (1 - amb) * (ndl * 0.72 + wrapDiffuse * 0.28)) * ao;

      const rOut = br * diffuseFactor + 255 * spec + 235 * rim * 0.45;
      const gOut = bg * diffuseFactor + 252 * spec + 225 * rim * 0.42;
      const bOut = bb * diffuseFactor + 245 * spec + 215 * rim * 0.38;
      const shadedHex = toHex(rOut, gOut, bOut);

      const avgZ = (v00.z + v10.z + v11.z + v01.z) * 0.25;
      const pts = `${fmt(p00.x)},${fmt(p00.y)} ${fmt(p10.x)},${fmt(p10.y)} ${fmt(p11.x)},${fmt(p11.y)} ${fmt(p01.x)},${fmt(p01.y)}`;

      // Optional Procedural Vector Lines Layer (wood fiber crease running across front-facing quads!)
      let grainLine: string | undefined;
      let grainColor: string | undefined;
      if (
        settings.useProceduralTexture &&
        settings.showTextureLines &&
        textureConfig.showLines &&
        !isInterior &&
        (i + j) % 2 === 0 &&
        i % 2 === 0
      ) {
        const mx0 = (p00.x + p01.x) * 0.5;
        const my0 = (p00.y + p01.y) * 0.5;
        const mx1 = (p10.x + p11.x) * 0.5;
        const my1 = (p10.y + p11.y) * 0.5;
        grainLine = `M ${fmt(mx0)} ${fmt(my0)} L ${fmt(mx1)} ${fmt(my1)}`;
        grainColor = mixHexColors(shadedHex, textureConfig.darkColor, 0.38);
      }

      faces.push({
        z: avgZ,
        pointsAttr: pts,
        fill: shadedHex,
        stroke: settings.showWireframe ? 'rgba(255,255,255,0.45)' : shadedHex,
        strokeWidth: settings.showWireframe ? 0.9 : 0.75,
        grainLine,
        grainColor,
      });
    }
  }

  // Painter's Algorithm: draw farthest Z first, closest Z last
  faces.sort((a, b) => a.z - b.z);

  // Compute bottom screen coordinate for contact shadow ellipse
  let maxScreenY = cy + viewSize * 0.24;
  let maxScreenHalfW = viewSize * 0.22;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= segs; j++) {
      const p = proj2D[i][j];
      if (p.y > maxScreenY) maxScreenY = p.y;
      const dx = Math.abs(p.x - cx);
      if (dx > maxScreenHalfW) maxScreenHalfW = dx;
    }
  }

  const shadowEl = settings.showShadow
    ? `  <ellipse cx="${fmt(cx)}" cy="${fmt(Math.min(viewSize - 22, maxScreenY + 8))}" rx="${fmt(maxScreenHalfW * 0.88)}" ry="${fmt(Math.max(14, maxScreenHalfW * 0.2))}" fill="url(#revolveGroundShadow)" />`
    : '';

  const polyLines = faces
    .map(
      (f) =>
        `    <polygon points="${f.pointsAttr}" fill="${f.fill}" stroke="${f.stroke}" stroke-width="${f.strokeWidth}" stroke-linejoin="round" />`
    )
    .join('\n');

  const fiberLines = faces
    .filter((f) => f.grainLine && f.grainColor)
    .map(
      (f) =>
        `    <path d="${f.grainLine}" fill="none" stroke="${f.grainColor}" stroke-width="0.9" stroke-opacity="0.45" />`
    )
    .join('\n');

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${viewSize}" height="${viewSize}">`,
    `  <defs>`,
    `    <radialGradient id="revolveGroundShadow" cx="50%" cy="50%" r="50%">`,
    `      <stop offset="0%" stop-color="#000000" stop-opacity="0.38" />`,
    `      <stop offset="65%" stop-color="#000000" stop-opacity="0.14" />`,
    `      <stop offset="100%" stop-color="#000000" stop-opacity="0" />`,
    `    </radialGradient>`,
    `  </defs>`,
    shadowEl,
    `  <g id="revolve-3d-polygons">`,
    polyLines,
    `  </g>`,
    fiberLines ? `  <g id="revolve-3d-lines">\n${fiberLines}\n  </g>` : '',
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');

  const kbSize = (new TextEncoder().encode(svgMarkup).length / 1024).toFixed(1);

  return {
    svgMarkup,
    polygonCount: faces.length,
    kbSize,
  };
}

/**
 * Wraps any SVG (3D Revolve SVG, Procedural Vector Texture SVG, or Full Design SVG)
 * into a clean, self-contained, production-ready HTML5 file!
 */
export function buildReadyHtmlCode(
  svgOrBodyMarkup: string,
  title: string,
  options: {
    background: 'dark' | 'light' | 'transparent';
    interactiveTilt: boolean;
    responsiveCenter: boolean;
  }
): string {
  const bgCss =
    options.background === 'dark'
      ? '#0b0b0c'
      : options.background === 'light'
      ? '#f5f5f4'
      : 'transparent';
  const textColor = options.background === 'light' ? '#18181b' : '#f4f4f5';

  const tiltScript = options.interactiveTilt
    ? `
  <script>
    const stage = document.getElementById('lama-stage');
    if (stage) {
      window.addEventListener('pointermove', (e) => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        stage.style.transform = 'perspective(900px) rotateY(' + (nx * 14).toFixed(1) + 'deg) rotateX(' + (-ny * 12).toFixed(1) + 'deg)';
      });
      window.addEventListener('pointerleave', () => {
        stage.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
      });
    }
  </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: ${bgCss};
      color: ${textColor};
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .canvas-wrap {
      width: 100%;
      min-height: 100vh;
      display: ${options.responsiveCenter ? 'flex' : 'block'};
      align-items: center;
      justify-content: center;
      padding: 24px;
      overflow: hidden;
    }
    #lama-stage {
      max-width: min(92vw, 760px);
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 180ms ease-out;
      will-change: transform;
    }
    #lama-stage svg, #lama-stage img {
      width: 100%;
      height: auto;
      display: block;
      filter: drop-shadow(0 24px 40px rgba(0, 0, 0, 0.25));
    }
  </style>
</head>
<body>
  <main class="canvas-wrap">
    <div id="lama-stage">
${svgOrBodyMarkup
  .split('\n')
  .map((line) => '      ' + line)
  .join('\n')}
    </div>
  </main>${tiltScript}
</body>
</html>`;
}
