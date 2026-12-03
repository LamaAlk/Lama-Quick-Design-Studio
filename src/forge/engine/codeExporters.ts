import {
  MaterialVariation,
  MotifConfig,
  ShaderLightingConfig,
  StrapConfig,
} from '../types/studio';

export function generateThreeJSPBRCode(
  variation: MaterialVariation,
  motif: MotifConfig,
  lighting: ShaderLightingConfig,
): string {
  const azRad = ((lighting.keyAzimuth * Math.PI) / 180).toFixed(3);
  const elRad = ((lighting.keyElevation * Math.PI) / 180).toFixed(3);
  const effectiveRough = Math.min(1, Math.max(0.05, variation.roughnessBase * lighting.roughnessScale)).toFixed(2);
  const effectiveMetal = Math.min(1, Math.max(0, variation.metalnessBase + lighting.metalnessOffset)).toFixed(2);

  return `// TactileForge — Three.js PBR Material & Studio Lighting Setup
// Material: ${variation.name} (${variation.category}) | Seed: ${variation.seed}
// Motif Overlay: ${motif.enabled ? `${motif.preset} (${motif.blendMode})` : 'Disabled'}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createPBRStudioMaterial(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  maps: {
    albedoUrl: string;
    normalUrl: string;
    displacementUrl: string;
    roughnessUrl: string;
    aoUrl: string;
  },
) {
  // 1. Studio HDR IBL Reflection Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = ${lighting.exposure.toFixed(2)};

  // 2. Calibrated 3-Point Studio Lighting Rig
  const az = ${azRad};
  const el = ${elRad};
  const radius = 7.0;

  const keyLight = new THREE.DirectionalLight('${lighting.keyColor}', ${lighting.keyIntensity.toFixed(2)});
  keyLight.position.set(
    Math.cos(el) * Math.sin(az) * radius,
    Math.sin(el) * radius,
    Math.cos(el) * Math.cos(az) * radius,
  );
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.HemisphereLight('#c8dcff', '#2a241e', ${lighting.fillIntensity.toFixed(2)});
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#dfe9ff', ${lighting.rimIntensity.toFixed(2)});
  rimLight.position.set(-4.5, 4.2, -5.0);
  scene.add(rimLight);

  // 3. Load 4K PBR Texture Maps
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const configureTex = (tex: THREE.Texture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  };

  const map = configureTex(loader.load(maps.albedoUrl), true);
  const normalMap = configureTex(loader.load(maps.normalUrl), false);
  const displacementMap = configureTex(loader.load(maps.displacementUrl), false);
  const roughnessMap = configureTex(loader.load(maps.roughnessUrl), false);
  const aoMap = configureTex(loader.load(maps.aoUrl), false);

  // 4. MeshPhysicalMaterial with Calibrated Shader Response
  const material = new THREE.MeshPhysicalMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(${lighting.normalStrength.toFixed(2)}, ${lighting.normalStrength.toFixed(2)}),
    displacementMap,
    displacementScale: ${lighting.displacementScale.toFixed(3)},
    displacementBias: ${(-lighting.displacementScale * 0.5).toFixed(3)},
    roughnessMap,
    roughness: ${effectiveRough},
    metalness: ${effectiveMetal},
    aoMap,
    aoMapIntensity: 0.9,
    envMapIntensity: ${lighting.envIntensity.toFixed(2)},
    clearcoat: ${lighting.clearcoat.toFixed(2)},
    clearcoatRoughness: 0.22,
    sheen: ${lighting.sheen.toFixed(2)},
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('${variation.accentColor}'),
    anisotropy: ${lighting.anisotropy.toFixed(2)},
    anisotropyRotation: ${((variation.fiberAngle * Math.PI) / 180).toFixed(3)},
  });

  return material;
}
`;
}

export function generateGLSLShaderCode(
  variation: MaterialVariation,
  lighting: ShaderLightingConfig,
): string {
  const effectiveRough = Math.min(1, Math.max(0.05, variation.roughnessBase * lighting.roughnessScale)).toFixed(3);
  const effectiveMetal = Math.min(1, Math.max(0, variation.metalnessBase + lighting.metalnessOffset)).toFixed(3);

  return `// TactileForge — Custom GLSL PBR Displacement & Sheen Shader
// Material: ${variation.name} | Exposure: ${lighting.exposure.toFixed(2)}

// ==================== VERTEX SHADER ====================
uniform sampler2D uDisplacementMap;
uniform float uDisplacementScale;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

void main() {
  vUv = uv;
  float height = texture2D(uDisplacementMap, uv).r - 0.5;
  vec3 displaced = position + normal * (height * uDisplacementScale);

  vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = worldPosition.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}

// ==================== FRAGMENT SHADER ====================
precision highp float;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uRoughnessMap;
uniform sampler2D uAoMap;

uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uKeyIntensity;
uniform float uNormalStrength;
uniform float uRoughnessMul;
uniform float uMetalness;
uniform float uSheen;
uniform float uClearcoat;
uniform float uExposure;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;

const float PI = 3.14159265359;

float D_GGX(float NdotH, float alpha) {
  float a2 = alpha * alpha;
  float d = (NdotH * NdotH) * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 1e-5);
}

vec3 F_Schlick(float cosTheta, vec3 F0) {
  return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

void main() {
  vec3 albedo = pow(texture2D(uAlbedoMap, vUv).rgb, vec3(2.2));
  float rough = clamp(texture2D(uRoughnessMap, vUv).r * ${effectiveRough} * uRoughnessMul, 0.05, 1.0);
  float ao = texture2D(uAoMap, vUv).r;

  // Perturb normal via tangent-space normal sample
  vec3 mapN = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
  mapN.xy *= ${lighting.normalStrength.toFixed(2)} * uNormalStrength;
  vec3 N = normalize(vNormal + vec3(mapN.x, mapN.y, 0.0) * 0.45);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uKeyDir);
  vec3 H = normalize(V + L);

  float NdotL = max(dot(N, L), 0.0);
  float NdotV = max(dot(N, V), 0.001);
  float NdotH = max(dot(N, H), 0.0);
  float HdotV = max(dot(H, V), 0.0);

  vec3 F0 = mix(vec3(0.04), albedo, ${effectiveMetal});
  float alpha = rough * rough;
  float D = D_GGX(NdotH, alpha);
  vec3 F = F_Schlick(HdotV, F0);
  float G = 1.0 / (4.0 * NdotL * NdotV + 0.25);

  vec3 kD = (vec3(1.0) - F) * (1.0 - ${effectiveMetal});
  vec3 specular = D * F * G;
  vec3 direct = (kD * albedo / PI + specular) * uKeyColor * uKeyIntensity * NdotL;

  // Velvet / fur grazing sheen
  float sheenTerm = pow(1.0 - NdotV, 3.0) * ${lighting.sheen.toFixed(2)} * uSheen;
  vec3 sheenColor = albedo * 1.35 * sheenTerm * (0.25 + NdotL);

  // Clearcoat highlight lobe
  float coatD = D_GGX(NdotH, 0.08);
  vec3 coatSpec = vec3(coatD * 0.25 * ${lighting.clearcoat.toFixed(2)} * uClearcoat * NdotL);

  vec3 ambient = albedo * ao * 0.26 * ${lighting.envIntensity.toFixed(2)};
  vec3 color = (ambient + direct + sheenColor + coatSpec) * uExposure;

  // ACES Filmic Tone Mapping + sRGB output
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  gl_FragColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;
}

export function generateStrapPhysicsCode(config: StrapConfig): string {
  return `// TactileForge — Interactive Leather Lanyard & Keychain Strap Physics Engine
// Calibrated Dimensions: Length ${config.lengthCm}cm | Width ${config.widthMm}mm | Thickness ${config.thicknessMm}mm
// Hardware Attachment: ${config.hardware} (${config.hardwareFinish})

import * as THREE from 'three';

export interface StrapPhysicsOptions {
  nodeCount: number;
  lengthCm: number;
  widthMm: number;
  thicknessMm: number;
  stiffness: number;     // Stretch resistance (0.3 - 1.0)
  flexBending: number;   // Leather bending stiffness (0.1 - 0.95)
  gravity: number;       // m/s^2 scaled
  damping: number;       // Velocity decay per substep
}

export const STRAP_PRESET: StrapPhysicsOptions = {
  nodeCount: 26,
  lengthCm: ${config.lengthCm},
  widthMm: ${config.widthMm},
  thicknessMm: ${config.thicknessMm},
  stiffness: ${config.stiffness.toFixed(2)},
  flexBending: ${config.flexBending.toFixed(2)},
  gravity: ${config.gravity.toFixed(2)},
  damping: ${config.damping.toFixed(3)},
};

interface VerletNode {
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  mass: number;
  pinned: boolean;
}

export class LeatherStrapSimulation {
  public nodes: VerletNode[] = [];
  private segmentLen: number;
  private anchorRestY: number;
  private anchorTargetY: number;
  private opts: StrapPhysicsOptions;

  constructor(opts: StrapPhysicsOptions = STRAP_PRESET) {
    this.opts = { ...opts };
    const worldLength = opts.lengthCm / 12.5;
    this.segmentLen = worldLength / (opts.nodeCount - 1);
    this.anchorRestY = worldLength * 0.52;
    this.anchorTargetY = this.anchorRestY;

    for (let i = 0; i < opts.nodeCount; i++) {
      const y = this.anchorRestY - i * this.segmentLen;
      this.nodes.push({
        pos: new THREE.Vector3(0, y, 0),
        prev: new THREE.Vector3(0, y, 0),
        // Bottom clasp/ring hardware adds realistic pendulum weight
        mass: i === opts.nodeCount - 1 ? 2.6 : 1.0,
        pinned: i === 0,
      });
    }
  }

  /** Pull the strap upward with natural elastic tension */
  public pullUp(liftDistance = 0.72) {
    this.anchorTargetY = this.anchorRestY + liftDistance;
    for (let i = 1; i < this.nodes.length; i++) {
      const ratio = i / (this.nodes.length - 1);
      this.nodes[i].prev.y -= 0.025 * (1 - ratio * 0.5);
      this.nodes[i].prev.z += Math.sin(ratio * Math.PI) * 0.018;
    }
  }

  /** Drop the strap downward so it buckles in air and snaps taut under gravity */
  public dropDown(dropHeight = 0.85) {
    this.anchorTargetY = this.anchorRestY;
    for (let i = 1; i < this.nodes.length; i++) {
      const t = i / (this.nodes.length - 1);
      this.nodes[i].pos.y += dropHeight * (0.45 + 0.55 * t);
      this.nodes[i].pos.x += Math.sin(t * Math.PI * 1.5) * 0.22;
      this.nodes[i].prev.copy(this.nodes[i].pos);
      this.nodes[i].prev.y += 0.012;
    }
  }

  /** Advance Verlet integration + stretch & bending constraints */
  public update(deltaSeconds: number) {
    const dt = Math.min(deltaSeconds, 0.032);
    const substeps = 4;
    const subDt = dt / substeps;
    const subDtSq = subDt * subDt;

    this.anchorTargetY = THREE.MathUtils.lerp(
      this.anchorTargetY,
      this.anchorRestY,
      1 - Math.exp(-1.8 * dt),
    );
    this.nodes[0].pos.y = THREE.MathUtils.lerp(
      this.nodes[0].pos.y,
      this.anchorTargetY,
      1 - Math.exp(-5.5 * dt),
    );
    this.nodes[0].prev.copy(this.nodes[0].pos);

    const delta = new THREE.Vector3();
    const mid = new THREE.Vector3();

    for (let s = 0; s < substeps; s++) {
      for (let i = 1; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        const vx = (n.pos.x - n.prev.x) * this.opts.damping;
        const vy = (n.pos.y - n.prev.y) * this.opts.damping;
        const vz = (n.pos.z - n.prev.z) * this.opts.damping;
        n.prev.copy(n.pos);
        n.pos.x += vx;
        n.pos.y += vy - this.opts.gravity * subDtSq;
        n.pos.z += vz;
      }

      for (let iter = 0; iter < 10; iter++) {
        // Distance (leather stretch) constraints
        for (let i = 0; i < this.nodes.length - 1; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          delta.subVectors(b.pos, a.pos);
          const dist = delta.length();
          if (dist < 1e-6) continue;
          const diff = ((dist - this.segmentLen) / dist) * this.opts.stiffness;
          const invA = a.pinned ? 0 : 1 / a.mass;
          const invB = b.pinned ? 0 : 1 / b.mass;
          const sum = invA + invB;
          if (!a.pinned) a.pos.addScaledVector(delta, (diff * invA) / sum);
          if (!b.pinned) b.pos.addScaledVector(delta, (-diff * invB) / sum);
        }

        // Second-order bending constraints (gives thick leather flex)
        for (let i = 0; i < this.nodes.length - 2; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          const c = this.nodes[i + 2];
          mid.addVectors(a.pos, c.pos).multiplyScalar(0.5);
          b.pos.addScaledVector(mid.sub(b.pos), this.opts.flexBending * 0.085);
        }
      }
    }
  }
}
`;
}
