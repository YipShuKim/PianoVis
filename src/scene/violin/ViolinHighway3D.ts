import * as THREE from 'three';
import type { ViolinNotePlan, ViolinVisualizerSettings } from '../../types/violin';
import {
  FINGERBOARD_SLOPE_ANGLE,
  VIOLIN_STRING_COLORS,
  clamp,
  getStringPointAtSemitone,
} from './ViolinGeometry3D';

const ANTICIPATION_POOL_SIZE = 24;
const BASE_LOOKAHEAD_BEATS = 1.8;

function createInstancedCueMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mat.customProgramCacheKey = () => 'pianovis-violin-cue-instanced-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aInstanceOpacity;\nvarying float vInstanceOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstanceOpacity = aInstanceOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vInstanceOpacity;')
      .replace('#include <opacitymap_fragment>', '#include <opacitymap_fragment>\ndiffuseColor.a *= vInstanceOpacity;');
  };
  return mat;
}

/**
 * Refined violinist-native on-fingerboard anticipation cues.
 * Renders translucent target rings directly on the ebony fingerboard at the exact
 * `(stringIndex, semitoneOffset)` stop position ~1.8 beats before attack, smoothly
 * contracting onto the finger point as the beat arrives.
 * Batched into 2 `InstancedMesh` draw calls (outer rings + core dots).
 */
export class ViolinHighway3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly outerMesh: THREE.InstancedMesh;
  private readonly outerMat: THREE.MeshBasicMaterial;
  private readonly outerOpacityAttr: THREE.InstancedBufferAttribute;
  private readonly coreMesh: THREE.InstancedMesh;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly coreOpacityAttr: THREE.InstancedBufferAttribute;
  private readonly slopeQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(FINGERBOARD_SLOPE_ANGLE, 0, 0),
  );
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpColor = new THREE.Color();
  private themeOpacityScale = 1.0;

  constructor(_maxAnisotropy = 4) {
    this.group.name = 'ViolinAnticipationCues3D';

    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.036, 0.049, 28));
    ringGeo.rotateX(-Math.PI / 2);
    this.outerOpacityAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(ANTICIPATION_POOL_SIZE),
      1,
    );
    this.outerOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    ringGeo.setAttribute('aInstanceOpacity', this.outerOpacityAttr);

    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.022, 18));
    dotGeo.rotateX(-Math.PI / 2);
    this.coreOpacityAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(ANTICIPATION_POOL_SIZE),
      1,
    );
    this.coreOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    dotGeo.setAttribute('aInstanceOpacity', this.coreOpacityAttr);

    this.outerMat = this.trackMat(createInstancedCueMaterial());
    this.outerMesh = new THREE.InstancedMesh(ringGeo, this.outerMat, ANTICIPATION_POOL_SIZE);
    this.outerMesh.name = 'ViolinCueOuterRingsInstanced';
    this.outerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.outerMesh.frustumCulled = false;
    this.outerMesh.renderOrder = 8;
    this.outerMesh.count = 0;
    this.outerMesh.visible = false;

    this.coreMat = this.trackMat(createInstancedCueMaterial());
    this.coreMesh = new THREE.InstancedMesh(dotGeo, this.coreMat, ANTICIPATION_POOL_SIZE);
    this.coreMesh.name = 'ViolinCueCoreDotsInstanced';
    this.coreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coreMesh.frustumCulled = false;
    this.coreMesh.renderOrder = 9;
    this.coreMesh.count = 0;
    this.coreMesh.visible = false;

    // Seed initial colors so instanceColor attribute is allocated before first compile
    this.tmpColor.setHex(0x38bdf8);
    this.tmpMatrix.identity();
    for (let i = 0; i < ANTICIPATION_POOL_SIZE; i++) {
      this.outerMesh.setMatrixAt(i, this.tmpMatrix);
      this.outerMesh.setColorAt(i, this.tmpColor);
      this.coreMesh.setMatrixAt(i, this.tmpMatrix);
      this.coreMesh.setColorAt(i, this.tmpColor);
    }
    this.outerMesh.instanceMatrix.needsUpdate = true;
    if (this.outerMesh.instanceColor) {
      this.outerMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.outerMesh.instanceColor.needsUpdate = true;
    }
    this.coreMesh.instanceMatrix.needsUpdate = true;
    if (this.coreMesh.instanceColor) {
      this.coreMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.coreMesh.instanceColor.needsUpdate = true;
    }

    this.group.add(this.outerMesh, this.coreMesh);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.themeOpacityScale = theme === 'light' ? 0.88 : 1.0;
    const blend = theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.outerMat.blending = blend;
    this.coreMat.blending = blend;
    this.outerMat.needsUpdate = true;
    this.coreMat.needsUpdate = true;
  }

  public update(
    _dt: number,
    currentBeat: number,
    _effectiveBpm: number,
    plans: ViolinNotePlan[],
    settings: ViolinVisualizerSettings,
  ): boolean {
    const enabled = settings.showNoteHighway;
    this.group.visible = enabled;
    if (!enabled) {
      this.outerMesh.count = 0;
      this.outerMesh.visible = false;
      this.coreMesh.count = 0;
      this.coreMesh.visible = false;
      return false;
    }

    const speedScale = clamp(settings.highwaySpeed || 1.0, 0.5, 2.0);
    const lookahead = BASE_LOOKAHEAD_BEATS / Math.sqrt(speedScale);
    let slotIdx = 0;

    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i];
      const lead = plan.startBeat - currentBeat;
      if (lead < -0.05) continue;
      if (lead > lookahead) break;
      if (slotIdx >= ANTICIPATION_POOL_SIZE) break;

      const u = clamp(1 - lead / lookahead, 0, 1); // 0 = far upcoming, 1 = attack moment
      const eased = u * u * (3 - 2 * u);

      getStringPointAtSemitone(plan.stringIndex, plan.semitoneOffset, this.tmpPos);
      this.tmpPos.y += 0.008;

      const colorHex = VIOLIN_STRING_COLORS[plan.stringIndex];
      this.tmpColor.setHex(colorHex);

      // Ring contracts smoothly from 2.45x radius down to 0.95x onto the finger stop point
      const ringScale = 2.45 - eased * 1.5;
      this.tmpScale.set(ringScale, 1, ringScale);
      this.tmpMatrix.compose(this.tmpPos, this.slopeQuat, this.tmpScale);
      this.outerMesh.setMatrixAt(slotIdx, this.tmpMatrix);
      this.outerMesh.setColorAt(slotIdx, this.tmpColor);
      this.outerOpacityAttr.setX(
        slotIdx,
        Math.sin(u * Math.PI * 0.85) * 0.82 * this.themeOpacityScale,
      );

      // Subtle center dot grows gently as attack approaches
      const dotScale = 0.35 + eased * 0.72;
      this.tmpPos.y += 0.002;
      this.tmpScale.set(dotScale, 1, dotScale);
      this.tmpMatrix.compose(this.tmpPos, this.slopeQuat, this.tmpScale);
      this.coreMesh.setMatrixAt(slotIdx, this.tmpMatrix);
      this.coreMesh.setColorAt(slotIdx, this.tmpColor);
      this.coreOpacityAttr.setX(slotIdx, eased * 0.55 * this.themeOpacityScale);

      slotIdx++;
    }

    this.outerMesh.count = slotIdx;
    this.outerMesh.visible = slotIdx > 0;
    this.coreMesh.count = slotIdx;
    this.coreMesh.visible = slotIdx > 0;

    if (slotIdx > 0) {
      this.outerMesh.instanceMatrix.needsUpdate = true;
      if (this.outerMesh.instanceColor) this.outerMesh.instanceColor.needsUpdate = true;
      this.outerOpacityAttr.needsUpdate = true;

      this.coreMesh.instanceMatrix.needsUpdate = true;
      if (this.coreMesh.instanceColor) this.coreMesh.instanceColor.needsUpdate = true;
      this.coreOpacityAttr.needsUpdate = true;
    }

    return slotIdx > 0;
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
