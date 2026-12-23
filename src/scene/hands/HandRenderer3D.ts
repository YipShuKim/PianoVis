import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  FingerNumber,
  Hand,
  KeySignature,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../../types/piano';
import {
  BLACK_KEY_DEPTH,
  BLACK_KEY_HEIGHT,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
  formatNoteBadgeText,
  getSongMidiBounds,
} from '../../utils/musicTheory';
import {
  buildChordSymbolLookup,
  detectChordSymbol,
  findTrueBassMidiAtBeat,
  type ChordSymbolLookup,
} from '../../utils/chordSymbol';
import { resolvePhysicalTwoHandNotes } from '../../utils/handReach';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  getCachedKeySpec,
  mapDynamicIntensity,
  normalizeVelocity,
  type PianoKeyboard3D,
} from '../PianoKeyboard3D';
import {
  TrajectoryPlanner,
  getMaxOutwardPushForNotes,
  getMaxOutwardPushForRig,
} from './TrajectoryPlanner';
import {
  ACTIVE_DEEP_CLIP_TOLERANCE,
  ACTIVE_MAX_SPLAY_RAD,
  ACTIVE_TIP_Y_PAD,
  BLACK_KEY_FRONT_Z,
  BOTH_IDLE_PALM_SEPARATION_X,
  CORE_HAND_BADGE_LABELS,
  CROSSING_LIFT_Y,
  CROSSING_LOWER_SHIFT_Z,
  CROSSING_TRIGGER_GAP_X,
  CROSSING_UPPER_SHIFT_Z,
  CRYSTAL_GLASS_FRAGMENT_COMMON,
  CRYSTAL_GLASS_FRAGMENT_OPAQUE,
  CRYSTAL_GLASS_VERTEX_BEGIN,
  CRYSTAL_GLASS_VERTEX_COMMON,
  FINGER_BONE_NAMES,
  FINGER_FOOTPRINT_RX,
  FINGER_FOOTPRINT_RZ,
  FINGER_J1_SKIN_RADIUS,
  FINGER_J2_SKIN_RADIUS,
  FINGER_TIP_SKIN_RADIUS,
  HAND_AURA_FRAGMENT_SHADER,
  HAND_AURA_VERTEX_SHADER,
  HAND_BADGE_ATLAS_SIZE,
  HAND_BADGE_FRAGMENT_SHADER,
  HAND_BADGE_MAX_W,
  HAND_BADGE_PAD,
  HAND_BADGE_ROW_H,
  HAND_BADGE_VERTEX_SHADER,
  HAND_OVERLAY_POOL_SIZE,
  HAND_SCALE,
  IDLE_FEATHER_X,
  IDLE_FEATHER_Z,
  IDLE_HOVER_MARGIN,
  IDLE_JOINT_MARGIN,
  IDLE_YIELD_PALM_SEPARATION_X,
  INV_HAND_SCALE,
  MAX_COLLISION_YAW_RAD,
  MAX_PALM_SPREAD_X,
  MIN_ADJ_TIP_GAP_X,
  MIN_PALM_SEPARATION_X,
  PALM_CLEARANCE_MARGIN,
  PALM_COLLISION_SPHERES,
  PALM_MIN_Y_OFFSET,
  PALM_UNDERSIDE_POINTS,
  PHALANX_CAPSULE_R,
  REST_CURVE_LOCAL,
  SIDE_CLIP_RX,
  SIDE_CLIP_RZ,
  WHITE_APRON_MIN_Z,
  WHITE_STRIKE_Z_OFFSET,
  idleFingerCurve,
  whiteKeyOffsetLimit,
} from './handConstants';
import {
  checkBlackKeySideClip,
  getKeySurfaceHeightAt,
  getWhiteKeySlotOffsetX,
  measureBlackKeySidePen,
  pointSegDist3D,
  segSegDist3D,
  solveFingerIK3Joint,
} from './handIK';
import type {
  BadgeTextureEntry,
  BlackKeySidePenResult,
  FingerChain,
  FingerIKSolveResult,
  GlassUniforms,
  HandPose,
  HandRig,
  PlannedHandsResult,
  TrajectoryState,
  TwoHandTrajectoryPlan,
} from './handTypes';

export type ComputePlannedHandsFn = (
  song: SongDefinition,
  mode: VisualizerSettings['handMode'],
) => PlannedHandsResult;

export class HandRenderer3D {
  public readonly group = new THREE.Group();
  private readonly loader = new GLTFLoader();
  public leftRig: HandRig;
  public rightRig: HandRig;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly maxAnisotropy: number;
  private readonly badgeAtlasCanvas: HTMLCanvasElement | null = null;
  private badgeAtlasCtx: CanvasRenderingContext2D | null = null;
  private readonly badgeAtlasTex: THREE.CanvasTexture | null = null;
  private readonly badgeAtlasEntries = {
    left: new Map<string, BadgeTextureEntry>(),
    right: new Map<string, BadgeTextureEntry>(),
  };
  private badgeAtlasScale = 1.0;
  private badgeAtlasCursorX = 0;
  private badgeAtlasCursorY = 0;
  private warmedSong?: SongDefinition;
  private cachedRenderer?: THREE.WebGLRenderer;
  private readonly auraTexture: THREE.CanvasTexture | null = null;
  private readonly auraGeo: THREE.PlaneGeometry;
  private readonly auraInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly auraInstanced: THREE.InstancedMesh;
  private readonly badgeInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly badgeInstanced: THREE.InstancedMesh;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly lhBrightColor = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly rhBrightColor = new THREE.Color(COLOR_RH_BRIGHT);
  private prevAuraCount = 0;
  private prevBadgeCount = 0;
  private disposed = false;

  // Reusable scratch objects (zero per-frame heap allocations)
  private readonly tmpPalmQuat = new THREE.Quaternion();
  private readonly tmpInvPalmQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpDir0 = new THREE.Vector3();
  private readonly tmpDir1 = new THREE.Vector3();
  private readonly tmpDir2 = new THREE.Vector3();
  private readonly tmpDelta0 = new THREE.Quaternion();
  private readonly tmpDelta1 = new THREE.Quaternion();
  private readonly tmpDelta2 = new THREE.Quaternion();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpJ1 = new THREE.Vector3();
  private readonly tmpJ2 = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();
  private readonly tmpTipWorld = new THREE.Vector3();
  private readonly tmpJ1World = new THREE.Vector3();
  private readonly tmpJ2World = new THREE.Vector3();
  private readonly tmpSolvedTipLocal = new THREE.Vector3();
  private readonly tmpClearWorld = new THREE.Vector3();
  private readonly tmpLeftIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private readonly tmpRightPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private readonly tmpQuatL = new THREE.Quaternion();
  private readonly tmpQuatR = new THREE.Quaternion();
  private readonly tmpSandwiched = new Uint8Array(5);
  private readonly tmpSidePenT: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen2: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen1: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpIKResult: FingerIKSolveResult = {
    j1Aligned: { x: 0, y: 0, z: 0 },
    j2Aligned: { x: 0, y: 0, z: 0 },
    tipAligned: { x: 0, y: 0, z: 0 },
    theta0Deg: 0,
    theta1Deg: 0,
    theta2Deg: 0,
    pipBendDeg: 0,
    dipBendDeg: 0,
    splayUsedDeg: 0,
    deltaYawDeg: 0,
  };
  private readonly tmpChordMidis: number[] = [];
  private contactSnapshotOut?: PlaybackSnapshot & { displaySong: SongDefinition };
  private lastPass4UpperHand: Hand | null = null;
  private readonly trajectoryPlanner = new TrajectoryPlanner();
  private trajectoryPlan?: TwoHandTrajectoryPlan;
  private leftTrajState?: TrajectoryState;
  private rightTrajState?: TrajectoryState;
  private leftOnsetBeat = Number.NaN;
  private rightOnsetBeat = Number.NaN;
  private leftBeatJump = false;
  private rightBeatJump = false;
  private leftSongChanged = false;
  private rightSongChanged = false;

  public readonly resolvedLeftNotes: NoteEvent[] = [];
  public readonly resolvedRightNotes: NoteEvent[] = [];
  private plannedSong?: SongDefinition;
  private displaySong?: SongDefinition;
  private plannedMode?: VisualizerSettings['handMode'];
  private chordLookup?: ChordSymbolLookup;
  public readonly contacts: NoteEvent[] = [];
  private readonly computePlanFn?: ComputePlannedHandsFn;

  constructor(maxAnisotropy = 16, autoLoadGLB = true, computePlanFn?: ComputePlannedHandsFn) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.computePlanFn = computePlanFn;
    this.group.name = 'TranslucentHands3D';

    this.auraGeo = new THREE.PlaneGeometry(1, 1);
    this.auraGeo.rotateX(-Math.PI / 2);

    this.auraInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(HAND_OVERLAY_POOL_SIZE * 7),
      7,
    );
    this.auraInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.auraGeo.setAttribute(
      'aAuraGeom',
      new THREE.InterleavedBufferAttribute(this.auraInterleaved, 4, 0),
    );
    this.auraGeo.setAttribute(
      'aAuraColor',
      new THREE.InterleavedBufferAttribute(this.auraInterleaved, 3, 4),
    );

    const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function';
    if (hasDom) {
      this.auraTexture = this.createAuraTexture();
    }
    const auraMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.auraTexture } },
      vertexShader: HAND_AURA_VERTEX_SHADER,
      fragmentShader: HAND_AURA_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    });
    this.auraInstanced = new THREE.InstancedMesh(this.auraGeo, auraMat, HAND_OVERLAY_POOL_SIZE);
    this.auraInstanced.name = 'HandFingertipAurasInstanced';
    this.auraInstanced.renderOrder = 5;
    this.auraInstanced.frustumCulled = false;
    this.auraInstanced.count = 0;
    this.auraInstanced.visible = false;
    this.auraInstanced.matrixAutoUpdate = false;
    this.auraInstanced.updateMatrix();
    this.group.add(this.auraInstanced);

    if (hasDom) {
      this.badgeAtlasCanvas = document.createElement('canvas');
      this.badgeAtlasCanvas.width = HAND_BADGE_ATLAS_SIZE;
      this.badgeAtlasCanvas.height = HAND_BADGE_ATLAS_SIZE;
      this.badgeAtlasCtx = this.badgeAtlasCanvas.getContext('2d');
      this.badgeAtlasTex = new THREE.CanvasTexture(this.badgeAtlasCanvas);
      this.badgeAtlasTex.colorSpace = THREE.SRGBColorSpace;
      this.badgeAtlasTex.generateMipmaps = true;
      this.badgeAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
      this.badgeAtlasTex.magFilter = THREE.LinearFilter;
      this.badgeAtlasTex.anisotropy = this.maxAnisotropy;
    }

    const badgeGeo = new THREE.PlaneGeometry(1, 1);
    this.badgeInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(HAND_OVERLAY_POOL_SIZE * 10),
      10,
    );
    this.badgeInterleaved.setUsage(THREE.DynamicDrawUsage);
    badgeGeo.setAttribute(
      'aPosAlpha',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 0),
    );
    badgeGeo.setAttribute(
      'aSize',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 2, 4),
    );
    badgeGeo.setAttribute(
      'aUvRect',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 6),
    );
    const badgeMat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: this.badgeAtlasTex } },
      vertexShader: HAND_BADGE_VERTEX_SHADER,
      fragmentShader: HAND_BADGE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.badgeInstanced = new THREE.InstancedMesh(badgeGeo, badgeMat, HAND_OVERLAY_POOL_SIZE);
    this.badgeInstanced.name = 'HandBadgesInstanced';
    this.badgeInstanced.renderOrder = 20;
    this.badgeInstanced.frustumCulled = false;
    this.badgeInstanced.count = 0;
    this.badgeInstanced.visible = false;
    this.badgeInstanced.matrixAutoUpdate = false;
    this.badgeInstanced.updateMatrix();
    this.group.add(this.badgeInstanced);

    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      transparent: true,
      blending: THREE.NoBlending,
      opacity: 1,
      side: THREE.FrontSide,
      fog: false,
      toneMapped: false,
    });
    if (this.auraTexture) this.disposables.push(this.auraTexture);
    if (this.badgeAtlasTex) this.disposables.push(this.badgeAtlasTex);
    this.disposables.push(
      this.auraGeo,
      auraMat,
      this.auraInstanced,
      badgeGeo,
      badgeMat,
      this.badgeInstanced,
      this.sharedPrepassMat,
    );

    if (this.badgeAtlasCtx) {
      this.prewarmCoreBadges();
    }

    this.leftRig = this.createHandRig('left');
    this.rightRig = this.createHandRig('right');
    this.group.add(this.leftRig.root, this.rightRig.root);

    if (autoLoadGLB) {
      this.loadHandGLB(this.leftRig, '/models/hands/left.glb');
      this.loadHandGLB(this.rightRig, '/models/hands/right.glb');
    }
  }

  public initTextures(renderer: THREE.WebGLRenderer): void {
    this.cachedRenderer = renderer;
    if (this.auraTexture) renderer.initTexture(this.auraTexture);
    if (this.badgeAtlasTex) renderer.initTexture(this.badgeAtlasTex);
  }

  private createAuraTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        2,
        size / 2,
        size / 2,
        size * 0.48,
      );
      grad.addColorStop(0.0, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.52)');
      grad.addColorStop(0.76, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private resetBadgeAtlas(scale = 1.0): void {
    if (!this.badgeAtlasEntries) return;
    if (this.badgeAtlasCtx) {
      this.badgeAtlasCtx.clearRect(0, 0, HAND_BADGE_ATLAS_SIZE, HAND_BADGE_ATLAS_SIZE);
    }
    this.badgeAtlasScale = scale;
    this.badgeAtlasCursorX = 0;
    this.badgeAtlasCursorY = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
  }

  private paintBadgeIntoAtlas(
    hand: Hand,
    label: string,
    scale: number,
    markUpload: boolean,
  ): BadgeTextureEntry | null {
    const map = this.badgeAtlasEntries[hand];
    const existing = map.get(label);
    if (existing) return existing;

    const ctx = this.badgeAtlasCtx;
    if (!ctx) return null;

    const h = HAND_BADGE_ROW_H;
    const font = label.length <= 1
      ? '800 48px Inter, -apple-system, sans-serif'
      : label.length <= 2
        ? '800 41px Inter, -apple-system, sans-serif'
        : '800 35px Inter, -apple-system, sans-serif';
    ctx.font = font;
    const textW = ctx.measureText(label).width;
    const w = Math.max(h, Math.min(HAND_BADGE_MAX_W, Math.ceil(textW + 50)));

    const tileW = Math.ceil(w * scale);
    const tileH = Math.ceil(h * scale);
    let px = this.badgeAtlasCursorX;
    let py = this.badgeAtlasCursorY;
    if (px + tileW + HAND_BADGE_PAD > HAND_BADGE_ATLAS_SIZE) {
      px = 0;
      py += tileH + HAND_BADGE_PAD;
    }
    if (py + tileH > HAND_BADGE_ATLAS_SIZE) {
      return null;
    }

    this.badgeAtlasCursorX = px + tileW + HAND_BADGE_PAD;
    this.badgeAtlasCursorY = py;

    if (typeof ctx.save === 'function') {
      const isRight = hand === 'right';
      const fill = isRight ? 'rgba(245, 158, 11, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      const border = isRight ? 'rgba(253, 230, 138, 0.98)' : 'rgba(186, 230, 253, 0.98)';
      const text = isRight ? '#1f1202' : '#061a26';

      const pad = 12;
      const pillW = w - pad * 2;
      const pillH = h - pad * 2;
      const r = pillH / 2;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(scale, scale);
      ctx.shadowColor = isRight ? '#f59e0b' : '#38bdf8';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + pillW - r, pad);
      ctx.arc(pad + pillW - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(pad + r, pad + pillH);
      ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.fillStyle = text;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, h / 2 + 1.5, w - 44);
      ctx.restore();
    }

    const entry: BadgeTextureEntry = {
      u0: px / HAND_BADGE_ATLAS_SIZE,
      v0: 1.0 - (py + tileH) / HAND_BADGE_ATLAS_SIZE,
      uW: tileW / HAND_BADGE_ATLAS_SIZE,
      vH: tileH / HAND_BADGE_ATLAS_SIZE,
      aspect: w / h,
    };
    map.set(label, entry);
    if (markUpload && this.badgeAtlasTex) {
      this.badgeAtlasTex.needsUpdate = true;
    }
    return entry;
  }

  private prewarmCoreBadges(): void {
    this.resetBadgeAtlas(1.0);
    for (const hand of ['left', 'right'] as Hand[]) {
      for (let i = 0; i < CORE_HAND_BADGE_LABELS.length; i++) {
        this.paintBadgeIntoAtlas(hand, CORE_HAND_BADGE_LABELS[i], 1.0, false);
      }
    }
    if (this.badgeAtlasTex) {
      this.badgeAtlasTex.needsUpdate = true;
    }
  }

  public setSong(song: SongDefinition, renderer?: THREE.WebGLRenderer): void {
    if (renderer) this.cachedRenderer = renderer;
    if (!this.badgeAtlasCtx || !this.badgeAtlasEntries || !this.badgeAtlasTex) return;
    if (this.warmedSong === song) {
      if (this.cachedRenderer && this.badgeAtlasTex.needsUpdate) {
        this.cachedRenderer.initTexture(this.badgeAtlasTex);
      }
      return;
    }
    this.warmedSong = song;

    const leftLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const rightLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const keySig = song.keySignature;

    const uniqueMidis = new Set<number>();
    const notes = song.notes;
    for (let i = 0; i < notes.length; i++) {
      uniqueMidis.add(notes[i].midi);
    }

    uniqueMidis.forEach((midi) => {
      const noteLbl = formatNoteBadgeText(midi, 1, 'note', keySig, 'fixed');
      const jFixed = formatNoteBadgeText(midi, 1, 'jianpu', keySig, 'fixed');
      const jMov = formatNoteBadgeText(midi, 1, 'jianpu', keySig, 'movable');
      const sFixed = formatNoteBadgeText(midi, 1, 'solfege', keySig, 'fixed');
      const sMov = formatNoteBadgeText(midi, 1, 'solfege', keySig, 'movable');
      for (const lbl of [noteLbl, jFixed, jMov, sFixed, sMov]) {
        if (!lbl) continue;
        leftLabels.add(lbl);
        rightLabels.add(lbl);
      }
    });

    const lookup =
      this.plannedSong === song && this.chordLookup
        ? this.chordLookup
        : keySig
          ? buildChordSymbolLookup(notes, keySig, song.pedalEvents)
          : undefined;
    if (lookup) {
      lookup.byNoteId.forEach((g) => {
        if (g.symbol) {
          leftLabels.add(g.symbol);
          rightLabels.add(g.symbol);
        }
      });
      lookup.singleHandByNoteId.forEach((g) => {
        if (g.symbol) {
          leftLabels.add(g.symbol);
          rightLabels.add(g.symbol);
        }
      });
      for (let i = 0; i < lookup.combined.length; i++) {
        const sym = lookup.combined[i].symbol;
        if (sym) {
          leftLabels.add(sym);
          rightLabels.add(sym);
        }
      }
    }

    const activeSlice: NoteEvent[] = [];
    const leftSlice: number[] = [];
    const rightSlice: number[] = [];
    const bothSlice: number[] = [];
    let noteIdx = 0;
    while (noteIdx < notes.length) {
      const beat = notes[noteIdx].startBeat;
      for (let k = activeSlice.length - 1; k >= 0; k--) {
        if (activeSlice[k].startBeat + activeSlice[k].durationBeats <= beat + 1e-5) {
          activeSlice.splice(k, 1);
        }
      }
      while (noteIdx < notes.length && notes[noteIdx].startBeat <= beat + 0.025) {
        activeSlice.push(notes[noteIdx]);
        noteIdx++;
      }
      if (activeSlice.length >= 3) {
        leftSlice.length = 0;
        rightSlice.length = 0;
        bothSlice.length = 0;
        let minAll = Infinity;
        for (let k = 0; k < activeSlice.length; k++) {
          const n = activeSlice[k];
          bothSlice.push(n.midi);
          if (n.midi < minAll) minAll = n.midi;
          if (n.hand === 'left') leftSlice.push(n.midi);
          else rightSlice.push(n.midi);
        }
        const pedalBass = findTrueBassMidiAtBeat(
          notes,
          song.pedalEvents,
          beat,
          Number.isFinite(minAll) ? [minAll] : undefined,
        );
        const bassCandidates = pedalBass !== undefined && pedalBass !== minAll
          ? [undefined, minAll, pedalBass]
          : [undefined, minAll];
        if (leftSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(leftSlice, keySig, bassCandidates[b]);
            if (sym) leftLabels.add(sym);
          }
        }
        if (rightSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(rightSlice, keySig, bassCandidates[b]);
            if (sym) rightLabels.add(sym);
          }
        }
        if (leftSlice.length >= 3 || rightSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(bothSlice, keySig, bassCandidates[b]);
            if (sym) {
              if (leftSlice.length >= 3) leftLabels.add(sym);
              if (rightSlice.length >= 3) rightLabels.add(sym);
            }
          }
        }
      }
    }

    const leftArr = Array.from(leftLabels);
    const rightArr = Array.from(rightLabels);

    for (const scale of [1.0, 0.85, 0.72, 0.58, 0.45]) {
      this.resetBadgeAtlas(scale);
      let overflow = false;
      for (let i = 0; i < leftArr.length; i++) {
        if (!this.paintBadgeIntoAtlas('left', leftArr[i], scale, false)) {
          overflow = true;
          break;
        }
      }
      if (!overflow) {
        for (let i = 0; i < rightArr.length; i++) {
          if (!this.paintBadgeIntoAtlas('right', rightArr[i], scale, false)) {
            overflow = true;
            break;
          }
        }
      }
      if (!overflow) break;
    }

    for (const rig of [this.leftRig, this.rightRig]) {
      rig.chordBadge = null;
      rig.lastChordBassKey = -1;
      for (let i = 0; i < 5; i++) {
        rig.badgeEntry[i] = null;
        rig.lastBadgeMidi[i] = -1;
        rig.lastBadgeFinger[i] = -1;
        rig.lastBadgeLabel[i] = '';
      }
    }

    this.badgeAtlasTex.needsUpdate = true;
    if (this.cachedRenderer) {
      this.cachedRenderer.initTexture(this.badgeAtlasTex);
    }
  }

  private getOrCreateBadgeTexture(
    hand: Hand,
    label: string,
  ): BadgeTextureEntry | null {
    const existing = this.badgeAtlasEntries[hand].get(label);
    if (existing) return existing;
    return this.paintBadgeIntoAtlas(hand, label, this.badgeAtlasScale, true);
  }

  private createCrystalGlassMaterial(
    rig: HandRig,
    wristPosArm: THREE.Vector3,
    wristFwdArm: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const uniforms: GlassUniforms = {
      uOpacity: { value: 0.88 },
      uRimBoost: { value: 0.0 },
      uRimColor: { value: new THREE.Color(rig.rimColorHex) },
      uWristPos: { value: wristPosArm.clone() },
      uWristFwd: { value: wristFwdArm.clone() },
    };

    const material = new THREE.MeshPhongMaterial({
      color: rig.brightColor,
      emissive: rig.baseColor,
      emissiveIntensity: 0.22,
      specular: rig.rimColorHex,
      shininess: 96,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      depthTest: true,
      fog: false,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    material.customProgramCacheKey = () => 'pianovis-crystal-fresnel-v4';

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uOpacity = uniforms.uOpacity;
      shader.uniforms.uRimBoost = uniforms.uRimBoost;
      shader.uniforms.uRimColor = uniforms.uRimColor;
      shader.uniforms.uWristPos = uniforms.uWristPos;
      shader.uniforms.uWristFwd = uniforms.uWristFwd;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', CRYSTAL_GLASS_VERTEX_COMMON)
        .replace('#include <begin_vertex>', CRYSTAL_GLASS_VERTEX_BEGIN);

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', CRYSTAL_GLASS_FRAGMENT_COMMON)
        .replace('#include <opaque_fragment>', CRYSTAL_GLASS_FRAGMENT_OPAQUE);
    };

    return { material, uniforms };
  }

  private createHandRig(hand: Hand): HandRig {
    const isRight = hand === 'right';
    const sign: 1 | -1 = isRight ? 1 : -1;
    const baseColor = isRight ? COLOR_RH : COLOR_LH;
    const brightColor = isRight ? COLOR_RH_BRIGHT : COLOR_LH_BRIGHT;
    const rimColorHex = isRight ? 0xfde68a : 0xbae6fd;

    const root = new THREE.Group();
    root.name = `Hand_${hand}`;

    const palmGroup = new THREE.Group();
    palmGroup.name = `HandPalm_${hand}`;
    root.add(palmGroup);

    const startX = isRight ? 0.55 : -1.4;
    const palmCenter = new THREE.Vector3(startX, WHITE_KEY_TOP_Y + 0.62, KEY_FRONT_Z + 0.9);

    return {
      poses: [],
      poseIndex: -1,
      motion: 0,
      hand,
      sign,
      root,
      palmGroup,
      armature: null,
      loaded: false,
      wristRestPos: new THREE.Vector3(),
      wristRestQuat: new THREE.Quaternion(),
      restAlignQuat: new THREE.Quaternion(),
      glassMat: null,
      uniforms: null,
      chains: [],
      auraVisible: new Uint8Array(5),
      auraX: new Float32Array(5),
      auraY: new Float32Array(5),
      auraZ: new Float32Array(5),
      auraScale: new Float32Array(5),
      auraOpacity: new Float32Array(5),
      badgeVisible: new Uint8Array(5),
      badgeOpacity: new Float32Array(5),
      badgeX: new Float32Array(5),
      badgeY: new Float32Array(5),
      badgeZ: new Float32Array(5),
      badgeW: new Float32Array(5),
      badgeH: new Float32Array(5),
      badgeEntry: [null, null, null, null, null],
      badgeHoldTimers: [0, 0, 0, 0, 0],
      chordBadge: null,
      chordCenterX: 0,
      lastChordBassKey: -1,
      overlaysCleared: true,
      lastBadgeMidi: [-1, -1, -1, -1, -1],
      lastBadgeFinger: [-1, -1, -1, -1, -1],
      lastBadgeLabel: ['', '', '', '', ''],
      lastBadgeMode: '',
      lastKeySigObj: undefined,
      lastSolfegeSystem: null,
      lastBadgeKeySig: '',
      lastSettled: false,
      lastBeat: Number.NaN,
      prevDisplayBeat: Number.NaN,
      prevDisplaySong: undefined,
      displayPalmY: palmCenter.y,
      displayPalmVelY: 0,
      displayPalmInit: false,
      lastActiveSig: 0,
      lastUpcomingSig: 0,
      lastSettingsSig: 0,
      lastIsPlaying: false,
      lastMuted: false,
      activeNotes: [],
      activeByFinger: [null, null, null, null, null, null],
      upcomingByFinger: [null, null, null, null, null, null],
      inputsChanged: true,
      hasActive: false,
      activeMeanX: startX,
      hasCrossover: false,
      keySigStr: '',
      solfegeSystem: 'fixed',
      badgeMode: 'finger',
      targetRest: 0.8,
      idleYield: 1,
      nextBeatDist: Infinity,
      idleYieldParkX: null,
      targetWeight: 0,
      smoothPalmCenter: palmCenter.clone(),
      smoothPalmSpreadX: 1.0,
      smoothYaw: 0,
      palmCenter,
      targetPalmX: startX,
      targetPalmY: palmCenter.y,
      targetPalmZ: palmCenter.z,
      currentPalmSpreadX: 1.0,
      targetPalmSpreadX: 1.0,
      currentRoll: 0,
      targetRoll: 0,
      currentYaw: 0,
      targetYaw: 0,
      currentPitch: 0.04,
      targetPitch: 0.04,
      crossoverArc: 0,
      restFactor: 0.8,
      weightImpulse: 0,
      showDynamics: true,
      activeDyn: 0,
      upcomingDyn: 0,
      activeDynForMotion: 0,
      prevActiveIds: [],
      onsetDipAge: -1,
      onsetDipTau: 0.032,
      onsetDipAmpY: 0,
      onsetDipAmpPitch: 0,
      onsetPulseCarryY: 0,
      onsetPulseCarryPitch: 0,
      onsetPulseY: 0,
      onsetPulsePitch: 0,
      reattackPalmLiftY: 0,
      currentOpacity: 0.78,
      collisionX: 0,
      plannedX: startX,
      holdKey: '',
      holdDurationSec: 0,
      solvedTargetPalmPos: palmCenter.clone(),
      solvedTargetPitch: 0.04,
      solvedTargetYaw: 0,
      solvedTargetRoll: 0,
      solvedTargetSpreadX: 1.0,
      lastSolvedPlannedX: startX,
      solvedPalmOffsetX: 0,
      solvedValid: false,
      baseColor,
      brightColor,
      rimColorHex,
    };
  }

  public loadHandGLB(rig: HandRig, url: string): void {
    this.loader.load(
      url,
      (gltf) => {
        if (this.disposed) {
          this.disposeObject3D(gltf.scene);
          return;
        }
        this.setupRigFromGLTF(rig, gltf.scene);
      },
      undefined,
      (err) => {
        console.warn(`[TranslucentHands3D] Failed to load ${url}:`, err);
      },
    );
  }

  public setupRigFromGLTF(rig: HandRig, sceneRoot: THREE.Object3D): void {
    let sourceMesh: THREE.SkinnedMesh | null = null;
    const boneByName = new Map<string, THREE.Bone>();

    sceneRoot.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh && !sourceMesh) {
        sourceMesh = obj as THREE.SkinnedMesh;
      }
      if ((obj as THREE.Bone).isBone) {
        boneByName.set(obj.name, obj as THREE.Bone);
      }
    });

    if (!sourceMesh) {
      console.warn(`[TranslucentHands3D] No SkinnedMesh found in ${rig.hand} hand GLB.`);
      this.disposeObject3D(sceneRoot);
      return;
    }

    const skinnedMesh: THREE.SkinnedMesh = sourceMesh;
    const wristBone = boneByName.get('wrist');
    if (!wristBone) {
      console.warn(`[TranslucentHands3D] Missing wrist bone in ${rig.hand} hand GLB.`);
      this.disposeObject3D(sceneRoot);
      return;
    }

    const trackedSkeleton = skinnedMesh.skeleton;
    this.disposables.push(skinnedMesh.geometry);
    if (trackedSkeleton) {
      this.disposables.push(trackedSkeleton);
    }
    const oldMats = Array.isArray(skinnedMesh.material)
      ? skinnedMesh.material
      : [skinnedMesh.material];
    oldMats.forEach((m) => this.disposables.push(m));

    for (const b of skinnedMesh.skeleton.bones) {
      boneByName.set(b.name, b);
    }

    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    const armature = sceneRoot;
    armature.scale.setScalar(HAND_SCALE);
    armature.quaternion.copy(rig.restAlignQuat);
    armature.position
      .copy(rig.wristRestPos)
      .multiplyScalar(-HAND_SCALE)
      .applyQuaternion(rig.restAlignQuat);
    rig.armature = armature;
    rig.palmGroup.add(armature);

    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();

    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepassMesh.name = `HandPrepass_${rig.hand}`;
    prepassMesh.position.copy(skinnedMesh.position);
    prepassMesh.quaternion.copy(skinnedMesh.quaternion);
    prepassMesh.scale.copy(skinnedMesh.scale);
    prepassMesh.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix);
    prepassMesh.castShadow = false;
    prepassMesh.receiveShadow = false;
    prepassMesh.frustumCulled = false;
    prepassMesh.renderOrder = 10;
    if (skinnedMesh.parent) {
      skinnedMesh.parent.add(prepassMesh);
    } else {
      armature.add(prepassMesh);
    }

    const { material: glassMat, uniforms } = this.createCrystalGlassMaterial(
      rig,
      rig.wristRestPos,
      wristFwdArm,
    );
    skinnedMesh.name = `HandGlass_${rig.hand}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = false;
    skinnedMesh.receiveShadow = false;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;

    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    const chains: FingerChain[] = [];
    for (const f of [1, 2, 3, 4, 5] as FingerNumber[]) {
      const names = FINGER_BONE_NAMES[f];
      const b0 = boneByName.get(names[0]);
      const b1 = boneByName.get(names[1]);
      const b2 = boneByName.get(names[2]);
      const b3 = boneByName.get(names[3]);
      if (!b0 || !b1 || !b2 || !b3) {
        console.warn(`[TranslucentHands3D] Missing bones for ${rig.hand} finger ${f}`);
        rig.palmGroup.remove(armature);
        rig.armature = null;
        rig.glassMat = null;
        rig.uniforms = null;
        this.disposeObject3D(sceneRoot);
        return;
      }

      const bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone] = [b0, b1, b2, b3];
      const restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        b0.position.clone(),
        b1.position.clone(),
        b2.position.clone(),
        b3.position.clone(),
      ];
      const restQuatArm: [
        THREE.Quaternion,
        THREE.Quaternion,
        THREE.Quaternion,
        THREE.Quaternion,
      ] = [
        b0.quaternion.clone(),
        b1.quaternion.clone(),
        b2.quaternion.clone(),
        b3.quaternion.clone(),
      ];

      const toAligned = (pArm: THREE.Vector3) =>
        pArm.clone().sub(rig.wristRestPos).applyQuaternion(rig.restAlignQuat);

      const restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        toAligned(restPosArm[0]),
        toAligned(restPosArm[1]),
        toAligned(restPosArm[2]),
        toAligned(restPosArm[3]),
      ];

      const d0 = restPosAligned[1].clone().sub(restPosAligned[0]);
      const d1 = restPosAligned[2].clone().sub(restPosAligned[1]);
      const d2 = restPosAligned[3].clone().sub(restPosAligned[2]);
      const l0 = Math.max(0.001, d0.length());
      const l1 = Math.max(0.001, d1.length());
      const l2 = Math.max(0.001, d2.length());

      d0.divideScalar(l0);
      d1.divideScalar(l1);
      d2.divideScalar(l2);

      const tipSpan = restPosAligned[3].clone().sub(restPosAligned[0]);
      const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);

      const restCurve = REST_CURVE_LOCAL[f];
      const initTipLocal = new THREE.Vector3(
        restPosAligned[0].x + restCurve.dx * rig.sign * -1,
        restPosAligned[0].y + restCurve.dy,
        restPosAligned[0].z + restCurve.dz,
      );

      const isThumb = f === 1;
      const gamma = isThumb ? 0.40 : f === 5 ? 0.42 : 0.46;
      const uMax = Math.min(THREE.MathUtils.degToRad(isThumb ? 52 : 72), (Math.PI / (1 + gamma)) * 0.92);
      const reachLut = new Float32Array(65);
      for (let k = 0; k <= 64; k++) {
        const uk = (uMax * k) / 64;
        const uk2 = (1 + gamma) * uk;
        const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
        const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
        reachLut[k] = Math.hypot(ax, ay);
      }
      const minReachable = reachLut[64];

      chains.push({
        finger: f,
        isThumb,
        bones,
        restPosArm,
        restQuatArm,
        restPosAligned,
        restDirAligned: [d0, d1, d2],
        lengths: [l0, l1, l2],
        gamma,
        uMax,
        minReachable,
        reachLut,
        solvedJ1Aligned: restPosAligned[1].clone(),
        solvedJ2Aligned: restPosAligned[2].clone(),
        solvedTipAligned: restPosAligned[3].clone(),
        committedJ1Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedJ2Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedTipAligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        bonesCommitted: false,
        bonesDirty: true,
        solvedTargetTipWorld: new THREE.Vector3(),
        solvedTargetTipLocal: initTipLocal.clone(),
        restYaw,
        currentTipLocal: initTipLocal.clone(),
        targetTipLocal: initTipLocal.clone(),
        displayTipLocal: initTipLocal.clone(),
        displayTipVelLocal: new THREE.Vector3(),
        displayTipInit: false,
        wasActiveLastFrame: false,
        isReattacking: false,
        lastSolvedPhi: restCurve.phiDeg,
        lastSolvedMaxSplay: undefined,
        currentGlow: 0,
        targetGlow: 0,
        isActive: false,
        targetVelocity: 0.65,
        lastActiveMidi: null,
        lastJ0World: new THREE.Vector3(),
        lastTipWorld: new THREE.Vector3(),
        lastJ1World: new THREE.Vector3(),
        lastJ2World: new THREE.Vector3(),
        lastStrikeY: WHITE_KEY_TOP_Y,
        lastKeyX: 0,
        lastKeyZ: 0,
        lastIsBlack: false,
        lastSplayUsedDeg: 0,
        lastTheta0Deg: 0,
        lastTheta1Deg: 0,
        lastTheta2Deg: 0,
        lastPipBendDeg: 0,
        lastDipBendDeg: 0,
        lastDeltaYawDeg: 0,
      });
    }

    rig.chains = chains;
    rig.loaded = true;
    rig.lastSettled = false;
  }

  private solveFingerChain(
    rig: HandRig,
    chain: FingerChain,
    targetAligned: THREE.Vector3,
    _phiDeg: number,
    maxSplayOverride?: number,
    writeBones = false,
  ): void {
    chain.lastSolvedPhi = _phiDeg;
    chain.lastSolvedMaxSplay = maxSplayOverride;
    const res = solveFingerIK3Joint(
      {
        finger: chain.finger,
        isThumb: chain.isThumb,
        j0Aligned: chain.restPosAligned[0],
        lengths: chain.lengths,
        restYaw: chain.restYaw,
        gamma: chain.gamma,
        uMax: chain.uMax,
        minReachable: chain.minReachable,
        reachLut: chain.reachLut,
      },
      targetAligned,
      chain.isActive,
      rig.sign,
      maxSplayOverride,
      this.tmpIKResult,
    );

    chain.lastSplayUsedDeg = res.splayUsedDeg;
    chain.lastTheta0Deg = res.theta0Deg;
    chain.lastTheta1Deg = res.theta1Deg;
    chain.lastTheta2Deg = res.theta2Deg;
    chain.lastPipBendDeg = res.pipBendDeg;
    chain.lastDipBendDeg = res.dipBendDeg;
    chain.lastDeltaYawDeg = res.deltaYawDeg;

    this.tmpJ1.set(res.j1Aligned.x, res.j1Aligned.y, res.j1Aligned.z);
    this.tmpJ2.set(res.j2Aligned.x, res.j2Aligned.y, res.j2Aligned.z);
    this.tmpTip.set(res.tipAligned.x, res.tipAligned.y, res.tipAligned.z);

    chain.solvedJ1Aligned.copy(this.tmpJ1);
    chain.solvedJ2Aligned.copy(this.tmpJ2);
    chain.solvedTipAligned.copy(this.tmpTip);
    chain.bonesDirty = true;

    if (writeBones) {
      this.commitChainBones(rig, chain);
    }
  }

  private commitChainBones(rig: HandRig, chain: FingerChain): void {
    if (!chain.bonesDirty && chain.bonesCommitted) return;
    if (
      chain.bonesCommitted &&
      chain.solvedTipAligned.distanceToSquared(chain.committedTipAligned) < 1e-10 &&
      chain.solvedJ2Aligned.distanceToSquared(chain.committedJ2Aligned) < 1e-10 &&
      chain.solvedJ1Aligned.distanceToSquared(chain.committedJ1Aligned) < 1e-10
    ) {
      chain.bonesDirty = false;
      return;
    }

    const j0 = chain.restPosAligned[0];
    const j1 = chain.solvedJ1Aligned;
    const j2 = chain.solvedJ2Aligned;
    const tip = chain.solvedTipAligned;

    this.tmpDir0.subVectors(j1, j0).normalize();
    this.tmpDir1.subVectors(j2, j1).normalize();
    this.tmpDir2.subVectors(tip, j2).normalize();

    this.tmpDelta0.setFromUnitVectors(chain.restDirAligned[0], this.tmpDir0);
    this.tmpDelta1.setFromUnitVectors(chain.restDirAligned[1], this.tmpDir1);
    this.tmpDelta2.setFromUnitVectors(chain.restDirAligned[2], this.tmpDir2);

    this.applyBoneTransform(rig, chain, 0, j0, this.tmpDelta0);
    this.applyBoneTransform(rig, chain, 1, j1, this.tmpDelta1);
    this.applyBoneTransform(rig, chain, 2, j2, this.tmpDelta2);
    this.applyBoneTransform(rig, chain, 3, tip, this.tmpDelta2);

    chain.committedJ1Aligned.copy(j1);
    chain.committedJ2Aligned.copy(j2);
    chain.committedTipAligned.copy(tip);
    chain.bonesCommitted = true;
    chain.bonesDirty = false;
  }

  private commitRigBones(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) return;
    for (let i = 0; i < rig.chains.length; i++) {
      this.commitChainBones(rig, rig.chains[i]);
    }
  }

  private applyBoneTransform(
    rig: HandRig,
    chain: FingerChain,
    idx: 0 | 1 | 2 | 3,
    posAligned: THREE.Vector3,
    deltaAligned: THREE.Quaternion,
  ): void {
    const bone = chain.bones[idx];
    if (idx !== 0) {
      bone.position
        .copy(posAligned)
        .applyQuaternion(rig.wristRestQuat)
        .add(rig.wristRestPos);
    }
    this.tmpQuat
      .copy(rig.wristRestQuat)
      .multiply(deltaAligned)
      .multiply(rig.restAlignQuat)
      .multiply(chain.restQuatArm[idx]);
    bone.quaternion.copy(this.tmpQuat);
  }

  private clearRigOverlays(rig: HandRig): void {
    if (rig.overlaysCleared) return;
    for (let i = 0; i < 5; i++) {
      if (rig.auraVisible) rig.auraVisible[i] = 0;
      if (rig.auraOpacity) rig.auraOpacity[i] = 0;
      if (rig.badgeVisible) rig.badgeVisible[i] = 0;
      if (rig.badgeOpacity) rig.badgeOpacity[i] = 0;
      if (rig.badgeHoldTimers) rig.badgeHoldTimers[i] = 0;
      if (rig.lastBadgeMidi) rig.lastBadgeMidi[i] = -1;
      if (rig.lastBadgeFinger) rig.lastBadgeFinger[i] = -1;
      if (rig.lastBadgeLabel) rig.lastBadgeLabel[i] = '';
    }
    rig.overlaysCleared = true;
  }

  private flushHandOverlays(): void {
    const auraArr = this.auraInterleaved.array as Float32Array;
    const badgeArr = this.badgeInterleaved.array as Float32Array;
    let auraCount = 0;
    let badgeCount = 0;

    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? this.leftRig : this.rightRig;
      if (!rig.root?.visible) continue;
      const col = r === 0 ? this.lhBrightColor : this.rhBrightColor;
      for (let i = 0; i < 5; i++) {
        if (rig.auraVisible[i] && rig.auraOpacity[i] > 0.015) {
          const aOp = rig.auraOpacity[i];
          const aOff = auraCount * 7;
          auraArr[aOff] = rig.auraX[i];
          auraArr[aOff + 1] = rig.auraY[i];
          auraArr[aOff + 2] = rig.auraZ[i];
          auraArr[aOff + 3] = rig.auraScale[i];
          auraArr[aOff + 4] = col.r * aOp;
          auraArr[aOff + 5] = col.g * aOp;
          auraArr[aOff + 6] = col.b * aOp;
          auraCount++;
        }
        if (rig.badgeVisible[i] && rig.badgeOpacity[i] > 0.015) {
          const entry = rig.badgeEntry[i];
          if (entry) {
            const bOff = badgeCount * 10;
            badgeArr[bOff] = rig.badgeX[i];
            badgeArr[bOff + 1] = rig.badgeY[i];
            badgeArr[bOff + 2] = rig.badgeZ[i];
            badgeArr[bOff + 3] = rig.badgeOpacity[i];
            badgeArr[bOff + 4] = rig.badgeW[i];
            badgeArr[bOff + 5] = rig.badgeH[i];
            badgeArr[bOff + 6] = entry.u0;
            badgeArr[bOff + 7] = entry.v0;
            badgeArr[bOff + 8] = entry.uW;
            badgeArr[bOff + 9] = entry.vH;
            badgeCount++;
          }
        }
      }
    }

    if (auraCount > 0 || this.prevAuraCount > 0) {
      this.auraInstanced.count = auraCount;
      this.auraInstanced.visible = auraCount > 0;
      if (auraCount > 0) {
        this.auraInterleaved.clearUpdateRanges();
        this.auraInterleaved.addUpdateRange(0, auraCount * 7);
        this.auraInterleaved.needsUpdate = true;
      }
      this.prevAuraCount = auraCount;
    }

    if (badgeCount > 0 || this.prevBadgeCount > 0) {
      this.badgeInstanced.count = badgeCount;
      this.badgeInstanced.visible = badgeCount > 0;
      if (badgeCount > 0) {
        this.badgeInterleaved.clearUpdateRanges();
        this.badgeInterleaved.addUpdateRange(0, badgeCount * 10);
        this.badgeInterleaved.needsUpdate = true;
      }
      this.prevBadgeCount = badgeCount;
    }
  }

  public planHands(song: SongDefinition, mode: VisualizerSettings['handMode']): void {
    const songChanged = this.plannedSong !== song;
    this.plannedSong = song;
    this.plannedMode = mode;
    if (songChanged) {
      this.lastPass4UpperHand = null;
      this.chordLookup = song.keySignature
        ? buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents)
        : undefined;
      if (this.badgeAtlasCtx && this.warmedSong !== song) {
        this.setSong(song, this.cachedRenderer);
      }
    }
    const left = this.leftRig;
    const right = this.rightRig;
    left.collisionX = right.collisionX = 0;
    left.smoothYaw = right.smoothYaw = 0;
    left.lastSettled = right.lastSettled = false;
    this.clearRigOverlays(left);
    this.clearRigOverlays(right);
    if (!this.computePlanFn) {
      throw new Error('[HandRenderer3D] Missing computePlanFn');
    }
    const planned = this.computePlanFn(song, mode);
    left.poses = planned.leftPoses;
    right.poses = planned.rightPoses;
    this.displaySong = planned.displaySong;
    this.trajectoryPlan =
      planned.trajectoryPlan ??
      this.trajectoryPlanner.buildPlan(
        planned.leftPoses,
        planned.rightPoses,
        song.bpm,
        song.totalBeats,
        song.dynamics ?? [],
      );
    this.leftTrajState = undefined;
    this.rightTrajState = undefined;
    this.leftOnsetBeat = Number.NaN;
    this.rightOnsetBeat = Number.NaN;
  }

  public contactSnapshot(
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
  ): PlaybackSnapshot & { displaySong: SongDefinition } {
    if (this.plannedSong !== song || this.plannedMode !== settings.handMode) {
      this.planHands(song, settings.handMode);
    }
    const articulate = settings.showHands;
    this.contacts.length = 0;
    if (!articulate) {
      resolvePhysicalTwoHandNotes(snapshot.activeNotes, this.resolvedLeftNotes, this.resolvedRightNotes);
    }
    const beat = snapshot.currentBeat + 1e-6;
    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? this.leftRig : this.rightRig;
      const poses = rig.poses;
      let lo = 0;
      let hi = poses.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (poses[mid].beat <= beat) lo = mid + 1;
        else hi = mid;
      }
      rig.poseIndex = lo - 1;
      const pose = poses[rig.poseIndex];
      const next = poses[lo];
      const arrival = pose?.clearBy ?? next?.beat;
      rig.motion = pose && next ? THREE.MathUtils.smoothstep(beat, arrival - pose.travel, arrival) : 0;
      if (settings.handMode !== 'both' && rig.hand !== settings.handMode) continue;
      if (articulate) {
        if (!pose) continue;
        for (let i = 0; i < pose.notes.length; i++) {
          const n = pose.notes[i];
          const release = settings.handMode === 'both'
            ? n.release : Math.min(n.release, n.startBeat + n.durationBeats);
          if (beat < release) this.contacts.push(n);
        }
      } else {
        const active = rig.sign === 1 ? this.resolvedRightNotes : this.resolvedLeftNotes;
        for (let i = 0; i < active.length; i++) {
          const n = active[i];
          let matched: NoteEvent = n;
          for (let j = 0; pose && j < pose.notes.length; j++) {
            if (pose.notes[j].id === n.id) {
              matched = pose.notes[j];
              break;
            }
          }
          this.contacts.push(matched);
        }
      }
    }
    let out = this.contactSnapshotOut;
    if (!out) {
      out = { ...snapshot, activeNotes: this.contacts, displaySong: this.displaySong ?? song };
      this.contactSnapshotOut = out;
      return out;
    }
    out.isPlaying = snapshot.isPlaying;
    out.currentBeat = snapshot.currentBeat;
    out.totalBeats = snapshot.totalBeats;
    out.currentTimeSec = snapshot.currentTimeSec;
    out.totalTimeSec = snapshot.totalTimeSec;
    out.currentMeasure = snapshot.currentMeasure;
    out.currentBeatInMeasure = snapshot.currentBeatInMeasure;
    out.activeNotes = this.contacts;
    out.upcomingNotes = snapshot.upcomingNotes;
    out.pedalActive = snapshot.pedalActive;
    out.currentDynamic = snapshot.currentDynamic;
    out.effectiveBpm = snapshot.effectiveBpm;
    out.displaySong = this.displaySong ?? song;
    return out;
  }

  private updateFingerBadge(
    rig: HandRig,
    idx: number,
    activeNote: NoteEvent | null,
    effectiveFinger: FingerNumber,
    badgeMode: VisualizerSettings['noteBadgeMode'],
    isPlaying: boolean,
    dt: number,
    posX: number,
    posY: number,
    posZ: number,
    keySignature: KeySignature | undefined,
    keySigStr: string,
  ): boolean {
    if (rig.chordBadge) {
      rig.badgeHoldTimers[idx] = 0;
      rig.badgeVisible[idx] = idx === 0 ? 1 : 0;
      if (idx === 0) {
        const entry = rig.chordBadge;
        rig.badgeEntry[idx] = entry;
        rig.badgeOpacity[idx] = 0.98;
        const height = 0.36;
        rig.badgeW[idx] = height * entry.aspect;
        rig.badgeH[idx] = height;
        rig.badgeX[idx] = rig.chordCenterX;
        rig.badgeY[idx] = WHITE_KEY_TOP_Y + 0.62;
        rig.badgeZ[idx] = KEY_FRONT_Z - 0.55;
        rig.overlaysCleared = false;
      } else {
        rig.badgeOpacity[idx] = 0;
      }
      return false;
    }
    const holdDuration = isPlaying ? (badgeMode === 'finger' ? 0.16 : 0.11) : 0;
    if (!isPlaying) {
      rig.badgeHoldTimers[idx] = 0;
    }

    if (badgeMode !== 'none' && activeNote) {
      let label = rig.lastBadgeLabel[idx];
      if (
        rig.lastBadgeMidi[idx] !== activeNote.midi ||
        rig.lastBadgeFinger[idx] !== effectiveFinger ||
        rig.lastBadgeMode !== badgeMode ||
        rig.lastBadgeKeySig !== keySigStr
      ) {
        label = formatNoteBadgeText(
          activeNote.midi,
          effectiveFinger,
          badgeMode,
          keySignature,
          rig.solfegeSystem,
        );
        rig.lastBadgeMidi[idx] = activeNote.midi;
        rig.lastBadgeFinger[idx] = effectiveFinger;
        rig.lastBadgeLabel[idx] = label;
      }

      if (label) {
        const entry = this.getOrCreateBadgeTexture(rig.hand, label);
        if (entry) {
          rig.badgeEntry[idx] = entry;
          const badgeH = 0.24;
          rig.badgeW[idx] = badgeH * entry.aspect;
          rig.badgeH[idx] = badgeH;
          rig.badgeX[idx] = posX;
          rig.badgeY[idx] = posY;
          rig.badgeZ[idx] = posZ;
          rig.badgeVisible[idx] = 1;
          if (isPlaying) {
            rig.badgeOpacity[idx] += (0.98 - rig.badgeOpacity[idx]) * (1 - Math.exp(-dt / 0.025));
          } else {
            rig.badgeOpacity[idx] = 0.98;
          }
          rig.badgeHoldTimers[idx] = holdDuration;
          rig.overlaysCleared = false;
          return false;
        }
      }
    }

    if (badgeMode !== 'none' && holdDuration > 0 && rig.badgeHoldTimers[idx] > 0) {
      rig.badgeHoldTimers[idx] = Math.max(0, rig.badgeHoldTimers[idx] - dt);
      const t = rig.badgeHoldTimers[idx] / holdDuration;
      rig.badgeOpacity[idx] = Math.min(rig.badgeOpacity[idx], 0.98 * THREE.MathUtils.smoothstep(t, 0, 1));
      if (badgeMode === 'finger' && rig.loaded && rig.palmGroup.visible) {
        rig.badgeX[idx] = posX;
        rig.badgeY[idx] = posY;
        rig.badgeZ[idx] = posZ;
      }
      rig.badgeVisible[idx] = t > 0.04 ? 1 : 0;
      rig.overlaysCleared = false;
      return true;
    }

    if (rig.badgeVisible[idx] || rig.badgeOpacity[idx] !== 0 || rig.badgeHoldTimers[idx] !== 0) {
      rig.badgeVisible[idx] = 0;
      rig.badgeOpacity[idx] = 0;
      rig.badgeHoldTimers[idx] = 0;
      rig.lastBadgeMidi[idx] = -1;
      rig.lastBadgeFinger[idx] = -1;
      rig.lastBadgeLabel[idx] = '';
    }
    return false;
  }

  private prepareHandRigTarget(
    rig: HandRig,
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    isMutedByPractice: boolean,
    keySignature?: KeySignature,
  ): boolean {
    const solfegeSystem: 'fixed' | 'movable' = settings.solfegeSystem;
    let keySigStr = rig.keySigStr;
    if (
      rig.lastKeySigObj !== keySignature ||
      rig.lastSolfegeSystem !== solfegeSystem
    ) {
      keySigStr = keySignature
        ? `${keySignature.tonic}:${keySignature.mode}:${keySignature.sharps}:${solfegeSystem}`
        : solfegeSystem;
      rig.lastKeySigObj = keySignature;
      rig.lastSolfegeSystem = solfegeSystem;
    }
    const badgeMode = settings.noteBadgeMode;
    rig.keySigStr = keySigStr;
    rig.solfegeSystem = solfegeSystem;
    rig.badgeMode = badgeMode;
    rig.targetYaw = 0;

    const settingsSig = this.computeSettingsSig(settings);

    if (isMutedByPractice && rig.currentOpacity <= 0.015) {
      rig.currentOpacity = 0;
      if (rig.uniforms && rig.uniforms.uOpacity.value !== 0) {
        rig.uniforms.uOpacity.value = 0;
      }
      rig.palmGroup.visible = false;
      rig.root.visible = false;
      rig.hasActive = false;
      rig.hasCrossover = false;
      rig.inputsChanged = rig.lastMuted !== true || rig.lastSettingsSig !== settingsSig;
      rig.lastMuted = true;
      rig.lastSettingsSig = settingsSig;
      rig.lastSettled = true;
      this.clearRigOverlays(rig);
      return false;
    }

    if (snapshot.currentBeat < rig.lastBeat || snapshot.currentBeat - rig.lastBeat > 0.5) {
      this.clearRigOverlays(rig);
      rig.collisionX = 0;
      rig.smoothYaw = 0;
      for (const chain of rig.chains) chain.currentGlow = 0;
    }
    const activeNotes = rig.activeNotes;
    activeNotes.length = 0;

    for (let i = 1; i <= 5; i++) {
      rig.activeByFinger[i] = null;
      rig.upcomingByFinger[i] = null;
    }

    let activeSig = 17;
    let upcomingSig = 31;

    if (!isMutedByPractice) {
      const src = rig.hand === 'left' ? this.resolvedLeftNotes : this.resolvedRightNotes;
      for (let i = 0; i < src.length; i++) {
        activeNotes.push(src[i]);
      }
      for (const n of activeNotes) {
        rig.activeByFinger[n.finger] = n;
        activeSig = ((activeSig * 31) + n.midi * 7 + n.finger * 3 + (n.isCrossover ? 1 : 0)) | 0;
      }
      if (settings.showHands) {
        const next = rig.poses[rig.poseIndex + 1];
        if (next) {
          for (const n of next.notes) {
            upcomingSig = ((upcomingSig * 31) + n.midi * 7 + n.finger * 3) | 0;
            rig.upcomingByFinger[n.finger] = n;
          }
        }
      }
    }

    let twoHandBassMidi: number | undefined;
    if (
      settings.handMode === 'both' &&
      badgeMode !== 'finger' &&
      badgeMode !== 'none' &&
      activeNotes.length >= 3
    ) {
      let activeLowest = Infinity;
      for (let i = 0; i < this.resolvedLeftNotes.length; i++) {
        if (this.resolvedLeftNotes[i].midi < activeLowest) activeLowest = this.resolvedLeftNotes[i].midi;
      }
      for (let i = 0; i < this.resolvedRightNotes.length; i++) {
        if (this.resolvedRightNotes[i].midi < activeLowest) activeLowest = this.resolvedRightNotes[i].midi;
      }
      twoHandBassMidi = this.plannedSong
        ? findTrueBassMidiAtBeat(
            this.plannedSong.notes,
            this.plannedSong.pedalEvents,
            snapshot.currentBeat,
            Number.isFinite(activeLowest) ? [activeLowest] : undefined,
          )
        : Number.isFinite(activeLowest)
          ? activeLowest
          : undefined;
    }
    const chordBassKey = twoHandBassMidi ?? -1;

    const inputsChanged =
      rig.lastBeat !== snapshot.currentBeat ||
      rig.lastIsPlaying !== snapshot.isPlaying ||
      rig.lastMuted !== isMutedByPractice ||
      rig.lastActiveSig !== activeSig ||
      rig.lastChordBassKey !== chordBassKey ||
      rig.lastUpcomingSig !== upcomingSig ||
      rig.lastSettingsSig !== settingsSig ||
      rig.lastBadgeKeySig !== keySigStr;

    rig.inputsChanged = inputsChanged;

    if (
      rig.lastActiveSig !== activeSig ||
      rig.lastChordBassKey !== chordBassKey ||
      rig.lastBadgeMode !== badgeMode ||
      rig.lastBadgeKeySig !== keySigStr ||
      rig.lastMuted !== isMutedByPractice
    ) {
      rig.lastChordBassKey = chordBassKey;
      rig.chordBadge = null;
      if (badgeMode !== 'finger' && badgeMode !== 'none' && activeNotes.length >= 3) {
        let activeHandMin = Infinity;
        for (let i = 0; i < activeNotes.length; i++) {
          if (activeNotes[i].midi < activeHandMin) activeHandMin = activeNotes[i].midi;
        }
        const lookupMap =
          settings.handMode === 'both'
            ? this.chordLookup?.byNoteId
            : this.chordLookup?.singleHandByNoteId;
        let symbol: string | null = null;
        if (lookupMap && (twoHandBassMidi === undefined || twoHandBassMidi >= activeHandMin)) {
          const anchorGroup = lookupMap.get(activeNotes[0].id);
          if (anchorGroup && activeNotes.every((n) => anchorGroup.memberIds.has(n.id))) {
            symbol = anchorGroup.symbol;
          }
        }
        if (!symbol) {
          this.tmpChordMidis.length = 0;
          for (let i = 0; i < activeNotes.length; i++) this.tmpChordMidis.push(activeNotes[i].midi);
          symbol = detectChordSymbol(
            this.tmpChordMidis,
            keySignature,
            twoHandBassMidi,
          );
        }
        if (!symbol && settings.handMode === 'both') {
          this.tmpChordMidis.length = 0;
          for (let i = 0; i < this.resolvedLeftNotes.length; i++) this.tmpChordMidis.push(this.resolvedLeftNotes[i].midi);
          for (let i = 0; i < this.resolvedRightNotes.length; i++) this.tmpChordMidis.push(this.resolvedRightNotes[i].midi);
          symbol = detectChordSymbol(this.tmpChordMidis, keySignature, twoHandBassMidi);
        }
        if (symbol) {
          rig.chordBadge = this.getOrCreateBadgeTexture(rig.hand, symbol);
          rig.chordCenterX = getSongMidiBounds(activeNotes).centerX;
        }
      }
    }

    if (!settings.showHands) {
      rig.hasActive = activeNotes.length > 0;
      rig.hasCrossover = false;
      if (!snapshot.isPlaying && rig.lastSettled && !inputsChanged) {
        return false;
      }
      if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
        for (let i = 0; i < 5; i++) {
          rig.lastBadgeMidi[i] = -1;
          rig.lastBadgeFinger[i] = -1;
          rig.lastBadgeLabel[i] = '';
        }
        rig.lastBadgeMode = badgeMode;
        rig.lastBadgeKeySig = keySigStr;
      }
      rig.lastBeat = snapshot.currentBeat;
      rig.lastIsPlaying = snapshot.isPlaying;
      rig.lastMuted = isMutedByPractice;
      rig.lastActiveSig = activeSig;
      rig.lastUpcomingSig = upcomingSig;
      rig.lastSettingsSig = settingsSig;

      rig.palmGroup.visible = false;
      rig.root.visible = !isMutedByPractice && badgeMode !== 'none';
      if (!rig.root.visible) {
        this.clearRigOverlays(rig);
        rig.lastSettled = true;
        return false;
      }
      let anyAnimating = false;
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        rig.auraVisible[idx] = 0;
        rig.auraOpacity[idx] = 0;
        const activeNote = rig.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getCachedKeySpec(activeNote.midi);
          bx = this.tmpTipWorld.x;
          by = this.tmpTipWorld.y + 0.36;
          bz = (spec.isBlack ? this.tmpTipWorld.z : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f]) - 0.02;
        }
        if (
          this.updateFingerBadge(
            rig,
            idx,
            activeNote,
            f,
            badgeMode,
            snapshot.isPlaying,
            dt,
            bx,
            by,
            bz,
            keySignature,
            keySigStr,
          )
        ) {
          anyAnimating = true;
        }
      }
      rig.lastSettled = !snapshot.isPlaying && !anyAnimating;
      return false;
    }

    if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
      for (let i = 0; i < 5; i++) {
        rig.lastBadgeMidi[i] = -1;
        rig.lastBadgeFinger[i] = -1;
        rig.lastBadgeLabel[i] = '';
      }
      rig.lastBadgeMode = badgeMode;
      rig.lastBadgeKeySig = keySigStr;
    }

    const prevBeat = rig.lastBeat;
    const songChanged = rig.prevDisplaySong !== this.plannedSong;
    const beatJump =
      !Number.isFinite(prevBeat) ||
      Math.abs(snapshot.currentBeat - prevBeat) > 1.25 ||
      snapshot.currentBeat < prevBeat - 0.05;

    if (rig.hand === 'left') {
      this.leftBeatJump = beatJump;
      this.leftSongChanged = songChanged;
    } else {
      this.rightBeatJump = beatJump;
      this.rightSongChanged = songChanged;
    }
    rig.prevDisplaySong = this.plannedSong;
    rig.prevDisplayBeat = snapshot.currentBeat;

    rig.lastBeat = snapshot.currentBeat;
    rig.lastIsPlaying = snapshot.isPlaying;
    rig.lastMuted = isMutedByPractice;
    rig.lastActiveSig = activeSig;
    rig.lastUpcomingSig = upcomingSig;
    rig.lastSettingsSig = settingsSig;

    const pose = rig.poses[rig.poseIndex] ?? rig.poses[0];
    const next = rig.poses[rig.poseIndex + 1] ?? pose;
    const hasActive = activeNotes.length > 0;
    rig.hasActive = hasActive;
    const nextBeatDist = rig.poses[rig.poseIndex + 1] ? next.beat - snapshot.currentBeat : Infinity;
    rig.nextBeatDist = nextBeatDist;
    rig.idleYieldParkX = null;
    rig.hasCrossover = activeNotes.some((n) => n.isCrossover);

    let maxVel = 0;
    let maxOnsetVel = -1;
    let onsetStartBeat = snapshot.currentBeat;
    let activeXSum = 0;
    for (const n of activeNotes) {
      activeXSum += getCachedKeySpec(n.midi).x;
      const nv = settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72;
      maxVel = Math.max(maxVel, nv);
      if (!rig.prevActiveIds.includes(n.id)) {
        if (nv > maxOnsetVel) {
          maxOnsetVel = nv;
          onsetStartBeat = n.startBeat;
        }
      }
    }
    rig.prevActiveIds.length = 0;
    for (let i = 0; i < activeNotes.length; i++) {
      rig.prevActiveIds.push(activeNotes[i].id);
    }

    const plan = this.trajectoryPlan;
    const prevTraj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    const resetTraj = songChanged || isMutedByPractice || (snapshot.isPlaying && beatJump);
    const traj = plan
      ? this.trajectoryPlanner.sample(
          plan,
          rig.hand,
          snapshot.currentBeat,
          snapshot.isPlaying,
          dt,
          resetTraj ? undefined : prevTraj,
          settings.showDynamics,
        )
      : undefined;
    if (rig.hand === 'left') {
      this.leftTrajState = traj;
    } else {
      this.rightTrajState = traj;
    }

    rig.activeMeanX = hasActive
      ? activeXSum / activeNotes.length
      : traj?.x ?? rig.smoothPalmCenter.x;
    rig.targetWeight = maxVel;
    rig.showDynamics = settings.showDynamics;
    rig.activeDyn = hasActive ? (settings.showDynamics ? mapDynamicIntensity(maxVel) : 0.72) : 0;

    let upcomingMaxVel = 0;
    if (next && next !== pose && next.notes.length > 0) {
      for (let i = 0; i < next.notes.length; i++) {
        const nv = normalizeVelocity(next.notes[i].velocity);
        if (nv > upcomingMaxVel) upcomingMaxVel = nv;
      }
    }
    rig.upcomingDyn =
      settings.showDynamics && upcomingMaxVel > 0
        ? mapDynamicIntensity(upcomingMaxVel)
        : 0;
    rig.activeDynForMotion = hasActive ? rig.activeDyn : rig.upcomingDyn;

    const resetDynamics = !snapshot.isPlaying || songChanged || beatJump || isMutedByPractice || !settings.showDynamics;
    if (resetDynamics) {
      rig.onsetDipAge = -1;
      rig.onsetDipTau = 0.032;
      rig.onsetDipAmpY = 0;
      rig.onsetDipAmpPitch = 0;
      rig.onsetPulseCarryY = 0;
      rig.onsetPulseCarryPitch = 0;
      rig.onsetPulseY = 0;
      rig.onsetPulsePitch = 0;
      if (rig.hand === 'left') this.leftOnsetBeat = Number.NaN;
      else this.rightOnsetBeat = Number.NaN;
    } else {
      if (maxOnsetVel >= 0) {
        const dOnset = mapDynamicIntensity(maxOnsetVel);
        rig.onsetPulseCarryY = rig.onsetPulseY;
        rig.onsetPulseCarryPitch = rig.onsetPulsePitch;
        rig.onsetDipAge = 0;
        rig.onsetDipTau = THREE.MathUtils.lerp(0.024, 0.015, dOnset);
        rig.onsetDipAmpY = THREE.MathUtils.lerp(0.004, 0.052, dOnset);
        rig.onsetDipAmpPitch = THREE.MathUtils.lerp(0.005, 0.048, dOnset);
        if (rig.hand === 'left') this.leftOnsetBeat = onsetStartBeat;
        else this.rightOnsetBeat = onsetStartBeat;
      }
      const trackedOnsetBeat = rig.hand === 'left' ? this.leftOnsetBeat : this.rightOnsetBeat;
      if (Number.isFinite(trackedOnsetBeat) && rig.onsetDipTau > 0) {
        const secPerBeat = 60 / Math.max(20, snapshot.effectiveBpm || 120);
        const ageSec = Math.max(0, (snapshot.currentBeat - trackedOnsetBeat) * secPerBeat);
        rig.onsetDipAge = ageSec;
        const u = ageSec / rig.onsetDipTau;
        if (u > 10) {
          rig.onsetDipAge = -1;
          rig.onsetPulseY = 0;
          rig.onsetPulsePitch = 0;
          if (rig.hand === 'left') this.leftOnsetBeat = Number.NaN;
          else this.rightOnsetBeat = Number.NaN;
        } else {
          const env = u * Math.exp(1 - u);
          rig.onsetPulseY = Math.min(0.052, rig.onsetDipAmpY * env);
          rig.onsetPulsePitch = Math.min(0.048, rig.onsetDipAmpPitch * env);
        }
      }
    }

    rig.targetRest = isMutedByPractice
      ? 1
      : hasActive
        ? 0
        : THREE.MathUtils.smoothstep(nextBeatDist, 0.55, 2.6);
    rig.restFactor = rig.targetRest;
    rig.idleYield = isMutedByPractice ? 1 : traj?.regime === 'IDLE_PARK' ? 1 : 0;

    if (traj) {
      rig.plannedX = traj.x;
      rig.targetPalmX = traj.x;
      rig.targetPalmY = traj.y;
      rig.targetPalmZ = traj.z;
      rig.targetPalmSpreadX = traj.spreadX;
      rig.targetYaw = traj.yaw;
      rig.targetPitch = traj.pitch;
      rig.targetRoll = traj.roll;
      rig.weightImpulse = Number.isFinite(traj.weightImpulse) ? traj.weightImpulse : 0;
      rig.reattackPalmLiftY = 0;
      rig.palmCenter.set(traj.x, traj.y, traj.z);
      rig.smoothPalmCenter.copy(rig.palmCenter);
      rig.currentPalmSpreadX = traj.spreadX;
      rig.smoothPalmSpreadX = traj.spreadX;
      rig.currentYaw = traj.yaw;
      rig.smoothYaw = traj.yaw;
      rig.currentPitch = traj.pitch;
      rig.currentRoll = traj.roll;
      rig.collisionX = 0;
      rig.displayPalmY = traj.y;
      rig.displayPalmInit = true;
    }

    return true;
  }

  public applyTwoHandCollisionAvoidance(
    left: HandRig,
    right: HandRig,
    isPlaying = false,
    currentBeat = 0,
    effectiveBpm = 120,
  ): void {
    const isTrueCrossing =
      left.hasActive &&
      right.hasActive &&
      left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;

    if (isTrueCrossing) {
      if (right.hasCrossover && !left.hasCrossover) {
        right.targetPalmY += CROSSING_LIFT_Y;
        right.targetPalmZ += CROSSING_UPPER_SHIFT_Z;
        left.targetPalmZ += CROSSING_LOWER_SHIFT_Z;
      } else {
        left.targetPalmY += CROSSING_LIFT_Y;
        left.targetPalmZ += CROSSING_UPPER_SHIFT_Z;
        right.targetPalmZ += CROSSING_LOWER_SHIFT_Z;
      }
      left.targetYaw = 0;
      right.targetYaw = 0;
      return;
    }

    const rawLeft = left.targetPalmX;
    const rawRight = right.targetPalmX;
    let leftInnerX = rawLeft + (left.hasActive ? 0.80 : 0.74) * left.targetPalmSpreadX;
    for (const n of left.activeNotes) {
      const kx = getCachedKeySpec(n.midi).x + 0.14;
      if (kx > leftInnerX) leftInnerX = kx;
    }
    let rightInnerX = rawRight - (right.hasActive ? 0.80 : 0.74) * right.targetPalmSpreadX;
    for (const n of right.activeNotes) {
      const kx = getCachedKeySpec(n.midi).x - 0.14;
      if (kx < rightInnerX) rightInnerX = kx;
    }

    const gap = rawRight - rawLeft;
    const leftPhrasing = left.hasActive || (isPlaying && left.idleYield < 0.25);
    const rightPhrasing = right.hasActive || (isPlaying && right.idleYield < 0.25);
    const rightYields =
      (left.hasActive && !right.hasActive) ||
      (!right.hasActive && right.idleYield >= 0.25 && leftPhrasing);
    const leftYields =
      !rightYields &&
      ((right.hasActive && !left.hasActive) ||
        (!left.hasActive && left.idleYield >= 0.25 && rightPhrasing));
    const singleIdle = leftYields || rightYields;
    const bothIdle = !left.hasActive && !right.hasActive && !singleIdle;
    const yieldWeight = singleIdle
      ? (rightYields ? right.idleYield : left.idleYield)
      : bothIdle
        ? Math.min(left.idleYield, right.idleYield)
        : 0;
    const minSepX = singleIdle
      ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, IDLE_YIELD_PALM_SEPARATION_X, yieldWeight)
      : bothIdle
        ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, BOTH_IDLE_PALM_SEPARATION_X, yieldWeight)
        : MIN_PALM_SEPARATION_X;
    const innerPad = singleIdle
      ? !isPlaying
        ? 0.44
        : THREE.MathUtils.lerp(0.34, 0.36, yieldWeight)
      : bothIdle
        ? THREE.MathUtils.lerp(0.28, 0.32, yieldWeight)
        : gap < WHITE_KEY_PITCH * 6.0
          ? 0.36
          : 0.28;
    const innerOverlap = leftInnerX - rightInnerX + innerPad;
    const deficit = Math.max(minSepX - gap, innerOverlap);

    const computeParkBlend = (rig: HandRig, rawX: number, parkX: number) => {
      const releaseBeats = Math.min(1.2, 0.45 + Math.abs(rawX - parkX) * 0.35);
      return THREE.MathUtils.smoothstep(rig.nextBeatDist, 0.12, releaseBeats);
    };

    if (rightYields) {
      const rightNext = right.poses?.[right.poseIndex + 1];
      if (left.hasActive) {
        const rightBriefGap =
          isPlaying &&
          (right.idleYield < 0.25 || (!!rightNext && rightNext.beat - currentBeat < 0.35));
        if (rightBriefGap && (left.holdDurationSec ?? 0) > 0.08) {
          left.targetPalmX = left.plannedX + (left.collisionX ?? 0);
          left.targetYaw = left.smoothYaw ?? 0;
        }
      }
      const rightUpcomingMaxPush =
        isPlaying && rightNext && rightNext.notes.length > 0 && right.idleYield < 0.999
          ? getMaxOutwardPushForNotes(right, rightNext.notes, rawRight)
          : deficit;
      const effDeficitR =
        deficit > 0
          ? THREE.MathUtils.lerp(
              Math.min(deficit, rightUpcomingMaxPush),
              deficit,
              isPlaying ? right.idleYield : 1,
            )
          : 0;
      const pushedR = effDeficitR > 0 ? rawRight + effDeficitR : rawRight;
      if (isPlaying && right.idleYield > 0.25) {
        if (effDeficitR > 0) {
          right.idleYieldParkX =
            right.idleYieldParkX === null ? pushedR : Math.max(right.idleYieldParkX, pushedR);
        } else if (right.idleYieldParkX !== null && rawRight > right.idleYieldParkX) {
          right.idleYieldParkX = rawRight;
        }
      }
      if (isPlaying && right.idleYieldParkX !== null) {
        const parkBlend = computeParkBlend(right, rawRight, right.idleYieldParkX);
        const parkedR = Math.max(pushedR, right.idleYieldParkX);
        right.targetPalmX = THREE.MathUtils.lerp(pushedR, parkedR, parkBlend);
      } else {
        right.targetPalmX = pushedR;
      }
      const pushR = Math.max(0, right.targetPalmX - rawRight);
      const idleYawR =
        pushR > 0.08 ? Math.min(0.10, ((pushR - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      const activeYawR = Math.min(MAX_COLLISION_YAW_RAD, (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24);
      right.targetYaw = THREE.MathUtils.lerp(activeYawR, idleYawR, isPlaying ? right.idleYield : 1);
      return;
    }

    if (leftYields) {
      const leftNext = left.poses?.[left.poseIndex + 1];
      if (right.hasActive) {
        const leftBriefGap =
          isPlaying &&
          (left.idleYield < 0.25 || (!!leftNext && leftNext.beat - currentBeat < 0.35));
        if (leftBriefGap && (right.holdDurationSec ?? 0) > 0.08) {
          right.targetPalmX = right.plannedX + (right.collisionX ?? 0);
          right.targetYaw = right.smoothYaw ?? 0;
        }
      }
      const leftUpcomingMaxPush =
        isPlaying && leftNext && leftNext.notes.length > 0 && left.idleYield < 0.999
          ? getMaxOutwardPushForNotes(left, leftNext.notes, rawLeft)
          : deficit;
      const effDeficitL =
        deficit > 0
          ? THREE.MathUtils.lerp(
              Math.min(deficit, leftUpcomingMaxPush),
              deficit,
              isPlaying ? left.idleYield : 1,
            )
          : 0;
      const pushedL = effDeficitL > 0 ? rawLeft - effDeficitL : rawLeft;
      if (isPlaying && left.idleYield > 0.25) {
        if (effDeficitL > 0) {
          left.idleYieldParkX =
            left.idleYieldParkX === null ? pushedL : Math.min(left.idleYieldParkX, pushedL);
        } else if (left.idleYieldParkX !== null && rawLeft < left.idleYieldParkX) {
          left.idleYieldParkX = rawLeft;
        }
      }
      if (isPlaying && left.idleYieldParkX !== null) {
        const parkBlend = computeParkBlend(left, rawLeft, left.idleYieldParkX);
        const parkedL = Math.min(pushedL, left.idleYieldParkX);
        left.targetPalmX = THREE.MathUtils.lerp(pushedL, parkedL, parkBlend);
      } else {
        left.targetPalmX = pushedL;
      }
      const pushL = Math.max(0, rawLeft - left.targetPalmX);
      const idleYawL =
        pushL > 0.08 ? -Math.min(0.10, ((pushL - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      const activeYawL = -Math.min(MAX_COLLISION_YAW_RAD, (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24);
      left.targetYaw = THREE.MathUtils.lerp(activeYawL, idleYawL, isPlaying ? left.idleYield : 1);
      return;
    }

    if (bothIdle) {
      let targetL = rawLeft;
      let targetR = rawRight;
      if (isPlaying && left.idleYieldParkX !== null) {
        const bL = computeParkBlend(left, rawLeft, left.idleYieldParkX);
        targetL = THREE.MathUtils.lerp(rawLeft, Math.min(rawLeft, left.idleYieldParkX), bL);
      }
      if (isPlaying && right.idleYieldParkX !== null) {
        const bR = computeParkBlend(right, rawRight, right.idleYieldParkX);
        targetR = THREE.MathUtils.lerp(rawRight, Math.max(rawRight, right.idleYieldParkX), bR);
      }
      const gap2 = targetR - targetL;
      const innerOverlap2 = leftInnerX + (targetL - rawLeft) - (rightInnerX + (targetR - rawRight)) + innerPad;
      const bothDeficit = Math.max(minSepX - gap2, innerOverlap2);
      if (bothDeficit > 0) {
        const half = bothDeficit * 0.5;
        const leftNext = left.poses?.[left.poseIndex + 1];
        const rightNext = right.poses?.[right.poseIndex + 1];
        const maxL =
          isPlaying && leftNext && leftNext.notes.length > 0 && left.idleYield < 0.999
            ? getMaxOutwardPushForNotes(left, leftNext.notes, targetL)
            : half;
        const maxR =
          isPlaying && rightNext && rightNext.notes.length > 0 && right.idleYield < 0.999
            ? getMaxOutwardPushForNotes(right, rightNext.notes, targetR)
            : half;
        targetL -= THREE.MathUtils.lerp(Math.min(half, maxL), half, isPlaying ? left.idleYield : 1);
        targetR += THREE.MathUtils.lerp(Math.min(half, maxR), half, isPlaying ? right.idleYield : 1);
      }
      left.targetPalmX = targetL;
      right.targetPalmX = targetR;
      const pushL = Math.max(0, rawLeft - targetL);
      const pushR = Math.max(0, targetR - rawRight);
      left.targetYaw =
        pushL > 0.08 ? -Math.min(0.10, ((pushL - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      right.targetYaw =
        pushR > 0.08 ? Math.min(0.10, ((pushR - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      return;
    }

    if (gap >= minSepX && innerOverlap <= 0) return;

    const leftHold = left.holdDurationSec ?? 0;
    const rightHold = right.holdDurationSec ?? 0;
    const leftPlanted = isPlaying && leftHold > 0.08 && rightHold <= 0.08;
    const rightPlanted = isPlaying && rightHold > 0.08 && leftHold <= 0.08;
    let pushL = 0;
    let pushR = 0;
    const maxPushL = getMaxOutwardPushForRig(left, rawLeft, isPlaying, currentBeat, effectiveBpm);
    const maxPushR = getMaxOutwardPushForRig(right, rawRight, isPlaying, currentBeat, effectiveBpm);
    if (leftPlanted) {
      pushR = Math.min(deficit, maxPushR);
      pushL = Math.min(Math.max(0, deficit - pushR), maxPushL);
    } else if (rightPlanted) {
      pushL = Math.min(deficit, maxPushL);
      pushR = Math.min(Math.max(0, deficit - pushL), maxPushR);
    } else {
      pushL = Math.min(deficit * 0.5, maxPushL);
      pushR = Math.min(deficit * 0.5, maxPushR);
      if (pushL + pushR < deficit) {
        const rem = deficit - pushL - pushR;
        if (pushL < maxPushL) pushL = Math.min(maxPushL, pushL + rem);
        else if (pushR < maxPushR) pushR = Math.min(maxPushR, pushR + rem);
      }
    }
    left.targetPalmX -= pushL;
    right.targetPalmX += pushR;

    left.targetYaw = -Math.min(MAX_COLLISION_YAW_RAD, (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24);
    right.targetYaw = Math.min(MAX_COLLISION_YAW_RAD, (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24);

    const remainingGap = right.targetPalmX - left.targetPalmX;
    if (remainingGap < minSepX) {
      const existingZSep = Math.abs(right.targetPalmZ - left.targetPalmZ);
      const zStaggerNeed = 1 - THREE.MathUtils.smoothstep(existingZSep, 0.24, 0.56);
      const missingKeys = (minSepX - remainingGap) / WHITE_KEY_PITCH;
      const tightT = THREE.MathUtils.smoothstep(missingKeys, 0, 4.8) * zStaggerNeed;
      const arch = THREE.MathUtils.smoothstep(missingKeys, 1.8, 4.6) * zStaggerNeed;
      if (tightT > 1e-4 || arch > 1e-4) {
        const leftDeeper = left.targetPalmZ < right.targetPalmZ - 0.04;
        const upper = leftPlanted ? right : rightPlanted ? left : leftDeeper ? left : right;
        const lower = upper === left ? right : left;
        upper.targetPalmY += tightT * 0.04 + arch * 0.21;
        upper.targetPalmZ -= tightT * 0.03 + arch * 0.12;
        const lowerHasThumbWhite = lower.activeNotes.some((n) => n.finger === 1 && !getCachedKeySpec(n.midi).isBlack);
        if (!lowerHasThumbWhite && !leftPlanted && !rightPlanted) {
          lower.targetPalmZ += tightT * 0.04;
        }
      }
    }
  }

  private enforcePalmUndersideClearance(
    rig: HandRig,
    palmQuat: THREE.Quaternion,
    palmCenter: THREE.Vector3,
    spreadX: number,
    margin: number,
  ): number {
    let maxDeficit = 0;
    const minY = WHITE_KEY_TOP_Y + margin;
    for (let i = 0; i < PALM_UNDERSIDE_POINTS.length; i++) {
      const pt = PALM_UNDERSIDE_POINTS[i];
      this.tmpClearWorld
        .set(pt.x * rig.sign * spreadX, pt.y, pt.z)
        .applyQuaternion(palmQuat)
        .add(palmCenter);
      const def = minY - this.tmpClearWorld.y;
      if (def > maxDeficit) maxDeficit = def;
    }
    return maxDeficit;
  }

  private liftIdleTipLocalAboveKeys(
    rig: HandRig,
    finger: FingerNumber,
    tipLocal: THREE.Vector3,
    scaleX: number,
    invScaleX: number,
    hoverMargin: number,
    featherScale = 1,
    isReattack = false,
    allowStraightRescue = false,
  ): void {
    const featherX = isReattack ? 0 : IDLE_FEATHER_X * featherScale;
    const featherZ = isReattack ? 0 : IDLE_FEATHER_Z * featherScale;
    const extraMargin = isReattack ? 0.006 : hoverMargin;
    const liftTipToClearKeys = () => {
      this.tmpClearWorld
        .set(tipLocal.x * scaleX, tipLocal.y * HAND_SCALE, tipLocal.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      const surfY = getKeySurfaceHeightAt(
        this.tmpClearWorld.x,
        this.tmpClearWorld.z,
        FINGER_FOOTPRINT_RX[finger],
        FINGER_FOOTPRINT_RZ[finger],
        featherX,
        featherZ,
      );
      if (surfY <= 0) return;
      const minTipY = surfY + FINGER_TIP_SKIN_RADIUS[finger] + extraMargin;
      if (this.tmpClearWorld.y < minTipY) {
        this.tmpClearWorld.y = minTipY;
        tipLocal
          .copy(this.tmpClearWorld)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        tipLocal.x *= invScaleX;
        tipLocal.y *= INV_HAND_SCALE;
        tipLocal.z *= INV_HAND_SCALE;
      }
    };

    liftTipToClearKeys();

    // Preserve a natural relaxed pianist C-arch for idle non-thumb fingers:
    // never push straight forward to 96.5% over black keys, softly curve Z back
    // when lateral separation or lifting would otherwise straighten the finger,
    // and smoothly curl inward if a deep black-key palm position would push the fingertip
    // behind the keyboard back edge (KEY_BACK_Z).
    const chain = rig.chains[finger - 1];
    if (chain && !chain.isThumb && !isReattack && !allowStraightRescue) {
      const j0 = chain.restPosAligned[0];
      const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
      this.tmpClearWorld
        .set(j0.x * scaleX, j0.y * HAND_SCALE, j0.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      const availDzLocal = Math.max(0.01, (this.tmpClearWorld.z - (KEY_BACK_Z + 0.04)) * INV_HAND_SCALE);
      const dx = tipLocal.x - j0.x;
      let dy = tipLocal.y - j0.y;
      const dz = tipLocal.z - j0.z;
      const minReachFloor = chain.minReachable * 1.006;
      const baseMinArchDist = totalL * (dy > 0.014 ? 0.870 : 0.848);
      const baseMaxArchDist = totalL * 0.885;
      const rawBackMaxDist = Math.max(minReachFloor, Math.hypot(dx, dy, availDzLocal));
      let zAdjusted = false;
      if (rawBackMaxDist < baseMinArchDist) {
        // When deep palm Z requires tighter curl to stay inside KEY_BACK_Z, gently elevate Y
        // so the distal joint stays comfortably un-clawed (theta2 > -65°).
        const curlRatio = rawBackMaxDist / totalL;
        const deepCurlT = THREE.MathUtils.smoothstep(0.835 - curlRatio, 0, 0.080);
        if (deepCurlT > 0) {
          const minNonClawY = j0.y + THREE.MathUtils.lerp(-0.008, 0.0065, deepCurlT);
          if (tipLocal.y < minNonClawY) {
            tipLocal.y = minNonClawY;
            dy = tipLocal.y - j0.y;
            zAdjusted = true;
          }
        }
      }
      const backSafeMaxDist = Math.max(minReachFloor, Math.hypot(dx, dy, availDzLocal));
      const minArchDist = Math.min(baseMinArchDist, backSafeMaxDist);
      const maxArchDist = Math.min(baseMaxArchDist, backSafeMaxDist);
      const dist = Math.hypot(dx, dy, dz);
      if (dist < minArchDist) {
        const remSq = minArchDist * minArchDist - dx * dx - dy * dy;
        if (remSq > 0.00048) {
          tipLocal.z = Math.min(tipLocal.z, j0.z - Math.sqrt(remSq));
          zAdjusted = true;
        }
      } else if (dist > maxArchDist) {
        const targetDist = Math.min(totalL * 0.878, maxArchDist);
        const remSq = targetDist * targetDist - dx * dx - dy * dy;
        if (remSq > 0.00048) {
          tipLocal.z = Math.max(tipLocal.z, j0.z - Math.sqrt(remSq));
          zAdjusted = true;
        }
      }
      if (zAdjusted) {
        liftTipToClearKeys();
      }
    }
  }

  private applyIdleFingerClearance(
    rig: HandRig,
    chain: FingerChain,
    desiredPhi: number,
    scaleX: number,
    invScaleX: number,
    hoverMargin: number,
    maxSplayOverride?: number,
    featherScale = 1,
    allowStraightRescue = false,
  ): void {
    const f = chain.finger;
    const rX = FINGER_FOOTPRINT_RX[f];
    const rZ = FINGER_FOOTPRINT_RZ[f];
    const j0 = chain.restPosAligned[0];
    const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
    this.tmpClearWorld
      .set(j0.x * scaleX, j0.y * HAND_SCALE, j0.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    const availDzLocal = Math.max(0.01, (this.tmpClearWorld.z - (KEY_BACK_Z + 0.04)) * INV_HAND_SCALE);
    // Relax over-curled idle non-thumb fingers BEFORE the key-clearance passes so any -Z extension is fully cleared
    if (!chain.isActive && !chain.isThumb && chain.lastPipBendDeg > 56 && chain.lastTheta2Deg < -61) {
      this.tmpSolvedTipLocal.copy(chain.solvedTipAligned);
      const dxR = this.tmpSolvedTipLocal.x - j0.x;
      const dyR = this.tmpSolvedTipLocal.y - j0.y;
      const relaxReach = totalL * 0.872;
      const remZSqR = relaxReach * relaxReach - dxR * dxR - dyR * dyR;
      if (remZSqR > 0.0004) {
        const wantDzR = Math.sqrt(remZSqR);
        if (wantDzR > availDzLocal) {
          this.tmpSolvedTipLocal.y = Math.max(this.tmpSolvedTipLocal.y, j0.y + 0.0065);
          this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - Math.max(chain.minReachable * 0.96, availDzLocal));
        } else {
          this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - wantDzR);
        }
        this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, maxSplayOverride);
      }
    }
    for (let pass = 0; pass < 6; pass++) {
      this.tmpTipWorld
        .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      this.tmpJ2World
        .set(this.tmpJ2.x * scaleX, this.tmpJ2.y * HAND_SCALE, this.tmpJ2.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      this.tmpJ1World
        .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);

      const sT = Math.max(
        getKeySurfaceHeightAt(this.tmpTipWorld.x, this.tmpTipWorld.z, rX, rZ, IDLE_FEATHER_X * featherScale, IDLE_FEATHER_Z * featherScale),
        getKeySurfaceHeightAt(this.tmpTipWorld.x, this.tmpTipWorld.z, rX, rZ),
      );
      const s2 = Math.max(
        getKeySurfaceHeightAt(this.tmpJ2World.x, this.tmpJ2World.z, rX, rZ * 0.75, IDLE_FEATHER_X * featherScale, IDLE_FEATHER_Z * featherScale),
        getKeySurfaceHeightAt(this.tmpJ2World.x, this.tmpJ2World.z, rX, rZ * 0.75),
      );
      const s1 = Math.max(
        getKeySurfaceHeightAt(this.tmpJ1World.x, this.tmpJ1World.z, rX, rZ * 0.75, IDLE_FEATHER_X * featherScale, IDLE_FEATHER_Z * featherScale),
        getKeySurfaceHeightAt(this.tmpJ1World.x, this.tmpJ1World.z, rX, rZ * 0.75),
      );

      const dT = sT > 0 ? sT + FINGER_TIP_SKIN_RADIUS[f] + hoverMargin - this.tmpTipWorld.y : 0;
      const d2 = s2 > 0 ? s2 + FINGER_J2_SKIN_RADIUS[f] + IDLE_JOINT_MARGIN - this.tmpJ2World.y : 0;
      const d1 = s1 > 0 ? s1 + FINGER_J1_SKIN_RADIUS[f] + IDLE_JOINT_MARGIN - this.tmpJ1World.y : 0;
      const lift = Math.max(0, dT, d2 * 1.35, d1 * 1.8);
      if (lift <= 1e-4) break;

      const liftRamp = THREE.MathUtils.smoothstep(lift, 0, 0.015);
      this.tmpTipWorld.y += lift + 0.008 * liftRamp;
      const needBlackLift = sT > WHITE_KEY_TOP_Y + 0.05 && dT > 0.003;
      const useSplay =
        needBlackLift || (pass >= 2 && lift > 0.004)
          ? Math.max(maxSplayOverride ?? 0, ACTIVE_MAX_SPLAY_RAD[f])
          : maxSplayOverride;
      if (needBlackLift && pass >= 2) {
        // Pull tip gently toward j0 in X so high vertical lift over a black key stays within bone reach
        this.tmpTipWorld.x = THREE.MathUtils.lerp(this.tmpTipWorld.x, rig.palmCenter.x + j0.x * scaleX, 0.14);
      }
      if (chain.isThumb && needBlackLift && pass >= 1) {
        // Thumb cannot easily bend sharply above MCP at far -Z over a black key: step Z gently forward off the black key
        // while keeping horizontal/vertical reach above minReachable so IK never plunges tip downward.
        const j0WorldZ = rig.palmCenter.z + j0.z * HAND_SCALE;
        const j0WorldY = rig.palmCenter.y + j0.y * HAND_SCALE;
        const dyW = this.tmpTipWorld.y - j0WorldY;
        const dxW = this.tmpTipWorld.x - (rig.palmCenter.x + j0.x * scaleX);
        const minReachW = chain.minReachable * HAND_SCALE * 1.02;
        const minZSpan = dyW < 0
          ? Math.sqrt(Math.max(0.09, minReachW * minReachW - dyW * dyW - dxW * dxW))
          : 0.25;
        const maxSafeFwdZ = j0WorldZ - minZSpan;
        const frontOffBlackZ = Math.min(
          maxSafeFwdZ,
          KEY_FRONT_Z - 0.08,
          Math.max(this.tmpTipWorld.z + 0.14, KEY_BACK_Z + BLACK_KEY_DEPTH + 0.12),
        );
        if (frontOffBlackZ > this.tmpTipWorld.z) {
          this.tmpTipWorld.z = THREE.MathUtils.lerp(this.tmpTipWorld.z, frontOffBlackZ, pass >= 2 ? 0.85 : 0.45);
        }
      }
      this.tmpSolvedTipLocal
        .copy(this.tmpTipWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;

      const dx = this.tmpSolvedTipLocal.x - j0.x;
      const dy = this.tmpSolvedTipLocal.y - j0.y;
      const dz = this.tmpSolvedTipLocal.z - j0.z;
      const dist = Math.hypot(dx, dy, dz);
      const horiz = Math.hypot(dx, dz);
      if (!chain.isThumb && !allowStraightRescue) {
        const archT = THREE.MathUtils.smoothstep(chain.lastTheta0Deg, 32, 41);
        const backSafeMaxDist = Math.max(chain.minReachable * 1.006, Math.hypot(dx, dy, availDzLocal));
        const minArchDist = Math.min(totalL * THREE.MathUtils.lerp(0.852, 0.880, archT), backSafeMaxDist);
        const maxArchDist = Math.min(totalL * 0.888, backSafeMaxDist);
        if ((archT > 0 || lift > 0.015) && dist < minArchDist) {
          const remSq = minArchDist * minArchDist - dx * dx - dy * dy;
          if (remSq > 0.00048) {
            this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - Math.sqrt(remSq));
          }
        } else if (dist > maxArchDist && horiz > 1e-4) {
          const clampDist = Math.min(totalL * 0.882, backSafeMaxDist);
          const allowHoriz = Math.sqrt(Math.max(0.00048, clampDist * clampDist - dy * dy));
          if (horiz > allowHoriz) {
            const remZSq = allowHoriz * allowHoriz - dx * dx;
            if (remZSq > 0.00048) {
              this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
            } else {
              const k = allowHoriz / horiz;
              this.tmpSolvedTipLocal.x = j0.x + dx * k;
              this.tmpSolvedTipLocal.z = j0.z + dz * k;
            }
          }
        }
      } else if (dist > totalL * 0.97 && horiz > 1e-4) {
        const allowHoriz = Math.sqrt(Math.max(0.0004, (totalL * 0.96) * (totalL * 0.96) - dy * dy));
        if (horiz > allowHoriz) {
          const remZSq = allowHoriz * allowHoriz - dx * dx;
          if (remZSq > 0.0004) {
            this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
          } else {
            const k = allowHoriz / horiz;
            this.tmpSolvedTipLocal.x = j0.x + dx * k;
            this.tmpSolvedTipLocal.z = j0.z + dz * k;
          }
        }
      }
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, useSplay);
    }
    this.cacheChainWorldJoints(rig, chain, scaleX);
    if (!chain.isActive) {
      // Multi-pass exact key-surface safeguard covering tip, j2, AND j1 (eliminates idleW, idleB, idleJ, idleTipClip)
      for (let safePass = 0; safePass < 5; safePass++) {
        const sT = getKeySurfaceHeightAt(chain.lastTipWorld.x, chain.lastTipWorld.z, rX, rZ);
        const s2 = getKeySurfaceHeightAt(chain.lastJ2World.x, chain.lastJ2World.z, rX, rZ * 0.75);
        const s1 = getKeySurfaceHeightAt(chain.lastJ1World.x, chain.lastJ1World.z, rX, rZ * 0.75);
        const dT = sT > 0 ? sT + FINGER_TIP_SKIN_RADIUS[f] + 0.006 - chain.lastTipWorld.y : 0;
        const d2 = s2 > 0 ? s2 + FINGER_J2_SKIN_RADIUS[f] + 0.006 - chain.lastJ2World.y : 0;
        const d1 = s1 > 0 ? s1 + FINGER_J1_SKIN_RADIUS[f] + 0.006 - chain.lastJ1World.y : 0;
        const needLift = Math.max(0, dT, d2 * 1.45, d1 * 2.0);
        if (needLift <= 1e-4) break;

        this.tmpTipWorld.copy(chain.lastTipWorld);
        this.tmpTipWorld.y += needLift + 0.012 + safePass * 0.008;
        if (safePass >= 2 && (d2 > 0 || d1 > 0 || (sT > WHITE_KEY_TOP_Y + 0.05 && dT > 0))) {
          this.tmpTipWorld.x = THREE.MathUtils.lerp(this.tmpTipWorld.x, chain.lastJ0World.x, 0.22);
        }
        this.tmpSolvedTipLocal
          .copy(this.tmpTipWorld)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        if (safePass >= 2 && (d1 > 0 || d2 > 0)) {
          this.tmpSolvedTipLocal.y = Math.max(this.tmpSolvedTipLocal.y, j0.y + 0.014 + (safePass - 2) * 0.016);
        }
        const dx = this.tmpSolvedTipLocal.x - j0.x;
        let dy = this.tmpSolvedTipLocal.y - j0.y;
        const dz = this.tmpSolvedTipLocal.z - j0.z;
        const dist = Math.hypot(dx, dy, dz);
        const keepCurved = !chain.isThumb && !allowStraightRescue && safePass < 3;
        const minReach = Math.max(chain.minReachable + 0.004, totalL * (keepCurved ? 0.84 : 0.78));
        const targetReach = totalL * (keepCurved ? 0.875 : 0.92);
        const maxReach = totalL * (keepCurved ? 0.892 : 0.955);
        if (dist < minReach || dist > maxReach) {
          if (Math.abs(dy) > targetReach * 0.85) {
            dy = Math.sign(dy) * targetReach * 0.85;
            this.tmpSolvedTipLocal.y = j0.y + dy;
          }
          const remZSq = targetReach * targetReach - dx * dx - dy * dy;
          if (remZSq > 0.0004) {
            this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
          } else if (dist > 1e-4) {
            const s = targetReach / dist;
            this.tmpSolvedTipLocal.set(j0.x + dx * s, j0.y + Math.max(dy, dy * s), j0.z + dz * s);
          }
        }
        const phiTry = safePass >= 3 ? Math.min(desiredPhi, 6) : safePass >= 2 ? Math.min(desiredPhi, 14) : safePass >= 1 ? Math.min(desiredPhi, 24) : desiredPhi;
        this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phiTry, ACTIVE_MAX_SPLAY_RAD[f]);
        this.cacheChainWorldJoints(rig, chain, scaleX);
      }
      // Post-clearance claw check: only relax if the relaxed posture remains strictly clear of all key surfaces
      if (!chain.isThumb && chain.lastPipBendDeg > 57.5 && chain.lastTheta2Deg < -63.5) {
        const savedX = chain.solvedTipAligned.x;
        const savedY = chain.solvedTipAligned.y;
        const savedZ = chain.solvedTipAligned.z;
        this.tmpSolvedTipLocal.set(savedX, savedY, savedZ);
        const dx = this.tmpSolvedTipLocal.x - j0.x;
        const dy = this.tmpSolvedTipLocal.y - j0.y;
        const relaxReach = totalL * 0.875;
        const remZSq = relaxReach * relaxReach - dx * dx - dy * dy;
        if (remZSq > 0.0004) {
          const wantDz = Math.sqrt(remZSq);
          if (wantDz > availDzLocal) {
            this.tmpSolvedTipLocal.y = Math.max(this.tmpSolvedTipLocal.y, j0.y + 0.0065);
          } else {
            this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - wantDz);
          }
          this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, Math.min(desiredPhi, 26), maxSplayOverride ?? ACTIVE_MAX_SPLAY_RAD[f]);
          this.cacheChainWorldJoints(rig, chain, scaleX);
          const sTc = getKeySurfaceHeightAt(chain.lastTipWorld.x, chain.lastTipWorld.z, rX, rZ);
          const s2c = getKeySurfaceHeightAt(chain.lastJ2World.x, chain.lastJ2World.z, rX, rZ * 0.75);
          const s1c = getKeySurfaceHeightAt(chain.lastJ1World.x, chain.lastJ1World.z, rX, rZ * 0.75);
          const clipped =
            (sTc > 0 && chain.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f] < sTc + 0.002) ||
            (s2c > 0 && chain.lastJ2World.y - FINGER_J2_SKIN_RADIUS[f] < s2c + 0.002) ||
            (s1c > 0 && chain.lastJ1World.y - FINGER_J1_SKIN_RADIUS[f] < s1c + 0.002);
          if (clipped) {
            this.tmpSolvedTipLocal.set(savedX, savedY, savedZ);
            this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, maxSplayOverride ?? ACTIVE_MAX_SPLAY_RAD[f]);
            this.cacheChainWorldJoints(rig, chain, scaleX);
          }
        }
      }
    }
  }

  private cacheChainWorldJoints(rig: HandRig, chain: FingerChain, scaleX: number): void {
    const j0 = chain.restPosAligned[0];
    chain.lastJ0World
      .set(j0.x * scaleX, j0.y * HAND_SCALE, j0.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastJ1World
      .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastJ2World
      .set(this.tmpJ2.x * scaleX, this.tmpJ2.y * HAND_SCALE, this.tmpJ2.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastTipWorld
      .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
  }

  private computeSplayConeInterval(
    rig: HandRig,
    spreadX: number,
    yaw: number,
    palmZ: number,
    palmY = rig.palmCenter.y,
    zBias = 0,
    notesOverride?: readonly NoteEvent[],
  ): { loX: number; hiX: number } {
    let loX = -Infinity;
    let hiX = Infinity;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const notes = notesOverride ?? rig.activeNotes;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger;
      const chain = rig.chains[f - 1];
      if (!chain) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.055 : KEY_FRONT_Z - 0.05;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.08
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
          : KEY_BACK_Z + 0.24;
      const strikeZ = spec.isBlack
        ? zBias < 0
          ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.24
          : zBias > 0 || f === 1
            ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.06
            : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : zBias < 0
          ? f === 1 && !thumbCanGoDeep
            ? BLACK_KEY_FRONT_Z + 0.03
            : KEY_BACK_Z + 0.26
          : zBias > 0
            ? KEY_FRONT_Z - 0.07
            : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      const j0 = chain.restPosAligned[0];
      const j0xW = j0.x * HAND_SCALE * spreadX;
      const j0yW = j0.y * HAND_SCALE;
      const j0zW = j0.z * HAND_SCALE;
      const totalScene = (chain.lengths[0] + chain.lengths[1] + chain.lengths[2]) * HAND_SCALE;
      const dy = strikeY - (palmY + j0yW);
      const maxHoriz = Math.sqrt(Math.max(0.06, (totalScene * 0.94) * (totalScene * 0.94) - dy * dy));
      const j0zWorld = palmZ + j0zW * cosY - j0xW * sinY;
      const dzFront = Math.max(0.20, j0zWorld - keyFrontLim);
      const dzBack = Math.max(0.26, j0zWorld - keyBackLim);
      const dzNominal = THREE.MathUtils.clamp(j0zWorld - strikeZ, dzFront, Math.min(dzBack, maxHoriz * 0.94));
      const dzForLen = Math.min(dzNominal, maxHoriz * 0.90);
      const maxLatLen = Math.sqrt(Math.max(0.04, maxHoriz * maxHoriz - dzForLen * dzForLen));
      const splayCap = ACTIVE_MAX_SPLAY_RAD[f] - (spec.isBlack ? 0.025 : 0.042);
      const yawLo = Math.max(-1.26, chain.restYaw - splayCap);
      const yawHi = Math.min(1.26, chain.restYaw + splayCap);
      const minDx = Math.max(-maxLatLen, dzNominal * Math.tan(yawLo)) * spreadX;
      const maxDx = Math.min(maxLatLen, dzNominal * Math.tan(yawHi)) * spreadX;
      const localZ = j0zW - dzNominal;
      const relMinX = (j0xW + minDx) * cosY + localZ * sinY;
      const relMaxX = (j0xW + maxDx) * cosY + localZ * sinY;
      const loN = spec.x - Math.max(relMinX, relMaxX);
      const hiN = spec.x - Math.min(relMinX, relMaxX);
      if (loN > loX) loX = loN;
      if (hiN < hiX) hiX = hiN;
    }
    return { loX, hiX };
  }

  private computeMaxAllowedPalmZ(rig: HandRig, notesOverride?: readonly NoteEvent[]): number {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) return Infinity;
    let maxZ = Infinity;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.065 : KEY_FRONT_Z - 0.055;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const j0 = ch.restPosAligned[0];
      const j0xLocal = j0.x * HAND_SCALE * rig.currentPalmSpreadX;
      const j0zLocal = j0.z * HAND_SCALE;
      const j0xW = rig.palmCenter.x + j0xLocal * cosY + j0zLocal * sinY;
      const j0zW = rig.palmCenter.z - j0xLocal * sinY + j0zLocal * cosY;
      const j0yW = rig.palmCenter.y + j0.y * HAND_SCALE;
      const dWx = spec.x - j0xW;
      const dWz = keyFrontLim - j0zW;
      const dx = (dWx * cosY - dWz * sinY) / rig.currentPalmSpreadX;
      const dy = strikeY - j0yW;
      const maxR = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE * 0.98;
      const maxDz = Math.sqrt(Math.max(0.04, maxR * maxR - dx * dx - dy * dy));
      const allowedZ = keyFrontLim - (j0zLocal * cosY - j0xLocal * sinY) + maxDz;
      if (allowedZ < maxZ) maxZ = allowedZ;
    }
    return maxZ;
  }

  private computeMinAllowedPalmZ(
    rig: HandRig,
    reachOnly = false,
    notesOverride?: readonly NoteEvent[],
  ): number {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) return KEY_BACK_Z + 0.85;
    let minZ = KEY_BACK_Z + 0.85;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.13
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
          : KEY_BACK_Z + 0.24;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const j0 = ch.restPosAligned[0];
      const j0xLocal = j0.x * HAND_SCALE * rig.currentPalmSpreadX;
      const j0zLocal = j0.z * HAND_SCALE;
      const j0xW = rig.palmCenter.x + j0xLocal * cosY + j0zLocal * sinY;
      const dy = strikeY - (rig.palmCenter.y + j0.y * HAND_SCALE);
      const totalScene = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
      const minR = totalScene * (ch.isThumb ? 0.80 : 0.72);
      const minDzHard = spec.isBlack ? 0.36 : 0.28;
      const minDzReach = Math.max(minDzHard, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
      let needDz = minDzReach;
      if (!reachOnly) {
        const dxLocal = ((spec.x - j0xW) * cosY) / rig.currentPalmSpreadX;
        const splayCap = ACTIVE_MAX_SPLAY_RAD[f] - 0.025;
        const yawLo = Math.max(-1.24, ch.restYaw - splayCap);
        const yawHi = Math.min(1.24, ch.restYaw + splayCap);
        let minDzSplay = 0;
        if (dxLocal > 0.015 && yawHi > 0.06) {
          minDzSplay = dxLocal / Math.tan(yawHi);
        } else if (dxLocal < -0.015 && yawLo < -0.06) {
          minDzSplay = (-dxLocal) / Math.tan(-yawLo);
        }
        const maxDzCap = Math.sqrt(Math.max(0.04, (totalScene * 0.88) * (totalScene * 0.88) - dy * dy));
        needDz = Math.max(minDzReach, Math.min(maxDzCap, minDzSplay));
      }
      const floorZ = keyBackLim - (j0zLocal * cosY - j0xLocal * sinY) + needDz;
      if (floorZ > minZ) minZ = floorZ;
    }
    return minZ;
  }

  private computeMaxSafePalmY(
    rig: HandRig,
    zBias = 0,
    notesOverride?: readonly NoteEvent[],
  ): number {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) return WHITE_KEY_TOP_Y + 1.40;
    let maxY = WHITE_KEY_TOP_Y + 1.38;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const j0 = ch.restPosAligned[0];
      const j0x = rig.palmCenter.x + (j0.x * HAND_SCALE * rig.currentPalmSpreadX) * cosY + (j0.z * HAND_SCALE) * sinY;
      const j0z = rig.palmCenter.z - (j0.x * HAND_SCALE * rig.currentPalmSpreadX) * sinY + (j0.z * HAND_SCALE) * cosY;
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.13
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
          : KEY_BACK_Z + 0.24;
      const nominalZ = spec.isBlack
        ? f === 1
          ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
          : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      const estZ =
        zBias < 0
          ? Math.max(keyBackLim, Math.min(keyFrontLim, j0z - 0.48))
          : zBias > 0
            ? Math.max(keyBackLim, Math.min(keyFrontLim, keyFrontLim - 0.04))
            : THREE.MathUtils.clamp(nominalZ, keyBackLim, keyFrontLim);
      const dWx = spec.x - j0x;
      const dWz = estZ - j0z;
      const dx = (dWx * cosY - dWz * sinY) / rig.currentPalmSpreadX;
      const dz = dWx * sinY + dWz * cosY;
      const horizSq = dx * dx + dz * dz;
      const maxR = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE * 0.98;
      const baseStrikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085;
      const minCapFloor = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET + (spec.isBlack ? 0.062 : 0);
      if (horizSq >= maxR * maxR - 0.01) {
        maxY = Math.min(maxY, minCapFloor);
      } else {
        const allowDy = Math.sqrt(maxR * maxR - horizSq);
        const capY = Math.max(minCapFloor, baseStrikeY + ACTIVE_TIP_Y_PAD[f] + allowDy - j0.y * HAND_SCALE);
        if (capY < maxY) maxY = capY;
      }
    }
    return Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, maxY);
  }

  private refineActivePalmForSplayCones(rig: HandRig, notesOverride?: readonly NoteEvent[]): void {
    if (!rig.loaded || rig.chains.length < 5) return;
    let notes: readonly NoteEvent[] = notesOverride ?? rig.activeNotes;
    const traj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    if (notes.length === 0) {
      // During a brief SAME_KEY_REATTACK gap between repeated strikes in live playback, anchor the
      // palm statelessly to the repeated pose's exact splay-cone / Y / Z envelope so the palm stays
      // rock-steady (never override paused single-idle encroachment avoidance).
      if (rig.lastIsPlaying && traj?.regime === 'SAME_KEY_REATTACK' && rig.poses && rig.poses.length > 0) {
        const upPose = rig.poses[rig.poseIndex + 1];
        const curPose = rig.poses[rig.poseIndex];
        const upSharesCur =
          !!upPose &&
          !!curPose &&
          upPose.notes.some((un) => curPose.notes.some((cn) => cn.midi === un.midi));
        const reattackPose =
          upPose && upPose.notes.length > 0 && upPose.beat - rig.lastBeat <= 2.0 && (!curPose || curPose.notes.length === 0 || upSharesCur)
            ? upPose
            : curPose && curPose.notes.length > 0
              ? curPose
              : null;
        if (reattackPose) {
          notes = reattackPose.notes;
        }
      }
    }
    if (notes.length === 0) return;

    const hasNonDeepThumbWhite = notes.some((n) => {
      if (n.finger !== 1) return false;
      const s = getCachedKeySpec(n.midi);
      if (s.isBlack) return false;
      const pc = ((n.midi % 12) + 12) % 12;
      return pc !== 0 && pc !== 4 && pc !== 5 && pc !== 11;
    });
    // Clamp Z into [minZ, maxZ] BEFORE the yaw/cone search so maxZ clamping cannot trigger
    // a discontinuous branch flip between opposite extreme yaw angles on a sustained chord.
    const preMaxZ = this.computeMaxAllowedPalmZ(rig, notes);
    const preMinZ = hasNonDeepThumbWhite ? this.computeMinAllowedPalmZ(rig, true, notes) : -Infinity;
    if (hasNonDeepThumbWhite && preMinZ <= preMaxZ && rig.palmCenter.z < preMinZ) {
      rig.palmCenter.z = preMinZ;
    } else if (rig.palmCenter.z > preMaxZ) {
      rig.palmCenter.z = preMaxZ;
    }

    const desiredX = rig.palmCenter.x;
    const baseYaw = rig.currentYaw;
    let spread = rig.currentPalmSpreadX;
    let yaw = baseYaw;
    let cone = this.computeSplayConeInterval(rig, spread, yaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
    if (cone.loX > cone.hiX && spread < MAX_PALM_SPREAD_X) {
      const widened = this.computeSplayConeInterval(rig, MAX_PALM_SPREAD_X, yaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
      if (widened.loX - widened.hiX < cone.loX - cone.hiX) {
        spread = MAX_PALM_SPREAD_X;
        cone = widened;
      }
    }
    if (cone.loX > cone.hiX) {
      const evalYawScore = (c: { loX: number; hiX: number }, cy: number): number => {
        const g = Math.max(0, c.loX - c.hiX);
        const cx = g <= 1e-4 ? THREE.MathUtils.clamp(desiredX, c.loX, c.hiX) : 0.5 * (c.loX + c.hiX);
        return g * 12.0 + Math.abs(cx - desiredX) * 0.45 + Math.abs(cy - baseYaw) * 0.35;
      };
      let bestGap = cone.loX - cone.hiX;
      let bestScore = evalYawScore(cone, yaw);
      let bestYaw = yaw;
      let bestCone = cone;
      const yawStep = 0.02;
      for (let k = -12; k <= 12; k++) {
        const candYaw = k * yawStep;
        const c = this.computeSplayConeInterval(rig, spread, candYaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
        const gap = Math.max(0, c.loX - c.hiX);
        const sc = evalYawScore(c, candYaw);
        if (sc < bestScore - 1e-4) {
          bestGap = gap;
          bestScore = sc;
          bestYaw = candYaw;
          bestCone = c;
        }
      }
      if (bestGap <= 1e-4 && Math.abs(bestYaw - baseYaw) > 1e-4) {
        const bestClampedX = THREE.MathUtils.clamp(desiredX, bestCone.loX, bestCone.hiX);
        let loY = baseYaw;
        let hiY = bestYaw;
        for (let b = 0; b < 6; b++) {
          const midY = 0.5 * (loY + hiY);
          const cm = this.computeSplayConeInterval(rig, spread, midY, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
          if (cm.loX <= cm.hiX) {
            const cxm = THREE.MathUtils.clamp(desiredX, cm.loX, cm.hiX);
            if (Math.abs(cxm - desiredX) <= Math.abs(bestClampedX - desiredX) + 0.015) {
              hiY = midY;
              bestYaw = midY;
              bestCone = cm;
            } else {
              loY = midY;
            }
          } else {
            loY = midY;
          }
        }
      }
      yaw = bestYaw;
      cone = bestCone;
    } else {
      // Smooth continuous anticipation when plannedX glides outside the current splay cone
      // (e.g. before a 0ms silent finger substitution): gently widen spread & rotate wrist yaw
      // proportionally to distOut so the palm follows plannedX smoothly with zero threshold jump.
      const clamped0 = THREE.MathUtils.clamp(desiredX, cone.loX, cone.hiX);
      const distOut0 = Math.abs(desiredX - clamped0);
      if (distOut0 > 1e-4 && traj?.regime !== 'SAME_KEY_REATTACK') {
        const dirX = desiredX > clamped0 ? 1 : -1;
        const wantSpread = Math.min(MAX_PALM_SPREAD_X, spread + distOut0 * 0.42);
        const wantYaw = THREE.MathUtils.clamp(yaw + dirX * Math.min(0.24, distOut0 * 0.48), -0.24, 0.24);
        let trySpread = wantSpread;
        let tryYaw = wantYaw;
        let tryCone = this.computeSplayConeInterval(rig, trySpread, tryYaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
        if (tryCone.loX > tryCone.hiX) {
          let loT = 0;
          let hiT = 1;
          let okSpread = spread;
          let okYaw = yaw;
          let okCone = cone;
          for (let b = 0; b < 5; b++) {
            const midT = 0.5 * (loT + hiT);
            const ms = spread + (wantSpread - spread) * midT;
            const my = yaw + (wantYaw - yaw) * midT;
            const mc = this.computeSplayConeInterval(rig, ms, my, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
            if (mc.loX <= mc.hiX) {
              loT = midT;
              okSpread = ms;
              okYaw = my;
              okCone = mc;
            } else {
              hiT = midT;
            }
          }
          trySpread = okSpread;
          tryYaw = okYaw;
          tryCone = okCone;
        }
        if (tryCone.loX <= tryCone.hiX) {
          const clampedTry = THREE.MathUtils.clamp(desiredX, tryCone.loX, tryCone.hiX);
          if (Math.abs(desiredX - clampedTry) < distOut0 - 1e-4) {
            spread = trySpread;
            yaw = tryYaw;
            cone = tryCone;
          }
        }
      }
    }
    rig.currentPalmSpreadX = spread;
    rig.currentYaw = yaw;
    if (cone.loX <= cone.hiX) {
      rig.palmCenter.x = THREE.MathUtils.clamp(desiredX, cone.loX, cone.hiX);
    } else {
      rig.palmCenter.x = 0.5 * (cone.loX + cone.hiX);
    }
    // Keep palmCenter.x within 3.85 keys of active f2 when f1 is idle (and no crossover),
    // guaranteeing idle f1 has room inside the 4.5k stretch budget to stay on the thumb side of f2.
    let hasF1Note = false;
    let actF2: NoteEvent | null = null;
    for (let ni = 0; ni < notes.length; ni++) {
      if (notes[ni].finger === 1) hasF1Note = true;
      else if (notes[ni].finger === 2) actF2 = notes[ni];
    }
    if (!hasF1Note && actF2 && !rig.hasCrossover) {
      const f2X = getCachedKeySpec(actF2.midi).x;
      const maxF2Dist = WHITE_KEY_PITCH * 3.85;
      const f2Dist = (f2X - rig.palmCenter.x) * (-rig.sign);
      if (f2Dist > maxF2Dist) {
        const wantPalmX = f2X + rig.sign * maxF2Dist;
        let bestX = rig.palmCenter.x;
        let bestYawF2 = rig.currentYaw;
        let bestSprF2 = rig.currentPalmSpreadX;
        let bestOver = f2Dist - maxF2Dist;
        if (cone.loX <= cone.hiX) {
          const cx0 = THREE.MathUtils.clamp(wantPalmX, cone.loX, cone.hiX);
          const ov0 = Math.max(0, (f2X - cx0) * (-rig.sign) - maxF2Dist);
          if (ov0 < bestOver - 1e-4) {
            bestOver = ov0;
            bestX = cx0;
          }
        }
        if (bestOver > 1e-4) {
          const sprTry = MAX_PALM_SPREAD_X;
          for (let k = -12; k <= 12; k++) {
            const cy = k * 0.02;
            const c = this.computeSplayConeInterval(rig, sprTry, cy, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
            if (c.loX > c.hiX) continue;
            const cx = THREE.MathUtils.clamp(wantPalmX, c.loX, c.hiX);
            const ov = Math.max(0, (f2X - cx) * (-rig.sign) - maxF2Dist);
            if (
              ov < bestOver - 1e-4 ||
              (ov <= 1e-4 && bestOver <= 1e-4 && Math.abs(cx - rig.palmCenter.x) + Math.abs(cy - rig.currentYaw) * 0.25 < Math.abs(bestX - rig.palmCenter.x) + Math.abs(bestYawF2 - rig.currentYaw) * 0.25)
            ) {
              bestOver = ov;
              bestX = cx;
              bestYawF2 = cy;
              bestSprF2 = sprTry;
            }
          }
        }
        rig.palmCenter.x = bestX;
        rig.currentYaw = bestYawF2;
        rig.currentPalmSpreadX = bestSprF2;
      }
    }
    const maxZ = this.computeMaxAllowedPalmZ(rig, notes);
    const minZ = hasNonDeepThumbWhite ? this.computeMinAllowedPalmZ(rig, true, notes) : -Infinity;
    if (hasNonDeepThumbWhite && minZ <= maxZ && rig.palmCenter.z < minZ) {
      rig.palmCenter.z = minZ;
      const cone2 = this.computeSplayConeInterval(rig, rig.currentPalmSpreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
      if (cone2.loX <= cone2.hiX) {
        rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone2.loX, cone2.hiX);
      } else {
        rig.palmCenter.x = 0.5 * (cone2.loX + cone2.hiX);
      }
    } else if (rig.palmCenter.z > maxZ) {
      rig.palmCenter.z = maxZ;
      const cone2 = this.computeSplayConeInterval(rig, rig.currentPalmSpreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
      if (cone2.loX <= cone2.hiX) {
        rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone2.loX, cone2.hiX);
      } else {
        rig.palmCenter.x = 0.5 * (cone2.loX + cone2.hiX);
      }
    }
    const maxSafeY = this.computeMaxSafePalmY(rig, 0, notes);
    if (rig.palmCenter.y > maxSafeY) {
      rig.palmCenter.y = maxSafeY;
    }
  }

  private refineActiveWhiteKeyAlley(
    rig: HandRig,
    chain: FingerChain,
    scaleX: number,
    invScaleX: number,
    desiredPhi: number,
    allowApronJump = true,
  ): void {
    if (!chain.isActive || chain.lastIsBlack || chain.lastActiveMidi === null) return;
    const f = chain.finger;
    const rX = SIDE_CLIP_RX[f];
    const rZ = SIDE_CLIP_RZ[f];
    const specX = chain.lastKeyX;
    const maxShiftX = WHITE_KEY_PITCH * 0.25;

    const targetX = chain.lastTipWorld.x;
    const targetY = chain.lastStrikeY + ACTIVE_TIP_Y_PAD[f];
    const targetZ = chain.lastTipWorld.z;

    const solveAt = (tx: number, tz: number, phiOverride = desiredPhi) => {
      this.tmpVecB.set(tx, targetY, tz);
      this.tmpSolvedTipLocal
        .copy(this.tmpVecB)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phiOverride);
      this.cacheChainWorldJoints(rig, chain, scaleX);
      chain.lastKeyZ = chain.lastTipWorld.z;
    };

    const measureAll = (extraYTol = 0) => {
      const hitT = measureBlackKeySidePen(chain.lastTipWorld.x, chain.lastTipWorld.y, chain.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, this.tmpSidePenT);
      const hit2 = measureBlackKeySidePen(chain.lastJ2World.x, chain.lastJ2World.y, chain.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen2);
      const hit1 = measureBlackKeySidePen(chain.lastJ1World.x, chain.lastJ1World.y, chain.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen1);
      const yTol = Math.max(
        extraYTol,
        f === 1 && chain.lastTipWorld.z >= BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1]
          ? 0.032
          : 0.015,
      );
      const valid =
        Math.abs(chain.lastTipWorld.x - specX) <= WHITE_KEY_PITCH * 0.27 &&
        Math.abs(chain.lastTipWorld.y - targetY) <= yTol &&
        chain.lastTipWorld.z >= KEY_BACK_Z + 0.14 &&
        chain.lastTipWorld.z <= KEY_FRONT_Z - 0.03;
      return { hitT, hit2, hit1, worstPen: valid ? Math.max(hitT.pen, hit2.pen, hit1.pen) : 9.9 };
    };

    let cur = measureAll();
    if (cur.worstPen <= 0.0114) return;

    let bestPen = cur.worstPen;
    let bestX = targetX;
    let bestZ = targetZ;

    const candZs: number[] = [];
    if (allowApronJump) {
      if (f === 1) {
        candZs.push(
          BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055,
          BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.14,
          BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.20,
        );
      }
      candZs.push(
        BLACK_KEY_FRONT_Z + rZ + 0.015,
        BLACK_KEY_FRONT_Z + rZ + 0.06,
        WHITE_APRON_MIN_Z + 0.05,
      );
    }
    const maxFwdZ = allowApronJump ? KEY_FRONT_Z - 0.05 : BLACK_KEY_FRONT_Z + 0.04;
    candZs.push(
      targetZ,
      Math.min(maxFwdZ, targetZ + 0.06),
      Math.min(maxFwdZ, targetZ + 0.14),
      Math.min(maxFwdZ, targetZ + 0.22),
      Math.min(maxFwdZ, targetZ + 0.30),
      Math.min(maxFwdZ, targetZ + 0.38),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.03),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.07),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.12),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.18),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.25),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.33),
    );

    for (let zi = 0; zi < candZs.length; zi++) {
      const zTry = candZs[zi];
      let xTry = targetX;
      solveAt(xTry, zTry);
      cur = measureAll();
      if (cur.worstPen < bestPen) {
        bestPen = cur.worstPen;
        bestX = xTry;
        bestZ = zTry;
        if (bestPen <= 0.0114) return;
      }
      if (cur.worstPen > 5.0) continue;
      for (let sub = 0; sub < 6; sub++) {
        const { hitT, hit2, hit1 } = cur;
        let errX = 0;
        if (hitT.hasBothWalls || hit2.hasBothWalls) {
          const alleyCenter = hitT.pen >= hit2.pen ? hitT.targetX : hit2.targetX;
          if (hitT.pen > 0.0112 && hit2.pen > 0.0112) {
            errX = alleyCenter - 0.5 * (chain.lastTipWorld.x + chain.lastJ2World.x);
          } else if (hit2.pen > hitT.pen) {
            errX = alleyCenter - chain.lastJ2World.x;
          } else {
            errX = alleyCenter - chain.lastTipWorld.x;
          }
          if (sub >= 2) errX *= 0.65;
        } else {
          const refHit = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? hit2 : hitT.pen >= hit1.pen ? hitT : hit1;
          const refX = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? chain.lastJ2World.x : hitT.pen >= hit1.pen ? chain.lastTipWorld.x : chain.lastJ1World.x;
          errX = refHit.targetX - refX;
        }
        if (Math.abs(errX) < 1e-4) break;
        xTry = THREE.MathUtils.clamp(xTry + errX, specX - maxShiftX, specX + maxShiftX);
        solveAt(xTry, zTry);
        cur = measureAll();
        if (cur.worstPen < bestPen) {
          bestPen = cur.worstPen;
          bestX = xTry;
          bestZ = zTry;
          if (bestPen <= 0.0114) return;
        }
        if (cur.worstPen > 5.0) break;
      }
    }

    if (bestPen > 0.0114) {
      for (const z of candZs) {
        for (const fraction of [0, 0.5, -0.5, 1, -1]) {
          const x = specX + fraction * maxShiftX;
          solveAt(x, z);
          cur = measureAll();
          if (cur.worstPen < bestPen) {
            bestPen = cur.worstPen;
            bestX = x;
            bestZ = z;
            if (bestPen <= 0.0114) return;
          }
        }
      }
    }
    if (bestPen > 0.0114 && allowApronJump) {
      const apronZs = [
        BLACK_KEY_FRONT_Z + rZ + 0.015,
        BLACK_KEY_FRONT_Z + rZ + 0.045,
        BLACK_KEY_FRONT_Z + rZ + 0.075,
        BLACK_KEY_FRONT_Z + rZ + 0.11,
        WHITE_APRON_MIN_Z,
        WHITE_APRON_MIN_Z + 0.05,
        BLACK_KEY_FRONT_Z + rZ + 0.16,
        BLACK_KEY_FRONT_Z + rZ + 0.22,
      ];
      const phiTries = [desiredPhi];
      for (const z of apronZs) {
        for (const phiTry of phiTries) {
          for (const fraction of [0, 0.5, -0.5]) {
            const x = specX + fraction * maxShiftX;
            solveAt(x, z, phiTry);
            cur = measureAll(0.030);
            if (cur.worstPen < bestPen) {
              bestPen = cur.worstPen;
              bestX = x;
              bestZ = z;
              if (bestPen <= 0.0114) return;
            }
          }
        }
      }
      if (bestPen > 5 || cur.worstPen > bestPen + 1e-5) {
        solveAt(bestX, bestZ);
      }
      return;
    }
    if (bestPen > 5 || cur.worstPen > bestPen + 1e-5) {
      solveAt(bestX, bestZ);
    }
  }

  private resolveActiveActiveCapsuleHits(
    rig: HandRig,
    scaleX: number,
    invScaleX: number,
    desiredPhis: number[],
  ): void {
    if (rig.activeNotes.length < 2) return;
    const evalPairPen = (cA: FingerChain, cB: FingerChain, adj: boolean): number => {
      const rA = PHALANX_CAPSULE_R[cA.finger];
      const rB = PHALANX_CAPSULE_R[cB.finger];
      const d11 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
      const d22 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
      const d12 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
      const d21 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
      let pen = Math.max(rA[1] + rB[1] - d11, rA[2] + rB[2] - d22, rA[1] + rB[2] - d12, rA[2] + rB[1] - d21);
      this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
      pen = Math.max(
        pen,
        rA[1] + rB[0] - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World),
        rA[2] + rB[0] - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World),
      );
      if (!(cA.finger === 1 && cB.finger === 2)) {
        this.tmpVecA.lerpVectors(cA.lastJ0World, cA.lastJ1World, adj ? 0.45 : 0.0);
        pen = Math.max(
          pen,
          rA[0] + rB[1] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ1World, cB.lastJ2World),
          rA[0] + rB[2] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ2World, cB.lastTipWorld),
        );
      }
      return pen;
    };
    const evalAllActivePen = (): number => {
      let worst = 0;
      for (let i = 0; i < 5; i++) {
        const cA = rig.chains[i];
        if (!cA.isActive) continue;
        for (let j = i + 1; j < 5; j++) {
          const cB = rig.chains[j];
          if (!cB.isActive) continue;
          const p = evalPairPen(cA, cB, j === i + 1);
          if (p > worst) worst = p;
        }
      }
      return worst;
    };
    if (evalAllActivePen() <= 0.0068) return;

    const solveActiveAt = (ch: FingerChain, tx: number, tz: number, phiTry: number): boolean => {
      const f = ch.finger;
      const spec = ch.lastActiveMidi !== null ? getCachedKeySpec(ch.lastActiveMidi) : null;
      if (!spec) return false;
      const ty = ch.lastStrikeY + ACTIVE_TIP_Y_PAD[f];
      this.tmpVecB.set(tx, ty, tz);
      this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phiTry);
      this.cacheChainWorldJoints(rig, ch, scaleX);
      ch.lastKeyZ = ch.lastTipWorld.z;
      const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
      if (tipBot - ch.lastStrikeY > 0.032) return false;
      if (Math.abs(ch.lastTipWorld.x - spec.x) > WHITE_KEY_PITCH * 0.275) return false;
      if (spec.isBlack) {
        if (ch.lastTipWorld.z < KEY_BACK_Z + 0.095 || ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.012) return false;
      } else {
        if (ch.lastTipWorld.z < KEY_BACK_Z + 0.155 || ch.lastTipWorld.z > KEY_FRONT_Z - 0.036) return false;
        if (checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, f) > 0.0114) return false;
      }
      return true;
    };

    for (let i = 0; i < 5; i++) {
      const cA = rig.chains[i];
      if (!cA.isActive || cA.lastActiveMidi === null) continue;
      for (let j = i + 1; j < 5; j++) {
        const cB = rig.chains[j];
        if (!cB.isActive || cB.lastActiveMidi === null) continue;
        const initPen = evalPairPen(cA, cB, j === i + 1);
        if (initPen <= 0.0068) continue;

        const specA = getCachedKeySpec(cA.lastActiveMidi);
        const specB = getCachedKeySpec(cB.lastActiveMidi);
        const dir = Math.abs(specB.x - specA.x) > 1e-4 ? Math.sign(specB.x - specA.x) : rig.sign;
        const maxShift = WHITE_KEY_PITCH * 0.272;
        const saveAx = cA.lastTipWorld.x, saveAz = cA.lastTipWorld.z, saveAphi = desiredPhis[i];
        const saveBx = cB.lastTipWorld.x, saveBz = cB.lastTipWorld.z, saveBphi = desiredPhis[j];
        let bestPen = evalAllActivePen();
        let bestAx = saveAx, bestAz = saveAz, bestAphi = saveAphi;
        let bestBx = saveBx, bestBz = saveBz, bestBphi = saveBphi;

        const whiteMidZ = 0.5 * (KEY_FRONT_Z - 0.05 + WHITE_APRON_MIN_Z + 0.06);
        const candA: Array<[number, number, number]> = specA.isBlack
          ? [
              [specA.x - dir * maxShift, KEY_BACK_Z + 0.105, 14],
              [specA.x - dir * maxShift, KEY_BACK_Z + 0.18, 18],
              [specA.x - dir * maxShift, KEY_BACK_Z + 0.28, 24],
              [specA.x - dir * maxShift, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.04, 38],
              [specA.x - dir * maxShift, saveAz, saveAphi],
              [saveAx, saveAz, saveAphi],
            ]
          : [
              [specA.x - dir * maxShift, KEY_FRONT_Z - 0.045, 56],
              [specA.x - dir * maxShift, whiteMidZ, 48],
              [specA.x - dir * maxShift, WHITE_APRON_MIN_Z + 0.18, 44],
              [specA.x - dir * maxShift, WHITE_APRON_MIN_Z + 0.06, 42],
              [specA.x - dir * maxShift, saveAz, 20],
              [saveAx, saveAz, saveAphi],
            ];
        const candB: Array<[number, number, number]> = specB.isBlack
          ? [
              [specB.x + dir * maxShift, KEY_BACK_Z + 0.105, 14],
              [specB.x + dir * maxShift, KEY_BACK_Z + 0.18, 18],
              [specB.x + dir * maxShift, KEY_BACK_Z + 0.28, 24],
              [specB.x + dir * maxShift, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.04, 38],
              [specB.x + dir * maxShift, saveBz, saveBphi],
              [saveBx, saveBz, saveBphi],
            ]
          : [
              [specB.x + dir * maxShift, KEY_FRONT_Z - 0.045, 56],
              [specB.x + dir * maxShift, whiteMidZ, 48],
              [specB.x + dir * maxShift, WHITE_APRON_MIN_Z + 0.18, 44],
              [specB.x + dir * maxShift, WHITE_APRON_MIN_Z + 0.06, 42],
              [specB.x + dir * maxShift, saveBz, 20],
              [saveBx, saveBz, saveBphi],
            ];

        for (let ai = 0; ai < candA.length; ai++) {
          const [ax, az, ap] = candA[ai];
          if (!solveActiveAt(cA, ax, az, ap)) continue;
          for (let bi = 0; bi < candB.length; bi++) {
            const [bx, bz, bp] = candB[bi];
            if (!solveActiveAt(cB, bx, bz, bp)) continue;
            const totalPen = evalAllActivePen();
            if (totalPen < bestPen - 1e-4) {
              bestPen = totalPen;
              bestAx = ax; bestAz = az; bestAphi = ap;
              bestBx = bx; bestBz = bz; bestBphi = bp;
              if (bestPen <= 0.006) break;
            }
          }
          if (bestPen <= 0.006) break;
        }
        solveActiveAt(cA, bestAx, bestAz, bestAphi);
        solveActiveAt(cB, bestBx, bestBz, bestBphi);
      }
    }

    // Fallback for tight active-active semitone chords (e.g. f3/f4 or f4/f5 white+black):
    // widen palm spread up to MAX_PALM_SPREAD_X and try small validated palm Y/Z/yaw adjustments
    // so adjacent proximal/middle phalanges (s1-s1) separate cleanly with zero active key defects.
    let remPen = evalAllActivePen();
    if (remPen > 0.0068) {
      // Identify the worst colliding active pair so we push ONLY that pair apart (never pushing a middle finger into a colliding neighbor)
      let worstI = -1;
      let worstJ = -1;
      let worstPairPen = 0;
      for (let i = 0; i < 5; i++) {
        const cA = rig.chains[i];
        if (!cA.isActive) continue;
        for (let j = i + 1; j < 5; j++) {
          const cB = rig.chains[j];
          if (!cB.isActive) continue;
          const p = evalPairPen(cA, cB, j === i + 1);
          if (p > worstPairPen) {
            worstPairPen = p;
            worstI = i;
            worstJ = j;
          }
        }
      }
      const svPx = rig.palmCenter.x, svPy = rig.palmCenter.y, svPz = rig.palmCenter.z;
      const svYaw = rig.currentYaw, svSpr = rig.currentPalmSpreadX;
      const svTips: Array<[number, number, number]> = [];
      for (let k = 0; k < 5; k++) {
        svTips.push([rig.chains[k].lastTipWorld.x, rig.chains[k].lastTipWorld.z, desiredPhis[k]]);
      }
      const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
      const minZ = this.computeMinAllowedPalmZ(rig, true);
      const maxZ = this.computeMaxAllowedPalmZ(rig);

      let bestPen = remPen;
      let bestSpr = svSpr, bestPx = svPx, bestPy = svPy, bestPz = svPz, bestYaw = svYaw;
      let bestPairPush = 0;

      const tryPalmConfig = (spr: number, px: number, py: number, pz: number, yaw: number, pairPush: number, skipChecks = false): number => {
        const sX = HAND_SCALE * spr;
        const iX = 1 / sX;
        rig.currentPalmSpreadX = spr;
        rig.palmCenter.set(px, py, pz);
        rig.currentYaw = yaw;
        this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
        this.tmpPalmQuat.setFromEuler(this.tmpEuler);
        if (!skipChecks && this.enforcePalmUndersideClearance(rig, this.tmpPalmQuat, rig.palmCenter, spr, PALM_CLEARANCE_MARGIN * 0.65) > 0.004) {
          return Infinity;
        }
        this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
        rig.palmGroup.position.copy(rig.palmCenter);
        rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
        rig.palmGroup.scale.set(spr, 1, 1);

        let invalid = false;
        for (let k = 0; k < 5; k++) {
          const ch = rig.chains[k];
          if (!ch.isActive || ch.lastActiveMidi === null) continue;
          const sp = getCachedKeySpec(ch.lastActiveMidi);
          let tx = svTips[k][0];
          let tz = svTips[k][1];
          if (pairPush > 0) {
            if (k === worstI || k === worstJ) {
              const otherIdx = k === worstI ? worstJ : worstI;
              const oCh = rig.chains[otherIdx];
              if (oCh && oCh.isActive && oCh.lastActiveMidi !== null) {
                const oSp = getCachedKeySpec(oCh.lastActiveMidi);
                const dirAway = Math.abs(sp.x - oSp.x) > 1e-4 ? Math.sign(sp.x - oSp.x) : (k > otherIdx ? rig.sign : -rig.sign);
                tx = THREE.MathUtils.clamp(sp.x + dirAway * WHITE_KEY_PITCH * 0.272, sp.x - WHITE_KEY_PITCH * 0.274, sp.x + WHITE_KEY_PITCH * 0.274);
                if (sp.isBlack !== oSp.isBlack) {
                  if (!sp.isBlack) {
                    // Reachable white-apron Z tiers past BLACK_KEY_FRONT_Z (+0.20) that stay outside minReachable
                    tz =
                      pairPush === 1
                        ? WHITE_APRON_MIN_Z + 0.08
                        : pairPush === 2
                          ? WHITE_APRON_MIN_Z + 0.20
                          : pairPush === 4
                            ? WHITE_APRON_MIN_Z + 0.12
                            : KEY_FRONT_Z - 0.06;
                  } else {
                    tz =
                      pairPush === 1
                        ? THREE.MathUtils.clamp(svTips[k][1] - 0.08, KEY_BACK_Z + 0.11, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.012)
                        : pairPush === 4
                          ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.18
                          : THREE.MathUtils.clamp(svTips[k][1], KEY_BACK_Z + 0.11, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.012);
                  }
                }
              }
            } else if (pairPush === 4) {
              // On wide-spread fallback mode 4, re-center non-colliding active fingers toward their key centers
              tx = sp.x;
            }
          }
          const ty = ch.lastStrikeY + ACTIVE_TIP_Y_PAD[ch.finger];
          this.tmpVecB.set(tx, ty, tz);
          this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= iX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, svTips[k][2]);
          this.cacheChainWorldJoints(rig, ch, sX);
          ch.lastKeyZ = ch.lastTipWorld.z;
          if (!skipChecks) {
            const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
            if (tipBot - ch.lastStrikeY > 0.032) { invalid = true; break; }
            if (Math.abs(ch.lastTipWorld.x - sp.x) > WHITE_KEY_PITCH * 0.278) { invalid = true; break; }
            if (sp.isBlack) {
              if (ch.lastTipWorld.z < KEY_BACK_Z + 0.095 || ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.010) { invalid = true; break; }
            } else {
              if (ch.lastTipWorld.z < KEY_BACK_Z + 0.155 || ch.lastTipWorld.z > KEY_FRONT_Z - 0.034) { invalid = true; break; }
              if (checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, ch.finger) > 0.0114) { invalid = true; break; }
            }
          }
        }
        if (invalid) return Infinity;
        return evalAllActivePen();
      };

      const sprCands = svSpr < MAX_PALM_SPREAD_X - 0.005 ? [MAX_PALM_SPREAD_X, svSpr] : [svSpr];
      const xCands = [svPx, svPx - 0.08, svPx + 0.08, svPx - 0.16, svPx + 0.16, svPx - 0.24, svPx + 0.24];
      const yCands = [svPy, Math.max(floorY, svPy - 0.06), Math.max(floorY, svPy - 0.12), svPy + 0.07, svPy + 0.13];
      const zCands = [
        svPz,
        THREE.MathUtils.clamp(svPz + 0.10, minZ, maxZ),
        THREE.MathUtils.clamp(svPz + 0.20, minZ, maxZ),
        THREE.MathUtils.clamp(svPz + 0.23, minZ, maxZ),
        THREE.MathUtils.clamp(svPz - 0.09, minZ, maxZ),
        THREE.MathUtils.clamp(svPz - 0.18, minZ, maxZ),
      ];
      const yawCands = [
        svYaw,
        THREE.MathUtils.clamp(svYaw + 0.09, -0.24, 0.24),
        THREE.MathUtils.clamp(svYaw - 0.09, -0.24, 0.24),
        THREE.MathUtils.clamp(svYaw + 0.18, -0.24, 0.24),
        THREE.MathUtils.clamp(svYaw - 0.18, -0.24, 0.24),
        0,
      ];
      const pushCands = [1, 2, 4, 3, 0];
      let solvedClean = false;
      for (const spr of sprCands) {
        for (const push of pushCands) {
          for (const px of xCands) {
            for (const py of yCands) {
              for (const pz of zCands) {
                for (const yaw of yawCands) {
                  const p = tryPalmConfig(spr, px, py, pz, yaw, push, false);
                  if (p < bestPen - 1e-4) {
                    bestPen = p;
                    bestSpr = spr; bestPx = px; bestPy = py; bestPz = pz; bestYaw = yaw; bestPairPush = push;
                    if (bestPen <= 0.006) { solvedClean = true; break; }
                  }
                }
                if (solvedClean) break;
              }
              if (solvedClean) break;
            }
            if (solvedClean) break;
          }
          if (solvedClean) break;
        }
        if (solvedClean) break;
      }
      // Commit best valid pose (or cleanly restore original pose) with skipChecks=true so all 5 fingers are guaranteed consistent
      tryPalmConfig(bestSpr, bestPx, bestPy, bestPz, bestYaw, bestPairPush, true);
    }
  }

  private enforceInterFingerSeparation(
    rig: HandRig,
    otherRig: HandRig | null,
    scaleX: number,
    invScaleX: number,
    idleMargins: number[],
    desiredPhis: number[],
    skipThumbOrder = false,
    skipOverheadThumb = false,
    thumbTuckedForOpp = false,
  ): void {
    if (!rig.loaded || rig.chains.length < 5) return;
    const otherHasChains = !!(otherRig && !otherRig.lastMuted && otherRig.loaded && otherRig.chains.length >= 5);
    const sign = rig.sign;
    const isTrueCrossing =
      !!otherRig &&
      rig.hasActive &&
      otherRig.hasActive &&
      (sign === -1
        ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
        : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X);

    let oppBoundX = sign === -1 ? Infinity : -Infinity;
    if (otherRig && !otherRig.lastMuted && !isTrueCrossing) {
      const palmEdge = otherRig.smoothPalmCenter.x + sign * 0.76 * otherRig.smoothPalmSpreadX;
      const midBound = 0.5 * (rig.smoothPalmCenter.x + otherRig.smoothPalmCenter.x) + sign * 0.12;
      let baseBound = sign === -1 ? Math.min(palmEdge, midBound) : Math.max(palmEdge, midBound);
      if (!otherRig.hasActive && rig.hasActive) {
        let rigExtX = sign === -1 ? -Infinity : Infinity;
        for (const n of rig.activeNotes) {
          const kx = getCachedKeySpec(n.midi).x;
          if (sign === -1 ? kx > rigExtX : kx < rigExtX) rigExtX = kx;
        }
        const safeSelfSide = rigExtX - sign * 0.24;
        baseBound = sign === -1 ? Math.max(baseBound, safeSelfSide) : Math.min(baseBound, safeSelfSide);
      }
      if (otherRig.hasActive) {
        let extX = sign === -1 ? Infinity : -Infinity;
        for (const n of otherRig.activeNotes) {
          const kx = getCachedKeySpec(n.midi).x;
          if (sign === -1 ? kx < extX : kx > extX) extX = kx;
        }
        oppBoundX = sign === -1 ? Math.min(extX - 0.34, baseBound) : Math.max(extX + 0.34, baseBound);
      } else {
        oppBoundX = baseBound;
      }
    }

    const evalOpp3DPenForChain = (ch: FingerChain): number => {
      if (!otherRig || otherRig.lastMuted || !otherRig.loaded || otherRig.chains.length < 5) return 0;
      const rC = PHALANX_CAPSULE_R[ch.finger];
      let worst = 0;
      for (let q = 0; q < 5; q++) {
        const oc = otherRig.chains[q];
        const rO = PHALANX_CAPSULE_R[oc.finger];
        if (Math.abs(ch.lastTipWorld.x - oc.lastTipWorld.x) > 1.35 && Math.abs(ch.lastJ0World.x - oc.lastJ0World.x) > 1.35) {
          continue;
        }
        for (let sA = 0; sA < 3; sA++) {
          const a0 = sA === 0 ? ch.lastJ0World : sA === 1 ? ch.lastJ1World : ch.lastJ2World;
          const a1 = sA === 0 ? ch.lastJ1World : sA === 1 ? ch.lastJ2World : ch.lastTipWorld;
          for (let sB = 0; sB < 3; sB++) {
            const b0 = sB === 0 ? oc.lastJ0World : sB === 1 ? oc.lastJ1World : oc.lastJ2World;
            const b1 = sB === 0 ? oc.lastJ1World : sB === 1 ? oc.lastJ2World : oc.lastTipWorld;
            const pen = rC[sA] + rO[sB] - segSegDist3D(a0, a1, b0, b1);
            if (pen > worst) worst = pen;
          }
        }
      }
      this.tmpEuler.set(otherRig.currentPitch, otherRig.currentYaw, otherRig.currentRoll, 'YXZ');
      this.tmpQuatR.setFromEuler(this.tmpEuler);
      for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
        const s = PALM_COLLISION_SPHERES[p];
        this.tmpVecA
          .set(s.x * otherRig.sign * otherRig.currentPalmSpreadX, s.y, s.z)
          .applyQuaternion(this.tmpQuatR)
          .add(otherRig.palmCenter);
        for (let sA = 0; sA < 3; sA++) {
          const a0 = sA === 0 ? ch.lastJ0World : sA === 1 ? ch.lastJ1World : ch.lastJ2World;
          const a1 = sA === 0 ? ch.lastJ1World : sA === 1 ? ch.lastJ2World : ch.lastTipWorld;
          const pen = s.r + rC[sA] - pointSegDist3D(this.tmpVecA, a0, a1);
          if (pen > worst) worst = pen;
        }
      }
      return worst;
    };

    const evalPairIntraPen = (cA: FingerChain, cB: FingerChain, adj: boolean): number => {
      const rA = PHALANX_CAPSULE_R[cA.finger];
      const rB = PHALANX_CAPSULE_R[cB.finger];
      const d11 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
      const d22 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
      const d12 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
      const d21 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
      let pen = Math.max(rA[1] + rB[1] - d11, rA[2] + rB[2] - d22, rA[1] + rB[2] - d12, rA[2] + rB[1] - d21);
      this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
      pen = Math.max(
        pen,
        rA[1] + rB[0] - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World),
        rA[2] + rB[0] - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World),
      );
      if (!(cA.finger === 1 && cB.finger === 2)) {
        this.tmpVecA.lerpVectors(cA.lastJ0World, cA.lastJ1World, adj ? 0.45 : 0.0);
        pen = Math.max(
          pen,
          rA[0] + rB[1] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ1World, cB.lastJ2World),
          rA[0] + rB[2] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ2World, cB.lastTipWorld),
        );
      }
      return pen;
    };

    let iterChanged = false;
    const resolveIdleToWorld = (
      chain: FingerChain,
      worldTarget: THREE.Vector3,
      maxSplay: number,
      allowWideThumb = false,
    ) => {
      iterChanged = true;
      const idx = chain.finger - 1;
      let loBound = -Infinity;
      let hiBound = Infinity;
      const startK = chain.finger === 1 ? 0 : rig.hasCrossover ? 1 : 0;
      for (let k = idx - 1; k >= startK; k--) {
        if (rig.chains[k].isActive) {
          const bx = rig.chains[k].lastTipWorld.x + sign * 0.05;
          if (sign === 1) loBound = Math.max(loBound, bx);
          else hiBound = Math.min(hiBound, bx);
          break;
        }
      }
      for (let k = idx + 1; k < 5; k++) {
        if (rig.chains[k].isActive) {
          if (chain.finger === 1 && (rig.hasCrossover || skipThumbOrder)) break;
          const thumbTight =
            chain.finger === 1 &&
            !chain.isActive &&
            Number.isFinite(oppBoundX) &&
            (rig.chains[k].lastTipWorld.x - oppBoundX) * sign < MIN_ADJ_TIP_GAP_X + 0.02;
          const bx = rig.chains[k].lastTipWorld.x - sign * (thumbTight ? 0.02 : 0.05);
          if (sign === 1) hiBound = Math.min(hiBound, bx);
          else loBound = Math.max(loBound, bx);
          break;
        }
      }
      if (loBound <= hiBound) {
        worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, loBound, hiBound);
      } else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) {
        worldTarget.x = 0.5 * (loBound + hiBound);
      }
      if (chain.isThumb && !chain.isActive) {
        const maxThumbSpan = WHITE_KEY_PITCH * 4.35;
        worldTarget.x = THREE.MathUtils.clamp(
          worldTarget.x,
          rig.palmCenter.x - maxThumbSpan,
          rig.palmCenter.x + maxThumbSpan,
        );
        const f5x = rig.chains[4].lastTipWorld.x;
        const maxHandSpan = WHITE_KEY_PITCH * 8.40;
        worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, f5x - maxHandSpan, f5x + maxHandSpan);
        if (!allowWideThumb) {
          maxSplay = Math.min(maxSplay, THREE.MathUtils.degToRad(32));
        }
      } else if (chain.finger === 5 && !chain.isActive) {
        const f1x = rig.chains[0].lastTipWorld.x;
        const maxHandSpan = WHITE_KEY_PITCH * 8.40;
        worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, f1x - maxHandSpan, f1x + maxHandSpan);
      }

      this.tmpSolvedTipLocal
        .copy(worldTarget)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, idleMargins[idx]);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhis[idx], maxSplay);
      this.applyIdleFingerClearance(rig, chain, desiredPhis[idx], scaleX, invScaleX, idleMargins[idx], maxSplay);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    };

    const sandwiched = this.tmpSandwiched;
    sandwiched[0] = 0;
    sandwiched[1] = 0;
    sandwiched[2] = 0;
    sandwiched[3] = 0;
    sandwiched[4] = 0;
    for (let f = 2; f <= 4; f++) {
      const idx = f - 1;
      if (rig.chains[idx].isActive) continue;
      let loIdx = -1;
      for (let k = idx - 1; k >= (rig.hasCrossover ? 1 : 0); k--) {
        if (rig.chains[k].isActive) { loIdx = k; break; }
      }
      let hiIdx = -1;
      for (let k = idx + 1; k < 5; k++) {
        if (rig.chains[k].isActive) { hiIdx = k; break; }
      }
      if (loIdx >= 0 && hiIdx >= 0) {
        const slots = hiIdx - loIdx;
        const totalGap = (rig.chains[hiIdx].lastTipWorld.x - rig.chains[loIdx].lastTipWorld.x) * sign;
        if (totalGap < slots * (MIN_ADJ_TIP_GAP_X + 0.03)) {
          sandwiched[idx] = 1;
        }
      }
    }

    const resolveSameKeyIdle = () => {
      for (let i = 0; i < 5; i++) {
        const cIdle = rig.chains[i];
        if (cIdle.isActive) continue;
        for (let j = 0; j < 5; j++) {
          if (i === j) continue;
          const cAct = rig.chains[j];
          if (!cAct.isActive) continue;
          const dx = Math.abs(cAct.lastTipWorld.x - cIdle.lastTipWorld.x);
          const dy = Math.abs(cAct.lastTipWorld.y - cIdle.lastTipWorld.y);
          const dz = Math.abs(cAct.lastTipWorld.z - cIdle.lastTipWorld.z);
          if (dx < WHITE_KEY_PITCH * 0.68 && dy < 0.30 && dz < 0.44) {
            this.tmpVecB.copy(cIdle.lastTipWorld);
            if (cIdle.isThumb) {
              if (skipOverheadThumb || (thumbTuckedForOpp && cIdle.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30)) continue;
              const needZ = cAct.lastTipWorld.z + 0.455;
              this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z, needZ));
              this.tmpVecB.y = Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(this.tmpVecB.y, cIdle.lastJ0World.y));
              resolveIdleToWorld(cIdle, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              const dxAfter = Math.abs(cAct.lastTipWorld.x - cIdle.lastTipWorld.x);
              const dyAfter = Math.abs(cAct.lastTipWorld.y - cIdle.lastTipWorld.y);
              const dzAfter = Math.abs(cAct.lastTipWorld.z - cIdle.lastTipWorld.z);
              const thumbCrossedInward = cAct.finger === 2 && (cAct.lastTipWorld.x - cIdle.lastTipWorld.x) * sign < 0.035;
              const dxLim = cAct.lastIsBlack ? 0.525 : 0.66;
              if (thumbCrossedInward || (dxAfter < WHITE_KEY_PITCH * dxLim && dyAfter < 0.295 && dzAfter < 0.445)) {
                this.tmpVecB.copy(cIdle.lastTipWorld);
                const wantLatX = cAct.lastTipWorld.x - sign * (WHITE_KEY_PITCH * (cAct.lastIsBlack ? 0.55 : 0.70));
                let oppTipTooClose = false;
                const candLowY = Math.max(WHITE_KEY_TOP_Y + 0.175, cAct.lastTipWorld.y + 0.15);
                let oppBlockMaxY = -Infinity;
                let oppBlockingX = NaN;
                if (otherHasChains) {
                  for (let q = 0; q < 5; q++) {
                    const oc = otherRig!.chains[q];
                    if (
                      Math.abs(oc.lastTipWorld.x - wantLatX) < 0.24 &&
                      (Math.abs(oc.lastTipWorld.y - this.tmpVecB.y) < 0.26 ||
                        Math.abs(oc.lastTipWorld.y - candLowY) < 0.26 ||
                        (oc.isThumb && Math.abs(oc.lastTipWorld.y - (WHITE_KEY_TOP_Y + 0.165)) < 0.26))
                    ) {
                      oppTipTooClose = true;
                      if (oc.lastTipWorld.y > oppBlockMaxY) {
                        oppBlockMaxY = oc.lastTipWorld.y;
                        oppBlockingX = oc.lastTipWorld.x;
                      }
                    }
                  }
                }
                const oppRoomX = Number.isFinite(oppBlockingX) ? (cAct.lastTipWorld.x - oppBlockingX) * sign : Infinity;
                if (!oppTipTooClose) {
                  this.tmpVecB.x = wantLatX;
                  this.tmpVecB.y = candLowY;
                  if (!cAct.lastIsBlack) {
                    this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z, cAct.lastTipWorld.z + 0.43));
                  }
                } else {
                  this.tmpVecB.x = cAct.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.55);
                  if (Number.isFinite(oppBlockingX) && (this.tmpVecB.x - oppBlockingX) * (-sign) > -0.02) {
                    this.tmpVecB.x = oppBlockingX + sign * 0.02;
                  }
                  if (!cAct.lastIsBlack && oppRoomX >= WHITE_KEY_PITCH * 0.90) {
                    this.tmpVecB.x = cAct.lastTipWorld.x - sign * Math.min(oppRoomX * 0.62, WHITE_KEY_PITCH * 0.58);
                    this.tmpVecB.z = Math.min(
                      cIdle.lastJ0World.z - 0.12,
                      Math.max(this.tmpVecB.z, KEY_FRONT_Z + 0.04, cAct.lastTipWorld.z + 0.445),
                    );
                    this.tmpVecB.y = Math.max(
                      WHITE_KEY_TOP_Y + 0.145,
                      cAct.lastTipWorld.y + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN,
                    );
                  } else if (this.tmpVecB.z - cAct.lastTipWorld.z >= 0.425 && !cAct.lastIsBlack) {
                    this.tmpVecB.z = Math.max(this.tmpVecB.z, KEY_FRONT_Z - 0.01);
                    this.tmpVecB.y = Math.max(
                      WHITE_KEY_TOP_Y + 0.145,
                      cAct.lastTipWorld.y + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN,
                    );
                  } else if (cAct.lastIsBlack) {
                    this.tmpVecB.z = Math.max(this.tmpVecB.z, KEY_FRONT_Z - 0.01);
                    const oppClearY = Number.isFinite(oppBlockMaxY) ? oppBlockMaxY + 0.245 : WHITE_KEY_TOP_Y + 0.155;
                    this.tmpVecB.y = Math.max(
                      WHITE_KEY_TOP_Y + 0.155,
                      Math.min(Math.max(oppClearY, this.tmpVecB.y), cAct.lastJ1World.y - 0.05, cIdle.lastJ0World.y + 0.12),
                    );
                  } else {
                    this.tmpVecB.z = Math.max(this.tmpVecB.z, KEY_FRONT_Z - 0.01);
                    this.tmpVecB.y = Math.max(
                      this.tmpVecB.y,
                      WHITE_KEY_TOP_Y + 0.38,
                      cAct.lastTipWorld.y + 0.315,
                      cAct.lastJ1World.y + 0.25,
                      cAct.lastJ0World.y + 0.26,
                    );
                  }
                }
                resolveIdleToWorld(cIdle, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                let s0HitAfterLat = false;
                if (cAct.finger === 2) {
                  this.tmpVecA.lerpVectors(cAct.lastJ0World, cAct.lastJ1World, 0.45);
                  const r1 = PHALANX_CAPSULE_R[1];
                  const r2 = PHALANX_CAPSULE_R[2];
                  s0HitAfterLat =
                    Math.max(
                      r1[1] + r2[0] + 0.014 - segSegDist3D(cIdle.lastJ1World, cIdle.lastJ2World, this.tmpVecA, cAct.lastJ1World),
                      r1[2] + r2[0] + 0.014 - segSegDist3D(cIdle.lastJ2World, cIdle.lastTipWorld, this.tmpVecA, cAct.lastJ1World),
                    ) > 0.001;
                }
                if (
                  s0HitAfterLat ||
                  (Math.abs(cAct.lastTipWorld.x - cIdle.lastTipWorld.x) < WHITE_KEY_PITCH * 0.49 &&
                    Math.abs(cAct.lastTipWorld.y - cIdle.lastTipWorld.y) < 0.285 &&
                    Math.abs(cAct.lastTipWorld.z - cIdle.lastTipWorld.z) < 0.425)
                ) {
                  let wideCleared = false;
                  if (s0HitAfterLat) {
                    const wideLatX = cAct.lastTipWorld.x - sign * (WHITE_KEY_PITCH * (cAct.lastIsBlack ? 1.02 : 0.94));
                    let wideOppBlocked = false;
                    if (otherHasChains) {
                      for (let q = 0; q < 5; q++) {
                        const oc = otherRig!.chains[q];
                        if (Math.abs(oc.lastTipWorld.x - wideLatX) < 0.24 && Math.abs(oc.lastTipWorld.y - (WHITE_KEY_TOP_Y + 0.165)) < 0.26) {
                          wideOppBlocked = true;
                          if (oc.lastTipWorld.y > oppBlockMaxY) oppBlockMaxY = oc.lastTipWorld.y;
                        }
                      }
                    }
                    if (!wideOppBlocked) {
                      this.tmpVecB.set(
                        wideLatX,
                        WHITE_KEY_TOP_Y + 0.155,
                        Math.min(
                          cIdle.lastJ0World.z - 0.34,
                          Math.max(cIdle.lastTipWorld.z, cAct.lastTipWorld.z + 0.50, cAct.lastJ0World.z + 0.12),
                        ),
                      );
                      resolveIdleToWorld(cIdle, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                      if (cAct.finger === 2) {
                        this.tmpVecA.lerpVectors(cAct.lastJ0World, cAct.lastJ1World, 0.45);
                        const r1 = PHALANX_CAPSULE_R[1];
                        const r2 = PHALANX_CAPSULE_R[2];
                        const widePen = Math.max(
                          r1[1] + r2[0] + 0.014 - segSegDist3D(cIdle.lastJ1World, cIdle.lastJ2World, this.tmpVecA, cAct.lastJ1World),
                          r1[2] + r2[0] + 0.014 - segSegDist3D(cIdle.lastJ2World, cIdle.lastTipWorld, this.tmpVecA, cAct.lastJ1World),
                        );
                        wideCleared =
                          widePen <= 0.001 &&
                          (Math.abs(cAct.lastTipWorld.x - cIdle.lastTipWorld.x) >= WHITE_KEY_PITCH * 0.525 ||
                            Math.abs(cAct.lastTipWorld.y - cIdle.lastTipWorld.y) >= 0.29 ||
                            Math.abs(cAct.lastTipWorld.z - cIdle.lastTipWorld.z) >= 0.43);
                      }
                    }
                  }
                  if (!wideCleared) {
                    this.tmpVecB.copy(cIdle.lastTipWorld);
                    if (cAct.lastIsBlack) {
                      const oppClearY = Number.isFinite(oppBlockMaxY) ? oppBlockMaxY + 0.245 : WHITE_KEY_TOP_Y + 0.155;
                      this.tmpVecB.y = Math.max(
                        WHITE_KEY_TOP_Y + 0.155,
                        Math.min(Math.max(oppClearY, this.tmpVecB.y), cAct.lastJ1World.y - 0.05, cIdle.lastJ0World.y + 0.12),
                      );
                      this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z, BLACK_KEY_FRONT_Z + 0.24));
                    } else if (s0HitAfterLat) {
                      // Curl thumb low and in front of f2.j0 instead of colliding under/through f2.s0
                      this.tmpVecB.z = Math.min(
                        cIdle.lastJ0World.z - 0.22,
                        Math.max(KEY_FRONT_Z + 0.06, cAct.lastJ0World.z + 0.12, cAct.lastTipWorld.z + 0.44),
                      );
                      this.tmpVecB.y = WHITE_KEY_TOP_Y + 0.165;
                    } else if (oppTipTooClose && !cAct.lastIsBlack && oppRoomX >= WHITE_KEY_PITCH * 0.90) {
                      this.tmpVecB.x = cAct.lastTipWorld.x - sign * Math.min(oppRoomX * 0.62, WHITE_KEY_PITCH * 0.58);
                      this.tmpVecB.z = Math.min(
                        cIdle.lastJ0World.z - 0.12,
                        Math.max(this.tmpVecB.z, KEY_FRONT_Z + 0.04, cAct.lastTipWorld.z + 0.445),
                      );
                      this.tmpVecB.y = Math.max(
                        WHITE_KEY_TOP_Y + 0.145,
                        cAct.lastTipWorld.y + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN,
                      );
                    } else {
                      const lowSameY = Math.max(WHITE_KEY_TOP_Y + 0.28, cAct.lastTipWorld.y + 0.286);
                      this.tmpVecB.y = Math.min(
                        Math.max(this.tmpVecB.y, lowSameY),
                        Math.max(lowSameY, cIdle.lastJ0World.y + 0.02),
                      );
                    }
                    resolveIdleToWorld(cIdle, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                  }
                }
              }
            } else {
              this.tmpVecB.y = Math.max(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.36, cAct.lastTipWorld.y + 0.31);
              resolveIdleToWorld(cIdle, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cIdle.finger] - 0.02);
            }
            break;
          }
        }
      }
    };

    for (let iter = 0; iter < 5; iter++) {
      iterChanged = false;
      if (Number.isFinite(oppBoundX)) {
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (
            ch.isActive ||
            sandwiched[i] ||
            ((skipThumbOrder || (thumbTuckedForOpp && ch.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30)) && ch.isThumb)
          ) {
            continue;
          }
          const overTip = (ch.lastTipWorld.x - oppBoundX) * (-sign);
          const overJ2 = (ch.lastJ2World.x - oppBoundX) * (-sign);
          const over = Math.max(overTip, overJ2);
          if (over > 0) {
            const ramp = THREE.MathUtils.smoothstep(over, 0, 0.04);
            this.tmpVecB.copy(ch.lastTipWorld);
            const outerNeighbor = i < 4 ? rig.chains[i + 1] : null;
            const alreadyInward =
              outerNeighbor !== null &&
              (outerNeighbor.lastTipWorld.x - this.tmpVecB.x) * sign < -0.02;
            const oppAvail = outerNeighbor ? (outerNeighbor.lastTipWorld.x - oppBoundX) * sign : Infinity;
            const thumbSqueezed = ch.isThumb && outerNeighbor !== null && oppAvail < MIN_ADJ_TIP_GAP_X + 0.02;
            if (thumbSqueezed && outerNeighbor?.isActive && rig.hasActive && otherRig?.hasActive && otherHasChains) {
              // When the two hands are staggered in Z so this idle thumb has (or can reach via a small
              // hand-level lateral tuck clear of f2) zero 3D collision and ample active-tip & thumb-order
              // clearance from the opposite hand, do NOT let the 1D X-only oppBoundX shove the thumb into
              // active f2 (which causes self-collision and forces an unnatural hitchhiker elevation).
              const isThumbClearOfOpp = (): boolean => {
                if (evalOpp3DPenForChain(ch) > 0.002) return false;
                let minOppActD = Infinity;
                for (let q = 0; q < 5; q++) {
                  const oc = otherRig!.chains[q];
                  if (!oc.isActive) continue;
                  const d = ch.lastTipWorld.distanceTo(oc.lastTipWorld);
                  if (d < minOppActD) minOppActD = d;
                }
                if (minOppActD < 0.34) return false;
                return (ch.lastTipWorld.x - otherRig!.chains[0].lastTipWorld.x) * sign >= 0.015;
              };
              if (isThumbClearOfOpp()) {
                continue;
              }
              const safeF2ClearX = outerNeighbor.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.69);
              if ((safeF2ClearX - ch.lastTipWorld.x) * sign > 0.004) {
                const saveTx = ch.lastTipWorld.x;
                const saveTy = ch.lastTipWorld.y;
                const saveTz = ch.lastTipWorld.z;
                this.tmpVecB.set(
                  safeF2ClearX,
                  Math.max(WHITE_KEY_TOP_Y + 0.175, Math.min(saveTy, ch.lastJ0World.y)),
                  saveTz,
                );
                resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                if (isThumbClearOfOpp()) {
                  continue;
                }
                this.tmpVecB.set(saveTx, saveTy, saveTz);
                resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
            }
            const adjMargin = thumbSqueezed
              ? outerNeighbor.isActive
                ? Math.max(0.06, Math.min(MIN_ADJ_TIP_GAP_X, oppAvail * 0.65))
                : Math.max(0.025, oppAvail)
              : MIN_ADJ_TIP_GAP_X + 0.02;
            const maxOutX = outerNeighbor && !alreadyInward
              ? outerNeighbor.lastTipWorld.x - sign * adjMargin
              : sign * 1e6;
            const wantX = this.tmpVecB.x + sign * (over + 0.04 * ramp);
            const clampedX = sign === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
            const blocked = Math.abs(wantX - clampedX) > 1e-3;
            this.tmpVecB.x = clampedX;
            if (
              ch.isThumb &&
              outerNeighbor?.isActive &&
              (outerNeighbor.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01
            ) {
              this.tmpVecB.z = Math.min(
                KEY_FRONT_Z - 0.02,
                Math.max(
                  this.tmpVecB.z + Math.min(0.24, over * 0.55 + 0.12 * ramp),
                  outerNeighbor.lastJ1World.z + 0.46 * ramp,
                ),
              );
              this.tmpVecB.y = Math.max(
                this.tmpVecB.y,
                outerNeighbor.lastTipWorld.y + 0.30,
                outerNeighbor.lastJ1World.y + 0.24,
                outerNeighbor.lastJ0World.y + 0.25,
              );
            } else if (alreadyInward && outerNeighbor) {
              this.tmpVecB.z = Math.max(
                this.tmpVecB.z + Math.min(0.22, over * 0.55 + 0.10 * ramp),
                outerNeighbor.lastJ1World.z + 0.36 * ramp,
              );
              if (Math.abs(outerNeighbor.lastTipWorld.y - this.tmpVecB.y) < 0.30) {
                this.tmpVecB.y = Math.max(this.tmpVecB.y, outerNeighbor.lastTipWorld.y + 0.30);
              }
            } else if (thumbSqueezed && outerNeighbor) {
              if (outerNeighbor.isActive) {
                this.tmpVecB.z = Math.min(
                  ch.lastJ0World.z - 0.34,
                  Math.max(
                    this.tmpVecB.z + Math.min(0.24, over * 0.55 + 0.12 * ramp),
                    KEY_FRONT_Z + 0.06,
                    outerNeighbor.lastJ0World.z + 0.12,
                  ),
                );
                this.tmpVecB.y = Math.max(
                  WHITE_KEY_TOP_Y + 0.165,
                  Math.min(this.tmpVecB.y, outerNeighbor.lastJ0World.y - 0.16, ch.lastJ0World.y + 0.01),
                );
              } else {
                this.tmpVecB.z = Math.max(
                  this.tmpVecB.z + Math.min(0.22, over * 0.55 + 0.10 * ramp),
                  outerNeighbor.lastTipWorld.z + 0.44 * ramp,
                );
                this.tmpVecB.y += Math.min(0.18, over * 0.35 + (blocked ? 0.08 * ramp : 0));
              }
            } else {
              this.tmpVecB.z += Math.min(0.14, over * 0.45 + (blocked ? 0.06 * ramp : 0));
              if (ch.isThumb && outerNeighbor?.isActive) {
                this.tmpVecB.y = Math.min(
                  this.tmpVecB.y,
                  Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(outerNeighbor.lastJ0World.y - 0.17, outerNeighbor.lastJ1World.y - 0.24)),
                );
              } else {
                this.tmpVecB.y +=
                  Math.min(0.24, over * 0.65 + (blocked ? 0.14 * ramp : 0)) +
                  (iter === 0 && ch.isThumb && otherRig?.hasActive ? 0.08 * ramp : 0);
              }
            }
            resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02, ch.isThumb && !!outerNeighbor?.isActive);
          }
        }
      }

      for (let f = 2; f <= 4; f++) {
        const cM = rig.chains[f - 1];
        if (cM.isActive) continue;
        let loIdx = -1;
        for (let k = f - 2; k >= (rig.hasCrossover ? 1 : 0); k--) {
          if (rig.chains[k].isActive) { loIdx = k; break; }
        }
        let hiIdx = -1;
        for (let k = f; k < 5; k++) {
          if (rig.chains[k].isActive) { hiIdx = k; break; }
        }
        if (loIdx >= 0 && hiIdx >= 0) {
          const cLo = rig.chains[loIdx];
          const cHi = rig.chains[hiIdx];
          const slots = hiIdx - loIdx;
          const totalGap = (cHi.lastTipWorld.x - cLo.lastTipWorld.x) * sign;
          if (totalGap < slots * (MIN_ADJ_TIP_GAP_X + 0.02)) {
            const relIdx = f - 1 - loIdx;
            const frac = slots === 3 ? (relIdx === 1 ? 0.28 : 0.58) : relIdx / slots;
            this.tmpVecB.copy(cM.lastTipWorld);
            this.tmpVecB.x = cLo.lastTipWorld.x + (cHi.lastTipWorld.x - cLo.lastTipWorld.x) * frac;
            if (slots >= 3) {
              const extendForward = f === 3 || (f === 2 && hiIdx === 4);
              if (extendForward) {
                const surfLow = getKeySurfaceHeightAt(
                  this.tmpVecB.x,
                  Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.18,
                  FINGER_FOOTPRINT_RX[cM.finger],
                  FINGER_FOOTPRINT_RZ[cM.finger],
                );
                this.tmpVecB.y = Math.max(
                  (surfLow > 0 ? surfLow : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[cM.finger] + 0.04,
                  Math.min(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.24,
                );
                this.tmpVecB.z = Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.22;
              } else {
                this.tmpVecB.y = Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.44;
                this.tmpVecB.z = Math.max(cLo.lastTipWorld.z, cHi.lastTipWorld.z) + 0.14;
              }
            } else {
              const totalScene = (cM.lengths[0] + cM.lengths[1] + cM.lengths[2]) * HAND_SCALE;
              this.tmpVecB.y = Math.max(this.tmpVecB.y, Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.36);
              const dySand = this.tmpVecB.y - cM.lastJ0World.y;
              const dxSand = this.tmpVecB.x - cM.lastJ0World.x;
              const sandReachZ = Math.sqrt(Math.max(0.04, (totalScene * 0.865) * (totalScene * 0.865) - dySand * dySand - dxSand * dxSand));
              this.tmpVecB.z = Math.max(KEY_BACK_Z + 0.04, cM.lastJ0World.z - sandReachZ);
            }
            resolveIdleToWorld(cM, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cM.finger] - 0.02);
          }
        }
      }

      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (sandwiched[f - 1] || sandwiched[f]) continue;
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
        const j1Gap = (cB.lastJ1World.x - cA.lastJ1World.x) * sign;
        const minTipNeed = Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[cA.finger][2] + PHALANX_CAPSULE_R[cB.finger][2] + 0.020);
        const minJ2Need = PHALANX_CAPSULE_R[cA.finger][1] + PHALANX_CAPSULE_R[cB.finger][1] + 0.016;
        const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15, (0.06 - j1Gap) * 1.3);
        if (maxDef <= 1e-4) continue;

        const defRamp = THREE.MathUtils.smoothstep(maxDef, 0, 0.03);
        const liftT = THREE.MathUtils.smoothstep(minTipNeed * 0.90 - tipGap, 0, minTipNeed * 0.20);
        if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cB.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const nearOpp =
            cA.finger === 1 &&
            (skipThumbOrder ||
              thumbTuckedForOpp ||
              (Number.isFinite(oppBoundX) && (cA.lastTipWorld.x - oppBoundX) * sign < 0.14));
          if (nearOpp) {
            this.tmpVecB.copy(cB.lastTipWorld);
            this.tmpVecB.x += sign * (maxDef + 0.02 * defRamp);
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          } else {
            const half = maxDef * 0.55 + 0.010 * defRamp;
            this.tmpVecB.copy(cA.lastTipWorld);
            this.tmpVecB.x -= sign * half;
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
            this.tmpVecB.copy(cB.lastTipWorld);
            this.tmpVecB.x += sign * half;
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          }
        }
      }

      for (let f = 4; f >= 2; f--) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (sandwiched[f - 1] || sandwiched[f]) continue;
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
        const minTipNeed = Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[cA.finger][2] + PHALANX_CAPSULE_R[cB.finger][2] + 0.020);
        const minJ2Need = PHALANX_CAPSULE_R[cA.finger][1] + PHALANX_CAPSULE_R[cB.finger][1] + 0.016;
        const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15);
        if (maxDef <= 1e-4) continue;
        const defRamp = THREE.MathUtils.smoothstep(maxDef, 0, 0.03);
        const liftT = THREE.MathUtils.smoothstep(minTipNeed * 0.90 - tipGap, 0, minTipNeed * 0.20);
        if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cB.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const nearOpp =
            cA.finger === 1 &&
            (skipThumbOrder ||
              thumbTuckedForOpp ||
              (Number.isFinite(oppBoundX) && (cA.lastTipWorld.x - oppBoundX) * sign < 0.14));
          if (nearOpp) {
            this.tmpVecB.copy(cB.lastTipWorld);
            this.tmpVecB.x += sign * (maxDef + 0.02 * defRamp);
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          } else {
            const half = maxDef * 0.55 + 0.010 * defRamp;
            this.tmpVecB.copy(cA.lastTipWorld);
            this.tmpVecB.x -= sign * half;
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
            this.tmpVecB.copy(cB.lastTipWorld);
            this.tmpVecB.x += sign * half;
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          }
        }
      }

      const c1 = rig.chains[0];
      if (!rig.hasCrossover) {
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          if (thumbTuckedForOpp && !c1.isActive) {
            if (tGap < -0.012 || j2Gap < -0.012) {
              if (!ck.isActive) {
                const needOut = Math.max(0.03 - tGap, 0.03 - j2Gap);
                const outerLim = k < 4 && rig.chains[k + 1].isActive
                  ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04
                  : sign * 1e6;
                this.tmpVecB.copy(ck.lastTipWorld);
                const wantOut = this.tmpVecB.x + sign * Math.max(0.04, needOut);
                this.tmpVecB.x = sign === 1 ? Math.min(wantOut, outerLim) : Math.max(wantOut, outerLim);
                if (Math.abs(c1.lastTipWorld.y - ck.lastTipWorld.y) < 0.22) {
                  this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.26);
                }
                resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
              }
              const remT = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
              const remJ2 = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
              if (remT < -0.012 || remJ2 < -0.012) {
                this.tmpVecB.copy(c1.lastTipWorld);
                this.tmpVecB.x = Math.min(
                  this.tmpVecB.x * sign,
                  (Math.min(ck.lastTipWorld.x * sign, ck.lastJ2World.x * sign) - 0.025),
                ) * sign;
                this.tmpVecB.y = Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.26);
                resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
            }
            continue;
          }
          const baseNeed1k = k === 1
            ? Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[1][2] + PHALANX_CAPSULE_R[2][2] + 0.024)
            : 0.08;
          const oppAvail1k = !c1.isActive && k === 1 && Number.isFinite(oppBoundX)
            ? (ck.lastTipWorld.x - oppBoundX) * sign
            : Infinity;
          const need1k = oppAvail1k < baseNeed1k ? Math.max(0.025, oppAvail1k) : baseNeed1k;
          const j2Need1k = k === 1 ? (oppAvail1k < 0.20 ? Math.max(0.025, oppAvail1k) : 0.20) : 0.06;
          const def1k = Math.max(need1k - tGap, j2Need1k - j2Gap);
          if (def1k <= 1e-4) continue;
          const ramp1k = THREE.MathUtils.smoothstep(def1k, 0, 0.03);
          if (!c1.isActive) {
            if (oppAvail1k < 0.04) {
              if (!ck.isActive && (tGap < 0.04 || j2Gap < 0.04)) {
                const needOut = Math.max(0.06 - tGap, 0.06 - j2Gap);
                const outerLim = k < 4 && rig.chains[k + 1].isActive
                  ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04
                  : sign * 1e6;
                this.tmpVecB.copy(ck.lastTipWorld);
                const wantOut = this.tmpVecB.x + sign * Math.max(0, needOut);
                this.tmpVecB.x = sign === 1 ? Math.min(wantOut, outerLim) : Math.max(wantOut, outerLim);
                if (Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y) < 0.22) {
                  this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.26);
                }
                resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
              } else if (ck.isActive && (tGap < 0.04 || j2Gap < 0.04)) {
                this.tmpVecB.copy(c1.lastTipWorld);
                this.tmpVecB.x -= sign * Math.min(0.08, Math.max(0, 0.06 - Math.min(tGap, j2Gap)));
                const safeLim = sign === 1 ? oppBoundX - 0.02 : oppBoundX + 0.02;
                this.tmpVecB.x = sign === 1 ? Math.max(this.tmpVecB.x, safeLim) : Math.min(this.tmpVecB.x, safeLim);
                this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z + 0.16, ck.lastJ1World.z + 0.48));
                const isCrossed1k = (ck.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01;
                this.tmpVecB.y = isCrossed1k
                  ? Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.28, ck.lastJ1World.y + 0.24, ck.lastJ0World.y + 0.25)
                  : Math.min(
                      this.tmpVecB.y,
                      Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(ck.lastJ0World.y - 0.17, ck.lastJ1World.y - 0.24)),
                    );
                resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
              continue;
            }
            this.tmpVecB.copy(c1.lastTipWorld);
            this.tmpVecB.x -= sign * (def1k + 0.03 * ramp1k);
            if (k === 1 && Number.isFinite(oppBoundX)) {
              const safeLimit = sign === 1 ? oppBoundX + 0.01 : oppBoundX - 0.01;
              this.tmpVecB.x = sign === 1 ? Math.max(this.tmpVecB.x, safeLimit) : Math.min(this.tmpVecB.x, safeLimit);
            }
            this.tmpVecB.z += 0.05 * ramp1k;
            if (j2Gap < 0) {
              const j2Ramp = THREE.MathUtils.smoothstep(-j2Gap, 0, 0.03);
              this.tmpVecB.y = Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.20 * j2Ramp);
            }
            resolveIdleToWorld(
              c1,
              this.tmpVecB,
              ACTIVE_MAX_SPLAY_RAD[1] - 0.02,
              ck.isActive || tGap < 0.04 || j2Gap < 0.04,
            );
            const remTGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
            const remJ2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
            if (!ck.isActive && (remTGap < 0.02 || remJ2Gap < 0.02)) {
              const remNeed = Math.max(0.05 - remTGap, 0.05 - remJ2Gap);
              const outerLim = k < 4 && rig.chains[k + 1].isActive
                ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04
                : sign * 1e6;
              this.tmpVecB.copy(ck.lastTipWorld);
              const wantOut = this.tmpVecB.x + sign * Math.max(0, remNeed);
              this.tmpVecB.x = sign === 1 ? Math.min(wantOut, outerLim) : Math.max(wantOut, outerLim);
              if (Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y) < 0.22) {
                this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.22);
              }
              resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
            }
          } else if (!ck.isActive) {
            this.tmpVecB.copy(ck.lastTipWorld);
            const outerLim = k < 4 && rig.chains[k + 1].isActive
              ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04
              : sign * 1e6;
            const wantX = this.tmpVecB.x + sign * (def1k + 0.03 * ramp1k);
            this.tmpVecB.x = sign === 1 ? Math.min(wantX, outerLim) : Math.max(wantX, outerLim);
            this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.25 * ramp1k);
            resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
          }
        }
      } else if (!c1.isActive && !rig.chains[1].isActive) {
        const c2 = rig.chains[1];
        const j2Gap = (c2.lastJ2World.x - c1.lastJ2World.x) * sign;
        if (j2Gap < -0.015 && c2.lastJ2World.y - c1.lastTipWorld.y < 0.06) {
          this.tmpVecB.copy(c2.lastTipWorld);
          this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.20);
          resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
        }
      }

      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          const cA = rig.chains[i];
          const cB = rig.chains[j];
          if (cA.isActive && cB.isActive) continue;
          const rA = PHALANX_CAPSULE_R[cA.finger];
          const rB = PHALANX_CAPSULE_R[cB.finger];
          const adj = j === i + 1;
          const d11 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
          const d22 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
          const d12 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
          const d21 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
          let pen = Math.max(
            rA[1] + rB[1] + 0.014 - d11,
            rA[2] + rB[2] + 0.014 - d22,
            rA[1] + rB[2] + 0.014 - d12,
            rA[2] + rB[1] + 0.014 - d21,
          );
          this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
          const d10 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World);
          const d20 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World);
          pen = Math.max(pen, rA[1] + rB[0] + 0.014 - d10, rA[2] + rB[0] + 0.014 - d20);
          if (!(cA.finger === 1 && cB.finger === 2)) {
            this.tmpVecA.lerpVectors(cA.lastJ0World, cA.lastJ1World, adj ? 0.45 : 0.0);
            const d01 = segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ1World, cB.lastJ2World);
            const d02 = segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ2World, cB.lastTipWorld);
            pen = Math.max(pen, rA[0] + rB[1] + 0.014 - d01, rA[0] + rB[2] + 0.014 - d02);
          }
          const tipDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
          const tipDy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
          const tipDz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
          const mixedActive = cA.isActive !== cB.isActive;
          const crowdDxLim = WHITE_KEY_PITCH * (mixedActive ? 0.68 : 0.60);
          const crowdDyLim = mixedActive ? 0.30 : 0.29;
          const crowdDyTarget = mixedActive ? 0.315 : 0.30;
          const crowdT =
            THREE.MathUtils.smoothstep(crowdDxLim - tipDx, 0, 0.04) *
            THREE.MathUtils.smoothstep(crowdDyLim - tipDy, 0, 0.04) *
            THREE.MathUtils.smoothstep(0.45 - tipDz, 0, 0.05);
          if (pen <= 1e-4 && crowdT <= 1e-4) continue;

          const penRamp = THREE.MathUtils.smoothstep(pen, 0, 0.025);
          const sepT = Math.max(penRamp, crowdT);
          const liftY = Math.max(pen > 0 ? pen + 0.08 * penRamp : 0, crowdT * Math.max(0, crowdDyTarget - tipDy + 0.02));
          if (cA.finger === 1 && !cA.isActive && pen > 0) {
            const safeThumbY = (tx: number, tz: number) => {
              const sT = getKeySurfaceHeightAt(
                tx,
                tz,
                FINGER_FOOTPRINT_RX[1],
                FINGER_FOOTPRINT_RZ[1],
                IDLE_FEATHER_X,
                IDLE_FEATHER_Z,
              );
              return Math.max(
                WHITE_KEY_TOP_Y + 0.145,
                (sT > 0 ? sT : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN,
              );
            };
            const hitS0 = pen > 0 && (rA[1] + rB[0] + 0.014 - d10 > 0 || rA[2] + rB[0] + 0.014 - d20 > 0);
            this.tmpVecB.copy(cA.lastTipWorld);
            if (skipOverheadThumb) {
              if (!cB.isActive) {
                // Thumb was already tucked safely below/clear of an overhead opposite hand:
                // yield idle outer finger cB upward/outward instead of pulling thumb back up into the overhead hand.
                this.tmpVecB.copy(cB.lastTipWorld);
                this.tmpVecB.x += sign * (pen + (hitS0 ? 0.055 : 0.035) * penRamp);
                this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, cA.lastTipWorld.y + 0.28);
                this.tmpVecB.z = Math.min(this.tmpVecB.z, cA.lastTipWorld.z - 0.14);
                resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
                continue;
              } else {
                this.tmpVecB.x += sign * (pen + (hitS0 ? 0.045 : 0.03) * penRamp);
                this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z + (hitS0 ? 0.16 : 0.05) * penRamp, cB.lastJ1World.z + 0.42));
                const baseThumbY = safeThumbY(this.tmpVecB.x, this.tmpVecB.z);
                const isThumbCrossed =
                  (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.01 &&
                  Math.abs(baseThumbY - cB.lastTipWorld.y) < 0.24;
                this.tmpVecB.y = !isThumbCrossed
                  ? baseThumbY
                  : Math.max(baseThumbY, cB.lastTipWorld.y + 0.28, cB.lastJ1World.y + 0.24, cB.lastJ0World.y + 0.25);
                resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
              this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
              const skipRem10 = rA[1] + rB[0] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World);
              const skipRem20 = rA[2] + rB[0] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World);
              if (
                Math.max(skipRem10, skipRem20) <= 0.002 ||
                (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.01 ||
                (cB.lastJ2World.x - cA.lastJ2World.x) * sign < -0.01
              ) {
                continue;
              }
              // Otherwise fall through to the remS0Pen solver below (which keeps f1 clear of f2.s0 without lifting into the overhead hand).
            }
            const safeOppX = oppBoundX;
            const candX = this.tmpVecB.x - sign * (pen + (hitS0 ? 0.065 : 0.045) * penRamp);
            const crossesOpp =
              thumbTuckedForOpp ||
              skipOverheadThumb ||
              (Number.isFinite(safeOppX) && (candX - safeOppX) * (-sign) > 0);
            if (!skipOverheadThumb) {
            if (crossesOpp) {
              if (Number.isFinite(safeOppX) && !thumbTuckedForOpp) {
                this.tmpVecB.x = sign === -1 ? Math.min(this.tmpVecB.x, safeOppX) : Math.max(this.tmpVecB.x, safeOppX);
              }
              this.tmpVecB.z += pen + 0.28 * penRamp;
              if (!cB.isActive) {
                const lowClearY = Math.max(safeThumbY(this.tmpVecB.x, this.tmpVecB.z), Math.min(cB.lastJ0World.y - 0.18, cB.lastJ1World.y - 0.24));
                this.tmpVecB.y = hitS0 ? lowClearY : Math.max(this.tmpVecB.y, safeThumbY(this.tmpVecB.x, this.tmpVecB.z));
              } else {
                const baseCrossY = safeThumbY(this.tmpVecB.x, this.tmpVecB.z);
                const crossedNow =
                  (cB.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01 &&
                  Math.abs(baseCrossY - cB.lastTipWorld.y) < 0.24;
                this.tmpVecB.y = crossedNow
                  ? Math.max(baseCrossY, cB.lastTipWorld.y + 0.28, cB.lastJ1World.y + 0.24, cB.lastJ0World.y + 0.25)
                  : thumbTuckedForOpp && cA.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30
                    ? this.tmpVecB.y
                    : Math.min(
                        this.tmpVecB.y,
                        Math.max(baseCrossY, Math.min(cB.lastJ0World.y - 0.17, cB.lastJ1World.y - 0.24)),
                      );
              }
            } else {
              this.tmpVecB.x = candX;
              const offBlackFrontZ = KEY_BACK_Z + BLACK_KEY_DEPTH + 0.08;
              this.tmpVecB.z += (hitS0 ? Math.max(0.16, pen + 0.10) : 0.04) * penRamp;
              if (hitS0 && cA.lastJ0World.z > offBlackFrontZ + 0.18) {
                this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.04, Math.max(this.tmpVecB.z, offBlackFrontZ));
              }
              if (hitS0) {
                const thumbPinched =
                  cB.isActive &&
                  !cB.lastIsBlack &&
                  (cB.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01;
                if (thumbPinched) {
                  this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z + 0.14, cB.lastJ1World.z + 0.48));
                  this.tmpVecB.y = Math.min(
                    Math.max(
                      safeThumbY(this.tmpVecB.x, this.tmpVecB.z),
                      cB.lastTipWorld.y + 0.28,
                      cB.lastJ1World.y + 0.24,
                      cB.lastJ0World.y + 0.25,
                    ),
                    Math.max(WHITE_KEY_TOP_Y + 0.38, cA.lastJ0World.y + 0.05),
                  );
                } else {
                  if (cB.lastIsBlack) {
                    this.tmpVecB.x = cB.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.92);
                    if (Number.isFinite(safeOppX)) {
                      this.tmpVecB.x = sign === -1 ? Math.min(this.tmpVecB.x, safeOppX) : Math.max(this.tmpVecB.x, safeOppX);
                    }
                    this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z, BLACK_KEY_FRONT_Z + 0.24, cB.lastJ1World.z + 0.48));
                  }
                  if (!(thumbTuckedForOpp && cA.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30)) {
                    this.tmpVecB.y = Math.min(
                      this.tmpVecB.y,
                      Math.max(safeThumbY(this.tmpVecB.x, this.tmpVecB.z), Math.min(cB.lastJ0World.y - 0.17, cB.lastJ1World.y - 0.24)),
                    );
                  }
                }
              }
            }
            if (cB.isActive && cB.lastIsBlack && this.tmpVecB.y >= cB.lastJ0World.y + 0.14) {
              const minReach = (cA.lengths[0] + cA.lengths[1] + cA.lengths[2]) * 0.75 * HAND_SCALE;
              const dyJ = this.tmpVecB.y - cA.lastJ0World.y;
              const dxJ = this.tmpVecB.x - cA.lastJ0World.x;
              const remZ = Math.sqrt(Math.max(0.16, minReach * minReach - dyJ * dyJ - dxJ * dxJ));
              this.tmpVecB.z = Math.min(this.tmpVecB.z, cA.lastJ0World.z - remZ);
            }
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            if (
              !cB.isActive &&
              ((cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < 0 || (cB.lastJ2World.x - cA.lastJ2World.x) * sign < 0) &&
              Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y) < 0.22
            ) {
              this.tmpVecB.copy(cB.lastTipWorld);
              this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24);
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
            }
            }
            {
              this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
              const rem10 = rA[1] + rB[0] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World);
              const rem20 = rA[2] + rB[0] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World);
              const remS0Pen = Math.max(rem10, rem20);
              const totalThumbScene = (cA.lengths[0] + cA.lengths[1] + cA.lengths[2]) * HAND_SCALE;
              const minThumbReach = Math.max(cA.minReachable * HAND_SCALE * 1.04, totalThumbScene * 0.87);
              const highThumbReach = totalThumbScene * 0.945;
              if (remS0Pen > 0.002 && !cB.isActive) {
                this.tmpVecB.copy(cB.lastTipWorld);
                this.tmpVecB.x += sign * (remS0Pen + 0.075);
                this.tmpVecB.z = Math.min(this.tmpVecB.z, cA.lastTipWorld.z - 0.16);
                this.tmpVecB.y = Math.max(this.tmpVecB.y + remS0Pen + 0.16, cA.lastTipWorld.y + 0.28);
                resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
                this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
                const afterLiftPen = Math.max(
                  rA[1] + rB[0] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World),
                  rA[2] + rB[0] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World),
                );
                if (afterLiftPen > 0.002) {
                  const wantRawX = cA.lastTipWorld.x - sign * (remS0Pen + 0.14);
                  let wantThumbX = wantRawX;
                  if (crossesOpp && Number.isFinite(safeOppX)) {
                    wantThumbX = sign === -1 ? Math.min(wantRawX, safeOppX) : Math.max(wantRawX, safeOppX);
                  }
                  if (!skipOverheadThumb && otherHasChains) {
                    const testZ = Math.min(KEY_FRONT_Z + 0.04, cA.lastJ0World.z - minThumbReach * 0.85);
                    let nearOpp = false;
                    for (let q = 0; q < 5; q++) {
                      const oc = otherRig!.chains[q];
                      if (Math.abs(oc.lastTipWorld.x - wantRawX) < 0.24 && Math.abs(oc.lastTipWorld.z - testZ) < 0.45) {
                        nearOpp = true;
                        break;
                      }
                    }
                    if (!nearOpp && (cB.lastTipWorld.x - wantRawX) * sign >= -0.02) wantThumbX = wantRawX;
                  }
                  if ((cB.lastTipWorld.x - wantThumbX) * sign < -0.02) {
                    wantThumbX = cA.lastTipWorld.x;
                  }
                  const lowY = Math.max(WHITE_KEY_TOP_Y + 0.155, Math.min(cB.lastJ1World.y - 0.17, cB.lastJ0World.y - 0.18));
                  const dyJ = lowY - cA.lastJ0World.y;
                  const dxJ = wantThumbX - cA.lastJ0World.x;
                  const minZSpan = Math.sqrt(Math.max(0.16, minThumbReach * minThumbReach - dyJ * dyJ - dxJ * dxJ));
                  const candZ = Math.min(KEY_FRONT_Z + 0.04, cA.lastJ0World.z - minZSpan);
                  this.tmpVecB.set(wantThumbX, Math.max(safeThumbY(wantThumbX, candZ), lowY), candZ);
                  resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                  if (
                    ((cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < 0 || (cB.lastJ2World.x - cA.lastJ2World.x) * sign < 0) &&
                    Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y) < 0.22
                  ) {
                    this.tmpVecB.copy(cB.lastTipWorld);
                    this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24);
                    resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
                  }
                  iterChanged = true;
                }
              } else if (remS0Pen > 0.002 && cB.isActive) {
                let targetX = cA.lastTipWorld.x;
                if (!crossesOpp) {
                  const wantX = cB.lastIsBlack
                    ? cB.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.96)
                    : Math.min(cA.lastTipWorld.x, cB.lastJ0World.x) * (sign === -1 ? 1 : 0) +
                      Math.max(cA.lastTipWorld.x, cB.lastJ0World.x) * (sign === 1 ? 1 : 0) -
                      sign * (remS0Pen + 0.095);
                  targetX = Number.isFinite(safeOppX)
                    ? sign === -1
                      ? Math.min(wantX, safeOppX)
                      : Math.max(wantX, safeOppX)
                    : wantX;
                }
                let altThumbX =
                  crossesOpp && Number.isFinite(safeOppX)
                    ? sign === -1
                      ? Math.max(targetX, Math.min(cB.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.96), safeOppX))
                      : Math.min(targetX, Math.max(cB.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.96), safeOppX))
                    : targetX;
                if (crossesOpp && !skipOverheadThumb && otherHasChains) {
                  const clearSideX = cB.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.96);
                  const testZ = Math.min(KEY_FRONT_Z + 0.04, cA.lastJ0World.z - minThumbReach * 0.85);
                  let nearOpp = false;
                  for (let q = 0; q < 5; q++) {
                    const oc = otherRig!.chains[q];
                    if (
                      Math.abs(oc.lastTipWorld.x - clearSideX) < 0.24 &&
                      Math.abs(oc.lastTipWorld.z - testZ) < 0.45 &&
                      Math.hypot(oc.lastTipWorld.x - clearSideX, oc.lastTipWorld.z - testZ) < 0.34
                    ) {
                      nearOpp = true;
                      break;
                    }
                  }
                  if (!nearOpp) altThumbX = clearSideX;
                }
                const evalS0Pen = (): number => {
                  this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
                  const p10 = rA[1] + rB[0] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World);
                  const p20 = rA[2] + rB[0] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World);
                  const p11 = rA[1] + rB[1] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
                  const p22 = rA[2] + rB[2] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
                  const p12 = rA[1] + rB[2] + 0.014 - segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
                  const p21 = rA[2] + rB[1] + 0.014 - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
                  return Math.max(p10, p20, p11, p22, p12, p21);
                };
                const isThumbIllegalCrossNow = (): boolean =>
                  !rig.hasCrossover &&
                  ((cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.015 ||
                    (cB.lastJ2World.x - cA.lastJ2World.x) * sign < -0.015);
                const wasThumbCross = isThumbIllegalCrossNow();
                let bestX = cA.lastTipWorld.x;
                let bestY = cA.lastTipWorld.y;
                let bestZ = cA.lastTipWorld.z;
                let bestPen = remS0Pen;
                let triedAny = false;
                const tryCandidate = (cx: number, cy: number, cz: number): number => {
                  triedAny = true;
                  this.tmpVecB.set(cx, Math.max(safeThumbY(cx, cz), cy), cz);
                  resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                  if (!wasThumbCross && isThumbIllegalCrossNow()) return 1;
                  const candPen = evalS0Pen();
                  if (candPen < bestPen - 1e-4) {
                    bestPen = candPen;
                    bestX = cA.lastTipWorld.x;
                    bestY = cA.lastTipWorld.y;
                    bestZ = cA.lastTipWorld.z;
                  }
                  return candPen;
                };

                // Candidate 1: under-s0 forward-low reach when f2 sits on a black key or elevated MCP
                if (cB.lastIsBlack || cB.lastJ0World.y >= WHITE_KEY_TOP_Y + 0.28) {
                  for (const cx of altThumbX !== targetX ? [targetX, altThumbX] : [targetX]) {
                    const lowY = Math.max(WHITE_KEY_TOP_Y + 0.155, Math.min(cB.lastJ1World.y - 0.17, cB.lastJ0World.y - 0.19));
                    const dyJ = lowY - cA.lastJ0World.y;
                    const dxJ = cx - cA.lastJ0World.x;
                    const minZSpan = Math.sqrt(Math.max(0.16, minThumbReach * minThumbReach - dyJ * dyJ - dxJ * dxJ));
                    tryCandidate(cx, lowY, Math.min(KEY_FRONT_Z + 0.04, cA.lastJ0World.z - minZSpan));
                    if (bestPen <= 0.002) break;
                  }
                }

                // Candidate 2: front-apron thumb-side pocket (handles white keys & tight black-key MCPs)
                if (bestPen > 0.002) {
                  for (const cx of altThumbX !== targetX ? [targetX, altThumbX] : [targetX]) {
                    const pocketZ = Math.min(
                      cA.lastJ0World.z - 0.30,
                      Math.max(cA.lastTipWorld.z + remS0Pen + 0.24, KEY_FRONT_Z + 0.06, cB.lastJ0World.z + 0.14),
                    );
                    const pocketY = Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(cA.lastJ0World.y + 0.01, cB.lastJ0World.y - 0.14));
                    tryCandidate(cx, pocketY, pocketZ);
                    if (bestPen <= 0.002) break;
                  }
                }

                // Candidate 3: extended elevated arch ABOVE f2.s0 (uses highThumbReach=0.945*L so thumb uncurls cleanly above f2.s0)
                if (bestPen > 0.002 && !skipOverheadThumb) {
                  const candXs = altThumbX !== targetX
                    ? [targetX, altThumbX, cB.lastJ0World.x - sign * 0.22]
                    : [targetX, cB.lastJ0World.x - sign * 0.22, cB.lastJ0World.x - sign * 0.42];
                  for (const cxRaw of candXs) {
                    const cx = Number.isFinite(safeOppX) && crossesOpp
                      ? (sign === -1 ? Math.min(cxRaw, safeOppX) : Math.max(cxRaw, safeOppX))
                      : cxRaw;
                    const yHighBase = Math.max(
                      cB.lastJ0World.y + 0.34,
                      cB.lastJ1World.y + 0.26,
                      cA.lastJ0World.y + 0.46,
                    );
                    let oppBlockY = -Infinity;
                    if (crossesOpp && otherHasChains) {
                      for (let q = 0; q < 5; q++) {
                        const oc = otherRig!.chains[q];
                        if (Math.abs(oc.lastTipWorld.x - cx) < 0.24 && oc.lastTipWorld.y > oppBlockY) {
                          oppBlockY = oc.lastTipWorld.y;
                        }
                      }
                    }
                    const yHigh = Number.isFinite(oppBlockY) && oppBlockY > -1e6
                      ? Math.max(yHighBase, oppBlockY + 0.245)
                      : yHighBase;
                    const dyH = Math.min(highThumbReach * 0.68, yHigh - cA.lastJ0World.y);
                    const dxH = cx - cA.lastJ0World.x;
                    const reachZ = Math.sqrt(Math.max(0.09, highThumbReach * highThumbReach - dyH * dyH - dxH * dxH));
                    const zHigh = Math.min(KEY_FRONT_Z + 0.04, cA.lastJ0World.z - reachZ);
                    tryCandidate(cx, cA.lastJ0World.y + dyH, zHigh);
                    if (bestPen <= 0.002) break;
                  }
                }

                if (triedAny) {
                  this.tmpVecB.set(bestX, bestY, bestZ);
                  resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
                  if (bestPen < remS0Pen - 1e-4) iterChanged = true;
                }
              }
            }
          } else if (!cA.isActive && !cB.isActive) {
            const aIsForward = cA.lastTipWorld.z <= cB.lastTipWorld.z;
            const fwdCh = aIsForward ? cA : cB;
            const bckCh = aIsForward ? cB : cA;
            const fwdIdx = aIsForward ? i : j;
            const bckIdx = aIsForward ? j : i;
            const latStep = pen > 0 ? pen + 0.034 * penRamp : 0.022 * crowdT;
            const hitProx = rA[2] + rB[0] + 0.014 - d20 > 0 || rA[1] + rB[0] + 0.014 - d10 > 0;
            this.tmpVecB.copy(fwdCh.lastTipWorld);
            if (!sandwiched[fwdIdx]) this.tmpVecB.x += sign * (aIsForward ? -1 : 1) * latStep;
            this.tmpVecB.z -= 0.12 * sepT;
            resolveIdleToWorld(fwdCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[fwdCh.finger] - 0.02);
            this.tmpVecB.copy(bckCh.lastTipWorld);
            if (!sandwiched[bckIdx]) this.tmpVecB.x += sign * (aIsForward ? 1 : -1) * latStep;
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, fwdCh.lastTipWorld.y + 0.25 * sepT);
            if (!hitProx) this.tmpVecB.z += 0.08 * sepT;
            resolveIdleToWorld(bckCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[bckCh.finger] - 0.02);
            if (sandwiched[i] && sandwiched[j] && (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < 0.03) {
              const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
              this.tmpVecB.copy(cA.lastTipWorld);
              this.tmpVecB.x = midX - sign * 0.03;
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
              this.tmpVecB.copy(cB.lastTipWorld);
              this.tmpVecB.x = midX + sign * 0.03;
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
            }
          } else if (!cB.isActive) {
            this.tmpVecB.copy(cB.lastTipWorld);
            if (pen > 0) this.tmpVecB.x += sign * (pen + (cA.finger === 1 ? 0.055 : 0.028) * penRamp);
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY + (cA.finger === 1 ? 0.18 * penRamp : 0), cA.lastTipWorld.y + (cA.finger === 1 ? 0.36 : 0.27) * sepT);
            if (cA.finger === 1 && pen > 0) this.tmpVecB.z -= 0.14 * penRamp;
            else if (sandwiched[j]) this.tmpVecB.z -= 0.08 * sepT;
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          } else if (!cA.isActive) {
            if (cA.finger === 1 && (skipThumbOrder || thumbTuckedForOpp) && cA.lastTipWorld.y < WHITE_KEY_TOP_Y + 0.30) {
              this.tmpVecB.copy(cA.lastTipWorld);
              this.tmpVecB.y = Math.min(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.175);
              this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, this.tmpVecB.z + 0.10 * sepT);
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            } else {
              this.tmpVecB.copy(cA.lastTipWorld);
              if (pen > 0) this.tmpVecB.x -= sign * (pen + 0.028 * penRamp);
              this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, cB.lastTipWorld.y + 0.25 * sepT);
              if (sandwiched[i]) this.tmpVecB.z -= 0.08 * sepT;
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
            }
          }
        }
      }

      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
        const j1Gap = (cB.lastJ1World.x - cA.lastJ1World.x) * sign;
        const minGap = Math.min(tipGap, j2Gap, j1Gap);
        if (minGap >= 0.018) continue;
        const fix = 0.032 - minGap;
        if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * fix;
          if (j2Gap < 0.018 || j1Gap < 0.018) {
            this.tmpVecB.y = Math.max(this.tmpVecB.y, cB.lastJ2World.y + 0.24);
          }
          this.tmpVecB.z += 0.06;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * fix;
          if (j2Gap < 0.018 || j1Gap < 0.018) {
            this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastJ2World.y + 0.24);
          }
          this.tmpVecB.z += 0.06;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x = midX - sign * 0.03;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x = midX + sign * 0.03;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        }
      }
      if (!iterChanged) break;
    }
    resolveSameKeyIdle();

    // Final invariant pass 1: unblock any idle f2..f5 that illegally crossed the thumb
    if (!rig.hasCrossover) {
      const c1 = rig.chains[0];
      for (let k = 1; k < 5; k++) {
        const ck = rig.chains[k];
        if (ck.isActive) continue;
        const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
        const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
        if (tGap >= -0.012 && j2Gap >= -0.012) continue;
        const needOut = Math.max(0.025 - tGap, 0.025 - j2Gap);
        const outerLim = k < 4 && rig.chains[k + 1].isActive
          ? rig.chains[k + 1].lastTipWorld.x - sign * 0.035
          : sign * 1e6;
        this.tmpVecB.copy(ck.lastTipWorld);
        const wantOut = this.tmpVecB.x + sign * Math.max(0.03, needOut);
        this.tmpVecB.x = sign === 1 ? Math.min(wantOut, outerLim) : Math.max(wantOut, outerLim);
        resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
      }
    }

    // Final invariant pass 2 (Unified): jointly enforce zero idle-thumb self-capsule collision,
    // zero illegal thumb-f2..f5 crossing, zero opposite-hand 3D collision, zero idleThumbIntoActiveHand,
    // strict two-hand thumb ordering (Lf1.x < Rf1.x), and bounded thumb stretch & span.
    if (!rig.chains[0].isActive) {
      const c1 = rig.chains[0];
      const c2 = rig.chains[1];
      const hasOther = otherHasChains;
      const otherActive = hasOther && otherRig!.hasActive;
      const otherThumb = hasOther ? otherRig!.chains[0] : null;
      let isInterlocking = false;
      if (otherActive && rig.hasActive) {
        const lNotes = rig.hand === 'left' ? rig.activeNotes : otherRig!.activeNotes;
        const rNotes = rig.hand === 'right' ? rig.activeNotes : otherRig!.activeNotes;
        let lMaxM = -Infinity;
        let rMinM = Infinity;
        for (let q = 0; q < lNotes.length; q++) if (lNotes[q].midi > lMaxM) lMaxM = lNotes[q].midi;
        for (let q = 0; q < rNotes.length; q++) if (rNotes[q].midi < rMinM) rMinM = rNotes[q].midi;
        isInterlocking = lMaxM >= rMinM;
      }

      const evalThumbAllPen = (): number => {
        let worst = 0;
        for (let k = 1; k < 5; k++) {
          const p = evalPairIntraPen(c1, rig.chains[k], k === 1);
          if (p > worst) worst = p;
        }
        return worst;
      };

      const evalThumbUnifiedScore = (refX: number, refY: number, refZ: number): {
        score: number;
        clean: boolean;
        penSelf: number;
        illegalCross: boolean;
        sameKey: boolean;
        crowding: boolean;
        opp3d: number;
        minActD: number;
        oppThumbOver: number;
        oppThumbCoplanar: boolean;
      } => {
        const penSelf = evalThumbAllPen();
        let illegalCross = false;
        let sameKey = false;
        let crowding = false;
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          if (tGap < -0.015 || j2Gap < -0.012) {
            if (!rig.hasCrossover || ck.lastJ2World.y - c1.lastTipWorld.y < 0.055) {
              illegalCross = true;
            }
          }
          const dx = Math.abs(ck.lastTipWorld.x - c1.lastTipWorld.x);
          const dy = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y);
          const dz = Math.abs(ck.lastTipWorld.z - c1.lastTipWorld.z);
          if (dy < 0.29 && dz < 0.43) {
            if (dx < WHITE_KEY_PITCH * 0.50) {
              sameKey = true;
            } else if (ck.isActive && ck.lastActiveMidi !== null) {
              const kSpec = getCachedKeySpec(ck.lastActiveMidi);
              const keyHalfW = kSpec.isBlack ? WHITE_KEY_PITCH * 0.34 : WHITE_KEY_PITCH * 0.52;
              if (Math.abs(c1.lastTipWorld.x - kSpec.x) < keyHalfW) {
                sameKey = true;
              }
            }
          }
          if (k === 1 && dx < WHITE_KEY_PITCH * 0.57 && dy < 0.23 && dz < 0.35) {
            if (!(rig.hasCrossover && dy >= 0.09)) {
              crowding = true;
            }
          }
        }
        const opp3d = hasOther ? evalOpp3DPenForChain(c1) : 0;
        let minActD = Infinity;
        if (otherActive && !isTrueCrossing && !isInterlocking && !skipOverheadThumb) {
          for (let q = 0; q < 5; q++) {
            const oc = otherRig!.chains[q];
            if (!oc.isActive) continue;
            const d = c1.lastTipWorld.distanceTo(oc.lastTipWorld);
            if (d < minActD) minActD = d;
          }
        }
        let oppThumbOver = 0;
        let oppThumbCoplanar = false;
        if (otherThumb && !isTrueCrossing) {
          oppThumbOver = (c1.lastTipWorld.x - otherThumb.lastTipWorld.x) * (-sign);
          oppThumbCoplanar = Math.abs(c1.lastTipWorld.y - otherThumb.lastTipWorld.y) < 0.24;
        }
        const stretchOver = Math.max(0, Math.abs(c1.lastTipWorld.x - rig.palmCenter.x) / WHITE_KEY_PITCH - 4.46);
        const spanOver = Math.max(0, Math.abs(rig.chains[4].lastTipWorld.x - c1.lastTipWorld.x) / WHITE_KEY_PITCH - 8.44);
        const proxDef = minActD < 0.325 ? 0.325 - minActD : 0;
        const coplanarCrossDef = oppThumbCoplanar && oppThumbOver > -0.01 ? oppThumbOver + 0.01 : 0;
        const nonCoplanarOrderDef = !oppThumbCoplanar && !isInterlocking && oppThumbOver > -0.01 ? oppThumbOver + 0.01 : 0;
        const moveDist = Math.hypot(c1.lastTipWorld.x - refX, c1.lastTipWorld.y - refY, c1.lastTipWorld.z - refZ);
        const selfPenCost = penSelf > 0.0055 ? 45 + (penSelf - 0.0055) * 1200 : 0;
        const opp3dCost = opp3d > 0.0055 ? 55 + (opp3d - 0.0055) * 1200 : 0;
        const proxCost = proxDef > 0 ? 40 + proxDef * 320 : 0;
        const coplanarCost = coplanarCrossDef > 0 ? 50 + coplanarCrossDef * 420 : 0;
        // Prefer natural hand-level retracted thumb posture over extreme upward hitchhiker elevation
        // whenever both satisfy all hard safety and collision invariants.
        const highThumbCost =
          Math.max(0, c1.lastTheta0Deg - 30) * 0.14 +
          Math.max(0, c1.lastTipWorld.y - (c1.lastJ0World.y + 0.18)) * 1.8;
        const score =
          selfPenCost +
          (illegalCross ? 220 : 0) +
          opp3dCost +
          proxCost +
          coplanarCost +
          (sameKey ? 44 : 0) +
          (crowding ? 36 : 0) +
          nonCoplanarOrderDef * 4.0 +
          stretchOver * 90 +
          spanOver * 90 +
          highThumbCost +
          moveDist * 0.04;
        const clean =
          penSelf <= 0.0055 &&
          !illegalCross &&
          !sameKey &&
          !crowding &&
          opp3d <= 0.0055 &&
          proxDef <= 0 &&
          coplanarCrossDef <= 0 &&
          nonCoplanarOrderDef <= 0 &&
          stretchOver <= 0 &&
          spanOver <= 0;
        return { score, clean, penSelf, illegalCross, sameKey, crowding, opp3d, minActD, oppThumbOver, oppThumbCoplanar };
      };

      const initX = c1.lastTipWorld.x;
      const initY = c1.lastTipWorld.y;
      const initZ = c1.lastTipWorld.z;
      let initEval = evalThumbUnifiedScore(initX, initY, initZ);
      const needsFix =
        initEval.penSelf > 0.006 ||
        initEval.illegalCross ||
        initEval.sameKey ||
        initEval.crowding ||
        initEval.opp3d > 0.006 ||
        initEval.minActD < 0.325 ||
        (otherThumb !== null &&
          !isTrueCrossing &&
          ((initEval.oppThumbCoplanar && initEval.oppThumbOver > 0.006) ||
            (!isInterlocking && initEval.oppThumbOver > 0.006))) ||
        Math.abs(initX - rig.palmCenter.x) / WHITE_KEY_PITCH > 4.40 ||
        Math.abs(rig.chains[4].lastTipWorld.x - initX) / WHITE_KEY_PITCH > 8.44;

      if (needsFix) {
        // If f2 is also idle and colliding with f1, try shifting idle f2 outward/upward first
        if (!c2.isActive && initEval.penSelf > 0.006) {
          const saveC2x = c2.lastTipWorld.x, saveC2y = c2.lastTipWorld.y, saveC2z = c2.lastTipWorld.z;
          const c3Lim = rig.chains[2].isActive ? rig.chains[2].lastTipWorld.x - sign * 0.045 : sign * 1e6;
          const wantC2x = sign === 1 ? Math.min(saveC2x + 0.14, c3Lim) : Math.max(saveC2x - 0.14, c3Lim);
          const totalL2 = (c2.lengths[0] + c2.lengths[1] + c2.lengths[2]) * HAND_SCALE;
          this.tmpVecB.set(wantC2x, Math.max(saveC2y + 0.18, c1.lastTipWorld.y + 0.28, c2.lastJ0World.y + 0.24), Math.min(saveC2z, c2.lastJ0World.z - totalL2 * 0.88));
          resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
          const c2OppPen = hasOther ? evalOpp3DPenForChain(c2) : 0;
          const c2F3Pen = evalPairIntraPen(c2, rig.chains[2], true);
          const afterC2 = evalThumbUnifiedScore(initX, initY, initZ);
          if (c2OppPen > 0.006 || c2F3Pen > 0.006 || afterC2.penSelf >= initEval.penSelf - 0.002) {
            this.tmpVecB.set(saveC2x, saveC2y, saveC2z);
            resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
          } else {
            initEval = afterC2;
          }
        }

        const totalThumbL = (c1.lengths[0] + c1.lengths[1] + c1.lengths[2]) * HAND_SCALE;
        const straightR = totalThumbL * 0.991;
        const highR = totalThumbL * 0.95;
        const lowR = Math.max(c1.minReachable * HAND_SCALE * 1.04, totalThumbL * 0.88);
        let bestX = c1.lastTipWorld.x;
        let bestY = c1.lastTipWorld.y;
        let bestZ = c1.lastTipWorld.z;
        let bestScore = initEval.score;

        const f2EdgeX = sign === 1
          ? Math.min(c2.lastTipWorld.x, c2.lastJ2World.x, c2.lastJ0World.x)
          : Math.max(c2.lastTipWorld.x, c2.lastJ2World.x, c2.lastJ0World.x);
        const oppHardX = otherThumb && !isTrueCrossing && !isInterlocking ? otherThumb.lastTipWorld.x + sign * 0.035 : NaN;
        const f5x = rig.chains[4].lastTipWorld.x;
        const candXs: number[] = [];
        const addCandX = (x: number) => {
          if (!Number.isFinite(x)) return;
          let cx = THREE.MathUtils.clamp(
            x,
            rig.palmCenter.x - WHITE_KEY_PITCH * 4.45,
            rig.palmCenter.x + WHITE_KEY_PITCH * 4.45,
          );
          cx = THREE.MathUtils.clamp(cx, f5x - WHITE_KEY_PITCH * 8.42, f5x + WHITE_KEY_PITCH * 8.42);
          for (let q = 0; q < candXs.length; q++) {
            if (Math.abs(candXs[q] - cx) < 0.022) return;
          }
          candXs.push(cx);
        };
        // Always include wider natural thumb-side offsets first before tight corridors so idle f1 never crowds f2 or crosses f2.j2
        const latOffsets = [0.22, 0.36, 0.50, 0.64, 0.78, 0.14, 0.08, 0.04, 0.01];
        for (let xi = 0; xi < latOffsets.length; xi++) {
          const rawX = f2EdgeX - sign * latOffsets[xi];
          addCandX(rawX);
        }
        addCandX(c1.lastJ0World.x - sign * 0.08);
        addCandX(c1.lastJ0World.x);
        // Also include opposite-hand-safe candidates when non-interlocking so both Lf1.x < Rf1.x and f1-f2 clearance are explored
        if (Number.isFinite(oppHardX)) {
          addCandX(oppHardX);
          const oppSafeMid = sign === 1 ? Math.min(f2EdgeX - 0.02, Math.max(f2EdgeX - 0.22, oppHardX)) : Math.max(f2EdgeX + 0.02, Math.min(f2EdgeX + 0.22, oppHardX));
          addCandX(oppSafeMid);
        }
        if (otherActive && !isTrueCrossing && !isInterlocking) {
          let nearestActX = NaN;
          let minD = Infinity;
          for (let q = 0; q < 5; q++) {
            const oc = otherRig!.chains[q];
            if (!oc.isActive) continue;
            const d = c1.lastTipWorld.distanceTo(oc.lastTipWorld);
            if (d < minD) { minD = d; nearestActX = oc.lastTipWorld.x; }
          }
          if (Number.isFinite(nearestActX)) {
            const actSafeX = nearestActX + sign * 0.34;
            const boundedActX = !rig.hasCrossover
              ? (sign === 1 ? Math.min(actSafeX, f2EdgeX - 0.03) : Math.max(actSafeX, f2EdgeX + 0.03))
              : actSafeX;
            addCandX(boundedActX);
          }
        }

        const straightHighY = c1.lastJ0World.y + straightR * 0.695;
        const levelBlackClearY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.14;
        const midClearY = WHITE_KEY_TOP_Y + 0.31;
        const highY1 = Math.max(c2.lastJ0World.y + 0.34, c2.lastJ1World.y + 0.28, c1.lastJ0World.y + 0.44);
        const highY2 = Math.max(c2.lastJ0World.y + 0.22, c1.lastJ0World.y + 0.26);
        // Always evaluate natural hand-level & retracted-pocket poses BEFORE high-arch fallbacks
        // so close hands never launch idle thumbs straight up into the air when a tucked pocket is clean.
        const poses: Array<{ y: number; r: number; pocket: boolean }> = skipOverheadThumb
          ? [
              { y: WHITE_KEY_TOP_Y + 0.175, r: lowR, pocket: true },
              { y: WHITE_KEY_TOP_Y + 0.165, r: lowR, pocket: false },
              { y: WHITE_KEY_TOP_Y + 0.165, r: highR, pocket: false },
              { y: midClearY, r: lowR, pocket: true },
              { y: midClearY, r: highR, pocket: false },
              { y: levelBlackClearY, r: lowR, pocket: false },
              { y: WHITE_KEY_TOP_Y + 0.165, r: straightR, pocket: false },
              { y: levelBlackClearY, r: straightR, pocket: false },
              { y: highY2, r: highR, pocket: false },
              { y: highY1, r: highR, pocket: false },
              { y: straightHighY, r: straightR, pocket: false },
            ]
          : [
              { y: WHITE_KEY_TOP_Y + 0.175, r: lowR, pocket: true },
              { y: WHITE_KEY_TOP_Y + 0.165, r: lowR, pocket: false },
              { y: WHITE_KEY_TOP_Y + 0.165, r: highR, pocket: false },
              { y: midClearY, r: lowR, pocket: true },
              { y: midClearY, r: highR, pocket: false },
              { y: levelBlackClearY, r: lowR, pocket: false },
              { y: WHITE_KEY_TOP_Y + 0.165, r: straightR, pocket: false },
              { y: levelBlackClearY, r: straightR, pocket: false },
              { y: highY2, r: highR, pocket: false },
              { y: highY1, r: highR, pocket: false },
              { y: straightHighY, r: straightR, pocket: false },
            ];

        let foundClean = false;
        for (let pi = 0; pi < poses.length && !foundClean; pi++) {
          const p = poses[pi];
          for (let xi = 0; xi < candXs.length; xi++) {
            const cx = candXs[xi];
            let cy = p.y;
            let cz: number;
            if (p.pocket) {
              const minPocketZ = Math.max(KEY_FRONT_Z + 0.06, c2.lastJ0World.z + 0.16, c2.lastTipWorld.z + 0.445);
              cz = Math.min(
                c1.lastJ0World.z - 0.26,
                Math.min(KEY_FRONT_Z + 0.15, minPocketZ),
              );
            } else {
              const dy = THREE.MathUtils.clamp(cy - c1.lastJ0World.y, -p.r * 0.55, p.r * 0.705);
              cy = c1.lastJ0World.y + dy;
              const dx = cx - c1.lastJ0World.x;
              const rz = Math.sqrt(Math.max(0.0025, p.r * p.r - dy * dy - dx * dx));
              cz = Math.min(KEY_FRONT_Z + 0.04, c1.lastJ0World.z - rz);
            }
            this.tmpVecB.set(cx, cy, cz);
            resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            const ev = evalThumbUnifiedScore(initX, initY, initZ);
            if (ev.score < bestScore - 1e-4) {
              bestScore = ev.score;
              bestX = c1.lastTipWorld.x;
              bestY = c1.lastTipWorld.y;
              bestZ = c1.lastTipWorld.z;
              if (ev.clean) {
                foundClean = true;
                break;
              }
            }
          }
        }
        this.tmpVecB.set(bestX, bestY, bestZ);
        resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
      }
    }

    // Final invariant pass 3: eliminate any residual idle non-thumb (f2..f5) capsule self-intersection
    for (let i = 1; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        const cA = rig.chains[i];
        const cB = rig.chains[j];
        if (cA.isActive && cB.isActive) continue;
        const initPen = evalPairIntraPen(cA, cB, j === i + 1);
        if (initPen <= 0.0068) continue;
        const trySolveIdleMember = (target: FingerChain, anchor: FingerChain, dirOut: number): number => {
          const tIdx = target.finger - 1;
          const totalL = (target.lengths[0] + target.lengths[1] + target.lengths[2]) * HAND_SCALE;
          const extR = totalL * 0.88;
          const saveX = target.lastTipWorld.x, saveY = target.lastTipWorld.y, saveZ = target.lastTipWorld.z;
          const evalTargetScore = (): number => {
            let maxSelf = 0;
            for (let q = 0; q < 5; q++) {
              if (q === tIdx) continue;
              const a = q < tIdx ? rig.chains[q] : target;
              const b = q < tIdx ? target : rig.chains[q];
              const p = evalPairIntraPen(a, b, Math.abs(q - tIdx) === 1);
              if (p > maxSelf) maxSelf = p;
            }
            let ordInv = 0;
            if (tIdx > 1) {
              const pCh = rig.chains[tIdx - 1];
              const mg = Math.min(
                (target.lastTipWorld.x - pCh.lastTipWorld.x) * sign,
                (target.lastJ2World.x - pCh.lastJ2World.x) * sign,
                (target.lastJ1World.x - pCh.lastJ1World.x) * sign,
              );
              if (mg < 0) ordInv += -mg;
            }
            if (tIdx < 4) {
              const nCh = rig.chains[tIdx + 1];
              const mg = Math.min(
                (nCh.lastTipWorld.x - target.lastTipWorld.x) * sign,
                (nCh.lastJ2World.x - target.lastJ2World.x) * sign,
                (nCh.lastJ1World.x - target.lastJ1World.x) * sign,
              );
              if (mg < 0) ordInv += -mg;
            }
            const opp3d = otherRig && !otherRig.lastMuted ? evalOpp3DPenForChain(target) : 0;
            return Math.max(0, maxSelf - 0.0055) * 200 + ordInv * 180 + Math.max(0, opp3d - 0.0055) * 200;
          };
          let bestS = evalTargetScore();
          let bestTx = saveX, bestTy = saveY, bestTz = saveZ;
          const cands: Array<[number, number, number]> = [
            [saveX + dirOut * 0.14, Math.max(saveY + 0.24, anchor.lastTipWorld.y + 0.30, target.lastJ0World.y + 0.28), target.lastJ0World.z - extR * 0.82],
            [saveX + dirOut * 0.24, Math.max(saveY + 0.18, anchor.lastTipWorld.y + 0.26), target.lastJ0World.z - extR * 0.86],
            [saveX + dirOut * 0.14, Math.max(saveY, WHITE_KEY_TOP_Y + 0.44), target.lastJ0World.z - extR * 0.86],
            [saveX + dirOut * 0.08, Math.max(anchor.lastTipWorld.y + 0.36, target.lastJ0World.y + 0.38), target.lastJ0World.z - extR * 0.74],
            [saveX + dirOut * 0.18, WHITE_KEY_TOP_Y + 0.20, Math.min(KEY_FRONT_Z - 0.02, target.lastJ0World.z - extR * 0.88)],
          ];
          for (let ci = 0; ci < cands.length; ci++) {
            const [cx, cy, cz] = cands[ci];
            this.tmpVecB.set(cx, cy, cz);
            resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger] - 0.02);
            const sc = evalTargetScore();
            if (sc < bestS - 1e-4) {
              bestS = sc;
              bestTx = target.lastTipWorld.x;
              bestTy = target.lastTipWorld.y;
              bestTz = target.lastTipWorld.z;
              if (bestS <= 0.05) break;
            }
          }
          this.tmpVecB.set(bestTx, bestTy, bestTz);
          resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger] - 0.02);
          return bestS;
        };
        const firstTarget = !cB.isActive ? cB : cA;
        const firstAnchor = firstTarget === cB ? cA : cB;
        const firstDir = firstTarget === cB ? sign : -sign;
        const afterFirst = trySolveIdleMember(firstTarget, firstAnchor, firstDir);
        if (afterFirst > 0.05 && !cA.isActive && !cB.isActive) {
          trySolveIdleMember(cA, cB, -sign);
        }
      }
    }

    // Final invariant pass 4: enforce strict non-thumb order (f2..f5 tip, j2, AND j1 >= 0.004)
    for (let f = 2; f <= 4; f++) {
      const cA = rig.chains[f - 1];
      const cB = rig.chains[f];
      if (cA.isActive && cB.isActive) continue;
      for (let step = 0; step < 3; step++) {
        const minGap = Math.min(
          (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign,
          (cB.lastJ2World.x - cA.lastJ2World.x) * sign,
          (cB.lastJ1World.x - cA.lastJ1World.x) * sign,
        );
        if (minGap >= 0.004) break;
        const push = (0.045 - minGap) * 1.65;
        const target = !cB.isActive ? cB : cA;
        const dirOut = target === cB ? sign : -sign;
        this.tmpVecB.copy(target.lastTipWorld);
        this.tmpVecB.x += dirOut * push;
        if (step >= 1) {
          this.tmpVecB.y = Math.max(this.tmpVecB.y, target.lastJ0World.y + 0.24);
        }
        resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger]);
      }
    }

    // Final invariant pass 5: clear marginal adjacent non-thumb lateral crowding (dx < 0.575k when coplanar & close in Z)
    for (let f = 2; f <= 4; f++) {
      const cA = rig.chains[f - 1];
      const cB = rig.chains[f];
      if (cA.isActive && cB.isActive) continue;
      const dx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
      const dy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
      const dz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
      if (dy >= 0.225 || dz >= 0.345 || dx >= WHITE_KEY_PITCH * 0.575) continue;
      const need = WHITE_KEY_PITCH * 0.59 - dx;
      const tryNudgeIdle = (ch: FingerChain, dxShift: number, dyLift: number): boolean => {
        const svX = ch.lastTipWorld.x, svY = ch.lastTipWorld.y, svZ = ch.lastTipWorld.z;
        const preOpp = otherRig && !otherRig.lastMuted ? evalOpp3DPenForChain(ch) : 0;
        let preSelf = 0;
        for (let k = 0; k < 5; k++) {
          if (k === ch.finger - 1) continue;
          const p = evalPairIntraPen(ch, rig.chains[k], Math.abs(k - (ch.finger - 1)) === 1);
          if (p > preSelf) preSelf = p;
        }
        const targetX = svX + dxShift;
        const targetY = svY + dyLift;
        let targetZ = svZ;
        if (dyLift > 0.05) {
          const totalL = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
          const rLift = totalL * 0.88;
          const dyJ = THREE.MathUtils.clamp(targetY - ch.lastJ0World.y, -rLift * 0.55, rLift * 0.68);
          const dxJ = targetX - ch.lastJ0World.x;
          const dzJ = Math.sqrt(Math.max(0.04, rLift * rLift - dyJ * dyJ - dxJ * dxJ));
          targetZ = Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - dzJ);
        }
        this.tmpVecB.set(targetX, targetY, targetZ);
        if (ch.finger === 5) {
          const f1x = rig.chains[0].lastTipWorld.x;
          this.tmpVecB.x = THREE.MathUtils.clamp(this.tmpVecB.x, f1x - WHITE_KEY_PITCH * 8.40, f1x + WHITE_KEY_PITCH * 8.40);
        }
        if (Number.isFinite(oppBoundX)) {
          const overOpp = (this.tmpVecB.x - oppBoundX) * (-sign);
          if (overOpp > 0) this.tmpVecB.x = oppBoundX;
        }
        resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02);
        const postOpp = otherRig && !otherRig.lastMuted ? evalOpp3DPenForChain(ch) : 0;
        let postSelf = 0;
        for (let k = 0; k < 5; k++) {
          if (k === ch.finger - 1) continue;
          const p = evalPairIntraPen(ch, rig.chains[k], Math.abs(k - (ch.finger - 1)) === 1);
          if (p > postSelf) postSelf = p;
        }
        let ordBad = false;
        const tIdx = ch.finger - 1;
        if (tIdx > 1) {
          const pCh = rig.chains[tIdx - 1];
          if (Math.min((ch.lastTipWorld.x - pCh.lastTipWorld.x) * sign, (ch.lastJ2World.x - pCh.lastJ2World.x) * sign, (ch.lastJ1World.x - pCh.lastJ1World.x) * sign) < 0.002) ordBad = true;
        }
        if (tIdx < 4) {
          const nCh = rig.chains[tIdx + 1];
          if (Math.min((nCh.lastTipWorld.x - ch.lastTipWorld.x) * sign, (nCh.lastJ2World.x - ch.lastJ2World.x) * sign, (nCh.lastJ1World.x - ch.lastJ1World.x) * sign) < 0.002) ordBad = true;
        }
        const ok = !ordBad && postSelf <= Math.max(0.006, preSelf + 0.001) && postOpp <= Math.max(0.006, preOpp + 0.001);
        if (!ok) {
          this.tmpVecB.set(svX, svY, svZ);
          resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02);
        }
        return ok;
      };
      if (!cA.isActive && !cB.isActive) {
        tryNudgeIdle(cA, -sign * need * 0.55, 0);
        tryNudgeIdle(cB, sign * need * 0.55, 0);
        const remDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
        if (remDx < WHITE_KEY_PITCH * 0.57) {
          tryNudgeIdle(cB, sign * (WHITE_KEY_PITCH * 0.59 - remDx), 0.25);
        }
      } else if (!cB.isActive) {
        if (!tryNudgeIdle(cB, sign * need, 0) || Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x) < WHITE_KEY_PITCH * 0.57) {
          tryNudgeIdle(cB, sign * need * 0.5, Math.max(0, cA.lastTipWorld.y + 0.25 - cB.lastTipWorld.y));
        }
      } else if (!cA.isActive) {
        if (!tryNudgeIdle(cA, -sign * need, 0) || Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x) < WHITE_KEY_PITCH * 0.57) {
          tryNudgeIdle(cA, -sign * need * 0.5, Math.max(0, cB.lastTipWorld.y + 0.25 - cA.lastTipWorld.y));
        }
      }
    }
  }

  private solveHandRigBase(
    rig: HandRig,
    otherRig: HandRig | null,
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    _isMutedByPractice: boolean,
    keySignature?: KeySignature,
  ): boolean {
    const upcoming = rig.poses[rig.poseIndex + 1];
    const hasActive = rig.hasActive;
    const traj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    const songChanged = rig.hand === 'left' ? this.leftSongChanged : this.rightSongChanged;
    const beatJump = rig.hand === 'left' ? this.leftBeatJump : this.rightBeatJump;
    const badgeMode = rig.badgeMode;
    const keySigStr = rig.keySigStr;
    const isPaused = !snapshot.isPlaying;
    const PAUSE_TAU = 0.012;
    const PAUSE_SNAP = 1e-4;

    const secondsToAttack = upcoming
      ? Math.max(0, upcoming.beat - snapshot.currentBeat) * 60 / Math.max(20, snapshot.effectiveBpm)
      : Infinity;

    let spreadX = rig.currentPalmSpreadX;
    let scaleX = HAND_SCALE * spreadX;
    let invScaleX = 1 / scaleX;

    this.refineActivePalmForSplayCones(rig);

    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    const rawPalmLift = this.enforcePalmUndersideClearance(
      rig,
      this.tmpPalmQuat,
      rig.palmCenter,
      spreadX,
      PALM_CLEARANCE_MARGIN * 0.65,
    );
    if (rawPalmLift > 0) {
      rig.palmCenter.y += rawPalmLift;
    }
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
    rig.palmGroup.position.copy(rig.palmCenter);
    rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
    rig.palmGroup.scale.set(spreadX, 1, 1);

    const rawWeight = Number.isFinite(rig.weightImpulse) ? rig.weightImpulse : 0;
    const rawTargetOpacity = _isMutedByPractice
      ? 0.0
      : hasActive || (!!upcoming && upcoming.beat - snapshot.currentBeat < 0.5)
        ? 0.95 + (settings.showDynamics ? rawWeight * 0.05 : 0.02)
        : 0.84 - rig.restFactor * 0.22;
    const targetOpacity = Number.isFinite(rawTargetOpacity) ? rawTargetOpacity : 0.85;
    if (!Number.isFinite(rig.currentOpacity)) rig.currentOpacity = targetOpacity;
    let opacitySettled = true;
    if (isPaused) {
      const opRate = 1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU);
      const nextOp = rig.currentOpacity + (targetOpacity - rig.currentOpacity) * opRate;
      if (Math.abs(targetOpacity - nextOp) < PAUSE_SNAP) {
        rig.currentOpacity = targetOpacity;
      } else {
        rig.currentOpacity = nextOp;
        opacitySettled = false;
      }
    } else {
      rig.currentOpacity += (targetOpacity - rig.currentOpacity) * (1 - Math.exp(-Math.max(0, dt) / 0.14));
    }

    if (rig.uniforms && rig.glassMat) {
      const nextOpacity = Math.max(0, Math.min(1.0, rig.currentOpacity));
      if (Math.abs(rig.uniforms.uOpacity.value - nextOpacity) > 1e-4) {
        rig.uniforms.uOpacity.value = nextOpacity;
      }
      const nextRimBoost = settings.showDynamics
        ? rig.weightImpulse
        : hasActive
          ? 0.45
          : 0.0;
      if (Math.abs(rig.uniforms.uRimBoost.value - nextRimBoost) > 1e-4) {
        rig.uniforms.uRimBoost.value = nextRimBoost;
      }
      const nextEmissive = hasActive
        ? 0.22 + (settings.showDynamics ? rig.weightImpulse * 0.16 : 0.08)
        : 0.16 - rig.restFactor * 0.04;
      if (Math.abs(rig.glassMat.emissiveIntensity - nextEmissive) > 1e-4) {
        rig.glassMat.emissiveIntensity = nextEmissive;
      }
    }

    const showHandMesh = settings.showHands && rig.currentOpacity > 0.015;
    rig.palmGroup.visible = showHandMesh;
    rig.root.visible = !_isMutedByPractice && (showHandMesh || badgeMode !== 'none');

    if (!rig.root.visible) {
      this.clearRigOverlays(rig);
      rig.lastSettled = isPaused && opacitySettled && (traj?.settled ?? true);
      return false;
    }

    let converged = isPaused && rig.loaded && opacitySettled && (traj?.settled ?? true);

    if (!showHandMesh || !rig.loaded) {
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        rig.auraVisible[idx] = 0;
        rig.auraOpacity[idx] = 0;
        const activeNote = rig.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getCachedKeySpec(activeNote.midi);
          bx = this.tmpTipWorld.x;
          by = this.tmpTipWorld.y + 0.36;
          bz = (spec.isBlack ? this.tmpTipWorld.z : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f]) - 0.02;
        }
        if (
          this.updateFingerBadge(
            rig,
            idx,
            activeNote,
            f,
            badgeMode,
            snapshot.isPlaying,
            dt,
            bx,
            by,
            bz,
            keySignature,
            keySigStr,
          )
        ) {
          converged = false;
        }
      }
      rig.lastSettled = rig.loaded ? converged : false;
      return false;
    }

    const tipRatePaused = 1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU);
    const glowRate = 1 - Math.exp(-Math.max(0, dt) / (isPaused ? PAUSE_TAU : 0.06));
    const snapTipsImmediate = songChanged || (snapshot.isPlaying && beatJump);

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const activeNote = rig.activeByFinger[f];
      const upcomingNote = rig.upcomingByFinger[f];
      const restCurve = idleFingerCurve(f, rig.activeNotes);
      const j0Aligned = chain.restPosAligned[0];

      chain.targetTipLocal.set(
        j0Aligned.x + restCurve.dx * rig.sign * -1,
        j0Aligned.y + restCurve.dy + rig.restFactor * 0.008,
        j0Aligned.z + restCurve.dz,
      );

      let desiredPhi = restCurve.phiDeg;
      if (!activeNote && !chain.isThumb) {
        // Normalize idle non-thumb C-arch reach to each chain's exact bone length (keeps left/right f2 symmetric)
        // and apply gentle biomechanical neighbor depth coupling when adjacent fingers curl on white keys.
        const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
        const upFade = upcomingNote ? THREE.MathUtils.smoothstep(secondsToAttack, 0.02, 0.18) : 1;
        let targetRatio = f === 5 ? 0.868 : 0.860;
        if (rig.hasActive && upFade > 0) {
          let minWhiteDist = 99;
          let minBlackDist = 99;
          for (let g = 1; g <= 5; g++) {
            const actG = rig.activeByFinger[g];
            if (!actG) continue;
            const dG = Math.abs(g - f);
            if (getCachedKeySpec(actG.midi).isBlack) {
              if (dG < minBlackDist) minBlackDist = dG;
            } else if (dG < minWhiteDist) {
              minWhiteDist = dG;
            }
          }
          if (minWhiteDist <= 3 && minBlackDist > 1) {
            const coupleW = (minWhiteDist === 1 ? 1.0 : minWhiteDist === 2 ? 0.82 : 0.48) * upFade;
            targetRatio -= 0.014 * coupleW;
            chain.targetTipLocal.y -= 0.002 * coupleW;
            desiredPhi += 4 * coupleW;
          } else if (f >= 2 && f <= 4 && rig.activeByFinger[f - 1] && rig.activeByFinger[f + 1]) {
            targetRatio -= 0.010 * upFade;
            desiredPhi += 3 * upFade;
          }
        }
        const dxN = chain.targetTipLocal.x - j0Aligned.x;
        const dyN = chain.targetTipLocal.y - j0Aligned.y;
        const targetDist = totalL * targetRatio;
        const remZSq = targetDist * targetDist - dxN * dxN - dyN * dyN;
        if (remZSq > 0.00048) {
          chain.targetTipLocal.z = j0Aligned.z - Math.sqrt(remZSq);
        }
      }
      if (f <= 2 && !activeNote && rig.hasActive && otherRig?.hasActive && !otherRig.lastMuted) {
        const upFade = upcomingNote ? THREE.MathUtils.smoothstep(secondsToAttack, 0, 0.12) : 1;
        const oppCrossing =
          rig.sign === -1
            ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
            : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X;
        if (f === 1 && !oppCrossing && upFade > 0) {
          // Deterministic, frame-rate-invariant close-hands idle thumb retraction away from
          // opposite-hand active keys (uses current-frame key specs so L/R order never biases).
          let oppInnerX = rig.sign === 1 ? -Infinity : Infinity;
          for (let oi = 0; oi < otherRig.activeNotes.length; oi++) {
            const kx = getCachedKeySpec(otherRig.activeNotes[oi].midi).x;
            if (rig.sign === 1 ? kx > oppInnerX : kx < oppInnerX) oppInnerX = kx;
          }
          if (Number.isFinite(oppInnerX)) {
            this.tmpClearWorld
              .set(
                chain.targetTipLocal.x * scaleX,
                chain.targetTipLocal.y * HAND_SCALE,
                chain.targetTipLocal.z * HAND_SCALE,
              )
              .applyQuaternion(this.tmpPalmQuat)
              .add(rig.palmCenter);
            const signedGap = (this.tmpClearWorld.x - oppInnerX) * rig.sign;
            const prox =
              THREE.MathUtils.smoothstep(WHITE_KEY_PITCH * 1.65 - signedGap, 0, WHITE_KEY_PITCH * 1.15) *
              upFade;
            if (prox > 0) {
              let retractWorldX = this.tmpClearWorld.x + rig.sign * prox * (WHITE_KEY_PITCH * 0.78);
              const actF2 = rig.activeByFinger[2];
              if (actF2 && !rig.hasCrossover) {
                const f2KeyX = getCachedKeySpec(actF2.midi).x;
                const thumbLimX = f2KeyX - rig.sign * (WHITE_KEY_PITCH * 0.69);
                retractWorldX =
                  rig.sign === 1
                    ? Math.min(retractWorldX, thumbLimX)
                    : Math.max(retractWorldX, thumbLimX);
              }
              const deltaWorldX = retractWorldX - this.tmpClearWorld.x;
              if (deltaWorldX * rig.sign > 0) {
                chain.targetTipLocal.x += deltaWorldX * invScaleX;
              }
              chain.targetTipLocal.y += prox * 0.002;
              chain.targetTipLocal.z += prox * 0.012;
              desiredPhi += prox * 8;
            }
          }
        } else {
          const gap = (rig.targetPalmX - otherRig.targetPalmX) * rig.sign;
          const tight = THREE.MathUtils.smoothstep(MIN_PALM_SEPARATION_X - gap, 0, WHITE_KEY_PITCH * 3.6);
          const tuck = tight * (f === 1 ? 0.6 : 0.25) * upFade;
          chain.targetTipLocal.x += rig.sign * tuck * 0.008;
          chain.targetTipLocal.y += tuck * 0.006;
          chain.targetTipLocal.z += tuck * 0.009;
          desiredPhi += tuck * 8;
        }
      }
      const prepIdleCeiling =
        !activeNote && upcomingNote && settings.showDynamics && secondsToAttack <= 0.28
          ? THREE.MathUtils.lerp(0.025, IDLE_HOVER_MARGIN, mapDynamicIntensity(upcomingNote.velocity))
          : IDLE_HOVER_MARGIN;
      const prepMinMargin =
        !activeNote && upcomingNote
          ? getCachedKeySpec(upcomingNote.midi).isBlack
            ? 0.018
            : 0.012
          : IDLE_HOVER_MARGIN;
      const idleHoverMargin =
        !activeNote && upcomingNote
          ? THREE.MathUtils.lerp(prepMinMargin, prepIdleCeiling, THREE.MathUtils.smoothstep(secondsToAttack, 0.0, 0.12))
          : IDLE_HOVER_MARGIN;
      this.tmpIdleMargins[i] = idleHoverMargin;
      chain.isReattacking = false;

      if (activeNote) {
        keyboard.getKeyStrikePoint(activeNote.midi, this.tmpVecB);
        const spec = getCachedKeySpec(activeNote.midi);
        let semitonePushX = 0;
        let semitoneWhiteApron = false;
        let semitoneBlackDeep = false;
        let whiteAdjZShift = 0;
        for (let adjDir = -1; adjDir <= 1; adjDir += 2) {
          const adjF = f + adjDir;
          if (adjF < 1 || adjF > 5) continue;
          const adjNote = rig.activeByFinger[adjF];
          if (!adjNote) continue;
          const adjSpec = getCachedKeySpec(adjNote.midi);
          const dxAdj = spec.x - adjSpec.x;
          if (adjNote.midi === activeNote.midi) {
            const ordDir = f > adjF ? rig.sign : -rig.sign;
            semitonePushX += ordDir * 0.046;
            whiteAdjZShift += f > adjF ? -0.16 : 0.14;
          } else if (Math.abs(dxAdj) < 0.17 && spec.isBlack !== adjSpec.isBlack) {
            const dir = dxAdj >= 0 ? 1 : -1;
            if (!spec.isBlack) {
              semitonePushX += dir * (adjF === 1 ? 0.056 : 0.048);
              semitoneWhiteApron = true;
            } else {
              semitonePushX += dir * (f === 1 ? 0.046 : 0.032);
              semitoneBlackDeep = true;
            }
          } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= WHITE_KEY_PITCH + 0.025) {
            const dir = dxAdj >= 0 ? 1 : -1;
            semitonePushX += dir * 0.022;
            whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
          }
        }
        if (spec.isBlack) {
          this.tmpVecB.z = chain.isThumb
            ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
            : semitoneBlackDeep
              ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26
              : this.tmpVecB.z - 0.04;
        } else {
          this.tmpVecB.z = semitoneWhiteApron
            ? Math.max(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f], KEY_FRONT_Z - 0.08)
            : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, KEY_BACK_Z + 0.24, KEY_FRONT_Z - 0.05);
        }
        semitonePushX = THREE.MathUtils.clamp(semitonePushX, -WHITE_KEY_PITCH * 0.24, WHITE_KEY_PITCH * 0.24);
        this.tmpVecB.x += semitonePushX;
        chain.lastStrikeY = this.tmpVecB.y;
        this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f];
        chain.lastActiveMidi = activeNote.midi;
        chain.lastKeyX = spec.x;
        chain.lastKeyZ = this.tmpVecB.z;
        chain.lastIsBlack = spec.isBlack;

        chain.targetTipLocal
          .copy(this.tmpVecB)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        chain.targetTipLocal.x *= invScaleX;
        chain.targetTipLocal.y *= INV_HAND_SCALE;
        chain.targetTipLocal.z *= INV_HAND_SCALE;

        const delta = this.tmpVecA.subVectors(chain.targetTipLocal, j0Aligned);
        const [a, b, c] = chain.lengths;
        const totalL = a + b + c;
        const lateralSq = delta.x * delta.x + delta.y * delta.y;
        const maxReach = totalL * 0.985;
        const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
        const minComfortR = totalL * (chain.isThumb ? 0.82 : semitoneWhiteApron ? 0.68 : 0.72);
        const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
        const idealR = totalL * (chain.isThumb ? 0.88 : spec.isBlack ? 0.88 : 0.76);
        const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
        const currentDepth = -delta.z;
        let desiredDepth = currentDepth;
        if (currentDepth > maxDepth) {
          desiredDepth = maxDepth;
        } else if (currentDepth < minComfortDepth) {
          desiredDepth = Math.min(maxDepth, spec.isBlack || chain.isThumb ? idealDepth : minComfortDepth);
        }
        const keyFrontLimit = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
        const thumbWhiteBackLim = BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055;
        const apronMinZ = semitoneWhiteApron ? WHITE_APRON_MIN_Z + 0.14 : WHITE_APRON_MIN_Z;
        let keyBackLimit = spec.isBlack ? KEY_BACK_Z + 0.125 : chain.isThumb ? thumbWhiteBackLim : apronMinZ;
        if (!spec.isBlack && !chain.isThumb) {
          const apronShift = apronMinZ - chain.lastKeyZ;
          const depthAtApron = currentDepth - apronShift * INV_HAND_SCALE;
          if (depthAtApron < minComfortDepth) {
            keyBackLimit = KEY_BACK_Z + 0.24;
          }
        }
        const rawShift = (currentDepth - desiredDepth) * HAND_SCALE;
        const shift = THREE.MathUtils.clamp(
          rawShift,
          keyBackLimit - chain.lastKeyZ,
          keyFrontLimit - chain.lastKeyZ,
        );
        if (Math.abs(shift) > 1e-6) {
          this.tmpVecA.set(0, 0, shift * INV_HAND_SCALE).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpVecA.x /= spreadX;
          chain.targetTipLocal.add(this.tmpVecA);
          chain.lastKeyZ += shift;
        }
        if (!spec.isBlack) {
          const rawSlot = getWhiteKeySlotOffsetX(activeNote.midi, chain.lastKeyZ);
          const maxOff = whiteKeyOffsetLimit(chain.isThumb, rig.activeNotes);
          const totalOff = THREE.MathUtils.clamp(semitonePushX + rawSlot, -maxOff, maxOff);
          const extraOff = totalOff - semitonePushX;
          if (Math.abs(extraOff) > 1e-5) {
            this.tmpVecA.set(extraOff * INV_HAND_SCALE, 0, 0).applyQuaternion(this.tmpInvPalmQuat);
            this.tmpVecA.x /= spreadX;
            chain.targetTipLocal.add(this.tmpVecA);
          }
        }
        chain.isActive = true;
        chain.targetVelocity = settings.showDynamics
          ? normalizeVelocity(activeNote.velocity)
          : 0.72;
        chain.targetGlow = 0.55 + chain.targetVelocity * 0.65;
        desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 32 : 38;
      } else {
        chain.lastActiveMidi = null;
        chain.isActive = false;
        chain.targetGlow = 0;
        const currPose = rig.poses[rig.poseIndex];
        const prevReattack =
          upcomingNote && upcoming && currPose
            ? currPose.notes.find(
                (n) => n.midi === upcomingNote.midi && n.id !== upcomingNote.id && n.release < upcoming.beat - 1e-6,
              )
            : undefined;
        if (prevReattack && upcomingNote && upcoming && snapshot.currentBeat >= prevReattack.release - 1e-6) {
          chain.isReattacking = true;
          const span = Math.max(1e-4, upcoming.beat - prevReattack.release);
          const phase = THREE.MathUtils.clamp((snapshot.currentBeat - prevReattack.release) / span, 0, 1);
          const sinPi = Math.sin(Math.PI * phase);
          const reattackLift =
            traj && traj.reattackLiftY > 0
              ? traj.reattackLiftY
              : (settings.showDynamics
                  ? THREE.MathUtils.lerp(0.08, 0.22, mapDynamicIntensity(upcomingNote.velocity))
                  : 0.15) *
                sinPi *
                sinPi;
          keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
          const spec = getCachedKeySpec(upcomingNote.midi);
          if (!spec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
          this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f] + reattackLift;
          chain.targetTipLocal
            .copy(this.tmpVecB)
            .sub(rig.palmCenter)
            .applyQuaternion(this.tmpInvPalmQuat);
          chain.targetTipLocal.x *= invScaleX;
          chain.targetTipLocal.y *= INV_HAND_SCALE;
          chain.targetTipLocal.z *= INV_HAND_SCALE;
          desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 32 : 38;
          chain.targetGlow = 0.22 * (1 - sinPi * 0.5);
        } else if (upcomingNote && upcoming) {
          const prepare = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.24);
          if (prepare > 0) {
            keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
            const spec = getCachedKeySpec(upcomingNote.midi);
            if (!spec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
            let prepWorldX = rig.palmCenter.x + (spec.x - upcoming.x) * (spreadX / upcoming.spread);
            if (f === 1) {
              const maxThumbOff = WHITE_KEY_PITCH * 3.5;
              prepWorldX = THREE.MathUtils.clamp(prepWorldX, rig.palmCenter.x - maxThumbOff, rig.palmCenter.x + maxThumbOff);
            }
            if (otherRig && !otherRig.lastMuted) {
              const oppCrossing =
                rig.hasActive &&
                otherRig.hasActive &&
                (rig.sign === -1
                  ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
                  : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X);
              if (!oppCrossing) {
                let oppLim = rig.sign === -1 ? Infinity : -Infinity;
                if (otherRig.hasActive) {
                  for (const on of otherRig.activeNotes) {
                    const kx = getCachedKeySpec(on.midi).x;
                    oppLim = rig.sign === -1 ? Math.min(oppLim, kx - 0.42) : Math.max(oppLim, kx + 0.42);
                  }
                }
                const oppEdge = otherRig.smoothPalmCenter.x + rig.sign * 0.72 * otherRig.smoothPalmSpreadX;
                oppLim = rig.sign === -1 ? Math.min(oppLim, oppEdge) : Math.max(oppLim, oppEdge);
                prepWorldX = rig.sign === -1 ? Math.min(prepWorldX, oppLim) : Math.max(prepWorldX, oppLim);
              }
            }
            for (let g = 1; g <= 5; g++) {
              if (g === f) continue;
              const actG = rig.activeByFinger[g];
              const upG = !actG && secondsToAttack <= 0.25 ? rig.upcomingByFinger[g] : null;
              const guardG = actG ?? upG;
              if (!guardG) continue;
              if (rig.hasCrossover && (f === 1 || g === 1)) continue;
              const actX = getCachedKeySpec(guardG.midi).x;
              if (g < f) {
                const minAllowed = actX + rig.sign * MIN_ADJ_TIP_GAP_X;
                prepWorldX = rig.sign === 1 ? Math.max(prepWorldX, minAllowed) : Math.min(prepWorldX, minAllowed);
              } else {
                const maxAllowed = actX - rig.sign * MIN_ADJ_TIP_GAP_X;
                prepWorldX = rig.sign === 1 ? Math.min(prepWorldX, maxAllowed) : Math.max(prepWorldX, maxAllowed);
              }
            }
            this.tmpVecB.x = prepWorldX - rig.palmCenter.x;
            const dynInt = settings.showDynamics ? mapDynamicIntensity(upcomingNote.velocity) : 0.5;
            const hoverCap = settings.showDynamics
              ? THREE.MathUtils.lerp(0.025, 0.34, dynInt)
              : 0.110;
            const prepHoverY = settings.showDynamics
              ? hoverCap * Math.min(1, secondsToAttack / THREE.MathUtils.lerp(0.09, 0.024, dynInt))
              : Math.min(0.11, secondsToAttack * 0.85);
            const dynBaseLift = settings.showDynamics && dynInt > 0.6 ? (dynInt - 0.5) * 0.42 * Math.min(1, secondsToAttack / 0.022) : 0;
            this.tmpVecB.y += FINGER_TIP_SKIN_RADIUS[f] + 0.006 + prepHoverY + dynBaseLift - rig.palmCenter.y;
            this.tmpVecB.z -= rig.palmCenter.z;
            this.tmpVecB.applyQuaternion(this.tmpInvPalmQuat).multiplyScalar(INV_HAND_SCALE);
            this.tmpVecB.x /= spreadX;
            const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
            this.tmpVecA.subVectors(this.tmpVecB, j0Aligned);
            const prepDist = this.tmpVecA.length();
            if (prepDist > 1e-4) {
              const maxPrepRatio = chain.isThumb ? 0.94 : spec.isBlack ? 0.895 : 0.880;
              const clampedD = THREE.MathUtils.clamp(prepDist, totalL * 0.78, totalL * maxPrepRatio);
              this.tmpVecA.multiplyScalar(clampedD / prepDist);
              this.tmpVecB.copy(j0Aligned).add(this.tmpVecA);
            }
            chain.targetTipLocal.lerp(this.tmpVecB, prepare * 0.92);
            desiredPhi = THREE.MathUtils.lerp(desiredPhi, chain.isThumb ? 12 : spec.isBlack ? 34 : 44, prepare);
            chain.targetGlow = 0.14 * prepare;
          }
        }
        const prepFeatherScale =
          upcomingNote && !getCachedKeySpec(upcomingNote.midi).isBlack
            ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14)
            : 1;
        this.liftIdleTipLocalAboveKeys(rig, f, chain.targetTipLocal, scaleX, invScaleX, idleHoverMargin, prepFeatherScale, chain.isReattacking);
      }

      this.tmpDesiredPhis[i] = desiredPhi;
      if (chain.isActive || chain.isReattacking || snapTipsImmediate) {
        chain.currentTipLocal.copy(chain.targetTipLocal);
      } else if (isPaused) {
        chain.currentTipLocal.lerp(chain.targetTipLocal, tipRatePaused);
        if (chain.currentTipLocal.distanceTo(chain.targetTipLocal) < PAUSE_SNAP) {
          chain.currentTipLocal.copy(chain.targetTipLocal);
        } else {
          converged = false;
        }
      } else {
        // Exact analytical post-release blend (strictly 60Hz/165Hz frame-rate invariant):
        // smoothly lifts from the just-released key to targetTipLocal over 0.080s with zero dt-dependent lag.
        const secPerBeat = 60 / Math.max(20, snapshot.effectiveBpm || 120);
        let relNote: NoteEvent | null = null;
        let bestRelBeat = -Infinity;
        for (let pOff = 0; pOff <= 1; pOff++) {
          const pIdx = rig.poseIndex - pOff;
          if (pIdx < 0 || pIdx >= rig.poses.length) continue;
          const pNotes = rig.poses[pIdx].notes;
          for (let k = 0; k < pNotes.length; k++) {
            const pn = pNotes[k];
            if (pn.finger === f && pn.release <= snapshot.currentBeat + 1e-6 && pn.release > bestRelBeat) {
              bestRelBeat = pn.release;
              relNote = pn;
            }
          }
        }
        const RELEASE_BLEND_SEC = 0.080;
        const secSinceRelease = relNote ? Math.max(0, (snapshot.currentBeat - bestRelBeat) * secPerBeat) : Infinity;
        if (relNote && secSinceRelease < RELEASE_BLEND_SEC) {
          keyboard.getKeyStrikePoint(relNote.midi, this.tmpVecB);
          const relSpec = getCachedKeySpec(relNote.midi);
          if (!relSpec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
          const keyTopY = relSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y;
          this.tmpVecB.y = keyTopY + FINGER_TIP_SKIN_RADIUS[f] + idleHoverMargin;
          this.tmpVecA
            .copy(this.tmpVecB)
            .sub(rig.palmCenter)
            .applyQuaternion(this.tmpInvPalmQuat);
          this.tmpVecA.x *= invScaleX;
          this.tmpVecA.y *= INV_HAND_SCALE;
          this.tmpVecA.z *= INV_HAND_SCALE;
          const tRel = THREE.MathUtils.smoothstep(secSinceRelease, 0, RELEASE_BLEND_SEC);
          chain.currentTipLocal.lerpVectors(this.tmpVecA, chain.targetTipLocal, tRel);
        } else {
          chain.currentTipLocal.copy(chain.targetTipLocal);
        }
      }

      if (isPaused) {
        const nextGlow = chain.currentGlow + (chain.targetGlow - chain.currentGlow) * glowRate;
        if (Math.abs(chain.targetGlow - nextGlow) < PAUSE_SNAP) {
          chain.currentGlow = chain.targetGlow;
        } else {
          chain.currentGlow = nextGlow;
          converged = false;
        }
      } else {
        chain.currentGlow += (chain.targetGlow - chain.currentGlow) * glowRate;
      }

      if (chain.isActive) {
        this.solveFingerChain(rig, chain, chain.currentTipLocal, desiredPhi);
        this.cacheChainWorldJoints(rig, chain, scaleX);
        this.refineActiveWhiteKeyAlley(rig, chain, scaleX, invScaleX, desiredPhi);
      }
    }

    const savedMargins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const savedPhis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
    for (let i = 0; i < 5; i++) {
      savedMargins[i] = this.tmpIdleMargins[i];
      savedPhis[i] = this.tmpDesiredPhis[i];
    }

    this.resolveActiveActiveCapsuleHits(rig, scaleX, invScaleX, savedPhis);
    spreadX = rig.currentPalmSpreadX;
    scaleX = HAND_SCALE * spreadX;
    invScaleX = 1 / scaleX;

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      if (chain.isActive) continue;
      this.tmpSolvedTipLocal.copy(chain.currentTipLocal);
      if (chain.isThumb) {
        this.tmpClearWorld
          .set(this.tmpSolvedTipLocal.x * scaleX, this.tmpSolvedTipLocal.y * HAND_SCALE, this.tmpSolvedTipLocal.z * HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        const maxOff = WHITE_KEY_PITCH * 4.05;
        const clampedX = THREE.MathUtils.clamp(this.tmpClearWorld.x, rig.palmCenter.x - maxOff, rig.palmCenter.x + maxOff);
        if (Math.abs(clampedX - this.tmpClearWorld.x) > 1e-5) {
          this.tmpClearWorld.x = clampedX;
          this.tmpSolvedTipLocal.copy(this.tmpClearWorld).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        }
      }
      const upN = rig.upcomingByFinger[chain.finger];
      const prepFeather =
        upN && !getCachedKeySpec(upN.midi).isBlack
          ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14)
          : 1;
      this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, savedMargins[i], prepFeather, chain.isReattacking);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, savedPhis[i]);
      this.applyIdleFingerClearance(rig, chain, savedPhis[i], scaleX, invScaleX, savedMargins[i], undefined, prepFeather);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    }

    rig.lastSettled = converged;
    return true;
  }

  private finalizeHandRig(
    rig: HandRig,
    otherRig: HandRig | null,
    dt: number,
    snapshot: PlaybackSnapshot,
    keySignature?: KeySignature,
  ): void {
    let spreadX = rig.currentPalmSpreadX;
    let scaleX = HAND_SCALE * spreadX;
    let invScaleX = 1 / scaleX;
    const savedMargins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const savedPhis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
    const badgeMode = rig.badgeMode;
    const keySigStr = rig.keySigStr;
    let converged = rig.lastSettled;

    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();

    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, savedMargins, savedPhis);

    if (rig.hasActive) {
      const hasActiveDefect = (errLim: number): boolean => {
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (!ch.isActive || ch.lastActiveMidi === null) continue;
          const spec = getCachedKeySpec(ch.lastActiveMidi);
          const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
          if (
            tipBot - ch.lastStrikeY > 0.035 ||
            Math.abs(ch.lastTipWorld.x - spec.x) > WHITE_KEY_PITCH * errLim ||
            (spec.isBlack
              ? ch.lastTipWorld.z < KEY_BACK_Z + 0.085 || ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005
              : ch.lastTipWorld.z < KEY_BACK_Z + 0.145 ||
                ch.lastTipWorld.z > KEY_FRONT_Z - 0.03 ||
                checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, ch.finger) > 0.0115)
          ) {
            return true;
          }
        }
        return false;
      };
      if (hasActiveDefect(0.285)) {
        // Stateless deterministic repair: try lockX=true first, fall back to lockX=false if defect remains.
        // Avoids dt-dependent maxStepX branch divergence between 60Hz and 165Hz.
        this.reSolveRigForPalm(rig, otherRig ?? rig, 0, true);
        if (hasActiveDefect(0.288)) {
          this.reSolveRigForPalm(rig, otherRig ?? rig, 0, false);
        }
      }
    }

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const idx = f - 1;
      const activeNote = rig.activeByFinger[f];

      const auraVisible = chain.currentGlow > 0.025;
      rig.auraVisible[idx] = auraVisible ? 1 : 0;
      if (auraVisible) {
        const auraY = activeNote
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, chain.lastTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, chain.lastTipWorld.y - 0.05);
        rig.auraX[idx] = chain.lastTipWorld.x;
        rig.auraY[idx] = auraY;
        rig.auraZ[idx] = chain.lastTipWorld.z;
        rig.auraScale[idx] = 0.20 + chain.currentGlow * 0.30;
        rig.auraOpacity[idx] = Math.min(0.86, chain.currentGlow * 0.72);
        rig.overlaysCleared = false;
      } else {
        rig.auraOpacity[idx] = 0;
      }

      const badgeNote = chain.isActive ? activeNote : null;
      if (
        this.updateFingerBadge(
          rig,
          idx,
          badgeNote,
          f,
          badgeMode,
          snapshot.isPlaying,
          dt,
          chain.lastTipWorld.x,
          Math.max(chain.lastTipWorld.y + 0.34, chain.lastJ1World.y + 0.2),
          chain.lastTipWorld.z - 0.02,
          keySignature,
          keySigStr,
        )
      ) {
        converged = false;
      }
    }

    rig.lastSettled = converged;
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    const skeletons = new Set<THREE.Skeleton>();
    obj.traverse((child) => {
      const skinned = child as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh && skinned.skeleton) {
        skeletons.add(skinned.skeleton);
      }
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
    skeletons.forEach((s) => s.dispose());
  }

  private computeSettingsSig(settings: VisualizerSettings): number {
    const badgeMode = settings.noteBadgeMode;
    return (
      (settings.showHands ? 1 : 0) |
      (settings.showDynamics ? 2 : 0) |
      (badgeMode === 'none'
        ? 0
        : badgeMode === 'finger'
          ? 4
          : badgeMode === 'solfege'
            ? 8
            : badgeMode === 'note'
              ? 12
              : 16) |
      (settings.solfegeSystem === 'movable' ? 32 : 0)
    );
  }

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    keySignature?: KeySignature,
    preResolved?: { left: NoteEvent[]; right: NoteEvent[] },
  ): void {
    const needsGroup = settings.showHands || settings.noteBadgeMode !== 'none';
    this.group.visible = needsGroup;
    if (!needsGroup) return;

    const muteLeft = settings.handMode === 'right';
    const muteRight = settings.handMode === 'left';

    if (preResolved) {
      this.resolvedLeftNotes.length = 0;
      for (let i = 0; i < preResolved.left.length; i++) this.resolvedLeftNotes.push(preResolved.left[i]);
      this.resolvedRightNotes.length = 0;
      for (let i = 0; i < preResolved.right.length; i++) this.resolvedRightNotes.push(preResolved.right[i]);
    } else {
      resolvePhysicalTwoHandNotes(
        snapshot.activeNotes,
        this.resolvedLeftNotes,
        this.resolvedRightNotes,
      );
    }

    if (!this.trajectoryPlan) {
      this.trajectoryPlan = this.trajectoryPlanner.buildPlan(
        this.leftRig.poses,
        this.rightRig.poses,
        snapshot.effectiveBpm || 120,
        snapshot.totalBeats || 1,
        [],
      );
    }

    const stepDt = Math.max(0, dt);

    const runLeft = this.prepareHandRigTarget(
      this.leftRig,
      stepDt,
      snapshot,
      settings,
      keyboard,
      muteLeft,
      keySignature,
    );
    const runRight = this.prepareHandRigTarget(
      this.rightRig,
      stepDt,
      snapshot,
      settings,
      keyboard,
      muteRight,
      keySignature,
    );

    if (!runLeft && !runRight) {
      this.flushHandOverlays();
      return;
    }

    if (
      !snapshot.isPlaying &&
      !this.leftRig.inputsChanged &&
      !this.rightRig.inputsChanged &&
      (!runLeft || this.leftRig.lastSettled) &&
      (!runRight || this.rightRig.lastSettled)
    ) {
      // Restore solved palm pose so prepareHandRigTarget's raw traj write never wipes paused
      // two-hand separation or collision adjustments on settled frames.
      for (const rig of [this.leftRig, this.rightRig]) {
        if (rig.solvedValid) {
          rig.palmCenter.copy(rig.solvedTargetPalmPos);
          rig.smoothPalmCenter.copy(rig.solvedTargetPalmPos);
          rig.currentPitch = rig.solvedTargetPitch;
          rig.currentYaw = rig.solvedTargetYaw;
          rig.smoothYaw = rig.solvedTargetYaw;
          rig.currentRoll = rig.solvedTargetRoll;
          rig.currentPalmSpreadX = rig.solvedTargetSpreadX;
          rig.smoothPalmSpreadX = rig.solvedTargetSpreadX;
        }
      }
      this.flushHandOverlays();
      return;
    }

    const secPerBeatHold = 60 / Math.max(20, snapshot.effectiveBpm || 120);
    for (const rig of [this.leftRig, this.rightRig]) {
      if (snapshot.isPlaying && rig.hasActive && rig.activeNotes.length > 0) {
        let latestStart = -Infinity;
        let key = '';
        for (let i = 0; i < rig.activeNotes.length; i++) {
          if (i) key += ',';
          key += rig.activeNotes[i].id;
          if (rig.activeNotes[i].startBeat > latestStart) latestStart = rig.activeNotes[i].startBeat;
        }
        rig.holdKey = key;
        rig.holdDurationSec = Number.isFinite(latestStart)
          ? Math.max(0, (snapshot.currentBeat - latestStart) * secPerBeatHold)
          : 0;
      } else {
        rig.holdKey = '';
        rig.holdDurationSec = 0;
      }
    }

    if (!snapshot.isPlaying && runLeft && runRight && !muteLeft && !muteRight) {
      this.applyTwoHandCollisionAvoidance(
        this.leftRig,
        this.rightRig,
        false,
        snapshot.currentBeat,
        snapshot.effectiveBpm,
      );
      for (const rig of [this.leftRig, this.rightRig]) {
        rig.palmCenter.set(rig.targetPalmX, rig.targetPalmY, rig.targetPalmZ);
        rig.smoothPalmCenter.copy(rig.palmCenter);
        rig.currentYaw = rig.targetYaw;
        rig.smoothYaw = rig.targetYaw;
      }
    }

    let leftNeedFinalize = false;
    let rightNeedFinalize = false;
    if (runLeft) {
      leftNeedFinalize = this.solveHandRigBase(
        this.leftRig,
        runRight && !muteRight ? this.rightRig : null,
        stepDt,
        snapshot,
        settings,
        keyboard,
        muteLeft,
        keySignature,
      );
    }
    if (runRight) {
      rightNeedFinalize = this.solveHandRigBase(
        this.rightRig,
        runLeft && !muteLeft ? this.leftRig : null,
        stepDt,
        snapshot,
        settings,
        keyboard,
        muteRight,
        keySignature,
      );
    }
    if (leftNeedFinalize) {
      this.finalizeHandRig(
        this.leftRig,
        runRight && !muteRight ? this.rightRig : null,
        stepDt,
        snapshot,
        keySignature,
      );
    }
    if (rightNeedFinalize) {
      this.finalizeHandRig(
        this.rightRig,
        runLeft && !muteLeft ? this.leftRig : null,
        stepDt,
        snapshot,
        keySignature,
      );
    }

    let pass4Ran = false;
    const bothVisible =
      runLeft &&
      runRight &&
      !muteLeft &&
      !muteRight &&
      this.leftRig.loaded &&
      this.rightRig.loaded &&
      this.leftRig.palmGroup.visible &&
      this.rightRig.palmGroup.visible;

    if (bothVisible) {
      const hit = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
      if (hit.worstPen > 0.006) {
        this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
        pass4Ran = true;
      }
      this.enforceTwoHandThumbAndIdleSeparation(this.leftRig, this.rightRig, snapshot.isPlaying);
      const postThumbHit = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
      if (postThumbHit.worstPen > 0.006) {
        this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
        pass4Ran = true;
      }
    }

    // Post-Pass-4 non-compounding return-to-plannedX glide & per-hand END_TAIL 3D rate guard:
    // Only runs return glide when Pass 4 did NOT run (so Pass 4 zBias & tucked fingers are never wiped out),
    // and strictly validates active key error / Z bounds / black-key side clip / two-hand clearance.
    if (this.trajectoryPlan && snapshot.isPlaying && stepDt > 0) {
      const leftInEndTail = !this.leftRig.hasActive && this.leftTrajState?.regime === 'END_TAIL';
      const rightInEndTail = !this.rightRig.hasActive && this.rightTrajState?.regime === 'END_TAIL';
      if (leftInEndTail || rightInEndTail) {
        const bothInEndTail = leftInEndTail && rightInEndTail;
        const closeCrossEnd = bothInEndTail && Math.abs(this.leftRig.palmCenter.x - this.rightRig.palmCenter.x) < 2.2;
        const maxEndStep = (closeCrossEnd ? 9.5 : 11.5) * WHITE_KEY_PITCH * stepDt;
        const maxTotalEndStep = 14.0 * WHITE_KEY_PITCH * stepDt;
        const pairs: Array<[HandRig, HandRig, boolean, boolean, boolean, boolean]> = [
          [this.leftRig, this.rightRig, runLeft && !muteLeft, this.leftSongChanged, this.leftBeatJump, leftInEndTail],
          [this.rightRig, this.leftRig, runRight && !muteRight, this.rightSongChanged, this.rightBeatJump, rightInEndTail],
        ];
        let anyEndClamped = false;
        for (const [rig, other, activeRun, sChg, bJmp, inTail] of pairs) {
          if (!inTail || !activeRun || sChg || bJmp || !rig.solvedValid || !rig.loaded || !rig.palmGroup.visible) continue;
          const dx = rig.palmCenter.x - rig.solvedTargetPalmPos.x;
          const dy = rig.palmCenter.y - rig.solvedTargetPalmPos.y;
          const dz = rig.palmCenter.z - rig.solvedTargetPalmPos.z;
          const d3 = Math.hypot(dx, dy, dz);
          if (d3 > maxEndStep && d3 > 1e-6) {
            const savedX = rig.palmCenter.x;
            const savedY = rig.palmCenter.y;
            const savedZ = rig.palmCenter.z;
            const prePen = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
            const s = maxEndStep / d3;
            rig.palmCenter.set(
              rig.solvedTargetPalmPos.x + dx * s,
              rig.solvedTargetPalmPos.y + dy * s,
              rig.solvedTargetPalmPos.z + dz * s,
            );
            this.reSolveRigForPalm(rig, other, 0, true);
            const postPen = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
            // When only one hand is in END_TAIL while the other hand is still playing, never freeze the idle hand into the active hand.
            // When both hands are in END_TAIL, keep the smooth step and resolve any grazing overlap via bounded Y lift below.
            if (!bothInEndTail && bothVisible && postPen > Math.max(0.006, prePen + 0.001)) {
              rig.palmCenter.set(savedX, savedY, savedZ);
              this.reSolveRigForPalm(rig, other, 0, true);
            } else {
              anyEndClamped = true;
            }
          }
        }
        if (anyEndClamped && bothVisible && this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) {
          if (bothInEndTail) {
            const upperEnd = this.leftRig.palmCenter.y >= this.rightRig.palmCenter.y ? this.leftRig : this.rightRig;
            const lowerEnd = upperEnd === this.leftRig ? this.rightRig : this.leftRig;
            const clampToEndBudget = (r: HandRig) => {
              if (!r.solvedValid) return;
              const ddx = r.palmCenter.x - r.solvedTargetPalmPos.x;
              const ddy = r.palmCenter.y - r.solvedTargetPalmPos.y;
              const ddz = r.palmCenter.z - r.solvedTargetPalmPos.z;
              const d3Now = Math.hypot(ddx, ddy, ddz);
              if (d3Now > maxTotalEndStep && d3Now > 1e-6) {
                const clampedY = THREE.MathUtils.clamp(ddy, -maxTotalEndStep * 0.96, maxTotalEndStep * 0.96);
                const horizRem = Math.sqrt(Math.max(0, maxTotalEndStep * maxTotalEndStep - clampedY * clampedY));
                const horizNow = Math.hypot(ddx, ddz);
                r.palmCenter.y = r.solvedTargetPalmPos.y + clampedY;
                if (horizNow > 1e-6) {
                  const hs = Math.min(1, horizRem / horizNow);
                  r.palmCenter.x = r.solvedTargetPalmPos.x + ddx * hs;
                  r.palmCenter.z = r.solvedTargetPalmPos.z + ddz * hs;
                }
              }
            };
            for (let liftIt = 0; liftIt < 6; liftIt++) {
              const hEnd = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
              if (hEnd.worstPen <= 0.005) break;
              upperEnd.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.75, upperEnd.palmCenter.y + Math.min(0.08, hEnd.worstPen + 0.025));
              clampToEndBudget(upperEnd);
              this.reSolveRigForPalm(upperEnd, lowerEnd, 0, true);
              const hEnd2 = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
              if (hEnd2.worstPen > 0.005) {
                lowerEnd.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lowerEnd.palmCenter.y - Math.min(0.05, hEnd2.worstPen + 0.02));
                lowerEnd.palmCenter.z = Math.min(KEY_FRONT_Z + 0.55, lowerEnd.palmCenter.z + Math.min(0.04, hEnd2.worstPen + 0.015));
                clampToEndBudget(lowerEnd);
                this.reSolveRigForPalm(lowerEnd, upperEnd, 0, true);
              }
            }
          }
          this.enforceTwoHandThumbAndIdleSeparation(this.leftRig, this.rightRig, true);
        }
      }
      if (!pass4Ran && !(leftInEndTail && rightInEndTail)) {
        const evalRigActiveDefectScore = (rig: HandRig): number => {
          let score = 0;
          for (let i = 0; i < 5; i++) {
            const ch = rig.chains[i];
            if (!ch.isActive || ch.lastActiveMidi === null) continue;
            const spec = getCachedKeySpec(ch.lastActiveMidi);
            const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
            const flt = Math.max(0, tipBot - ch.lastStrikeY - 0.035);
            const errX = Math.max(0, Math.abs(ch.lastTipWorld.x - spec.x) - WHITE_KEY_PITCH * 0.285);
            let oobZ = 0;
            let blk = 0;
            if (spec.isBlack) {
              oobZ =
                Math.max(0, KEY_BACK_Z + 0.085 - ch.lastTipWorld.z) +
                Math.max(0, ch.lastTipWorld.z - (KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005));
            } else {
              oobZ =
                Math.max(0, KEY_BACK_Z + 0.145 - ch.lastTipWorld.z) +
                Math.max(0, ch.lastTipWorld.z - (KEY_FRONT_Z - 0.03));
              blk = Math.max(0, checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, ch.finger) - 0.0115);
            }
            score += flt * 10 + errX * 20 + oobZ * 24 + blk * 20;
          }
          return score;
        };
        const secPerBeatGlide = 60 / Math.max(30, snapshot.effectiveBpm || 120);
        const pairs: Array<[HandRig, HandRig, boolean, boolean, boolean, typeof this.leftTrajState, boolean]> = [
          [this.leftRig, this.rightRig, runLeft && !muteLeft, this.leftSongChanged, this.leftBeatJump, this.leftTrajState, leftInEndTail],
          [this.rightRig, this.leftRig, runRight && !muteRight, this.rightSongChanged, this.rightBeatJump, this.rightTrajState, rightInEndTail],
        ];
        for (const [rig, other, activeRun, sChg, bJmp, traj, inTail] of pairs) {
          if (inTail || !activeRun || sChg || bJmp || !rig.loaded || !rig.palmGroup.visible) continue;
          if (traj?.regime === 'END_TAIL') continue;
          // Purely idle gap inside SAME_KEY_REATTACK stays rock-steady at the repeated pose anchor
          if (!rig.hasActive && traj?.regime === 'SAME_KEY_REATTACK') continue;
          // Never perturb a steady sustained chord hold (strictly settles to exact 0 by 0.12s < CHORD_HOLD_ONSET_SETTLE_SEC=0.22s)
          const maxWin = rig.hasActive ? 0.12 : 0.24;
          if (rig.hasActive && (rig.holdDurationSec ?? 0) >= maxWin) continue;
          const poses = rig.poses;
          if (!poses || poses.length === 0) continue;
          // Purely stateless, 60Hz/165Hz-invariant analytical splay-cone release glide:
          // find the most recent note release boundary within maxWin and smoothly decay
          // that exact released pose's deterministic splay-cone X offset to exact 0.
          let bestRelBeat = -Infinity;
          const loIdx = Math.max(0, rig.poseIndex - 4);
          const hiIdx = Math.min(poses.length - 1, rig.poseIndex + 2);
          for (let pi = loIdx; pi <= hiIdx; pi++) {
            const p = poses[pi];
            if (p.beat > snapshot.currentBeat + 1e-6) continue;
            for (let ni = 0; ni < p.notes.length; ni++) {
              const rel = p.notes[ni].release;
              if (rel <= snapshot.currentBeat + 1e-6 && rel > bestRelBeat) {
                bestRelBeat = rel;
              }
            }
          }
          if (!Number.isFinite(bestRelBeat)) continue;
          const secSinceRel = Math.max(0, (snapshot.currentBeat - bestRelBeat) * secPerBeatGlide);
          if (secSinceRel >= maxWin) continue;
          // Use ONLY the single latest pose active immediately before bestRelBeat (poses[pi] already stores
          // the full active chord snapshot for its span — never merge older poses across finger substitutions)
          const relSampleBeat = bestRelBeat - 1e-4;
          let snapPoseIdx = -1;
          for (let pi = hiIdx; pi >= loIdx; pi--) {
            if (poses[pi].beat <= relSampleBeat + 1e-6) {
              snapPoseIdx = pi;
              break;
            }
          }
          if (snapPoseIdx < 0) continue;
          const snapPose = poses[snapPoseIdx];
          const relNotes: NoteEvent[] = [];
          for (let ni = 0; ni < snapPose.notes.length; ni++) {
            const pn = snapPose.notes[ni];
            if (pn.release >= relSampleBeat - 1e-6) {
              relNotes.push(pn);
            }
          }
          if (relNotes.length === 0) continue;
          // For SAME_KEY_REATTACK, only glide when the active (midi, finger) chord actually changed
          // (0ms silent finger substitution); pure same-key same-finger repeats stay strictly locked.
          if (traj?.regime === 'SAME_KEY_REATTACK' && rig.hasActive) {
            let sameChord = rig.activeNotes.length === relNotes.length;
            if (sameChord) {
              for (let ai = 0; ai < rig.activeNotes.length; ai++) {
                const an = rig.activeNotes[ai];
                let found = false;
                for (let ri = 0; ri < relNotes.length; ri++) {
                  if (relNotes[ri].midi === an.midi && relNotes[ri].finger === an.finger) {
                    found = true;
                    break;
                  }
                }
                if (!found) {
                  sameChord = false;
                  break;
                }
              }
            }
            if (sameChord) continue;
          }
          const relTraj = this.trajectoryPlanner.sample(
            this.trajectoryPlan,
            rig.hand,
            relSampleBeat,
            true,
            1 / 60,
            undefined,
            rig.showDynamics,
          );
          let relSpread = THREE.MathUtils.clamp(relTraj.spreadX, 1.0, MAX_PALM_SPREAD_X);
          let relYaw = relTraj.yaw;
          let relCone = this.computeSplayConeInterval(rig, relSpread, relYaw, relTraj.z, relTraj.y, 0, relNotes);
          if (relCone.loX > relCone.hiX && relSpread < MAX_PALM_SPREAD_X) {
            const wCone = this.computeSplayConeInterval(rig, MAX_PALM_SPREAD_X, relYaw, relTraj.z, relTraj.y, 0, relNotes);
            if (wCone.loX - wCone.hiX < relCone.loX - relCone.hiX) {
              relSpread = MAX_PALM_SPREAD_X;
              relCone = wCone;
            }
          }
          if (relCone.loX > relCone.hiX) {
            let bestScore = Infinity;
            let bestYaw = relYaw;
            let bestCone = relCone;
            for (let k = -12; k <= 12; k++) {
              const cy = k * 0.02;
              const c = this.computeSplayConeInterval(rig, relSpread, cy, relTraj.z, relTraj.y, 0, relNotes);
              const g = Math.max(0, c.loX - c.hiX);
              const cx = g <= 1e-4 ? THREE.MathUtils.clamp(relTraj.x, c.loX, c.hiX) : 0.5 * (c.loX + c.hiX);
              const sc = g * 12.0 + Math.abs(cx - relTraj.x) * 0.45 + Math.abs(cy - relTraj.yaw) * 0.35;
              if (sc < bestScore - 1e-4) {
                bestScore = sc;
                bestYaw = cy;
                bestCone = c;
              }
            }
            relYaw = bestYaw;
            relCone = bestCone;
          } else {
            const c0 = THREE.MathUtils.clamp(relTraj.x, relCone.loX, relCone.hiX);
            const d0 = Math.abs(relTraj.x - c0);
            if (d0 > 1e-4) {
              const dirX = relTraj.x > c0 ? 1 : -1;
              const ws = Math.min(MAX_PALM_SPREAD_X, relSpread + d0 * 0.42);
              const wy = THREE.MathUtils.clamp(relYaw + dirX * Math.min(0.24, d0 * 0.48), -0.24, 0.24);
              const tc = this.computeSplayConeInterval(rig, ws, wy, relTraj.z, relTraj.y, 0, relNotes);
              if (tc.loX <= tc.hiX && Math.abs(relTraj.x - THREE.MathUtils.clamp(relTraj.x, tc.loX, tc.hiX)) < d0 - 1e-4) {
                relSpread = ws;
                relYaw = wy;
                relCone = tc;
              }
            }
          }
          if (relCone.loX > relCone.hiX) continue;
          const relSolvedX = THREE.MathUtils.clamp(relTraj.x, relCone.loX, relCone.hiX);
          const prevOffX = relSolvedX - relTraj.x;
          const curOffX = rig.palmCenter.x - rig.plannedX;
          if (Math.abs(prevOffX) <= 0.008 || Math.abs(prevOffX) > 1.15) continue;
          // For SAME_KEY_REATTACK chord entry, only glide across a large 0ms silent finger-substitution jump
          // (>1.45 keys) so normal repeated-note run entries never incur whiplash span.
          if (traj?.regime === 'SAME_KEY_REATTACK' && Math.abs(prevOffX - curOffX) <= WHITE_KEY_PITCH * 1.45) continue;
          // Skip only if curOffX is already at least as far in the SAME direction as prevOffX
          if (prevOffX * curOffX > 0 && Math.abs(curOffX) >= Math.abs(prevOffX) - 0.004) continue;
          const glideTau = rig.hasActive ? 0.048 : 0.048;
          const decayW =
            Math.exp(-secSinceRel / glideTau) *
            (1 - THREE.MathUtils.smoothstep(secSinceRel, maxWin * 0.55, maxWin));
          if (decayW <= 1e-4) continue;
          const decayedOffX = curOffX + (prevOffX - curOffX) * decayW;
          let candX = rig.plannedX + decayedOffX;
          let candYaw = rig.currentYaw;
          let candSpr = rig.currentPalmSpreadX;
          if (rig.hasActive) {
            let cone = this.computeSplayConeInterval(rig, candSpr, candYaw, rig.palmCenter.z, rig.palmCenter.y);
            if (cone.loX > cone.hiX) continue;
            const cClamped = THREE.MathUtils.clamp(candX, cone.loX, cone.hiX);
            const over = Math.abs(candX - cClamped);
            if (over > 0.01) {
              // Allow smoothly borrowing yaw/spread inside the new chord's cone to bridge 0ms substitutions
              const dirC = candX > cClamped ? 1 : -1;
              const trySpr = Math.min(MAX_PALM_SPREAD_X, candSpr + over * 0.45 * decayW);
              const tryYaw = THREE.MathUtils.clamp(candYaw + dirC * Math.min(0.22, over * 0.50) * decayW, -0.24, 0.24);
              const tc = this.computeSplayConeInterval(rig, trySpr, tryYaw, rig.palmCenter.z, rig.palmCenter.y);
              if (tc.loX <= tc.hiX) {
                const tcClamped = THREE.MathUtils.clamp(candX, tc.loX, tc.hiX);
                if (Math.abs(candX - tcClamped) < over - 1e-4) {
                  candSpr = trySpr;
                  candYaw = tryYaw;
                  cone = tc;
                }
              }
            }
            candX = THREE.MathUtils.clamp(candX, cone.loX, cone.hiX);
            // Respect idle-f1 thumb-side budget when f2 is active
            if (!rig.activeByFinger[1] && rig.activeByFinger[2] && !rig.hasCrossover) {
              const f2X = getCachedKeySpec(rig.activeByFinger[2]!.midi).x;
              const limX = f2X + rig.sign * WHITE_KEY_PITCH * 3.85;
              if ((f2X - candX) * (-rig.sign) > WHITE_KEY_PITCH * 3.85) {
                candX = limX;
              }
            }
          }
          if (Math.abs(candX - rig.palmCenter.x) <= 1e-4) continue;
          const savedX = rig.palmCenter.x;
          const savedY = rig.palmCenter.y;
          const savedZ = rig.palmCenter.z;
          const savedYaw = rig.currentYaw;
          const savedSpr = rig.currentPalmSpreadX;
          const prePen = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const preActScore = rig.hasActive ? evalRigActiveDefectScore(rig) : 0;
          rig.palmCenter.x = candX;
          rig.currentYaw = candYaw;
          rig.currentPalmSpreadX = candSpr;
          this.reSolveRigForPalm(rig, other, 0, true);
          const postPen = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const postActScore = rig.hasActive ? evalRigActiveDefectScore(rig) : 0;
          if (postPen > Math.max(0.006, prePen + 0.001) || postActScore > preActScore + 1e-5) {
            rig.palmCenter.set(savedX, savedY, savedZ);
            rig.currentYaw = savedYaw;
            rig.currentPalmSpreadX = savedSpr;
            this.reSolveRigForPalm(rig, other, 0, true);
          }
        }
      }
    }

    // Post-Pass-4 residual intra-hand self-capsule, thumb-cross, same-key & non-thumb order cleanup:
    // After right hand finalizes and/or Pass 4 lifts/shifts the opposite hand clear, re-run
    // idle finger separation ONLY on a visible hand that still has an idle-finger defect.
    // Never moves palms or active fingers (zero jitter / zero active error).
    const leftVisible = runLeft && !muteLeft && this.leftRig.loaded && this.leftRig.palmGroup.visible;
    const rightVisible = runRight && !muteRight && this.rightRig.loaded && this.rightRig.palmGroup.visible;
    if (leftVisible || rightVisible) {
      const rigHasSelfDefect = (rig: HandRig): boolean => {
        const sign = rig.sign;
        const c1 = rig.chains[0];
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          if ((ck.lastTipWorld.x - c1.lastTipWorld.x) * sign < -0.018 || (ck.lastJ2World.x - c1.lastJ2World.x) * sign < -0.018) {
            if (!rig.hasCrossover || ck.lastJ2World.y - c1.lastTipWorld.y < 0.05) {
              return true;
            }
          }
          if (!c1.isActive) {
            const dx = Math.abs(ck.lastTipWorld.x - c1.lastTipWorld.x);
            const dy = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y);
            const dz = Math.abs(ck.lastTipWorld.z - c1.lastTipWorld.z);
            if (dy < 0.285 && dz < 0.425) {
              if (dx < WHITE_KEY_PITCH * 0.49) return true;
              if (ck.isActive && ck.lastActiveMidi !== null) {
                const kSpec = getCachedKeySpec(ck.lastActiveMidi);
                const keyHalfW = kSpec.isBlack ? WHITE_KEY_PITCH * 0.34 : WHITE_KEY_PITCH * 0.52;
                if (Math.abs(c1.lastTipWorld.x - kSpec.x) < keyHalfW) return true;
              }
            }
            if (k === 1 && dx < WHITE_KEY_PITCH * 0.56 && dy < 0.225 && dz < 0.345 && !(rig.hasCrossover && dy >= 0.09)) {
              return true;
            }
          }
        }
        for (let f = 2; f <= 4; f++) {
          const cA = rig.chains[f - 1];
          const cB = rig.chains[f];
          if (cA.isActive && cB.isActive) continue;
          if (
            (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.008 ||
            (cB.lastJ2World.x - cA.lastJ2World.x) * sign < -0.008 ||
            (cB.lastJ1World.x - cA.lastJ1World.x) * sign < -0.008
          ) {
            return true;
          }
        }
        for (let i = 0; i < 5; i++) {
          const cA = rig.chains[i];
          const rA = PHALANX_CAPSULE_R[cA.finger];
          for (let j = i + 1; j < 5; j++) {
            const cB = rig.chains[j];
            if (cA.isActive && cB.isActive) continue;
            const rB = PHALANX_CAPSULE_R[cB.finger];
            const adj = j === i + 1;
            const d11 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
            const d22 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
            const d12 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
            const d21 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
            let pen = Math.max(rA[1] + rB[1] - d11, rA[2] + rB[2] - d22, rA[1] + rB[2] - d12, rA[2] + rB[1] - d21);
            this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
            pen = Math.max(
              pen,
              rA[1] + rB[0] - segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World),
              rA[2] + rB[0] - segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World),
            );
            if (!(cA.finger === 1 && cB.finger === 2)) {
              this.tmpVecA.lerpVectors(cA.lastJ0World, cA.lastJ1World, adj ? 0.45 : 0.0);
              pen = Math.max(
                pen,
                rA[0] + rB[1] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ1World, cB.lastJ2World),
                rA[0] + rB[2] - segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ2World, cB.lastTipWorld),
              );
            }
            if (pen > 0.0065) return true;
          }
        }
        return false;
      };
      for (let cleanPass = 0; cleanPass < 2; cleanPass++) {
        let anyCleaned = false;
        for (const [rig, other, vis, otherVis, margins, phis] of [
          [this.leftRig, this.rightRig, leftVisible, rightVisible, this.tmpLeftIdleMargins, this.tmpLeftDesiredPhis],
          [this.rightRig, this.leftRig, rightVisible, leftVisible, this.tmpRightIdleMargins, this.tmpRightDesiredPhis],
        ] as [HandRig, HandRig, boolean, boolean, number[], number[]][]) {
          if (!vis || !rigHasSelfDefect(rig)) continue;
          anyCleaned = true;
          const pre2h = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const scaleX = HAND_SCALE * rig.currentPalmSpreadX;
          const invScaleX = 1 / scaleX;
          this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
          this.tmpPalmQuat.setFromEuler(this.tmpEuler);
          this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
          const oppIsOverhead =
            otherVis &&
            other.palmCenter.y > rig.palmCenter.y + 0.22 &&
            Math.abs(other.palmCenter.x - rig.palmCenter.x) < 1.6;
          this.enforceInterFingerSeparation(rig, otherVis ? other : null, scaleX, invScaleX, margins, phis, false, oppIsOverhead, false);
          let post2h = bothVisible ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          if (bothVisible && post2h > Math.max(0.006, pre2h + 0.001)) {
            this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
            post2h = this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen;
          }
          // If the opposite hand boxed rig's idle thumb into f2.s0, solve rig unobstructed and nudge the idle hand clear
          if (bothVisible && rigHasSelfDefect(rig)) {
            const svLx = this.leftRig.palmCenter.x, svLy = this.leftRig.palmCenter.y, svLz = this.leftRig.palmCenter.z;
            const svLyaw = this.leftRig.currentYaw, svLspr = this.leftRig.currentPalmSpreadX;
            const svRx = this.rightRig.palmCenter.x, svRy = this.rightRig.palmCenter.y, svRz = this.rightRig.palmCenter.z;
            const svRyaw = this.rightRig.currentYaw, svRspr = this.rightRig.currentPalmSpreadX;
            if (!rig.hasActive && other.hasActive) {
              // rig itself is idle and boxed against active other: gently step rig clear and solve rig unobstructed
              const awayDir = rig.palmCenter.x < other.palmCenter.x ? -1 : 1;
              for (let nIt = 0; nIt < 6; nIt++) {
                this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
                this.tmpPalmQuat.setFromEuler(this.tmpEuler);
                this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
                this.enforceInterFingerSeparation(rig, null, HAND_SCALE * rig.currentPalmSpreadX, 1 / (HAND_SCALE * rig.currentPalmSpreadX), margins, phis, false, false, false);
                const nh = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
                if (nh.worstPen <= 0.005 && !rigHasSelfDefect(rig)) break;
                rig.palmCenter.x += awayDir * Math.min(0.16, Math.max(0.06, nh.worstPen + 0.06));
                rig.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.45, rig.palmCenter.y + Math.min(0.12, Math.max(0.04, nh.worstPen + 0.04)));
                rig.palmCenter.z = Math.min(KEY_FRONT_Z + 0.55, rig.palmCenter.z + 0.05);
                this.reSolveRigForPalm(rig, other, 0, true);
              }
              this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
              this.tmpPalmQuat.setFromEuler(this.tmpEuler);
              this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
              this.enforceInterFingerSeparation(rig, null, HAND_SCALE * rig.currentPalmSpreadX, 1 / (HAND_SCALE * rig.currentPalmSpreadX), margins, phis, false, false, false);
            } else {
              this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
              this.tmpPalmQuat.setFromEuler(this.tmpEuler);
              this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
              this.enforceInterFingerSeparation(rig, null, scaleX, invScaleX, margins, phis, false, false, false);
              const otherTraj = other.hand === 'left' ? this.leftTrajState : this.rightTrajState;
              const otherHardLocked =
                otherTraj?.regime === 'SUSTAIN_LOCK' || otherTraj?.regime === 'SAME_KEY_REATTACK';
              if (!other.hasActive && !otherHardLocked) {
                // Directly shift/lift the idle opposite hand without re-running tuckIdleFinger on rig (which would push rig.f1 back into rig.f2.s0)
                const awayDir = other.palmCenter.x < rig.palmCenter.x ? -1 : 1;
                for (let nIt = 0; nIt < 5; nIt++) {
                  const nh = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
                  if (nh.worstPen <= 0.005) break;
                  other.palmCenter.x += awayDir * Math.min(0.14, nh.worstPen + 0.06);
                  other.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.45, other.palmCenter.y + Math.min(0.14, nh.worstPen + 0.05));
                  this.reSolveRigForPalm(other, rig, 0, true);
                }
              } else if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) {
                this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
              }
            }
            const afterNudge2h = this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen;
            if (afterNudge2h > Math.max(0.006, post2h + 0.001)) {
              this.leftRig.palmCenter.set(svLx, svLy, svLz);
              this.leftRig.currentYaw = svLyaw;
              this.leftRig.currentPalmSpreadX = svLspr;
              this.rightRig.palmCenter.set(svRx, svRy, svRz);
              this.rightRig.currentYaw = svRyaw;
              this.rightRig.currentPalmSpreadX = svRspr;
              this.reSolveRigForPalm(this.leftRig, this.rightRig, 0, true);
              this.reSolveRigForPalm(this.rightRig, this.leftRig, 0, true);
              if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > Math.max(0.006, post2h + 0.001)) {
                this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
              }
            }
          }
        }
        if (!anyCleaned) break;
      }
    }

    if (runLeft && !muteLeft) this.snapshotSolvedTargets(this.leftRig);
    if (runRight && !muteRight) this.snapshotSolvedTargets(this.rightRig);

    if (runLeft && !muteLeft && this.leftRig.loaded && this.leftRig.palmGroup.visible) {
      this.commitRigBones(this.leftRig);
    }
    if (runRight && !muteRight && this.rightRig.loaded && this.rightRig.palmGroup.visible) {
      this.commitRigBones(this.rightRig);
    }

    this.flushHandOverlays();
  }

  public findWorstTwoHandCollision(
    left: HandRig,
    right: HandRig,
  ): { worstPen: number; kind: 'ff' | 'pf' | 'fp' | 'pp'; fL: number; fR: number } {
    if (!left || !right || !left.chains || !right.chains || left.chains.length < 5 || right.chains.length < 5) {
      return { worstPen: 0, kind: 'ff', fL: -1, fR: -1 };
    }
    const fillPalmSpheres = (rig: HandRig, out: [THREE.Vector3, THREE.Vector3, THREE.Vector3], qOut: THREE.Quaternion) => {
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      qOut.setFromEuler(this.tmpEuler);
      for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
        const s = PALM_COLLISION_SPHERES[i];
        out[i]
          .set(s.x * rig.sign * rig.currentPalmSpreadX, s.y, s.z)
          .applyQuaternion(qOut)
          .add(rig.palmCenter);
      }
    };

    fillPalmSpheres(left, this.tmpLeftPalmSpheres, this.tmpQuatL);
    fillPalmSpheres(right, this.tmpRightPalmSpheres, this.tmpQuatR);
    let worstPen = 0;
    let kind: 'ff' | 'pf' | 'fp' | 'pp' = 'ff';
    let fL = -1;
    let fR = -1;

    for (let i = 0; i < 5; i++) {
      const cL = left.chains[i];
      const rL = PHALANX_CAPSULE_R[cL.finger];
      for (let j = 0; j < 5; j++) {
        const cR = right.chains[j];
        const rR = PHALANX_CAPSULE_R[cR.finger];
        if (Math.abs(cL.lastTipWorld.x - cR.lastTipWorld.x) > 1.35 && Math.abs(cL.lastJ0World.x - cR.lastJ0World.x) > 1.35) {
          continue;
        }
        for (let sL = 0; sL < 3; sL++) {
          const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
          const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
          for (let sR = 0; sR < 3; sR++) {
            const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
            const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
            const pen = rL[sL] + rR[sR] - segSegDist3D(a0, a1, b0, b1);
            if (pen > worstPen) {
              worstPen = pen;
              kind = 'ff';
              fL = i;
              fR = j;
            }
          }
        }
      }
    }

    for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
      const spL = this.tmpLeftPalmSpheres[p];
      const radL = PALM_COLLISION_SPHERES[p].r;
      const spR = this.tmpRightPalmSpheres[p];
      const radR = PALM_COLLISION_SPHERES[p].r;
      for (let j = 0; j < 5; j++) {
        const cR = right.chains[j];
        const rR = PHALANX_CAPSULE_R[cR.finger];
        for (let sR = 0; sR < 3; sR++) {
          const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
          const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
          const pen = radL + rR[sR] - pointSegDist3D(spL, b0, b1);
          if (pen > worstPen) { worstPen = pen; kind = 'pf'; fL = -1; fR = j; }
        }
        const cL = left.chains[j];
        const rL = PHALANX_CAPSULE_R[cL.finger];
        for (let sL = 0; sL < 3; sL++) {
          const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
          const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
          const pen = radR + rL[sL] - pointSegDist3D(spR, a0, a1);
          if (pen > worstPen) { worstPen = pen; kind = 'fp'; fL = j; fR = -1; }
        }
      }
      for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
        const pen = radL + PALM_COLLISION_SPHERES[q].r - spL.distanceTo(this.tmpRightPalmSpheres[q]);
        if (pen > worstPen) { worstPen = pen; kind = 'pp'; fL = -1; fR = -1; }
      }
    }
    // Rear wrist/heel guard when one hand trails behind the other in Z (prevents trailing idle fingers clipping the forward hand's wrist)
    if (Math.abs(left.palmCenter.z - right.palmCenter.z) > 0.35) {
      const wristSpheres: ReadonlyArray<{ x: number; y: number; z: number; r: number }> = [
        { x: 0.0, y: -0.02, z: 0.36, r: 0.26 },
        { x: -0.24, y: -0.03, z: 0.28, r: 0.23 },
        { x: 0.24, y: -0.03, z: 0.28, r: 0.23 },
      ];
      for (let w = 0; w < wristSpheres.length; w++) {
        const ws = wristSpheres[w];
        if (left.palmCenter.z < right.palmCenter.z - 0.35) {
          this.tmpVecA.set(ws.x * left.sign * left.currentPalmSpreadX, ws.y, ws.z).applyQuaternion(this.tmpQuatL).add(left.palmCenter);
          for (let j = 0; j < 5; j++) {
            const cR = right.chains[j];
            const rR = PHALANX_CAPSULE_R[cR.finger];
            for (let sR = 0; sR < 3; sR++) {
              const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
              const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
              const pen = ws.r + rR[sR] - pointSegDist3D(this.tmpVecA, b0, b1);
              if (pen > worstPen) { worstPen = pen; kind = 'pf'; fL = -1; fR = j; }
            }
          }
        } else {
          this.tmpVecA.set(ws.x * right.sign * right.currentPalmSpreadX, ws.y, ws.z).applyQuaternion(this.tmpQuatR).add(right.palmCenter);
          for (let j = 0; j < 5; j++) {
            const cL = left.chains[j];
            const rL = PHALANX_CAPSULE_R[cL.finger];
            for (let sL = 0; sL < 3; sL++) {
              const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
              const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
              const pen = ws.r + rL[sL] - pointSegDist3D(this.tmpVecA, a0, a1);
              if (pen > worstPen) { worstPen = pen; kind = 'fp'; fL = j; fR = -1; }
            }
          }
        }
      }
    }
    return { worstPen, kind, fL, fR };
  }

  private snapshotSolvedTargets(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) {
      rig.solvedValid = false;
      return;
    }
    rig.solvedTargetPalmPos.copy(rig.palmCenter);
    rig.solvedTargetPitch = rig.currentPitch;
    rig.solvedTargetYaw = rig.currentYaw;
    rig.solvedTargetRoll = rig.currentRoll;
    rig.solvedTargetSpreadX = rig.currentPalmSpreadX;
    rig.lastSolvedPlannedX = rig.plannedX;
    rig.solvedPalmOffsetX = rig.palmCenter.x - rig.plannedX;
    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      ch.solvedTargetTipWorld.copy(ch.lastTipWorld);
      ch.solvedTargetTipLocal.copy(ch.solvedTipAligned);
    }
    rig.solvedValid = true;
  }

  private reSolveRigForPalm(rig: HandRig, otherRig: HandRig, zBias = 0, lockPalmX = false): void {
    let spreadX = rig.currentPalmSpreadX;
    let scaleX = HAND_SCALE * spreadX;
    let invScaleX = 1 / scaleX;
    const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;

    if (rig.hasActive) {
      const minZReach = this.computeMinAllowedPalmZ(rig, true);
      const minZ = this.computeMinAllowedPalmZ(rig, false);
      const maxZ = this.computeMaxAllowedPalmZ(rig);
      if (minZ <= maxZ) {
        rig.palmCenter.z = THREE.MathUtils.clamp(rig.palmCenter.z, minZ, maxZ);
      } else {
        rig.palmCenter.z = Math.max(minZReach, Math.min(rig.palmCenter.z, maxZ));
      }
      const maxSafeY = this.computeMaxSafePalmY(rig, zBias);
      if (rig.palmCenter.y > maxSafeY) {
        rig.palmCenter.y = maxSafeY;
      }
      if (!lockPalmX) {
        const cone = this.computeSplayConeInterval(rig, spreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
        if (cone.loX <= cone.hiX) {
          rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone.loX, cone.hiX);
        } else {
          rig.palmCenter.x = 0.5 * (cone.loX + cone.hiX);
        }
      }
    }

    const syncPalmPose = () => {
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      const lift = this.enforcePalmUndersideClearance(rig, this.tmpPalmQuat, rig.palmCenter, spreadX, PALM_CLEARANCE_MARGIN * 0.65);
      if (lift > 0) rig.palmCenter.y += lift;
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      rig.palmGroup.position.copy(rig.palmCenter);
      rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
      rig.palmGroup.scale.set(spreadX, 1, 1);
    };

    const solveActiveFingers = () => {
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        if (!ch.isActive || ch.lastActiveMidi === null) continue;
        const f = ch.finger;
        const spec = getCachedKeySpec(ch.lastActiveMidi);
        let semitonePushX = 0;
        let semitoneWhiteApron = false;
        let semitoneBlackDeep = false;
        let whiteAdjZShift = 0;
        for (let adjDir = -1; adjDir <= 1; adjDir += 2) {
          const adjF = f + adjDir;
          if (adjF < 1 || adjF > 5) continue;
          const adjNote = rig.activeByFinger[adjF];
          if (!adjNote) continue;
          const adjSpec = getCachedKeySpec(adjNote.midi);
          const dxAdj = spec.x - adjSpec.x;
          if (adjNote.midi === ch.lastActiveMidi) {
            const ordDir = f > adjF ? rig.sign : -rig.sign;
            semitonePushX += ordDir * 0.046;
            whiteAdjZShift += f > adjF ? -0.16 : 0.14;
          } else if (Math.abs(dxAdj) < 0.17 && spec.isBlack !== adjSpec.isBlack) {
            const dir = dxAdj >= 0 ? 1 : -1;
            if (!spec.isBlack) {
              semitonePushX += dir * (adjF === 1 ? 0.056 : 0.048);
              semitoneWhiteApron = true;
            } else {
              semitonePushX += dir * (f === 1 ? 0.046 : 0.032);
              semitoneBlackDeep = true;
            }
          } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= WHITE_KEY_PITCH + 0.025) {
            const dir = dxAdj >= 0 ? 1 : -1;
            semitonePushX += dir * 0.022;
            whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
          }
        }
        let sharedOtherKey = false;
        if (otherRig.hasActive) {
          for (let k = 0; k < otherRig.activeNotes.length; k++) {
            if (otherRig.activeNotes[k].midi === ch.lastActiveMidi) {
              sharedOtherKey = true;
              semitonePushX += rig.sign * 0.052;
              break;
            }
          }
        }
        semitonePushX = THREE.MathUtils.clamp(semitonePushX, -WHITE_KEY_PITCH * 0.24, WHITE_KEY_PITCH * 0.24);
        const keyFrontLimit = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
        const pc = ((ch.lastActiveMidi % 12) + 12) % 12;
        const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
        const thumbSafeBackLim =
          thumbCanGoDeep && zBias < 0
            ? KEY_BACK_Z + 0.26
            : sharedOtherKey && thumbCanGoDeep
              ? BLACK_KEY_FRONT_Z + 0.03
              : BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055;
        const apronMinZ = semitoneWhiteApron ? WHITE_APRON_MIN_Z + 0.14 : WHITE_APRON_MIN_Z;
        const baseZ = spec.isBlack
          ? zBias < 0 || semitoneBlackDeep
            ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26
            : zBias > 0 || ch.isThumb
              ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.08
              : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
          : zBias < 0
            ? ch.isThumb
              ? thumbSafeBackLim
              : KEY_BACK_Z + 0.26
            : zBias > 0 || semitoneWhiteApron
              ? KEY_FRONT_Z - 0.07
              : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, KEY_BACK_Z + 0.24, keyFrontLimit);
        ch.lastKeyZ = THREE.MathUtils.clamp(
          baseZ,
          spec.isBlack ? KEY_BACK_Z + 0.125 : ch.isThumb ? thumbSafeBackLim : KEY_BACK_Z + 0.24,
          keyFrontLimit,
        );
        this.tmpVecB.set(spec.x + semitonePushX, ch.lastStrikeY + ACTIVE_TIP_Y_PAD[f], ch.lastKeyZ);
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;

        const j0Aligned = ch.restPosAligned[0];
        const delta = this.tmpVecA.subVectors(this.tmpSolvedTipLocal, j0Aligned);
        const totalL = ch.lengths[0] + ch.lengths[1] + ch.lengths[2];
        const lateralSq = delta.x * delta.x + delta.y * delta.y;
        const maxReach = totalL * 0.985;
        const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
        const minComfortR = totalL * (ch.isThumb ? 0.82 : semitoneWhiteApron ? 0.68 : 0.72);
        const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
        const idealR = totalL * (ch.isThumb ? 0.88 : spec.isBlack ? 0.88 : 0.76);
        const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
        const currentDepth = -delta.z;
        let desiredDepth = currentDepth;
        if (currentDepth > maxDepth) {
          desiredDepth = maxDepth;
        } else if (currentDepth < minComfortDepth) {
          desiredDepth = Math.min(maxDepth, spec.isBlack || ch.isThumb ? idealDepth : minComfortDepth);
        }
        let keyBackLimit = spec.isBlack
          ? KEY_BACK_Z + 0.125
          : ch.isThumb
            ? thumbSafeBackLim
            : zBias < 0
              ? KEY_BACK_Z + 0.24
              : apronMinZ;
        if (!spec.isBlack && keyBackLimit === apronMinZ) {
          const apronShift = apronMinZ - ch.lastKeyZ;
          const depthAtApron = currentDepth - apronShift * INV_HAND_SCALE;
          if (depthAtApron < minComfortDepth) {
            keyBackLimit = KEY_BACK_Z + 0.24;
          }
        }
        const rawShift = (currentDepth - desiredDepth) * HAND_SCALE;
        const shift = THREE.MathUtils.clamp(rawShift, keyBackLimit - ch.lastKeyZ, keyFrontLimit - ch.lastKeyZ);
        if (Math.abs(shift) > 1e-6) {
          this.tmpVecA.set(0, 0, shift * INV_HAND_SCALE).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpVecA.x /= spreadX;
          this.tmpSolvedTipLocal.add(this.tmpVecA);
          ch.lastKeyZ += shift;
        }
        if (!spec.isBlack) {
          const rawSlot = getWhiteKeySlotOffsetX(ch.lastActiveMidi, ch.lastKeyZ);
          const maxOff = whiteKeyOffsetLimit(ch.isThumb, rig.activeNotes);
          const extraOff = THREE.MathUtils.clamp(semitonePushX + rawSlot, -maxOff, maxOff) - semitonePushX;
          if (Math.abs(extraOff) > 1e-5) {
            this.tmpVecA.set(extraOff * INV_HAND_SCALE, 0, 0).applyQuaternion(this.tmpInvPalmQuat);
            this.tmpVecA.x /= spreadX;
            this.tmpSolvedTipLocal.add(this.tmpVecA);
          }
        }
        this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[i]);
        this.cacheChainWorldJoints(rig, ch, scaleX);
        ch.lastKeyZ = ch.lastTipWorld.z;
        this.refineActiveWhiteKeyAlley(rig, ch, scaleX, invScaleX, phis[i], zBias >= 0);
        if (
          zBias < 0 &&
          !spec.isBlack &&
          checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, f) > 0.0115
        ) {
          this.refineActiveWhiteKeyAlley(rig, ch, scaleX, invScaleX, phis[i], true);
        }
      }
    };

    syncPalmPose();
    solveActiveFingers();

    if (rig.hasActive) {
      const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
      const minZReachLim = this.computeMinAllowedPalmZ(rig, true);
      const maxZLim = this.computeMaxAllowedPalmZ(rig);
      const evalActiveScore = () => {
        let maxFloat = 0;
        let maxErrX = 0;
        let worstDx = 0;
        let worstTipZ = 0;
        let anyClamped = false;
        let anyCramped = false;
        let zFrontPull = 0;
        let zBackPush = 0;
        let zFwdRoom = Infinity;
        let zBackRoom = Infinity;
        let oobZ = 0;
        let maxBlkClip = 0;
        let worstBlkDx = 0;
        let thumbBlackClip = false;
        let thumbBlackOob = false;
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (!ch.isActive || ch.lastActiveMidi === null) continue;
          const spec = getCachedKeySpec(ch.lastActiveMidi);
          const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
          const flt = tipBot - ch.lastStrikeY - 0.035;
          if (flt > maxFloat) maxFloat = flt;
          const dx = spec.x - ch.lastTipWorld.x;
          const overX = Math.abs(dx) - WHITE_KEY_PITCH * 0.288;
          if (overX > maxErrX) {
            maxErrX = overX;
            worstDx = dx;
            worstTipZ = ch.lastTipWorld.z;
          }
          const totalScene = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
          const tipDist = ch.lastTipWorld.distanceTo(ch.lastJ0World);
          if (
            Math.abs(ch.lastTipWorld.y - (ch.lastStrikeY + ACTIVE_TIP_Y_PAD[ch.finger])) > 0.012 ||
            tipDist >= totalScene * 0.965
          ) {
            anyClamped = true;
          }
          if (overX > 0 && (tipDist < totalScene * 0.74 || ch.lastJ0World.z - ch.lastTipWorld.z < 0.28)) {
            anyCramped = true;
          }
          if (spec.isBlack) {
            const frontLim = KEY_BACK_Z + BLACK_KEY_DEPTH - 0.008;
            const backLim = KEY_BACK_Z + 0.085;
            zFwdRoom = Math.min(zFwdRoom, frontLim - ch.lastTipWorld.z);
            zBackRoom = Math.min(zBackRoom, ch.lastTipWorld.z - backLim);
            if (ch.lastTipWorld.z < backLim) {
              const d = KEY_BACK_Z + 0.13 - ch.lastTipWorld.z;
              if (d > zBackPush) zBackPush = d;
              oobZ += backLim - ch.lastTipWorld.z;
            } else if (ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005) {
              const d = KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 - ch.lastTipWorld.z;
              if (d < zFrontPull) zFrontPull = d;
              oobZ += ch.lastTipWorld.z - (KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005);
              if (ch.isThumb) thumbBlackOob = true;
            }
          } else {
            const frontLim = KEY_FRONT_Z - 0.032;
            const backLim = KEY_BACK_Z + 0.145;
            zFwdRoom = Math.min(zFwdRoom, frontLim - ch.lastTipWorld.z);
            zBackRoom = Math.min(zBackRoom, ch.lastTipWorld.z - backLim);
            const rX = SIDE_CLIP_RX[ch.finger];
            const rZ = SIDE_CLIP_RZ[ch.finger];
            const hitT = measureBlackKeySidePen(ch.lastTipWorld.x, ch.lastTipWorld.y, ch.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[ch.finger] * 0.85, rZ, this.tmpSidePenT);
            const hit2 = measureBlackKeySidePen(ch.lastJ2World.x, ch.lastJ2World.y, ch.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[ch.finger] * 0.85, rZ * 0.85, this.tmpSidePen2);
            const hit1 = measureBlackKeySidePen(ch.lastJ1World.x, ch.lastJ1World.y, ch.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[ch.finger] * 0.85, rZ * 0.85, this.tmpSidePen1);
            const blkPen = Math.max(hitT.pen, hit2.pen, hit1.pen);
            if (blkPen > maxBlkClip) {
              maxBlkClip = blkPen;
              const refHit = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? hit2 : hitT.pen >= hit1.pen ? hitT : hit1;
              const refX = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? ch.lastJ2World.x : hitT.pen >= hit1.pen ? ch.lastTipWorld.x : ch.lastJ1World.x;
              worstBlkDx = refHit.targetX - refX;
            }
            if (ch.lastTipWorld.z < backLim) {
              const d = KEY_BACK_Z + 0.19 - ch.lastTipWorld.z;
              if (d > zBackPush) zBackPush = d;
              oobZ += backLim - ch.lastTipWorld.z;
            } else if (ch.lastTipWorld.z > KEY_FRONT_Z - 0.03) {
              const d = KEY_FRONT_Z - 0.08 - ch.lastTipWorld.z;
              if (d < zFrontPull) zFrontPull = d;
              oobZ += ch.lastTipWorld.z - (KEY_FRONT_Z - 0.03);
            } else if (blkPen > 0.0115) {
              zBackPush = Math.max(zBackPush, 0.085);
              if (ch.isThumb) thumbBlackClip = true;
            }
          }
        }
        let zFix = 0;
        if (zFrontPull < -1e-4) {
          zFix = Math.max(-Math.max(0, zBackRoom), zFrontPull);
        } else if (zBackPush > 1e-4 && zFwdRoom > 0.005) {
          zFix = Math.min(zFwdRoom, zBackPush);
        }
        const blkPenalty = Math.max(0, maxBlkClip - 0.0114) * 18;
        const score = maxFloat * 10 + maxErrX * 14 + oobZ * 24 + blkPenalty + Math.abs(zFix) * 4;
        return {
          maxFloat,
          maxErrX,
          worstDx,
          worstTipZ,
          anyClamped,
          anyCramped,
          zFix,
          oobZ,
          maxBlkClip,
          worstBlkDx,
          thumbBlackClip,
          thumbBlackOob,
          score,
        };
      };
      let m = evalActiveScore();
      let bestScore = m.score;
      let bestPx = rig.palmCenter.x, bestPy = rig.palmCenter.y, bestPz = rig.palmCenter.z;
      let bestYaw = rig.currentYaw, bestSpread = spreadX;
      for (let fixIter = 0; fixIter < 6; fixIter++) {
        if (m.maxFloat <= 0 && m.maxErrX <= 0 && m.oobZ <= 0 && m.maxBlkClip <= 0.0114 && Math.abs(m.zFix) < 1e-4) break;
        const dropY = Math.max(
          m.maxFloat > 0 ? m.maxFloat + 0.035 : 0,
          m.maxErrX > 0 && (m.anyClamped || fixIter >= 1) ? Math.min(0.065, m.maxErrX * 0.9 + 0.035) : 0,
          m.thumbBlackOob ? 0.055 : 0,
        );
        if (dropY > 0) rig.palmCenter.y = Math.max(floorY, rig.palmCenter.y - dropY);
        if (m.thumbBlackOob) {
          rig.palmCenter.z = Math.max(minZReachLim, rig.palmCenter.z - 0.085);
          if (Math.abs(rig.currentYaw) > 0.03) rig.currentYaw *= 0.42;
        } else if (m.thumbBlackClip && rig.currentYaw * rig.sign < -0.02) {
          rig.currentYaw *= 0.42;
        } else if (m.maxBlkClip > 0.0115 && m.maxErrX <= 0 && m.oobZ <= 0) {
          if (Math.abs(rig.currentYaw) > 0.04 && fixIter === 0) {
            rig.currentYaw *= 0.45;
          } else if (Math.abs(m.worstBlkDx) > 1e-3) {
            // Gently pivot wrist or widen spread & shift palm toward the safe white-key alley
            if (spreadX < MAX_PALM_SPREAD_X) {
              rig.currentPalmSpreadX = MAX_PALM_SPREAD_X;
              spreadX = MAX_PALM_SPREAD_X;
              scaleX = HAND_SCALE * spreadX;
              invScaleX = 1 / scaleX;
            }
            if (!lockPalmX) {
              rig.palmCenter.x += THREE.MathUtils.clamp(m.worstBlkDx * 0.85, -0.14, 0.14);
            } else {
              rig.currentYaw = THREE.MathUtils.clamp(
                rig.currentYaw - Math.sign(m.worstBlkDx) * 0.045,
                -0.22,
                0.22,
              );
            }
          }
        }
        if (m.anyCramped) {
          rig.palmCenter.z = Math.min(maxZLim, rig.palmCenter.z + 0.08);
          rig.currentYaw *= 0.6;
        } else if (m.maxErrX > 0 && m.anyClamped && (m.worstTipZ < -0.25 || lockPalmX)) {
          rig.palmCenter.z = Math.max(minZReachLim, rig.palmCenter.z - (lockPalmX ? 0.085 : 0.07));
        }
        if (m.maxErrX > 0) {
          if (spreadX < MAX_PALM_SPREAD_X) {
            rig.currentPalmSpreadX = MAX_PALM_SPREAD_X;
            spreadX = MAX_PALM_SPREAD_X;
            scaleX = HAND_SCALE * spreadX;
            invScaleX = 1 / scaleX;
          }
          if (!lockPalmX) {
            rig.palmCenter.x += m.worstDx * 0.78;
            if (!m.anyCramped && Math.abs(rig.currentYaw) > 0.04) rig.currentYaw *= 0.55;
          }
        }
        if (Math.abs(m.zFix) >= 1e-4) {
          const zLoClamp = m.zFix < 0 ? KEY_BACK_Z + 0.85 : minZReachLim;
          rig.palmCenter.z = THREE.MathUtils.clamp(rig.palmCenter.z + m.zFix, zLoClamp, maxZLim);
        }
        if (!lockPalmX) {
          let coneFix = this.computeSplayConeInterval(rig, spreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
          if (coneFix.loX > coneFix.hiX && (m.maxErrX > 0 || m.maxBlkClip > 0.0115)) {
            let bestGap = coneFix.loX - coneFix.hiX;
            let candBestYaw = rig.currentYaw;
            for (let k = -6; k <= 6; k++) {
              const cy = k * 0.04;
              const c = this.computeSplayConeInterval(rig, spreadX, cy, rig.palmCenter.z, rig.palmCenter.y, zBias);
              const g = Math.max(0, c.loX - c.hiX);
              if (g < bestGap - 1e-4) {
                bestGap = g;
                candBestYaw = cy;
                coneFix = c;
              }
            }
            rig.currentYaw = candBestYaw;
          }
          if (coneFix.loX <= coneFix.hiX) {
            rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, coneFix.loX, coneFix.hiX);
          } else {
            rig.palmCenter.x = 0.5 * (coneFix.loX + coneFix.hiX);
          }
        }
        syncPalmPose();
        solveActiveFingers();
        m = evalActiveScore();
        if (m.score < bestScore - 1e-5) {
          bestScore = m.score;
          bestPx = rig.palmCenter.x; bestPy = rig.palmCenter.y; bestPz = rig.palmCenter.z;
          bestYaw = rig.currentYaw; bestSpread = spreadX;
        }
      }
      // If black-key side clip or active key error (> 0.293k) still persists, sweep palm Z, Y drop, and X/yaw offsets
      if ((m.maxBlkClip > 0.0115 || m.maxErrX > WHITE_KEY_PITCH * 0.005) && !lockPalmX) {
        const baseX = bestPx, baseY = bestPy, baseZ = bestPz, baseYaw = bestYaw;
        const yDrops = baseY > floorY + 0.10 ? [0, -0.14, -0.26] : [0];
        const zShifts = [0, 0.10, 0.22, 0.34, -0.08];
        const refDx = m.maxBlkClip > 0.0115 ? m.worstBlkDx : m.worstDx;
        const xShifts = [0, refDx, refDx * 1.5, 0.09, -0.09];
        const yawTries = [0, 0.08, -0.08, 0.16, -0.16];
        for (const dy of yDrops) {
          const cyPos = Math.max(floorY, baseY + dy);
          for (const dz of zShifts) {
            const cz = THREE.MathUtils.clamp(baseZ + dz, minZReachLim, maxZLim);
            for (const dyaw of yawTries) {
              const cy = THREE.MathUtils.clamp(baseYaw + dyaw, -0.22, 0.22);
              for (const dx of xShifts) {
                rig.palmCenter.set(baseX + dx, cyPos, cz);
                rig.currentYaw = cy;
                rig.currentPalmSpreadX = MAX_PALM_SPREAD_X;
                spreadX = MAX_PALM_SPREAD_X;
                scaleX = HAND_SCALE * spreadX;
                invScaleX = 1 / scaleX;
                syncPalmPose();
                solveActiveFingers();
                const mc = evalActiveScore();
                if (mc.score < bestScore - 1e-5) {
                  bestScore = mc.score;
                  bestPx = rig.palmCenter.x; bestPy = rig.palmCenter.y; bestPz = rig.palmCenter.z;
                  bestYaw = rig.currentYaw; bestSpread = spreadX;
                  m = mc;
                  if (mc.maxBlkClip <= 0.0114 && mc.maxErrX <= 0 && mc.oobZ <= 0 && mc.maxFloat <= 0) break;
                }
              }
              if (m.maxBlkClip <= 0.0114 && m.maxErrX <= 0 && m.oobZ <= 0 && m.maxFloat <= 0) break;
            }
            if (m.maxBlkClip <= 0.0114 && m.maxErrX <= 0 && m.oobZ <= 0 && m.maxFloat <= 0) break;
          }
          if (m.maxBlkClip <= 0.0114 && m.maxErrX <= 0 && m.oobZ <= 0 && m.maxFloat <= 0) break;
        }
      }
      if (m.score > bestScore + 1e-5) {
        rig.palmCenter.set(bestPx, bestPy, bestPz);
        rig.currentYaw = bestYaw;
        rig.currentPalmSpreadX = bestSpread;
        spreadX = bestSpread;
        scaleX = HAND_SCALE * spreadX;
        invScaleX = 1 / scaleX;
        syncPalmPose();
        solveActiveFingers();
        m = evalActiveScore();
      }
      // If a non-zero zBias caused active key error > 0.298 keys or residual black clip, relax zBias to 0 only if it improves
      if (zBias !== 0 && !lockPalmX && (m.maxErrX > WHITE_KEY_PITCH * 0.010 || m.maxBlkClip > 0.0115)) {
        const savedX = rig.palmCenter.x, savedY = rig.palmCenter.y, savedZ = rig.palmCenter.z;
        const savedYaw = rig.currentYaw, savedSpread = rig.currentPalmSpreadX;
        const savedErrX = m.maxErrX, savedBlk = m.maxBlkClip;
        this.reSolveRigForPalm(rig, otherRig, 0, false);
        let postErrX = 0;
        let postBlk = 0;
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (!ch.isActive || ch.lastActiveMidi === null) continue;
          const spec = getCachedKeySpec(ch.lastActiveMidi);
          const overX = Math.abs(spec.x - ch.lastTipWorld.x) - WHITE_KEY_PITCH * 0.288;
          if (overX > postErrX) postErrX = overX;
          if (!spec.isBlack) {
            const blk = checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, ch.finger);
            if (blk > postBlk) postBlk = blk;
          }
        }
        if (postErrX >= savedErrX - 1e-4 && postBlk >= savedBlk - 1e-4) {
          rig.palmCenter.set(savedX, savedY, savedZ);
          rig.currentYaw = savedYaw;
          rig.currentPalmSpreadX = savedSpread;
          this.reSolveRigForPalm(rig, otherRig, zBias, true);
        }
        return;
      }
      this.resolveActiveActiveCapsuleHits(rig, scaleX, invScaleX, phis);
      spreadX = rig.currentPalmSpreadX;
      scaleX = HAND_SCALE * spreadX;
      invScaleX = 1 / scaleX;
    }
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      if (ch.isActive) continue;
      this.tmpSolvedTipLocal.copy(ch.currentTipLocal);
      if (ch.isThumb) {
        this.tmpClearWorld
          .set(this.tmpSolvedTipLocal.x * scaleX, this.tmpSolvedTipLocal.y * HAND_SCALE, this.tmpSolvedTipLocal.z * HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        const maxOff = WHITE_KEY_PITCH * 4.1;
        const clampedX = THREE.MathUtils.clamp(this.tmpClearWorld.x, rig.palmCenter.x - maxOff, rig.palmCenter.x + maxOff);
        if (Math.abs(clampedX - this.tmpClearWorld.x) > 1e-5) {
          this.tmpClearWorld.x = clampedX;
          this.tmpSolvedTipLocal.copy(this.tmpClearWorld).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        }
      }
      this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[i]);
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[i]);
      this.applyIdleFingerClearance(rig, ch, phis[i], scaleX, invScaleX, margins[i]);
      this.cacheChainWorldJoints(rig, ch, scaleX);
    }
    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      const idx = ch.finger - 1;
      if (rig.auraVisible[idx]) {
        const auraY = ch.isActive
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.05);
        rig.auraX[idx] = ch.lastTipWorld.x;
        rig.auraY[idx] = auraY;
        rig.auraZ[idx] = ch.lastTipWorld.z;
      }
      if (rig.badgeVisible[idx] && ch.isActive && !rig.chordBadge) {
        rig.badgeX[idx] = ch.lastTipWorld.x;
        rig.badgeY[idx] = Math.max(ch.lastTipWorld.y + 0.34, ch.lastJ1World.y + 0.2);
        rig.badgeZ[idx] = ch.lastTipWorld.z - 0.02;
      }
    }
  }

  private enforceTwoHand3DClearance(left: HandRig, right: HandRig, isPlaying = false, _dt = 1 / 60): void {
    // Keep Pass 4 stateless (frame-rate invariant across 60Hz/165Hz) — no dt-dependent shift clamp
    const idleIdleMaxShiftX = Infinity;
    const isTrueCrossing =
      left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;
    if (!isTrueCrossing && right.palmCenter.x - left.palmCenter.x > 3.1) {
      this.lastPass4UpperHand = null;
      return;
    }
    const leftHold = left.holdDurationSec ?? 0;
    const rightHold = right.holdDurationSec ?? 0;
    const leftLocked =
      this.leftTrajState?.regime === 'SUSTAIN_LOCK' ||
      this.leftTrajState?.regime === 'SAME_KEY_REATTACK';
    const rightLocked =
      this.rightTrajState?.regime === 'SUSTAIN_LOCK' ||
      this.rightTrajState?.regime === 'SAME_KEY_REATTACK';
    const leftPlanted =
      (isPlaying && left.hasActive && leftHold > 0.08 && leftHold > rightHold + 0.06) ||
      (leftLocked && !rightLocked);
    const rightPlanted =
      (isPlaying && right.hasActive && rightHold > 0.08 && rightHold > leftHold + 0.06) ||
      (rightLocked && !leftLocked);

    const findWorstCollision = () => this.findWorstTwoHandCollision(left, right);

    const tuckIdleFinger = (rig: HandRig, otherRig: HandRig, idx: number, pen: number) => {
      const ch = rig.chains[idx];
      const spreadX = rig.currentPalmSpreadX;
      const scaleX = HAND_SCALE * spreadX;
      const invScaleX = 1 / scaleX;
      const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
      const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      this.tmpVecB.copy(ch.lastTipWorld);
      const awayDir =
        rig.hasActive && otherRig.hasActive
          ? rig.activeMeanX >= otherRig.activeMeanX
            ? 1
            : -1
          : rig.palmCenter.x >= otherRig.palmCenter.x
            ? 1
            : -1;
      const sameAsSign = awayDir === rig.sign;
      const guardNeighbor = sameAsSign
        ? idx < 4
          ? rig.chains[idx + 1]
          : null
        : idx > 0
          ? rig.chains[idx - 1]
          : null;
      const thumbTuckBehind = ch.isThumb && sameAsSign && guardNeighbor !== null;
      if ((thumbTuckBehind || (otherRig.palmCenter.y > rig.palmCenter.y + 0.22 && pen > 0.015)) && guardNeighbor && !guardNeighbor.isActive) {
        const gIdx = guardNeighbor.finger - 1;
        const gOuter = gIdx + 1 < 5 ? rig.chains[gIdx + 1] : null;
        const gMaxX = gOuter ? gOuter.lastTipWorld.x - awayDir * (MIN_ADJ_TIP_GAP_X + 0.02) : awayDir * 1e6;
        const gWantX = guardNeighbor.lastTipWorld.x + awayDir * (pen + 0.14);
        this.tmpVecB.copy(guardNeighbor.lastTipWorld);
        this.tmpVecB.x = awayDir === 1 ? Math.min(gWantX, gMaxX) : Math.max(gWantX, gMaxX);
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        this.liftIdleTipLocalAboveKeys(rig, guardNeighbor.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[gIdx]);
        const gMaxSplay = ACTIVE_MAX_SPLAY_RAD[guardNeighbor.finger] - 0.02;
        this.solveFingerChain(rig, guardNeighbor, this.tmpSolvedTipLocal, phis[gIdx], gMaxSplay);
        this.applyIdleFingerClearance(rig, guardNeighbor, phis[gIdx], scaleX, invScaleX, margins[gIdx], gMaxSplay);
        this.cacheChainWorldJoints(rig, guardNeighbor, scaleX);
        this.tmpVecB.copy(ch.lastTipWorld);
      }
      const guardMargin = thumbTuckBehind ? 0.025 : MIN_ADJ_TIP_GAP_X + 0.02;
      const maxOutX = guardNeighbor
        ? guardNeighbor.lastTipWorld.x - awayDir * guardMargin
        : awayDir * 1e6;
      const wantX = this.tmpVecB.x + awayDir * (pen + 0.08 * THREE.MathUtils.smoothstep(pen, 0.004, 0.025));
      const clampedX = awayDir === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
      const finalX = ch.isThumb
        ? THREE.MathUtils.clamp(clampedX, rig.palmCenter.x - WHITE_KEY_PITCH * 4.15, rig.palmCenter.x + WHITE_KEY_PITCH * 4.15)
        : clampedX;
      const blocked = Math.abs(wantX - finalX) > 1e-3;
      const penRamp = THREE.MathUtils.smoothstep(pen, 0.004, 0.025);
      const oppIsOverhead = otherRig.palmCenter.y > rig.palmCenter.y + 0.22;
      if (blocked && oppIsOverhead && !ch.isThumb) {
        const altDir = -awayDir;
        const altSameAsSign = altDir === rig.sign;
        const altGuard = altSameAsSign
          ? idx < 4
            ? rig.chains[idx + 1]
            : null
          : idx > 0
            ? rig.chains[idx - 1]
            : null;
        const candAltX = this.tmpVecB.x + altDir * (pen + 0.14 * penRamp);
        const oppHasCloseActive = otherRig.activeNotes.some(
          (n) => Math.abs(getCachedKeySpec(n.midi).x - candAltX) < WHITE_KEY_PITCH * 1.4,
        );
        if ((!altGuard || !altGuard.isActive) && !oppHasCloseActive) {
          this.tmpVecB.x = candAltX;
        } else {
          this.tmpVecB.x = finalX;
        }
      } else {
        this.tmpVecB.x = finalX;
      }
      if (oppIsOverhead && !ch.isThumb) {
        this.tmpVecB.y = Math.max(
          WHITE_KEY_TOP_Y + 0.16,
          Math.min(
            this.tmpVecB.y - (blocked ? 0.24 : 0.14) * penRamp,
            otherRig.palmCenter.y - 0.36,
          ),
        );
      } else if (oppIsOverhead) {
        this.tmpVecB.y = Math.max(
          WHITE_KEY_TOP_Y + 0.16,
          this.tmpVecB.y - (blocked ? 0.18 : 0.10) * penRamp,
        );
      } else {
        this.tmpVecB.y += pen + (blocked ? 0.26 : 0.14) * penRamp;
      }
      if (thumbTuckBehind && guardNeighbor) {
        const innerBlockedByOpp = otherRig.chains.some(
          (oc) => oc.isActive && Math.abs(oc.lastTipWorld.x - guardNeighbor.lastTipWorld.x) < WHITE_KEY_PITCH * 1.45,
        );
        if (guardNeighbor.isActive) {
          if (oppIsOverhead && !guardNeighbor.lastIsBlack && guardNeighbor.lastJ2World.y < WHITE_KEY_TOP_Y + 0.22) {
            // Keep thumb on thumb-side & pull forward instead of crossing behind a low white-key neighbor
            const wantSideX = guardNeighbor.lastTipWorld.x - rig.sign * (WHITE_KEY_PITCH * 0.50);
            this.tmpVecB.x = THREE.MathUtils.lerp(this.tmpVecB.x, wantSideX, penRamp);
            this.tmpVecB.z = THREE.MathUtils.lerp(
              this.tmpVecB.z,
              Math.max(this.tmpVecB.z + 0.20 * penRamp, KEY_FRONT_Z + 0.02, guardNeighbor.lastTipWorld.z + 0.44),
              penRamp,
            );
            this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.155, penRamp);
          } else if (oppIsOverhead && innerBlockedByOpp) {
            const wantSafeX = !rig.hasCrossover
              ? guardNeighbor.lastTipWorld.x - rig.sign * 0.03
              : guardNeighbor.lastTipWorld.x + awayDir * 0.08;
            this.tmpVecB.x = THREE.MathUtils.lerp(this.tmpVecB.x, wantSafeX, penRamp);
            const wantSafeZ = Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * penRamp, KEY_FRONT_Z - 0.05);
            this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, wantSafeZ, penRamp);
            const safeLowY = guardNeighbor.lastIsBlack
              ? Math.max(WHITE_KEY_TOP_Y + 0.38, guardNeighbor.lastTipWorld.y + 0.28, guardNeighbor.lastJ1World.y + 0.24, guardNeighbor.lastJ0World.y + 0.25)
              : Math.max(WHITE_KEY_TOP_Y + 0.165, guardNeighbor.lastTipWorld.y + 0.185);
            this.tmpVecB.y = Math.max(safeLowY, THREE.MathUtils.lerp(this.tmpVecB.y, safeLowY, penRamp));
          } else {
            const clampedInnerX =
              awayDir === 1
                ? Math.min(this.tmpVecB.x, guardNeighbor.lastTipWorld.x - rig.sign * 0.065)
                : Math.max(this.tmpVecB.x, guardNeighbor.lastTipWorld.x - rig.sign * 0.065);
            this.tmpVecB.x = THREE.MathUtils.lerp(this.tmpVecB.x, clampedInnerX, penRamp);
            const wantInnerZ = oppIsOverhead
              ? Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * penRamp, guardNeighbor.lastTipWorld.z + 0.46)
              : Math.min(KEY_FRONT_Z - 0.04, Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * penRamp, guardNeighbor.lastJ1World.z + 0.42));
            this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, wantInnerZ, penRamp);
            const wantInnerY = oppIsOverhead
              ? Math.max(WHITE_KEY_TOP_Y + 0.36, guardNeighbor.lastTipWorld.y + 0.31, guardNeighbor.lastJ1World.y + 0.24, guardNeighbor.lastJ0World.y + 0.25)
              : Math.max(WHITE_KEY_TOP_Y + 0.34, guardNeighbor.lastTipWorld.y + 0.25, guardNeighbor.lastJ1World.y + 0.24, guardNeighbor.lastJ0World.y + 0.25, this.tmpVecB.y);
            this.tmpVecB.y = Math.max(
              oppIsOverhead ? guardNeighbor.lastTipWorld.y + 0.18 : guardNeighbor.lastTipWorld.y + 0.24,
              THREE.MathUtils.lerp(this.tmpVecB.y, wantInnerY, penRamp),
            );
          }
        } else if (oppIsOverhead) {
          const tuckLowY = WHITE_KEY_TOP_Y + 0.145;
          const wantOvrX = !rig.hasCrossover
            ? finalX
            : guardNeighbor.lastJ2World.y - tuckLowY >= 0.05
              ? guardNeighbor.lastTipWorld.x + awayDir * 0.14
              : finalX;
          this.tmpVecB.x = THREE.MathUtils.lerp(this.tmpVecB.x, wantOvrX, penRamp);
          const wantOvrZ = Math.max(this.tmpVecB.z + 0.44, KEY_FRONT_Z - 0.06);
          this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, wantOvrZ, penRamp);
          this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, tuckLowY, penRamp);
        } else if (rig.palmCenter.y > otherRig.palmCenter.y + 0.18) {
          const wantHighZ = Math.max(
            this.tmpVecB.z + (blocked ? 0.24 : 0.16) * penRamp,
            guardNeighbor.lastTipWorld.z + 0.22 * penRamp,
          );
          this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, wantHighZ, penRamp);
          const wantHighY = Math.max(
            this.tmpVecB.y + pen + 0.12 * penRamp,
            guardNeighbor.lastJ0World.y - 0.02,
          );
          this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, wantHighY, penRamp);
        } else {
          const wantOtherZ = Math.min(
            KEY_FRONT_Z - 0.04,
            Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * penRamp, KEY_BACK_Z + BLACK_KEY_DEPTH + 0.10),
          );
          this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, wantOtherZ, penRamp);
          const wantOtherY = Math.max(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.20);
          this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, wantOtherY, penRamp);
        }
      } else if (oppIsOverhead) {
        const zWant = Math.max(
          this.tmpVecB.z + (blocked ? 0.52 : 0.45) * penRamp,
          KEY_FRONT_Z - 0.28,
        );
        this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, Math.min(zWant, ch.lastJ0World.z - 0.28), penRamp);
      } else {
        this.tmpVecB.z += (blocked ? 0.18 : 0.12) * penRamp;
      }
      if (rig.palmCenter.y > otherRig.palmCenter.y + 0.18) {
        this.tmpVecB.y = Math.max(this.tmpVecB.y, otherRig.palmCenter.y + 0.22, ch.lastJ0World.y + 0.14);
        this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - 0.72);
      }
      if (ch.isThumb && guardNeighbor?.isActive && guardNeighbor.lastIsBlack && this.tmpVecB.y >= guardNeighbor.lastJ0World.y + 0.14) {
        const minReach = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * 0.75 * HAND_SCALE;
        const dyJ = this.tmpVecB.y - ch.lastJ0World.y;
        const dxJ = this.tmpVecB.x - ch.lastJ0World.x;
        const remZ = Math.sqrt(Math.max(0.16, minReach * minReach - dyJ * dyJ - dxJ * dxJ));
        this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - remZ);
      }
      this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx]);
      const tuckMaxSplay = ch.isThumb ? ACTIVE_MAX_SPLAY_RAD[1] : ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02;
      const tuckPhi = oppIsOverhead && !ch.isThumb ? Math.max(phis[idx], 1.15) : phis[idx];
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, tuckPhi, tuckMaxSplay);
      this.applyIdleFingerClearance(rig, ch, tuckPhi, scaleX, invScaleX, margins[idx], tuckMaxSplay);
      this.cacheChainWorldJoints(rig, ch, scaleX);
      if (thumbTuckBehind && guardNeighbor) {
        const innerBlockedByOpp = otherRig.chains.some(
          (oc) => oc.isActive && Math.abs(oc.lastTipWorld.x - guardNeighbor.lastTipWorld.x) < WHITE_KEY_PITCH * 1.45,
        );
        const rT = PHALANX_CAPSULE_R[1];
        const rG = PHALANX_CAPSULE_R[guardNeighbor.finger];
        this.tmpVecA.lerpVectors(guardNeighbor.lastJ0World, guardNeighbor.lastJ1World, 0.45);
        const s0Pen = Math.max(
          rT[1] + rG[0] + 0.014 - segSegDist3D(ch.lastJ1World, ch.lastJ2World, this.tmpVecA, guardNeighbor.lastJ1World),
          rT[2] + rG[0] + 0.014 - segSegDist3D(ch.lastJ2World, ch.lastTipWorld, this.tmpVecA, guardNeighbor.lastJ1World),
        );
        if (s0Pen > 0.002) {
          const s0Ramp = THREE.MathUtils.smoothstep(s0Pen, 0.002, 0.020);
          if (guardNeighbor.isActive) {
            if (oppIsOverhead && innerBlockedByOpp) {
              const safeLowY = guardNeighbor.lastIsBlack
                ? Math.max(WHITE_KEY_TOP_Y + 0.38, guardNeighbor.lastTipWorld.y + 0.28, guardNeighbor.lastJ1World.y + 0.24, guardNeighbor.lastJ0World.y + 0.25)
                : Math.max(WHITE_KEY_TOP_Y + 0.165, guardNeighbor.lastTipWorld.y + 0.185);
              this.tmpVecB.set(
                THREE.MathUtils.lerp(ch.lastTipWorld.x, guardNeighbor.lastTipWorld.x + awayDir * 0.10, s0Ramp),
                Math.max(safeLowY, THREE.MathUtils.lerp(ch.lastTipWorld.y, safeLowY, s0Ramp)),
                THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.24, KEY_FRONT_Z - 0.05), s0Ramp),
              );
            } else if (!oppIsOverhead && guardNeighbor.lastIsBlack && guardNeighbor.lastJ0World.y >= WHITE_KEY_TOP_Y + 0.34) {
              const lowClearY = Math.max(WHITE_KEY_TOP_Y + 0.155, Math.min(guardNeighbor.lastJ1World.y - 0.17, guardNeighbor.lastJ0World.y - 0.19));
              const minT = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * 0.76 * HAND_SCALE;
              const wx = THREE.MathUtils.lerp(ch.lastTipWorld.x, guardNeighbor.lastTipWorld.x - rig.sign * (WHITE_KEY_PITCH * 0.90), s0Ramp);
              const dyJ = lowClearY - ch.lastJ0World.y;
              const dxJ = wx - ch.lastJ0World.x;
              const minZSpan = Math.sqrt(Math.max(0.16, minT * minT - dyJ * dyJ - dxJ * dxJ));
              this.tmpVecB.set(
                wx,
                lowClearY,
                Math.min(KEY_FRONT_Z + 0.04, ch.lastJ0World.z - minZSpan),
              );
            } else {
              this.tmpVecB.set(
                THREE.MathUtils.lerp(ch.lastTipWorld.x, guardNeighbor.lastTipWorld.x - rig.sign * 0.075, s0Ramp),
                THREE.MathUtils.lerp(ch.lastTipWorld.y, Math.max(WHITE_KEY_TOP_Y + 0.37, guardNeighbor.lastTipWorld.y + 0.315, guardNeighbor.lastJ1World.y + 0.24, guardNeighbor.lastJ0World.y + 0.25), s0Ramp),
                THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.24, KEY_FRONT_Z - 0.06), s0Ramp),
              );
            }
          } else if (rig.palmCenter.y > otherRig.palmCenter.y + 0.18) {
            this.tmpVecB.set(
              THREE.MathUtils.lerp(ch.lastTipWorld.x, guardNeighbor.lastTipWorld.x + rig.sign * 0.12, s0Ramp),
              THREE.MathUtils.lerp(ch.lastTipWorld.y, Math.max(WHITE_KEY_TOP_Y + 0.24, rig.palmCenter.y - 0.08, guardNeighbor.lastJ0World.y - 0.02), s0Ramp),
              THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.18, guardNeighbor.lastTipWorld.z + 0.20), s0Ramp),
            );
          } else {
            this.tmpVecB.set(
              THREE.MathUtils.lerp(ch.lastTipWorld.x, guardNeighbor.lastTipWorld.x + rig.sign * 0.14, s0Ramp),
              Math.max(ch.lastTipWorld.y, WHITE_KEY_TOP_Y + 0.20),
              THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.min(KEY_FRONT_Z - 0.04, Math.max(ch.lastTipWorld.z + s0Pen + 0.22, KEY_FRONT_Z - 0.08)), s0Ramp),
            );
          }
          if (rig.palmCenter.y > otherRig.palmCenter.y + 0.18) {
          this.tmpVecB.y = Math.max(this.tmpVecB.y, otherRig.palmCenter.y + 0.22, ch.lastJ0World.y + 0.14);
          this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - 0.72);
        }
        if (ch.isThumb && guardNeighbor?.isActive && guardNeighbor.lastIsBlack && this.tmpVecB.y >= guardNeighbor.lastJ0World.y + 0.14) {
          const minReach = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * 0.75 * HAND_SCALE;
          const dyJ = this.tmpVecB.y - ch.lastJ0World.y;
          const dxJ = this.tmpVecB.x - ch.lastJ0World.x;
          const remZ = Math.sqrt(Math.max(0.16, minReach * minReach - dyJ * dyJ - dxJ * dxJ));
          this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - remZ);
        }
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx]);
          this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, tuckPhi, tuckMaxSplay);
          this.applyIdleFingerClearance(rig, ch, tuckPhi, scaleX, invScaleX, margins[idx], tuckMaxSplay);
          this.cacheChainWorldJoints(rig, ch, scaleX);
        }
      }
      if (thumbTuckBehind && guardNeighbor && !guardNeighbor.isActive && !oppIsOverhead) {
        const gIdx = guardNeighbor.finger - 1;
        this.tmpVecB.copy(guardNeighbor.lastTipWorld);
        this.tmpVecB.x = Math.max(this.tmpVecB.x * rig.sign, (ch.lastTipWorld.x + rig.sign * 0.08) * rig.sign) * rig.sign;
        this.tmpVecB.y = Math.max(this.tmpVecB.y, ch.lastTipWorld.y + 0.25);
        this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastTipWorld.z - 0.16);
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        this.liftIdleTipLocalAboveKeys(rig, guardNeighbor.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[gIdx]);
        const gMaxSplay = ACTIVE_MAX_SPLAY_RAD[guardNeighbor.finger] - 0.02;
        this.solveFingerChain(rig, guardNeighbor, this.tmpSolvedTipLocal, phis[gIdx], gMaxSplay);
        this.applyIdleFingerClearance(rig, guardNeighbor, phis[gIdx], scaleX, invScaleX, margins[gIdx], gMaxSplay);
        this.cacheChainWorldJoints(rig, guardNeighbor, scaleX);
        if (Math.abs(guardNeighbor.lastTipWorld.y - ch.lastTipWorld.y) < 0.175) {
          this.tmpVecB.copy(ch.lastTipWorld);
          this.tmpVecB.y = Math.min(this.tmpVecB.y, guardNeighbor.lastTipWorld.y - 0.185);
          this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx]);
          this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, tuckPhi, tuckMaxSplay);
          this.applyIdleFingerClearance(rig, ch, tuckPhi, scaleX, invScaleX, margins[idx], tuckMaxSplay);
          this.cacheChainWorldJoints(rig, ch, scaleX);
        }
      }
      this.enforceInterFingerSeparation(
        rig,
        otherRig,
        scaleX,
        invScaleX,
        margins,
        phis,
        rig.hasCrossover && oppIsOverhead,
        oppIsOverhead,
        thumbTuckBehind,
      );
      // Collision-aware idle-finger rescue: if the heuristic tuck didn't clear the two-hand hit
      // (e.g. ducking under an overhead hand into its active key-pressing finger), test 4 clean
      // 3D poses (outward-high, outward-low, deep-high, front-high) and pick the best non-crossing one.
      const afterHeuristic = findWorstCollision();
      const stillHittingThis =
        afterHeuristic.worstPen > 0.008 &&
        ((rig.hand === 'left' && afterHeuristic.fL === idx) || (rig.hand === 'right' && afterHeuristic.fR === idx));
      if (stillHittingThis && !ch.isActive) {
        const evalSelfPenForIdx = (): number => {
          let worst = 0;
          const rA = PHALANX_CAPSULE_R[ch.finger];
          const sign = rig.sign;
          for (let k = 0; k < 5; k++) {
            if (k === idx) continue;
            const o = rig.chains[k];
            const rB = PHALANX_CAPSULE_R[o.finger];
            const adj = Math.abs(k - idx) === 1;
            const d11 = segSegDist3D(ch.lastJ1World, ch.lastJ2World, o.lastJ1World, o.lastJ2World);
            const d22 = segSegDist3D(ch.lastJ2World, ch.lastTipWorld, o.lastJ2World, o.lastTipWorld);
            const d12 = segSegDist3D(ch.lastJ1World, ch.lastJ2World, o.lastJ2World, o.lastTipWorld);
            const d21 = segSegDist3D(ch.lastJ2World, ch.lastTipWorld, o.lastJ1World, o.lastJ2World);
            let p = Math.max(rA[1] + rB[1] - d11, rA[2] + rB[2] - d22, rA[1] + rB[2] - d12, rA[2] + rB[1] - d21);
            if (!(o.finger === 1 && ch.finger === 2)) {
              this.tmpVecA.lerpVectors(o.lastJ0World, o.lastJ1World, adj ? 0.45 : 0.0);
              p = Math.max(
                p,
                rA[1] + rB[0] - segSegDist3D(ch.lastJ1World, ch.lastJ2World, this.tmpVecA, o.lastJ1World),
                rA[2] + rB[0] - segSegDist3D(ch.lastJ2World, ch.lastTipWorld, this.tmpVecA, o.lastJ1World),
              );
            }
            if (!(ch.finger === 1 && o.finger === 2)) {
              this.tmpVecA.lerpVectors(ch.lastJ0World, ch.lastJ1World, adj ? 0.45 : 0.0);
              p = Math.max(
                p,
                rA[0] + rB[1] - segSegDist3D(this.tmpVecA, ch.lastJ1World, o.lastJ1World, o.lastJ2World),
                rA[0] + rB[2] - segSegDist3D(this.tmpVecA, ch.lastJ1World, o.lastJ2World, o.lastTipWorld),
              );
            }
            if (p > worst) worst = p;
            // Penalize non-thumb finger order inversion across tip/j2/j1
            if (idx >= 1 && k >= 1 && adj) {
              const ordDir = k > idx ? sign : -sign;
              const invTip = -(o.lastTipWorld.x - ch.lastTipWorld.x) * ordDir;
              const invJ2 = -(o.lastJ2World.x - ch.lastJ2World.x) * ordDir;
              const invJ1 = -(o.lastJ1World.x - ch.lastJ1World.x) * ordDir;
              const maxInv = Math.max(invTip, invJ2, invJ1);
              if (maxInv > -0.008) worst = Math.max(worst, 0.05 + Math.max(0, maxInv + 0.008));
            }
            // Penalize thumb illegal crossing
            if ((idx === 0 && k >= 1) || (k === 0 && idx >= 1)) {
              const c1 = rig.chains[0];
              const ck = idx === 0 ? o : ch;
              if ((ck.lastTipWorld.x - c1.lastTipWorld.x) * sign < -0.012 || (ck.lastJ2World.x - c1.lastJ2World.x) * sign < -0.012) {
                if (!rig.hasCrossover || ck.lastJ2World.y - c1.lastTipWorld.y < 0.05) {
                  worst = Math.max(worst, 0.08);
                }
              }
            }
            // Penalize tip lateral crowding
            const dx = Math.abs(ch.lastTipWorld.x - o.lastTipWorld.x);
            const dy = Math.abs(ch.lastTipWorld.y - o.lastTipWorld.y);
            const dz = Math.abs(ch.lastTipWorld.z - o.lastTipWorld.z);
            if (dy < 0.285 && dz < 0.425 && dx < WHITE_KEY_PITCH * 0.57) {
              worst = Math.max(worst, 0.04 + (WHITE_KEY_PITCH * 0.57 - dx));
            }
          }
          return Math.max(0, worst);
        };
        let bestScore = afterHeuristic.worstPen + Math.max(0, evalSelfPenForIdx() - 0.006) * 2.5;
        let bestPen = afterHeuristic.worstPen;
        let bestX = ch.lastTipWorld.x;
        let bestY = ch.lastTipWorld.y;
        let bestZ = ch.lastTipWorld.z;
        const totalL = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
        const extR = totalL * 0.93;
        const prevCh = idx > 0 ? rig.chains[idx - 1] : null;
        const nextCh = idx < 4 ? rig.chains[idx + 1] : null;
        let loX = -Infinity;
        let hiX = Infinity;
        if (prevCh && (prevCh.isActive || idx >= 2 || (!rig.hasCrossover && idx === 1))) {
          const pad = idx >= 2 ? WHITE_KEY_PITCH * 0.58 : 0.04;
          const bx = prevCh.lastTipWorld.x + rig.sign * pad;
          if (rig.sign === 1) loX = Math.max(loX, bx);
          else hiX = Math.min(hiX, bx);
        }
        if (nextCh && (nextCh.isActive || idx >= 1 || (!rig.hasCrossover && idx === 0))) {
          const pad = idx >= 1 ? WHITE_KEY_PITCH * 0.58 : 0.04;
          const bx = nextCh.lastTipWorld.x - rig.sign * pad;
          if (rig.sign === 1) hiX = Math.min(hiX, bx);
          else loX = Math.max(loX, bx);
        }
        const clampOrdX = (x: number) => (loX <= hiX ? THREE.MathUtils.clamp(x, loX, hiX) : 0.5 * (loX + hiX));
        const lowFlatY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.11;
        const rigIsUpper = rig.palmCenter.y > otherRig.palmCenter.y + 0.14;
        const candTargets: Array<[number, number, number]> = ch.isThumb
          ? [
              // Idle thumb avoidance poses: pull back/low away from opposite palm/wrist, or straight-extended high arc
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.24), WHITE_KEY_TOP_Y + 0.165, Math.min(KEY_FRONT_Z + 0.08, ch.lastJ0World.z - totalL * 0.84)],
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.40), WHITE_KEY_TOP_Y + 0.165, Math.min(KEY_FRONT_Z + 0.08, ch.lastJ0World.z - totalL * 0.80)],
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.16), WHITE_KEY_TOP_Y + 0.165, Math.min(KEY_FRONT_Z + 0.08, ch.lastJ0World.z - totalL * 0.90)],
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.20), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.34), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
              [clampOrdX(ch.lastJ0World.x - awayDir * 0.16), WHITE_KEY_TOP_Y + 0.165, Math.min(KEY_FRONT_Z + 0.08, ch.lastJ0World.z - totalL * 0.88)],
              [clampOrdX(ch.lastTipWorld.x + awayDir * 0.28), lowFlatY, ch.lastJ0World.z - totalL * 0.96],
              [clampOrdX(ch.lastTipWorld.x), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
              [clampOrdX(ch.lastJ0World.x + awayDir * 0.36), ch.lastJ0World.y + 0.36, ch.lastJ0World.z - extR * 0.78],
            ]
          : rigIsUpper
            ? [
                // Upper hand idle fingers stay HIGH and never scissor down into the lower hand
                [clampOrdX(ch.lastJ0World.x + awayDir * 0.14), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
                [clampOrdX(ch.lastTipWorld.x), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
                [clampOrdX(ch.lastJ0World.x), ch.lastJ0World.y + 0.52, ch.lastJ0World.z - extR * 0.65],
                [clampOrdX(ch.lastTipWorld.x + awayDir * 0.28), ch.lastJ0World.y + 0.46, ch.lastJ0World.z - extR * 0.72],
                [clampOrdX(ch.lastTipWorld.x - awayDir * 0.28), ch.lastJ0World.y + 0.46, ch.lastJ0World.z - extR * 0.72],
                [clampOrdX(ch.lastTipWorld.x + awayDir * 0.46), ch.lastJ0World.y + 0.36, ch.lastJ0World.z - extR * 0.78],
                [clampOrdX(ch.lastTipWorld.x - awayDir * 0.46), ch.lastJ0World.y + 0.36, ch.lastJ0World.z - extR * 0.78],
                [clampOrdX(ch.lastJ0World.x - awayDir * 0.36), ch.lastJ0World.y + 0.24, ch.lastJ0World.z - extR * 0.88],
              ]
            : oppIsOverhead
              ? [
                  // Lower hand idle fingers flatten LOW cleanly underneath the overhead hand
                  [clampOrdX(ch.lastJ0World.x + awayDir * 0.18), lowFlatY, ch.lastJ0World.z - totalL * 0.98],
                  [clampOrdX(ch.lastJ0World.x + awayDir * 0.32), lowFlatY, ch.lastJ0World.z - totalL * 0.96],
                  [clampOrdX(ch.lastJ0World.x), lowFlatY, ch.lastJ0World.z - totalL * 0.985],
                  [clampOrdX(ch.lastJ0World.x - awayDir * 0.22), lowFlatY, ch.lastJ0World.z - totalL * 0.97],
                  [clampOrdX(ch.lastJ0World.x + awayDir * 0.22), WHITE_KEY_TOP_Y + 0.17, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - totalL * 0.94)],
                  [clampOrdX(ch.lastTipWorld.x + awayDir * 0.18), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
                  [clampOrdX(ch.lastTipWorld.x), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
                  [clampOrdX(ch.lastTipWorld.x - awayDir * 0.18), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
                  [clampOrdX(ch.lastTipWorld.x + awayDir * 0.28), WHITE_KEY_TOP_Y + 0.18, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - extR * 0.84)],
                  [clampOrdX(ch.lastTipWorld.x - awayDir * 0.34), WHITE_KEY_TOP_Y + 0.22, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - extR * 0.88)],
                ]
              : [
          // Coplanar palms: test both straight-extended low-flat and high-arch clearance poses
          [clampOrdX(ch.lastJ0World.x + awayDir * 0.18), lowFlatY, ch.lastJ0World.z - totalL * 0.98],
          [clampOrdX(ch.lastJ0World.x + awayDir * 0.32), lowFlatY, ch.lastJ0World.z - totalL * 0.96],
          [clampOrdX(ch.lastJ0World.x), lowFlatY, ch.lastJ0World.z - totalL * 0.985],
          [clampOrdX(ch.lastJ0World.x - awayDir * 0.22), lowFlatY, ch.lastJ0World.z - totalL * 0.97],
          [clampOrdX(ch.lastJ0World.x + awayDir * 0.22), WHITE_KEY_TOP_Y + 0.17, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - totalL * 0.94)],
          [clampOrdX(ch.lastJ0World.x + awayDir * 0.14), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
          [clampOrdX(ch.lastTipWorld.x), ch.lastJ0World.y + totalL * 0.69, ch.lastJ0World.z - totalL * 0.71],
          [clampOrdX(ch.lastTipWorld.x + awayDir * 0.18), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
          [clampOrdX(ch.lastTipWorld.x), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
          [clampOrdX(ch.lastTipWorld.x - awayDir * 0.18), WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18, ch.lastJ0World.z - totalL * 0.94],
          [clampOrdX(ch.lastTipWorld.x + awayDir * 0.28), ch.lastJ0World.y + 0.46, ch.lastJ0World.z - extR * 0.72],
          [clampOrdX(ch.lastTipWorld.x - awayDir * 0.28), ch.lastJ0World.y + 0.46, ch.lastJ0World.z - extR * 0.72],
          [clampOrdX(ch.lastTipWorld.x + awayDir * 0.46), ch.lastJ0World.y + 0.36, ch.lastJ0World.z - extR * 0.78],
          [clampOrdX(ch.lastTipWorld.x - awayDir * 0.46), ch.lastJ0World.y + 0.36, ch.lastJ0World.z - extR * 0.78],
          [clampOrdX(ch.lastTipWorld.x + awayDir * 0.28), WHITE_KEY_TOP_Y + 0.18, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - extR * 0.84)],
          [clampOrdX(ch.lastTipWorld.x - awayDir * 0.34), WHITE_KEY_TOP_Y + 0.22, Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - extR * 0.88)],
          [clampOrdX(ch.lastJ0World.x), ch.lastJ0World.y + 0.52, ch.lastJ0World.z - extR * 0.65],
          [clampOrdX(ch.lastJ0World.x - awayDir * 0.36), ch.lastJ0World.y + 0.14, ch.lastJ0World.z - extR * 0.92],
        ];
        for (let ci = 0; ci < candTargets.length; ci++) {
          const [cx, cy, cz] = candTargets[ci];
          this.tmpVecB.set(cx, cy, cz);
          this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx], 1, false, true);
          this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[idx], tuckMaxSplay);
          this.applyIdleFingerClearance(rig, ch, phis[idx], scaleX, invScaleX, margins[idx], tuckMaxSplay, 1, true);
          this.cacheChainWorldJoints(rig, ch, scaleX);
          const hCand = findWorstCollision();
          const selfP = evalSelfPenForIdx();
          const sc = hCand.worstPen + Math.max(0, selfP - 0.006) * 2.5;
          if (sc < bestScore - 0.002) {
            bestScore = sc;
            bestPen = hCand.worstPen;
            bestX = ch.lastTipWorld.x;
            bestY = ch.lastTipWorld.y;
            bestZ = ch.lastTipWorld.z;
            if (bestPen <= 0.005 && selfP <= 0.006) break;
          }
        }
        this.tmpVecB.set(bestX, bestY, bestZ);
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx], 1, false, true);
        this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[idx], tuckMaxSplay);
        this.applyIdleFingerClearance(rig, ch, phis[idx], scaleX, invScaleX, margins[idx], tuckMaxSplay, 1, true);
        this.cacheChainWorldJoints(rig, ch, scaleX);
        const penBeforeSep = findWorstCollision().worstPen;
        const selfBeforeSep = evalSelfPenForIdx();
        const svNums = new Float64Array(5 * 25);
        for (let ci = 0; ci < 5; ci++) {
          const c = rig.chains[ci];
          const o = ci * 25;
          svNums[o] = c.solvedJ1Aligned.x; svNums[o + 1] = c.solvedJ1Aligned.y; svNums[o + 2] = c.solvedJ1Aligned.z;
          svNums[o + 3] = c.solvedJ2Aligned.x; svNums[o + 4] = c.solvedJ2Aligned.y; svNums[o + 5] = c.solvedJ2Aligned.z;
          svNums[o + 6] = c.solvedTipAligned.x; svNums[o + 7] = c.solvedTipAligned.y; svNums[o + 8] = c.solvedTipAligned.z;
          svNums[o + 9] = c.lastJ1World.x; svNums[o + 10] = c.lastJ1World.y; svNums[o + 11] = c.lastJ1World.z;
          svNums[o + 12] = c.lastJ2World.x; svNums[o + 13] = c.lastJ2World.y; svNums[o + 14] = c.lastJ2World.z;
          svNums[o + 15] = c.lastTipWorld.x; svNums[o + 16] = c.lastTipWorld.y; svNums[o + 17] = c.lastTipWorld.z;
          svNums[o + 18] = c.lastSplayUsedDeg;
          svNums[o + 19] = c.lastTheta0Deg; svNums[o + 20] = c.lastTheta1Deg; svNums[o + 21] = c.lastTheta2Deg;
          svNums[o + 22] = c.lastPipBendDeg; svNums[o + 23] = c.lastDipBendDeg; svNums[o + 24] = c.lastDeltaYawDeg;
        }
        this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis, false, oppIsOverhead, thumbTuckBehind);
        const penAfterSep = findWorstCollision().worstPen;
        // Never allow enforceInterFingerSeparation to shove a clean tucked idle finger back into the opposite hand
        if (penAfterSep > Math.max(0.006, penBeforeSep + 0.003) && selfBeforeSep <= 0.0065) {
          for (let ci = 0; ci < 5; ci++) {
            const c = rig.chains[ci];
            if (c.isActive) continue;
            const o = ci * 25;
            c.solvedJ1Aligned.set(svNums[o], svNums[o + 1], svNums[o + 2]);
            c.solvedJ2Aligned.set(svNums[o + 3], svNums[o + 4], svNums[o + 5]);
            c.solvedTipAligned.set(svNums[o + 6], svNums[o + 7], svNums[o + 8]);
            c.lastJ1World.set(svNums[o + 9], svNums[o + 10], svNums[o + 11]);
            c.lastJ2World.set(svNums[o + 12], svNums[o + 13], svNums[o + 14]);
            c.lastTipWorld.set(svNums[o + 15], svNums[o + 16], svNums[o + 17]);
            c.lastSplayUsedDeg = svNums[o + 18];
            c.lastTheta0Deg = svNums[o + 19]; c.lastTheta1Deg = svNums[o + 20]; c.lastTheta2Deg = svNums[o + 21];
            c.lastPipBendDeg = svNums[o + 22]; c.lastDipBendDeg = svNums[o + 23]; c.lastDeltaYawDeg = svNums[o + 24];
            c.bonesDirty = true;
          }
        }
      }
    };

    const computeHeadroom = (rig: HandRig) => {
      if (rig.activeNotes.length === 0) return 10;
      const yRoom = Math.max(0, this.computeMaxSafePalmY(rig) - rig.palmCenter.y);
      const zRoom = Math.max(0, rig.palmCenter.z - this.computeMinAllowedPalmZ(rig));
      return yRoom + 0.45 * zRoom - 0.12 * rig.activeNotes.length;
    };

    const lReattack = this.leftTrajState?.regime === 'SAME_KEY_REATTACK';
    const rReattack = this.rightTrajState?.regime === 'SAME_KEY_REATTACK';
    const leftSustainLocked = this.leftTrajState?.regime === 'SUSTAIN_LOCK';
    const rightSustainLocked = this.rightTrajState?.regime === 'SUSTAIN_LOCK';
    const leftHardLocked = leftSustainLocked || lReattack;
    const rightHardLocked = rightSustainLocked || rReattack;
    const inEndTailGlobal =
      !left.hasActive &&
      !right.hasActive &&
      (this.leftTrajState?.regime === 'END_TAIL' || this.rightTrajState?.regime === 'END_TAIL');
    const primaryUpper: HandRig =
      rightHardLocked && !leftHardLocked
        ? left
        : leftHardLocked && !rightHardLocked
          ? right
          : right.hasCrossover && !left.hasCrossover
            ? right
            : left.hasCrossover && !right.hasCrossover
              ? left
              : left.activeNotes.length === 0 && !lReattack && right.activeNotes.length > 0
                ? left
                : right.activeNotes.length === 0 && !rReattack && left.activeNotes.length > 0
                  ? right
                  : this.trajectoryPlan && Math.abs(left.palmCenter.y - right.palmCenter.y) > 0.14
                    ? left.palmCenter.y > right.palmCenter.y
                      ? left
                      : right
                    : left.activeNotes.length === 0 && !lReattack
                      ? left
                      : right.activeNotes.length === 0 && !rReattack
                        ? right
                        : leftPlanted
                          ? right
                          : rightPlanted
                            ? left
                            : (() => {
                            const hystBiasL = !this.trajectoryPlan && this.lastPass4UpperHand === 'left' ? 0.10 : 0;
                            const hystBiasR = !this.trajectoryPlan && this.lastPass4UpperHand === 'right' ? 0.10 : 0;
                            const hL = computeHeadroom(left) + hystBiasL;
                            const hR = computeHeadroom(right) + hystBiasR;
                            if (hL > hR + 0.04) return left;
                            if (hR > hL + 0.04) return right;
                            if (!this.trajectoryPlan && this.lastPass4UpperHand === 'left') return left;
                            if (!this.trajectoryPlan && this.lastPass4UpperHand === 'right') return right;
                            return left.palmCenter.z < right.palmCenter.z - 0.03 ? left : right;
                          })();

    let activeKeysClose = isTrueCrossing;
    if (!activeKeysClose && left.hasActive && right.hasActive) {
      for (let i = 0; i < left.activeNotes.length && !activeKeysClose; i++) {
        const lx = getCachedKeySpec(left.activeNotes[i].midi).x;
        for (let j = 0; j < right.activeNotes.length; j++) {
          const rx = getCachedKeySpec(right.activeNotes[j].midi).x;
          if (Math.abs(rx - lx) < WHITE_KEY_PITCH * 1.65) {
            activeKeysClose = true;
            break;
          }
        }
      }
    }

    let lastBiasL = 0;
    let lastBiasR = 0;
    const runPass4Role = (upper: HandRig, lower: HandRig, maxIters: number, allowFrozenFallback = false): number => {
      for (let iter = 0; iter < maxIters; iter++) {
        const hit = findWorstCollision();
        if (hit.worstPen <= 0.006) return hit.worstPen;

        if ((iter < 3 || hit.worstPen < 0.05) && (hit.kind === 'ff' || hit.kind === 'fp' || hit.kind === 'pf')) {
          const lIdle = hit.fL >= 0 && !left.chains[hit.fL].isActive;
          const rIdle = hit.fR >= 0 && !right.chains[hit.fR].isActive;
          if (lIdle || rIdle) {
            if ((leftPlanted || leftHardLocked) && rIdle) {
              tuckIdleFinger(right, left, hit.fR, hit.worstPen);
              const afterMovingTuck = findWorstCollision();
              if (afterMovingTuck.worstPen < hit.worstPen - 0.012 || afterMovingTuck.worstPen <= 0.006) continue;
              if (lIdle) tuckIdleFinger(left, right, hit.fL, afterMovingTuck.worstPen);
            } else if ((rightPlanted || rightHardLocked) && lIdle) {
              tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              const afterMovingTuck = findWorstCollision();
              if (afterMovingTuck.worstPen < hit.worstPen - 0.012 || afterMovingTuck.worstPen <= 0.006) continue;
              if (rIdle) tuckIdleFinger(right, left, hit.fR, afterMovingTuck.worstPen);
            } else {
              if (lIdle) tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              if (rIdle) tuckIdleFinger(right, left, hit.fR, hit.worstPen);
            }
            const afterTuck = findWorstCollision();
            if (afterTuck.worstPen < hit.worstPen - 0.012) continue;
          }
        }

        const useZBias = activeKeysClose || iter >= 2 || hit.kind === 'pp';
        const upperPlanted = upper === left ? leftPlanted : rightPlanted;
        const lowerPlanted = lower === left ? leftPlanted : rightPlanted;
        const upperHard = upper === left ? leftHardLocked : rightHardLocked;
        const lowerHard = lower === left ? leftHardLocked : rightHardLocked;
        // Keep a single SUSTAIN_LOCK / SAME_KEY_REATTACK hand strictly frozen during iter < 7 even
        // under allowFrozenFallback so the unlocked hand exhausts full emergency avoidance first.
        const upperLocked =
          upperHard && !lowerHard
            ? !allowFrozenFallback || iter < 7
            : !allowFrozenFallback && upperPlanted;
        const lowerLocked =
          lowerHard && !upperHard
            ? !allowFrozenFallback || iter < 7
            : !allowFrozenFallback && lowerPlanted;
        // If lower is already planted in front (smaller Z) and moving upper arrived behind it, keep upper behind (+z)
        // instead of forcing the planted hand backward in Z (prevents SUSTAIN_LOCK hold jitter on shared keys).
        const keepUpperBehind = !upperLocked && lowerPlanted && upper.palmCenter.z > lower.palmCenter.z + 0.12;
        const biasL = !useZBias ? 0 : upper === left ? (keepUpperBehind ? 1 : -1) : (keepUpperBehind ? -1 : 1);
        const biasR = !useZBias ? 0 : upper === right ? (keepUpperBehind ? 1 : -1) : (keepUpperBehind ? -1 : 1);
        lastBiasL = biasL;
        lastBiasR = biasR;

        const stepRamp = THREE.MathUtils.smoothstep(hit.worstPen, 0.006, 0.025);
        const zShiftStep = Math.min(0.22, hit.worstPen * 0.95 + 0.07 * stepRamp);
        const upperMinZ = this.computeMinAllowedPalmZ(upper, allowFrozenFallback || hit.kind === 'pp' || !upperLocked);
        const upperMaxZ = this.computeMaxAllowedPalmZ(upper);
        const candUpperZ = keepUpperBehind
          ? Math.min(upperMaxZ, upper.palmCenter.z + zShiftStep * 0.65)
          : Math.max(upperMinZ, upper.palmCenter.z - zShiftStep);
        if (!upperLocked) {
          if (upper.hasActive) {
            if (keepUpperBehind || allowFrozenFallback || hit.kind === 'pp' || iter >= 2) {
              upper.palmCenter.z = candUpperZ;
            } else {
              const sprU = upper.currentPalmSpreadX;
              const curCone = this.computeSplayConeInterval(upper, sprU, upper.currentYaw, upper.palmCenter.z, upper.palmCenter.y, -1);
              const nextCone = this.computeSplayConeInterval(upper, sprU, upper.currentYaw, candUpperZ, upper.palmCenter.y, -1);
              if (nextCone.loX <= nextCone.hiX || (nextCone.loX - nextCone.hiX) <= (curCone.loX - curCone.hiX) + 0.01) {
                upper.palmCenter.z = candUpperZ;
              }
            }
          } else {
            upper.palmCenter.z = keepUpperBehind
              ? Math.min(KEY_FRONT_Z + 0.55, upper.palmCenter.z + zShiftStep * 0.65)
              : Math.max(KEY_BACK_Z + 0.90, upper.palmCenter.z - zShiftStep);
          }
        }

        const lowerMaxZ = this.computeMaxAllowedPalmZ(lower);
        if (!lowerLocked && !keepUpperBehind && (allowFrozenFallback || !((leftPlanted && lower === left) || (rightPlanted && lower === right)))) {
          lower.palmCenter.z = Math.min(
            lower.hasActive ? lowerMaxZ : KEY_FRONT_Z + 0.55,
            lower.palmCenter.z + zShiftStep * 0.95,
          );
        }

        const sepDir =
          isTrueCrossing || (left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + 0.02)
            ? -1
            : !left.hasActive && !right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.02
              ? -1
              : 1;
        const pushStep = Math.min(0.24, hit.worstPen * 0.85 + 0.06 * stepRamp);
        const leftSoftFreeze = leftHardLocked && !rightHardLocked && (!allowFrozenFallback || iter < 7);
        const rightSoftFreeze = rightHardLocked && !leftHardLocked && (!allowFrozenFallback || iter < 7);
        const allowMoveLeft =
          !leftSoftFreeze &&
          ((allowFrozenFallback && (leftHardLocked ? iter >= 7 : iter >= 1)) ||
            (!leftLocked && (!leftPlanted || iter >= 6)));
        const allowMoveRight =
          !rightSoftFreeze &&
          ((allowFrozenFallback && (rightHardLocked ? iter >= 7 : iter >= 1)) ||
            (!rightLocked && (!rightPlanted || iter >= 6)));
        const inEndTail = inEndTailGlobal;
        const tailPushCap = inEndTail ? Math.min(0.012, pushStep) : pushStep * 0.65;
        const tailLiftCap = inEndTail ? 0.016 * stepRamp : 0.16 * stepRamp;
        const bothCollidingIdle =
          hit.kind === 'ff' &&
          hit.fL >= 0 &&
          hit.fR >= 0 &&
          !(hit.fL === 0 && hit.fR === 0) &&
          !left.chains[hit.fL].isActive &&
          !right.chains[hit.fR].isActive;
        const preLx = left.palmCenter.x, preLy = left.palmCenter.y, preLz = left.palmCenter.z, preLyaw = left.currentYaw, preLspr = left.currentPalmSpreadX;
        const preRx = right.palmCenter.x, preRy = right.palmCenter.y, preRz = right.palmCenter.z, preRyaw = right.currentYaw, preRspr = right.currentPalmSpreadX;
        if (left.hasActive && allowMoveLeft) {
          const sprL = allowFrozenFallback || (!leftHardLocked && iter >= 2) ? MAX_PALM_SPREAD_X : left.currentPalmSpreadX;
          const candYawL = THREE.MathUtils.clamp(left.currentYaw - sepDir * (allowFrozenFallback ? 0.07 : 0.05 * stepRamp), -0.24, 0.24);
          const coneYawL = this.computeSplayConeInterval(left, sprL, candYawL, left.palmCenter.z, left.palmCenter.y, biasL);
          if (coneYawL.loX <= coneYawL.hiX) left.currentYaw = candYawL;
          const coneL = this.computeSplayConeInterval(left, sprL, left.currentYaw, left.palmCenter.z, left.palmCenter.y, biasL);
          if (coneL.loX <= coneL.hiX) {
            if (allowFrozenFallback || (!leftHardLocked && iter >= 2)) left.currentPalmSpreadX = sprL;
            let nextLx = THREE.MathUtils.clamp(left.palmCenter.x - sepDir * pushStep, coneL.loX, coneL.hiX);
            if (bothCollidingIdle && left.solvedValid && Number.isFinite(idleIdleMaxShiftX)) {
              nextLx = THREE.MathUtils.clamp(
                nextLx,
                left.solvedTargetPalmPos.x - idleIdleMaxShiftX,
                left.solvedTargetPalmPos.x + idleIdleMaxShiftX,
              );
            }
            if (!left.activeByFinger[1] && left.activeByFinger[2] && !left.hasCrossover) {
              const f2Lx = getCachedKeySpec(left.activeByFinger[2]!.midi).x;
              nextLx = Math.max(nextLx, f2Lx - WHITE_KEY_PITCH * 4.10);
            }
            left.palmCenter.x = nextLx;
          }
        } else if (!left.hasActive && !leftSoftFreeze && (!leftHardLocked || (allowFrozenFallback && iter >= 7))) {
          left.palmCenter.x -= sepDir * tailPushCap;
          left.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.55, left.palmCenter.y + tailLiftCap);
        }
        if (right.hasActive && allowMoveRight) {
          const sprR = allowFrozenFallback || (!rightHardLocked && iter >= 2) ? MAX_PALM_SPREAD_X : right.currentPalmSpreadX;
          const candYawR = THREE.MathUtils.clamp(right.currentYaw + sepDir * (allowFrozenFallback ? 0.07 : 0.05 * stepRamp), -0.24, 0.24);
          const coneYawR = this.computeSplayConeInterval(right, sprR, candYawR, right.palmCenter.z, right.palmCenter.y, biasR);
          if (coneYawR.loX <= coneYawR.hiX) right.currentYaw = candYawR;
          const coneR = this.computeSplayConeInterval(right, sprR, right.currentYaw, right.palmCenter.z, right.palmCenter.y, biasR);
          if (coneR.loX <= coneR.hiX) {
            if (allowFrozenFallback || (!rightHardLocked && iter >= 2)) right.currentPalmSpreadX = sprR;
            let nextRx = THREE.MathUtils.clamp(right.palmCenter.x + sepDir * pushStep, coneR.loX, coneR.hiX);
            if (bothCollidingIdle && right.solvedValid && Number.isFinite(idleIdleMaxShiftX)) {
              nextRx = THREE.MathUtils.clamp(
                nextRx,
                right.solvedTargetPalmPos.x - idleIdleMaxShiftX,
                right.solvedTargetPalmPos.x + idleIdleMaxShiftX,
              );
            }
            if (!right.activeByFinger[1] && right.activeByFinger[2] && !right.hasCrossover) {
              const f2Rx = getCachedKeySpec(right.activeByFinger[2]!.midi).x;
              nextRx = Math.min(nextRx, f2Rx + WHITE_KEY_PITCH * 4.10);
            }
            right.palmCenter.x = nextRx;
          }
        } else if (!right.hasActive && !rightSoftFreeze && (!rightHardLocked || (allowFrozenFallback && iter >= 7))) {
          right.palmCenter.x += sepDir * tailPushCap;
          right.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.55, right.palmCenter.y + tailLiftCap);
        }

        const liftStep = Math.min(0.24, hit.worstPen * 1.05 + 0.07 * stepRamp);
        const maxUpperYNeg = this.computeMaxSafePalmY(upper, -1);
        const maxUpperYZero = this.computeMaxSafePalmY(upper, 0);
        const preferZeroBiasUpper = hit.kind !== 'pp' && maxUpperYZero > maxUpperYNeg + 0.04;
        const maxUpperY = !upper.hasActive ? WHITE_KEY_TOP_Y + 1.60 : preferZeroBiasUpper ? maxUpperYZero : maxUpperYNeg;
        if (!upperLocked) {
          upper.palmCenter.y = Math.min(maxUpperY, upper.palmCenter.y + liftStep);
        }
        if (lower.hasActive && !lowerLocked && (allowFrozenFallback || !((leftPlanted && lower === left) || (rightPlanted && lower === right)))) {
          const dropStep = allowFrozenFallback ? Math.max(0.09, hit.worstPen * 1.5 + 0.06) : 0.07 * stepRamp;
          lower.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lower.palmCenter.y - dropStep);
        }
        if (leftPlanted && !leftLocked && !leftSoftFreeze && iter >= 6) {
          left.palmCenter.z = Math.min(lowerMaxZ, left.palmCenter.z + zShiftStep * 0.45);
        } else if (rightPlanted && !rightLocked && !rightSoftFreeze && iter >= 6) {
          right.palmCenter.z = Math.min(lowerMaxZ, right.palmCenter.z + zShiftStep * 0.45);
        }
        const leftPalmMoved =
          Math.abs(left.palmCenter.x - preLx) > 1e-5 ||
          Math.abs(left.palmCenter.y - preLy) > 1e-5 ||
          Math.abs(left.palmCenter.z - preLz) > 1e-5 ||
          Math.abs(left.currentYaw - preLyaw) > 1e-5 ||
          Math.abs(left.currentPalmSpreadX - preLspr) > 1e-5;
        const rightPalmMoved =
          Math.abs(right.palmCenter.x - preRx) > 1e-5 ||
          Math.abs(right.palmCenter.y - preRy) > 1e-5 ||
          Math.abs(right.palmCenter.z - preRz) > 1e-5 ||
          Math.abs(right.currentYaw - preRyaw) > 1e-5 ||
          Math.abs(right.currentPalmSpreadX - preRspr) > 1e-5;
        const effBiasL =
          leftSoftFreeze || (leftHardLocked && !allowFrozenFallback)
            ? 0
            : preferZeroBiasUpper && upper === left
              ? 0
              : biasL;
        const effBiasR =
          rightSoftFreeze || (rightHardLocked && !allowFrozenFallback)
            ? 0
            : preferZeroBiasUpper && upper === right
              ? 0
              : biasR;
        if (leftPalmMoved || effBiasL !== 0 || !leftHardLocked) {
          this.reSolveRigForPalm(left, right, effBiasL);
        }
        if (rightPalmMoved || effBiasR !== 0 || !rightHardLocked) {
          this.reSolveRigForPalm(right, left, effBiasR);
        }
        const postRunH = findWorstCollision();
        if (postRunH.worstPen > 0.006 && postRunH.kind !== 'pp') {
          for (let pt = 0; pt < 3; pt++) {
            const ph = findWorstCollision();
            if (ph.worstPen <= 0.005 || ph.kind === 'pp') break;
            const li = ph.fL >= 0 && !left.chains[ph.fL].isActive;
            const ri = ph.fR >= 0 && !right.chains[ph.fR].isActive;
            if (!li && !ri) break;
            if (li) tuckIdleFinger(left, right, ph.fL, ph.worstPen);
            if (ri) tuckIdleFinger(right, left, ph.fR, ph.worstPen);
          }
        }
      }
      return findWorstCollision().worstPen;
    };

    const initialHit = findWorstCollision();
    if (initialHit.worstPen <= 0.006) return;

    const activePreTuckHit = initialHit;
    if (
      this.trajectoryPlan &&
      activePreTuckHit.worstPen > 0.006 &&
      activePreTuckHit.kind !== 'pp'
    ) {
      for (let pt = 0; pt < 5; pt++) {
        const ph = findWorstCollision();
        if (ph.worstPen <= 0.005 || ph.kind === 'pp') break;
        const li = ph.fL >= 0 && !left.chains[ph.fL].isActive;
        const ri = ph.fR >= 0 && !right.chains[ph.fR].isActive;
        if (!li && !ri) break;
        if (li) tuckIdleFinger(left, right, ph.fL, ph.worstPen);
        if (ri) tuckIdleFinger(right, left, ph.fR, ph.worstPen);
      }
    }
    const postTuckHit = this.trajectoryPlan ? findWorstCollision() : initialHit;
    if (postTuckHit.worstPen <= 0.006) return;

    if (!this.trajectoryPlan) {
      const initLx = left.palmCenter.x, initLy = left.palmCenter.y, initLz = left.palmCenter.z, initLyaw = left.currentYaw;
      const initRx = right.palmCenter.x, initRy = right.palmCenter.y, initRz = right.palmCenter.z, initRyaw = right.currentYaw;

      const primaryLower = primaryUpper === left ? right : left;
      let chosenUpper: HandRig = primaryUpper;
      const pen1 = runPass4Role(primaryUpper, primaryLower, 10);
      if (pen1 > 0.006 && left.hasActive && right.hasActive) {
        const res1Lx = left.palmCenter.x, res1Ly = left.palmCenter.y, res1Lz = left.palmCenter.z, res1Lyaw = left.currentYaw;
        const res1Rx = right.palmCenter.x, res1Ry = right.palmCenter.y, res1Rz = right.palmCenter.z, res1Ryaw = right.currentYaw;
        const res1BiasL = lastBiasL;
        const res1BiasR = lastBiasR;

        left.palmCenter.set(initLx, initLy, initLz);
        left.currentYaw = initLyaw;
        right.palmCenter.set(initRx, initRy, initRz);
        right.currentYaw = initRyaw;
        this.reSolveRigForPalm(left, right, 0);
        this.reSolveRigForPalm(right, left, 0);

        const pen2 = runPass4Role(primaryLower, primaryUpper, 10);
        if (pen2 < pen1 - 0.005) {
          chosenUpper = primaryLower;
        } else {
          left.palmCenter.set(res1Lx, res1Ly, res1Lz);
          left.currentYaw = res1Lyaw;
          right.palmCenter.set(res1Rx, res1Ry, res1Rz);
          right.currentYaw = res1Ryaw;
          this.reSolveRigForPalm(left, right, res1BiasL);
          this.reSolveRigForPalm(right, left, res1BiasR);
        }
      }
      this.lastPass4UpperHand = chosenUpper.hand;
    } else if (postTuckHit.worstPen > 0.007) {
      // Save pre-gentle baseline so altUpper & frozen fallback explore cleanly without bias from the gentle pass
      const initLx = left.palmCenter.x, initLy = left.palmCenter.y, initLz = left.palmCenter.z;
      const initLyaw = left.currentYaw, initLspr = left.currentPalmSpreadX;
      const initRx = right.palmCenter.x, initRy = right.palmCenter.y, initRz = right.palmCenter.z;
      const initRyaw = right.currentYaw, initRspr = right.currentPalmSpreadX;

      // Gentle bounded Y/Z + unlocked-only X clearance refinement with monotonic rollback
      const upper = primaryUpper;
      const lower = upper === left ? right : left;
      const sepDir =
        isTrueCrossing ||
        (left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + 0.02) ||
        (!left.hasActive && right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.05) ||
        (left.hasActive && !right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.05) ||
        (!left.hasActive && !right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.02)
          ? -1
          : 1;
      let bestPen = postTuckHit.worstPen;
      let bestLx = left.palmCenter.x, bestLy = left.palmCenter.y, bestLz = left.palmCenter.z;
      let bestLyaw = left.currentYaw, bestLspr = left.currentPalmSpreadX;
      let bestRx = right.palmCenter.x, bestRy = right.palmCenter.y, bestRz = right.palmCenter.z;
      let bestRyaw = right.currentYaw, bestRspr = right.currentPalmSpreadX;
      let bestBiasL = 0, bestBiasR = 0;

      for (let it = 0; it < 8; it++) {
        const h = findWorstCollision();
        if (h.worstPen <= 0.005) break;
        const preGLx = left.palmCenter.x, preGLy = left.palmCenter.y, preGLz = left.palmCenter.z, preGLyaw = left.currentYaw, preGLspr = left.currentPalmSpreadX;
        const preGRx = right.palmCenter.x, preGRy = right.palmCenter.y, preGRz = right.palmCenter.z, preGRyaw = right.currentYaw, preGRspr = right.currentPalmSpreadX;

        const sameKeyFF = !isTrueCrossing && activeKeysClose && h.kind === 'ff';
        const fUpper = upper === left ? h.fL : h.fR;
        const fLower = lower === left ? h.fL : h.fR;
        const upperInFront =
          sameKeyFF &&
          fUpper >= 0 &&
          fLower >= 0 &&
          upper.chains[fUpper].lastTipWorld.z > lower.chains[fLower].lastTipWorld.z + 0.12;
        const lift = Math.min(0.14, h.worstPen + 0.03);
        const upperHasWhiteThumb =
          !isTrueCrossing &&
          upper.activeNotes.some((n) => {
            if (n.finger !== 1) return false;
            const sp = getCachedKeySpec(n.midi);
            if (sp.isBlack) return false;
            const pc = ((n.midi % 12) + 12) % 12;
            return pc !== 0 && pc !== 4 && pc !== 5 && pc !== 11;
          });
        const lowerHardLockedGentle = lower === left ? leftHardLocked : rightHardLocked;
        const upperHardLockedGentle = upper === left ? leftHardLocked : rightHardLocked;
        const lowerPlantedLock = lower === left ? leftPlanted : rightPlanted;
        const upperPlantedLock = upper === left ? leftPlanted : rightPlanted;
        const upperFreeze = upperPlantedLock || (upperHardLockedGentle && !lowerHardLockedGentle && !lowerPlantedLock);
        const lowerFreeze = lowerPlantedLock || (lowerHardLockedGentle && !upperHardLockedGentle && !upperPlantedLock);
        const keepUpperBehindGentle = !upperFreeze && lowerPlantedLock && upper.palmCenter.z > lower.palmCenter.z + 0.12;
        if (!upperFreeze) {
          const maxY = !upper.hasActive
            ? Math.max(WHITE_KEY_TOP_Y + 1.55, lower.palmCenter.y + 0.72)
            : this.computeMaxSafePalmY(upper, upperHasWhiteThumb ? 0 : -1);
          upper.palmCenter.y = Math.min(maxY, upper.palmCenter.y + lift);
          const upperIdleInFront = !upper.hasActive && upper.palmCenter.z > lower.palmCenter.z + 0.08;
          if (upperInFront || upperIdleInFront || keepUpperBehindGentle) {
            upper.palmCenter.z = Math.min(
              upper.hasActive ? this.computeMaxAllowedPalmZ(upper) : Math.max(upper.palmCenter.z, KEY_FRONT_Z + 0.55),
              upper.palmCenter.z + lift * 0.45,
            );
          } else {
            upper.palmCenter.z = Math.max(this.computeMinAllowedPalmZ(upper, !upperHasWhiteThumb), upper.palmCenter.z - lift * 0.6);
          }
        }
        const allowLowerZ = !keepUpperBehindGentle && (!lowerFreeze || (!lowerHardLockedGentle && h.worstPen > 0.025));
        if (allowLowerZ) {
          const lowerCapZ = lower.hasActive ? this.computeMaxAllowedPalmZ(lower) : Math.max(lower.palmCenter.z, KEY_FRONT_Z + 0.55);
          lower.palmCenter.z = Math.min(lowerCapZ, lower.palmCenter.z + lift * 0.65);
          if (lower.hasActive && !lowerHardLockedGentle) {
            lower.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lower.palmCenter.y - lift * 0.45);
          }
        }
        const xStep = sameKeyFF
          ? Math.min(0.11, h.worstPen * 0.9 + 0.035)
          : h.kind === 'pp'
            ? Math.min(0.14, h.worstPen * 1.1 + 0.04)
            : Math.min(0.09, h.worstPen * 0.75 + 0.025);
        const allowEmergXLeft = sameKeyFF
          ? !leftHardLocked && h.worstPen > 0.014
          : !leftHardLocked && h.worstPen > 0.025;
        const allowEmergXRight = sameKeyFF
          ? !rightHardLocked && h.worstPen > 0.014
          : !rightHardLocked && h.worstPen > 0.025;
        const allowPlantedYield = sameKeyFF && h.worstPen > 0.014;
        const bothIdleInGentle =
          h.kind === 'ff' &&
          h.fL >= 0 &&
          h.fR >= 0 &&
          !(h.fL === 0 && h.fR === 0) &&
          !left.chains[h.fL].isActive &&
          !right.chains[h.fR].isActive;
        if (left.hasActive && (!leftPlanted || allowPlantedYield) && (!leftLocked || allowEmergXLeft)) {
          if (sameKeyFF || h.worstPen > 0.02) {
            const yawLim = sameKeyFF ? 0.10 : 0.22;
            const yawStep = sameKeyFF ? 0.03 : 0.06;
            const candYawL = THREE.MathUtils.clamp(left.currentYaw - sepDir * yawStep, -yawLim, yawLim);
            const cYawL = this.computeSplayConeInterval(left, MAX_PALM_SPREAD_X, candYawL, left.palmCenter.z, left.palmCenter.y, 0);
            if (cYawL.loX <= cYawL.hiX) left.currentYaw = candYawL;
          }
          const allowWidenL = allowEmergXLeft && h.fL !== 0 && h.kind !== 'pf';
          const sprL = allowWidenL ? MAX_PALM_SPREAD_X : left.currentPalmSpreadX;
          const coneL = this.computeSplayConeInterval(left, sprL, left.currentYaw, left.palmCenter.z, left.palmCenter.y, 0);
          if (coneL.loX <= coneL.hiX) {
            if (allowWidenL) left.currentPalmSpreadX = sprL;
            const stepL = leftPlanted ? xStep * 0.75 : xStep;
            let nextLx = THREE.MathUtils.clamp(left.palmCenter.x - sepDir * stepL, coneL.loX, coneL.hiX);
            if (bothIdleInGentle && left.solvedValid && Number.isFinite(idleIdleMaxShiftX)) {
              nextLx = THREE.MathUtils.clamp(
                nextLx,
                left.solvedTargetPalmPos.x - idleIdleMaxShiftX,
                left.solvedTargetPalmPos.x + idleIdleMaxShiftX,
              );
            }
            if (!left.activeByFinger[1] && left.activeByFinger[2] && !left.hasCrossover) {
              const f2Lx = getCachedKeySpec(left.activeByFinger[2]!.midi).x;
              nextLx = Math.max(nextLx, f2Lx - WHITE_KEY_PITCH * 4.10);
            }
            left.palmCenter.x = nextLx;
          }
        } else if (!left.hasActive && !leftLocked && (left.nextBeatDist >= 0.35 || h.worstPen > 0.008)) {
          const idlePushScale = left.nextBeatDist < 0.35 ? 0.65 : 1.4;
          left.palmCenter.x -= sepDir * xStep * idlePushScale;
        }
        if (right.hasActive && (!rightPlanted || allowPlantedYield) && (!rightLocked || allowEmergXRight)) {
          if (sameKeyFF || h.worstPen > 0.02) {
            const yawLim = sameKeyFF ? 0.10 : 0.22;
            const yawStep = sameKeyFF ? 0.03 : 0.06;
            const candYawR = THREE.MathUtils.clamp(right.currentYaw + sepDir * yawStep, -yawLim, yawLim);
            const cYawR = this.computeSplayConeInterval(right, MAX_PALM_SPREAD_X, candYawR, right.palmCenter.z, right.palmCenter.y, 0);
            if (cYawR.loX <= cYawR.hiX) right.currentYaw = candYawR;
          }
          const allowWidenR = allowEmergXRight && h.fR !== 0 && h.kind !== 'fp';
          const sprR = allowWidenR ? MAX_PALM_SPREAD_X : right.currentPalmSpreadX;
          const coneR = this.computeSplayConeInterval(right, sprR, right.currentYaw, right.palmCenter.z, right.palmCenter.y, 0);
          if (coneR.loX <= coneR.hiX) {
            if (allowWidenR) right.currentPalmSpreadX = sprR;
            const stepR = rightPlanted ? xStep * 0.75 : xStep;
            let nextRx = THREE.MathUtils.clamp(right.palmCenter.x + sepDir * stepR, coneR.loX, coneR.hiX);
            if (bothIdleInGentle && right.solvedValid && Number.isFinite(idleIdleMaxShiftX)) {
              nextRx = THREE.MathUtils.clamp(
                nextRx,
                right.solvedTargetPalmPos.x - idleIdleMaxShiftX,
                right.solvedTargetPalmPos.x + idleIdleMaxShiftX,
              );
            }
            if (!right.activeByFinger[1] && right.activeByFinger[2] && !right.hasCrossover) {
              const f2Rx = getCachedKeySpec(right.activeByFinger[2]!.midi).x;
              nextRx = Math.min(nextRx, f2Rx + WHITE_KEY_PITCH * 4.10);
            }
            right.palmCenter.x = nextRx;
          }
        } else if (!right.hasActive && !rightLocked && (right.nextBeatDist >= 0.35 || h.worstPen > 0.008)) {
          const idlePushScale = right.nextBeatDist < 0.35 ? 0.65 : 1.4;
          right.palmCenter.x += sepDir * xStep * idlePushScale;
        }
        const upperBias = upperInFront || keepUpperBehindGentle ? 1 : -1;
        const useGentleBias = sameKeyFF || h.kind === 'pp' || keepUpperBehindGentle;
        const zBiasL = useGentleBias && !leftHardLocked ? (upper === left ? upperBias : -upperBias) : 0;
        const zBiasR = useGentleBias && !rightHardLocked ? (upper === right ? upperBias : -upperBias) : 0;
        const gLeftMoved =
          Math.abs(left.palmCenter.x - preGLx) > 1e-5 ||
          Math.abs(left.palmCenter.y - preGLy) > 1e-5 ||
          Math.abs(left.palmCenter.z - preGLz) > 1e-5 ||
          Math.abs(left.currentYaw - preGLyaw) > 1e-5 ||
          Math.abs(left.currentPalmSpreadX - preGLspr) > 1e-5;
        const gRightMoved =
          Math.abs(right.palmCenter.x - preGRx) > 1e-5 ||
          Math.abs(right.palmCenter.y - preGRy) > 1e-5 ||
          Math.abs(right.palmCenter.z - preGRz) > 1e-5 ||
          Math.abs(right.currentYaw - preGRyaw) > 1e-5 ||
          Math.abs(right.currentPalmSpreadX - preGRspr) > 1e-5;
        if (gLeftMoved || zBiasL !== 0 || !leftHardLocked) {
          this.reSolveRigForPalm(left, right, zBiasL);
        }
        if (gRightMoved || zBiasR !== 0 || !rightHardLocked) {
          this.reSolveRigForPalm(right, left, zBiasR);
        }

        let afterH = findWorstCollision();
        if (afterH.worstPen > 0.006 && afterH.kind !== 'pp') {
          for (let pt = 0; pt < 5; pt++) {
            const ph = findWorstCollision();
            if (ph.worstPen <= 0.005 || ph.kind === 'pp') break;
            const li = ph.fL >= 0 && !left.chains[ph.fL].isActive;
            const ri = ph.fR >= 0 && !right.chains[ph.fR].isActive;
            if (!li && !ri) break;
            if (li) tuckIdleFinger(left, right, ph.fL, ph.worstPen);
            if (ri) tuckIdleFinger(right, left, ph.fR, ph.worstPen);
          }
          afterH = findWorstCollision();
        }
        if (afterH.worstPen < bestPen - 1e-4) {
          bestPen = afterH.worstPen;
          bestLx = left.palmCenter.x; bestLy = left.palmCenter.y; bestLz = left.palmCenter.z;
          bestLyaw = left.currentYaw; bestLspr = left.currentPalmSpreadX;
          bestRx = right.palmCenter.x; bestRy = right.palmCenter.y; bestRz = right.palmCenter.z;
          bestRyaw = right.currentYaw; bestRspr = right.currentPalmSpreadX;
          bestBiasL = zBiasL; bestBiasR = zBiasR;
        } else if (it >= 4 && afterH.worstPen >= bestPen + 0.01) {
          break;
        }
      }
      const endH = findWorstCollision();
      if (endH.worstPen > bestPen + 1e-4) {
        left.palmCenter.set(bestLx, bestLy, bestLz);
        left.currentYaw = bestLyaw;
        left.currentPalmSpreadX = bestLspr;
        right.palmCenter.set(bestRx, bestRy, bestRz);
        right.currentYaw = bestRyaw;
        right.currentPalmSpreadX = bestRspr;
        this.reSolveRigForPalm(left, right, bestBiasL);
        this.reSolveRigForPalm(right, left, bestBiasR);
        for (let pt = 0; pt < 5; pt++) {
          const ph = findWorstCollision();
          if (ph.worstPen <= 0.005 || ph.kind === 'pp') break;
          const li = ph.fL >= 0 && !left.chains[ph.fL].isActive;
          const ri = ph.fR >= 0 && !right.chains[ph.fR].isActive;
          if (!li && !ri) break;
          if (li) tuckIdleFinger(left, right, ph.fL, ph.worstPen);
          if (ri) tuckIdleFinger(right, left, ph.fR, ph.worstPen);
        }
      }
      let chosenUpper: HandRig = upper;
      const afterGentle = findWorstCollision();
      if (afterGentle.worstPen > 0.006 && inEndTailGlobal) {
        // In END_TAIL with both hands idle (e.g. uncrossing at end of piece), lift only the higher hand smoothly in Y & tuck idle fingers
        for (let etIt = 0; etIt < 6; etIt++) {
          const he = findWorstCollision();
          if (he.worstPen <= 0.005) break;
          upper.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.75, upper.palmCenter.y + Math.min(0.12, he.worstPen + 0.035));
          this.reSolveRigForPalm(upper, lower, 0, true);
          const he2 = findWorstCollision();
          if (he2.worstPen > 0.005 && he2.kind !== 'pp') {
            if (he2.fL >= 0 && !left.chains[he2.fL].isActive) tuckIdleFinger(left, right, he2.fL, he2.worstPen);
            if (he2.fR >= 0 && !right.chains[he2.fR].isActive) tuckIdleFinger(right, left, he2.fR, he2.worstPen);
          }
        }
      } else if (afterGentle.worstPen > 0.006 && !inEndTailGlobal) {
        const gLx = left.palmCenter.x, gLy = left.palmCenter.y, gLz = left.palmCenter.z;
        const gLyaw = left.currentYaw, gLspr = left.currentPalmSpreadX;
        const gRx = right.palmCenter.x, gRy = right.palmCenter.y, gRz = right.palmCenter.z;
        const gRyaw = right.currentYaw, gRspr = right.currentPalmSpreadX;
        const gBiasL = bestBiasL, gBiasR = bestBiasR;

        const pen1 = runPass4Role(primaryUpper, primaryUpper === left ? right : left, 14);
        let bestPassPen = pen1;
        let bestPassUpper: HandRig = primaryUpper;
        let currentIsBest = true;
        let pLx = left.palmCenter.x, pLy = left.palmCenter.y, pLz = left.palmCenter.z;
        let pLyaw = left.currentYaw, pLspr = left.currentPalmSpreadX;
        let pRx = right.palmCenter.x, pRy = right.palmCenter.y, pRz = right.palmCenter.z;
        let pRyaw = right.currentYaw, pRspr = right.currentPalmSpreadX;
        let pBiasL = lastBiasL, pBiasR = lastBiasR;

        if (pen1 > 0.006 && (left.hasActive || right.hasActive)) {
          currentIsBest = false;
          left.palmCenter.set(initLx, initLy, initLz);
          left.currentYaw = initLyaw;
          left.currentPalmSpreadX = initLspr;
          right.palmCenter.set(initRx, initRy, initRz);
          right.currentYaw = initRyaw;
          right.currentPalmSpreadX = initRspr;
          this.reSolveRigForPalm(left, right, 0);
          this.reSolveRigForPalm(right, left, 0);
          const altUpper = primaryUpper === left ? right : left;
          const pen2 = runPass4Role(altUpper, primaryUpper, 14);
          if (pen2 < bestPassPen - 0.002) {
            bestPassPen = pen2;
            bestPassUpper = altUpper;
            currentIsBest = true;
            pLx = left.palmCenter.x; pLy = left.palmCenter.y; pLz = left.palmCenter.z;
            pLyaw = left.currentYaw; pLspr = left.currentPalmSpreadX;
            pRx = right.palmCenter.x; pRy = right.palmCenter.y; pRz = right.palmCenter.z;
            pRyaw = right.currentYaw; pRspr = right.currentPalmSpreadX;
            pBiasL = lastBiasL; pBiasR = lastBiasR;
          }
          if (bestPassPen > 0.006) {
            currentIsBest = false;
            left.palmCenter.set(initLx, initLy, initLz);
            left.currentYaw = initLyaw;
            left.currentPalmSpreadX = initLspr;
            right.palmCenter.set(initRx, initRy, initRz);
            right.currentYaw = initRyaw;
            right.currentPalmSpreadX = initRspr;
            this.reSolveRigForPalm(left, right, 0);
            this.reSolveRigForPalm(right, left, 0);
            const pen3 = runPass4Role(primaryUpper, altUpper, 14, true);
            if (pen3 < bestPassPen - 0.002) {
              bestPassPen = pen3;
              bestPassUpper = primaryUpper;
              currentIsBest = true;
              pLx = left.palmCenter.x; pLy = left.palmCenter.y; pLz = left.palmCenter.z;
              pLyaw = left.currentYaw; pLspr = left.currentPalmSpreadX;
              pRx = right.palmCenter.x; pRy = right.palmCenter.y; pRz = right.palmCenter.z;
              pRyaw = right.currentYaw; pRspr = right.currentPalmSpreadX;
              pBiasL = lastBiasL; pBiasR = lastBiasR;
            }
            if (bestPassPen > 0.006) {
              currentIsBest = false;
              left.palmCenter.set(initLx, initLy, initLz);
              left.currentYaw = initLyaw;
              left.currentPalmSpreadX = initLspr;
              right.palmCenter.set(initRx, initRy, initRz);
              right.currentYaw = initRyaw;
              right.currentPalmSpreadX = initRspr;
              this.reSolveRigForPalm(left, right, 0);
              this.reSolveRigForPalm(right, left, 0);
              const pen4 = runPass4Role(altUpper, primaryUpper, 14, true);
              if (pen4 < bestPassPen - 0.002) {
                bestPassPen = pen4;
                bestPassUpper = altUpper;
                currentIsBest = true;
                pLx = left.palmCenter.x; pLy = left.palmCenter.y; pLz = left.palmCenter.z;
                pLyaw = left.currentYaw; pLspr = left.currentPalmSpreadX;
                pRx = right.palmCenter.x; pRy = right.palmCenter.y; pRz = right.palmCenter.z;
                pRyaw = right.currentYaw; pRspr = right.currentPalmSpreadX;
                pBiasL = lastBiasL; pBiasR = lastBiasR;
              }
            }
          }
        }
        if (bestPassPen < afterGentle.worstPen - 1e-4) {
          if (!currentIsBest) {
            left.palmCenter.set(pLx, pLy, pLz);
            left.currentYaw = pLyaw;
            left.currentPalmSpreadX = pLspr;
            right.palmCenter.set(pRx, pRy, pRz);
            right.currentYaw = pRyaw;
            right.currentPalmSpreadX = pRspr;
            this.reSolveRigForPalm(left, right, pBiasL);
            this.reSolveRigForPalm(right, left, pBiasR);
          }
          chosenUpper = bestPassUpper;
        } else {
          left.palmCenter.set(gLx, gLy, gLz);
          left.currentYaw = gLyaw;
          left.currentPalmSpreadX = gLspr;
          right.palmCenter.set(gRx, gRy, gRz);
          right.currentYaw = gRyaw;
          right.currentPalmSpreadX = gRspr;
          this.reSolveRigForPalm(left, right, gBiasL);
          this.reSolveRigForPalm(right, left, gBiasR);
        }
      }
      this.lastPass4UpperHand = chosenUpper.hand;
    } else if (postTuckHit.worstPen > 0.006) {
      const altPen = runPass4Role(primaryUpper, primaryUpper === left ? right : left, 10);
      this.lastPass4UpperHand = primaryUpper.hand;
      if (altPen > 0.006) {
        const altUpper = primaryUpper === left ? right : left;
        this.lastPass4UpperHand = altUpper.hand;
      }
    }

    for (let t = 0; t < 6; t++) {
      const hit = findWorstCollision();
      if (hit.worstPen <= 0.006 || hit.kind === 'pp') break;
      const lIdle = hit.fL >= 0 && !left.chains[hit.fL].isActive;
      const rIdle = hit.fR >= 0 && !right.chains[hit.fR].isActive;
      if (!lIdle && !rIdle) break;
      if (lIdle) tuckIdleFinger(left, right, hit.fL, hit.worstPen);
      if (rIdle) tuckIdleFinger(right, left, hit.fR, hit.worstPen);
    }
  }

  /**
   * Post-Pass-4 two-hand coplanar thumb-cross, idle-thumb-into-active-hand, and paused single-idle
   * encroachment guard. Runs without allocating and preserves intra-hand thumb order, 3D two-hand
   * clearance, and key clearance.
   */
  private enforceTwoHandThumbAndIdleSeparation(left: HandRig, right: HandRig, isPlaying: boolean): void {
    if (left.chains.length < 5 || right.chains.length < 5) return;
    let lMaxActMidi = -Infinity;
    let rMinActMidi = Infinity;
    for (let i = 0; i < left.activeNotes.length; i++) {
      if (left.activeNotes[i].midi > lMaxActMidi) lMaxActMidi = left.activeNotes[i].midi;
    }
    for (let i = 0; i < right.activeNotes.length; i++) {
      if (right.activeNotes[i].midi < rMinActMidi) rMinActMidi = right.activeNotes[i].midi;
    }
    const isInterlocking = left.hasActive && right.hasActive && lMaxActMidi >= rMinActMidi;
    const isTrueCross =
      left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;
    if (isTrueCross) return;

    // 1. Paused single-idle encroachment guard (guarantees idleHandEncroach === 0 on paused frames)
    if (!isPlaying && !isInterlocking && left.hasActive !== right.hasActive) {
      for (let pass = 0; pass < 2; pass++) {
        const palmGapKeys = (right.palmCenter.x - left.palmCenter.x) / WHITE_KEY_PITCH;
        let lInner = left.chains[0].lastTipWorld.x;
        for (let i = 1; i < 5; i++) if (left.chains[i].lastTipWorld.x > lInner) lInner = left.chains[i].lastTipWorld.x;
        let rInner = right.chains[0].lastTipWorld.x;
        for (let i = 1; i < 5; i++) if (right.chains[i].lastTipWorld.x < rInner) rInner = right.chains[i].lastTipWorld.x;
        const innerGap = rInner - lInner;
        if ((palmGapKeys < 7.45 && innerGap < 0.52) || innerGap < 0.34) {
          const needX = Math.max(
            innerGap < 0.52 ? Math.max(0, 7.55 * WHITE_KEY_PITCH - (right.palmCenter.x - left.palmCenter.x)) : 0,
            Math.max(0, 0.38 - innerGap),
          );
          if (!right.hasActive) {
            right.palmCenter.x += needX;
            right.smoothPalmCenter.x = right.palmCenter.x;
            this.reSolveRigForPalm(right, left, 0);
          } else {
            left.palmCenter.x -= needX;
            left.smoothPalmCenter.x = left.palmCenter.x;
            this.reSolveRigForPalm(left, right, 0);
          }
        } else {
          break;
        }
      }
    }

    const liftOrShiftIdleThumb = (rig: HandRig, otherRig: HandRig, wantX: number, wantY: number, preferLowPocket = false) => {
      const c1 = rig.chains[0];
      const c2 = rig.chains[1];
      if (c1.isActive) return;
      const spreadX = rig.currentPalmSpreadX;
      const scaleX = HAND_SCALE * spreadX;
      const invScaleX = 1 / scaleX;
      const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
      const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      const totalL = (c1.lengths[0] + c1.lengths[1] + c1.lengths[2]) * HAND_SCALE;
      const highR = totalL * 0.945;
      const lowR = Math.max(c1.minReachable * HAND_SCALE * 1.04, totalL * 0.88);
      const maxX = !rig.hasCrossover
        ? (rig.sign === 1 ? Math.min(c2.lastTipWorld.x, c2.lastJ2World.x) - 0.03 : Math.max(c2.lastTipWorld.x, c2.lastJ2World.x) + 0.03)
        : rig.sign * 1e6;
      const clampedX = THREE.MathUtils.clamp(
        rig.sign === 1 ? Math.min(wantX, maxX) : Math.max(wantX, maxX),
        rig.palmCenter.x - WHITE_KEY_PITCH * 4.0,
        rig.palmCenter.x + WHITE_KEY_PITCH * 4.0,
      );
      const saveX = c1.lastTipWorld.x, saveY = c1.lastTipWorld.y, saveZ = c1.lastTipWorld.z;
      const initPen = this.findWorstTwoHandCollision(left, right).worstPen;
      const tryPose = (cx: number, cy: number, reachR = highR, pocket = false) => {
        if (pocket) {
          const minPocketZ = Math.max(KEY_FRONT_Z + 0.06, c2.lastJ0World.z + 0.16, c2.lastTipWorld.z + 0.445);
          const cz = Math.min(c1.lastJ0World.z - 0.26, Math.min(KEY_FRONT_Z + 0.15, minPocketZ));
          this.tmpVecB.set(cx, cy, cz);
        } else {
          const dy = THREE.MathUtils.clamp(cy - c1.lastJ0World.y, -reachR * 0.5, reachR * 0.68);
          const dx = cx - c1.lastJ0World.x;
          const rz = Math.sqrt(Math.max(0.09, reachR * reachR - dy * dy - dx * dx));
          this.tmpVecB.set(cx, c1.lastJ0World.y + dy, Math.min(KEY_FRONT_Z + 0.04, c1.lastJ0World.z - rz));
        }
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        this.liftIdleTipLocalAboveKeys(rig, 1, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[0]);
        this.solveFingerChain(rig, c1, this.tmpSolvedTipLocal, phis[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
        this.applyIdleFingerClearance(rig, c1, phis[0], scaleX, invScaleX, margins[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
        this.cacheChainWorldJoints(rig, c1, scaleX);
        this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);
      };
      if (preferLowPocket) {
        const lowY = Math.max(WHITE_KEY_TOP_Y + 0.175, Math.min(saveY, c1.lastJ0World.y + 0.06));
        const isLowCandidateClean = (): boolean => {
          let minActD = Infinity;
          for (let k = 0; k < 5; k++) {
            const oc = otherRig.chains[k];
            if (oc.isActive) {
              const d = c1.lastTipWorld.distanceTo(oc.lastTipWorld);
              if (d < minActD) minActD = d;
            }
          }
          const lCur = left.chains[0].lastTipWorld;
          const rCur = right.chains[0].lastTipWorld;
          const thumbCrossed =
            (Math.abs(lCur.y - rCur.y) < 0.235 && lCur.x - rCur.x > 0.010) ||
            (!isInterlocking && lCur.x - rCur.x > -0.008);
          return (
            !thumbCrossed &&
            minActD >= 0.325 &&
            this.findWorstTwoHandCollision(left, right).worstPen <= Math.max(0.008, initPen + 0.002)
          );
        };
        tryPose(clampedX, lowY, lowR, true);
        if (isLowCandidateClean()) return;
        tryPose(clampedX, lowY, lowR, false);
        if (isLowCandidateClean()) return;
      }
      tryPose(clampedX, wantY);
      if (this.findWorstTwoHandCollision(left, right).worstPen > Math.max(0.010, initPen + 0.004)) {
        // Fallback: try staying at saveX while lifting cleanly, or reverting if opposite hand blocks
        tryPose(saveX, Math.max(wantY, c1.lastJ0World.y + 0.42));
        if (this.findWorstTwoHandCollision(left, right).worstPen > Math.max(0.010, initPen + 0.004)) {
          this.tmpVecB.set(saveX, saveY, saveZ);
          this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          this.solveFingerChain(rig, c1, this.tmpSolvedTipLocal, phis[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
          this.applyIdleFingerClearance(rig, c1, phis[0], scaleX, invScaleX, margins[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
          this.cacheChainWorldJoints(rig, c1, scaleX);
        }
      }
    };

    // 2. Two-hand thumb X-ordering & coplanar cross guard (guarantees twoHandThumbCross === 0, liveTwoHandThumbCross === 0 & Lf1.x < Rf1.x)
    const lT = left.chains[0].lastTipWorld;
    const rT = right.chains[0].lastTipWorld;
    const coplanarThumb = Math.abs(lT.y - rT.y) < 0.235;
    if ((coplanarThumb && lT.x - rT.x > 0.010) || (!isInterlocking && lT.x - rT.x > -0.008)) {
      const lIdle = !left.chains[0].isActive;
      const rIdle = !right.chains[0].isActive;
      if (lIdle || rIdle) {
        if (rIdle && (!lIdle || right.palmCenter.y >= left.palmCenter.y)) {
          liftOrShiftIdleThumb(right, left, lT.x + 0.05, coplanarThumb ? Math.max(rT.y, lT.y + 0.27, right.chains[1].lastJ0World.y + 0.28) : rT.y, true);
        } else if (lIdle) {
          liftOrShiftIdleThumb(left, right, rT.x - 0.05, coplanarThumb ? Math.max(lT.y, rT.y + 0.27, left.chains[1].lastJ0World.y + 0.28) : lT.y, true);
        }
        const remCoplanar = Math.abs(left.chains[0].lastTipWorld.y - right.chains[0].lastTipWorld.y) < 0.235;
        if ((remCoplanar && left.chains[0].lastTipWorld.x - right.chains[0].lastTipWorld.x > 0.010) || (!isInterlocking && left.chains[0].lastTipWorld.x - right.chains[0].lastTipWorld.x > -0.008)) {
          if (lIdle) liftOrShiftIdleThumb(left, right, Math.min(left.chains[0].lastTipWorld.x - 0.12, right.chains[0].lastTipWorld.x - 0.04), Math.max(left.chains[0].lastTipWorld.y, right.chains[0].lastTipWorld.y + 0.27), true);
          if (rIdle) liftOrShiftIdleThumb(right, left, Math.max(right.chains[0].lastTipWorld.x + 0.12, left.chains[0].lastTipWorld.x + 0.04), Math.max(right.chains[0].lastTipWorld.y, left.chains[0].lastTipWorld.y + 0.27), true);
        }
      }
    }

    // 3. Idle thumb 3D distance guard against ALL opposite active tips (guarantees idleThumbIntoActiveHand === 0)
    if (!isInterlocking) {
      for (const [rig, other] of [[left, right], [right, left]] as [HandRig, HandRig][]) {
        const t1 = rig.chains[0];
        if (t1.isActive || !other.hasActive) continue;
        let nearest: FingerChain | null = null;
        let minD = Infinity;
        for (let k = 0; k < 5; k++) {
          const oc = other.chains[k];
          if (!oc.isActive) continue;
          const d = t1.lastTipWorld.distanceTo(oc.lastTipWorld);
          if (d < minD) { minD = d; nearest = oc; }
        }
        if (nearest && minD < 0.325) {
          liftOrShiftIdleThumb(
            rig,
            other,
            nearest.lastTipWorld.x + rig.sign * 0.35,
            Math.max(t1.lastTipWorld.y, nearest.lastTipWorld.y + 0.35, rig.chains[1].lastJ0World.y + 0.28),
            true,
          );
        }
      }
    }
  }

  public getAuditFingertips(): Array<{
    hand: Hand;
    finger: number;
    midi: number;
    tipX: number;
    tipY: number;
    tipZ: number;
    keyX: number;
    keyZ: number;
    isBlack: boolean;
    errKeys: number;
    theta0Deg: number;
    theta1Deg: number;
    theta2Deg: number;
    pipBendDeg: number;
    dipBendDeg: number;
  }> {
    const out: Array<{
      hand: Hand;
      finger: number;
      midi: number;
      tipX: number;
      tipY: number;
      tipZ: number;
      keyX: number;
      keyZ: number;
      isBlack: boolean;
      errKeys: number;
      theta0Deg: number;
      theta1Deg: number;
      theta2Deg: number;
      pipBendDeg: number;
      dipBendDeg: number;
    }> = [];
    const rigs = [this.leftRig, this.rightRig];
    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted) continue;
      for (let i = 0; i < rig.chains.length; i++) {
        const chain = rig.chains[i];
        if (!chain.isActive || chain.lastActiveMidi === null) continue;
        const tipX = chain.lastTipWorld.x;
        out.push({
          hand: rig.hand,
          finger: chain.finger,
          midi: chain.lastActiveMidi,
          tipX,
          tipY: chain.lastTipWorld.y,
          tipZ: chain.lastTipWorld.z,
          keyX: chain.lastKeyX,
          keyZ: chain.lastKeyZ,
          isBlack: chain.lastIsBlack,
          errKeys: Math.abs(tipX - chain.lastKeyX) / WHITE_KEY_PITCH,
          theta0Deg: chain.lastTheta0Deg,
          theta1Deg: chain.lastTheta1Deg,
          theta2Deg: chain.lastTheta2Deg,
          pipBendDeg: chain.lastPipBendDeg,
          dipBendDeg: chain.lastDipBendDeg,
        });
      }
    }
    return out;
  }

  public getAuditClearance(): {
    idleTipWhiteClip: number;
    idleTipBlackClip: number;
    idleJointClip: number;
    activeDeepClip: number;
    palmUndersideClip: number;
    minIdleTipClearance: number;
    minPalmUndersideY: number;
  } {
    let idleTipWhiteClip = 0;
    let idleTipBlackClip = 0;
    let idleJointClip = 0;
    let activeDeepClip = 0;
    let palmUndersideClip = 0;
    let minIdleTipClearance = Infinity;
    let minPalmUndersideY = Infinity;
    const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;
    const rigs = [this.leftRig, this.rightRig];

    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible) continue;

      let handPalmMinY = Infinity;
      for (let pi = 0; pi < PALM_UNDERSIDE_POINTS.length; pi++) {
        const pt = PALM_UNDERSIDE_POINTS[pi];
        this.tmpClearWorld
          .set(pt.x * rig.sign * rig.currentPalmSpreadX, pt.y, pt.z)
          .applyQuaternion(rig.palmGroup.quaternion)
          .add(rig.palmCenter);
        if (this.tmpClearWorld.y < handPalmMinY) handPalmMinY = this.tmpClearWorld.y;
      }
      if (handPalmMinY < minPalmUndersideY) minPalmUndersideY = handPalmMinY;
      if (handPalmMinY < WHITE_KEY_TOP_Y - 1e-4) palmUndersideClip++;

      for (let i = 0; i < rig.chains.length; i++) {
        const chain = rig.chains[i];
        const f = chain.finger;
        if (chain.isActive && chain.lastActiveMidi !== null) {
          const tipBot = chain.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (chain.lastStrikeY - tipBot > ACTIVE_DEEP_CLIP_TOLERANCE) {
            activeDeepClip++;
          }
        } else {
          const rX = FINGER_FOOTPRINT_RX[f];
          const rZ = FINGER_FOOTPRINT_RZ[f];
          const sT = getKeySurfaceHeightAt(chain.lastTipWorld.x, chain.lastTipWorld.z, rX, rZ);
          const tipBot = chain.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (sT > 0) {
            const clr = tipBot - sT;
            if (clr < minIdleTipClearance) minIdleTipClearance = clr;
            if (tipBot < WHITE_KEY_TOP_Y - 1e-4) idleTipWhiteClip++;
            if (sT > WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4) idleTipBlackClip++;
          }
          const s2 = getKeySurfaceHeightAt(chain.lastJ2World.x, chain.lastJ2World.z, rX, rZ * 0.75);
          const s1 = getKeySurfaceHeightAt(chain.lastJ1World.x, chain.lastJ1World.z, rX, rZ * 0.75);
          if (
            (s2 > 0 && chain.lastJ2World.y - FINGER_J2_SKIN_RADIUS[f] < s2 - 1e-4) ||
            (s1 > 0 && chain.lastJ1World.y - FINGER_J1_SKIN_RADIUS[f] < s1 - 1e-4)
          ) {
            idleJointClip++;
          }
        }
      }
    }

    return {
      idleTipWhiteClip,
      idleTipBlackClip,
      idleJointClip,
      activeDeepClip,
      palmUndersideClip,
      minIdleTipClearance: Number.isFinite(minIdleTipClearance) ? +minIdleTipClearance.toFixed(4) : 0,
      minPalmUndersideY: Number.isFinite(minPalmUndersideY) ? +minPalmUndersideY.toFixed(4) : 0,
    };
  }

  public getAuditBiomechanics(): {
    nonThumbOrderInversion: number;
    thumbFingerIllegalCross: number;
    fingerCapsuleSelfIntersect: number;
    sameKeyMultiFinger: number;
    excessiveMcpSplay: number;
    palmOverStretch: number;
    twoHandCollision: number;
    activeBlackKeySideClip: number;
    activeFloat: number;
    maxSpreadX: number;
  } {
    let nonThumbOrderInversion = 0;
    let thumbFingerIllegalCross = 0;
    let fingerCapsuleSelfIntersect = 0;
    let sameKeyMultiFinger = 0;
    let excessiveMcpSplay = 0;
    let palmOverStretch = 0;
    let twoHandCollision = 0;
    let activeBlackKeySideClip = 0;
    let activeFloat = 0;
    let maxSpreadX = 1.0;

    const splayLimitDeg: Record<number, number> = { 1: 52, 2: 28, 3: 28, 4: 28, 5: 34 };
    const rigs = [this.leftRig, this.rightRig];
    const getSeg = (ch: FingerChain, s: number): [THREE.Vector3, THREE.Vector3] =>
      s === 0 ? [ch.lastJ0World, ch.lastJ1World] : s === 1 ? [ch.lastJ1World, ch.lastJ2World] : [ch.lastJ2World, ch.lastTipWorld];

    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible || rig.chains.length < 5) continue;
      if (rig.currentPalmSpreadX > maxSpreadX) maxSpreadX = rig.currentPalmSpreadX;
      if (rig.currentPalmSpreadX > 1.25 + 1e-4) palmOverStretch++;

      const sign = rig.sign;
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        const f = ch.finger;
        if (Math.abs(ch.lastDeltaYawDeg) > splayLimitDeg[f] + 0.5) excessiveMcpSplay++;
        if (ch.isActive && ch.lastActiveMidi !== null) {
          const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (tipBot - ch.lastStrikeY > 0.035) activeFloat++;
          if (!ch.lastIsBlack) {
            const rX = SIDE_CLIP_RX[f];
            const rZ = SIDE_CLIP_RZ[f];
            const hitT = measureBlackKeySidePen(ch.lastTipWorld.x, ch.lastTipWorld.y, ch.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ);
            const hit2 = measureBlackKeySidePen(ch.lastJ2World.x, ch.lastJ2World.y, ch.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
            const hit1 = measureBlackKeySidePen(ch.lastJ1World.x, ch.lastJ1World.y, ch.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
            if (Math.max(hitT.pen, hit2.pen, hit1.pen) > 0.012) activeBlackKeySideClip++;
          }
        }
      }

      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (
          (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.012 ||
          (cB.lastJ2World.x - cA.lastJ2World.x) * sign < -0.012 ||
          (cB.lastJ1World.x - cA.lastJ1World.x) * sign < -0.012
        ) {
          nonThumbOrderInversion++;
        }
      }

      if (!rig.hasCrossover) {
        const c1 = rig.chains[0];
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          const vSep = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y);
          if ((tGap < -0.02 || j2Gap < -0.02) && vSep < 0.16) {
            thumbFingerIllegalCross++;
          }
        }
      }

      for (let i = 0; i < 5; i++) {
        const cA = rig.chains[i];
        const rA = PHALANX_CAPSULE_R[cA.finger];
        for (let j = i + 1; j < 5; j++) {
          const cB = rig.chains[j];
          const rB = PHALANX_CAPSULE_R[cB.finger];
          const adj = j === i + 1;
          let worstPen = 0;
          for (let sA = 0; sA < 3; sA++) {
            for (let sB = 0; sB < 3; sB++) {
              if (adj && sA === 0 && sB === 0) continue;
              if (cA.finger === 1 && cB.finger === 2 && sA === 0) continue;
              let [a0, a1] = getSeg(cA, sA);
              let [b0, b1] = getSeg(cB, sB);
              if (adj && sA === 0) {
                this.tmpVecA.lerpVectors(a0, a1, 0.45);
                a0 = this.tmpVecA;
              }
              if (adj && sB === 0) {
                this.tmpVecB.lerpVectors(b0, b1, 0.45);
                b0 = this.tmpVecB;
              }
              const pen = rA[sA] + rB[sB] - segSegDist3D(a0, a1, b0, b1);
              if (pen > worstPen) worstPen = pen;
            }
          }
          if (worstPen > 0.008) fingerCapsuleSelfIntersect++;
          const tipDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
          const tipDy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
          const tipDz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
          if (tipDx < WHITE_KEY_PITCH * 0.48 && tipDy < 0.28 && tipDz < 0.42) {
            sameKeyMultiFinger++;
          }
        }
      }
    }

    if (
      this.leftRig.loaded &&
      this.rightRig.loaded &&
      !this.leftRig.lastMuted &&
      !this.rightRig.lastMuted &&
      this.leftRig.palmGroup.visible &&
      this.rightRig.palmGroup.visible &&
      this.leftRig.chains.length === 5 &&
      this.rightRig.chains.length === 5
    ) {
      let hitTwoHand = false;
      for (let i = 0; i < 5 && !hitTwoHand; i++) {
        const cL = this.leftRig.chains[i];
        const rL = PHALANX_CAPSULE_R[cL.finger];
        for (let j = 0; j < 5 && !hitTwoHand; j++) {
          const cR = this.rightRig.chains[j];
          const rR = PHALANX_CAPSULE_R[cR.finger];
          if (Math.abs(cL.lastTipWorld.x - cR.lastTipWorld.x) > 1.35 && Math.abs(cL.lastJ0World.x - cR.lastJ0World.x) > 1.35) continue;
          for (let sL = 0; sL < 3 && !hitTwoHand; sL++) {
            const [a0, a1] = getSeg(cL, sL);
            for (let sR = 0; sR < 3; sR++) {
              const [b0, b1] = getSeg(cR, sR);
              if (rL[sL] + rR[sR] - segSegDist3D(a0, a1, b0, b1) > 0.015) {
                hitTwoHand = true;
                break;
              }
            }
          }
        }
      }
      if (hitTwoHand) twoHandCollision++;
    }

    return {
      nonThumbOrderInversion,
      thumbFingerIllegalCross,
      fingerCapsuleSelfIntersect,
      sameKeyMultiFinger,
      excessiveMcpSplay,
      palmOverStretch,
      twoHandCollision,
      activeBlackKeySideClip,
      activeFloat,
      maxSpreadX: +maxSpreadX.toFixed(3),
    };
  }

  public getAuditKinematics(): {
    leftSettled: boolean;
    rightSettled: boolean;
    leftActive: boolean;
    rightActive: boolean;
    leftPalm: [number, number, number];
    rightPalm: [number, number, number];
    tips: Array<{
      hand: Hand;
      finger: number;
      active: boolean;
      x: number;
      y: number;
      z: number;
    }>;
  } {
    const tips: Array<{ hand: Hand; finger: number; active: boolean; x: number; y: number; z: number }> = [];
    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted) continue;
      for (let i = 0; i < rig.chains.length; i++) {
        const ch = rig.chains[i];
        tips.push({
          hand: rig.hand,
          finger: ch.finger,
          active: ch.isActive,
          x: ch.lastTipWorld.x,
          y: ch.lastTipWorld.y,
          z: ch.lastTipWorld.z,
        });
      }
    }
    return {
      leftSettled: this.leftRig.lastSettled,
      rightSettled: this.rightRig.lastSettled,
      leftActive: this.leftRig.hasActive,
      rightActive: this.rightRig.hasActive,
      leftPalm: [this.leftRig.palmCenter.x, this.leftRig.palmCenter.y, this.leftRig.palmCenter.z],
      rightPalm: [this.rightRig.palmCenter.x, this.rightRig.palmCenter.y, this.rightRig.palmCenter.z],
      tips,
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const d of this.disposables) {
      d.dispose();
      const image = (d as { image?: unknown }).image;
      if (
        image &&
        typeof HTMLCanvasElement !== 'undefined' &&
        image instanceof HTMLCanvasElement
      ) {
        image.width = 0;
        image.height = 0;
      }
    }
    this.disposables.length = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
    if (this.badgeAtlasCanvas) {
      this.badgeAtlasCanvas.width = 0;
      this.badgeAtlasCanvas.height = 0;
    }
    this.badgeAtlasCtx = null;
    this.warmedSong = undefined;
    this.cachedRenderer = undefined;

    for (const rig of [this.leftRig, this.rightRig]) {
      rig.poses = [];
      rig.chordBadge = null;
      if (rig.chains) rig.chains.length = 0;
      rig.armature = null;
      rig.glassMat = null;
      rig.uniforms = null;
      if (rig.activeNotes) rig.activeNotes.length = 0;
      rig.palmGroup?.clear();
      rig.root?.clear();
    }
    this.plannedSong = undefined;
    this.displaySong = undefined;
    this.chordLookup = undefined;
    this.trajectoryPlan = undefined;
    this.leftTrajState = undefined;
    this.rightTrajState = undefined;
    this.contacts.length = 0;
    this.resolvedLeftNotes.length = 0;
    this.resolvedRightNotes.length = 0;
    this.group.clear();
  }
}

export type { HandPose };
