import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  MaterialVariation,
  PBRCanvasSet,
  PBRChannelView,
  PreviewMeshShape,
  ShaderLightingConfig,
  UserModelAsset,
} from '../types/studio';
import { createContactShadowTexture, detectSoftwareGl } from '../engine/webglUtils';

interface MaterialViewport3DProps {
  variation: MaterialVariation;
  maps: PBRCanvasSet | null;
  lighting: ShaderLightingConfig;
  meshShape: PreviewMeshShape;
  onMeshShapeChange: (shape: PreviewMeshShape) => void;
  channelView: PBRChannelView;
  onChannelViewChange: (view: PBRChannelView) => void;
  activeCustomModel: UserModelAsset | null;
}

const SHAPES: Array<{ id: PreviewMeshShape; label: string }> = [
  { id: 'orb', label: 'كرة' },
  { id: 'cloth', label: 'قماش' },
  { id: 'plate', label: 'لوحة عينة' },
  { id: 'cylinder', label: 'أسطوانة' },
];

const CHANNELS: Array<{ id: PBRChannelView; label: string }> = [
  { id: 'lit', label: 'إضاءة PBR' },
  { id: 'albedo', label: 'اللون الأساسي' },
  { id: 'displacement', label: 'التضاريس' },
  { id: 'normal', label: 'النورمال' },
  { id: 'roughness', label: 'الخشونة' },
  { id: 'ao', label: 'الظلال' },
];

function createPreviewGeometry(shape: PreviewMeshShape): THREE.BufferGeometry {
  if (shape === 'orb') {
    const geo = new THREE.SphereGeometry(1.18, 128, 128);
    geo.setAttribute('uv2', geo.attributes.uv);
    return geo;
  }
  if (shape === 'cloth') {
    // Organic undulating draped fabric / hide sheet
    const geo = new THREE.PlaneGeometry(2.55, 2.55, 110, 110);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const wave =
        Math.sin(x * 1.9 + 0.5) * 0.16 +
        Math.cos(y * 1.7) * 0.11 +
        Math.sin((x + y) * 2.4) * 0.06;
      const arch = -(x * x + y * y) * 0.045;
      pos.setZ(i, wave + arch);
    }
    geo.computeVertexNormals();
    geo.setAttribute('uv2', geo.attributes.uv);
    return geo;
  }
  if (shape === 'plate') {
    const geo = new THREE.BoxGeometry(2.25, 2.25, 0.24, 96, 96, 8);
    geo.setAttribute('uv2', geo.attributes.uv);
    return geo;
  }
  // cylinder roll
  const geo = new THREE.CylinderGeometry(0.88, 0.88, 2.35, 96, 64, false);
  geo.setAttribute('uv2', geo.attributes.uv);
  return geo;
}

function ensureGeometryUVs(geo: THREE.BufferGeometry): void {
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  if (!geo.attributes.uv && geo.attributes.position) {
    geo.computeBoundingBox();
    const box = geo.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) - box.min.x) / maxDim;
      const y = (pos.getY(i) - box.min.y) / maxDim;
      const z = (pos.getZ(i) - box.min.z) / maxDim;
      const nx = Math.abs(norm ? norm.getX(i) : 0);
      const ny = Math.abs(norm ? norm.getY(i) : 0);
      const nz = Math.abs(norm ? norm.getZ(i) : 1);
      if (nx >= ny && nx >= nz) {
        uvs[i * 2] = z;
        uvs[i * 2 + 1] = y;
      } else if (ny >= nx && ny >= nz) {
        uvs[i * 2] = x;
        uvs[i * 2 + 1] = z;
      } else {
        uvs[i * 2] = x;
        uvs[i * 2 + 1] = y;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  if (geo.attributes.uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', geo.attributes.uv);
  }
}

export const MaterialViewport3D: React.FC<MaterialViewport3DProps> = ({
  variation,
  maps,
  lighting,
  meshShape,
  onMeshShapeChange,
  channelView,
  onChannelViewChange,
  activeCustomModel,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    heroMesh: THREE.Mesh;
    customModelContainer: THREE.Group;
    customMeshes: THREE.Mesh[];
    pbrMaterial: THREE.MeshPhysicalMaterial;
    flatMaterial: THREE.MeshBasicMaterial;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    requestRender: () => void;
    textures: THREE.CanvasTexture[];
    isSoftwareGl: boolean;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initialize WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#111113');
    scene.fog = new THREE.Fog('#111113', 10, 24);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 4.15);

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

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    // Procedural Studio Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Three-point Studio Lighting Rig
    const keyLight = new THREE.DirectionalLight('#fff6ea', lighting.keyIntensity);
    keyLight.position.set(4.5, 5.2, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight('#c8daf6', '#292420', lighting.fillIntensity);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#dbe8ff', lighting.rimIntensity);
    rimLight.position.set(-4.2, 3.6, -4.8);
    scene.add(rimLight);

    // Subtle studio stage pedestal disc + contact shadow grounding
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.52;
    scene.add(shadowPlane);

    const plinthGeo = new THREE.CylinderGeometry(1.65, 1.82, 0.08, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1A1C20',
      roughness: 0.78,
      metalness: 0.15,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -1.58;
    plinth.receiveShadow = true;
    scene.add(plinth);

    // Hero Material Preview Mesh
    const pbrMaterial = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.7,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const flatMaterial = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
    });

    const heroMesh = new THREE.Mesh(
      createPreviewGeometry(meshShape === 'custom_model' ? 'orb' : meshShape),
      pbrMaterial,
    );
    heroMesh.castShadow = !isSoftwareGl;
    heroMesh.receiveShadow = !isSoftwareGl;
    scene.add(heroMesh);

    const customModelContainer = new THREE.Group();
    customModelContainer.visible = false;
    scene.add(customModelContainer);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;
    controls.target.set(0, -0.05, 0);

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
      heroMesh,
      customModelContainer,
      customMeshes: [],
      pbrMaterial,
      flatMaterial,
      keyLight,
      fillLight,
      rimLight,
      requestRender,
      textures: [],
      isSoftwareGl,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      sceneRefs.current?.textures.forEach((t) => t.dispose());
      sceneRefs.current?.customMeshes.forEach((m) => m.geometry.dispose());
      heroMesh.geometry.dispose();
      pbrMaterial.dispose();
      flatMaterial.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Update geometry or custom uploaded 3D model when preview shape or model changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const clearCustomModel = () => {
      refs.customMeshes.forEach((m) => m.geometry.dispose());
      refs.customMeshes = [];
      refs.customModelContainer.clear();
    };

    if (meshShape === 'custom_model' && activeCustomModel) {
      let cancelled = false;
      setModelError(null);
      refs.heroMesh.visible = false;
      refs.customModelContainer.visible = true;
      clearCustomModel();

      const applyLoadedRoot = (root: THREE.Object3D) => {
        if (cancelled) return;
        const activeMat = channelView === 'lit' ? refs.pbrMaterial : refs.flatMaterial;
        const collected: THREE.Mesh[] = [];
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            ensureGeometryUVs(obj.geometry);
            obj.material = activeMat;
            obj.castShadow = !refs.isSoftwareGl;
            obj.receiveShadow = !refs.isSoftwareGl;
            collected.push(obj);
          }
        });

        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 2.35 / maxDim;
        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -center.y * scale,
          -center.z * scale,
        );

        refs.customMeshes = collected;
        refs.customModelContainer.add(root);
        refs.requestRender();
      };

      if (activeCustomModel.format === 'obj') {
        try {
          const text = new TextDecoder().decode(activeCustomModel.buffer);
          const objLoader = new OBJLoader();
          const root = objLoader.parse(text);
          applyLoadedRoot(root);
        } catch {
          setModelError('تعذّر قراءة ملف OBJ. تأكد من سلامة الملف.');
          refs.heroMesh.visible = true;
          refs.customModelContainer.visible = false;
        }
      } else {
        const gltfLoader = new GLTFLoader();
        const copy = activeCustomModel.buffer.slice(0);
        gltfLoader.parse(
          copy,
          '',
          (gltf) => {
            applyLoadedRoot(gltf.scene);
          },
          () => {
            if (cancelled) return;
            setModelError('تعذّر قراءة ملف GLB/GLTF. يفضّل استخدام ملف GLB مدمج.');
            refs.heroMesh.visible = true;
            refs.customModelContainer.visible = false;
            refs.requestRender();
          },
        );
      }

      return () => {
        cancelled = true;
      };
    }

    // Standard built-in shape
    setModelError(null);
    refs.customModelContainer.visible = false;
    refs.heroMesh.visible = true;
    const shapeToUse = meshShape === 'custom_model' ? 'orb' : meshShape;
    const oldGeo = refs.heroMesh.geometry;
    refs.heroMesh.geometry = createPreviewGeometry(shapeToUse);
    if (shapeToUse === 'cloth') {
      refs.heroMesh.rotation.set(-0.22, 0, 0);
    } else if (shapeToUse === 'plate') {
      refs.heroMesh.rotation.set(-0.1, 0.25, 0);
    } else {
      refs.heroMesh.rotation.set(0, 0, 0);
    }
    oldGeo.dispose();
    refs.requestRender();
  }, [meshShape, activeCustomModel]);

  // Update PBR textures when maps or channelView change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !maps) return;

    const maxAniso = refs.renderer.capabilities.getMaxAnisotropy();
    const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };

    const oldTextures = refs.textures;
    const albedoTex = makeTex(maps.albedo, true);
    const dispTex = makeTex(maps.displacement, false);
    const normTex = makeTex(maps.normal, false);
    const roughTex = makeTex(maps.roughness, false);
    const aoTex = makeTex(maps.ao, false);

    refs.textures = [albedoTex, dispTex, normTex, roughTex, aoTex];

    refs.pbrMaterial.map = albedoTex;
    refs.pbrMaterial.displacementMap = dispTex;
    refs.pbrMaterial.normalMap = normTex;
    refs.pbrMaterial.roughnessMap = roughTex;
    refs.pbrMaterial.aoMap = aoTex;
    refs.pbrMaterial.aoMapIntensity = 0.85;
    refs.pbrMaterial.sheenColor = new THREE.Color(variation.accentColor);
    refs.pbrMaterial.anisotropyRotation = (variation.fiberAngle * Math.PI) / 180;
    refs.pbrMaterial.needsUpdate = true;

    if (channelView === 'lit') {
      refs.heroMesh.material = refs.pbrMaterial;
      refs.customMeshes.forEach((m) => {
        m.material = refs.pbrMaterial;
      });
    } else {
      const channelMap: Record<Exclude<PBRChannelView, 'lit'>, THREE.CanvasTexture> = {
        albedo: albedoTex,
        displacement: dispTex,
        normal: normTex,
        roughness: roughTex,
        ao: aoTex,
      };
      refs.flatMaterial.map = channelMap[channelView];
      refs.flatMaterial.needsUpdate = true;
      refs.heroMesh.material = refs.flatMaterial;
      refs.customMeshes.forEach((m) => {
        m.material = refs.flatMaterial;
      });
    }

    oldTextures.forEach((t) => t.dispose());
    refs.requestRender();
  }, [maps, channelView, variation.accentColor, variation.fiberAngle]);

  // Update Shader Lighting Response settings live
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

    refs.pbrMaterial.roughness = Math.min(
      1,
      Math.max(0.05, variation.roughnessBase * lighting.roughnessScale),
    );
    refs.pbrMaterial.metalness = Math.min(
      1,
      Math.max(0, variation.metalnessBase + lighting.metalnessOffset),
    );
    refs.pbrMaterial.displacementScale = lighting.displacementScale;
    refs.pbrMaterial.displacementBias = -lighting.displacementScale * 0.5;
    refs.pbrMaterial.normalScale.set(lighting.normalStrength, lighting.normalStrength);
    refs.pbrMaterial.envMapIntensity = lighting.envIntensity;
    refs.pbrMaterial.clearcoat = lighting.clearcoat;
    refs.pbrMaterial.clearcoatRoughness = 0.22;
    refs.pbrMaterial.sheen = lighting.sheen;
    refs.pbrMaterial.sheenRoughness = 0.58;
    refs.pbrMaterial.anisotropy = lighting.anisotropy;
    refs.pbrMaterial.needsUpdate = true;

    refs.requestRender();
  }, [lighting, variation.roughnessBase, variation.metalnessBase]);

  const handleResetCamera = () => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.camera.position.set(0, 0.45, 4.15);
    refs.controls.target.set(0, -0.05, 0);
    refs.controls.update();
    refs.requestRender();
  };

  return (
    <div className="relative flex-1 h-full bg-[#111113] overflow-hidden select-none">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#111113] text-sm text-[#B4B4BC]">
          تم إيقاف سياق WebGL مؤقتاً. جارٍ استعادة المشهد ثلاثي الأبعاد...
        </div>
      )}

      {/* Minimal Top-Right Material Readout for RTL */}
      <div className="pointer-events-none absolute top-4 right-5 z-10 text-right">
        <div className="text-sm font-semibold text-[#F2F3F5] font-display tracking-tight">
          {variation.name}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
          <span>تنويع {String(variation.index).padStart(2, '0')} من 10</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">4096×4096</span>
          {meshShape === 'custom_model' && activeCustomModel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F4F4F5] truncate max-w-[180px]">
                نموذج: {activeCustomModel.name}
              </span>
            </>
          )}
        </div>
        {modelError && (
          <div className="mt-2 px-2.5 py-1 rounded bg-[#1C1C1F] border border-[#52525B] text-[11px] text-[#E4E4E7]">
            {modelError}
          </div>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (solid dark surface, zero backdrop-blur over WebGL) */}
      <div
        className={`absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded bg-[#1A1A1C] border border-white/10 text-[11px] font-medium text-[#B4B4BC] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label={dockCollapsed ? 'إظهار أدوات العرض' : 'إخفاء أدوات العرض'}
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'إظهار الأدوات' : 'إخفاء الأدوات'}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-3 px-3.5 py-2 rounded-lg bg-[#171719] border border-white/10 max-w-[92vw]">
          {/* Preview Mesh Switcher */}
          <div className="flex items-center gap-1">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onMeshShapeChange(s.id)}
                className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  meshShape === s.id
                    ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                    : 'text-[#B4B4BC] hover:text-white hover:bg-white/5'
                }`}
              >
                {s.label}
              </button>
            ))}
            {activeCustomModel && (
              <button
                type="button"
                onClick={() => onMeshShapeChange('custom_model')}
                className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  meshShape === 'custom_model'
                    ? 'bg-[#F4F4F5] text-[#0B0B0C]'
                    : 'text-[#D4D4D8] hover:text-white hover:bg-white/5'
                }`}
                title={activeCustomModel.name}
              >
                نموذجي 3D
              </button>
            )}
          </div>

          <div className="h-4 w-px bg-white/10" aria-hidden="true" />

          {/* PBR Channel Inspection Switcher */}
          <div className="flex items-center gap-1">
            {CHANNELS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onChannelViewChange(c.id)}
                className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  channelView === c.id
                    ? 'bg-[#2A2D35] text-white'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-white/10" aria-hidden="true" />

          <button
            type="button"
            onClick={handleResetCamera}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-[#B4B4BC] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="إعادة ضبط زاوية الكاميرا"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة الكاميرا</span>
          </button>
        </div>
      </div>
    </div>
  );
};
