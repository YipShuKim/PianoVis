import * as THREE from 'three';
import type { DrumNotePlan } from '../../types/drums';
import {
  HIHAT_PEDAL_HINGE_POS,
  HIHAT_PEDAL_LENGTH,
  HIHAT_PEDAL_YAW,
  KICK_PEDAL_HINGE_POS,
  KICK_PEDAL_LENGTH,
  getHiHatPedalWorldPose,
  getKickPedalWorldPose,
  type DrumKitHandles,
} from './DrumGeometry3D';

export interface DrumFeetState {
  kickDepress01: number;
  hihatOpenness01: number;
  rightFootWorld: THREE.Vector3;
  leftFootWorld: THREE.Vector3;
  kickPedalSurfaceWorld: THREE.Vector3;
  hihatPedalSurfaceWorld: THREE.Vector3;
}

/**
 * Pure kinematic evaluation for kick pedal depression and hi-hat openness.
 * Strict zero-vibration hold when paused/stopped.
 */
export function evaluatePedalKinematics(
  currentBeat: number,
  effectiveBpm: number,
  isPlaying: boolean,
  kickBeats: readonly number[],
  hihatEvents: readonly { startBeat: number; openness: number; isPedalHit: boolean }[],
  manualKickAgeSec: number | null,
  manualHiHatAgeSec: number | null,
): { kickDepress01: number; hihatOpenness01: number } {
  const secPerBeat = 60 / Math.max(20, effectiveBpm || 120);

  // --- Kick pedal depression ---
  let kickDepress01 = 0;
  if (manualKickAgeSec !== null && manualKickAgeSec >= 0 && manualKickAgeSec < 0.24) {
    if (manualKickAgeSec < 0.025) {
      kickDepress01 = manualKickAgeSec / 0.025;
    } else {
      const u = (manualKickAgeSec - 0.025) / 0.215;
      kickDepress01 = Math.max(0, Math.pow(1 - u, 2.2));
    }
  } else if (isPlaying && kickBeats.length > 0) {
    // Binary search last kickBeat <= currentBeat + 0.055 / secPerBeat
    const maxBeat = currentBeat + 0.055 / secPerBeat;
    let lo = 0;
    let hi = kickBeats.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (kickBeats[mid] <= maxBeat) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo - 1; i >= 0; i--) {
      const dtSec = (currentBeat - kickBeats[i]) * secPerBeat;
      if (dtSec >= -0.055 && dtSec <= 0.19) {
        if (dtSec < 0) {
          // Heel-up anticipation plunging right onto beat
          const u = 1 + dtSec / 0.055;
          kickDepress01 = u * u;
        } else {
          // Instant impact -> snappy spring rebound
          const u = dtSec / 0.19;
          kickDepress01 = Math.max(0, Math.pow(1 - u, 2.1));
        }
        break;
      }
      if (dtSec > 0.25) break;
    }
  }

  // --- Hi-Hat openness (1 = open/pedal up, 0 = tightly closed/pedal down) ---
  let hihatOpenness01 = 0.0;
  if (manualHiHatAgeSec !== null && manualHiHatAgeSec >= 0 && manualHiHatAgeSec < 0.30) {
    hihatOpenness01 = 0.0;
  } else if (hihatEvents.length > 0) {
    let targetOpen = 0.0;
    const limitBeat = currentBeat + 0.005;
    let lo = 0;
    let hi = hihatEvents.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (hihatEvents[mid].startBeat <= limitBeat) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) {
      targetOpen = hihatEvents[lo - 1].openness;
    }
    if (lo < hihatEvents.length) {
      const etaSec = (hihatEvents[lo].startBeat - currentBeat) * secPerBeat;
      if (isPlaying && etaSec > 0 && etaSec < 0.08) {
        const u = 1 - etaSec / 0.08;
        targetOpen = targetOpen + (hihatEvents[lo].openness - targetOpen) * u;
      }
    }
    hihatOpenness01 = Math.max(0, Math.min(1, targetOpen));
  }

  return { kickDepress01, hihatOpenness01 };
}

function createFresnelFootMaterial(
  colorHex: number,
  emissiveHex: number,
  rimColorHex: number,
  opacity: number,
  key: string,
): { material: THREE.MeshPhongMaterial; uniforms: { uRimBoost: { value: number }; uRimColor: { value: THREE.Color }; uOpacity: { value: number } } } {
  const uniforms = {
    uRimBoost: { value: 0 },
    uRimColor: { value: new THREE.Color(rimColorHex) },
    uOpacity: { value: opacity },
  };
  const material = new THREE.MeshPhongMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.24,
    specular: 0xffffff,
    shininess: 88,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  material.customProgramCacheKey = () => `pianovis-drum-foot-glass-v1-${key}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimBoost = uniforms.uRimBoost;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uOpacity = uniforms.uOpacity;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vLegHeight;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vLegHeight = position.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uRimBoost;
uniform vec3 uRimColor;
uniform float uOpacity;
varying float vLegHeight;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float pvNdv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
float pvOm = 1.0 - pvNdv;
float pvFresnel = pow(pvOm, 2.0);
float pvTopFade = 1.0 - smoothstep(0.24, 0.38, vLegHeight);
float pvAlpha = mix(0.42, 0.90, pvFresnel) * uOpacity * pvTopFade;
vec3 pvGlow = uRimColor * (1.12 + uRimBoost * 0.55);
outgoingLight = mix(outgoingLight * 0.80, pvGlow, pvFresnel * 0.82);
diffuseColor.a = clamp(pvAlpha, 0.0, 0.92);
#include <opaque_fragment>`,
      );
  };
  return { material, uniforms };
}

/**
 * Builds an anatomically sculpted translucent shoe/foot + ankle + lower calf mesh.
 * Local origin is the heel hinge contact center; forward toes extend along -Z.
 */
function buildSculptedFootMesh(
  material: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const foot = new THREE.Group();

  // Sole & forefoot arch (extruded rounded silhouette)
  const shape = new THREE.Shape();
  shape.moveTo(-0.032, 0.0);
  shape.quadraticCurveTo(-0.044, -0.10, -0.042, -0.165);
  shape.quadraticCurveTo(-0.038, -0.235, 0.0, -0.242);
  shape.quadraticCurveTo(0.038, -0.235, 0.042, -0.165);
  shape.quadraticCurveTo(0.044, -0.10, 0.032, 0.0);
  shape.quadraticCurveTo(0.0, 0.022, -0.032, 0.0);

  const soleGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 14,
  });
  // Right-hand rule around +X: (x, y, z) -> (x, -z, y) preserves outward normals.
  // Shape y in [-0.242..0] maps to z in [-0.242..0] (toes toward -Z forward).
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.translate(0, 0.044, 0);
  const soleMesh = new THREE.Mesh(soleGeo, material);
  soleMesh.renderOrder = 11;
  foot.add(soleMesh);
  disposables.push(soleGeo);

  // Sculpted upper vamp sloping smoothly from ankle to toe box
  const vampGeo = new THREE.SphereGeometry(0.044, 18, 14);
  vampGeo.scale(0.92, 0.72, 2.05);
  const vampMesh = new THREE.Mesh(vampGeo, material);
  vampMesh.position.set(0, 0.042, -0.105);
  vampMesh.rotation.x = 0.16;
  vampMesh.renderOrder = 11;
  foot.add(vampMesh);
  disposables.push(vampGeo);

  // Heel cup
  const heelGeo = new THREE.SphereGeometry(0.039, 16, 12);
  heelGeo.scale(0.88, 1.05, 1.15);
  const heelMesh = new THREE.Mesh(heelGeo, material);
  heelMesh.position.set(0, 0.044, -0.015);
  heelMesh.renderOrder = 11;
  foot.add(heelMesh);
  disposables.push(heelGeo);

  // Ankle & tapered lower calf rising slightly back toward drummer's knee
  const legPts = [
    new THREE.Vector2(0.032, 0.04),
    new THREE.Vector2(0.030, 0.10),
    new THREE.Vector2(0.038, 0.21),
    new THREE.Vector2(0.048, 0.31),
    new THREE.Vector2(0.052, 0.39),
  ];
  const legGeo = new THREE.LatheGeometry(legPts, 20);
  const legMesh = new THREE.Mesh(legGeo, material);
  legMesh.position.set(0, 0.02, -0.025);
  legMesh.rotation.x = -0.16; // gentle backward angle toward seated throne knee
  legMesh.renderOrder = 11;
  foot.add(legMesh);
  disposables.push(legGeo);

  return foot;
}

/**
 * Renders translucent Fresnel-glass sculpted left & right drummer feet/ankles/calves
 * physically locked onto the hi-hat and kick drum pedals, driving real mechanical linkage.
 */
export class DrumFeet3D {
  public readonly group = new THREE.Group();

  private readonly rightFootGroup: THREE.Group;
  private readonly leftFootGroup: THREE.Group;
  private readonly rightMat: THREE.MeshPhongMaterial;
  private readonly leftMat: THREE.MeshPhongMaterial;
  private readonly rightUniforms: { uRimBoost: { value: number }; uRimColor: { value: THREE.Color }; uOpacity: { value: number } };
  private readonly leftUniforms: { uRimBoost: { value: number }; uRimColor: { value: THREE.Color }; uOpacity: { value: number } };
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private kickBeats: number[] = [];
  private hihatEvents: Array<{ startBeat: number; openness: number; isPedalHit: boolean }> = [];
  private lastPlansRef: DrumNotePlan[] | null = null;
  private manualKickAgeSec: number | null = null;
  private manualHiHatAgeSec: number | null = null;

  public readonly state: DrumFeetState = {
    kickDepress01: 0,
    hihatOpenness01: 0,
    rightFootWorld: new THREE.Vector3(),
    leftFootWorld: new THREE.Vector3(),
    kickPedalSurfaceWorld: new THREE.Vector3(),
    hihatPedalSurfaceWorld: new THREE.Vector3(),
  };

  constructor() {
    this.group.name = 'DrumFeet3D';

    const rm = createFresnelFootMaterial(0xd97706, 0x92400e, 0xfef08a, 0.80, 'right');
    const lm = createFresnelFootMaterial(0x38bdf8, 0x0284c7, 0xbae6fd, 0.78, 'left');
    this.rightMat = rm.material;
    this.rightUniforms = rm.uniforms;
    this.leftMat = lm.material;
    this.leftUniforms = lm.uniforms;
    this.disposables.push(this.rightMat, this.leftMat);

    this.rightFootGroup = buildSculptedFootMesh(this.rightMat, this.disposables);
    this.rightFootGroup.name = 'DrumFoot_RF';
    this.leftFootGroup = buildSculptedFootMesh(this.leftMat, this.disposables);
    this.leftFootGroup.name = 'DrumFoot_LF';

    this.group.add(this.rightFootGroup, this.leftFootGroup);
  }

  public setPlans(plans: DrumNotePlan[]): void {
    if (plans === this.lastPlansRef) return;
    this.lastPlansRef = plans;
    this.kickBeats = [];
    this.hihatEvents = [];

    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (p.piece === 'kick' || p.limb === 'RF') {
        this.kickBeats.push(p.startBeat);
      }
      if (
        p.piece === 'hihat-closed' ||
        p.piece === 'hihat-open' ||
        p.piece === 'hihat-pedal' ||
        p.limb === 'LF'
      ) {
        const openness =
          p.piece === 'hihat-open'
            ? Math.max(0.65, p.hihatOpenness ?? 0.9)
            : p.piece === 'hihat-pedal' || p.piece === 'hihat-closed'
              ? Math.min(0.15, p.hihatOpenness ?? 0)
              : p.hihatOpenness ?? 0;
        this.hihatEvents.push({
          startBeat: p.startBeat,
          openness,
          isPedalHit: p.piece === 'hihat-pedal',
        });
      }
    }

    this.kickBeats.sort((a, b) => a - b);
    this.hihatEvents.sort((a, b) => a.startBeat - b.startBeat);
  }

  public triggerManualKick(): void {
    this.manualKickAgeSec = 0;
  }

  public triggerManualHiHatPedal(): void {
    this.manualHiHatAgeSec = 0;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    const isLight = theme === 'light';
    this.rightMat.color.setHex(isLight ? 0xb45309 : 0xf59e0b);
    this.rightUniforms.uRimColor.value.setHex(isLight ? 0xf59e0b : 0xfef08a);
    this.rightUniforms.uOpacity.value = isLight ? 0.84 : 0.80;

    this.leftMat.color.setHex(isLight ? 0x0284c7 : 0x38bdf8);
    this.leftUniforms.uRimColor.value.setHex(isLight ? 0x38bdf8 : 0xbae6fd);
    this.leftUniforms.uOpacity.value = isLight ? 0.82 : 0.78;
  }

  public update(
    dt: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    visible: boolean,
    kit: DrumKitHandles,
  ): boolean {
    this.group.visible = visible;

    let animating = false;
    if (this.manualKickAgeSec !== null) {
      this.manualKickAgeSec += dt;
      if (this.manualKickAgeSec >= 0.24) this.manualKickAgeSec = null;
      else animating = true;
    }
    if (this.manualHiHatAgeSec !== null) {
      this.manualHiHatAgeSec += dt;
      if (this.manualHiHatAgeSec >= 0.30) this.manualHiHatAgeSec = null;
      else animating = true;
    }

    const { kickDepress01, hihatOpenness01 } = evaluatePedalKinematics(
      currentBeat,
      effectiveBpm,
      isPlaying,
      this.kickBeats,
      this.hihatEvents,
      this.manualKickAgeSec,
      this.manualHiHatAgeSec,
    );
    this.state.kickDepress01 = kickDepress01;
    this.state.hihatOpenness01 = hihatOpenness01;

    // 1. Update Kick Pedal, Drive Chain, Beater & Right Foot
    const kp = getKickPedalWorldPose(kickDepress01);
    kit.kickPedalPivot.rotation.x = kp.angle;
    kit.kickBeaterPivot.rotation.x = kp.beaterAngle;
    const kickToeY = KICK_PEDAL_HINGE_POS.y + Math.sin(kp.angle) * KICK_PEDAL_LENGTH;
    kit.kickChainMesh.position.y = kickToeY + 0.045;
    kit.kickChainMesh.scale.y = Math.max(0.55, 1 - kickDepress01 * 0.25);

    this.rightFootGroup.position.copy(kp.hingePos).add(new THREE.Vector3(0, 0.004, 0));
    this.rightFootGroup.rotation.set(kp.angle, 0, 0, 'XYZ');
    this.rightUniforms.uRimBoost.value = kickDepress01 * 0.85;

    // Record exact world contact point of foot ball on pedal for kinematics audit
    this.state.kickPedalSurfaceWorld.copy(kp.ballPos);
    this.state.rightFootWorld
      .set(0, 0.012, -KICK_PEDAL_LENGTH * 0.72)
      .applyEuler(this.rightFootGroup.rotation)
      .add(this.rightFootGroup.position);

    // 2. Update Hi-Hat Pedal, Pull Rod, Upper Cymbal Height & Left Foot
    const hp = getHiHatPedalWorldPose(hihatOpenness01);
    kit.hihatPedalPivot.rotation.x = hp.angle;
    kit.hihatTopGroup.position.y = 0.014 + hp.topCymbalLift;
    kit.hihatPullRod.position.y = 0.90 + 0.08 + hp.topCymbalLift * 0.7;
    const hhToeY = Math.sin(hp.angle) * HIHAT_PEDAL_LENGTH;
    kit.hihatChainMesh.position.y = hhToeY + 0.042;

    this.leftFootGroup.position.copy(HIHAT_PEDAL_HINGE_POS).add(new THREE.Vector3(0, 0.004, 0));
    this.leftFootGroup.rotation.order = 'YXZ';
    this.leftFootGroup.rotation.y = HIHAT_PEDAL_YAW;
    this.leftFootGroup.rotation.x = hp.angle;
    this.leftUniforms.uRimBoost.value = (1 - hihatOpenness01) * 0.65;

    this.state.hihatPedalSurfaceWorld.copy(hp.ballPos);
    this.state.leftFootWorld
      .set(0, 0.012, -HIHAT_PEDAL_LENGTH * 0.72)
      .applyEuler(this.leftFootGroup.rotation)
      .add(this.leftFootGroup.position);

    return animating || isPlaying;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
