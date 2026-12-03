import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FlipHorizontal2,
  Images,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  MedallionConfig,
  MedallionShape,
  PBRCanvasSet,
  ShaderLightingConfig,
} from '../types/studio';
import {
  MANUFACTURING_TYPES,
  MEDALLION_MATERIALS,
  renderMedallionPBRMaps,
} from '../engine/medallionEngine';
import {
  buildHardwareAssembly,
  createContactShadowTexture,
  detectSoftwareGl,
  getHardwareMaterialParams,
} from '../engine/webglUtils';
import { cmToPx, getStrapPresetLabel, mmToPx } from '../engine/pixelStandard';

interface MedallionViewport3DProps {
  config: MedallionConfig;
  lighting: ShaderLightingConfig;
  onSendToStudioLibrary?: (title: string, dataUrl: string) => void;
}

/**
 * Computes radial boundary distance r(theta) for each medallion silhouette shape
 * so both front/back custom displaced surfaces, perimeter edge wall, and stitch loops align perfectly.
 */
function getShapeRadius(shape: MedallionShape, theta: number): [number, number] {
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  if (shape === 'round') {
    return [c * 1.05, s * 1.05];
  }
  if (shape === 'oval') {
    return [c * 0.9, s * 1.18];
  }
  if (shape === 'rounded_tag') {
    // Superellipse (n = 4.2) for clean rounded-square leather tag
    const n = 4.2;
    const rx = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * 0.98;
    const ry = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * 1.08;
    return [rx, ry];
  }
  // shield silhouette (pointed bottom, arched top)
  if (s >= 0) {
    const rx = Math.sign(c) * Math.pow(Math.abs(c), 0.72) * 0.98;
    const ry = s * 0.95 + 0.1;
    return [rx, ry];
  }
  const t = Math.abs(s);
  const taper = Math.max(0.06, 1 - Math.pow(t, 1.55) * 0.94);
  return [c * 0.98 * taper, s * 1.24];
}

/**
 * Builds a high-resolution custom 3D medallion assembly:
 * - High-density front mesh (polar grid) that supports true per-vertex 3D relief displacement AND pillow-like single-sided puffing
 * - Crisp beveled edge wall connecting front & back
 * - Completely FLAT back face (authentic for Puffed 3D, 3D Puff Embroidery, Molded 3D Relief, Appliqué)
 * - Optional perimeter saddle-stitch dashed loop (hidden on Heat-Pressed medallions!)
 */
function buildMedallionGeometries(
  shape: MedallionShape,
  thicknessUnits: number,
  isPuffedFront: boolean,
  puffHeight: number,
): {
  frontGeo: THREE.BufferGeometry;
  backGeo: THREE.BufferGeometry;
  edgeGeo: THREE.BufferGeometry;
  stitchGeo: THREE.BufferGeometry;
  topY: number;
} {
  const radialSegs = 96;
  const ringSegs = 40;
  const halfT = thicknessUnits * 0.5;

  // 1. Front Face (high-density polar mesh for crisp vertex displacement + pillow puffing)
  const frontPos: number[] = [];
  const frontUvs: number[] = [];
  const frontIndices: number[] = [];

  for (let rIdx = 0; rIdx <= ringSegs; rIdx++) {
    const rFrac = rIdx / ringSegs;
    // Pillow-like cosine dome inflation on the front ONLY when Puffed 3D is active
    const puffZ = isPuffedFront
      ? Math.cos(rFrac * Math.PI * 0.5) * puffHeight * 0.34
      : (1 - Math.pow(rFrac, 8)) * 0.015;

    for (let aIdx = 0; aIdx <= radialSegs; aIdx++) {
      const theta = (aIdx / radialSegs) * Math.PI * 2;
      const [bx, by] = getShapeRadius(shape, theta);
      const x = bx * rFrac;
      const y = by * rFrac;
      const z = halfT + puffZ;

      frontPos.push(x, y, z);
      // Map [-1.15, 1.15] cleanly to UV [0, 1]
      frontUvs.push(x / 2.25 + 0.5, y / 2.45 + 0.5);
    }
  }

  const stride = radialSegs + 1;
  for (let rIdx = 0; rIdx < ringSegs; rIdx++) {
    for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
      const a = rIdx * stride + aIdx;
      const b = a + 1;
      const c = (rIdx + 1) * stride + aIdx;
      const d = c + 1;
      frontIndices.push(a, c, b);
      frontIndices.push(b, c, d);
    }
  }

  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute('position', new THREE.Float32BufferAttribute(frontPos, 3));
  frontGeo.setAttribute('uv', new THREE.Float32BufferAttribute(frontUvs, 2));
  frontGeo.setAttribute('uv2', new THREE.Float32BufferAttribute(frontUvs.slice(), 2));
  frontGeo.setIndex(frontIndices);
  frontGeo.computeVertexNormals();

  // 2. Completely Flat Back Face (per user spec: flat back for single-sided 3D manufacturing)
  const backPos: number[] = [0, 0, -halfT];
  const backUvs: number[] = [0.5, 0.5];
  const backIndices: number[] = [];
  for (let aIdx = 0; aIdx <= radialSegs; aIdx++) {
    const theta = (aIdx / radialSegs) * Math.PI * 2;
    const [bx, by] = getShapeRadius(shape, theta);
    backPos.push(bx, by, -halfT);
    backUvs.push(bx / 2.25 + 0.5, by / 2.45 + 0.5);
  }
  for (let aIdx = 1; aIdx <= radialSegs; aIdx++) {
    backIndices.push(0, aIdx + 1, aIdx);
  }
  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute('position', new THREE.Float32BufferAttribute(backPos, 3));
  backGeo.setAttribute('uv', new THREE.Float32BufferAttribute(backUvs, 2));
  backGeo.setAttribute('uv2', new THREE.Float32BufferAttribute(backUvs.slice(), 2));
  backGeo.setIndex(backIndices);
  backGeo.computeVertexNormals();

  // 3. Burnished Side Edge Wall
  const edgePos: number[] = [];
  const edgeUvs: number[] = [];
  const edgeIndices: number[] = [];
  let maxY = 1.0;

  for (let aIdx = 0; aIdx <= radialSegs; aIdx++) {
    const theta = (aIdx / radialSegs) * Math.PI * 2;
    const [bx, by] = getShapeRadius(shape, theta);
    if (by > maxY) maxY = by;
    const u = aIdx / radialSegs;
    edgePos.push(bx, by, halfT);
    edgeUvs.push(u, 1);
    edgePos.push(bx, by, -halfT);
    edgeUvs.push(u, 0);
  }
  for (let aIdx = 0; aIdx < radialSegs; aIdx++) {
    const a = aIdx * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    edgeIndices.push(a, b, c);
    edgeIndices.push(b, d, c);
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
  edgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(edgeUvs, 2));
  edgeGeo.setIndex(edgeIndices);
  edgeGeo.computeVertexNormals();

  // 4. Perimeter Saddle-Stitching Loop (inset 8% from edge on front & back)
  const stitchPts: number[] = [];
  const stitchSegs = 88;
  for (let i = 0; i < stitchSegs; i += 2) {
    const t0 = (i / stitchSegs) * Math.PI * 2;
    const t1 = ((i + 0.95) / stitchSegs) * Math.PI * 2;
    const [x0, y0] = getShapeRadius(shape, t0);
    const [x1, y1] = getShapeRadius(shape, t1);
    const inset = 0.91;
    const frontZ = halfT + (isPuffedFront ? puffHeight * 0.065 : 0.024);
    const backZ = -halfT - 0.008;
    // Front stitch segment
    stitchPts.push(x0 * inset, y0 * inset, frontZ, x1 * inset, y1 * inset, frontZ);
    // Back stitch segment
    stitchPts.push(x0 * inset, y0 * inset, backZ, x1 * inset, y1 * inset, backZ);
  }
  const stitchGeo = new THREE.BufferGeometry();
  stitchGeo.setAttribute('position', new THREE.Float32BufferAttribute(stitchPts, 3));

  return { frontGeo, backGeo, edgeGeo, stitchGeo, topY: maxY };
}

export const MedallionViewport3D: React.FC<MedallionViewport3DProps> = ({
  config,
  lighting,
  onSendToStudioLibrary,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [exporting4K, setExporting4K] = useState(false);
  const [sentToLibrary, setSentToLibrary] = useState(false);
  const [maps, setMaps] = useState<PBRCanvasSet | null>(null);

  const mMeta =
    MANUFACTURING_TYPES.find((m) => m.id === config.manufacturingType) ??
    MANUFACTURING_TYPES[0];
  const matMeta =
    MEDALLION_MATERIALS.find((m) => m.id === config.material) ??
    MEDALLION_MATERIALS[0];

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    medallionGroup: THREE.Group;
    frontMesh: THREE.Mesh;
    backMesh: THREE.Mesh;
    edgeMesh: THREE.Mesh;
    stitchLines: THREE.LineSegments;
    hardwareAnchor: THREE.Group;
    frontMat: THREE.MeshPhysicalMaterial;
    backMat: THREE.MeshPhysicalMaterial;
    edgeMat: THREE.MeshPhysicalMaterial;
    stitchMat: THREE.LineBasicMaterial;
    hardwareMat: THREE.MeshPhysicalMaterial;
    accentMetalMat: THREE.MeshPhysicalMaterial;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    requestRender: () => void;
    textures: THREE.CanvasTexture[];
  } | null>(null);

  // Re-synthesize medallion PBR maps whenever config changes
  useEffect(() => {
    let cancelled = false;
    renderMedallionPBRMaps(config, 512).then((result) => {
      if (!cancelled) setMaps(result);
    });
    return () => {
      cancelled = true;
    };
  }, [
    config.material,
    config.manufacturingType,
    config.elementPreset,
    config.elementImage,
    config.materialReferenceImage,
    config.baseColor,
    config.accentColor,
    config.stitchColor,
    config.elementScale,
    config.reliefDepth,
  ]);

  // Mount Three.js Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#111113');
    scene.fog = new THREE.Fog('#111113', 10, 24);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(1.35, 0.45, 3.85);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = lighting.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const keyLight = new THREE.DirectionalLight('#fff6ea', lighting.keyIntensity);
    keyLight.position.set(4.5, 5.2, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight('#c8daf6', '#292420', lighting.fillIntensity);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#dbe8ff', lighting.rimIntensity);
    rimLight.position.set(-4.2, 3.6, -4.8);
    scene.add(rimLight);

    // Contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.65;
    scene.add(shadowPlane);

    const medallionGroup = new THREE.Group();
    medallionGroup.position.y = -0.22;
    scene.add(medallionGroup);

    const frontMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.6,
      metalness: 0.02,
      displacementScale: 0.22,
      displacementBias: -0.09,
    });

    const backMat = new THREE.MeshPhysicalMaterial({
      color: config.baseColor,
      roughness: 0.72,
      metalness: 0.02,
    });

    const edgeMat = new THREE.MeshPhysicalMaterial({
      color: config.baseColor,
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.35,
    });

    const stitchMat = new THREE.LineBasicMaterial({
      color: config.stitchColor,
    });

    const hwParams = getHardwareMaterialParams(config.hardwareFinish);
    const hardwareMat = new THREE.MeshPhysicalMaterial({
      color: hwParams.color,
      metalness: hwParams.metalness,
      roughness: hwParams.roughness,
      anisotropy: hwParams.anisotropy,
      envMapIntensity: 1.35,
    });

    const accentMetalMat = new THREE.MeshPhysicalMaterial({
      color: hwParams.color,
      metalness: hwParams.metalness,
      roughness: Math.max(0.08, hwParams.roughness - 0.06),
      envMapIntensity: 1.4,
    });

    const initGeos = buildMedallionGeometries(
      config.shape,
      config.thicknessMm / 35,
      mMeta.isPuffedFront,
      config.reliefDepth,
    );

    const frontMesh = new THREE.Mesh(initGeos.frontGeo, frontMat);
    frontMesh.castShadow = !isSoftwareGl;
    frontMesh.receiveShadow = !isSoftwareGl;

    const backMesh = new THREE.Mesh(initGeos.backGeo, backMat);
    backMesh.castShadow = !isSoftwareGl;
    backMesh.receiveShadow = !isSoftwareGl;

    const edgeMesh = new THREE.Mesh(initGeos.edgeGeo, edgeMat);
    edgeMesh.castShadow = !isSoftwareGl;

    const stitchLines = new THREE.LineSegments(initGeos.stitchGeo, stitchMat);

    const hardwareAnchor = new THREE.Group();
    medallionGroup.add(frontMesh, backMesh, edgeMesh, stitchLines, hardwareAnchor);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 12.0;
    controls.target.set(0, 0.25, 0);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      medallionGroup,
      frontMesh,
      backMesh,
      edgeMesh,
      stitchLines,
      hardwareAnchor,
      frontMat,
      backMat,
      edgeMat,
      stitchMat,
      hardwareMat,
      accentMetalMat,
      keyLight,
      fillLight,
      rimLight,
      requestRender,
      textures: [],
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      sceneRefs.current?.textures.forEach((t) => t.dispose());
      frontMesh.geometry.dispose();
      backMesh.geometry.dispose();
      edgeMesh.geometry.dispose();
      stitchLines.geometry.dispose();
      frontMat.dispose();
      backMat.dispose();
      edgeMat.dispose();
      stitchMat.dispose();
      hardwareMat.dispose();
      accentMetalMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Rebuild medallion geometry + top eyelet & keychain hardware when shape/thickness/manufacturing/hardware change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const thicknessUnits = config.thicknessMm / 36;
    const next = buildMedallionGeometries(
      config.shape,
      thicknessUnits,
      mMeta.isPuffedFront,
      config.reliefDepth,
    );

    refs.frontMesh.geometry.dispose();
    refs.backMesh.geometry.dispose();
    refs.edgeMesh.geometry.dispose();
    refs.stitchLines.geometry.dispose();

    refs.frontMesh.geometry = next.frontGeo;
    refs.backMesh.geometry = next.backGeo;
    refs.edgeMesh.geometry = next.edgeGeo;
    refs.stitchLines.geometry = next.stitchGeo;
    refs.stitchLines.visible = mMeta.hasPerimeterStitching;

    // Rebuild top grommet eyelet + attached keychain hardware flipped upward from the medallion crown
    while (refs.hardwareAnchor.children.length > 0) {
      const c = refs.hardwareAnchor.children[0];
      refs.hardwareAnchor.remove(c);
      c.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }

    // Metal grommet eyelet embedded near top of medallion
    const grommet = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.036, 14, 28),
      refs.accentMetalMat,
    );
    grommet.position.set(0, next.topY - 0.14, 0);
    grommet.scale.set(1, 1, Math.max(1.2, thicknessUnits * 5.2));
    refs.hardwareAnchor.add(grommet);

    // Top leather/material tab & keychain hardware rotated cleanly upward
    const strapWUnits = Math.max(0.24, Math.min(0.62, (config.strapWidthMm / 100) * 1.7));
    const hwAssembly = buildHardwareAssembly(
      config.hardware,
      refs.hardwareMat,
      refs.accentMetalMat,
      refs.backMat,
      strapWUnits,
      Math.max(0.055, thicknessUnits * 0.45),
    );
    hwAssembly.rotation.z = Math.PI; // orient clasp/keyring upward above the medallion!
    hwAssembly.position.set(0, next.topY + 0.08, 0);
    refs.hardwareAnchor.add(hwAssembly);

    // Optional Attached Strap extending upward from the hardware (scales clearly from قصير جداً to طويل جداً)
    if (config.attachedStrapEnabled) {
      const strapLenUnits = Math.max(0.45, Math.min(4.6, config.strapLengthCm / 16.5));
      const strapThick = Math.max(0.05, Math.min(0.11, thicknessUnits * 0.42));
      const strapStartY = next.topY + 0.66;

      // Double-sided folded lanyard ribbon loop
      const ribbonGeo = new THREE.BoxGeometry(strapWUnits, strapLenUnits, strapThick, 4, 16, 2);
      const ribbonMesh = new THREE.Mesh(ribbonGeo, refs.backMat);
      ribbonMesh.position.set(0, strapStartY + strapLenUnits * 0.5, 0);
      ribbonMesh.castShadow = true;
      refs.hardwareAnchor.add(ribbonMesh);

      // Top rounded loop cap at the end of the strap
      const topLoopGeo = new THREE.TorusGeometry(strapWUnits * 0.42, strapThick * 0.55, 10, 24, Math.PI);
      const topLoop = new THREE.Mesh(topLoopGeo, refs.backMat);
      topLoop.position.set(0, strapStartY + strapLenUnits, 0);
      refs.hardwareAnchor.add(topLoop);

      // Rivet collar joining strap to hardware
      const collarGeo = new THREE.BoxGeometry(strapWUnits * 1.06, 0.14, strapThick * 1.35);
      const collar = new THREE.Mesh(collarGeo, refs.edgeMat);
      collar.position.set(0, strapStartY + 0.08, 0);
      refs.hardwareAnchor.add(collar);

      const rivetGeo = new THREE.CylinderGeometry(0.045, 0.045, strapThick * 1.65, 18);
      rivetGeo.rotateX(Math.PI / 2);
      const rivet = new THREE.Mesh(rivetGeo, refs.accentMetalMat);
      rivet.position.set(0, strapStartY + 0.08, 0);
      refs.hardwareAnchor.add(rivet);
    }

    refs.requestRender();
  }, [
    config.shape,
    config.thicknessMm,
    config.manufacturingType,
    config.reliefDepth,
    config.hardware,
    config.attachedStrapEnabled,
    config.strapLengthCm,
    config.strapWidthMm,
    mMeta.isPuffedFront,
    mMeta.hasPerimeterStitching,
  ]);

  // Apply synthesized PBR maps + material response
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !maps) return;

    const maxAniso = refs.renderer.capabilities.getMaxAnisotropy();
    const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
      const t = new THREE.CanvasTexture(canvas);
      t.anisotropy = maxAniso;
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };

    const old = refs.textures;
    const albedoTex = makeTex(maps.albedo, true);
    const dispTex = makeTex(maps.displacement, false);
    const normTex = makeTex(maps.normal, false);
    const roughTex = makeTex(maps.roughness, false);
    const aoTex = makeTex(maps.ao, false);

    refs.textures = [albedoTex, dispTex, normTex, roughTex, aoTex];

    refs.frontMat.map = albedoTex;
    refs.frontMat.displacementMap = dispTex;
    refs.frontMat.normalMap = normTex;
    refs.frontMat.roughnessMap = roughTex;
    refs.frontMat.aoMap = aoTex;
    refs.frontMat.aoMapIntensity = 0.9;

    // Calibrate true 3D front vertex relief scale per manufacturing method
    const baseReliefScale =
      config.manufacturingType === 'puff_embroidery'
        ? 0.28
        : config.manufacturingType === 'molded_3d_relief'
          ? 0.25
          : config.manufacturingType === 'puffed_3d'
            ? 0.22
            : config.manufacturingType === 'layered_applique'
              ? 0.16
              : config.manufacturingType === 'cutout_recessed'
                ? 0.14
                : 0.11;

    refs.frontMat.displacementScale = baseReliefScale * (0.45 + config.reliefDepth * 0.85);
    refs.frontMat.displacementBias = -refs.frontMat.displacementScale * 0.42;
    refs.frontMat.normalScale.set(1.55, 1.55);
    refs.frontMat.roughness = matMeta.roughness;
    refs.frontMat.sheen = matMeta.sheen;
    refs.frontMat.sheenColor = new THREE.Color(config.accentColor);
    refs.frontMat.clearcoat =
      config.manufacturingType === 'heat_pressed' ? 0.32 : matMeta.clearcoat;
    refs.frontMat.anisotropy =
      config.material === 'embroidery' || config.manufacturingType === 'puff_embroidery'
        ? 0.72
        : 0.1;
    refs.frontMat.needsUpdate = true;

    // Flat back face & burnished edge match base material cleanly
    refs.backMat.color.set(config.baseColor);
    refs.backMat.roughness = Math.min(0.95, matMeta.roughness + 0.08);
    refs.backMat.sheen = matMeta.sheen * 0.6;
    const edgeColor = new THREE.Color(config.baseColor).multiplyScalar(0.68);
    refs.edgeMat.color.copy(edgeColor);
    refs.stitchMat.color.set(config.stitchColor);

    const hw = getHardwareMaterialParams(config.hardwareFinish);
    refs.hardwareMat.color.set(hw.color);
    refs.hardwareMat.metalness = hw.metalness;
    refs.hardwareMat.roughness = hw.roughness;
    refs.accentMetalMat.color.set(hw.color);
    refs.accentMetalMat.metalness = hw.metalness;
    refs.accentMetalMat.roughness = Math.max(0.08, hw.roughness - 0.06);

    old.forEach((t) => t.dispose());
    refs.requestRender();
  }, [
    maps,
    config.baseColor,
    config.accentColor,
    config.stitchColor,
    config.hardwareFinish,
    config.manufacturingType,
    config.material,
    config.reliefDepth,
    matMeta,
  ]);

  // Sync lighting sliders
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const az = (lighting.keyAzimuth * Math.PI) / 180;
    const el = (lighting.keyElevation * Math.PI) / 180;
    const dist = 7.0;
    refs.keyLight.position.set(
      Math.cos(el) * Math.sin(az) * dist,
      Math.sin(el) * dist,
      Math.cos(el) * Math.cos(az) * dist,
    );
    refs.keyLight.intensity = lighting.keyIntensity;
    refs.keyLight.color.set(lighting.keyColor);
    refs.fillLight.intensity = lighting.fillIntensity;
    refs.rimLight.intensity = lighting.rimIntensity;
    refs.renderer.toneMappingExposure = lighting.exposure;
    refs.frontMat.envMapIntensity = lighting.envIntensity;
    refs.requestRender();
  }, [lighting]);

  const setCameraView = (view: 'front' | 'angle' | 'back') => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (view === 'front') refs.camera.position.set(0, 0.15, 4.1);
    else if (view === 'angle') refs.camera.position.set(1.65, 0.55, 3.65);
    else refs.camera.position.set(0.35, 0.15, -4.1);
    refs.controls.target.set(0, 0.08, 0);
    refs.controls.update();
    refs.requestRender();
  };

  const handleExportMedallion4K = async () => {
    setExporting4K(true);
    try {
      const highRes = await renderMedallionPBRMaps(config, 4096);
      const download = (canvas: HTMLCanvasElement, suffix: string) =>
        new Promise<void>((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `medallion-${config.manufacturingType}-${suffix}-4096x4096.png`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              window.setTimeout(() => URL.revokeObjectURL(url), 1200);
            }
            resolve();
          }, 'image/png');
        });
      await download(highRes.albedo, 'albedo');
      await download(highRes.displacement, 'relief-height');
      await download(highRes.normal, 'normal');
    } finally {
      setExporting4K(false);
    }
  };

  const handleSendMedallionToLibrary = async () => {
    if (!onSendToStudioLibrary) return;
    try {
      const maps = await renderMedallionPBRMaps(config, 1024);
      const dataUrl = maps.albedo.toDataURL('image/png');
      onSendToStudioLibrary(`ميدالية — ${mMeta.labelAr}`, dataUrl);
      setSentToLibrary(true);
      window.setTimeout(() => setSentToLibrary(false), 1800);
    } catch {
      // ignore render error
    }
  };

  return (
    <div className="relative flex-1 h-full bg-[#111113] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Right RTL Medallion Specification Readout */}
      <div className="pointer-events-none absolute top-4 right-5 z-10 text-right">
        <div className="text-sm font-semibold text-[#F2F3F5] font-display tracking-tight">
          {mMeta.labelAr} — {matMeta.labelAr}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
          <span className="font-mono">{mMeta.labelEn}</span>
          <span aria-hidden="true">·</span>
          <span>خلفية مسطحة بالكامل</span>
          {config.attachedStrapEnabled && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#D4D4D8]">
                الشريط: {getStrapPresetLabel(config.strapLengthPreset)} ({config.strapLengthCm} سم)
              </span>
            </>
          )}
        </div>
        {config.pixelMode && (
          <div
            className="mt-2 inline-flex flex-wrap items-center gap-2.5 px-2.5 py-1.5 rounded bg-[#171719] border border-[#F4F4F5]/40 text-[11px] font-mono text-[#E8EBF0]"
            dir="ltr"
          >
            <span className="text-[#F4F4F5] font-semibold">{config.pixelStandardDpi} DPI</span>
            <span aria-hidden="true">·</span>
            <span>
              Medallion {cmToPx(config.medallionDiameterCm, config.pixelStandardDpi)}×
              {cmToPx(config.medallionDiameterCm, config.pixelStandardDpi)} px
            </span>
            {config.attachedStrapEnabled && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Strap {cmToPx(config.strapLengthCm, config.pixelStandardDpi)}×
                  {mmToPx(config.strapWidthMm, config.pixelStandardDpi)} px
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Calibrated Pixel Standard Scale Bar (only shown when Pixel Standard Mode is active) */}
      {config.pixelMode && (
        <div
          className="pointer-events-none absolute bottom-20 left-5 z-10 rounded bg-[#171719] border border-white/10 px-3 py-2 text-[10px] font-mono text-[#B4B4BC]"
          dir="ltr"
        >
          <div className="flex items-center justify-between gap-4 mb-1">
            <span className="text-[#F4F4F5]">PIXEL STANDARD ({config.pixelStandardDpi} PPI)</span>
            <span>{cmToPx(config.attachedStrapEnabled ? config.strapLengthCm : config.medallionDiameterCm, config.pixelStandardDpi)} px</span>
          </div>
          <div className="w-44 h-2 flex items-end justify-between border-b border-x border-[#F4F4F5]/80">
            <span className="w-px h-1.5 bg-[#F4F4F5]/60" />
            <span className="w-px h-1 bg-[#F4F4F5]/40" />
            <span className="w-px h-1.5 bg-[#F4F4F5]/60" />
            <span className="w-px h-1 bg-[#F4F4F5]/40" />
            <span className="w-px h-1.5 bg-[#F4F4F5]/60" />
          </div>
          <div className="mt-1 flex items-center justify-between text-[9px] text-[#8A8A93]">
            <span>0 px</span>
            <span>{Math.round(cmToPx(config.attachedStrapEnabled ? config.strapLengthCm : config.medallionDiameterCm, config.pixelStandardDpi) / 2)} px</span>
            <span>{cmToPx(config.attachedStrapEnabled ? config.strapLengthCm : config.medallionDiameterCm, config.pixelStandardDpi)} px</span>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div
        className={`absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded bg-[#1A1A1C] border border-white/10 text-[11px] font-medium text-[#B4B4BC] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'إظهار الأدوات' : 'إخفاء الأدوات'}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#171719] border border-white/10">
          <button
            type="button"
            onClick={() => setCameraView('angle')}
            className="px-3 py-1.5 rounded bg-[#F4F4F5] text-[#0B0B0C] text-xs font-semibold hover:bg-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            زاوية 3D للبروز
          </button>

          <button
            type="button"
            onClick={() => setCameraView('front')}
            className="px-2.5 py-1.5 rounded bg-[#28282C] text-[#F2F3F5] text-xs font-medium hover:bg-[#35353A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            الوجه الأمامي
          </button>

          <button
            type="button"
            onClick={() => setCameraView('back')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#28282C] text-[#F2F3F5] text-xs font-medium hover:bg-[#35353A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span>فحص الخلفية المسطحة</span>
          </button>

          <div className="h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

          {onSendToStudioLibrary && (
            <button
              type="button"
              onClick={handleSendMedallionToLibrary}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#0B0B0C] text-xs font-semibold hover:bg-[#E4E4E7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sentToLibrary ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Images className="w-3.5 h-3.5" />
              )}
              <span>{sentToLibrary ? 'تم النقل للمكتبة' : 'نقل لمكتبة الاستديو'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={exporting4K}
            onClick={handleExportMedallion4K}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#242428] text-[#F2F3F5] text-xs font-medium hover:bg-[#323237] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exporting4K ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#F4F4F5]" />
            )}
            <span>{exporting4K ? 'جارٍ التصدير...' : 'تحميل الخامات 4K'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCameraView('angle')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-[#B4B4BC] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="إعادة ضبط الكاميرا"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
