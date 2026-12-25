import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  BowDirection,
  ManualViolinNote,
  ViolinNotePlan,
  ViolinStringIndex,
  ViolinVisualizerSettings,
} from '../../types/violin';
import {
  cloneModelSharingResources,
  getCachedBowModelTemplate,
  isSharedViolinResource,
} from '../../utils/violinModelCache';
import {
  BOW_CONTACT_Z,
  VIOLIN_STRING_COLORS,
  clamp,
  getStringBowTiltAngle,
  getStringPointAtZ,
} from './ViolinGeometry3D';
import {
  REFERENCE_BOW_SPEED,
  createInitialBowKinematicState,
  sampleBowWeightProfile,
  selectActiveBowStroke,
  stepBowKinematics,
  type BowKinematicState,
} from '../../utils/violinBowPhysics';

/**
 * Exact measured hair bounds for `/models/violin/bow.glb` scaled by 0.092 (~7.14 world units = 71.4 cm):
 * After rotating +PI/2 around Y, frog sits at +X and tip sits at -X, with horsehair along Y = 0.
 */
const BOW_GLB_SCALE = 0.092;
const BOW_HAIR_RAW_Y = 3.73;
const FROG_HAIR_X = 31.4 * BOW_GLB_SCALE; // +2.889
const TIP_HAIR_X = -38.9 * BOW_GLB_SCALE; // -3.579
const HAIR_LENGTH = FROG_HAIR_X - TIP_HAIR_X; // 6.468 units
const ROSIN_PARTICLE_COUNT = 24;

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 250, 230, 1.0)');
  grad.addColorStop(0.32, 'rgba(251, 191, 36, 0.58)');
  grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.14)');
  grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface RosinParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class ViolinBow3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly glbMaterials: THREE.MeshPhongMaterial[] = [];
  private disposed = false;

  private readonly bowPivot = new THREE.Group();
  private readonly bowAssembly = new THREE.Group();

  // Subtle warm rosin friction shimmer & delicate sparks at string contact point
  private readonly contactGlowSprite: THREE.Sprite;
  private readonly contactGlowMat: THREE.SpriteMaterial;
  private readonly rosinParticles: RosinParticle[] = [];
  private readonly rosinPointsGeo: THREE.BufferGeometry;
  private readonly rosinPointsMat: THREE.PointsMaterial;
  private readonly rosinPoints: THREE.Points;
  private readonly rosinPositions: Float32Array;
  private rosinSpawnAccum = 0;

  // Smooth kinematic state
  private readonly kinematicState: BowKinematicState = createInitialBowKinematicState();
  private currentU = 0.16; // 0 = frog, 1 = tip
  private smoothedBowSpeed = 0; // instantaneous bow-lengths / sec
  private currentStringFloat = 1.5;
  private currentTilt = 0;
  private currentLiftY = 0.09;
  private currentContactZ = BOW_CONTACT_Z;
  private currentGlowOpacity = 0;
  private lastBowDir: BowDirection = 'down';
  private readonly subNoteBoundsBuffer: number[] = [];
  private readonly tmpContactPos = new THREE.Vector3();
  private readonly tmpContactPos2 = new THREE.Vector3();

  constructor(_maxAnisotropy = 4, onLoaded?: () => void) {
    this.group.name = 'ViolinBow3D';

    const glowTex = this.trackTex(createSoftGlowTexture());
    this.bowPivot.add(this.bowAssembly);
    this.group.add(this.bowPivot);

    // Load real 3D violin bow GLB
    this.loadBowGLB(onLoaded);

    // Subtle rosin friction glow at contact point
    this.contactGlowMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.contactGlowSprite = new THREE.Sprite(this.contactGlowMat);
    this.contactGlowSprite.scale.set(0.24, 0.24, 1);
    this.contactGlowSprite.renderOrder = 14;
    this.contactGlowSprite.visible = false;
    this.group.add(this.contactGlowSprite);

    // Delicate rosin dust/spark particles
    this.rosinPositions = new Float32Array(ROSIN_PARTICLE_COUNT * 3);
    for (let i = 0; i < ROSIN_PARTICLE_COUNT; i++) {
      this.rosinParticles.push({
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.36,
      });
      this.rosinPositions[i * 3 + 1] = -10;
    }
    this.rosinPointsGeo = this.trackGeo(new THREE.BufferGeometry());
    this.rosinPointsGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rosinPositions, 3),
    );
    this.rosinPointsMat = this.trackMat(
      new THREE.PointsMaterial({
        map: glowTex,
        color: 0xfde68a,
        size: 0.044,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.rosinPoints = new THREE.Points(this.rosinPointsGeo, this.rosinPointsMat);
    this.rosinPoints.frustumCulled = false;
    this.rosinPoints.visible = false;
    this.group.add(this.rosinPoints);

    this.applyBowTransform();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private loadBowGLB(onLoaded?: () => void): void {
    void getCachedBowModelTemplate()
      .then((template) => {
        if (this.disposed) return;
        const model = cloneModelSharingResources(template);
        // Align bow along X-axis (frog at +X, tip at -X) with horsehair ribbon on Y = 0
        model.scale.setScalar(BOW_GLB_SCALE);
        model.rotation.y = Math.PI / 2;
        model.position.set(0, -BOW_HAIR_RAW_Y * BOW_GLB_SCALE, 0);
        model.updateMatrixWorld(true);

        // Merge matte non-metallic bow parts (horsehair, ebony grip, leather frog) into 1 Lambert
        // draw call without PMREM; render varnished Pernambuco stick with Phong specular and keep
        // only the tiny silver fittings on PBR StandardMaterial (5 PBR draws -> 3 lightweight draws).
        const matteGeos: THREE.BufferGeometry[] = [];
        const matteMeshesToRemove: THREE.Mesh[] = [];
        const tmpColor = new THREE.Color();

        model.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          node.castShadow = false;
          node.receiveShadow = false;
          const name = node.name || '';
          const oldMats = Array.isArray(node.material) ? node.material : [node.material];
          for (const om of oldMats) {
            if (om && !isSharedViolinResource(om)) om.dispose();
          }

          if (name.includes('Object_5')) {
            // Varnished Pernambuco bow stick (glossy highlight without PMREM cubemap sampling)
            const stickMat = this.trackMat(
              new THREE.MeshPhongMaterial({
                color: 0x6e2110,
                specular: 0x6b3e26,
                shininess: 88,
              }),
            );
            node.material = stickMat;
          } else if (name.includes('Object_3')) {
            // Silver winding / ferrule / screw (234 tris, bright shadowless metallic sheen)
            const silverMat = new THREE.MeshPhongMaterial({
              color: 0xe6ecf2,
              specular: 0xffffff,
              shininess: 120,
              emissive: 0x3a434e,
              emissiveIntensity: 0.35,
            });
            node.material = silverMat;
            this.glbMaterials.push(silverMat);
            this.materials.push(silverMat);
          } else {
            // Matte non-metallic horsehair (Object_6), ebony frog (Object_4), leather grip (Object_2)
            const g = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
            for (const attrName of Object.keys(g.attributes)) {
              if (attrName !== 'position' && attrName !== 'normal') {
                g.deleteAttribute(attrName);
              }
            }
            g.applyMatrix4(node.matrixWorld);
            if (!g.attributes.normal) g.computeVertexNormals();

            if (name.includes('Object_6')) {
              tmpColor.setHex(0xfffcf2);
            } else if (name.includes('Object_4')) {
              tmpColor.setHex(0x1f1916);
            } else {
              tmpColor.setHex(0x15161b);
            }
            const vertCount = g.attributes.position.count;
            const colors = new Float32Array(vertCount * 3);
            for (let vi = 0; vi < vertCount; vi++) {
              colors[vi * 3] = tmpColor.r;
              colors[vi * 3 + 1] = tmpColor.g;
              colors[vi * 3 + 2] = tmpColor.b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            matteGeos.push(g);
            matteMeshesToRemove.push(node);
          }
        });

        if (matteGeos.length > 0) {
          const mergedMatte = mergeGeometries(matteGeos, false);
          for (const g of matteGeos) g.dispose();
          if (mergedMatte) {
            this.geometries.push(mergedMatte);
            const matteMat = this.trackMat(
              new THREE.MeshLambertMaterial({
                vertexColors: true,
                emissive: 0x161410,
                emissiveIntensity: 0.08,
              }),
            );
            const mergedMesh = new THREE.Mesh(mergedMatte, matteMat);
            mergedMesh.name = 'ViolinBowMatteBatch';
            mergedMesh.castShadow = false;
            mergedMesh.receiveShadow = false;
            this.bowAssembly.add(mergedMesh);
            for (const rm of matteMeshesToRemove) {
              rm.parent?.remove(rm);
            }
          }
        }

        this.bowAssembly.add(model);
        onLoaded?.();
      })
      .catch(() => {
        if (this.disposed) return;
        this.buildFallbackBow();
        onLoaded?.();
      });
  }

  private buildFallbackBow(): void {
    const stickMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x6e2110,
        specular: 0x6b3e26,
        shininess: 88,
        emissive: 0x240b05,
        emissiveIntensity: 0.22,
      }),
    );
    const hairMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xf8f4e8,
        specular: 0xffffff,
        shininess: 40,
        emissive: 0x302e28,
        emissiveIntensity: 0.16,
      }),
    );
    const stick = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(HAIR_LENGTH + 0.5, 0.04, 0.04)),
      stickMat,
    );
    stick.position.set(-0.2, 0.12, 0);
    const hair = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(HAIR_LENGTH, 0.012, 0.055)),
      hairMat,
    );
    hair.position.set((FROG_HAIR_X + TIP_HAIR_X) * 0.5, 0.006, 0);
    this.bowAssembly.add(stick, hair);
  }

  private applyBowTransform(): void {
    const lo = Math.floor(clamp(this.currentStringFloat, 0, 3)) as ViolinStringIndex;
    const hi = Math.min(3, lo + 1) as ViolinStringIndex;
    const frac = clamp(this.currentStringFloat - lo, 0, 1);

    getStringPointAtZ(lo, this.currentContactZ, this.tmpContactPos);
    if (frac > 0.001) {
      getStringPointAtZ(hi, this.currentContactZ, this.tmpContactPos2);
      this.tmpContactPos.lerp(this.tmpContactPos2, frac);
    }

    this.bowPivot.position.set(
      this.tmpContactPos.x,
      this.tmpContactPos.y + this.currentLiftY,
      this.tmpContactPos.z,
    );
    this.bowPivot.rotation.set(0.03, 0, this.currentTilt);

    const hairLocalX = FROG_HAIR_X - this.currentU * HAIR_LENGTH;
    this.bowAssembly.position.set(-hairLocalX, 0, 0);

    this.contactGlowSprite.position.set(
      this.tmpContactPos.x,
      this.tmpContactPos.y + 0.012,
      this.tmpContactPos.z,
    );
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.rosinPointsMat.opacity = theme === 'light' ? 0.52 : 0.74;
    const emissiveI = theme === 'light' ? 0.25 : 0.35;
    for (const m of this.glbMaterials) m.emissiveIntensity = emissiveI;
  }

  public update(
    dt: number,
    elapsedTime: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    activePlans: ViolinNotePlan[],
    manualNotes: ManualViolinNote[],
    settings: ViolinVisualizerSettings,
    allPlans?: ViolinNotePlan[],
  ): boolean {
    this.group.visible = settings.showBow;
    if (!settings.showBow) return false;

    let animating = false;
    const hasPlans = activePlans.length > 0;
    const hasManual = manualNotes.length > 0;
    const isActivelyBowing = (hasPlans && isPlaying) || hasManual;

    let targetStringFloat = this.currentStringFloat;
    let targetU = this.currentU;
    let targetLiftY = 0.12;
    let targetContactZ = BOW_CONTACT_Z;
    let targetGlow = 0;
    let activeColorHex = 0xfbbf24;
    let bowDir: BowDirection = this.lastBowDir;
    let isPizzicato = false;
    let isRollingChord = false;
    let inRetakeArc = false;
    let prevU = this.currentU;

    // Select the active chronological stroke covering currentBeat so overlapping sustained
    // voices never pin the bow to an old stroke while another string re-articulates.
    const primaryPlan: ViolinNotePlan | null = hasPlans
      ? selectActiveBowStroke(currentBeat, activePlans, allPlans)
      : null;
    let nextStrokePlan: ViolinNotePlan | null = null;
    let prevStrokeEndBeat: number | null = null;
    this.subNoteBoundsBuffer.length = 0;

    if (allPlans && allPlans.length > 0) {
      if (primaryPlan) {
        const curStrokeId = primaryPlan.bowStrokeId;
        const curStrokeStart = primaryPlan.bowStrokeStartBeat;
        const curStrokeEnd = primaryPlan.bowStrokeEndBeat;
        const isHooked = primaryPlan.bowStrokeType === 'hooked';

        // Binary search near currentBeat
        let lo = 0;
        let hi = allPlans.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (allPlans[mid].startBeat < curStrokeStart - 0.02) lo = mid + 1;
          else hi = mid;
        }
        let lastBound = -1;
        for (let i = lo; i < allPlans.length; i++) {
          const p = allPlans[i];
          if (p.bowStrokeId === curStrokeId) {
            if (isHooked && Math.abs(p.startBeat - lastBound) > 1e-3) {
              this.subNoteBoundsBuffer.push(p.startBeat);
              lastBound = p.startBeat;
            }
            continue;
          }
          if (p.bowStrokeId > curStrokeId && p.bowStrokeStartBeat >= curStrokeEnd - 0.05) {
            nextStrokePlan = p;
            break;
          }
        }
      } else {
        // In a rest gap: locate immediately preceding stroke end & next upcoming stroke
        let lo = 0;
        let hi = allPlans.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (allPlans[mid].startBeat <= currentBeat) lo = mid + 1;
          else hi = mid;
        }
        if (lo < allPlans.length) {
          nextStrokePlan = allPlans[lo];
        }
        for (let i = lo - 1; i >= 0; i--) {
          const endB = allPlans[i].bowStrokeEndBeat;
          if (prevStrokeEndBeat === null || endB > prevStrokeEndBeat) {
            prevStrokeEndBeat = endB;
          }
          if (i < lo - 12 && allPlans[i].startBeat < currentBeat - 8) break;
        }
      }
    }

    if (hasPlans && primaryPlan) {
      // Determine string plane angle:
      // - 1 note: exact string index
      // - 2-note double stop: exact midpoint plane between both strings
      // - 3/4-note chord: smooth low-to-high bridge roll over ~115-130ms, sustaining on upper pair
      const msPerBeat = 60000 / Math.max(30, effectiveBpm || 100);
      let minStr = 3;
      let maxStr = 0;
      let sumStr = 0;
      let maxRollMs = 0;
      let earliestStartBeat = Infinity;
      const chordStrings: number[] = [];

      for (let i = 0; i < activePlans.length; i++) {
        const p = activePlans[i];
        const si = p.stringIndex;
        sumStr += si;
        if (si < minStr) minStr = si;
        if (si > maxStr) maxStr = si;
        if (!chordStrings.includes(si)) chordStrings.push(si);
        if ((p.chordRollOffsetMs ?? 0) > maxRollMs) maxRollMs = p.chordRollOffsetMs ?? 0;
        if (p.startBeat < earliestStartBeat) earliestStartBeat = p.startBeat;
      }

      const isMultiChord = chordStrings.length >= 3 || maxRollMs > 5;
      if (isMultiChord && chordStrings.length >= 2) {
        chordStrings.sort((a, b) => a - b);
        const lowPairMid = (chordStrings[0] + chordStrings[1]) * 0.5;
        const highPairMid =
          (chordStrings[chordStrings.length - 2] + chordStrings[chordStrings.length - 1]) * 0.5;
        const elapsedMs = Math.max(0, (currentBeat - earliestStartBeat) * msPerBeat);
        const rollDurationMs = clamp(Math.max(115, maxRollMs + 38), 105, 140);
        const rollT = clamp(elapsedMs / rollDurationMs, 0, 1);
        const smoothRollT = rollT * rollT * (3 - 2 * rollT);
        targetStringFloat = lowPairMid + (highPairMid - lowPairMid) * smoothRollT;
        isRollingChord = rollT < 1;
      } else {
        targetStringFloat = sumStr / activePlans.length;
      }

      bowDir = primaryPlan.bowDirection;
      activeColorHex =
        VIOLIN_STRING_COLORS[Math.round(clamp(targetStringFloat, 0, 3)) as ViolinStringIndex];
      isPizzicato = activePlans.every((p) => p.articulation === 'pizzicato');
      const isTremolo =
        primaryPlan.articulation === 'tremolo' &&
        activePlans.some((p) => p.articulation === 'tremolo');

      const step = stepBowKinematics(this.kinematicState, {
        dt,
        currentBeat,
        effectiveBpm,
        isPlaying,
        primaryStroke: primaryPlan,
        nextStroke: nextStrokePlan,
        prevStrokeEndBeat,
        strokeSubNoteBoundaries:
          this.subNoteBoundsBuffer.length >= 2 ? this.subNoteBoundsBuffer : undefined,
      });

      bowDir = step.bowDirection;
      inRetakeArc = step.inRetakeArc;
      targetLiftY = step.targetLiftY;

      if (isTremolo && step.physics && !inRetakeArc) {
        targetU = 0.68 + Math.sin(elapsedTime * 34) * (0.08 + step.physics.strokeFraction * 0.12);
        const uRate = 1 - Math.exp(-dt / 0.032);
        this.currentU += (targetU - this.currentU) * uRate;
        this.kinematicState.currentU = this.currentU;
      } else {
        targetU = step.targetU;
        this.currentU = step.u;
      }
      this.currentLiftY = step.liftY;

      if (step.physics) {
        const bowWeight = sampleBowWeightProfile(step.strokeProgress, step.physics);
        const baseDynamicDrive = clamp(0.28 + primaryPlan.velocity * 0.72, 0.25, 1.0) * bowWeight;
        if (step.suppressFriction || inRetakeArc || isPizzicato || !isPlaying) {
          targetGlow = 0;
        } else if (primaryPlan.articulation === 'spiccato') {
          const bounce = Math.sin(step.strokeProgress * Math.PI);
          targetGlow = bounce * baseDynamicDrive * step.physics.speedLoudnessFactor;
        } else {
          targetGlow = clamp(baseDynamicDrive * step.physics.speedLoudnessFactor, 0.16, 1.0);
        }
        targetContactZ = BOW_CONTACT_Z + step.physics.contactZOffset;
      }

      this.lastBowDir = bowDir;
      if (isPlaying) animating = true;
    } else if (hasManual) {
      let sumString = 0;
      for (const m of manualNotes) sumString += m.stringIndex;
      targetStringFloat = sumString / manualNotes.length;
      activeColorHex = VIOLIN_STRING_COLORS[manualNotes[0].stringIndex];
      targetLiftY = 0.006;
      targetGlow = 0.76;
      const wave = Math.sin(elapsedTime * 2.2);
      targetU = 0.5 + wave * 0.34;
      bowDir = Math.cos(elapsedTime * 2.2) >= 0 ? 'down' : 'up';
      const uRate = 1 - Math.exp(-dt / 0.14);
      this.currentU += (targetU - this.currentU) * uRate;
      this.kinematicState.currentU = this.currentU;
      const liftRate = 1 - Math.exp(-dt / 0.075);
      this.currentLiftY += (targetLiftY - this.currentLiftY) * liftRate;
      this.kinematicState.currentLiftY = this.currentLiftY;
      this.lastBowDir = bowDir;
      animating = true;
    } else {
      const step = stepBowKinematics(this.kinematicState, {
        dt,
        currentBeat,
        effectiveBpm,
        isPlaying,
        primaryStroke: null,
        nextStroke: nextStrokePlan,
        prevStrokeEndBeat,
      });
      targetU = step.targetU;
      targetLiftY = step.targetLiftY;
      inRetakeArc = step.inRetakeArc;
      this.currentU = step.u;
      this.currentLiftY = step.liftY;
      targetGlow = 0;
      if (inRetakeArc && isPlaying) {
        animating = true;
        if (nextStrokePlan) {
          targetStringFloat = nextStrokePlan.stringIndex;
        }
      }
    }

    const posRate = 1 - Math.exp(-dt / (isRollingChord ? 0.036 : 0.075));

    if (
      Math.abs(targetU - this.currentU) > 0.0008 ||
      Math.abs(targetStringFloat - this.currentStringFloat) > 0.0008 ||
      Math.abs(targetLiftY - this.currentLiftY) > 0.0008 ||
      Math.abs(targetGlow - this.currentGlowOpacity) > 0.002
    ) {
      animating = true;
    }

    const instantBowSpeed = Math.abs(this.currentU - prevU) / Math.max(dt, 0.001);
    this.smoothedBowSpeed +=
      (instantBowSpeed - this.smoothedBowSpeed) * (1 - Math.exp(-dt / 0.055));

    // Couple rosin glow & sparks to real instantaneous bow speed; silence completely while airborne
    const instantSpeedDrive =
      isActivelyBowing && !inRetakeArc && this.currentLiftY < 0.045
        ? clamp(Math.pow(this.smoothedBowSpeed / REFERENCE_BOW_SPEED, 0.52), 0.22, 1.2)
        : 0;
    const coupledTargetGlow = targetGlow * instantSpeedDrive;

    this.currentStringFloat += (targetStringFloat - this.currentStringFloat) * posRate;
    const targetTilt = getStringBowTiltAngle(this.currentStringFloat);
    this.currentTilt += (targetTilt - this.currentTilt) * posRate;
    this.currentContactZ += (targetContactZ - this.currentContactZ) * posRate;
    this.currentGlowOpacity +=
      (coupledTargetGlow - this.currentGlowOpacity) * (1 - Math.exp(-dt / 0.06));
    if (this.currentGlowOpacity < 0.002 && coupledTargetGlow === 0) {
      this.currentGlowOpacity = 0;
    }

    this.applyBowTransform();

    // Update subtle contact rosin shimmer (hide sprite when opacity is zero)
    const glowOpacity = inRetakeArc ? 0 : this.currentGlowOpacity * 0.72;
    this.contactGlowSprite.visible = glowOpacity > 0.002;
    if (this.contactGlowSprite.visible) {
      this.contactGlowMat.color.setHex(activeColorHex);
      this.contactGlowMat.opacity = glowOpacity;
      const glowScale = 0.16 + this.currentGlowOpacity * 0.15 + Math.sin(elapsedTime * 18) * 0.014;
      this.contactGlowSprite.scale.set(glowScale, glowScale, 1);
    }

    // Update delicate rosin sparks scaled by real instantaneous bow speed & friction drive
    let anyParticleAlive = false;
    if (
      isActivelyBowing &&
      !isPizzicato &&
      !inRetakeArc &&
      this.currentLiftY < 0.045 &&
      this.currentGlowOpacity > 0.16
    ) {
      const sparkRate = (8 + this.currentGlowOpacity * 22) * instantSpeedDrive;
      this.rosinSpawnAccum += dt * sparkRate;
      while (this.rosinSpawnAccum >= 1) {
        this.rosinSpawnAccum -= 1;
        const p = this.rosinParticles.find((item) => item.life <= 0);
        if (p) {
          const dirSign = bowDir === 'down' ? 1 : -1;
          p.x = this.tmpContactPos.x + (Math.random() - 0.5) * 0.04;
          p.y = this.tmpContactPos.y + 0.012;
          p.z = this.tmpContactPos.z + (Math.random() - 0.5) * 0.03;
          p.vx = dirSign * (0.18 + Math.random() * 0.28);
          p.vy = 0.14 + Math.random() * 0.24;
          p.vz = (Math.random() - 0.5) * 0.18;
          p.maxLife = 0.24 + Math.random() * 0.22;
          p.life = p.maxLife;
        }
      }
    }

    for (let i = 0; i < ROSIN_PARTICLE_COUNT; i++) {
      const p = this.rosinParticles[i];
      if (p.life > 0) {
        anyParticleAlive = true;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 0.42 * dt;
        this.rosinPositions[i * 3] = p.x;
        this.rosinPositions[i * 3 + 1] = p.y;
        this.rosinPositions[i * 3 + 2] = p.z;
      } else {
        this.rosinPositions[i * 3 + 1] = -20;
      }
    }
    this.rosinPoints.visible = anyParticleAlive;
    if (anyParticleAlive) {
      animating = true;
      (this.rosinPointsGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    return animating;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      // Never dispose shared cached GLB BufferGeometry resources
      if (node.geometry && !isSharedViolinResource(node.geometry)) {
        node.geometry.dispose();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.disposeObjectTree(this.bowAssembly);
    this.bowAssembly.clear();
    this.glbMaterials.length = 0;

    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
