import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, RotateCcw, Waves } from 'lucide-react';
import {
  PBRCanvasSet,
  ShaderLightingConfig,
  StrapConfig,
} from '../types/studio';
import {
  createEmptyRibbonGeometry,
  createEmptyStitchGeometry,
  StrapPhysicsEngine,
} from '../engine/strapPhysics';
import { renderLeatherPBR } from '../engine/textureEngine';
import { renderReferenceImagePBR } from '../engine/medallionEngine';
import { cmToPx, getStrapPresetLabel, mmToPx } from '../engine/pixelStandard';
import {
  buildHardwareAssembly,
  createContactShadowTexture,
  detectSoftwareGl,
  getHardwareMaterialParams,
} from '../engine/webglUtils';

export interface StrapViewportHandle {
  pullUp: () => void;
  dropDown: () => void;
  swing: () => void;
  reset: () => void;
}

interface StrapViewport3DProps {
  strapConfig: StrapConfig;
  lighting: ShaderLightingConfig;
  activeMaterialMaps: PBRCanvasSet | null;
}

const NODE_COUNT = 26;

export const StrapViewport3D = React.forwardRef<StrapViewportHandle, StrapViewport3DProps>(
  ({ strapConfig, lighting, activeMaterialMaps }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [dockCollapsed, setDockCollapsed] = useState(false);
    const [isDraggingStrap, setIsDraggingStrap] = useState(false);

    const strapConfigRef = useRef(strapConfig);
    strapConfigRef.current = strapConfig;

    const physicsRef = useRef<StrapPhysicsEngine | null>(null);

    const sceneRefs = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      leatherMat: THREE.MeshPhysicalMaterial;
      stitchMat: THREE.LineBasicMaterial;
      hardwareMat: THREE.MeshPhysicalMaterial;
      accentMetalMat: THREE.MeshPhysicalMaterial;
      hardwareMount: THREE.Group;
      topAnchorGroup: THREE.Group;
      ribbonMesh: THREE.Mesh;
      stitchLines: THREE.LineSegments;
      keyLight: THREE.DirectionalLight;
      fillLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      textures: THREE.CanvasTexture[];
    } | null>(null);

    useImperativeHandle(ref, () => ({
      pullUp: () => physicsRef.current?.pullUp(),
      dropDown: () => physicsRef.current?.dropDown(),
      swing: () => physicsRef.current?.applySwingImpulse(Math.random() > 0.5 ? 1 : -1),
      reset: () => physicsRef.current?.reset(strapConfigRef.current),
    }));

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

    // Initialize Three.js Strap Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#111113');
      scene.fog = new THREE.Fog('#111113', 11, 26);

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(0.55, 0.25, 5.4);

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

      // Studio Environment Reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // 3-Point Studio Lighting
      const keyLight = new THREE.DirectionalLight('#fff6ea', lighting.keyIntensity);
      keyLight.position.set(4.5, 5.5, 5.0);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -3.5;
      keyLight.shadow.camera.right = 3.5;
      keyLight.shadow.camera.top = 3.5;
      keyLight.shadow.camera.bottom = -3.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.HemisphereLight('#c8daf6', '#2a241e', lighting.fillIntensity);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight('#dce8ff', lighting.rimIntensity);
      rimLight.position.set(-4.5, 3.8, -5.0);
      scene.add(rimLight);

      // Contact shadow plane below the hanging strap
      const shadowTex = createContactShadowTexture();
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 4.2),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -2.25;
      scene.add(shadowPlane);

      // Materials
      const leatherMat = new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.56,
        metalness: 0.02,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45,
        sheen: 0.25,
        sheenRoughness: 0.65,
      });

      const stitchMat = new THREE.LineBasicMaterial({
        color: strapConfigRef.current.stitchColor,
      });

      const hwParams = getHardwareMaterialParams(strapConfigRef.current.hardwareFinish);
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

      // Top Anchor Peg / Lanyard Mounting Loop
      const topAnchorGroup = new THREE.Group();
      const pegBack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.16, 0.09, 24),
        hardwareMat,
      );
      pegBack.rotation.x = Math.PI / 2;
      pegBack.position.set(0, 0.08, -0.06);
      topAnchorGroup.add(pegBack);

      const pegRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.024, 14, 28),
        accentMetalMat,
      );
      pegRing.position.set(0, 0.06, 0);
      topAnchorGroup.add(pegRing);
      scene.add(topAnchorGroup);

      // Physics Engine + Ribbon Mesh + Saddle Stitching
      const physics = new StrapPhysicsEngine(NODE_COUNT);
      physics.reset(strapConfigRef.current);
      physicsRef.current = physics;

      const ribbonGeo = createEmptyRibbonGeometry(NODE_COUNT);
      const ribbonMesh = new THREE.Mesh(ribbonGeo, leatherMat);
      ribbonMesh.castShadow = !isSoftwareGl;
      ribbonMesh.receiveShadow = !isSoftwareGl;
      ribbonMesh.frustumCulled = false;
      scene.add(ribbonMesh);

      const stitchGeo = createEmptyStitchGeometry(NODE_COUNT);
      const stitchLines = new THREE.LineSegments(stitchGeo, stitchMat);
      stitchLines.frustumCulled = false;
      scene.add(stitchLines);

      // Hardware Mount Group (automatically follows bottom node transform)
      const hardwareMount = new THREE.Group();
      scene.add(hardwareMount);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 2.0;
      controls.maxDistance = 14.0;
      controls.target.set(0, 0.05, 0);

      // Direct pointer drag-to-pull interaction on the strap & hardware
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const dragPlane = new THREE.Plane();
      const hitPoint = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      let dragging = false;

      const updatePointerNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        updatePointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects([ribbonMesh, hardwareMount], true);
        if (hits.length > 0) {
          dragging = true;
          setIsDraggingStrap(true);
          controls.enabled = false;
          camera.getWorldDirection(camDir);
          dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hits[0].point);
          physics.grabClosestNode(hits[0].point);
          renderer.domElement.setPointerCapture(e.pointerId);
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        updatePointerNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          physics.moveGrabbedNode(hitPoint);
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        setIsDraggingStrap(false);
        controls.enabled = true;
        physics.releaseGrab();
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerUp);

      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      sceneRefs.current = {
        renderer,
        scene,
        camera,
        controls,
        leatherMat,
        stitchMat,
        hardwareMat,
        accentMetalMat,
        hardwareMount,
        topAnchorGroup,
        ribbonMesh,
        stitchLines,
        keyLight,
        fillLight,
        rimLight,
        textures: [],
      };

      let frameId = 0;
      let disposed = false;
      let lastTime = performance.now();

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
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function tick() {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.032, Math.max(0.008, (now - lastTime) / 1000));
        lastTime = now;

        const cfg = strapConfigRef.current;
        physics.syncDimensions(cfg);
        physics.step(dt, cfg);

        const { bottomPos, bottomQuat, topPos } = physics.updateRibbonGeometry(
          ribbonGeo,
          stitchGeo,
          cfg,
        );

        topAnchorGroup.position.copy(topPos);
        hardwareMount.position.copy(bottomPos);
        hardwareMount.quaternion.copy(bottomQuat);
        stitchLines.visible = cfg.showStitching;

        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerUp);
        sceneRefs.current?.textures.forEach((t) => t.dispose());
        ribbonGeo.dispose();
        stitchGeo.dispose();
        leatherMat.dispose();
        stitchMat.dispose();
        hardwareMat.dispose();
        accentMetalMat.dispose();
        shadowTex.dispose();
        envTex.dispose();
        renderer.dispose();
        sceneRefs.current = null;
      };
    }, []);

    // Rebuild fitted hardware assembly whenever hardware type, width, or thickness changes
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;

      while (refs.hardwareMount.children.length > 0) {
        const child = refs.hardwareMount.children[0];
        refs.hardwareMount.remove(child);
        child.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
      }

      const widthUnits = (strapConfig.widthMm / 100) * 1.84;
      const thickUnits = (strapConfig.thicknessMm / 100) * 1.44;
      const assembly = buildHardwareAssembly(
        strapConfig.hardware,
        refs.hardwareMat,
        refs.accentMetalMat,
        refs.leatherMat,
        widthUnits,
        thickUnits,
      );
      refs.hardwareMount.add(assembly);
    }, [strapConfig.hardware, strapConfig.widthMm, strapConfig.thicknessMm]);

    // Update hardware finish & stitch color
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;
      const hw = getHardwareMaterialParams(strapConfig.hardwareFinish);
      refs.hardwareMat.color.set(hw.color);
      refs.hardwareMat.metalness = hw.metalness;
      refs.hardwareMat.roughness = hw.roughness;
      refs.hardwareMat.anisotropy = hw.anisotropy;
      refs.accentMetalMat.color.set(hw.color);
      refs.accentMetalMat.metalness = hw.metalness;
      refs.accentMetalMat.roughness = Math.max(0.08, hw.roughness - 0.06);
      refs.stitchMat.color.set(strapConfig.stitchColor);
    }, [strapConfig.hardwareFinish, strapConfig.stitchColor]);

    // Update leather PBR texture (uploaded reference image, active Section 1 material, or leather preset)
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;
      let cancelled = false;

      const applyMaps = (sourceMaps: PBRCanvasSet) => {
        if (cancelled || !sceneRefs.current) return;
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

        const old = refs.textures;
        const albedoTex = makeTex(sourceMaps.albedo, true);
        const normTex = makeTex(sourceMaps.normal, false);
        const roughTex = makeTex(sourceMaps.roughness, false);
        const aoTex = makeTex(sourceMaps.ao, false);

        refs.textures = [albedoTex, normTex, roughTex, aoTex];
        refs.leatherMat.map = albedoTex;
        refs.leatherMat.normalMap = normTex;
        refs.leatherMat.normalScale.set(1.35, 1.35);
        refs.leatherMat.roughnessMap = roughTex;
        refs.leatherMat.aoMap = aoTex;
        refs.leatherMat.needsUpdate = true;

        old.forEach((t) => t.dispose());
      };

      if (strapConfig.referenceImage?.dataUrl) {
        void renderReferenceImagePBR(strapConfig.referenceImage.dataUrl, 512).then((refMaps) => {
          if (refMaps) applyMaps(refMaps);
        });
      } else {
        const sourceMaps =
          strapConfig.leatherPreset === 'active_material' && activeMaterialMaps
            ? activeMaterialMaps
            : renderLeatherPBR(
                strapConfig.leatherPreset === 'active_material'
                  ? 'saddle_tan'
                  : strapConfig.leatherPreset,
                512,
              );
        applyMaps(sourceMaps);
      }

      return () => {
        cancelled = true;
      };
    }, [strapConfig.leatherPreset, strapConfig.referenceImage, activeMaterialMaps]);

    // Sync lighting settings with Strap viewport
    useEffect(() => {
      const refs = sceneRefs.current;
      if (!refs) return;
      const az = (lighting.keyAzimuth * Math.PI) / 180;
      const el = (lighting.keyElevation * Math.PI) / 180;
      const dist = 7.2;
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
      refs.leatherMat.envMapIntensity = lighting.envIntensity;
      refs.leatherMat.clearcoat = Math.max(0.1, lighting.clearcoat * 0.7);
    }, [lighting]);

    return (
      <div className="relative flex-1 h-full bg-[#111113] overflow-hidden select-none">
        <div
          ref={mountRef}
          className={`w-full h-full ${
            isDraggingStrap ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        />

        {/* Minimal Top-Right Strap Spec Readout for RTL */}
        <div className="pointer-events-none absolute top-4 right-5 z-10 text-right">
          <div className="text-sm font-semibold text-[#F2F3F5] font-display tracking-tight">
            تجميع حزام الجلد والقطع المعدنية — {getStrapPresetLabel(strapConfig.lengthPreset)}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
            <span>الطول {strapConfig.lengthCm} سم</span>
            <span aria-hidden="true">·</span>
            <span>العرض {strapConfig.widthMm} مم</span>
            <span aria-hidden="true">·</span>
            <span>السماكة {strapConfig.thicknessMm.toFixed(1)} مم</span>
            <span aria-hidden="true">·</span>
            <span>اسحب الحزام أو المشبك مباشرة لتحريكه</span>
          </div>
          {strapConfig.pixelMode && (
            <div
              className="mt-2 inline-flex flex-wrap items-center gap-2.5 px-2.5 py-1.5 rounded bg-[#171719] border border-[#F4F4F5]/40 text-[11px] font-mono text-[#E8EBF0]"
              dir="ltr"
            >
              <span className="text-[#F4F4F5] font-semibold">
                {strapConfig.pixelStandardDpi} DPI
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi)} px (L) ×{' '}
                {mmToPx(strapConfig.widthMm, strapConfig.pixelStandardDpi)} px (W)
              </span>
            </div>
          )}
        </div>

        {/* Calibrated Pixel Standard Scale Bar */}
        {strapConfig.pixelMode && (
          <div
            className="pointer-events-none absolute bottom-20 left-5 z-10 rounded bg-[#171719] border border-white/10 px-3 py-2 text-[10px] font-mono text-[#B4B4BC]"
            dir="ltr"
          >
            <div className="flex items-center justify-between gap-4 mb-1">
              <span className="text-[#F4F4F5]">
                PIXEL STANDARD ({strapConfig.pixelStandardDpi} PPI)
              </span>
              <span>{cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi)} px</span>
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
              <span>
                {Math.round(cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi) / 2)} px
              </span>
              <span>{cmToPx(strapConfig.lengthCm, strapConfig.pixelStandardDpi)} px</span>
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
              onClick={() => physicsRef.current?.pullUp()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#F4F4F5] text-[#0B0B0C] text-xs font-semibold hover:bg-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>سحب للأعلى</span>
            </button>

            <button
              type="button"
              onClick={() => physicsRef.current?.dropDown()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#28282C] text-[#F2F3F5] text-xs font-medium hover:bg-[#35353A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>إسقاط للأسفل</span>
            </button>

            <button
              type="button"
              onClick={() => physicsRef.current?.applySwingImpulse(Math.random() > 0.5 ? 1 : -1)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#28282C] text-[#F2F3F5] text-xs font-medium hover:bg-[#35353A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Waves className="w-3.5 h-3.5" />
              <span>نبضة مرونة</span>
            </button>

            <div className="h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={() => physicsRef.current?.reset(strapConfigRef.current)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-[#B4B4BC] hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الفيزياء</span>
            </button>
          </div>
        </div>
      </div>
    );
  },
);
StrapViewport3D.displayName = 'StrapViewport3D';
