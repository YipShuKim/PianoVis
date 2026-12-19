import * as THREE from 'three';
import type {
  Hand,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import {
  KEY_BACK_Z,
  KEY_RANGE,
  KEYBOARD_TOTAL_WIDTH,
  formatNoteBadgeText,
  getBeatsPerMeasure,
  getKeyGeometrySpec,
  isBlackKey,
} from '../utils/musicTheory';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  normalizeVelocity,
} from './PianoKeyboard3D';

const RUNWAY_LENGTH = 13.5;
const RUNWAY_TILT_X = 0.14; // ~8 deg gentle slope for clean high-overhead cascade behind KEY_BACK_Z
const BASE_SPEED_UNIT = 1.18; // runway units per quarter-note beat at speed 1.0
const NOTE_POOL_SIZE = 200;
const BADGE_POOL_SIZE = 64;
const MEASURE_LINE_POOL = 24;
const BEAT_LINE_POOL = 64;
const SPARK_POOL_SIZE = 32;

interface BarSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  tipMesh: THREE.Mesh;
  tipMat: THREE.MeshBasicMaterial;
}

interface SparkSlot {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  active: boolean;
}

interface BadgeTextureEntry {
  tex: THREE.CanvasTexture;
  aspect: number;
}

export class WaterfallNotes3D {
  public readonly group = new THREE.Group();
  private readonly runwayGroup = new THREE.Group();
  private readonly bars: BarSlot[] = [];
  private readonly badgePool: THREE.Sprite[] = [];
  private readonly badgeTextures = new Map<string, BadgeTextureEntry>();
  private readonly measureLines: THREE.Mesh[] = [];
  private readonly beatLines: THREE.Mesh[] = [];
  private readonly sparks: SparkSlot[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly rhColor = new THREE.Color(COLOR_RH);
  private readonly rhBright = new THREE.Color(COLOR_RH_BRIGHT);
  private readonly lhColor = new THREE.Color(COLOR_LH);
  private readonly lhBright = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly tmpColor = new THREE.Color();

  private visibilityAlpha = 1;
  private pulsePhase = 0;

  constructor() {
    this.group.name = 'WaterfallNotes3D';

    // Anchor flush 0.01 above the low-profile fallboard top (y = 0.42) so 100% of every
    // active waterfall bar visibly meets the luminous strike line directly behind its key.
    this.runwayGroup.position.set(0, 0.43, KEY_BACK_Z - 0.03);
    this.runwayGroup.rotation.x = RUNWAY_TILT_X;
    this.group.add(this.runwayGroup);

    this.buildRunwayBackdrop();
    this.buildStrikeLine();
    this.buildNotePool();
    this.buildBadgePool();
    this.buildGridLinePools();
    this.buildSparkPool();
  }

  private createRunwayBackdropTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0.0, 'rgba(8, 10, 16, 0.0)');
      grad.addColorStop(0.22, 'rgba(10, 13, 22, 0.55)');
      grad.addColorStop(0.85, 'rgba(9, 11, 18, 0.88)');
      grad.addColorStop(1.0, 'rgba(6, 8, 14, 0.94)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 512);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createSparkTexture(): THREE.CanvasTexture {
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
        size / 2,
      );
      grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      grad.addColorStop(0.25, 'rgba(255,255,255,0.72)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.2)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private getOrCreateNoteBadgeTexture(
    hand: Hand,
    label: string,
  ): BadgeTextureEntry {
    const key = `${hand}|${label}`;
    const existing = this.badgeTextures.get(key);
    if (existing) return existing;

    const h = 96;
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');
    const font = label.length <= 1
      ? '800 50px Inter, -apple-system, sans-serif'
      : label.length <= 2
        ? '800 42px Inter, -apple-system, sans-serif'
        : '800 36px Inter, -apple-system, sans-serif';
    let textW = 36;
    if (mctx) {
      mctx.font = font;
      textW = mctx.measureText(label).width;
    }

    const w = Math.max(h, Math.min(260, Math.ceil(textW + 46)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      const isRight = hand === 'right';
      const pad = 10;
      const pillW = w - pad * 2;
      const pillH = h - pad * 2;
      const r = pillH / 2;

      ctx.fillStyle = isRight ? 'rgba(28, 17, 3, 0.84)' : 'rgba(4, 22, 34, 0.84)';
      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + pillW - r, pad);
      ctx.arc(pad + pillW - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(pad + r, pad + pillH);
      ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 4;
      ctx.strokeStyle = isRight ? 'rgba(253, 224, 71, 0.92)' : 'rgba(125, 211, 252, 0.92)';
      ctx.stroke();

      ctx.fillStyle = isRight ? '#fef3c7' : '#e0f2fe';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, h / 2 + 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const entry: BadgeTextureEntry = { tex, aspect: w / h };
    this.badgeTextures.set(key, entry);
    this.disposables.push(tex);
    return entry;
  }

  private createUnitBarGeometry(): THREE.BufferGeometry {
    // Unit-width ([-0.5..0.5]), unit-height ([0..1]), unit-length ([0..-1] along -Z)
    // with chamfered upper edges so bars catch overhead light like glass ribbons.
    const hw = 0.5;
    const b = 0.12;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, 1 - b * 1.4);
    shape.quadraticCurveTo(hw, 1, hw - b, 1);
    shape.lineTo(-hw + b, 1);
    shape.quadraticCurveTo(-hw, 1, -hw, 1 - b * 1.4);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 4,
    });
    // Extrude runs 0..+1 along Z; flip to 0..-1 so positive length extends away from strike line
    geom.translate(0, 0, -1);
    geom.computeVertexNormals();
    return geom;
  }

  private buildRunwayBackdrop(): void {
    const tex = this.createRunwayBackdropTexture();
    const bgMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bgGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.3, RUNWAY_LENGTH);
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    bgMesh.rotation.x = -Math.PI / 2;
    bgMesh.position.set(0, -0.02, -RUNWAY_LENGTH / 2);
    bgMesh.renderOrder = 0;
    this.runwayGroup.add(bgMesh);
    this.disposables.push(tex, bgMat, bgGeo);

    // Subtle dark-key vertical lane tints + crisp C-octave guide hairlines
    const laneMat = new THREE.MeshBasicMaterial({
      color: 0x03050a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const octaveLineMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const laneGeo = new THREE.PlaneGeometry(1, RUNWAY_LENGTH);
    const lineGeo = new THREE.PlaneGeometry(0.014, RUNWAY_LENGTH);
    this.disposables.push(laneMat, octaveLineMat, laneGeo, lineGeo);

    for (let midi = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      const spec = getKeyGeometrySpec(midi);
      if (isBlackKey(midi)) {
        const lane = new THREE.Mesh(laneGeo, laneMat);
        lane.rotation.x = -Math.PI / 2;
        lane.scale.set(spec.width * 0.98, 1, 1);
        lane.position.set(spec.x, -0.01, -RUNWAY_LENGTH / 2);
        this.runwayGroup.add(lane);
      } else if (midi % 12 === 0) {
        // C key left boundary divider
        const line = new THREE.Mesh(lineGeo, octaveLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(spec.x - spec.width / 2 - 0.006, -0.005, -RUNWAY_LENGTH / 2);
        this.runwayGroup.add(line);
      }
    }
  }

  private buildStrikeLine(): void {
    const railGeo = new THREE.BoxGeometry(KEYBOARD_TOTAL_WIDTH + 0.12, 0.022, 0.036);
    const railMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.02, 0.0);
    rail.renderOrder = 2;
    this.runwayGroup.add(rail);

    const haloGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.25, 0.34);
    const haloTex = this.createSparkTexture();
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 0.008, -0.02);
    this.runwayGroup.add(halo);

    this.disposables.push(railGeo, railMat, haloGeo, haloTex, haloMat);
  }

  private buildNotePool(): void {
    const unitGeo = this.createUnitBarGeometry();
    const tipGeo = new THREE.PlaneGeometry(0.92, 0.14);
    this.disposables.push(unitGeo, tipGeo);

    for (let i = 0; i < NOTE_POOL_SIZE; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: COLOR_RH,
        emissive: COLOR_RH,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.9,
        roughness: 0.18,
        metalness: 0.14,
      });

      const mesh = new THREE.Mesh(unitGeo, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.runwayGroup.add(mesh);

      const tipMat = new THREE.MeshBasicMaterial({
        color: COLOR_RH_BRIGHT,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tipMesh = new THREE.Mesh(tipGeo, tipMat);
      tipMesh.rotation.x = -Math.PI / 2;
      tipMesh.visible = false;
      tipMesh.renderOrder = 4;
      this.runwayGroup.add(tipMesh);

      this.disposables.push(material, tipMat);
      this.bars.push({ mesh, material, tipMesh, tipMat });
    }
  }

  private buildBadgePool(): void {
    // Pre-warm common finger (1..5) and solfege (Do..Si) textures to avoid mid-frame canvas bursts
    const warmLabels = ['1', '2', '3', '4', '5', 'Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
    for (const hand of ['left', 'right'] as Hand[]) {
      for (const lbl of warmLabels) {
        this.getOrCreateNoteBadgeTexture(hand, lbl);
      }
    }
    const defaultEntry = this.getOrCreateNoteBadgeTexture('right', '1');
    for (let i = 0; i < BADGE_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: defaultEntry.tex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.165, 0.165, 1);
      sprite.visible = false;
      sprite.renderOrder = 6;
      this.runwayGroup.add(sprite);
      this.disposables.push(mat);
      this.badgePool.push(sprite);
    }
  }

  private buildGridLinePools(): void {
    const mGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.1, 0.032);
    const mMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const bGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.1, 0.014);
    const bMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    this.disposables.push(mGeo, mMat, bGeo, bMat);

    for (let i = 0; i < MEASURE_LINE_POOL; i++) {
      const mesh = new THREE.Mesh(mGeo, mMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.runwayGroup.add(mesh);
      this.measureLines.push(mesh);
    }

    for (let i = 0; i < BEAT_LINE_POOL; i++) {
      const mesh = new THREE.Mesh(bGeo, bMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.runwayGroup.add(mesh);
      this.beatLines.push(mesh);
    }
  }

  private buildSparkPool(): void {
    const tex = this.createSparkTexture();
    this.disposables.push(tex);
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const material = new THREE.SpriteMaterial({
        map: tex,
        color: COLOR_RH_BRIGHT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.visible = false;
      sprite.renderOrder = 7;
      this.runwayGroup.add(sprite);
      this.disposables.push(material);
      this.sparks.push({ sprite, material, active: false });
    }
  }

  private isNoteVisibleForHand(note: NoteEvent, settings: VisualizerSettings): boolean {
    if (settings.handMode === 'both') return true;
    return note.hand === settings.handMode;
  }

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
  ): void {
    this.pulsePhase += dt * 7.5;

    // Smooth fade out in sheet mode
    const targetAlpha = settings.mode === 'waterfall' ? 1 : 0;
    this.visibilityAlpha += (targetAlpha - this.visibilityAlpha) * (1 - Math.exp(-dt / 0.14));
    this.group.visible = this.visibilityAlpha > 0.02;
    if (!this.group.visible) return;

    const speedUnit = BASE_SPEED_UNIT * Math.max(0.4, settings.waterfallSpeed || 1.0);
    const maxLookaheadBeats = RUNWAY_LENGTH / speedUnit;
    const currentBeat = snapshot.currentBeat;

    // 1. Update scrolling measure & beat grid lines in exact sync with song meter
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats && song.pickupBeats > 0 ? song.pickupBeats : 0;
    const beatStep = song.timeSignature.denominator === 8 ? 0.5 : 1.0;

    let mIdx = 0;
    let bIdx = 0;
    const endBeat = Math.min(song.totalBeats + 1, currentBeat + maxLookaheadBeats);

    // Measure lines start at pickup (measure 1 barline) and step by beatsPerMeasure
    const firstMeasureIndex = Math.max(0, Math.floor((currentBeat - pickup) / beatsPerMeasure));
    for (let m = firstMeasureIndex; m < firstMeasureIndex + MEASURE_LINE_POOL; m++) {
      const mBeat = pickup + m * beatsPerMeasure;
      if (mBeat < currentBeat - 0.01) continue;
      if (mBeat > endBeat) break;
      const dist = (mBeat - currentBeat) * speedUnit;
      if (dist <= RUNWAY_LENGTH && mIdx < MEASURE_LINE_POOL) {
        const line = this.measureLines[mIdx++];
        line.position.set(0, 0.004, -dist);
        line.visible = true;
      }
    }
    for (let i = mIdx; i < MEASURE_LINE_POOL; i++) {
      this.measureLines[i].visible = false;
    }

    // Beat subdivision lines
    const firstStep = Math.ceil((currentBeat - pickup) / beatStep);
    for (let s = firstStep; s < firstStep + BEAT_LINE_POOL; s++) {
      const sBeat = pickup + s * beatStep;
      if (sBeat < currentBeat - 0.01) continue;
      if (sBeat > endBeat) break;
      // Skip positions coinciding with measure lines
      const rel = sBeat - pickup;
      if (rel >= 0 && Math.abs(rel - Math.round(rel / beatsPerMeasure) * beatsPerMeasure) < 0.01) {
        continue;
      }
      const dist = (sBeat - currentBeat) * speedUnit;
      if (dist <= RUNWAY_LENGTH && bIdx < BEAT_LINE_POOL) {
        const line = this.beatLines[bIdx++];
        line.position.set(0, 0.002, -dist);
        line.visible = true;
      }
    }
    for (let i = bIdx; i < BEAT_LINE_POOL; i++) {
      this.beatLines[i].visible = false;
    }

    // 2. Render pooled waterfall note bars directly from song.notes for seamless long lookahead
    let barIdx = 0;
    let badgeIdx = 0;
    let sparkIdx = 0;
    const notes = song.notes;

    // Fast binary search to first note whose endBeat >= currentBeat
    let lo = 0;
    let hi = notes.length - 1;
    let startIdx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].startBeat < currentBeat - 8) {
        lo = mid + 1;
        startIdx = lo;
      } else {
        hi = mid - 1;
      }
    }

    for (let i = startIdx; i < notes.length && barIdx < NOTE_POOL_SIZE; i++) {
      const note = notes[i];
      if (note.startBeat > currentBeat + maxLookaheadBeats) break;
      const noteEnd = note.startBeat + note.durationBeats;
      if (noteEnd <= currentBeat) continue;
      if (!this.isNoteVisibleForHand(note, settings)) continue;

      const spec = getKeyGeometrySpec(note.midi);
      const isRight = note.hand === 'right';
      const isActive = note.startBeat <= currentBeat && noteEnd > currentBeat;
      const v = settings.showDynamics ? normalizeVelocity(note.velocity) : 0.72;

      const visibleStartBeat = Math.max(currentBeat, note.startBeat);
      const visibleEndBeat = Math.min(currentBeat + maxLookaheadBeats, noteEnd);
      const distFromStrike = (visibleStartBeat - currentBeat) * speedUnit;
      const rawLength = (visibleEndBeat - visibleStartBeat) * speedUnit;
      const gap = noteEnd <= currentBeat + maxLookaheadBeats ? Math.min(0.06, rawLength * 0.16) : 0;
      const barLength = Math.max(0.06, rawLength - gap);
      const barWidth = spec.width * (spec.isBlack ? 0.88 : 0.86);
      const barHeight = (spec.isBlack ? 0.11 : 0.095) + (settings.showDynamics ? v * 0.048 : 0.025);
      const baseY = spec.isBlack ? 0.05 : 0.015;

      const slot = this.bars[barIdx++];
      slot.mesh.visible = true;
      slot.mesh.position.set(spec.x, baseY, -distFromStrike);
      slot.mesh.scale.set(barWidth, barHeight, barLength);

      const baseCol = isRight ? this.rhColor : this.lhColor;
      const brightCol = isRight ? this.rhBright : this.lhBright;
      this.tmpColor.copy(baseCol).lerp(brightCol, isActive ? 0.62 : 0.12 + v * 0.3);

      // Soft horizon fade as notes approach the far top edge of runway
      const horizonFade =
        distFromStrike > RUNWAY_LENGTH - 2.2
          ? Math.max(0, (RUNWAY_LENGTH - distFromStrike) / 2.2)
          : 1;

      slot.material.color.copy(this.tmpColor);
      slot.material.emissive.copy(isActive ? brightCol : baseCol);
      slot.material.emissiveIntensity = isActive
        ? 0.95 + v * 0.55
        : 0.25 + v * 0.45;
      slot.material.opacity = (isActive ? 0.96 : 0.72 + v * 0.22) * horizonFade * this.visibilityAlpha;

      // Glowing leading tip highlight
      slot.tipMesh.visible = horizonFade > 0.2;
      if (slot.tipMesh.visible) {
        slot.tipMesh.position.set(spec.x, baseY + barHeight + 0.008, -distFromStrike - 0.06);
        slot.tipMesh.scale.set(barWidth * 0.96, 1, 1);
        slot.tipMat.color.copy(brightCol);
        slot.tipMat.opacity = (isActive ? 0.98 : 0.45 + v * 0.25) * horizonFade * this.visibilityAlpha;
      }

      // Keep note badges crisply readable all the way to the strike line.
      // When hands are hidden, pin active note badges brightly at the strike front
      // throughout the entire note sustain so singing solfege/note/jianpu never blinks out.
      const badgeMode = settings.noteBadgeMode;
      const pinActiveOnWaterfall = isActive && !settings.showHands;
      if (
        badgeMode !== 'none' &&
        badgeIdx < BADGE_POOL_SIZE &&
        distFromStrike < RUNWAY_LENGTH - 1.5 &&
        horizonFade > 0.35 &&
        (pinActiveOnWaterfall || distFromStrike >= 0.08)
      ) {
        const label = formatNoteBadgeText(
          note.midi,
          note.finger,
          badgeMode,
          song.keySignature,
        );
        if (label) {
          const badge = this.badgePool[badgeIdx++];
          const entry = this.getOrCreateNoteBadgeTexture(note.hand, label);
          const mat = badge.material as THREE.SpriteMaterial;
          if (mat.map !== entry.tex) {
            mat.map = entry.tex;
          }
          const badgeH = pinActiveOnWaterfall ? 0.195 : 0.165;
          badge.scale.set(badgeH * entry.aspect, badgeH, 1);
          badge.visible = true;
          badge.position.set(
            spec.x,
            baseY + barHeight + (pinActiveOnWaterfall ? 0.14 : 0.115),
            pinActiveOnWaterfall ? -0.18 : -(distFromStrike + 0.16),
          );
          mat.opacity = pinActiveOnWaterfall
            ? 0.96 * this.visibilityAlpha
            : horizonFade * 0.94 * this.visibilityAlpha;
        }
      }

      // Luminous impact spark at the exact strike line (z = 0)
      if (isActive && sparkIdx < SPARK_POOL_SIZE) {
        const spark = this.sparks[sparkIdx++];
        const pulse = 0.88 + Math.sin(this.pulsePhase + note.midi) * 0.12;
        const size = (0.52 + v * 0.56) * pulse;
        spark.sprite.visible = true;
        spark.sprite.position.set(spec.x, baseY + 0.08, 0.02);
        spark.sprite.scale.set(size, size * 0.72, 1);
        spark.material.color.copy(brightCol);
        spark.material.opacity = (0.52 + v * 0.42) * this.visibilityAlpha;
        spark.active = true;
      }
    }

    for (let i = barIdx; i < NOTE_POOL_SIZE; i++) {
      this.bars[i].mesh.visible = false;
      this.bars[i].tipMesh.visible = false;
    }
    for (let i = badgeIdx; i < BADGE_POOL_SIZE; i++) {
      this.badgePool[i].visible = false;
    }
    for (let i = sparkIdx; i < SPARK_POOL_SIZE; i++) {
      this.sparks[i].sprite.visible = false;
      this.sparks[i].active = false;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
    this.badgeTextures.clear();
  }
}
