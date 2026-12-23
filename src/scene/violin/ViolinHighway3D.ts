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

function createInstancedOpacityMaterial(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mat.customProgramCacheKey = () => 'pianovis-violin-highway-instanced-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aInstanceOpacity;
varying float vInstanceOpacity;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vInstanceOpacity = aInstanceOpacity;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vInstanceOpacity;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `diffuseColor.a *= vInstanceOpacity;
#include <opaque_fragment>`,
      );
  };
  return mat;
}

/**
 * Refined violinist-native on-fingerboard anticipation cues.
 * Renders up to 24 translucent target rings directly on the ebony fingerboard at the exact
 * `(stringIndex, semitoneOffset)` stop position ~1.8 beats before attack, batched into 2
 * GPU InstancedMeshes (outer ring + core dot = 2 draw calls total instead of 48).
 */
export class ViolinHighway3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly outerMesh: THREE.InstancedMesh;
  private readonly coreMesh: THREE.InstancedMesh;
  private readonly outerMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly outerOpacities: Float32Array;
  private readonly coreOpacities: Float32Array;
  private readonly outerOpacityAttr: THREE.InstancedBufferAttribute;
  private readonly coreOpacityAttr: THREE.InstancedBufferAttribute;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(FINGERBOARD_SLOPE_ANGLE, 0, 0),
  );
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpColor = new THREE.Color();
  private themeOpacityScale = 1.0;
  private lastBeat = Number.NaN;
  private lastPlansRef: ViolinNotePlan[] | null = null;
  private lastSpeedScale = Number.NaN;
  private lastActiveCount = 0;

  constructor(_maxAnisotropy = 4) {
    this.group.name = 'ViolinAnticipationCues3D';

    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.036, 0.049, 24));
    ringGeo.rotateX(-Math.PI / 2);
    this.outerOpacities = new Float32Array(ANTICIPATION_POOL_SIZE);
    this.outerOpacityAttr = new THREE.InstancedBufferAttribute(this.outerOpacities, 1);
    this.outerOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    ringGeo.setAttribute('aInstanceOpacity', this.outerOpacityAttr);

    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.022, 16));
    dotGeo.rotateX(-Math.PI / 2);
    this.coreOpacities = new Float32Array(ANTICIPATION_POOL_SIZE);
    this.coreOpacityAttr = new THREE.InstancedBufferAttribute(this.coreOpacities, 1);
    this.coreOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    dotGeo.setAttribute('aInstanceOpacity', this.coreOpacityAttr);

    this.outerMat = this.trackMat(createInstancedOpacityMaterial());
    this.coreMat = this.trackMat(createInstancedOpacityMaterial());

    this.outerMesh = new THREE.InstancedMesh(ringGeo, this.outerMat, ANTICIPATION_POOL_SIZE);
    this.outerMesh.count = 0;
    this.outerMesh.visible = false;
    this.outerMesh.frustumCulled = false;
    this.outerMesh.renderOrder = 8;
    this.outerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this.coreMesh = new THREE.InstancedMesh(dotGeo, this.coreMat, ANTICIPATION_POOL_SIZE);
    this.coreMesh.count = 0;
    this.coreMesh.visible = false;
    this.coreMesh.frustumCulled = false;
    this.coreMesh.renderOrder = 9;
    this.coreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Initialize instanceColor buffer once so Three.js binds USE_INSTANCING_COLOR from first compile
    this.tmpColor.setHex(0xffffff);
    for (let i = 0; i < ANTICIPATION_POOL_SIZE; i++) {
      this.outerMesh.setColorAt(i, this.tmpColor);
      this.coreMesh.setColorAt(i, this.tmpColor);
    }
    if (this.outerMesh.instanceColor) {
      this.outerMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    if (this.coreMesh.instanceColor) {
      this.coreMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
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
    this.lastBeat = Number.NaN;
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
    if (!enabled) return false;

    const speedScale = clamp(settings.highwaySpeed || 1.0, 0.5, 2.0);
    if (
      plans === this.lastPlansRef &&
      Math.abs(currentBeat - this.lastBeat) < 1e-6 &&
      speedScale === this.lastSpeedScale
    ) {
      return this.lastActiveCount > 0;
    }
    this.lastPlansRef = plans;
    this.lastBeat = currentBeat;
    this.lastSpeedScale = speedScale;

    const lookahead = BASE_LOOKAHEAD_BEATS / Math.sqrt(speedScale);
    let slotIdx = 0;

    const minBeat = currentBeat - 0.05;
    let lo = 0;
    let hi = plans.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (plans[mid].startBeat < minBeat) lo = mid + 1;
      else hi = mid;
    }

    for (let i = lo; i < plans.length; i++) {
      const plan = plans[i];
      const lead = plan.startBeat - currentBeat;
      if (lead > lookahead) break;
      if (slotIdx >= ANTICIPATION_POOL_SIZE) break;

      const u = clamp(1 - lead / lookahead, 0, 1);
      const eased = u * u * (3 - 2 * u);

      getStringPointAtSemitone(plan.stringIndex, plan.semitoneOffset, this.tmpPos);
      this.tmpPos.y += 0.008;

      this.tmpColor.setHex(VIOLIN_STRING_COLORS[plan.stringIndex]);

      const ringScale = 2.45 - eased * 1.5;
      this.tmpScale.set(ringScale, ringScale, 1);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.outerMesh.setMatrixAt(slotIdx, this.tmpMatrix);
      this.outerMesh.setColorAt(slotIdx, this.tmpColor);
      this.outerOpacities[slotIdx] =
        Math.sin(u * Math.PI * 0.85) * 0.82 * this.themeOpacityScale;

      this.tmpPos.y += 0.002;
      const dotScale = 0.35 + eased * 0.72;
      this.tmpScale.set(dotScale, dotScale, 1);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.coreMesh.setMatrixAt(slotIdx, this.tmpMatrix);
      this.coreMesh.setColorAt(slotIdx, this.tmpColor);
      this.coreOpacities[slotIdx] = eased * 0.55 * this.themeOpacityScale;

      slotIdx++;
    }

    this.outerMesh.count = slotIdx;
    this.coreMesh.count = slotIdx;
    const hasVisible = slotIdx > 0;
    this.outerMesh.visible = hasVisible;
    this.coreMesh.visible = hasVisible;

    if (hasVisible) {
      this.outerMesh.instanceMatrix.needsUpdate = true;
      this.coreMesh.instanceMatrix.needsUpdate = true;
      if (this.outerMesh.instanceColor) this.outerMesh.instanceColor.needsUpdate = true;
      if (this.coreMesh.instanceColor) this.coreMesh.instanceColor.needsUpdate = true;
      this.outerOpacityAttr.needsUpdate = true;
      this.coreOpacityAttr.needsUpdate = true;
    }

    this.lastActiveCount = slotIdx;
    return hasVisible;
  }

  public dispose(): void {
    this.outerMesh.dispose();
    this.coreMesh.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
