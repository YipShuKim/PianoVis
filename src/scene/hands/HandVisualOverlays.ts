import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  FingerNumber, Hand, KeySignature, NoteEvent,
  PlaybackSnapshot, SongDefinition, VisualizerSettings,
} from '../../types/piano';
import { KEY_FRONT_Z, WHITE_KEY_TOP_Y, formatNoteBadgeText } from '../../utils/musicTheory';
import {
  buildChordSymbolLookup, detectChordSymbol, findTrueBassMidiAtBeat,
  type ChordSymbolLookup,
} from '../../utils/chordSymbol';
import {
  COLOR_LH, COLOR_LH_BRIGHT, COLOR_RH, COLOR_RH_BRIGHT,
  getCachedKeySpec, type PianoKeyboard3D,
} from '../PianoKeyboard3D';
import {
  CORE_HAND_BADGE_LABELS, CRYSTAL_GLASS_FRAGMENT_COMMON, CRYSTAL_GLASS_FRAGMENT_OPAQUE,
  CRYSTAL_GLASS_VERTEX_BEGIN, CRYSTAL_GLASS_VERTEX_COMMON, FINGER_BONE_NAMES,
  HAND_AURA_FRAGMENT_SHADER, HAND_AURA_VERTEX_SHADER, HAND_BADGE_ATLAS_SIZE,
  HAND_BADGE_FRAGMENT_SHADER, HAND_BADGE_MAX_W, HAND_BADGE_PAD, HAND_BADGE_ROW_H,
  HAND_BADGE_VERTEX_SHADER, HAND_OVERLAY_POOL_SIZE, HAND_SCALE, REST_CURVE_LOCAL,
  WHITE_STRIKE_Z_OFFSET,
} from './handConstants';
import { buildReachLut } from './handIK';
import type { BadgeTextureEntry, FingerChain, GlassUniforms, HandRig } from './handTypes';

/**
 * Owns Three.js visual resources for 3D hands: fingertip aura instanced mesh,
 * 2D badge atlas + instanced mesh, crystal Fresnel glass shader, rig construction,
 * and WebXR GLB skeleton binding. Strictly visual — contains zero kinematics logic.
 */
export class HandVisualOverlays {
  private readonly loader = new GLTFLoader();
  private readonly disposables: Array<{ dispose: () => void }> = [];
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
  private readonly auraInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly auraInstanced: THREE.InstancedMesh;
  private readonly badgeInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly badgeInstanced: THREE.InstancedMesh;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly lhBrightColor = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly rhBrightColor = new THREE.Color(COLOR_RH_BRIGHT);
  private readonly tmpStrike = new THREE.Vector3();
  private prevAuraCount = 0;
  private prevBadgeCount = 0;
  private disposed = false;

  constructor(group: THREE.Group, _maxAnisotropy = 16) {
    const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function';
    if (hasDom) {
      this.auraTexture = this.createAuraTexture();
      this.badgeAtlasCanvas = document.createElement('canvas');
      this.badgeAtlasCanvas.width = this.badgeAtlasCanvas.height = HAND_BADGE_ATLAS_SIZE;
      this.badgeAtlasCtx = this.badgeAtlasCanvas.getContext('2d');
      this.badgeAtlasTex = new THREE.CanvasTexture(this.badgeAtlasCanvas);
      this.badgeAtlasTex.colorSpace = THREE.SRGBColorSpace;
      this.badgeAtlasTex.generateMipmaps = true;
      this.badgeAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
      this.badgeAtlasTex.magFilter = THREE.LinearFilter;
      // Screen-aligned billboards do not benefit from anisotropic filtering
      this.badgeAtlasTex.anisotropy = 1;
    }

    const auraBuilt = this.createInstancedOverlay(
      group, 'HandFingertipAurasInstanced', 5, 7,
      [['aAuraGeom', 4, 0], ['aAuraColor', 3, 4]],
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: this.auraTexture } },
        vertexShader: HAND_AURA_VERTEX_SHADER,
        fragmentShader: HAND_AURA_FRAGMENT_SHADER,
        transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, depthTest: true, side: THREE.FrontSide,
      }),
      true,
    );
    this.auraInterleaved = auraBuilt.buffer;
    this.auraInstanced = auraBuilt.mesh;

    const badgeBuilt = this.createInstancedOverlay(
      group, 'HandBadgesInstanced', 20, 10,
      [['aPosAlpha', 4, 0], ['aSize', 2, 4], ['aUvRect', 4, 6]],
      new THREE.ShaderMaterial({
        uniforms: { uAtlas: { value: this.badgeAtlasTex } },
        vertexShader: HAND_BADGE_VERTEX_SHADER,
        fragmentShader: HAND_BADGE_FRAGMENT_SHADER,
        transparent: true, depthTest: false, depthWrite: false,
      }),
      false,
    );
    this.badgeInterleaved = badgeBuilt.buffer;
    this.badgeInstanced = badgeBuilt.mesh;

    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false, depthWrite: true, depthTest: true,
      transparent: true, blending: THREE.NoBlending, opacity: 1,
      side: THREE.FrontSide, fog: false, toneMapped: false,
    });
    if (this.auraTexture) this.disposables.push(this.auraTexture);
    if (this.badgeAtlasTex) this.disposables.push(this.badgeAtlasTex);
    this.disposables.push(this.sharedPrepassMat);

    if (this.badgeAtlasCtx) this.prewarmCoreBadges();
  }

  private createInstancedOverlay(
    group: THREE.Group,
    name: string,
    renderOrder: number,
    stride: number,
    attrs: ReadonlyArray<readonly [string, number, number]>,
    mat: THREE.ShaderMaterial,
    rotateFlat: boolean,
  ) {
    const geo = new THREE.PlaneGeometry(1, 1);
    if (rotateFlat) geo.rotateX(-Math.PI / 2);
    const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(HAND_OVERLAY_POOL_SIZE * stride), stride);
    buffer.setUsage(THREE.DynamicDrawUsage);
    for (const [attrName, size, offset] of attrs) {
      geo.setAttribute(attrName, new THREE.InterleavedBufferAttribute(buffer, size, offset));
    }
    const mesh = new THREE.InstancedMesh(geo, mat, HAND_OVERLAY_POOL_SIZE);
    mesh.name = name;
    mesh.renderOrder = renderOrder;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    this.disposables.push(geo, mat, mesh);
    return { buffer, mesh };
  }

  public initTextures(renderer: THREE.WebGLRenderer): void {
    this.cachedRenderer = renderer;
    if (this.auraTexture) renderer.initTexture(this.auraTexture);
    if (this.badgeAtlasTex) renderer.initTexture(this.badgeAtlasTex);
  }

  public hasBadgeAtlas(): boolean { return this.badgeAtlasCtx !== null; }
  public isSongWarmed(song: SongDefinition): boolean { return this.warmedSong === song; }

  private createAuraTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.48);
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
    this.badgeAtlasCtx?.clearRect(0, 0, HAND_BADGE_ATLAS_SIZE, HAND_BADGE_ATLAS_SIZE);
    this.badgeAtlasScale = scale;
    this.badgeAtlasCursorX = this.badgeAtlasCursorY = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
  }

  private paintBadgeIntoAtlas(hand: Hand, label: string, scale: number, markUpload: boolean): BadgeTextureEntry | null {
    const map = this.badgeAtlasEntries[hand];
    const existing = map.get(label);
    if (existing) return existing;
    const ctx = this.badgeAtlasCtx;
    if (!ctx) return null;

    const h = HAND_BADGE_ROW_H;
    const font = `800 ${label.length <= 1 ? 48 : label.length <= 2 ? 41 : 35}px Inter, -apple-system, sans-serif`;
    ctx.font = font;
    const w = Math.max(h, Math.min(HAND_BADGE_MAX_W, Math.ceil(ctx.measureText(label).width + 50)));
    const tileW = Math.ceil(w * scale);
    const tileH = Math.ceil(h * scale);

    let px = this.badgeAtlasCursorX;
    let py = this.badgeAtlasCursorY;
    if (px + tileW + HAND_BADGE_PAD > HAND_BADGE_ATLAS_SIZE) { px = 0; py += tileH + HAND_BADGE_PAD; }
    if (py + tileH > HAND_BADGE_ATLAS_SIZE) return null;
    this.badgeAtlasCursorX = px + tileW + HAND_BADGE_PAD;
    this.badgeAtlasCursorY = py;

    if (typeof ctx.save === 'function') {
      const isRight = hand === 'right';
      const pad = 12, pillW = w - 24, pillH = h - 24, r = pillH / 2;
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
      ctx.fillStyle = isRight ? 'rgba(245, 158, 11, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = isRight ? 'rgba(253, 230, 138, 0.98)' : 'rgba(186, 230, 253, 0.98)';
      ctx.stroke();
      ctx.fillStyle = isRight ? '#1f1202' : '#061a26';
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
    if (markUpload && this.badgeAtlasTex) this.badgeAtlasTex.needsUpdate = true;
    return entry;
  }

  private prewarmCoreBadges(): void {
    this.resetBadgeAtlas(1.0);
    for (const hand of ['left', 'right'] as Hand[]) {
      for (const lbl of CORE_HAND_BADGE_LABELS) this.paintBadgeIntoAtlas(hand, lbl, 1.0, false);
    }
    if (this.badgeAtlasTex) this.badgeAtlasTex.needsUpdate = true;
  }

  public setSong(
    song: SongDefinition,
    leftRig: HandRig,
    rightRig: HandRig,
    chordLookup?: ChordSymbolLookup,
    renderer?: THREE.WebGLRenderer,
  ): void {
    if (renderer) this.cachedRenderer = renderer;
    if (!this.badgeAtlasCtx || !this.badgeAtlasTex) return;
    if (this.warmedSong === song) {
      if (this.cachedRenderer && this.badgeAtlasTex.needsUpdate) this.cachedRenderer.initTexture(this.badgeAtlasTex);
      return;
    }
    this.warmedSong = song;

    const leftLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const rightLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const addBoth = (lbl?: string | null) => { if (lbl) { leftLabels.add(lbl); rightLabels.add(lbl); } };
    const keySig = song.keySignature;
    const notes = song.notes;

    const uniqueMidis = new Set<number>();
    for (const n of notes) uniqueMidis.add(n.midi);
    uniqueMidis.forEach((midi) => {
      addBoth(formatNoteBadgeText(midi, 1, 'note', keySig, 'fixed'));
      for (const mode of ['jianpu', 'solfege'] as const) {
        addBoth(formatNoteBadgeText(midi, 1, mode, keySig, 'fixed'));
        addBoth(formatNoteBadgeText(midi, 1, mode, keySig, 'movable'));
      }
    });

    const lookup = chordLookup ?? (keySig ? buildChordSymbolLookup(notes, keySig, song.pedalEvents) : undefined);
    if (lookup) {
      lookup.byNoteId.forEach((g) => addBoth(g.symbol));
      lookup.singleHandByNoteId.forEach((g) => addBoth(g.symbol));
      for (const g of lookup.combined) addBoth(g.symbol);
    }

    const activeSlice: NoteEvent[] = [];
    const leftSlice: number[] = [], rightSlice: number[] = [], bothSlice: number[] = [];
    let noteIdx = 0;
    while (noteIdx < notes.length) {
      const beat = notes[noteIdx].startBeat;
      for (let k = activeSlice.length - 1; k >= 0; k--) {
        if (activeSlice[k].startBeat + activeSlice[k].durationBeats <= beat + 1e-5) activeSlice.splice(k, 1);
      }
      while (noteIdx < notes.length && notes[noteIdx].startBeat <= beat + 0.025) activeSlice.push(notes[noteIdx++]);
      if (activeSlice.length < 3) continue;
      leftSlice.length = rightSlice.length = bothSlice.length = 0;
      let minAll = Infinity;
      for (const n of activeSlice) {
        bothSlice.push(n.midi);
        if (n.midi < minAll) minAll = n.midi;
        (n.hand === 'left' ? leftSlice : rightSlice).push(n.midi);
      }
      const pedalBass = findTrueBassMidiAtBeat(notes, song.pedalEvents, beat, Number.isFinite(minAll) ? [minAll] : undefined);
      const bassCands = pedalBass !== undefined && pedalBass !== minAll ? [undefined, minAll, pedalBass] : [undefined, minAll];
      for (const bass of bassCands) {
        if (leftSlice.length >= 3) { const s = detectChordSymbol(leftSlice, keySig, bass); if (s) leftLabels.add(s); }
        if (rightSlice.length >= 3) { const s = detectChordSymbol(rightSlice, keySig, bass); if (s) rightLabels.add(s); }
        if (leftSlice.length >= 3 || rightSlice.length >= 3) {
          const s = detectChordSymbol(bothSlice, keySig, bass);
          if (s) { if (leftSlice.length >= 3) leftLabels.add(s); if (rightSlice.length >= 3) rightLabels.add(s); }
        }
      }
    }

    const leftArr = Array.from(leftLabels), rightArr = Array.from(rightLabels);
    for (const scale of [1.0, 0.85, 0.72, 0.58, 0.45]) {
      this.resetBadgeAtlas(scale);
      if (
        leftArr.every((l) => this.paintBadgeIntoAtlas('left', l, scale, false) !== null) &&
        rightArr.every((l) => this.paintBadgeIntoAtlas('right', l, scale, false) !== null)
      ) break;
    }

    for (const rig of [leftRig, rightRig]) {
      rig.chordBadge = null;
      rig.lastChordBassKey = -1;
      rig.badgeEntry.fill(null);
      rig.lastBadgeMidi.fill(-1);
      rig.lastBadgeFinger.fill(-1);
      rig.lastBadgeLabel.fill('');
    }
    this.badgeAtlasTex.needsUpdate = true;
    this.cachedRenderer?.initTexture(this.badgeAtlasTex);
  }

  public getOrCreateBadgeTexture(hand: Hand, label: string): BadgeTextureEntry | null {
    return this.badgeAtlasEntries[hand].get(label) ?? this.paintBadgeIntoAtlas(hand, label, this.badgeAtlasScale, true);
  }

  public clearRigOverlays(rig: HandRig): void {
    if (rig.overlaysCleared) return;
    rig.auraVisible?.fill(0);
    rig.auraOpacity?.fill(0);
    rig.badgeVisible?.fill(0);
    rig.badgeOpacity?.fill(0);
    rig.badgeHoldTimers?.fill(0);
    rig.lastBadgeMidi?.fill(-1);
    rig.lastBadgeFinger?.fill(-1);
    rig.lastBadgeLabel?.fill('');
    rig.overlaysCleared = true;
  }

  public updateFingerBadge(
    rig: HandRig, idx: number, activeNote: NoteEvent | null, effectiveFinger: FingerNumber,
    badgeMode: VisualizerSettings['noteBadgeMode'], isPlaying: boolean, dt: number,
    posX: number, posY: number, posZ: number, keySignature: KeySignature | undefined, keySigStr: string,
  ): boolean {
    if (rig.chordBadge) {
      rig.badgeHoldTimers[idx] = 0;
      rig.badgeVisible[idx] = idx === 0 ? 1 : 0;
      if (idx === 0) {
        const entry = rig.chordBadge;
        rig.badgeEntry[idx] = entry;
        rig.badgeOpacity[idx] = 0.98;
        rig.badgeW[idx] = 0.36 * entry.aspect;
        rig.badgeH[idx] = 0.36;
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
    if (!isPlaying) rig.badgeHoldTimers[idx] = 0;

    if (badgeMode !== 'none' && activeNote) {
      let label = rig.lastBadgeLabel[idx];
      if (
        rig.lastBadgeMidi[idx] !== activeNote.midi ||
        rig.lastBadgeFinger[idx] !== effectiveFinger ||
        rig.lastBadgeMode !== badgeMode ||
        rig.lastBadgeKeySig !== keySigStr
      ) {
        label = formatNoteBadgeText(activeNote.midi, effectiveFinger, badgeMode, keySignature, rig.solfegeSystem);
        rig.lastBadgeMidi[idx] = activeNote.midi;
        rig.lastBadgeFinger[idx] = effectiveFinger;
        rig.lastBadgeLabel[idx] = label;
      }
      const entry = label ? this.getOrCreateBadgeTexture(rig.hand, label) : null;
      if (entry) {
        rig.badgeEntry[idx] = entry;
        rig.badgeW[idx] = 0.24 * entry.aspect;
        rig.badgeH[idx] = 0.24;
        rig.badgeX[idx] = posX; rig.badgeY[idx] = posY; rig.badgeZ[idx] = posZ;
        rig.badgeVisible[idx] = 1;
        rig.badgeOpacity[idx] = isPlaying
          ? rig.badgeOpacity[idx] + (0.98 - rig.badgeOpacity[idx]) * (1 - Math.exp(-dt / 0.025))
          : 0.98;
        rig.badgeHoldTimers[idx] = holdDuration;
        rig.overlaysCleared = false;
        return false;
      }
    }

    if (badgeMode !== 'none' && holdDuration > 0 && rig.badgeHoldTimers[idx] > 0) {
      rig.badgeHoldTimers[idx] = Math.max(0, rig.badgeHoldTimers[idx] - dt);
      const t = rig.badgeHoldTimers[idx] / holdDuration;
      rig.badgeOpacity[idx] = Math.min(rig.badgeOpacity[idx], 0.98 * THREE.MathUtils.smoothstep(t, 0, 1));
      if (badgeMode === 'finger' && rig.loaded && rig.palmGroup.visible) {
        rig.badgeX[idx] = posX; rig.badgeY[idx] = posY; rig.badgeZ[idx] = posZ;
      }
      rig.badgeVisible[idx] = t > 0.04 ? 1 : 0;
      rig.overlaysCleared = false;
      return true;
    }

    if (rig.badgeVisible[idx] || rig.badgeOpacity[idx] !== 0 || rig.badgeHoldTimers[idx] !== 0) {
      rig.badgeVisible[idx] = 0; rig.badgeOpacity[idx] = 0; rig.badgeHoldTimers[idx] = 0;
      rig.lastBadgeMidi[idx] = -1; rig.lastBadgeFinger[idx] = -1; rig.lastBadgeLabel[idx] = '';
    }
    return false;
  }

  public updateHiddenHandBadges(
    rig: HandRig, dt: number, snapshot: PlaybackSnapshot, keyboard: PianoKeyboard3D,
    badgeMode: VisualizerSettings['noteBadgeMode'], keySignature: KeySignature | undefined, keySigStr: string,
  ): boolean {
    let anyAnimating = false;
    for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
      const idx = f - 1;
      rig.auraVisible[idx] = 0;
      rig.auraOpacity[idx] = 0;
      const activeNote = rig.activeByFinger[f];
      let bx = 0, by = 0, bz = 0;
      if (activeNote) {
        keyboard.getKeyStrikePoint(activeNote.midi, this.tmpStrike);
        const spec = getCachedKeySpec(activeNote.midi);
        bx = this.tmpStrike.x;
        by = this.tmpStrike.y + 0.36;
        bz = (spec.isBlack ? this.tmpStrike.z : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f]) - 0.02;
      }
      if (this.updateFingerBadge(rig, idx, activeNote, f, badgeMode, snapshot.isPlaying, dt, bx, by, bz, keySignature, keySigStr)) {
        anyAnimating = true;
      }
    }
    return anyAnimating;
  }

  public flushHandOverlays(leftRig: HandRig, rightRig: HandRig): void {
    const auraArr = this.auraInterleaved.array as Float32Array;
    const badgeArr = this.badgeInterleaved.array as Float32Array;
    let auraCount = 0, badgeCount = 0;
    let auraDirty = false, badgeDirty = false;

    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? leftRig : rightRig;
      if (!rig.root?.visible) continue;
      const col = r === 0 ? this.lhBrightColor : this.rhBrightColor;
      for (let i = 0; i < 5; i++) {
        if (rig.auraVisible[i] && rig.auraOpacity[i] > 0.015) {
          const aOp = rig.auraOpacity[i], o = auraCount++ * 7;
          const v0 = rig.auraX[i], v1 = rig.auraY[i], v2 = rig.auraZ[i], v3 = rig.auraScale[i];
          const v4 = col.r * aOp, v5 = col.g * aOp, v6 = col.b * aOp;
          if (
            auraArr[o] !== v0 || auraArr[o + 1] !== v1 || auraArr[o + 2] !== v2 ||
            auraArr[o + 3] !== v3 || auraArr[o + 4] !== v4 || auraArr[o + 5] !== v5 || auraArr[o + 6] !== v6
          ) {
            auraArr[o] = v0; auraArr[o + 1] = v1; auraArr[o + 2] = v2; auraArr[o + 3] = v3;
            auraArr[o + 4] = v4; auraArr[o + 5] = v5; auraArr[o + 6] = v6;
            auraDirty = true;
          }
        }
        const entry = rig.badgeVisible[i] && rig.badgeOpacity[i] > 0.015 ? rig.badgeEntry[i] : null;
        if (entry) {
          const o = badgeCount++ * 10;
          const v0 = rig.badgeX[i], v1 = rig.badgeY[i], v2 = rig.badgeZ[i], v3 = rig.badgeOpacity[i];
          const v4 = rig.badgeW[i], v5 = rig.badgeH[i];
          const v6 = entry.u0, v7 = entry.v0, v8 = entry.uW, v9 = entry.vH;
          if (
            badgeArr[o] !== v0 || badgeArr[o + 1] !== v1 || badgeArr[o + 2] !== v2 ||
            badgeArr[o + 3] !== v3 || badgeArr[o + 4] !== v4 || badgeArr[o + 5] !== v5 ||
            badgeArr[o + 6] !== v6 || badgeArr[o + 7] !== v7 || badgeArr[o + 8] !== v8 || badgeArr[o + 9] !== v9
          ) {
            badgeArr[o] = v0; badgeArr[o + 1] = v1; badgeArr[o + 2] = v2; badgeArr[o + 3] = v3;
            badgeArr[o + 4] = v4; badgeArr[o + 5] = v5; badgeArr[o + 6] = v6; badgeArr[o + 7] = v7;
            badgeArr[o + 8] = v8; badgeArr[o + 9] = v9;
            badgeDirty = true;
          }
        }
      }
    }

    const syncPool = (
      mesh: THREE.InstancedMesh,
      buf: THREE.InstancedInterleavedBuffer,
      count: number,
      prev: number,
      stride: number,
      dirty: boolean,
    ) => {
      if (count !== prev || (count > 0 && dirty)) {
        mesh.count = count;
        mesh.visible = count > 0;
        if (count > 0) {
          buf.clearUpdateRanges();
          buf.addUpdateRange(0, count * stride);
          buf.needsUpdate = true;
        }
      }
      return count;
    };
    this.prevAuraCount = syncPool(this.auraInstanced, this.auraInterleaved, auraCount, this.prevAuraCount, 7, auraDirty);
    this.prevBadgeCount = syncPool(this.badgeInstanced, this.badgeInterleaved, badgeCount, this.prevBadgeCount, 10, badgeDirty);
  }

  private createCrystalGlassMaterial(
    rig: HandRig, wristPosArm: THREE.Vector3, wristFwdArm: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const uniforms: GlassUniforms = {
      uOpacity: { value: 0.88 }, uRimBoost: { value: 0.0 },
      uRimColor: { value: new THREE.Color(rig.rimColorHex) },
      uWristPos: { value: wristPosArm.clone() }, uWristFwd: { value: wristFwdArm.clone() },
    };
    const material = new THREE.MeshPhongMaterial({
      color: rig.brightColor, emissive: rig.baseColor, emissiveIntensity: 0.22,
      specular: rig.rimColorHex, shininess: 96, transparent: true, opacity: 1.0,
      depthWrite: false, depthTest: true, fog: false, side: THREE.FrontSide,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    material.customProgramCacheKey = () => 'pianovis-crystal-fresnel-v4';
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', CRYSTAL_GLASS_VERTEX_COMMON)
        .replace('#include <begin_vertex>', CRYSTAL_GLASS_VERTEX_BEGIN);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', CRYSTAL_GLASS_FRAGMENT_COMMON)
        .replace('#include <opaque_fragment>', CRYSTAL_GLASS_FRAGMENT_OPAQUE);
    };
    return { material, uniforms };
  }

  public createHandRig(hand: Hand): HandRig {
    const isRight = hand === 'right';
    const root = new THREE.Group(); root.name = `Hand_${hand}`;
    const palmGroup = new THREE.Group(); palmGroup.name = `HandPalm_${hand}`;
    root.add(palmGroup);
    const startX = isRight ? 0.55 : -1.4;
    const palmCenter = new THREE.Vector3(startX, WHITE_KEY_TOP_Y + 0.62, KEY_FRONT_Z + 0.9);
    return {
      poses: [], poseIndex: -1, motion: 0, hand, sign: isRight ? 1 : -1,
      root, palmGroup, armature: null, loaded: false,
      bonesMatrixDirty: true,
      skeletonNeedsUpload: true,
      committedPalmTransform: new Float32Array(8).fill(Number.NaN),
      wristRestPos: new THREE.Vector3(), wristRestQuat: new THREE.Quaternion(), restAlignQuat: new THREE.Quaternion(),
      glassMat: null, uniforms: null, chains: [],
      auraVisible: new Uint8Array(5), auraX: new Float32Array(5), auraY: new Float32Array(5),
      auraZ: new Float32Array(5), auraScale: new Float32Array(5), auraOpacity: new Float32Array(5),
      badgeVisible: new Uint8Array(5), badgeOpacity: new Float32Array(5),
      badgeX: new Float32Array(5), badgeY: new Float32Array(5), badgeZ: new Float32Array(5),
      badgeW: new Float32Array(5), badgeH: new Float32Array(5),
      badgeEntry: [null, null, null, null, null], badgeHoldTimers: [0, 0, 0, 0, 0],
      chordBadge: null, chordCenterX: 0, lastChordBassKey: -1, overlaysCleared: true,
      lastBadgeMidi: [-1, -1, -1, -1, -1], lastBadgeFinger: [-1, -1, -1, -1, -1],
      lastBadgeLabel: ['', '', '', '', ''], lastBadgeMode: '',
      lastKeySigObj: undefined, lastSolfegeSystem: null, lastBadgeKeySig: '',
      lastSettled: false, lastBeat: Number.NaN, prevDisplayBeat: Number.NaN, prevDisplaySong: undefined,
      displayPalmY: palmCenter.y, displayPalmVelY: 0, displayPalmInit: false,
      lastActiveSig: 0, lastUpcomingSig: 0, lastSettingsSig: 0, lastIsPlaying: false, lastMuted: false,
      activeNotes: [], activeByFinger: [null, null, null, null, null, null],
      upcomingByFinger: [null, null, null, null, null, null],
      inputsChanged: true, hasActive: false, activeMeanX: startX, hasCrossover: false,
      keySigStr: '', solfegeSystem: 'fixed', badgeMode: 'finger',
      targetRest: 0.8, idleYield: 1, nextBeatDist: Infinity, idleYieldParkX: null, targetWeight: 0,
      smoothPalmCenter: palmCenter.clone(), smoothPalmSpreadX: 1.0, smoothYaw: 0,
      palmCenter, targetPalmX: startX, targetPalmY: palmCenter.y, targetPalmZ: palmCenter.z,
      currentPalmSpreadX: 1.0, targetPalmSpreadX: 1.0, currentRoll: 0, targetRoll: 0,
      currentYaw: 0, targetYaw: 0, currentPitch: 0.04, targetPitch: 0.04,
      crossoverArc: 0, restFactor: 0.8, weightImpulse: 0, showDynamics: true,
      activeDyn: 0, upcomingDyn: 0, activeDynForMotion: 0, prevActiveIds: [],
      onsetDipAge: -1, onsetDipTau: 0.032, onsetDipAmpY: 0, onsetDipAmpPitch: 0,
      onsetPulseCarryY: 0, onsetPulseCarryPitch: 0, onsetPulseY: 0, onsetPulsePitch: 0,
      reattackPalmLiftY: 0, currentOpacity: 0.78, collisionX: 0, plannedX: startX,
      holdKey: '', holdDurationSec: 0,
      solvedTargetPalmPos: palmCenter.clone(), solvedTargetPitch: 0.04, solvedTargetYaw: 0,
      solvedTargetRoll: 0, solvedTargetSpreadX: 1.0, lastSolvedPlannedX: startX,
      solvedPalmOffsetX: 0, solvedValid: false,
      baseColor: isRight ? COLOR_RH : COLOR_LH,
      brightColor: isRight ? COLOR_RH_BRIGHT : COLOR_LH_BRIGHT,
      rimColorHex: isRight ? 0xfde68a : 0xbae6fd,
    };
  }

  public loadHandGLB(rig: HandRig, url: string): void {
    this.loader.load(
      url,
      (gltf) => { if (this.disposed) this.disposeObject3D(gltf.scene); else this.setupRigFromGLTF(rig, gltf.scene); },
      undefined,
      (err) => console.warn(`[TranslucentHands3D] Failed to load ${url}:`, err),
    );
  }

  public setupRigFromGLTF(rig: HandRig, sceneRoot: THREE.Object3D): void {
    let sourceMesh: THREE.SkinnedMesh | null = null;
    const boneByName = new Map<string, THREE.Bone>();
    sceneRoot.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh && !sourceMesh) sourceMesh = obj as THREE.SkinnedMesh;
      if ((obj as THREE.Bone).isBone) boneByName.set(obj.name, obj as THREE.Bone);
    });
    const skinnedMesh = sourceMesh as THREE.SkinnedMesh | null;
    const wristBone = boneByName.get('wrist');
    if (!skinnedMesh || !wristBone) {
      console.warn(`[TranslucentHands3D] Invalid ${rig.hand} hand GLB (missing mesh or wrist bone).`);
      this.disposeObject3D(sceneRoot);
      return;
    }

    this.disposables.push(skinnedMesh.geometry);
    if (skinnedMesh.skeleton) this.disposables.push(skinnedMesh.skeleton);
    for (const m of Array.isArray(skinnedMesh.material) ? skinnedMesh.material : [skinnedMesh.material]) this.disposables.push(m);
    for (const b of skinnedMesh.skeleton.bones) boneByName.set(b.name, b);

    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    sceneRoot.scale.setScalar(HAND_SCALE);
    sceneRoot.quaternion.copy(rig.restAlignQuat);
    sceneRoot.position.copy(rig.wristRestPos).multiplyScalar(-HAND_SCALE).applyQuaternion(rig.restAlignQuat);
    rig.armature = sceneRoot;
    rig.palmGroup.add(sceneRoot);

    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();
    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepassMesh.name = `HandPrepass_${rig.hand}`;
    prepassMesh.position.copy(skinnedMesh.position);
    prepassMesh.quaternion.copy(skinnedMesh.quaternion);
    prepassMesh.scale.copy(skinnedMesh.scale);
    prepassMesh.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix);
    prepassMesh.castShadow = prepassMesh.receiveShadow = prepassMesh.frustumCulled = false;
    prepassMesh.renderOrder = 10;
    (skinnedMesh.parent ?? sceneRoot).add(prepassMesh);

    const { material: glassMat, uniforms } = this.createCrystalGlassMaterial(rig, rig.wristRestPos, wristFwdArm);
    skinnedMesh.name = `HandGlass_${rig.hand}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = skinnedMesh.receiveShadow = skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;
    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    // Freeze static GLB hierarchy transforms so scene.updateMatrixWorld() skips all 27-30 hand nodes
    // every frame; world matrices & GPU boneTexture uploads run strictly on demand when bones/palm move.
    rig.root.matrixAutoUpdate = false;
    rig.root.updateMatrix();
    rig.root.updateMatrixWorld(true);
    rig.root.matrixWorldAutoUpdate = false;
    rig.palmGroup.matrixAutoUpdate = false;
    rig.palmGroup.matrixWorldAutoUpdate = false;
    sceneRoot.traverse((obj) => {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    });
    prepassMesh.matrixAutoUpdate = false;
    prepassMesh.updateMatrix();
    skinnedMesh.matrixAutoUpdate = false;
    skinnedMesh.updateMatrix();
    rig.bonesMatrixDirty = true;
    rig.skeletonNeedsUpload = true;
    if (rig.committedPalmTransform) rig.committedPalmTransform.fill(Number.NaN);

    const skeleton = skinnedMesh.skeleton;
    const origSkeletonUpdate = skeleton.update.bind(skeleton);
    skeleton.update = () => {
      if (!rig.skeletonNeedsUpload && skeleton.boneTexture !== null) return;
      origSkeletonUpdate();
      rig.skeletonNeedsUpload = false;
    };

    const chains: FingerChain[] = [];
    for (const f of [1, 2, 3, 4, 5] as FingerNumber[]) {
      const bones = FINGER_BONE_NAMES[f].map((nm) => boneByName.get(nm)) as [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
      if (bones.some((b) => !b)) {
        console.warn(`[TranslucentHands3D] Missing bones for ${rig.hand} finger ${f}`);
        rig.palmGroup.remove(sceneRoot);
        rig.armature = null; rig.glassMat = null; rig.uniforms = null;
        this.disposeObject3D(sceneRoot);
        return;
      }
      const restPosArm = bones.map((b) => b.position.clone()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const restQuatArm = bones.map((b) => b.quaternion.clone()) as [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
      const restPosAligned = restPosArm.map((p) => p.clone().sub(rig.wristRestPos).applyQuaternion(rig.restAlignQuat)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const d0 = restPosAligned[1].clone().sub(restPosAligned[0]);
      const d1 = restPosAligned[2].clone().sub(restPosAligned[1]);
      const d2 = restPosAligned[3].clone().sub(restPosAligned[2]);
      const lengths: [number, number, number] = [Math.max(0.001, d0.length()), Math.max(0.001, d1.length()), Math.max(0.001, d2.length())];
      d0.divideScalar(lengths[0]); d1.divideScalar(lengths[1]); d2.divideScalar(lengths[2]);

      const tipSpan = restPosAligned[3].clone().sub(restPosAligned[0]);
      const restCurve = REST_CURVE_LOCAL[f];
      const initTipLocal = new THREE.Vector3(
        restPosAligned[0].x + restCurve.dx * -rig.sign,
        restPosAligned[0].y + restCurve.dy,
        restPosAligned[0].z + restCurve.dz,
      );
      const isThumb = f === 1;
      const gamma = isThumb ? 0.40 : f === 5 ? 0.42 : 0.46;
      const uMax = Math.min(THREE.MathUtils.degToRad(isThumb ? 52 : 72), (Math.PI / (1 + gamma)) * 0.92);
      const reachLut = buildReachLut(lengths, gamma, uMax);

      chains.push({
        finger: f, isThumb, bones, restPosArm, restQuatArm, restPosAligned,
        restDirAligned: [d0, d1, d2], lengths, gamma, uMax, minReachable: reachLut[64], reachLut,
        solvedJ1Aligned: restPosAligned[1].clone(), solvedJ2Aligned: restPosAligned[2].clone(),
        solvedTipAligned: restPosAligned[3].clone(),
        committedJ1Aligned: new THREE.Vector3(NaN, NaN, NaN),
        committedJ2Aligned: new THREE.Vector3(NaN, NaN, NaN),
        committedTipAligned: new THREE.Vector3(NaN, NaN, NaN),
        bonesCommitted: false, bonesDirty: true,
        solvedTargetTipWorld: new THREE.Vector3(), solvedTargetTipLocal: initTipLocal.clone(),
        restYaw: Math.atan2(tipSpan.x, -tipSpan.z),
        currentTipLocal: initTipLocal.clone(), targetTipLocal: initTipLocal.clone(),
        displayTipLocal: initTipLocal.clone(), displayTipVelLocal: new THREE.Vector3(),
        displayTipInit: false, wasActiveLastFrame: false, isReattacking: false,
        lastSolvedPhi: restCurve.phiDeg, lastSolvedMaxSplay: undefined,
        currentGlow: 0, targetGlow: 0, isActive: false, targetVelocity: 0.65,
        lastActiveMidi: null,
        lastJ0World: new THREE.Vector3(), lastTipWorld: new THREE.Vector3(),
        lastJ1World: new THREE.Vector3(), lastJ2World: new THREE.Vector3(),
        lastStrikeY: WHITE_KEY_TOP_Y, lastKeyX: 0, lastKeyZ: 0, lastIsBlack: false,
        lastSplayUsedDeg: 0, lastTheta0Deg: 0, lastTheta1Deg: 0, lastTheta2Deg: 0,
        lastPipBendDeg: 0, lastDipBendDeg: 0, lastDeltaYawDeg: 0,
      });
    }
    rig.chains = chains;
    rig.loaded = true;
    rig.lastSettled = false;
  }

  public disposeObject3D(obj: THREE.Object3D): void {
    const skeletons = new Set<THREE.Skeleton>();
    obj.traverse((child) => {
      const skinned = child as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh && skinned.skeleton) skeletons.add(skinned.skeleton);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => m.dispose());
    });
    skeletons.forEach((s) => s.dispose());
  }

  public dispose(): void {
    this.disposed = true;
    for (const d of this.disposables) {
      d.dispose();
      const image = (d as { image?: unknown }).image;
      if (image && typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement) {
        image.width = image.height = 0;
      }
    }
    this.disposables.length = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
    if (this.badgeAtlasCanvas) this.badgeAtlasCanvas.width = this.badgeAtlasCanvas.height = 0;
    this.badgeAtlasCtx = null;
    this.warmedSong = undefined;
    this.cachedRenderer = undefined;
  }
}
