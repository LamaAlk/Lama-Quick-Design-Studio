import * as THREE from 'three';
import { StrapConfig } from '../types/studio';

export interface StrapNode {
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  mass: number;
  pinned: boolean;
}

const _delta = new THREE.Vector3();
const _corr = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _nextTan = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _binormal = new THREE.Vector3();
const _rotAxis = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();
const _basisMat = new THREE.Matrix4();

/**
 * Verlet + Spring-Damper + Angular Bending Constraint Leather Strap Simulator.
 * Supports natural flexing, stretching under load, upward pulls, and gravity drops.
 */
export class StrapPhysicsEngine {
  public readonly nodeCount: number;
  public nodes: StrapNode[] = [];
  public anchorY = 1.95;
  public anchorTargetY = 1.95;
  public anchorX = 0;
  public anchorZ = 0;
  private segmentLen = 0.14;
  private grabbedIndex = -1;
  private grabTarget = new THREE.Vector3();
  private elapsed = 0;

  constructor(nodeCount = 26) {
    this.nodeCount = nodeCount;
    for (let i = 0; i < nodeCount; i++) {
      this.nodes.push({
        pos: new THREE.Vector3(0, this.anchorY - i * this.segmentLen, 0),
        prev: new THREE.Vector3(0, this.anchorY - i * this.segmentLen, 0),
        mass: i === nodeCount - 1 ? 2.6 : 1.0, // Hardware clasp adds weighted inertia at the bottom
        pinned: i === 0,
      });
    }
  }

  public syncDimensions(config: StrapConfig) {
    // Convert cm to scene units so very_short (10cm) to very_long (76cm) show dramatic, natural scale
    const totalLen = Math.max(0.75, config.lengthCm / 15.0);
    this.segmentLen = totalLen / (this.nodeCount - 1);
    this.anchorY = Math.min(3.15, Math.max(0.95, totalLen * 0.52));
    if (Math.abs(this.anchorTargetY - this.anchorY) > 1.8) {
      this.anchorTargetY = this.anchorY;
    }
  }

  public reset(config: StrapConfig) {
    this.syncDimensions(config);
    this.anchorTargetY = this.anchorY;
    this.grabbedIndex = -1;
    for (let i = 0; i < this.nodeCount; i++) {
      const y = this.anchorY - i * this.segmentLen;
      const sway = Math.sin(i * 0.25) * 0.025;
      this.nodes[i].pos.set(sway, y, 0);
      this.nodes[i].prev.set(sway, y, 0);
      this.nodes[i].pinned = i === 0;
    }
  }

  /** Pull the strap assembly upward with realistic elastic tension and recoil */
  public pullUp() {
    this.anchorTargetY = Math.min(3.1, this.anchorY + 0.72);
    for (let i = 1; i < this.nodeCount; i++) {
      const ratio = i / (this.nodeCount - 1);
      // Slight upward yank + subtle forward/back leather whip
      this.nodes[i].prev.y -= 0.025 * (1 - ratio * 0.5);
      this.nodes[i].prev.z += Math.sin(ratio * Math.PI) * 0.018;
    }
  }

  /** Drop the strap downward from elevated height so it falls, flexes, and catches taut */
  public dropDown() {
    // Lift nodes briefly then drop anchor so leather buckles & snaps taut naturally
    const dropOffset = 0.85;
    this.anchorTargetY = this.anchorY;
    this.nodes[0].pos.y = this.anchorY;
    this.nodes[0].prev.y = this.anchorY;
    for (let i = 1; i < this.nodeCount; i++) {
      const t = i / (this.nodeCount - 1);
      const wave = Math.sin(t * Math.PI * 1.5) * 0.22;
      this.nodes[i].pos.y += dropOffset * (0.45 + 0.55 * t);
      this.nodes[i].pos.x += wave;
      this.nodes[i].pos.z += Math.cos(t * Math.PI) * 0.14;
      this.nodes[i].prev.copy(this.nodes[i].pos);
      this.nodes[i].prev.y += 0.012; // initial downward velocity
    }
  }

  /** Lateral whip / shake impulse to inspect bending wave propagation */
  public applySwingImpulse(dir = 1) {
    for (let i = 2; i < this.nodeCount; i++) {
      const t = i / (this.nodeCount - 1);
      const kick = Math.sin(t * Math.PI) * 0.055 * dir;
      this.nodes[i].prev.x -= kick;
      this.nodes[i].prev.z -= kick * 0.35;
    }
  }

  public grabClosestNode(worldPoint: THREE.Vector3) {
    let bestIdx = this.nodeCount - 1;
    let bestDist = Infinity;
    for (let i = 1; i < this.nodeCount; i++) {
      const d = this.nodes[i].pos.distanceToSquared(worldPoint);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.grabbedIndex = bestIdx;
    this.grabTarget.copy(worldPoint);
  }

  public moveGrabbedNode(worldPoint: THREE.Vector3) {
    if (this.grabbedIndex >= 0) {
      this.grabTarget.copy(worldPoint);
    }
  }

  public releaseGrab() {
    this.grabbedIndex = -1;
  }

  public step(dt: number, config: StrapConfig) {
    const clampedDt = Math.min(dt, 0.032);
    this.elapsed += clampedDt;
    const substeps = 4;
    const subDt = clampedDt / substeps;
    const subDtSq = subDt * subDt;

    // Ease anchor Y gently back toward rest height after pullUp
    const ease = 1 - Math.exp(-5.5 * clampedDt);
    this.anchorTargetY = THREE.MathUtils.lerp(this.anchorTargetY, this.anchorY, 1 - Math.exp(-1.8 * clampedDt));
    this.nodes[0].pos.x = this.anchorX;
    this.nodes[0].pos.y = THREE.MathUtils.lerp(this.nodes[0].pos.y, this.anchorTargetY, ease);
    this.nodes[0].pos.z = this.anchorZ;
    this.nodes[0].prev.copy(this.nodes[0].pos);

    const damping = config.damping;
    const gravity = config.gravity;
    const stiffness = config.stiffness;
    const bending = config.flexBending;

    // Subtle ambient air current so the hanging leather feels alive
    const breezeX = Math.sin(this.elapsed * 1.15) * 0.12;
    const breezeZ = Math.cos(this.elapsed * 0.85) * 0.08;

    for (let s = 0; s < substeps; s++) {
      // 1. Verlet integration
      for (let i = 1; i < this.nodeCount; i++) {
        const n = this.nodes[i];
        if (n.pinned) continue;

        const vx = (n.pos.x - n.prev.x) * damping;
        const vy = (n.pos.y - n.prev.y) * damping;
        const vz = (n.pos.z - n.prev.z) * damping;

        n.prev.copy(n.pos);

        // Weighted leather mass + subtle ambient air movement
        n.pos.x += vx + (breezeX / n.mass) * subDtSq;
        n.pos.y += vy - gravity * subDtSq;
        n.pos.z += vz + (breezeZ / n.mass) * subDtSq;

        // Soft floor collision
        if (n.pos.y < -2.2) {
          n.pos.y = -2.2;
        }
      }

      // Apply interactive drag target with spring-elastic pull
      if (this.grabbedIndex > 0) {
        const gn = this.nodes[this.grabbedIndex];
        gn.pos.lerp(this.grabTarget, 0.55);
      }

      // 2. Distance (stretch) & Bending (leather stiffness) constraints
      const iterations = 10;
      for (let iter = 0; iter < iterations; iter++) {
        // Stretch constraints between adjacent nodes
        for (let i = 0; i < this.nodeCount - 1; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          _delta.subVectors(b.pos, a.pos);
          const dist = _delta.length();
          if (dist < 1e-6) continue;

          // Allow slight elastic leather stretch when stiffness < 1
          const diff = (dist - this.segmentLen) / dist;
          const k = stiffness;
          const invMassA = a.pinned ? 0 : 1 / a.mass;
          const invMassB = b.pinned ? 0 : 1 / b.mass;
          const sumInv = invMassA + invMassB;
          if (sumInv === 0) continue;

          _corr.copy(_delta).multiplyScalar(diff * k);
          if (!a.pinned) a.pos.addScaledVector(_corr, invMassA / sumInv);
          if (!b.pinned) b.pos.addScaledVector(_corr, -invMassB / sumInv);
        }

        // Second-order bending constraints (gives genuine thick leather flex instead of limp string)
        const bendRest = this.segmentLen * 2.0;
        for (let i = 0; i < this.nodeCount - 2; i++) {
          const a = this.nodes[i];
          const b = this.nodes[i + 1];
          const c = this.nodes[i + 2];

          // Push middle node slightly toward midpoint of (a, c)
          _mid.addVectors(a.pos, c.pos).multiplyScalar(0.5);
          _corr.subVectors(_mid, b.pos).multiplyScalar(bending * 0.085);
          if (!b.pinned) b.pos.add(_corr);

          // Prevent sharp over-kinking
          _delta.subVectors(c.pos, a.pos);
          const d2 = _delta.length();
          if (d2 > 1e-5 && d2 < bendRest * 0.88) {
            const push = ((bendRest * 0.88 - d2) / d2) * bending * 0.14;
            if (!a.pinned) a.pos.addScaledVector(_delta, -push * 0.5);
            if (!c.pinned) c.pos.addScaledVector(_delta, push * 0.5);
          }
        }
      }
    }
  }

  /**
   * Rebuilds the 3D thick beveled leather strap ribbon geometry + dual saddle-stitch tracks
   * using a twist-free parallel transport frame along the Verlet spine.
   */
  public updateRibbonGeometry(
    ribbonGeo: THREE.BufferGeometry,
    stitchGeo: THREE.BufferGeometry,
    config: StrapConfig,
  ): { bottomPos: THREE.Vector3; bottomQuat: THREE.Quaternion; topPos: THREE.Vector3 } {
    const N = this.nodeCount;
    // Scale width & thickness cleanly to scene units
    const halfW = (config.widthMm / 100) * 0.92;
    const halfT = (config.thicknessMm / 100) * 0.72;

    // 8-point rounded-bevel rectangular cross-section (for crisp specular edge catch)
    const bevel = Math.min(halfW * 0.16, halfT * 0.35);
    const profile: Array<[number, number]> = [
      [-halfW + bevel, halfT],
      [halfW - bevel, halfT],
      [halfW, halfT - bevel],
      [halfW, -halfT + bevel],
      [halfW - bevel, -halfT],
      [-halfW + bevel, -halfT],
      [-halfW, -halfT + bevel],
      [-halfW, halfT - bevel],
    ];
    const P = profile.length;

    const posAttr = ribbonGeo.attributes.position as THREE.BufferAttribute;
    const positions = posAttr.array as Float32Array;
    const stitchAttr = stitchGeo.attributes.position as THREE.BufferAttribute;
    const stitchPos = stitchAttr.array as Float32Array;

    // Initial frame at anchor: strap faces +Z, width along +X, tangent along -Y
    _normal.set(0, 0, 1);
    _tan.subVectors(this.nodes[1].pos, this.nodes[0].pos).normalize();
    _binormal.crossVectors(_normal, _tan).normalize();
    if (_binormal.lengthSq() < 0.01) _binormal.set(1, 0, 0);
    _normal.crossVectors(_tan, _binormal).normalize();

    let lastQuat = new THREE.Quaternion();

    for (let i = 0; i < N; i++) {
      if (i > 0 && i < N - 1) {
        _nextTan.subVectors(this.nodes[i + 1].pos, this.nodes[i - 1].pos).normalize();
      } else if (i === N - 1) {
        _nextTan.subVectors(this.nodes[i].pos, this.nodes[i - 1].pos).normalize();
      } else {
        _nextTan.copy(_tan);
      }

      // Parallel transport frame update to avoid gimbal-lock twist
      const dot = THREE.MathUtils.clamp(_tan.dot(_nextTan), -1, 1);
      if (dot < 0.99999) {
        _rotAxis.crossVectors(_tan, _nextTan);
        if (_rotAxis.lengthSq() > 1e-8) {
          _rotAxis.normalize();
          _rotQuat.setFromAxisAngle(_rotAxis, Math.acos(dot));
          _normal.applyQuaternion(_rotQuat).normalize();
        }
      }
      _tan.copy(_nextTan);
      _binormal.crossVectors(_normal, _tan).normalize();
      _normal.crossVectors(_tan, _binormal).normalize();

      const center = this.nodes[i].pos;
      for (let p = 0; p < P; p++) {
        const px = profile[p][0];
        const pz = profile[p][1];
        const vIdx = (i * (P + 1) + p) * 3;
        positions[vIdx] = center.x + _binormal.x * px + _normal.x * pz;
        positions[vIdx + 1] = center.y + _binormal.y * px + _normal.y * pz;
        positions[vIdx + 2] = center.z + _binormal.z * px + _normal.z * pz;
      }
      // Seam duplicate vertex for clean UV wrap
      const seamIdx = (i * (P + 1) + P) * 3;
      const firstIdx = i * (P + 1) * 3;
      positions[seamIdx] = positions[firstIdx];
      positions[seamIdx + 1] = positions[firstIdx + 1];
      positions[seamIdx + 2] = positions[firstIdx + 2];

      // Saddle stitch tracks inset from both edges on front (+normal) and back (-normal)
      const insetX = halfW * 0.72;
      const liftZ = halfT + 0.004;
      const sBase = i * 4 * 3;
      // Front-left
      stitchPos[sBase] = center.x - _binormal.x * insetX + _normal.x * liftZ;
      stitchPos[sBase + 1] = center.y - _binormal.y * insetX + _normal.y * liftZ;
      stitchPos[sBase + 2] = center.z - _binormal.z * insetX + _normal.z * liftZ;
      // Front-right
      stitchPos[sBase + 3] = center.x + _binormal.x * insetX + _normal.x * liftZ;
      stitchPos[sBase + 4] = center.y + _binormal.y * insetX + _normal.y * liftZ;
      stitchPos[sBase + 5] = center.z + _binormal.z * insetX + _normal.z * liftZ;
      // Back-left
      stitchPos[sBase + 6] = center.x - _binormal.x * insetX - _normal.x * liftZ;
      stitchPos[sBase + 7] = center.y - _binormal.y * insetX - _normal.y * liftZ;
      stitchPos[sBase + 8] = center.z - _binormal.z * insetX - _normal.z * liftZ;
      // Back-right
      stitchPos[sBase + 9] = center.x + _binormal.x * insetX - _normal.x * liftZ;
      stitchPos[sBase + 10] = center.y + _binormal.y * insetX - _normal.y * liftZ;
      stitchPos[sBase + 11] = center.z + _binormal.z * insetX - _normal.z * liftZ;

      if (i === N - 1) {
        // Build orthonormal basis where -Y is strap tangent (downward), +X is width, +Z is face normal
        _basisMat.makeBasis(_binormal, _tan.clone().negate(), _normal);
        lastQuat.setFromRotationMatrix(_basisMat);
      }
    }

    posAttr.needsUpdate = true;
    ribbonGeo.computeVertexNormals();
    ribbonGeo.computeBoundingSphere();

    stitchAttr.needsUpdate = true;
    stitchGeo.computeBoundingSphere();

    return {
      bottomPos: this.nodes[N - 1].pos.clone(),
      bottomQuat: lastQuat,
      topPos: this.nodes[0].pos.clone(),
    };
  }
}

export function createEmptyRibbonGeometry(nodeCount: number): THREE.BufferGeometry {
  const P = 8;
  const cols = P + 1;
  const vertCount = nodeCount * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < nodeCount; i++) {
    const vCoord = (i / (nodeCount - 1)) * 4.0;
    for (let p = 0; p < cols; p++) {
      const idx = i * cols + p;
      uvs[idx * 2] = p / P;
      uvs[idx * 2 + 1] = vCoord;
    }
  }

  for (let i = 0; i < nodeCount - 1; i++) {
    for (let p = 0; p < P; p++) {
      const a = i * cols + p;
      const b = a + 1;
      const c = (i + 1) * cols + p;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('uv2', new THREE.BufferAttribute(uvs.slice(), 2));
  geo.setIndex(indices);
  return geo;
}

export function createEmptyStitchGeometry(nodeCount: number): THREE.BufferGeometry {
  // 4 tracks × (nodeCount - 1) segments -> LineSegments pairs (2 vertices per segment, dashed every other step)
  const positions = new Float32Array(nodeCount * 4 * 3);
  const indices: number[] = [];
  for (let i = 0; i < nodeCount - 1; i++) {
    if (i % 2 === 0) {
      for (let track = 0; track < 4; track++) {
        indices.push(i * 4 + track, (i + 1) * 4 + track);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}
