import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AnimalLeatherConfig,
  GeneratedLeatherPBRSet,
} from '../utils/animalLeatherEngine';

export type LeatherPreviewMesh = 'book' | 'flat' | 'sphere';
export type LeatherChannelMode = 'pbr' | 'albedo' | 'height' | 'specular' | 'normal' | 'roughness';

export interface LeatherBookViewportHandle {
  capturePngDataUrl: () => string | null;
  resetCamera: () => void;
}

interface LeatherBookViewport3DProps {
  pbrMaps: GeneratedLeatherPBRSet | null;
  config: AnimalLeatherConfig;
  meshMode: LeatherPreviewMesh;
  channelMode: LeatherChannelMode;
  lightAngleDeg: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPaperEdgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8dcc2';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    const shade = 212 + ((x * 17) % 24);
    ctx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 32})`;
    ctx.fillRect(x, 0, 1.5, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0, 'rgba(0,0,0,0.56)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export const LeatherBookViewport3D = forwardRef<
  LeatherBookViewportHandle,
  LeatherBookViewport3DProps
>(({ pbrMaps, config, meshMode, channelMode, lightAngleDeg }, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const sceneStateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    leatherMaterial: THREE.MeshPhysicalMaterial;
    hairSheenMaterial: THREE.MeshPhysicalMaterial;
    inspectorMaterial: THREE.MeshBasicMaterial;
    bookGroup: THREE.Group;
    flatMesh: THREE.Mesh;
    sphereMesh: THREE.Mesh;
    leatherMeshes: THREE.Mesh[];
    hairShellMesh: THREE.Mesh;
    activeTextures: {
      albedo?: THREE.CanvasTexture;
      height?: THREE.CanvasTexture;
      normal?: THREE.CanvasTexture;
      roughness?: THREE.CanvasTexture;
      hairMask?: THREE.CanvasTexture;
      specular?: THREE.CanvasTexture;
    };
    requestRender: () => void;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    capturePngDataUrl: () => {
      const st = sceneStateRef.current;
      if (!st) return null;
      st.controls.update();
      st.renderer.render(st.scene, st.camera);
      try {
        return st.renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    },
    resetCamera: () => {
      const st = sceneStateRef.current;
      if (!st) return;
      st.camera.position.set(1.65, 1.05, 4.15);
      st.controls.target.set(0, 0.05, 0);
      st.controls.update();
      st.requestRender();
    },
  }));

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(240, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0d11');
    scene.fog = new THREE.Fog('#0c0d11', 9, 18);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(1.65, 1.05, 4.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.05, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.update();

    // Warm Key + Cool Hemisphere Fill + Specular Rim Light
    const hemi = new THREE.HemisphereLight('#bfd9ff', '#221b16', 0.62);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2df', 2.45);
    keyLight.position.set(3.2, 3.6, 3.4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -3.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9ec7ff', 1.1);
    rimLight.position.set(-3.4, 2.2, -2.8);
    scene.add(rimLight);

    // Primary Displaced Leather Material (Color + Peak/Valley Height + Normal + Roughness + Hair Sheen + Wax Clearcoat)
    const leatherMaterial = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 1.0,
      metalness: 0.04,
      displacementScale: 0.06,
      displacementBias: -0.03,
      normalScale: new THREE.Vector2(1.4, 1.4),
      sheen: 0.25,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#c89c72'),
      clearcoat: 0.3,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.9,
    });

    // Subtle secondary micro-hair shell material lifted 0.014 above front cover when hair is active
    const hairSheenMaterial = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#e0b990'),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const inspectorMaterial = new THREE.MeshBasicMaterial({
      color: '#ffffff',
    });

    // --- 1. COMPOSITE 3D HARDCOVER LEATHER BOOK GROUP (6 distinct parts!) ---
    const bookGroup = new THREE.Group();
    const bookW = 2.08;
    const bookH = 2.86;
    const bookThick = 0.44;
    const spineRadius = bookThick * 0.5;
    const leatherMeshes: THREE.Mesh[] = [];

    // Part A: High-subdivision Front Cover Face (supports true 3D vertex Peak/Valley displacement!)
    const frontGeo = new THREE.PlaneGeometry(bookW, bookH, 136, 136);
    frontGeo.setAttribute('uv2', frontGeo.attributes.uv);
    const frontMesh = new THREE.Mesh(frontGeo, leatherMaterial);
    frontMesh.position.set(0, 0, bookThick * 0.5 + 0.012);
    frontMesh.castShadow = !isSoftwareGl;
    frontMesh.receiveShadow = !isSoftwareGl;
    bookGroup.add(frontMesh);
    leatherMeshes.push(frontMesh);

    // Part A2: Optional Hair/Fur Micro-Fiber Shell over front cover
    const hairShellGeo = new THREE.PlaneGeometry(bookW, bookH, 48, 48);
    const hairShellMesh = new THREE.Mesh(hairShellGeo, hairSheenMaterial);
    hairShellMesh.position.set(0, 0, bookThick * 0.5 + 0.028);
    hairShellMesh.renderOrder = 2;
    bookGroup.add(hairShellMesh);

    // Part B: Front & Back Solid Hardcover Boards
    const boardMat = new THREE.MeshStandardMaterial({
      color: '#1b110b',
      roughness: 0.65,
      metalness: 0.05,
    });
    const frontBoardGeo = new THREE.BoxGeometry(bookW + 0.02, bookH + 0.02, 0.055);
    const frontBoard = new THREE.Mesh(frontBoardGeo, boardMat);
    frontBoard.position.set(0, 0, bookThick * 0.5 - 0.018);
    frontBoard.castShadow = !isSoftwareGl;
    frontBoard.receiveShadow = !isSoftwareGl;
    bookGroup.add(frontBoard);

    const backBoardGeo = new THREE.BoxGeometry(bookW + 0.02, bookH + 0.02, 0.055);
    const backBoard = new THREE.Mesh(backBoardGeo, leatherMaterial);
    backBoard.position.set(0, 0, -bookThick * 0.5 + 0.018);
    backBoard.castShadow = !isSoftwareGl;
    backBoard.receiveShadow = !isSoftwareGl;
    bookGroup.add(backBoard);
    leatherMeshes.push(backBoard);

    // Part C: Rounded Leather Book Spine + 5 Classic Raised Spine Bands (عصب الظهر)
    const spineGeo = new THREE.CylinderGeometry(
      spineRadius + 0.015,
      spineRadius + 0.015,
      bookH + 0.02,
      36,
      24,
      false,
      Math.PI,
      Math.PI
    );
    const spineMesh = new THREE.Mesh(spineGeo, leatherMaterial);
    spineMesh.position.set(-bookW * 0.5, 0, 0);
    spineMesh.castShadow = !isSoftwareGl;
    spineMesh.receiveShadow = !isSoftwareGl;
    bookGroup.add(spineMesh);
    leatherMeshes.push(spineMesh);

    const ribOffsets = [-1.02, -0.51, 0, 0.51, 1.02];
    const ribGeos: THREE.BufferGeometry[] = [];
    ribOffsets.forEach((ry) => {
      const ribGeo = new THREE.TorusGeometry(spineRadius + 0.016, 0.026, 12, 24, Math.PI);
      ribGeos.push(ribGeo);
      const rib = new THREE.Mesh(ribGeo, leatherMaterial);
      rib.rotation.x = Math.PI * 0.5;
      rib.rotation.z = Math.PI * 0.5;
      rib.position.set(-bookW * 0.5 - 0.002, ry, 0);
      bookGroup.add(rib);
      leatherMeshes.push(rib);
    });

    // Part D: Textured Cream-Gold Stacked Paper Page Block
    const paperTex = createPaperEdgeTexture();
    const paperMat = new THREE.MeshStandardMaterial({
      map: paperTex,
      roughness: 0.82,
      metalness: 0.04,
    });
    const pagesGeo = new THREE.BoxGeometry(bookW - 0.09, bookH - 0.14, bookThick - 0.1);
    const pagesMesh = new THREE.Mesh(pagesGeo, paperMat);
    pagesMesh.position.set(0.025, 0, 0);
    pagesMesh.receiveShadow = !isSoftwareGl;
    bookGroup.add(pagesMesh);

    // Part E: Woven Satin Bookmark Ribbon peeking from bottom of pages
    const ribbonGeo = new THREE.BoxGeometry(0.11, 0.34, 0.012);
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: '#7f1d1d',
      roughness: 0.42,
      sheen: 0.8,
      sheenColor: new THREE.Color('#fca5a5'),
    });
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.position.set(0.18, -bookH * 0.5 - 0.12, 0.03);
    ribbonMesh.rotation.z = 0.06;
    bookGroup.add(ribbonMesh);

    // Slight inviting heroic showcase angle
    bookGroup.position.set(0, 0.05, 0);
    scene.add(bookGroup);

    // --- 2. HIGH-SUBDIVISION FLAT SWATCH TILE ---
    const flatGeo = new THREE.PlaneGeometry(2.85, 2.85, 160, 160);
    flatGeo.setAttribute('uv2', flatGeo.attributes.uv);
    const flatMesh = new THREE.Mesh(flatGeo, leatherMaterial);
    flatMesh.position.set(0, 0.05, 0);
    flatMesh.visible = false;
    scene.add(flatMesh);
    leatherMeshes.push(flatMesh);

    // --- 3. CLASSIC PBR MATERIAL SPHERE ---
    const sphereGeo = new THREE.SphereGeometry(1.38, 128, 96);
    sphereGeo.setAttribute('uv2', sphereGeo.attributes.uv);
    const sphereMesh = new THREE.Mesh(sphereGeo, leatherMaterial);
    sphereMesh.position.set(0, 0.05, 0);
    sphereMesh.visible = false;
    scene.add(sphereMesh);
    leatherMeshes.push(sphereMesh);

    // Grounded Contact Shadow Plane beneath object
    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.56, 0);
    scene.add(shadowPlane);

    // Coalesced on-demand renderer with software-WebGL fence pacing (Three.js SKILL.md)
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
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
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneStateRef.current = {
      renderer,
      scene,
      camera,
      controls,
      keyLight,
      leatherMaterial,
      hairSheenMaterial,
      inspectorMaterial,
      bookGroup,
      flatMesh,
      sphereMesh,
      leatherMeshes,
      hairShellMesh,
      activeTextures: {},
      requestRender,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();

      const st = sceneStateRef.current;
      if (st) {
        Object.values(st.activeTextures).forEach((t) => t?.dispose());
      }
      envTex.dispose();
      paperTex.dispose();
      shadowTex.dispose();
      frontGeo.dispose();
      hairShellGeo.dispose();
      frontBoardGeo.dispose();
      backBoardGeo.dispose();
      spineGeo.dispose();
      ribGeos.forEach((g) => g.dispose());
      pagesGeo.dispose();
      ribbonGeo.dispose();
      flatGeo.dispose();
      sphereGeo.dispose();
      shadowPlaneGeo.dispose();

      leatherMaterial.dispose();
      hairSheenMaterial.dispose();
      inspectorMaterial.dispose();
      boardMat.dispose();
      paperMat.dispose();
      ribbonMat.dispose();
      shadowPlaneMat.dispose();
      renderer.dispose();
      sceneStateRef.current = null;
    };
  }, []);

  // Sync generated PBR Canvas maps & material properties into Three.js
  useEffect(() => {
    const st = sceneStateRef.current;
    if (!st || !pbrMaps) return;

    const maxAniso = st.renderer.capabilities.getMaxAnisotropy();

    const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      t.needsUpdate = true;
      return t;
    };

    // Dispose previous map textures cleanly
    Object.values(st.activeTextures).forEach((t) => t?.dispose());

    const albedoTex = makeTex(pbrMaps.albedoCanvas, true);
    const heightTex = makeTex(pbrMaps.heightCanvas, false);
    const normalTex = makeTex(pbrMaps.normalCanvas, false);
    const roughnessTex = makeTex(pbrMaps.roughnessCanvas, false);
    const hairMaskTex = makeTex(pbrMaps.hairMaskCanvas, false);
    const specularTex = makeTex(pbrMaps.specularCanvas, false);

    st.activeTextures = {
      albedo: albedoTex,
      height: heightTex,
      normal: normalTex,
      roughness: roughnessTex,
      hairMask: hairMaskTex,
      specular: specularTex,
    };

    const depthNorm = Math.max(0, Math.min(1, config.heightDepth / 100));
    const policyStrength = config.lightPolicyEnabled
      ? Math.max(0, Math.min(1, config.lightPolicyIntensity / 100))
      : 0;
    const mat = st.leatherMaterial;
    mat.map = albedoTex;
    mat.displacementMap = heightTex;
    mat.displacementScale = 0.012 + depthNorm * 0.115;
    mat.displacementBias = -mat.displacementScale * 0.5;
    mat.normalMap = normalTex;
    const nStr = 0.4 + depthNorm * 2.1;
    mat.normalScale.set(nStr, nStr);
    mat.roughnessMap = roughnessTex;
    mat.roughness = 1.0;

    // Light Reflection Policy (سياسة الضوء): thin white ridges drive sharp specular & clearcoat gleams
    if (config.lightPolicyEnabled && policyStrength > 0.01) {
      mat.specularIntensityMap = specularTex;
      mat.specularIntensity = 0.35 + policyStrength * 1.45;
      mat.clearcoatMap = specularTex;
      mat.clearcoat = Math.max((config.waxClearcoat / 100) * 0.85, policyStrength * 0.98);
      mat.clearcoatRoughness = Math.max(0.04, 0.24 - policyStrength * 0.18);
      mat.envMapIntensity = 0.95 + policyStrength * 0.7;
    } else {
      mat.specularIntensityMap = null;
      mat.specularIntensity = 0.5;
      mat.clearcoatMap = null;
      mat.clearcoat = (config.waxClearcoat / 100) * 0.85;
      mat.clearcoatRoughness = Math.max(0.12, 0.55 - (config.waxClearcoat / 100) * 0.35);
      mat.envMapIntensity = 0.9;
    }

    mat.sheen = Math.min(1, (config.hairSheen / 100) * 0.95 + (config.hairDensity / 100) * 0.35);
    mat.sheenColor.set(config.hairColor);
    mat.sheenRoughness = 0.45 + (1 - config.hairSheen / 100) * 0.4;
    mat.needsUpdate = true;

    // Hair/fur micro-shell over the book cover
    const hairShell = st.hairSheenMaterial;
    const hairAlpha = config.hairDensity > 10 ? Math.min(0.62, (config.hairDensity / 100) * 0.58) : 0;
    hairShell.map = albedoTex;
    hairShell.alphaMap = hairMaskTex;
    hairShell.opacity = hairAlpha;
    hairShell.sheenColor.set(config.hairColor);
    hairShell.needsUpdate = true;
    st.hairShellMesh.visible = meshMode === 'book' && channelMode === 'pbr' && hairAlpha > 0.02;

    // Switch channel inspection mode
    if (channelMode === 'pbr') {
      st.leatherMeshes.forEach((m) => {
        m.material = mat;
      });
    } else {
      const chMap =
        channelMode === 'albedo'
          ? albedoTex
          : channelMode === 'height'
          ? heightTex
          : channelMode === 'specular'
          ? specularTex
          : channelMode === 'normal'
          ? normalTex
          : roughnessTex;
      st.inspectorMaterial.map = chMap;
      st.inspectorMaterial.needsUpdate = true;
      st.leatherMeshes.forEach((m) => {
        m.material = st.inspectorMaterial;
      });
    }

    st.bookGroup.visible = meshMode === 'book';
    st.flatMesh.visible = meshMode === 'flat';
    st.sphereMesh.visible = meshMode === 'sphere';

    // Update studio key light azimuth angle to let user inspect peaks, valleys & hair gleam
    const rad = (lightAngleDeg * Math.PI) / 180;
    st.keyLight.position.set(Math.cos(rad) * 4.2, 3.2, Math.sin(rad) * 4.2);

    st.requestRender();
  }, [pbrMaps, config, meshMode, channelMode, lightAngleDeg]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative cursor-grab active:cursor-grabbing select-none touch-none"
    />
  );
});

LeatherBookViewport3D.displayName = 'LeatherBookViewport3D';
