import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  isBlackKey,
} from '../utils/musicTheory';
import { buildChordSymbolLookup, type ChordSymbolGroup, type ChordSymbolLookup } from '../utils/chordSymbol';
import { resolvePhysicalTwoHandNotes } from '../utils/handReach';
import { detectHandPositionShifts } from '../utils/handPositionShift';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  getCachedKeySpec,
  normalizeVelocity,
} from './PianoKeyboard3D';

const RUNWAY_LENGTH = 13.5;
const RUNWAY_TILT_X = 0.14; // ~8 deg gentle slope for clean high-overhead cascade behind KEY_BACK_Z
const BASE_SPEED_UNIT = 1.18; // runway units per quarter-note beat at speed 1.0
const INITIAL_NOTE_POOL_SIZE = 256;
const INITIAL_BADGE_POOL_SIZE = 128;
const INITIAL_SPARK_POOL_SIZE = 64;
const INITIAL_GRID_POOL_SIZE = 128;
const MAX_GRID_SAFETY_ITERATIONS = 512;
const CHORD_BADGE_HEIGHT = 0.33;
const MIN_CHORD_HEIGHT = 0.21;

const ATLAS_SIZE = 2048;
const ATLAS_ROW_H = 128;
const ATLAS_MAX_WIDTH = 360;
const ATLAS_PAD = 8;

interface BadgeAtlasEntry {
  u0: number;
  v0: number;
  uW: number;
  vH: number;
  aspect: number;
}

function flushBufferRange(
  attr: THREE.InstancedBufferAttribute | THREE.InstancedInterleavedBuffer,
  floatCount: number,
): void {
  if (floatCount <= 0) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, floatCount);
  attr.needsUpdate = true;
}

function nextCapacity(current: number, needed: number): number {
  let cap = Math.max(16, current);
  while (cap < needed) cap *= 2;
  return cap;
}

function makeInstancedFromGeometry(base: THREE.BufferGeometry): THREE.InstancedBufferGeometry {
  const inst = new THREE.InstancedBufferGeometry();
  for (const [name, attr] of Object.entries(base.attributes)) {
    inst.setAttribute(name, attr);
  }
  if (base.index) inst.setIndex(base.index);
  inst.instanceCount = 0;
  base.dispose();
  return inst;
}

const GRID_VERTEX_SHADER = /* glsl */ `
  attribute vec2 aLineData; // beat, isMeasure (0 = beat, 1 = measure)

  uniform float uCurrentBeat;
  uniform float uSpeedUnit;
  uniform float uRunwayLength;

  varying float vIsMeasure;

  void main() {
    float dist = (aLineData.x - uCurrentBeat) * uSpeedUnit;
    if (dist < -0.01 * uSpeedUnit || dist > uRunwayLength) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vIsMeasure = 0.0;
      return;
    }
    float lineDepth = mix(0.014, 0.032, aLineData.y);
    float yPos = mix(0.002, 0.004, aLineData.y);
    vec3 localPos = vec3(position.x, yPos, position.z * lineDepth - dist);
    vIsMeasure = aLineData.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);
  }
`;

const GRID_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uMeasureColor;
  uniform float uMeasureOpacity;
  uniform vec3 uBeatColor;
  uniform float uBeatOpacity;
  uniform float uVisibilityAlpha;

  varying float vIsMeasure;

  void main() {
    vec3 col = mix(uBeatColor, uMeasureColor, vIsMeasure);
    float alpha = mix(uBeatOpacity, uMeasureOpacity, vIsMeasure) * uVisibilityAlpha;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BAR_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aBarGeom;  // x, baseY, startBeat, barWidth
  attribute vec4 aBarSize;  // barHeight, endBeat, isRight, velocity
  attribute vec2 aBarState; // isActive, baseAlpha

  uniform float uCurrentBeat;
  uniform float uSpeedUnit;
  uniform float uMaxLookahead;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vRunwayZ;
  varying float vLocalZ;
  varying float vIsRight;
  varying float vVel;
  varying float vIsActive;
  varying float vBaseAlpha;
  varying float vHeightFrac;

  void main() {
    float startBeat = aBarGeom.z;
    float endBeat = aBarSize.y;
    float lookaheadEnd = uCurrentBeat + uMaxLookahead;
    float visStart = max(uCurrentBeat, startBeat);
    float visEnd = min(lookaheadEnd, endBeat);
    float rawLength = (visEnd - visStart) * uSpeedUnit;
    if (rawLength <= 0.0 || endBeat <= uCurrentBeat || startBeat > lookaheadEnd) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float distFromStrike = (visStart - uCurrentBeat) * uSpeedUnit;
    float gap = endBeat <= lookaheadEnd ? min(0.06, rawLength * 0.16) : 0.0;
    float barLength = max(0.06, rawLength - gap);

    vec3 barScale = vec3(aBarGeom.w, aBarSize.x, barLength);
    vec3 runwayPos = position * barScale + vec3(aBarGeom.x, aBarGeom.y, -distFromStrike);

    // Diagonal-scale inverse-transpose keeps chamfer normals crisp on very long notes
    vec3 localNormal = normalize(normal / max(barScale, vec3(0.0001)));
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    vec4 worldPos = modelMatrix * vec4(runwayPos, 1.0);
    vWorldPos = worldPos.xyz;
    vRunwayZ = runwayPos.z;
    vLocalZ = position.z; // 0 at strike end, -1 at far end
    vIsRight = aBarSize.z;
    vVel = aBarSize.w;
    vIsActive = aBarState.x;
    vBaseAlpha = aBarState.y;
    vHeightFrac = position.y;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BAR_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uRhColor;
  uniform vec3 uRhBright;
  uniform vec3 uLhColor;
  uniform vec3 uLhBright;
  uniform vec3 uHorizonColor;
  uniform float uRunwayLength;
  uniform float uFadeLength;
  uniform float uVisibilityAlpha;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vRunwayZ;
  varying float vLocalZ;
  varying float vIsRight;
  varying float vVel;
  varying float vIsActive;
  varying float vBaseAlpha;
  varying float vHeightFrac;

  void main() {
    float dist = max(0.0, -vRunwayZ);
    float horizonFade = clamp((uRunwayLength - dist) / uFadeLength, 0.0, 1.0);

    vec3 baseCol = mix(uLhColor, uRhColor, vIsRight);
    vec3 brightCol = mix(uLhBright, uRhBright, vIsRight);
    vec3 diffuseCol = mix(baseCol, brightCol, mix(0.12 + vVel * 0.3, 0.62, vIsActive));
    vec3 emisCol = mix(baseCol, brightCol, vIsActive);
    float emisInt = mix(0.25 + vVel * 0.45, 0.95 + vVel * 0.55, vIsActive);

    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Pre-normalized concert-hall warm overhead key light + cool back-left rim light
    const vec3 keyDir = vec3(0.24077, 0.90289, 0.36116);
    const vec3 rimDir = vec3(-0.68204, 0.44132, -0.58174);

    float keyDiff = max(dot(n, keyDir), 0.0);
    float rimDiff = max(dot(n, rimDir), 0.0);

    vec3 halfKey = normalize(keyDir + viewDir);
    float nh = max(dot(n, halfKey), 0.0001);
    float nh2 = nh * nh;
    float nh4 = nh2 * nh2;
    float nh7 = nh4 * nh2 * nh;
    float nh14 = nh7 * nh7;
    float spec = (nh14 * nh14) * 0.58;
    float nv = max(1.0 - max(dot(n, viewDir), 0.0), 0.0001);
    float fresnel = nv * nv * sqrt(nv);

    // Subtle glassy top gradient & bright leading edge near strike end
    float bodyShade = 0.72 + vHeightFrac * 0.28;
    float leadGlow = smoothstep(-0.22, 0.0, vLocalZ) * mix(0.18, 0.42, vIsActive);

    vec3 lit = diffuseCol * bodyShade * (0.36 + keyDiff * 0.78 + rimDiff * 0.24);
    lit += emisCol * (emisInt * 0.58 + leadGlow);
    lit += mix(brightCol, vec3(1.0), 0.55) * (spec + fresnel * 0.22);

    // Smooth horizon & velocity depth dissolve without alpha-blending overdraw or discard
    lit = mix(uHorizonColor, lit, vBaseAlpha * horizonFade);

    gl_FragColor = vec4(lit, uVisibilityAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const TIP_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aTipGeom; // x, y, startBeat, widthScale
  attribute vec2 aTipData; // isRight, baseOpacity

  uniform float uCurrentBeat;
  uniform float uSpeedUnit;
  uniform float uRunwayLength;

  varying vec2 vUv;
  varying float vIsRight;
  varying float vOpacity;

  void main() {
    float visStart = max(uCurrentBeat, aTipGeom.z);
    float distFromStrike = (visStart - uCurrentBeat) * uSpeedUnit;
    float horizonFade = clamp((uRunwayLength - distFromStrike) / 2.2, 0.0, 1.0);
    float opacity = aTipData.y * horizonFade;
    if (horizonFade <= 0.22 || opacity <= 0.025) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0);
      vIsRight = 0.0;
      vOpacity = 0.0;
      return;
    }
    vec3 localPos = vec3(position.x * aTipGeom.w, position.y, position.z)
      + vec3(aTipGeom.x, aTipGeom.y, -distFromStrike - 0.06);
    vUv = uv;
    vIsRight = aTipData.x;
    vOpacity = opacity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);
  }
`;

const TIP_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uRhBright;
  uniform vec3 uLhBright;
  uniform float uVisibilityAlpha;

  varying vec2 vUv;
  varying float vIsRight;
  varying float vOpacity;

  void main() {
    float alpha = vOpacity * uVisibilityAlpha;
    float softX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float softY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    vec3 col = mix(uLhBright, uRhBright, vIsRight);
    gl_FragColor = vec4(col, alpha * softX * softY);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BADGE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aPosAlpha; // x, y, startBeat, pinActive (1 = pinned on strike, 0 = scrolling)
  attribute vec2 aSize;     // width, height
  attribute vec4 aUvRect;   // u0, v0, uW, vH

  uniform float uCurrentBeat;
  uniform float uSpeedUnit;
  uniform float uRunwayLength;

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    float visStart = max(uCurrentBeat, aPosAlpha.z);
    float distFromStrike = (visStart - uCurrentBeat) * uSpeedUnit;
    float horizonFade = clamp((uRunwayLength - distFromStrike) / 2.2, 0.0, 1.0);
    bool pinActive = aPosAlpha.w > 0.5;
    if (distFromStrike >= uRunwayLength - 1.5 || horizonFade <= 0.35 || (!pinActive && distFromStrike < 0.08)) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0);
      vAlpha = 0.0;
      return;
    }
    float bAlpha = pinActive ? 0.96 : horizonFade * 0.94;
    float zPos = pinActive ? -0.18 : -(distFromStrike + 0.16);
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.x, aPosAlpha.y, zPos, 1.0);
    vAlpha = bAlpha;
    // Fade in the entire chord once both ends are inside the camera frustum.
    if (aSize.y >= ${MIN_CHORD_HEIGHT}) {
      vec4 center = projectionMatrix * mvCenter;
      vec2 halfSize = 0.5 * aSize * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
      vec2 margin = center.ww - abs(center.xy) - halfSize;
      vAlpha *= smoothstep(0.0, halfSize.y, min(margin.x, margin.y));
    }
    mvCenter.xy += position.xy * aSize;
    vUv = aUvRect.xy + uv * aUvRect.zw;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const BADGE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uVisibilityAlpha;

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    float fade = vAlpha * uVisibilityAlpha;
    if (fade < 0.01) discard;
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * fade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SPARK_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aPosAlpha; // x, y, z, opacity
  attribute vec3 aSizeHand; // baseSize, midi, isRight

  uniform float uPulsePhase;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vIsRight;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.xyz, 1.0);
    float pulse = 0.88 + sin(uPulsePhase + aSizeHand.y) * 0.12;
    float sz = aSizeHand.x * pulse;
    mvCenter.xy += position.xy * vec2(sz, sz * 0.72);
    vUv = uv;
    vAlpha = aPosAlpha.w;
    vIsRight = aSizeHand.z;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const SPARK_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uSparkTex;
  uniform vec3 uRhBright;
  uniform vec3 uLhBright;
  uniform float uVisibilityAlpha;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vIsRight;

  void main() {
    float fade = vAlpha * uVisibilityAlpha;
    vec4 tex = texture2D(uSparkTex, vUv);
    vec3 col = mix(uLhBright, uRhBright, vIsRight);
    gl_FragColor = vec4(col * tex.rgb, tex.a * fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class WaterfallNotes3D {
  public readonly group = new THREE.Group();
  private readonly runwayGroup = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Shared colors
  private readonly rhColor = new THREE.Color(COLOR_RH);
  private readonly rhBright = new THREE.Color(COLOR_RH_BRIGHT);
  private readonly lhColor = new THREE.Color(COLOR_LH);
  private readonly lhBright = new THREE.Color(COLOR_LH_BRIGHT);

  // Shared spark texture (reused between strike halo and hit sparks)
  private readonly sparkTex: THREE.CanvasTexture;

  // Theme-reactive runway materials (in-place update, zero extra draw calls)
  private currentTheme: 'dark' | 'light' = 'dark';
  private backdropCanvas!: HTMLCanvasElement;
  private backdropCtx: CanvasRenderingContext2D | null = null;
  private backdropTex!: THREE.CanvasTexture;
  private backdropMat!: THREE.MeshBasicMaterial;
  private gridMat!: THREE.ShaderMaterial;
  private strikeRailMat!: THREE.MeshBasicMaterial;
  private strikeHaloMat!: THREE.MeshBasicMaterial;

  // Merged instanced grid lines (measure + beat in 1 draw call, auto-growing)
  private gridMesh!: THREE.Mesh;
  private gridGeo!: THREE.InstancedBufferGeometry;
  private gridDataAttr!: THREE.InstancedBufferAttribute;
  private gridCapacity = INITIAL_GRID_POOL_SIZE;

  // Instanced note bars (single interleaved buffer, auto-growing)
  private barMesh!: THREE.Mesh;
  private barGeo!: THREE.InstancedBufferGeometry;
  private barMat!: THREE.ShaderMaterial;
  private barInterleaved!: THREE.InstancedInterleavedBuffer;
  private noteCapacity = INITIAL_NOTE_POOL_SIZE;

  // Instanced leading tips (single interleaved buffer, shares noteCapacity)
  private tipMesh!: THREE.Mesh;
  private tipGeo!: THREE.InstancedBufferGeometry;
  private tipMat!: THREE.ShaderMaterial;
  private tipInterleaved!: THREE.InstancedInterleavedBuffer;

  // Instanced note badges with single dynamic CanvasTexture atlas (auto-growing)
  private badgeAtlasCanvas!: HTMLCanvasElement;
  private badgeAtlasCtx: CanvasRenderingContext2D | null = null;
  private badgeAtlasTex!: THREE.CanvasTexture;
  private badgeAtlasCursorX = 0;
  private badgeAtlasCursorY = 0;
  private chordLookup: ChordSymbolLookup = {
    byNoteId: new Map(),
    singleHandByNoteId: new Map(),
    combined: [],
  };
  private chordsByNoteId: ReadonlyMap<string, ChordSymbolGroup> = new Map();
  private chordGaps = new Float32Array(0);
  private readonly chordCenters: (number | undefined)[] = [];
  private readonly noteBadges: (BadgeAtlasEntry | null)[] = [];
  private readonly badgeAtlasEntries = {
    left: new Map<string, BadgeAtlasEntry>(),
    right: new Map<string, BadgeAtlasEntry>(),
  };
  private badgeMesh!: THREE.Mesh;
  private badgeGeo!: THREE.InstancedBufferGeometry;
  private badgeMat!: THREE.ShaderMaterial;
  private badgeInterleaved!: THREE.InstancedInterleavedBuffer;
  private badgeCapacity = INITIAL_BADGE_POOL_SIZE;

  // Instanced hit sparks (single interleaved buffer, auto-growing)
  private sparkMesh!: THREE.Mesh;
  private sparkGeo!: THREE.InstancedBufferGeometry;
  private sparkMat!: THREE.ShaderMaterial;
  private sparkInterleaved!: THREE.InstancedInterleavedBuffer;
  private sparkCapacity = INITIAL_SPARK_POOL_SIZE;

  // Shared two-hand physical reach buffers so strike glow matches pressed keys & fingers 1:1
  private readonly resolvedLeftNotes: NoteEvent[] = [];
  private readonly resolvedRightNotes: NoteEvent[] = [];
  private readonly physicalActiveMask = new Uint8Array(128);
  private readonly lastPhysicalActiveMask = new Uint8Array(128);

  // Pre-allocated scratch buffer for visible note ordering (auto-growing)
  private visibleNoteIndices = new Int32Array(INITIAL_NOTE_POOL_SIZE);

  // Cursor & dirty-check caches for GPU-uniform scrolling (avoids per-frame bufferSubData)
  private lastSong: SongDefinition | null = null;
  private lastCursorIdx = 0;
  private lastCurrentBeat = Number.NaN;
  private lastSpeedUnit = Number.NaN;
  private lastHandMode: VisualizerSettings['handMode'] | null = null;
  private lastShowDynamics = false;
  private lastShowHands = true;
  private lastBadgeMode: VisualizerSettings['noteBadgeMode'] | null = null;
  private lastSolfegeSystem: 'fixed' | 'movable' | null = null;
  private cachedMaxDuration = 8;

  // Validity window for uploaded note/grid buffers (rebuilt only on beat-event or horizon boundary)
  private validMinBeat = Number.POSITIVE_INFINITY;
  private nextNoteEventBeat = Number.NEGATIVE_INFINITY;
  private lastGridFirstStep = Number.NaN;
  private lastGridFirstMeasure = Number.NaN;
  private lastGridEndStep = Number.NaN;
  private lastGridEndMeasure = Number.NaN;

  private visibilityAlpha = 1;
  private lastUniformAlpha = -1;
  private pulsePhase = 0;

  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy = 16) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.group.name = 'WaterfallNotes3D';

    // Anchor flush 0.01 above the low-profile fallboard top (y = 0.42) so 100% of every
    // active waterfall bar visibly meets the luminous strike line directly behind its key.
    this.runwayGroup.position.set(0, 0.43, KEY_BACK_Z - 0.03);
    this.runwayGroup.rotation.x = RUNWAY_TILT_X;
    this.group.add(this.runwayGroup);

    this.sparkTex = this.createSparkTexture();
    this.disposables.push(this.sparkTex);

    this.buildRunwayBackdrop();
    this.buildStrikeLine();
    this.buildNotePool();
    this.buildBadgePool();
    this.buildGridLinePools();
    this.buildSparkPool();

    // All transforms inside the waterfall subtree are static after setup (motion is driven by shaders)
    this.group.updateMatrixWorld(true);
    this.group.traverse((obj) => {
      obj.matrixAutoUpdate = false;
      obj.matrixWorldAutoUpdate = false;
    });
  }

  private paintRunwayBackdrop(theme: 'dark' | 'light'): void {
    const ctx = this.backdropCtx;
    if (!ctx) return;
    const w = this.backdropCanvas.width;
    const h = this.backdropCanvas.height;
    const isLight = theme === 'light';
    ctx.clearRect(0, 0, w, h);

    // 1. Opaque horizon-blended runway backdrop (eliminates full-runway transparent overdraw & enables Early-Z for floor)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (isLight) {
      grad.addColorStop(0.0, '#e6eaf2');
      grad.addColorStop(0.22, '#e2e7f0');
      grad.addColorStop(0.85, '#dde3ee');
      grad.addColorStop(1.0, '#d8dfeb');
    } else {
      grad.addColorStop(0.0, '#090c14');
      grad.addColorStop(0.22, '#0a0d16');
      grad.addColorStop(0.85, '#090b12');
      grad.addColorStop(1.0, '#06080e');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Bake all 36 black-key lane tints & 8 C-octave dividers directly into the single runway texture
    // (Porter-Duff source-over is associative, eliminating 2 full-runway transparent overdraw passes)
    const runwayW = KEYBOARD_TOTAL_WIDTH + 0.3;
    const halfW = runwayW * 0.5;
    const toPxX = (worldX: number) => ((worldX + halfW) / runwayW) * w;

    ctx.fillStyle = isLight ? 'rgba(197, 206, 221, 0.62)' : 'rgba(3, 5, 10, 0.38)';
    for (let midi = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      if (!isBlackKey(midi)) continue;
      const spec = getCachedKeySpec(midi);
      const laneW = spec.width * 0.98;
      const x0 = toPxX(spec.x - laneW * 0.5);
      const x1 = toPxX(spec.x + laneW * 0.5);
      ctx.fillRect(x0, 0, x1 - x0, h);
    }

    ctx.fillStyle = isLight ? 'rgba(148, 163, 184, 0.42)' : 'rgba(148, 163, 184, 0.16)';
    for (let midi = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      if (isBlackKey(midi) || midi % 12 !== 0) continue;
      const spec = getCachedKeySpec(midi);
      const cx = spec.x - spec.width * 0.5 - 0.006;
      const x0 = toPxX(cx - 0.007);
      const pw = Math.max(1.25, toPxX(cx + 0.007) - x0);
      ctx.fillRect(x0, 0, pw, h);
    }

    this.backdropTex.needsUpdate = true;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    if (theme === this.currentTheme) return;
    this.currentTheme = theme;
    const isLight = theme === 'light';

    this.paintRunwayBackdrop(theme);
    this.backdropMat.opacity = this.visibilityAlpha;
    (this.barMat.uniforms.uHorizonColor.value as THREE.Color).setHex(isLight ? 0xe2e7f0 : 0x090c14);

    (this.gridMat.uniforms.uMeasureColor.value as THREE.Color).setHex(isLight ? 0x94a3b8 : 0xfef3c7);
    this.gridMat.uniforms.uMeasureOpacity.value = isLight ? 0.58 : 0.28;
    (this.gridMat.uniforms.uBeatColor.value as THREE.Color).setHex(isLight ? 0xcbd5e1 : 0x94a3b8);
    this.gridMat.uniforms.uBeatOpacity.value = isLight ? 0.65 : 0.12;

    const targetBlending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.strikeRailMat.color.setHex(isLight ? 0xd97706 : 0xfde68a);
    this.strikeRailMat.opacity = isLight ? 0.82 : 0.72;
    if (this.strikeRailMat.blending !== targetBlending) {
      this.strikeRailMat.blending = targetBlending;
      this.strikeRailMat.needsUpdate = true;
    }

    this.strikeHaloMat.color.setHex(0xf59e0b);
    this.strikeHaloMat.opacity = isLight ? 0.22 : 0.24;
    if (this.strikeHaloMat.blending !== targetBlending) {
      this.strikeHaloMat.blending = targetBlending;
      this.strikeHaloMat.needsUpdate = true;
    }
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
      grad.addColorStop(0.32, 'rgba(255,255,255,0.74)');
      grad.addColorStop(0.68, 'rgba(255,255,255,0.20)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createUnitBarGeometry(): THREE.BufferGeometry {
    // Unit-width ([-0.5..0.5]), unit-height ([0..1]), unit-length ([0..-1] along -Z)
    // with chamfered upper edges; hidden bottom face (y = 0) culled and welded into Uint16 indices.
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

    const raw = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 1,
    });
    // Extrude runs 0..+1 along Z; flip to 0..-1 so positive length extends away from strike line
    raw.translate(0, 0, -1);
    raw.computeVertexNormals();

    const nonIdx = raw.index ? raw.toNonIndexed() : raw;
    const pos = nonIdx.attributes.position as THREE.BufferAttribute;
    const norm = nonIdx.attributes.normal as THREE.BufferAttribute;
    const keptPos: number[] = [];
    const keptNorm: number[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
      if (ny < -0.9) continue; // bottom face resting flush on opaque runway is never visible
      for (let k = 0; k < 3; k++) {
        const vi = i + k;
        keptPos.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
        keptNorm.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
      }
    }
    if (nonIdx !== raw) nonIdx.dispose();
    raw.dispose();

    const filtered = new THREE.BufferGeometry();
    filtered.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
    filtered.setAttribute('normal', new THREE.Float32BufferAttribute(keptNorm, 3));
    const indexed = mergeVertices(filtered, 1e-4);
    filtered.dispose();
    return indexed;
  }

  private buildRunwayBackdrop(): void {
    this.backdropCanvas = document.createElement('canvas');
    this.backdropCanvas.width = 1024;
    this.backdropCanvas.height = 128;
    this.backdropCtx = this.backdropCanvas.getContext('2d');
    this.backdropTex = new THREE.CanvasTexture(this.backdropCanvas);
    this.backdropTex.colorSpace = THREE.SRGBColorSpace;
    this.backdropTex.generateMipmaps = true;
    this.backdropTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.backdropTex.magFilter = THREE.LinearFilter;
    this.backdropTex.anisotropy = this.maxAnisotropy;
    this.paintRunwayBackdrop(this.currentTheme);

    this.backdropMat = new THREE.MeshBasicMaterial({
      map: this.backdropTex,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    });
    const bgGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.3, RUNWAY_LENGTH);
    const bgMesh = new THREE.Mesh(bgGeo, this.backdropMat);
    bgMesh.rotation.x = -Math.PI / 2;
    bgMesh.position.set(0, -0.02, -RUNWAY_LENGTH / 2);
    // Render after opaque waterfall bars (renderOrder = -1) so Early-Z skips occluded runway pixels
    bgMesh.renderOrder = 1;
    this.runwayGroup.add(bgMesh);
    this.disposables.push(this.backdropTex, this.backdropMat, bgGeo);
  }

  private buildStrikeLine(): void {
    const railGeo = new THREE.BoxGeometry(KEYBOARD_TOTAL_WIDTH + 0.12, 0.022, 0.036);
    this.strikeRailMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rail = new THREE.Mesh(railGeo, this.strikeRailMat);
    rail.position.set(0, 0.02, 0.0);
    rail.renderOrder = 2;
    this.runwayGroup.add(rail);

    const haloGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.25, 0.24);
    this.strikeHaloMat = new THREE.MeshBasicMaterial({
      map: this.sparkTex,
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeo, this.strikeHaloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 0.008, -0.02);
    halo.renderOrder = 1;
    this.runwayGroup.add(halo);

    this.disposables.push(railGeo, this.strikeRailMat, haloGeo, this.strikeHaloMat);
  }

  private ensureNoteCapacity(needed: number): void {
    if (needed <= this.noteCapacity) return;
    const cap = nextCapacity(this.noteCapacity, needed);
    const nextVis = new Int32Array(cap);
    nextVis.set(this.visibleNoteIndices);
    this.visibleNoteIndices = nextVis;

    const nextBarArr = new Float32Array(cap * 10);
    nextBarArr.set(this.barInterleaved.array as Float32Array);
    this.barInterleaved = new THREE.InstancedInterleavedBuffer(nextBarArr, 10);
    this.barInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.barGeo.setAttribute('aBarGeom', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 0));
    this.barGeo.setAttribute('aBarSize', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 4));
    this.barGeo.setAttribute('aBarState', new THREE.InterleavedBufferAttribute(this.barInterleaved, 2, 8));

    const nextTipArr = new Float32Array(cap * 6);
    nextTipArr.set(this.tipInterleaved.array as Float32Array);
    this.tipInterleaved = new THREE.InstancedInterleavedBuffer(nextTipArr, 6);
    this.tipInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.tipGeo.setAttribute('aTipGeom', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 4, 0));
    this.tipGeo.setAttribute('aTipData', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 2, 4));

    this.noteCapacity = cap;
  }

  private ensureBadgeCapacity(needed: number): void {
    if (needed <= this.badgeCapacity) return;
    const cap = nextCapacity(this.badgeCapacity, needed);
    const nextArr = new Float32Array(cap * 10);
    nextArr.set(this.badgeInterleaved.array as Float32Array);
    this.badgeInterleaved = new THREE.InstancedInterleavedBuffer(nextArr, 10);
    this.badgeInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.badgeGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 0));
    this.badgeGeo.setAttribute('aSize', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 2, 4));
    this.badgeGeo.setAttribute('aUvRect', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 6));
    this.badgeCapacity = cap;
  }

  private ensureSparkCapacity(needed: number): void {
    if (needed <= this.sparkCapacity) return;
    const cap = nextCapacity(this.sparkCapacity, needed);
    const nextArr = new Float32Array(cap * 7);
    nextArr.set(this.sparkInterleaved.array as Float32Array);
    this.sparkInterleaved = new THREE.InstancedInterleavedBuffer(nextArr, 7);
    this.sparkInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.sparkGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 4, 0));
    this.sparkGeo.setAttribute('aSizeHand', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 3, 4));
    this.sparkCapacity = cap;
  }

  private ensureGridCapacity(needed: number): void {
    if (needed <= this.gridCapacity) return;
    const cap = nextCapacity(this.gridCapacity, needed);
    const nextArr = new Float32Array(cap * 2);
    nextArr.set(this.gridDataAttr.array as Float32Array);
    this.gridDataAttr = new THREE.InstancedBufferAttribute(nextArr, 2);
    this.gridDataAttr.setUsage(THREE.DynamicDrawUsage);
    this.gridGeo.setAttribute('aLineData', this.gridDataAttr);
    this.gridCapacity = cap;
  }

  private buildNotePool(): void {
    this.barGeo = makeInstancedFromGeometry(this.createUnitBarGeometry());
    this.barInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(this.noteCapacity * 10),
      10,
    );
    this.barInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.barGeo.setAttribute('aBarGeom', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 0));
    this.barGeo.setAttribute('aBarSize', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 4));
    this.barGeo.setAttribute('aBarState', new THREE.InterleavedBufferAttribute(this.barInterleaved, 2, 8));

    this.barMat = new THREE.ShaderMaterial({
      uniforms: {
        uCurrentBeat: { value: 0.0 },
        uSpeedUnit: { value: BASE_SPEED_UNIT },
        uMaxLookahead: { value: RUNWAY_LENGTH / BASE_SPEED_UNIT },
        uRhColor: { value: this.rhColor },
        uRhBright: { value: this.rhBright },
        uLhColor: { value: this.lhColor },
        uLhBright: { value: this.lhBright },
        uHorizonColor: { value: new THREE.Color(0x090c14) },
        uRunwayLength: { value: RUNWAY_LENGTH },
        uFadeLength: { value: 2.2 },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: BAR_VERTEX_SHADER,
      fragmentShader: BAR_FRAGMENT_SHADER,
      transparent: false,
      depthWrite: true,
      depthTest: true,
    });

    this.barMesh = new THREE.Mesh(this.barGeo, this.barMat);
    this.barMesh.visible = false;
    this.barMesh.frustumCulled = false;
    this.barMesh.renderOrder = -1;
    this.runwayGroup.add(this.barMesh);

    // Pre-rotated unit tip plane tightly fitted to leading edge (no instance rotation math)
    const tipBase = new THREE.PlaneGeometry(0.88, 0.11);
    tipBase.rotateX(-Math.PI / 2);
    this.tipGeo = makeInstancedFromGeometry(tipBase);
    this.tipInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(this.noteCapacity * 6),
      6,
    );
    this.tipInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.tipGeo.setAttribute('aTipGeom', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 4, 0));
    this.tipGeo.setAttribute('aTipData', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 2, 4));

    this.tipMat = new THREE.ShaderMaterial({
      uniforms: {
        uCurrentBeat: { value: 0.0 },
        uSpeedUnit: { value: BASE_SPEED_UNIT },
        uRunwayLength: { value: RUNWAY_LENGTH },
        uRhBright: { value: this.rhBright },
        uLhBright: { value: this.lhBright },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: TIP_VERTEX_SHADER,
      fragmentShader: TIP_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });

    this.tipMesh = new THREE.Mesh(this.tipGeo, this.tipMat);
    this.tipMesh.visible = false;
    this.tipMesh.frustumCulled = false;
    this.tipMesh.renderOrder = 4;
    this.runwayGroup.add(this.tipMesh);

    this.disposables.push(this.barGeo, this.barMat, this.tipGeo, this.tipMat);
  }

  private clearBadgeEntries(): void {
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
  }

  private resetBadgeAtlas(): void {
    if (this.badgeAtlasCtx) {
      this.badgeAtlasCtx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
    }
    this.badgeAtlasCursorX = 0;
    this.badgeAtlasCursorY = 0;
    this.clearBadgeEntries();
  }

  private getOrCreateBadgeAtlasEntry(
    hand: Hand,
    label: string,
    scale: number,
    isShift = false,
  ): BadgeAtlasEntry | null {
    const entries = this.badgeAtlasEntries[hand];
    const cacheKey = isShift ? `${label}__shift` : label;
    const existing = entries.get(cacheKey);
    if (existing) return existing;

    const ctx = this.badgeAtlasCtx;
    if (!ctx) return null;

    const h = ATLAS_ROW_H;
    const font = label.length <= 1
      ? '800 68px Inter, -apple-system, sans-serif'
      : label.length <= 2
        ? '800 56px Inter, -apple-system, sans-serif'
        : '800 48px Inter, -apple-system, sans-serif';
    ctx.font = font;
    const textW = ctx.measureText(label).width;
    const w = Math.max(h, Math.min(ATLAS_MAX_WIDTH, Math.ceil(textW + (isShift ? 56 : 48))));

    const tileW = Math.ceil(w * scale);
    const tileH = Math.ceil(h * scale);
    let px = this.badgeAtlasCursorX;
    let py = this.badgeAtlasCursorY;
    if (px + tileW + ATLAS_PAD > ATLAS_SIZE) {
      px = 0;
      py += tileH + ATLAS_PAD;
    }
    if (py + tileH > ATLAS_SIZE) return null;

    this.badgeAtlasCursorX = px + tileW + ATLAS_PAD;
    this.badgeAtlasCursorY = py;

    const isRight = hand === 'right';
    const pad = 8;
    const pillW = w - pad * 2;
    const pillH = h - pad * 2;
    const r = pillH / 2;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    ctx.fillStyle = isShift
      ? isRight ? 'rgba(26, 20, 8, 0.94)' : 'rgba(6, 24, 34, 0.94)'
      : isRight ? 'rgba(28, 17, 3, 0.88)' : 'rgba(4, 22, 34, 0.88)';
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(pad + pillW - r, pad);
    ctx.arc(pad + pillW - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(pad + r, pad + pillH);
    ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = isShift ? 8 : 6;
    ctx.strokeStyle = isShift
      ? '#2dd4bf'
      : isRight ? 'rgba(253, 224, 71, 0.94)' : 'rgba(125, 211, 252, 0.94)';
    ctx.stroke();

    if (isShift) {
      const iPad = 19;
      const iW = w - iPad * 2;
      const iH = h - iPad * 2;
      const ir = iH / 2;
      ctx.beginPath();
      ctx.moveTo(iPad + ir, iPad);
      ctx.lineTo(iPad + iW - ir, iPad);
      ctx.arc(iPad + iW - ir, iPad + ir, ir, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(iPad + ir, iPad + iH);
      ctx.arc(iPad + ir, iPad + ir, ir, Math.PI / 2, -Math.PI / 2);
      ctx.closePath();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = isRight ? 'rgba(253, 224, 71, 0.88)' : 'rgba(125, 211, 252, 0.88)';
      ctx.stroke();
    }

    ctx.fillStyle = isShift ? '#ccfbf1' : isRight ? '#fef3c7' : '#e0f2fe';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 2, w - 42);
    ctx.restore();

    const entry: BadgeAtlasEntry = {
      u0: px / ATLAS_SIZE,
      v0: 1.0 - (py + tileH) / ATLAS_SIZE, // flipY = true
      uW: tileW / ATLAS_SIZE,
      vH: tileH / ATLAS_SIZE,
      aspect: w / h,
    };
    entries.set(cacheKey, entry);
    return entry;
  }

  private buildBadgePool(): void {
    this.badgeAtlasCanvas = document.createElement('canvas');
    this.badgeAtlasCanvas.width = ATLAS_SIZE;
    this.badgeAtlasCanvas.height = ATLAS_SIZE;
    this.badgeAtlasCtx = this.badgeAtlasCanvas.getContext('2d');

    this.badgeAtlasTex = new THREE.CanvasTexture(this.badgeAtlasCanvas);
    this.badgeAtlasTex.colorSpace = THREE.SRGBColorSpace;
    this.badgeAtlasTex.generateMipmaps = true;
    this.badgeAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.badgeAtlasTex.magFilter = THREE.LinearFilter;
    this.badgeAtlasTex.anisotropy = 1;

    this.badgeGeo = makeInstancedFromGeometry(new THREE.PlaneGeometry(1, 1));
    this.badgeInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(this.badgeCapacity * 10),
      10,
    );
    this.badgeInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.badgeGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 0));
    this.badgeGeo.setAttribute('aSize', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 2, 4));
    this.badgeGeo.setAttribute('aUvRect', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 6));

    this.badgeMat = new THREE.ShaderMaterial({
      uniforms: {
        uCurrentBeat: { value: 0.0 },
        uSpeedUnit: { value: BASE_SPEED_UNIT },
        uRunwayLength: { value: RUNWAY_LENGTH },
        uAtlas: { value: this.badgeAtlasTex },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: BADGE_VERTEX_SHADER,
      fragmentShader: BADGE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });

    this.badgeMesh = new THREE.Mesh(this.badgeGeo, this.badgeMat);
    this.badgeMesh.visible = false;
    this.badgeMesh.frustumCulled = false;
    this.badgeMesh.renderOrder = 6;
    this.runwayGroup.add(this.badgeMesh);

    this.disposables.push(this.badgeAtlasTex, this.badgeGeo, this.badgeMat);
  }

  private buildGridLinePools(): void {
    const gridBase = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.1, 1);
    gridBase.rotateX(-Math.PI / 2);
    this.gridGeo = makeInstancedFromGeometry(gridBase);
    this.gridDataAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(this.gridCapacity * 2),
      2,
    );
    this.gridDataAttr.setUsage(THREE.DynamicDrawUsage);
    this.gridGeo.setAttribute('aLineData', this.gridDataAttr);

    this.gridMat = new THREE.ShaderMaterial({
      uniforms: {
        uCurrentBeat: { value: 0.0 },
        uSpeedUnit: { value: BASE_SPEED_UNIT },
        uRunwayLength: { value: RUNWAY_LENGTH },
        uMeasureColor: { value: new THREE.Color(0xfef3c7) },
        uMeasureOpacity: { value: 0.28 },
        uBeatColor: { value: new THREE.Color(0x94a3b8) },
        uBeatOpacity: { value: 0.12 },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: GRID_VERTEX_SHADER,
      fragmentShader: GRID_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });

    this.gridMesh = new THREE.Mesh(this.gridGeo, this.gridMat);
    this.gridMesh.visible = false;
    this.gridMesh.frustumCulled = false;
    this.gridMesh.renderOrder = 1;
    this.runwayGroup.add(this.gridMesh);

    this.disposables.push(this.gridGeo, this.gridMat);
  }

  private buildSparkPool(): void {
    this.sparkGeo = makeInstancedFromGeometry(new THREE.PlaneGeometry(1, 1));
    this.sparkInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(this.sparkCapacity * 7),
      7,
    );
    this.sparkInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.sparkGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 4, 0));
    this.sparkGeo.setAttribute('aSizeHand', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 3, 4));

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uPulsePhase: { value: 0.0 },
        uSparkTex: { value: this.sparkTex },
        uRhBright: { value: this.rhBright },
        uLhBright: { value: this.lhBright },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: SPARK_VERTEX_SHADER,
      fragmentShader: SPARK_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });

    this.sparkMesh = new THREE.Mesh(this.sparkGeo, this.sparkMat);
    this.sparkMesh.visible = false;
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 7;
    this.runwayGroup.add(this.sparkMesh);

    this.disposables.push(this.sparkGeo, this.sparkMat);
  }

  private prepareChords(song: SongDefinition): void {
    this.chordLookup = buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents);
  }

  private syncActiveChords(song: SongDefinition, handMode: VisualizerSettings['handMode']): void {
    this.chordsByNoteId =
      handMode === 'both' ? this.chordLookup.byNoteId : this.chordLookup.singleHandByNoteId;
    // Dense repeated chords share a column. Limit both capsules by the shorter
    // neighboring interval, keeping the beat gap independent of playback speed.
    const gaps = new Float32Array(song.notes.length).fill(Infinity);
    const previous = { left: -1, right: -1 };
    for (let i = 0; i < song.notes.length; i++) {
      const note = song.notes[i];
      const chord = this.chordsByNoteId.get(note.id);
      if (!chord || chord.anchorId !== note.id) continue;
      const prev = previous[note.hand];
      if (prev >= 0) {
        const prior = this.chordsByNoteId.get(song.notes[prev].id);
        if (prior && Math.abs(chord.centerX - prior.centerX) < CHORD_BADGE_HEIGHT * ATLAS_MAX_WIDTH / ATLAS_ROW_H) {
          gaps[i] = chord.startBeat - prior.startBeat;
          gaps[prev] = Math.min(gaps[prev], gaps[i]);
        }
      }
      previous[note.hand] = i;
    }
    this.chordGaps = gaps;
  }

  // Build a single atlas for the selected score and label mode. Repack at a lower
  // resolution only if necessary, before any instance can reference a stale UV.
  private prepareBadges(song: SongDefinition, settings: VisualizerSettings): void {
    const mode = settings.noteBadgeMode;
    this.noteBadges.length = 0;
    if (mode === 'none' || !this.badgeAtlasCtx) return;

    const singles = new Map<number, string>();
    const shiftedIds =
      mode === 'finger'
        ? detectHandPositionShifts(song.notes, settings.handMode).shiftedNoteIds
        : null;
    this.chordCenters.length = song.notes.length;
    const labels = song.notes.map((note, i) => {
      const chord = mode === 'finger' ? undefined : this.chordsByNoteId.get(note.id);
      this.chordCenters[i] = chord?.centerX;
      if (chord) return note.id === chord.anchorId ? chord.symbol : '';
      const key = mode === 'finger' ? note.finger : note.midi;
      let label = singles.get(key);
      if (label === undefined) {
        label = formatNoteBadgeText(note.midi, note.finger, mode, song.keySignature, settings.solfegeSystem);
        singles.set(key, label);
      }
      return label;
    });

    for (let scale = 1; scale >= 0.125; scale *= 0.5) {
      this.resetBadgeAtlas();
      let full = false;
      for (let i = 0; i < labels.length; i++) {
        const label = labels[i];
        const isShift = Boolean(shiftedIds && shiftedIds.has(song.notes[i].id));
        const entry = label ? this.getOrCreateBadgeAtlasEntry(song.notes[i].hand, label, scale, isShift) : null;
        this.noteBadges[i] = entry;
        if (label && !entry) {
          full = true;
          break;
        }
      }
      if (!full) {
        this.badgeAtlasTex.needsUpdate = true;
        return;
      }
    }
    // Never render partial or stale tiles if the repertoire grows beyond capacity.
    this.noteBadges.length = 0;
  }

  public initTextures(renderer: THREE.WebGLRenderer): void {
    renderer.initTexture(this.backdropTex);
    renderer.initTexture(this.sparkTex);
    renderer.initTexture(this.badgeAtlasTex);
  }

  private isNoteVisibleForHand(note: NoteEvent, handMode: VisualizerSettings['handMode']): boolean {
    if (handMode === 'both') return true;
    return note.hand === handMode;
  }

  private findStartIndex(notes: NoteEvent[], searchBeat: number, songChanged: boolean, currentBeat: number): number {
    const n = notes.length;
    if (n === 0) return 0;

    // Amortized O(1) cursor advance during forward playback
    if (
      !songChanged &&
      currentBeat >= this.lastCurrentBeat &&
      currentBeat - this.lastCurrentBeat < 4
    ) {
      let idx = this.lastCursorIdx;
      while (idx < n && notes[idx].startBeat < searchBeat) {
        idx++;
      }
      this.lastCursorIdx = idx;
      return idx;
    }

    // Binary search fallback on song change, backward seek, or large jump
    let lo = 0;
    let hi = n - 1;
    let startIdx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (notes[mid].startBeat < searchBeat) {
        lo = mid + 1;
        startIdx = lo;
      } else {
        hi = mid - 1;
      }
    }
    this.lastCursorIdx = startIdx;
    return startIdx;
  }

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
    preResolved?: { left: readonly NoteEvent[]; right: readonly NoteEvent[] },
  ): boolean {
    if (snapshot.isPlaying) {
      this.pulsePhase += dt * 7.5;
    }

    // Smooth fade out in sheet mode
    const targetAlpha = settings.mode === 'waterfall' ? 1 : 0;
    const prevVisible = this.group.visible;
    let alphaAnimating = false;
    this.visibilityAlpha += (targetAlpha - this.visibilityAlpha) * (1 - Math.exp(-dt / 0.14));
    if (Math.abs(targetAlpha - this.visibilityAlpha) <= 0.002) {
      this.visibilityAlpha = targetAlpha;
    } else {
      alphaAnimating = true;
    }
    this.group.visible = this.visibilityAlpha > 0.02;
    if (!this.group.visible) return alphaAnimating || prevVisible !== this.group.visible;

    // Push visibility uniform only when meaningfully changed; keep bars & backdrop opaque when alpha === 1
    if (Math.abs(this.visibilityAlpha - this.lastUniformAlpha) > 0.001) {
      this.lastUniformAlpha = this.visibilityAlpha;
      const fading = this.visibilityAlpha < 0.995;
      if (this.barMat.transparent !== fading) {
        this.barMat.transparent = fading;
        this.barMesh.renderOrder = fading ? 3 : -1;
      }
      if (this.backdropMat.transparent !== fading) {
        this.backdropMat.transparent = fading;
        this.backdropMat.depthWrite = !fading;
      }
      this.backdropMat.opacity = this.visibilityAlpha;
      this.barMat.uniforms.uVisibilityAlpha.value = this.visibilityAlpha;
      this.tipMat.uniforms.uVisibilityAlpha.value = this.visibilityAlpha;
      this.badgeMat.uniforms.uVisibilityAlpha.value = this.visibilityAlpha;
      this.sparkMat.uniforms.uVisibilityAlpha.value = this.visibilityAlpha;
      this.gridMat.uniforms.uVisibilityAlpha.value = this.visibilityAlpha;
    }

    const speedUnit = BASE_SPEED_UNIT * Math.max(0.4, settings.waterfallSpeed || 1.0);
    const currentBeat = snapshot.currentBeat;
    const songChanged = song !== this.lastSong;

    if (songChanged) {
      this.lastSong = song;
      this.prepareChords(song);
      this.lastCursorIdx = 0;
      let maxDur = 0;
      const allNotes = song.notes;
      for (let i = 0; i < allNotes.length; i++) {
        if (allNotes[i].durationBeats > maxDur) {
          maxDur = allNotes[i].durationBeats;
        }
      }
      this.cachedMaxDuration = maxDur > 0 ? maxDur : 1;
    }

    const solfegeSystem: 'fixed' | 'movable' = settings.solfegeSystem;

    // Push smooth GPU-driven scroll & pulse uniforms (zero bufferSubData)
    const maxLookaheadBeats = RUNWAY_LENGTH / speedUnit;
    this.barMat.uniforms.uCurrentBeat.value = currentBeat;
    this.barMat.uniforms.uSpeedUnit.value = speedUnit;
    this.barMat.uniforms.uMaxLookahead.value = maxLookaheadBeats;
    this.tipMat.uniforms.uCurrentBeat.value = currentBeat;
    this.tipMat.uniforms.uSpeedUnit.value = speedUnit;
    this.badgeMat.uniforms.uCurrentBeat.value = currentBeat;
    this.badgeMat.uniforms.uSpeedUnit.value = speedUnit;
    this.gridMat.uniforms.uCurrentBeat.value = currentBeat;
    this.gridMat.uniforms.uSpeedUnit.value = speedUnit;
    this.sparkMat.uniforms.uPulsePhase.value = this.pulsePhase;

    const settingsChanged =
      songChanged ||
      speedUnit !== this.lastSpeedUnit ||
      settings.handMode !== this.lastHandMode ||
      settings.showDynamics !== this.lastShowDynamics ||
      settings.showHands !== this.lastShowHands ||
      settings.noteBadgeMode !== this.lastBadgeMode ||
      solfegeSystem !== this.lastSolfegeSystem;

    if (!settingsChanged && currentBeat === this.lastCurrentBeat) {
      return alphaAnimating;
    }

    const chordHandContextChanged =
      (settings.handMode === 'both') !== (this.lastHandMode === 'both');
    if (songChanged || chordHandContextChanged) {
      this.syncActiveChords(song, settings.handMode);
    }

    if (
      songChanged ||
      chordHandContextChanged ||
      settings.noteBadgeMode !== this.lastBadgeMode ||
      solfegeSystem !== this.lastSolfegeSystem
    ) {
      this.prepareBadges(song, settings);
    }

    // 1. Update beat & measure grid instance buffer only when the visible beat/measure range changes
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats && song.pickupBeats > 0 ? song.pickupBeats : 0;
    const beatStep = song.timeSignature.denominator === 8 ? 0.5 : 1.0;
    const endBeat = Math.min(song.totalBeats + 1, currentBeat + maxLookaheadBeats);

    const firstStep = Math.ceil((currentBeat - 0.01 - pickup) / beatStep);
    const endStep = Math.floor((endBeat - pickup) / beatStep);
    const firstMeasureIndex = Math.max(0, Math.floor((currentBeat - 0.01 - pickup) / beatsPerMeasure));
    const endMeasureIndex = Math.floor((endBeat - pickup) / beatsPerMeasure);

    const gridDirty =
      settingsChanged ||
      firstStep !== this.lastGridFirstStep ||
      endStep !== this.lastGridEndStep ||
      firstMeasureIndex !== this.lastGridFirstMeasure ||
      endMeasureIndex !== this.lastGridEndMeasure;

    if (gridDirty) {
      let gIdx = 0;
      for (let s = firstStep; s < firstStep + MAX_GRID_SAFETY_ITERATIONS; s++) {
        const sBeat = pickup + s * beatStep;
        if (sBeat < currentBeat - 0.01) continue;
        if (sBeat > endBeat) break;
        const rel = sBeat - pickup;
        if (rel >= 0 && Math.abs(rel - Math.round(rel / beatsPerMeasure) * beatsPerMeasure) < 0.01) {
          continue;
        }
        if (gIdx >= this.gridCapacity) this.ensureGridCapacity(gIdx + 1);
        const gridArr = this.gridDataAttr.array as Float32Array;
        const gOff = gIdx * 2;
        gridArr[gOff] = sBeat;
        gridArr[gOff + 1] = 0;
        gIdx++;
      }

      for (let m = firstMeasureIndex; m < firstMeasureIndex + MAX_GRID_SAFETY_ITERATIONS; m++) {
        const mBeat = pickup + m * beatsPerMeasure;
        if (mBeat < currentBeat - 0.01) continue;
        if (mBeat > endBeat) break;
        if (gIdx >= this.gridCapacity) this.ensureGridCapacity(gIdx + 1);
        const gridArr = this.gridDataAttr.array as Float32Array;
        const gOff = gIdx * 2;
        gridArr[gOff] = mBeat;
        gridArr[gOff + 1] = 1;
        gIdx++;
      }
      this.gridGeo.instanceCount = gIdx;
      this.gridMesh.visible = gIdx > 0;
      flushBufferRange(this.gridDataAttr, gIdx * 2);

      this.lastGridFirstStep = firstStep;
      this.lastGridEndStep = endStep;
      this.lastGridFirstMeasure = firstMeasureIndex;
      this.lastGridEndMeasure = endMeasureIndex;
    }

    // Resolve physically pressed notes once per frame (zero glowing sparks without a real finger)
    this.physicalActiveMask.fill(0);
    if (preResolved) {
      const leftNotes = preResolved.left;
      const rightNotes = preResolved.right;
      for (let i = 0; i < leftNotes.length; i++) {
        const m = leftNotes[i].midi;
        if (m >= 0 && m < 128) this.physicalActiveMask[m] |= 1;
      }
      for (let i = 0; i < rightNotes.length; i++) {
        const m = rightNotes[i].midi;
        if (m >= 0 && m < 128) this.physicalActiveMask[m] |= 2;
      }
    } else if (snapshot.activeNotes.length > 0) {
      resolvePhysicalTwoHandNotes(
        snapshot.activeNotes,
        this.resolvedLeftNotes,
        this.resolvedRightNotes,
      );
      for (let i = 0; i < this.resolvedLeftNotes.length; i++) {
        const m = this.resolvedLeftNotes[i].midi;
        if (m >= 0 && m < 128) this.physicalActiveMask[m] |= 1;
      }
      for (let i = 0; i < this.resolvedRightNotes.length; i++) {
        const m = this.resolvedRightNotes[i].midi;
        if (m >= 0 && m < 128) this.physicalActiveMask[m] |= 2;
      }
    }

    let activeMaskChanged = false;
    for (let m = 0; m < 128; m++) {
      if (this.physicalActiveMask[m] !== this.lastPhysicalActiveMask[m]) {
        activeMaskChanged = true;
        break;
      }
    }

    const notesWindowDirty =
      settingsChanged ||
      activeMaskChanged ||
      currentBeat < this.validMinBeat ||
      currentBeat >= this.nextNoteEventBeat;

    if (!notesWindowDirty) {
      this.lastCurrentBeat = currentBeat;
      return alphaAnimating;
    }

    // 2. Collect visible notes front-to-back from incremental cursor / binary search;
    //    auto-grow pools so dense pieces never clip bars, badges, or sparks.
    const notes = song.notes;
    const searchBeat = currentBeat - this.cachedMaxDuration;
    const startIdx = this.findStartIndex(notes, searchBeat, songChanged, currentBeat);
    const handMode = settings.handMode;
    const lookaheadEnd = currentBeat + maxLookaheadBeats;

    const showDynamics = settings.showDynamics;
    const showHands = settings.showHands;

    let visibleCount = 0;
    let badgeCount = 0;
    let sparkCount = 0;
    let nextEventBeat = Number.POSITIVE_INFINITY;

    for (let i = startIdx; i < notes.length; i++) {
      const note = notes[i];
      if (note.startBeat > lookaheadEnd) {
        const enterBeat = note.startBeat - maxLookaheadBeats;
        if (enterBeat < nextEventBeat) nextEventBeat = enterBeat;
        break;
      }
      const noteEnd = note.startBeat + note.durationBeats;
      if (noteEnd <= currentBeat) continue;
      if (!this.isNoteVisibleForHand(note, handMode)) continue;

      if (note.startBeat > currentBeat && note.startBeat < nextEventBeat) {
        nextEventBeat = note.startBeat;
      }
      if (noteEnd > currentBeat && noteEnd < nextEventBeat) {
        nextEventBeat = noteEnd;
      }

      if (visibleCount >= this.noteCapacity) {
        this.ensureNoteCapacity(visibleCount + 1);
      }
      this.visibleNoteIndices[visibleCount++] = i;

      const isActive =
        note.startBeat <= currentBeat &&
        noteEnd > currentBeat &&
        note.midi >= 0 &&
        note.midi < 128 &&
        this.physicalActiveMask[note.midi] !== 0;
      const entry = this.noteBadges[i] ?? null;
      const needSpark = isActive;
      if (!entry && !needSpark) continue;

      const spec = getCachedKeySpec(note.midi);
      const v = showDynamics ? normalizeVelocity(note.velocity) : 0.72;
      const barHeight = (spec.isBlack ? 0.11 : 0.095) + (showDynamics ? v * 0.048 : 0.025);
      const baseY = spec.isBlack ? 0.05 : 0.015;

      // Crisp note badges (fingering / solfege / note name / jianpu) — GPU shader handles smooth -Z scroll & horizon cull
      if (entry) {
        const centerX = this.chordCenters[i];
        const pinActiveOnWaterfall = isActive && !showHands && centerX === undefined;
        const badgeH = (centerX !== undefined
          ? Math.max(MIN_CHORD_HEIGHT, Math.min(CHORD_BADGE_HEIGHT, this.chordGaps[i] * speedUnit * 0.75))
          : pinActiveOnWaterfall ? 0.195 : 0.165) * 0.91;
        if (badgeCount >= this.badgeCapacity) {
          this.ensureBadgeCapacity(badgeCount + 1);
        }
        const badgeArr = this.badgeInterleaved.array as Float32Array;
        const bOff = badgeCount * 10;
        badgeArr[bOff] = centerX ?? spec.x;
        badgeArr[bOff + 1] = baseY + barHeight + (pinActiveOnWaterfall ? 0.14 : 0.115);
        badgeArr[bOff + 2] = note.startBeat;
        badgeArr[bOff + 3] = pinActiveOnWaterfall ? 1 : 0;
        badgeArr[bOff + 4] = badgeH * entry.aspect;
        badgeArr[bOff + 5] = badgeH;
        badgeArr[bOff + 6] = entry.u0;
        badgeArr[bOff + 7] = entry.v0;
        badgeArr[bOff + 8] = entry.uW;
        badgeArr[bOff + 9] = entry.vH;
        badgeCount++;
      }

      // Luminous impact spark at the exact strike line (z = 0; pulse animated in vertex shader via uPulsePhase)
      if (needSpark) {
        if (sparkCount >= this.sparkCapacity) {
          this.ensureSparkCapacity(sparkCount + 1);
        }
        const sparkArr = this.sparkInterleaved.array as Float32Array;
        const baseSize = 0.42 + v * 0.44;
        const sOff = sparkCount * 7;
        sparkArr[sOff] = spec.x;
        sparkArr[sOff + 1] = baseY + 0.08;
        sparkArr[sOff + 2] = 0.02;
        sparkArr[sOff + 3] = 0.52 + v * 0.42;
        sparkArr[sOff + 4] = baseSize;
        sparkArr[sOff + 5] = note.midi;
        sparkArr[sOff + 6] = note.hand === 'right' ? 1 : 0;
        sparkCount++;
      }
    }

    // 3. Populate interleaved bar & tip buffers front-to-back to maximize hardware Early-Z rejection
    const barArr = this.barInterleaved.array as Float32Array;
    const tipArr = this.tipInterleaved.array as Float32Array;

    let barCount = 0;
    let tipCount = 0;

    for (let k = 0; k < visibleCount; k++) {
      const note = notes[this.visibleNoteIndices[k]];
      const spec = getCachedKeySpec(note.midi);
      const isRight = note.hand === 'right' ? 1 : 0;
      const noteEnd = note.startBeat + note.durationBeats;
      const isActive =
        note.startBeat <= currentBeat &&
        noteEnd > currentBeat &&
        note.midi >= 0 &&
        note.midi < 128 &&
        this.physicalActiveMask[note.midi] !== 0;
      const v = showDynamics ? normalizeVelocity(note.velocity) : 0.72;

      const barWidth = spec.width * (spec.isBlack ? 0.88 : 0.86);
      const barHeight = (spec.isBlack ? 0.11 : 0.095) + (showDynamics ? v * 0.048 : 0.025);
      const baseY = spec.isBlack ? 0.05 : 0.015;

      const bOff = barCount * 10;
      barArr[bOff] = spec.x;
      barArr[bOff + 1] = baseY;
      barArr[bOff + 2] = note.startBeat;
      barArr[bOff + 3] = barWidth;
      barArr[bOff + 4] = barHeight;
      barArr[bOff + 5] = noteEnd;
      barArr[bOff + 6] = isRight;
      barArr[bOff + 7] = v;
      barArr[bOff + 8] = isActive ? 1 : 0;
      barArr[bOff + 9] = isActive ? 0.96 : 0.72 + v * 0.22;
      barCount++;

      // Glowing leading tip highlight (GPU vertex shader handles smooth scroll & horizon culling)
      const baseTipOpacity = isActive ? 0.98 : 0.45 + v * 0.25;
      const tOff = tipCount * 6;
      tipArr[tOff] = spec.x;
      tipArr[tOff + 1] = baseY + barHeight + 0.008;
      tipArr[tOff + 2] = note.startBeat;
      tipArr[tOff + 3] = barWidth * 0.94;
      tipArr[tOff + 4] = isRight;
      tipArr[tOff + 5] = baseTipOpacity;
      tipCount++;
    }

    this.barGeo.instanceCount = barCount;
    this.barMesh.visible = barCount > 0;
    flushBufferRange(this.barInterleaved, barCount * 10);

    this.tipGeo.instanceCount = tipCount;
    this.tipMesh.visible = tipCount > 0;
    flushBufferRange(this.tipInterleaved, tipCount * 6);

    this.badgeGeo.instanceCount = badgeCount;
    this.badgeMesh.visible = badgeCount > 0;
    flushBufferRange(this.badgeInterleaved, badgeCount * 10);

    this.sparkGeo.instanceCount = sparkCount;
    this.sparkMesh.visible = sparkCount > 0;
    flushBufferRange(this.sparkInterleaved, sparkCount * 7);

    this.lastPhysicalActiveMask.set(this.physicalActiveMask);
    this.validMinBeat = currentBeat;
    this.nextNoteEventBeat = nextEventBeat;
    this.lastCurrentBeat = currentBeat;
    this.lastSpeedUnit = speedUnit;
    this.lastHandMode = handMode;
    this.lastShowDynamics = showDynamics;
    this.lastShowHands = showHands;
    this.lastBadgeMode = settings.noteBadgeMode;
    this.lastSolfegeSystem = solfegeSystem;
    return alphaAnimating;
  }

  public dispose(): void {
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
    if (this.badgeAtlasCanvas) {
      this.badgeAtlasCanvas.width = 0;
      this.badgeAtlasCanvas.height = 0;
    }
    if (this.backdropCanvas) {
      this.backdropCanvas.width = 0;
      this.backdropCanvas.height = 0;
    }
    this.badgeAtlasCtx = null;
    this.backdropCtx = null;
    this.lastSong = null;
    this.chordLookup = { byNoteId: new Map(), singleHandByNoteId: new Map(), combined: [] };
    this.chordsByNoteId = new Map();
    this.chordGaps = new Float32Array(0);
    this.clearBadgeEntries();
    this.chordCenters.length = 0;
    this.noteBadges.length = 0;
    this.resolvedLeftNotes.length = 0;
    this.resolvedRightNotes.length = 0;
    this.runwayGroup.clear();
    this.group.clear();
  }
}
