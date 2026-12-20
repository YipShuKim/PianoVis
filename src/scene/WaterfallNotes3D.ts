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
  isBlackKey,
} from '../utils/musicTheory';
import { buildChordSymbolLookup, type ChordSymbolGroup, type ChordSymbolLookup } from '../utils/chordSymbol';
import { resolvePhysicalTwoHandNotes } from '../utils/handReach';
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
const NOTE_POOL_SIZE = 200;
const BADGE_POOL_SIZE = 64;
const CHORD_BADGE_HEIGHT = 0.33;
const MIN_CHORD_HEIGHT = 0.21;
const MEASURE_LINE_POOL = 24;
const BEAT_LINE_POOL = 64;
const SPARK_POOL_SIZE = 32;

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

interface FlatPlaneRect {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}

function createMergedHorizontalPlanes(rects: FlatPlaneRect[]): THREE.BufferGeometry {
  const count = rects.length;
  const positions = new Float32Array(count * 4 * 3);
  const normals = new Float32Array(count * 4 * 3);
  const uvs = new Float32Array(count * 4 * 2);
  const indices = new Uint16Array(count * 6);

  for (let i = 0; i < count; i++) {
    const r = rects[i];
    const hw = r.w * 0.5;
    const hh = r.h * 0.5;
    const vBase = i * 4;
    const pBase = vBase * 3;
    const uBase = vBase * 2;
    const iBase = i * 6;

    // 4 corners lying flat in XZ facing +Y (matching PlaneGeometry rotated -PI/2 around X)
    // v0: back-left (-x, -z)
    positions[pBase + 0] = r.x - hw;
    positions[pBase + 1] = r.y;
    positions[pBase + 2] = r.z - hh;
    // v1: back-right (+x, -z)
    positions[pBase + 3] = r.x + hw;
    positions[pBase + 4] = r.y;
    positions[pBase + 5] = r.z - hh;
    // v2: front-left (-x, +z)
    positions[pBase + 6] = r.x - hw;
    positions[pBase + 7] = r.y;
    positions[pBase + 8] = r.z + hh;
    // v3: front-right (+x, +z)
    positions[pBase + 9] = r.x + hw;
    positions[pBase + 10] = r.y;
    positions[pBase + 11] = r.z + hh;

    for (let k = 0; k < 4; k++) {
      normals[pBase + k * 3 + 1] = 1;
    }

    uvs[uBase + 0] = 0;
    uvs[uBase + 1] = 1;
    uvs[uBase + 2] = 1;
    uvs[uBase + 3] = 1;
    uvs[uBase + 4] = 0;
    uvs[uBase + 5] = 0;
    uvs[uBase + 6] = 1;
    uvs[uBase + 7] = 0;

    // CCW winding for +Y normal
    indices[iBase + 0] = vBase;
    indices[iBase + 1] = vBase + 2;
    indices[iBase + 2] = vBase + 1;
    indices[iBase + 3] = vBase + 2;
    indices[iBase + 4] = vBase + 3;
    indices[iBase + 5] = vBase + 1;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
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

const GRID_LINE_POOL = MEASURE_LINE_POOL + BEAT_LINE_POOL;

const GRID_VERTEX_SHADER = /* glsl */ `
  attribute vec2 aLineData; // z, isMeasure (0 = beat, 1 = measure)

  varying float vIsMeasure;

  void main() {
    float lineDepth = mix(0.014, 0.032, aLineData.y);
    float yPos = mix(0.002, 0.004, aLineData.y);
    vec3 localPos = vec3(position.x, yPos, position.z * lineDepth + aLineData.x);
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
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BAR_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aBarGeom;  // x, baseY, -distFromStrike, barWidth
  attribute vec4 aBarSize;  // barHeight, barLength, isRight, velocity
  attribute vec2 aBarState; // isActive, baseAlpha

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
    vec3 barScale = vec3(aBarGeom.w, aBarSize.x, max(aBarSize.y, 0.001));
    vec3 runwayPos = position * barScale + aBarGeom.xyz;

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
    float alpha = vBaseAlpha * horizonFade * uVisibilityAlpha;
    if (alpha < 0.01) discard;

    vec3 baseCol = mix(uLhColor, uRhColor, vIsRight);
    vec3 brightCol = mix(uLhBright, uRhBright, vIsRight);
    vec3 diffuseCol = mix(baseCol, brightCol, mix(0.12 + vVel * 0.3, 0.62, vIsActive));
    vec3 emisCol = mix(baseCol, brightCol, vIsActive);
    float emisInt = mix(0.25 + vVel * 0.45, 0.95 + vVel * 0.55, vIsActive);

    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Concert-hall warm overhead key light + cool back-left rim light
    vec3 keyDir = normalize(vec3(0.24, 0.90, 0.36));
    vec3 rimDir = normalize(vec3(-0.68, 0.44, -0.58));

    float keyDiff = max(dot(n, keyDir), 0.0);
    float rimDiff = max(dot(n, rimDir), 0.0);

    vec3 halfKey = normalize(keyDir + viewDir);
    float spec = pow(max(dot(n, halfKey), 0.0001), 28.0) * 0.58;
    float fresnel = pow(max(1.0 - max(dot(n, viewDir), 0.0), 0.0001), 2.6);

    // Subtle glassy top gradient & bright leading edge near strike end
    float bodyShade = 0.72 + vHeightFrac * 0.28;
    float leadGlow = smoothstep(-0.22, 0.0, vLocalZ) * mix(0.18, 0.42, vIsActive);

    vec3 lit = diffuseCol * bodyShade * (0.36 + keyDiff * 0.78 + rimDiff * 0.24);
    lit += emisCol * (emisInt * 0.58 + leadGlow);
    lit += mix(brightCol, vec3(1.0), 0.55) * (spec + fresnel * 0.22);

    gl_FragColor = vec4(lit, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const TIP_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aTipGeom; // x, y, z, widthScale
  attribute vec2 aTipData; // isRight, opacity

  varying vec2 vUv;
  varying float vIsRight;
  varying float vOpacity;

  void main() {
    vec3 localPos = vec3(position.x * aTipGeom.w, position.y, position.z) + aTipGeom.xyz;
    vUv = uv;
    vIsRight = aTipData.x;
    vOpacity = aTipData.y;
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
    if (alpha < 0.01) discard;
    float softX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float softY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    vec3 col = mix(uLhBright, uRhBright, vIsRight);
    gl_FragColor = vec4(col, alpha * softX * softY);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const BADGE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aPosAlpha; // x, y, z, opacity
  attribute vec2 aSize;     // width, height
  attribute vec4 aUvRect;   // u0, v0, uW, vH

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.xyz, 1.0);
    vAlpha = aPosAlpha.w;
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
  attribute vec3 aSizeHand; // width, height, isRight

  varying vec2 vUv;
  varying float vAlpha;
  varying float vIsRight;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.xyz, 1.0);
    mvCenter.xy += position.xy * aSizeHand.xy;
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
    if (fade < 0.01) discard;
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
  private laneMat: THREE.MeshBasicMaterial | null = null;
  private octaveMat: THREE.MeshBasicMaterial | null = null;
  private gridMat!: THREE.ShaderMaterial;
  private strikeRailMat!: THREE.MeshBasicMaterial;
  private strikeHaloMat!: THREE.MeshBasicMaterial;

  // Merged instanced grid lines (measure + beat in 1 draw call, 1 upload)
  private gridInstanced!: THREE.InstancedMesh;
  private gridDataAttr!: THREE.InstancedBufferAttribute;

  // Instanced note bars (single interleaved buffer -> 1 upload/frame)
  private barInstanced!: THREE.InstancedMesh;
  private barMat!: THREE.ShaderMaterial;
  private barInterleaved!: THREE.InstancedInterleavedBuffer;

  // Instanced leading tips (single interleaved buffer -> 1 upload/frame)
  private tipInstanced!: THREE.InstancedMesh;
  private tipMat!: THREE.ShaderMaterial;
  private tipInterleaved!: THREE.InstancedInterleavedBuffer;

  // Instanced note badges with single dynamic CanvasTexture atlas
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
  private badgeInstanced!: THREE.InstancedMesh;
  private badgeMat!: THREE.ShaderMaterial;
  private badgeInterleaved!: THREE.InstancedInterleavedBuffer;

  // Instanced hit sparks (single interleaved buffer -> 1 upload/frame)
  private sparkInstanced!: THREE.InstancedMesh;
  private sparkMat!: THREE.ShaderMaterial;
  private sparkInterleaved!: THREE.InstancedInterleavedBuffer;
  private sparkCount = 0;
  private readonly sparkMetaMidi = new Int16Array(SPARK_POOL_SIZE);
  private readonly sparkMetaVel = new Float32Array(SPARK_POOL_SIZE);

  // Shared two-hand physical reach buffers so strike glow matches pressed keys & fingers 1:1
  private readonly resolvedLeftNotes: NoteEvent[] = [];
  private readonly resolvedRightNotes: NoteEvent[] = [];
  private readonly physicalActiveMask = new Uint8Array(128);

  // Pre-allocated scratch buffer for back-to-front note ordering
  private readonly visibleNoteIndices = new Int32Array(NOTE_POOL_SIZE);

  // Cursor & dirty-check caches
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
    ctx.clearRect(0, 0, 64, 512);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (theme === 'light') {
      grad.addColorStop(0.0, 'rgba(230, 234, 242, 0.0)');
      grad.addColorStop(0.22, 'rgba(230, 234, 242, 0.62)');
      grad.addColorStop(0.85, 'rgba(221, 227, 238, 0.90)');
      grad.addColorStop(1.0, 'rgba(216, 223, 235, 0.96)');
    } else {
      grad.addColorStop(0.0, 'rgba(8, 10, 16, 0.0)');
      grad.addColorStop(0.22, 'rgba(10, 13, 22, 0.55)');
      grad.addColorStop(0.85, 'rgba(9, 11, 18, 0.88)');
      grad.addColorStop(1.0, 'rgba(6, 8, 14, 0.94)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
    this.backdropTex.needsUpdate = true;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    if (theme === this.currentTheme) return;
    this.currentTheme = theme;
    const isLight = theme === 'light';

    this.paintRunwayBackdrop(theme);
    this.backdropMat.opacity = isLight ? 0.95 : 0.92;

    if (this.laneMat) {
      this.laneMat.color.setHex(isLight ? 0xc5cedd : 0x03050a);
      this.laneMat.opacity = isLight ? 0.62 : 0.38;
    }
    if (this.octaveMat) {
      this.octaveMat.color.setHex(0x94a3b8);
      this.octaveMat.opacity = isLight ? 0.42 : 0.16;
    }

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
    this.backdropCanvas = document.createElement('canvas');
    this.backdropCanvas.width = 64;
    this.backdropCanvas.height = 512;
    this.backdropCtx = this.backdropCanvas.getContext('2d');
    this.backdropTex = new THREE.CanvasTexture(this.backdropCanvas);
    this.backdropTex.colorSpace = THREE.SRGBColorSpace;
    this.paintRunwayBackdrop(this.currentTheme);

    this.backdropMat = new THREE.MeshBasicMaterial({
      map: this.backdropTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
      // A flat quad has no overlapping front/back surfaces to sort.
      forceSinglePass: true,
    });
    const bgGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.3, RUNWAY_LENGTH);
    const bgMesh = new THREE.Mesh(bgGeo, this.backdropMat);
    bgMesh.rotation.x = -Math.PI / 2;
    bgMesh.position.set(0, -0.02, -RUNWAY_LENGTH / 2);
    bgMesh.renderOrder = 0;
    this.runwayGroup.add(bgMesh);
    this.disposables.push(this.backdropTex, this.backdropMat, bgGeo);

    // Merge all black-key lane tints (36) into 1 draw call and all C-octave dividers into 1 draw call
    const laneRects: FlatPlaneRect[] = [];
    const octaveRects: FlatPlaneRect[] = [];
    for (let midi = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      const spec = getCachedKeySpec(midi);
      if (isBlackKey(midi)) {
        laneRects.push({
          x: spec.x,
          y: -0.01,
          z: -RUNWAY_LENGTH / 2,
          w: spec.width * 0.98,
          h: RUNWAY_LENGTH,
        });
      } else if (midi % 12 === 0) {
        octaveRects.push({
          x: spec.x - spec.width / 2 - 0.006,
          y: -0.005,
          z: -RUNWAY_LENGTH / 2,
          w: 0.014,
          h: RUNWAY_LENGTH,
        });
      }
    }

    if (laneRects.length > 0) {
      const laneGeo = createMergedHorizontalPlanes(laneRects);
      this.laneMat = new THREE.MeshBasicMaterial({
        color: 0x03050a,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      const lanesMesh = new THREE.Mesh(laneGeo, this.laneMat);
      lanesMesh.renderOrder = 0;
      this.runwayGroup.add(lanesMesh);
      this.disposables.push(laneGeo, this.laneMat);
    }

    if (octaveRects.length > 0) {
      const octaveGeo = createMergedHorizontalPlanes(octaveRects);
      this.octaveMat = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const octaveMesh = new THREE.Mesh(octaveGeo, this.octaveMat);
      octaveMesh.renderOrder = 0;
      this.runwayGroup.add(octaveMesh);
      this.disposables.push(octaveGeo, this.octaveMat);
    }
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

    const haloGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.25, 0.34);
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

  private buildNotePool(): void {
    const unitGeo = this.createUnitBarGeometry();
    this.barInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(NOTE_POOL_SIZE * 10),
      10,
    );
    this.barInterleaved.setUsage(THREE.DynamicDrawUsage);
    unitGeo.setAttribute('aBarGeom', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 0));
    unitGeo.setAttribute('aBarSize', new THREE.InterleavedBufferAttribute(this.barInterleaved, 4, 4));
    unitGeo.setAttribute('aBarState', new THREE.InterleavedBufferAttribute(this.barInterleaved, 2, 8));

    this.barMat = new THREE.ShaderMaterial({
      uniforms: {
        uRhColor: { value: this.rhColor },
        uRhBright: { value: this.rhBright },
        uLhColor: { value: this.lhColor },
        uLhBright: { value: this.lhBright },
        uRunwayLength: { value: RUNWAY_LENGTH },
        uFadeLength: { value: 2.2 },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: BAR_VERTEX_SHADER,
      fragmentShader: BAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });

    this.barInstanced = new THREE.InstancedMesh(unitGeo, this.barMat, NOTE_POOL_SIZE);
    this.barInstanced.count = 0;
    this.barInstanced.visible = false;
    this.barInstanced.frustumCulled = false;
    this.barInstanced.renderOrder = 3;
    this.runwayGroup.add(this.barInstanced);

    // Pre-rotated unit tip plane so no instance rotation matrix math is needed
    const tipGeo = new THREE.PlaneGeometry(0.92, 0.14);
    tipGeo.rotateX(-Math.PI / 2);
    this.tipInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(NOTE_POOL_SIZE * 6),
      6,
    );
    this.tipInterleaved.setUsage(THREE.DynamicDrawUsage);
    tipGeo.setAttribute('aTipGeom', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 4, 0));
    tipGeo.setAttribute('aTipData', new THREE.InterleavedBufferAttribute(this.tipInterleaved, 2, 4));

    this.tipMat = new THREE.ShaderMaterial({
      uniforms: {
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

    this.tipInstanced = new THREE.InstancedMesh(tipGeo, this.tipMat, NOTE_POOL_SIZE);
    this.tipInstanced.count = 0;
    this.tipInstanced.visible = false;
    this.tipInstanced.frustumCulled = false;
    this.tipInstanced.renderOrder = 4;
    this.runwayGroup.add(this.tipInstanced);

    this.disposables.push(unitGeo, this.barMat, this.barInstanced, tipGeo, this.tipMat, this.tipInstanced);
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

  private getOrCreateBadgeAtlasEntry(hand: Hand, label: string, scale: number): BadgeAtlasEntry | null {
    const entries = this.badgeAtlasEntries[hand];
    const existing = entries.get(label);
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
    const w = Math.max(h, Math.min(ATLAS_MAX_WIDTH, Math.ceil(textW + 60)));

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
    const pad = 14;
    const pillW = w - pad * 2;
    const pillH = h - pad * 2;
    const r = pillH / 2;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    ctx.fillStyle = isRight ? 'rgba(28, 17, 3, 0.88)' : 'rgba(4, 22, 34, 0.88)';
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(pad + pillW - r, pad);
    ctx.arc(pad + pillW - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(pad + r, pad + pillH);
    ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = isRight ? 'rgba(253, 224, 71, 0.94)' : 'rgba(125, 211, 252, 0.94)';
    ctx.stroke();

    ctx.fillStyle = isRight ? '#fef3c7' : '#e0f2fe';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 2, w - 56);
    ctx.restore();

    const entry: BadgeAtlasEntry = {
      u0: px / ATLAS_SIZE,
      v0: 1.0 - (py + tileH) / ATLAS_SIZE, // flipY = true
      uW: tileW / ATLAS_SIZE,
      vH: tileH / ATLAS_SIZE,
      aspect: w / h,
    };
    entries.set(label, entry);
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
    this.badgeAtlasTex.anisotropy = this.maxAnisotropy;

    const badgeGeo = new THREE.PlaneGeometry(1, 1);
    this.badgeInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(BADGE_POOL_SIZE * 10),
      10,
    );
    this.badgeInterleaved.setUsage(THREE.DynamicDrawUsage);
    badgeGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 0));
    badgeGeo.setAttribute('aSize', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 2, 4));
    badgeGeo.setAttribute('aUvRect', new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 6));

    this.badgeMat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: this.badgeAtlasTex },
        uVisibilityAlpha: { value: 1.0 },
      },
      vertexShader: BADGE_VERTEX_SHADER,
      fragmentShader: BADGE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });

    this.badgeInstanced = new THREE.InstancedMesh(badgeGeo, this.badgeMat, BADGE_POOL_SIZE);
    this.badgeInstanced.count = 0;
    this.badgeInstanced.visible = false;
    this.badgeInstanced.frustumCulled = false;
    this.badgeInstanced.renderOrder = 6;
    this.runwayGroup.add(this.badgeInstanced);

    this.disposables.push(this.badgeAtlasTex, badgeGeo, this.badgeMat, this.badgeInstanced);
  }

  private buildGridLinePools(): void {
    const gridGeo = new THREE.PlaneGeometry(KEYBOARD_TOTAL_WIDTH + 0.1, 1);
    gridGeo.rotateX(-Math.PI / 2);
    this.gridDataAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(GRID_LINE_POOL * 2),
      2,
    );
    this.gridDataAttr.setUsage(THREE.DynamicDrawUsage);
    gridGeo.setAttribute('aLineData', this.gridDataAttr);

    this.gridMat = new THREE.ShaderMaterial({
      uniforms: {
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

    this.gridInstanced = new THREE.InstancedMesh(gridGeo, this.gridMat, GRID_LINE_POOL);
    this.gridInstanced.count = 0;
    this.gridInstanced.visible = false;
    this.gridInstanced.frustumCulled = false;
    this.gridInstanced.renderOrder = 1;
    this.runwayGroup.add(this.gridInstanced);

    this.disposables.push(gridGeo, this.gridMat, this.gridInstanced);
  }

  private buildSparkPool(): void {
    const sparkGeo = new THREE.PlaneGeometry(1, 1);
    this.sparkInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(SPARK_POOL_SIZE * 7),
      7,
    );
    this.sparkInterleaved.setUsage(THREE.DynamicDrawUsage);
    sparkGeo.setAttribute('aPosAlpha', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 4, 0));
    sparkGeo.setAttribute('aSizeHand', new THREE.InterleavedBufferAttribute(this.sparkInterleaved, 3, 4));

    this.sparkMat = new THREE.ShaderMaterial({
      uniforms: {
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

    this.sparkInstanced = new THREE.InstancedMesh(sparkGeo, this.sparkMat, SPARK_POOL_SIZE);
    this.sparkInstanced.count = 0;
    this.sparkInstanced.visible = false;
    this.sparkInstanced.frustumCulled = false;
    this.sparkInstanced.renderOrder = 7;
    this.runwayGroup.add(this.sparkInstanced);

    this.disposables.push(sparkGeo, this.sparkMat, this.sparkInstanced);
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
        const entry = label ? this.getOrCreateBadgeAtlasEntry(song.notes[i].hand, label, scale) : null;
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

  private updateSparkPulses(): void {
    const count = this.sparkCount;
    if (count <= 0) return;
    const sparkArr = this.sparkInterleaved.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const pulse = 0.88 + Math.sin(this.pulsePhase + this.sparkMetaMidi[i]) * 0.12;
      const size = (0.52 + this.sparkMetaVel[i] * 0.56) * pulse;
      const sOff = i * 7 + 4;
      sparkArr[sOff] = size;
      sparkArr[sOff + 1] = size * 0.72;
    }
    flushBufferRange(this.sparkInterleaved, count * 7);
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

    // Push visibility uniform only when meaningfully changed
    if (Math.abs(this.visibilityAlpha - this.lastUniformAlpha) > 0.001) {
      this.lastUniformAlpha = this.visibilityAlpha;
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
      let maxDur = 8;
      const allNotes = song.notes;
      for (let i = 0; i < allNotes.length; i++) {
        if (allNotes[i].durationBeats > maxDur) {
          maxDur = allNotes[i].durationBeats;
        }
      }
      this.cachedMaxDuration = maxDur;
    }

    const solfegeSystem: 'fixed' | 'movable' = settings.solfegeSystem;

    const stateUnchanged =
      !songChanged &&
      currentBeat === this.lastCurrentBeat &&
      speedUnit === this.lastSpeedUnit &&
      settings.handMode === this.lastHandMode &&
      settings.showDynamics === this.lastShowDynamics &&
      settings.showHands === this.lastShowHands &&
      settings.noteBadgeMode === this.lastBadgeMode &&
      solfegeSystem === this.lastSolfegeSystem;

    if (stateUnchanged) {
      // Breathe hit sparks only during active playback so paused mode sleeps cleanly at 0 FPS
      if (snapshot.isPlaying) {
        this.updateSparkPulses();
      }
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

    const maxLookaheadBeats = RUNWAY_LENGTH / speedUnit;

    // 1. Update scrolling beat & measure grid lines in a single merged InstancedMesh
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats && song.pickupBeats > 0 ? song.pickupBeats : 0;
    const beatStep = song.timeSignature.denominator === 8 ? 0.5 : 1.0;
    const endBeat = Math.min(song.totalBeats + 1, currentBeat + maxLookaheadBeats);

    let gIdx = 0;
    const gridArr = this.gridDataAttr.array as Float32Array;
    const firstStep = Math.ceil((currentBeat - pickup) / beatStep);
    let bCount = 0;
    for (let s = firstStep; s < firstStep + BEAT_LINE_POOL; s++) {
      const sBeat = pickup + s * beatStep;
      if (sBeat < currentBeat - 0.01) continue;
      if (sBeat > endBeat) break;
      const rel = sBeat - pickup;
      if (rel >= 0 && Math.abs(rel - Math.round(rel / beatsPerMeasure) * beatsPerMeasure) < 0.01) {
        continue;
      }
      const dist = (sBeat - currentBeat) * speedUnit;
      if (dist <= RUNWAY_LENGTH && bCount < BEAT_LINE_POOL && gIdx < GRID_LINE_POOL) {
        const gOff = gIdx * 2;
        gridArr[gOff] = -dist;
        gridArr[gOff + 1] = 0;
        gIdx++;
        bCount++;
      }
    }

    const firstMeasureIndex = Math.max(0, Math.floor((currentBeat - pickup) / beatsPerMeasure));
    let mCount = 0;
    for (let m = firstMeasureIndex; m < firstMeasureIndex + MEASURE_LINE_POOL; m++) {
      const mBeat = pickup + m * beatsPerMeasure;
      if (mBeat < currentBeat - 0.01) continue;
      if (mBeat > endBeat) break;
      const dist = (mBeat - currentBeat) * speedUnit;
      if (dist <= RUNWAY_LENGTH && mCount < MEASURE_LINE_POOL && gIdx < GRID_LINE_POOL) {
        const gOff = gIdx * 2;
        gridArr[gOff] = -dist;
        gridArr[gOff + 1] = 1;
        gIdx++;
        mCount++;
      }
    }
    this.gridInstanced.count = gIdx;
    this.gridInstanced.visible = gIdx > 0;
    flushBufferRange(this.gridDataAttr, gIdx * 2);

    // 2. Collect visible notes front-to-back from incremental cursor / binary search;
    //    populate priority-limited badges & sparks front-to-back so nearest notes always win.
    const notes = song.notes;
    const searchBeat = currentBeat - this.cachedMaxDuration;
    const startIdx = this.findStartIndex(notes, searchBeat, songChanged, currentBeat);
    const handMode = settings.handMode;
    const lookaheadEnd = currentBeat + maxLookaheadBeats;

    const showDynamics = settings.showDynamics;
    const showHands = settings.showHands;

    const badgeArr = this.badgeInterleaved.array as Float32Array;
    const sparkArr = this.sparkInterleaved.array as Float32Array;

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

    let visibleCount = 0;
    let badgeCount = 0;
    let sparkCount = 0;

    for (let i = startIdx; i < notes.length && visibleCount < NOTE_POOL_SIZE; i++) {
      const note = notes[i];
      if (note.startBeat > lookaheadEnd) break;
      const noteEnd = note.startBeat + note.durationBeats;
      if (noteEnd <= currentBeat) continue;
      if (!this.isNoteVisibleForHand(note, handMode)) continue;

      this.visibleNoteIndices[visibleCount++] = i;

      const isActive =
        note.startBeat <= currentBeat &&
        noteEnd > currentBeat &&
        note.midi >= 0 &&
        note.midi < 128 &&
        this.physicalActiveMask[note.midi] !== 0;
      const entry = badgeCount < BADGE_POOL_SIZE ? this.noteBadges[i] : null;
      const needSpark = isActive && sparkCount < SPARK_POOL_SIZE;
      if (!entry && !needSpark) continue;

      const spec = getCachedKeySpec(note.midi);
      const v = showDynamics ? normalizeVelocity(note.velocity) : 0.72;
      const barHeight = (spec.isBlack ? 0.11 : 0.095) + (showDynamics ? v * 0.048 : 0.025);
      const baseY = spec.isBlack ? 0.05 : 0.015;

      // Crisp note badges (fingering / solfege / note name / jianpu)
      if (entry) {
        const visibleStartBeat = Math.max(currentBeat, note.startBeat);
        const distFromStrike = (visibleStartBeat - currentBeat) * speedUnit;
        const horizonFade =
          distFromStrike > RUNWAY_LENGTH - 2.2
            ? Math.max(0, (RUNWAY_LENGTH - distFromStrike) / 2.2)
            : 1;
        const centerX = this.chordCenters[i];
        // The hand renderer still shows a centered chord in badge-only mode.
        const pinActiveOnWaterfall = isActive && !showHands && centerX === undefined;
        if (
          distFromStrike < RUNWAY_LENGTH - 1.5 &&
          horizonFade > 0.35 &&
          (pinActiveOnWaterfall || distFromStrike >= 0.08)
        ) {
          const badgeH = centerX !== undefined
            ? Math.max(MIN_CHORD_HEIGHT, Math.min(CHORD_BADGE_HEIGHT, this.chordGaps[i] * speedUnit * 0.75))
            : pinActiveOnWaterfall ? 0.195 : 0.165;
          const bOff = badgeCount * 10;
          badgeArr[bOff] = centerX ?? spec.x;
          badgeArr[bOff + 1] = baseY + barHeight + (pinActiveOnWaterfall ? 0.14 : 0.115);
          badgeArr[bOff + 2] = pinActiveOnWaterfall ? -0.18 : -(distFromStrike + 0.16);
          badgeArr[bOff + 3] = pinActiveOnWaterfall ? 0.96 : horizonFade * 0.94;
          badgeArr[bOff + 4] = badgeH * entry.aspect;
          badgeArr[bOff + 5] = badgeH;
          badgeArr[bOff + 6] = entry.u0;
          badgeArr[bOff + 7] = entry.v0;
          badgeArr[bOff + 8] = entry.uW;
          badgeArr[bOff + 9] = entry.vH;
          badgeCount++;
        }
      }

      // Luminous impact spark at the exact strike line (z = 0)
      if (needSpark) {
        const pulse = 0.88 + Math.sin(this.pulsePhase + note.midi) * 0.12;
        const size = (0.52 + v * 0.56) * pulse;
        const sOff = sparkCount * 7;
        sparkArr[sOff] = spec.x;
        sparkArr[sOff + 1] = baseY + 0.08;
        sparkArr[sOff + 2] = 0.02;
        sparkArr[sOff + 3] = 0.52 + v * 0.42;
        sparkArr[sOff + 4] = size;
        sparkArr[sOff + 5] = size * 0.72;
        sparkArr[sOff + 6] = note.hand === 'right' ? 1 : 0;

        this.sparkMetaMidi[sparkCount] = note.midi;
        this.sparkMetaVel[sparkCount] = v;
        sparkCount++;
      }
    }

    // 3. Populate interleaved bar & tip buffers back-to-front for accurate translucent layering
    const barArr = this.barInterleaved.array as Float32Array;
    const tipArr = this.tipInterleaved.array as Float32Array;

    let barCount = 0;
    let tipCount = 0;

    for (let k = visibleCount - 1; k >= 0; k--) {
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

      const visibleStartBeat = Math.max(currentBeat, note.startBeat);
      const visibleEndBeat = Math.min(lookaheadEnd, noteEnd);
      const distFromStrike = (visibleStartBeat - currentBeat) * speedUnit;
      const rawLength = (visibleEndBeat - visibleStartBeat) * speedUnit;
      const gap = noteEnd <= lookaheadEnd ? Math.min(0.06, rawLength * 0.16) : 0;
      const barLength = Math.max(0.06, rawLength - gap);
      const barWidth = spec.width * (spec.isBlack ? 0.88 : 0.86);
      const barHeight = (spec.isBlack ? 0.11 : 0.095) + (showDynamics ? v * 0.048 : 0.025);
      const baseY = spec.isBlack ? 0.05 : 0.015;

      const horizonFade =
        distFromStrike > RUNWAY_LENGTH - 2.2
          ? Math.max(0, (RUNWAY_LENGTH - distFromStrike) / 2.2)
          : 1;

      const bOff = barCount * 10;
      barArr[bOff] = spec.x;
      barArr[bOff + 1] = baseY;
      barArr[bOff + 2] = -distFromStrike;
      barArr[bOff + 3] = barWidth;
      barArr[bOff + 4] = barHeight;
      barArr[bOff + 5] = barLength;
      barArr[bOff + 6] = isRight;
      barArr[bOff + 7] = v;
      barArr[bOff + 8] = isActive ? 1 : 0;
      barArr[bOff + 9] = isActive ? 0.96 : 0.72 + v * 0.22;
      barCount++;

      // Glowing leading tip highlight
      if (horizonFade > 0.2) {
        const tOff = tipCount * 6;
        tipArr[tOff] = spec.x;
        tipArr[tOff + 1] = baseY + barHeight + 0.008;
        tipArr[tOff + 2] = -distFromStrike - 0.06;
        tipArr[tOff + 3] = barWidth * 0.96;
        tipArr[tOff + 4] = isRight;
        tipArr[tOff + 5] = (isActive ? 0.98 : 0.45 + v * 0.25) * horizonFade;
        tipCount++;
      }
    }

    this.barInstanced.count = barCount;
    this.barInstanced.visible = barCount > 0;
    flushBufferRange(this.barInterleaved, barCount * 10);

    this.tipInstanced.count = tipCount;
    this.tipInstanced.visible = tipCount > 0;
    flushBufferRange(this.tipInterleaved, tipCount * 6);

    this.badgeInstanced.count = badgeCount;
    this.badgeInstanced.visible = badgeCount > 0;
    flushBufferRange(this.badgeInterleaved, badgeCount * 10);

    this.sparkCount = sparkCount;
    this.sparkInstanced.count = sparkCount;
    this.sparkInstanced.visible = sparkCount > 0;
    flushBufferRange(this.sparkInterleaved, sparkCount * 7);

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
