import * as THREE from 'three';
import type { ViolinNotePlan, ViolinVisualizerSettings } from '../../types/violin';
import {
  FINGERBOARD_SLOPE_ANGLE,
  VIOLIN_STRING_COLORS,
  clamp,
  getStringPointAtSemitone,
} from './ViolinGeometry3D';

const ANTICIPATION_POOL_SIZE = 16;
const BASE_LOOKAHEAD_BEATS = 1.8;

interface AnticipationSlot {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  coreDot: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
}

/**
 * Refined violinist-native on-fingerboard anticipation cues.
 * Renders translucent target rings directly on the ebony fingerboard at the exact
 * `(stringIndex, semitoneOffset)` stop position ~1.8 beats before attack, smoothly
 * contracting onto the finger point as the beat arrives.
 */
export class ViolinHighway3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: AnticipationSlot[] = [];
  private readonly tmpPos = new THREE.Vector3();
  private themeOpacityScale = 1.0;

  constructor(_maxAnisotropy = 4) {
    this.group.name = 'ViolinAnticipationCues3D';

    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.036, 0.049, 28));
    ringGeo.rotateX(-Math.PI / 2);

    const dotGeo = this.trackGeo(new THREE.CircleGeometry(0.022, 18));
    dotGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < ANTICIPATION_POOL_SIZE; i++) {
      const slotGroup = new THREE.Group();
      slotGroup.visible = false;

      const outerMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      const outerRing = new THREE.Mesh(ringGeo, outerMat);
      outerRing.rotation.x = FINGERBOARD_SLOPE_ANGLE;
      outerRing.renderOrder = 8;
      slotGroup.add(outerRing);

      const coreMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      const coreDot = new THREE.Mesh(dotGeo, coreMat);
      coreDot.rotation.x = FINGERBOARD_SLOPE_ANGLE;
      coreDot.position.y = 0.002;
      coreDot.renderOrder = 9;
      slotGroup.add(coreDot);

      this.group.add(slotGroup);
      this.slots.push({
        group: slotGroup,
        outerRing,
        outerMat,
        coreDot,
        coreMat,
      });
    }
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
    for (const s of this.slots) {
      s.outerMat.blending = blend;
      s.coreMat.blending = blend;
      s.outerMat.needsUpdate = true;
      s.coreMat.needsUpdate = true;
    }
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

      const slot = this.slots[slotIdx++];
      slot.group.visible = true;

      getStringPointAtSemitone(plan.stringIndex, plan.semitoneOffset, this.tmpPos);
      slot.group.position.set(this.tmpPos.x, this.tmpPos.y + 0.008, this.tmpPos.z);

      const colorHex = VIOLIN_STRING_COLORS[plan.stringIndex];
      slot.outerMat.color.setHex(colorHex);
      slot.coreMat.color.setHex(colorHex);

      // Ring contracts smoothly from 2.4x radius down to 0.95x onto the finger stop point
      const ringScale = 2.45 - eased * 1.5;
      slot.outerRing.scale.set(ringScale, ringScale, 1);
      slot.outerMat.opacity = Math.sin(u * Math.PI * 0.85) * 0.82 * this.themeOpacityScale;

      // Subtle center dot grows gently as attack approaches
      const dotScale = 0.35 + eased * 0.72;
      slot.coreDot.scale.set(dotScale, dotScale, 1);
      slot.coreMat.opacity = eased * 0.55 * this.themeOpacityScale;
    }

    for (let i = slotIdx; i < ANTICIPATION_POOL_SIZE; i++) {
      this.slots[i].group.visible = false;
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
