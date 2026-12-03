import * as THREE from 'three';
import { HardwareFinish, HardwareType } from '../types/studio';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.42, 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getHardwareMaterialParams(finish: HardwareFinish): {
  color: string;
  metalness: number;
  roughness: number;
  anisotropy: number;
} {
  switch (finish) {
    case 'brushed_brass':
      return { color: '#C8A252', metalness: 0.94, roughness: 0.24, anisotropy: 0.65 };
    case 'gunmetal':
      return { color: '#4B5058', metalness: 0.9, roughness: 0.28, anisotropy: 0.55 };
    case 'chrome':
      return { color: '#E2E6EC', metalness: 0.98, roughness: 0.1, anisotropy: 0.3 };
    case 'matte_black':
      return { color: '#222428', metalness: 0.65, roughness: 0.52, anisotropy: 0.15 };
    case 'aged_copper':
      return { color: '#B46A46', metalness: 0.92, roughness: 0.3, anisotropy: 0.6 };
  }
}

/**
 * Builds a precision multi-part 3D hardware assembly (collar clamp, rivets, crossbar loop,
 * and chosen clasp/ring) automatically fitted to the leather strap's width & thickness.
 */
export function buildHardwareAssembly(
  hardwareType: HardwareType,
  hardwareMat: THREE.MeshPhysicalMaterial,
  accentMetalMat: THREE.MeshPhysicalMaterial,
  leatherMat: THREE.MeshPhysicalMaterial,
  strapWidthUnits: number,
  strapThicknessUnits: number,
): THREE.Group {
  const root = new THREE.Group();
  const halfW = strapWidthUnits * 0.5;
  const barRadius = Math.max(0.022, strapThicknessUnits * 0.55);

  // 1. Folded leather wrap collar around the hardware crossbar (auto-sized to strap width)
  const foldHeight = Math.max(0.24, strapWidthUnits * 0.72);
  const foldGeo = new THREE.BoxGeometry(
    strapWidthUnits * 1.01,
    foldHeight,
    strapThicknessUnits * 2.15,
  );
  const foldMesh = new THREE.Mesh(foldGeo, leatherMat);
  foldMesh.position.set(0, foldHeight * 0.32, 0);
  foldMesh.castShadow = true;
  foldMesh.receiveShadow = true;
  root.add(foldMesh);

  // 2. Leather keeper band encircling the strap just above the rivets
  const keeperGeo = new THREE.BoxGeometry(
    strapWidthUnits * 1.12,
    Math.max(0.085, strapWidthUnits * 0.25),
    strapThicknessUnits * 2.55,
  );
  const keeperMesh = new THREE.Mesh(keeperGeo, leatherMat);
  keeperMesh.position.set(0, foldHeight * 0.64, 0);
  keeperMesh.castShadow = true;
  root.add(keeperMesh);

  // 3. Pair of dome-headed Chicago rivets / brass studs clamping the leather fold
  const rivetRadius = Math.min(0.044, Math.max(0.024, strapWidthUnits * 0.16));
  const rivetCapGeo = new THREE.SphereGeometry(rivetRadius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const rivetOffsetX = strapWidthUnits > 0.22 ? halfW * 0.42 : 0;
  const rivetPositions = rivetOffsetX > 0 ? [-rivetOffsetX, rivetOffsetX] : [0];
  for (const rx of rivetPositions) {
    const frontRivet = new THREE.Mesh(rivetCapGeo, accentMetalMat);
    frontRivet.rotation.x = Math.PI / 2;
    frontRivet.position.set(rx, foldHeight * 0.24, strapThicknessUnits * 1.07);
    frontRivet.castShadow = true;
    root.add(frontRivet);

    const backRivet = new THREE.Mesh(rivetCapGeo, accentMetalMat);
    backRivet.rotation.x = -Math.PI / 2;
    backRivet.position.set(rx, foldHeight * 0.24, -strapThicknessUnits * 1.07);
    backRivet.castShadow = true;
    root.add(backRivet);
  }

  // 4. Auto-fitted Hardware Loop / Crossbar connecting leather to attachment
  const loopWidth = strapWidthUnits * 1.14;
  const barGeo = new THREE.CylinderGeometry(barRadius, barRadius, loopWidth, 16);
  const barMesh = new THREE.Mesh(barGeo, hardwareMat);
  barMesh.rotation.z = Math.PI / 2;
  barMesh.position.set(0, -0.04, 0);
  barMesh.castShadow = true;
  root.add(barMesh);

  // Side cheeks curving down from the crossbar into the attachment neck
  const neckY = -0.18;
  const cheekLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-loopWidth * 0.5, -0.04, 0),
    new THREE.Vector3(-loopWidth * 0.52, -0.11, 0),
    new THREE.Vector3(-0.075, neckY, 0),
    new THREE.Vector3(0.075, neckY, 0),
    new THREE.Vector3(loopWidth * 0.52, -0.11, 0),
    new THREE.Vector3(loopWidth * 0.5, -0.04, 0),
  ]);
  const cheekGeo = new THREE.TubeGeometry(cheekLeftCurve, 28, barRadius * 0.96, 12, false);
  const cheekMesh = new THREE.Mesh(cheekGeo, hardwareMat);
  cheekMesh.castShadow = true;
  root.add(cheekMesh);

  // 5. Attachment-Specific Multi-Part Hardware Geometry
  if (hardwareType === 'lobster_clasp') {
    // Swivel barrel & collar
    const barrelGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.14, 20);
    const barrel = new THREE.Mesh(barrelGeo, hardwareMat);
    barrel.position.set(0, neckY - 0.07, 0);
    barrel.castShadow = true;
    root.add(barrel);

    const collarGeo = new THREE.TorusGeometry(0.064, 0.016, 12, 24);
    const collar = new THREE.Mesh(collarGeo, accentMetalMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, neckY - 0.135, 0);
    root.add(collar);

    // Forged lobster hook C-body
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, neckY - 0.14, 0),
      new THREE.Vector3(-0.14, neckY - 0.24, 0),
      new THREE.Vector3(-0.16, neckY - 0.44, 0),
      new THREE.Vector3(-0.04, neckY - 0.58, 0),
      new THREE.Vector3(0.11, neckY - 0.54, 0),
      new THREE.Vector3(0.14, neckY - 0.42, 0),
    ]);
    const hookGeo = new THREE.TubeGeometry(hookCurve, 32, 0.036, 14, false);
    const hook = new THREE.Mesh(hookGeo, hardwareMat);
    hook.castShadow = true;
    root.add(hook);

    // Rounded hook tip cap
    const tipGeo = new THREE.SphereGeometry(0.037, 14, 14);
    const tip = new THREE.Mesh(tipGeo, hardwareMat);
    tip.position.set(0.14, neckY - 0.42, 0);
    root.add(tip);

    // Spring-loaded gate & thumb trigger lever
    const gateGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.27, 12);
    const gate = new THREE.Mesh(gateGeo, accentMetalMat);
    gate.position.set(0.095, neckY - 0.285, 0);
    gate.rotation.z = 0.24;
    root.add(gate);

    const triggerGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.13, 12);
    const trigger = new THREE.Mesh(triggerGeo, accentMetalMat);
    trigger.position.set(0.165, neckY - 0.24, 0);
    trigger.rotation.z = -0.78;
    root.add(trigger);
  } else if (hardwareType === 'split_keyring') {
    // Jump connector ring
    const jumpGeo = new THREE.TorusGeometry(0.085, 0.024, 14, 28);
    const jump = new THREE.Mesh(jumpGeo, accentMetalMat);
    jump.rotation.y = Math.PI / 2;
    jump.position.set(0, neckY - 0.075, 0);
    jump.castShadow = true;
    root.add(jump);

    // Helical double-coil split keyring
    const ringRadius = Math.max(0.24, strapWidthUnits * 0.85);
    const coilPts: THREE.Vector3[] = [];
    const turns = 2.08;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2 * turns;
      const zOff = (t - 0.5) * 0.044;
      coilPts.push(
        new THREE.Vector3(
          Math.sin(angle) * ringRadius,
          neckY - 0.12 - ringRadius + Math.cos(angle) * ringRadius,
          zOff,
        ),
      );
    }
    const coilCurve = new THREE.CatmullRomCurve3(coilPts);
    const coilGeo = new THREE.TubeGeometry(coilCurve, 72, 0.025, 12, false);
    const coil = new THREE.Mesh(coilGeo, hardwareMat);
    coil.castShadow = true;
    root.add(coil);
  } else if (hardwareType === 'carabiner') {
    // Forged D-shaped carabiner spine
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, neckY - 0.02, 0),
      new THREE.Vector3(-0.14, neckY - 0.08, 0),
      new THREE.Vector3(-0.2, neckY - 0.34, 0),
      new THREE.Vector3(-0.16, neckY - 0.62, 0),
      new THREE.Vector3(0.02, neckY - 0.72, 0),
      new THREE.Vector3(0.17, neckY - 0.6, 0),
      new THREE.Vector3(0.18, neckY - 0.48, 0),
    ]);
    const spineGeo = new THREE.TubeGeometry(spineCurve, 40, 0.04, 14, false);
    const spine = new THREE.Mesh(spineGeo, hardwareMat);
    spine.castShadow = true;
    root.add(spine);

    // Hinged spring gate + knurled locking barrel
    const gateGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.44, 14);
    const gate = new THREE.Mesh(gateGeo, accentMetalMat);
    gate.position.set(0.12, neckY - 0.26, 0);
    gate.rotation.z = 0.25;
    gate.castShadow = true;
    root.add(gate);

    const sleeveGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.16, 16);
    const sleeve = new THREE.Mesh(sleeveGeo, hardwareMat);
    sleeve.position.set(0.12, neckY - 0.26, 0);
    sleeve.rotation.z = 0.25;
    root.add(sleeve);
  } else if (hardwareType === 'd_ring') {
    // Forged shackle & heavy D-ring with clevis screw pin
    const shackleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.13, neckY - 0.05, 0),
      new THREE.Vector3(-0.16, neckY - 0.24, 0),
      new THREE.Vector3(-0.08, neckY - 0.42, 0),
      new THREE.Vector3(0.08, neckY - 0.42, 0),
      new THREE.Vector3(0.16, neckY - 0.24, 0),
      new THREE.Vector3(0.13, neckY - 0.05, 0),
    ]);
    const shackleGeo = new THREE.TubeGeometry(shackleCurve, 32, 0.036, 14, false);
    const shackle = new THREE.Mesh(shackleGeo, hardwareMat);
    shackle.castShadow = true;
    root.add(shackle);

    const pinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.38, 16);
    const pin = new THREE.Mesh(pinGeo, accentMetalMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, neckY - 0.05, 0);
    root.add(pin);

    const capGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.05, 16);
    const cap = new THREE.Mesh(capGeo, accentMetalMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0.2, neckY - 0.05, 0);
    root.add(cap);
  } else {
    // trigger_snap: Heavy saddle-grade brass trigger snap hook
    const swivelGeo = new THREE.CylinderGeometry(0.06, 0.072, 0.13, 20);
    const swivel = new THREE.Mesh(swivelGeo, hardwareMat);
    swivel.position.set(0, neckY - 0.065, 0);
    root.add(swivel);

    const snapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, neckY - 0.13, 0),
      new THREE.Vector3(-0.12, neckY - 0.2, 0),
      new THREE.Vector3(-0.15, neckY - 0.5, 0),
      new THREE.Vector3(0, neckY - 0.66, 0),
      new THREE.Vector3(0.14, neckY - 0.54, 0),
      new THREE.Vector3(0.12, neckY - 0.36, 0),
    ]);
    const snapGeo = new THREE.TubeGeometry(snapCurve, 36, 0.038, 14, false);
    const snap = new THREE.Mesh(snapGeo, hardwareMat);
    snap.castShadow = true;
    root.add(snap);

    // Sliding bolt plunger & thumb stud
    const plungerGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.26, 14);
    const plunger = new THREE.Mesh(plungerGeo, accentMetalMat);
    plunger.position.set(0.11, neckY - 0.24, 0);
    root.add(plunger);

    const thumbStud = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 14), accentMetalMat);
    thumbStud.position.set(0.175, neckY - 0.26, 0);
    root.add(thumbStud);
  }

  return root;
}
