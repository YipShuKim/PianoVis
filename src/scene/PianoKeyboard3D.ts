import * as THREE from 'three';
import type {
  Hand,
  KeyLabelMode,
  NoteEvent,
  VisualizerSettings,
} from '../types/piano';
import {
  BLACK_KEY_CENTER_Z,
  BLACK_KEY_DEPTH,
  BLACK_KEY_HEIGHT,
  BLACK_KEY_WIDTH,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  KEY_RANGE,
  KEYBOARD_TOTAL_WIDTH,
  WHITE_KEY_DEPTH,
  WHITE_KEY_HEIGHT,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
  WHITE_KEY_WIDTH,
  getKeyGeometrySpec,
  midiToNoteName,
  midiToSolfege,
  type KeyGeometrySpec,
} from '../utils/musicTheory';
import { resolvePhysicalTwoHandNotes } from '../utils/handReach';

export const COLOR_RH = 0xf59e0b;
export const COLOR_RH_BRIGHT = 0xfcd34d;
export const COLOR_LH = 0x38bdf8;
export const COLOR_LH_BRIGHT = 0x7dd3fc;
export const COLOR_USER = 0x34d399;
export const COLOR_USER_BRIGHT = 0x6ee7b7;

// Deeper, higher-saturation highlight colors for white keys so ACES Filmic does not bleach them white
const WHITE_KEY_RH_DEEP = 0xd97706;
const WHITE_KEY_RH_ACTIVE = 0xea980a;
const WHITE_KEY_LH_DEEP = 0x0284c7;
const WHITE_KEY_LH_ACTIVE = 0x0ea5e9;
const WHITE_KEY_USER_DEEP = 0x059669;
const WHITE_KEY_USER_ACTIVE = 0x10b981;

export function normalizeVelocity(v: number): number {
  if (!Number.isFinite(v)) return 0.65;
  return v > 1
    ? Math.max(0.05, Math.min(1, v / 127))
    : Math.max(0.05, Math.min(1, v));
}

/**
 * Maps raw or normalized MIDI velocity to a gentle S-curve dynamic intensity in [0, 1].
 * Keeps classical pp hushed, keeps compressed mp-mf pieces out of ff, and widens the crowded mid-high band.
 */
export function mapDynamicIntensity(velocity: number): number {
  const v = normalizeVelocity(velocity);
  const x = Math.max(0, Math.min(1, (v - 0.15) / 0.85));
  const s = x * x * (3 - 2 * x);
  return 0.35 * x + 0.65 * s;
}

interface KeyEntry {
  midi: number;
  spec: KeyGeometrySpec;
  instanceIndex: number; // index within white or black InstancedMesh
  labelIndex: number; // 0..51 for white keys, -1 for black keys
  pivotY: number;
  leverArm: number;
  baseColor: THREE.Color;
  currentPress: number; // 0 = up, 1 = full press
  targetPress: number;
  targetVelocity: number;
  currentGlow: number;
  targetGlow: number;
  lastAngle: number;
  lastColorR: number;
  lastColorG: number;
  lastColorB: number;
  lastEmR: number;
  lastEmG: number;
  lastEmB: number;
  activeColor: THREE.Color;
  targetColor: THREE.Color;
  maxDipAngle: number;
  lastActiveHand: Hand | 'user' | null;
  lastScoreHand: Hand | null;
  wasPressed: boolean;
  needsReset: boolean; // true until resting visual state has been flushed once
}

function flushAttributeRange(
  attr: THREE.BufferAttribute | THREE.InstancedBufferAttribute | THREE.InstancedInterleavedBuffer,
  startElement: number,
  endElement: number,
  stride: number,
): void {
  if (endElement < startElement) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(startElement * stride, (endElement - startElement + 1) * stride);
  attr.needsUpdate = true;
}

function optimizeStaticGeometry(
  source: THREE.BufferGeometry,
  opts?: { stripBottomY?: number; stripBackZ?: number },
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  const posAttr = g.attributes.position as THREE.BufferAttribute;
  const normAttr = g.attributes.normal as THREE.BufferAttribute | undefined;
  const vertCount = posAttr.count;
  const posArr = posAttr.array as Float32Array;
  const normArr = normAttr ? (normAttr.array as Float32Array) : null;

  const stripBottomY = opts?.stripBottomY;
  const stripBackZ = opts?.stripBackZ;

  const outPos: number[] = [];
  const outNorm: number[] = [];
  const outIdx: number[] = [];
  const vertMap = new Map<string, number>();

  for (let i = 0; i + 2 < vertCount; i += 3) {
    const o0 = i * 3;
    const o1 = (i + 1) * 3;
    const o2 = (i + 2) * 3;

    if (stripBottomY !== undefined) {
      const maxY = Math.max(posArr[o0 + 1], posArr[o1 + 1], posArr[o2 + 1]);
      if (
        maxY <= stripBottomY &&
        (!normArr ||
          (normArr[o0 + 1] < -0.95 && normArr[o1 + 1] < -0.95 && normArr[o2 + 1] < -0.95))
      ) {
        continue;
      }
    }
    if (stripBackZ !== undefined) {
      const maxZ = Math.max(posArr[o0 + 2], posArr[o1 + 2], posArr[o2 + 2]);
      if (
        maxZ <= stripBackZ &&
        (!normArr ||
          (normArr[o0 + 2] < -0.95 && normArr[o1 + 2] < -0.95 && normArr[o2 + 2] < -0.95))
      ) {
        continue;
      }
    }

    for (let k = 0; k < 3; k++) {
      const vo = (i + k) * 3;
      const px = posArr[vo];
      const py = posArr[vo + 1];
      const pz = posArr[vo + 2];
      const nx = normArr ? normArr[vo] : 0;
      const ny = normArr ? normArr[vo + 1] : 1;
      const nz = normArr ? normArr[vo + 2] : 0;
      const key =
        `${Math.round(px * 1e4)},${Math.round(py * 1e4)},${Math.round(pz * 1e4)}|` +
        `${Math.round(nx * 1e3)},${Math.round(ny * 1e3)},${Math.round(nz * 1e3)}`;
      let idx = vertMap.get(key);
      if (idx === undefined) {
        idx = outPos.length / 3;
        vertMap.set(key, idx);
        outPos.push(px, py, pz);
        outNorm.push(nx, ny, nz);
      }
      outIdx.push(idx);
    }
  }

  if (g !== source) g.dispose();

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.BufferAttribute(new Float32Array(outPos), 3));
  indexed.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(outNorm), 3));
  const IndexCtor = outPos.length / 3 > 65535 ? Uint32Array : Uint16Array;
  indexed.setIndex(new THREE.BufferAttribute(new IndexCtor(outIdx), 1));
  return indexed;
}

function mergeStaticGeometries(
  parts: Array<{ geo: THREE.BufferGeometry; x?: number; y?: number; z?: number }>,
): THREE.BufferGeometry {
  const expanded: THREE.BufferGeometry[] = [];
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (part.x || part.y || part.z) {
      g.translate(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    }
    const pos = g.attributes.position as THREE.BufferAttribute;
    totalVerts += pos.count;
    expanded.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (let i = 0; i < expanded.length; i++) {
    const g = expanded[i];
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset);
    if (norm) {
      normals.set(norm.array as Float32Array, offset);
    }
    offset += pos.count * 3;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const optimized = optimizeStaticGeometry(merged);
  merged.dispose();
  return optimized;
}

interface RippleSlot {
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
  baseOpacity: number;
  midi: number;
  x: number;
  z: number;
  isBlack: boolean;
  color: THREE.Color;
}

const WHITE_KEY_BASE_HEX = 0xf7f4ec;
const BLACK_KEY_BASE_HEX = 0x1a1f2b;
const EBONY_BODY_HEX = 0x283142;
const MATTE_INNER_HEX = 0x161d2b;
const CRIMSON_FELT_HEX = 0x8f1824;
const GOLD_TRIM_HEX = 0xe5c168;

const WHITE_KEY_DIP_ANGLE = 0.082; // ~4.7 deg
const BLACK_KEY_DIP_ANGLE = 0.076; // ~4.35 deg
const RIPPLE_POOL_SIZE = 36;
const TOTAL_KEYS = KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI + 1;

// The keyboard, waterfall and finger solver all use the same fixed dimensions.
const keySpecs = Array.from({ length: TOTAL_KEYS }, (_, i) =>
  getKeyGeometrySpec(i + KEY_RANGE.MIN_MIDI),
);

export function getCachedKeySpec(midi: number): Readonly<KeyGeometrySpec> {
  return keySpecs[midi - KEY_RANGE.MIN_MIDI] ?? getKeyGeometrySpec(midi);
}

const BLACK_KEY_FRONT_Z = KEY_BACK_Z + BLACK_KEY_DEPTH;
const KEY_MIN_X = getCachedKeySpec(KEY_RANGE.MIN_MIDI).x - WHITE_KEY_WIDTH * 0.5;
const KEY_MAX_X = getCachedKeySpec(KEY_RANGE.MAX_MIDI).x + WHITE_KEY_WIDTH * 0.5;

const LABEL_ATLAS_COLS = 8;
const LABEL_ATLAS_ROWS = 7;
const LABEL_CELL_SIZE = 128;
const LABEL_HALF_W = WHITE_KEY_WIDTH * 0.43;
const LABEL_LOCAL_Y = 0.005;
const LABEL_CENTER_Z = WHITE_KEY_DEPTH - 0.175;
const LABEL_LOCAL_Z_BACK = LABEL_CENTER_Z - LABEL_HALF_W;
const LABEL_LOCAL_Z_FRONT = LABEL_CENTER_Z + LABEL_HALF_W;

const WHITE_STRIP_SCALE_X = WHITE_KEY_WIDTH - 0.026;
const WHITE_STRIP_SCALE_Y = 0.026;
const WHITE_STRIP_SCALE_Z = 0.018;
const WHITE_STRIP_LOCAL_Y = -0.014;
const WHITE_STRIP_LOCAL_Z = WHITE_KEY_DEPTH + 0.002;

const BLACK_STRIP_SCALE_X = BLACK_KEY_WIDTH - 0.032;
const BLACK_STRIP_SCALE_Y = 0.018;
const BLACK_STRIP_SCALE_Z = 0.018;
const BLACK_STRIP_LOCAL_Y = -0.012;
const BLACK_STRIP_LOCAL_Z = BLACK_KEY_DEPTH - 0.08;

const STRIP_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aStripGeom;  // x, pivotY, angle, isBlack
  attribute vec3 aStripColor; // premultiplied r, g, b

  varying vec3 vColor;

  void main() {
    float isBlack = aStripGeom.w;
    vec3 scale = mix(
      vec3(${WHITE_STRIP_SCALE_X}, ${WHITE_STRIP_SCALE_Y}, ${WHITE_STRIP_SCALE_Z}),
      vec3(${BLACK_STRIP_SCALE_X}, ${BLACK_STRIP_SCALE_Y}, ${BLACK_STRIP_SCALE_Z}),
      isBlack
    );
    vec2 localOffset = mix(
      vec2(${WHITE_STRIP_LOCAL_Y}, ${WHITE_STRIP_LOCAL_Z}),
      vec2(${BLACK_STRIP_LOCAL_Y}, ${BLACK_STRIP_LOCAL_Z}),
      isBlack
    );
    vec3 scaled = position * scale;
    float c = cos(aStripGeom.z);
    float s = sin(aStripGeom.z);
    float ly = scaled.y + localOffset.x;
    float lz = scaled.z + localOffset.y;
    vec3 worldPos = vec3(
      aStripGeom.x + scaled.x,
      aStripGeom.y + ly * c - lz * s,
      ${KEY_BACK_Z} + ly * s + lz * c
    );
    vColor = aStripColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const STRIP_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4(vColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const RIPPLE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aRippleGeom;  // x, y, z, scale
  attribute vec3 aRippleColor; // premultiplied r, g, b

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec3 worldPos = vec3(
      aRippleGeom.x + position.x * aRippleGeom.w,
      aRippleGeom.y + position.y,
      aRippleGeom.z + position.z * aRippleGeom.w
    );
    vUv = uv;
    vColor = aRippleColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const RIPPLE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    gl_FragColor = vec4(vColor * tex.rgb, tex.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const FLOOR_VERTEX_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uSpecColor;
  uniform float uShininess;
  uniform vec3 uFogColor;
  uniform float uFogDensitySq;
  uniform float uExposure;

  varying vec3 vColor;

  // Exact Three.js ACESFilmic + linear-to-sRGB evaluated per vertex (551 verts instead of ~1.7M pixels)
  vec3 pvRRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 pvACESFilmic(vec3 color) {
    const mat3 ACESInputMat = mat3(
      vec3(0.59719, 0.07600, 0.02840),
      vec3(0.35458, 0.90834, 0.13383),
      vec3(0.04823, 0.01566, 0.83777)
    );
    const mat3 ACESOutputMat = mat3(
      vec3(1.60475, -0.10208, -0.00327),
      vec3(-0.53108, 1.10813, -0.07276),
      vec3(-0.07367, -0.00605, 1.07602)
    );
    color *= uExposure / 0.6;
    color = ACESInputMat * color;
    color = pvRRTAndODTFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  vec3 pvLinearToSRGB(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) * 1.055 - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec4 mvPos = viewMatrix * worldPos;
    vec3 viewDir = normalize(cameraPosition - worldPos.xyz);
    // Analytical flat-plane (N = (0, 1, 0)) concert-hall key specular sheen
    const vec3 keyDir = vec3(0.2007, 0.8027, 0.5619);
    float invHalfLen = inversesqrt(max(0.0001, 2.0 + 2.0 * dot(keyDir, viewDir)));
    float halfKeyY = (keyDir.y + viewDir.y) * invHalfLen;
    float spec = pow(max(halfKeyY, 0.0001), uShininess) * 0.45;
    vec3 col = uBaseColor + uSpecColor * spec;
    float fogDepth = -mvPos.z;
    float fogFactor = 1.0 - exp(-uFogDensitySq * fogDepth * fogDepth);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
    vColor = pvLinearToSRGB(pvACESFilmic(col));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FLOOR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4(vColor, 1.0);
  }
`;

export class PianoKeyboard3D {
  public readonly group = new THREE.Group();

  private readonly keyList: KeyEntry[] = [];
  private readonly keyByMidi: Array<KeyEntry | null> = new Array(128).fill(null);
  private readonly keyDipCache = new Float32Array(128);
  private readonly interactiveMeshes: THREE.Object3D[] = [];

  private whiteKeyInstanced!: THREE.InstancedMesh;
  private blackKeyInstanced!: THREE.InstancedMesh;
  private whiteEmissiveAttr!: THREE.InstancedBufferAttribute;
  private blackEmissiveAttr!: THREE.InstancedBufferAttribute;

  private stripInstanced!: THREE.InstancedMesh;
  private stripInterleaved!: THREE.InstancedInterleavedBuffer;
  private prevStripCount = 0;

  private labelMesh!: THREE.Mesh;
  private labelMat!: THREE.MeshBasicMaterial;
  private labelPosAttr!: THREE.BufferAttribute;
  private labelNoteAtlas!: THREE.CanvasTexture;
  private labelSolfegeAtlas!: THREE.CanvasTexture;

  private readonly ripplePool: RippleSlot[] = [];
  private readonly rippleGeometry = new THREE.PlaneGeometry(1, 1);
  private readonly rippleTexture: THREE.CanvasTexture;
  private rippleInstanced!: THREE.InstancedMesh;
  private rippleInterleaved!: THREE.InstancedInterleavedBuffer;
  private prevRippleCount = 0;

  private damperBarGroup!: THREE.Group;
  private damperLipMesh!: THREE.Mesh;
  private damperBrassMat!: THREE.MeshPhongMaterial;
  private damperGlowMat!: THREE.MeshBasicMaterial;
  private ebonyMat!: THREE.MeshPhongMaterial;
  private matteInnerMat!: THREE.MeshLambertMaterial;
  private floorMat!: THREE.ShaderMaterial;
  private damperLift = 0; // 0 = resting on felt, 1 = lifted
  private lastFlushedDamperLift = -1;
  private lastShowPedal = true;
  private labelsNeedFullSync = false;

  private currentLabelMode: KeyLabelMode = 'note';
  private disposables: Array<{ dispose: () => void }> = [];

  // Reusable scratch objects (zero allocations per frame)
  private readonly filteredLeftNotes: NoteEvent[] = [];
  private readonly filteredRightNotes: NoteEvent[] = [];
  private readonly tmpColor = new THREE.Color();
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly rhColor = new THREE.Color(COLOR_RH);
  private readonly rhBright = new THREE.Color(COLOR_RH_BRIGHT);
  private readonly lhColor = new THREE.Color(COLOR_LH);
  private readonly lhBright = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly userColor = new THREE.Color(COLOR_USER);
  private readonly userBright = new THREE.Color(COLOR_USER_BRIGHT);
  private readonly whiteRhColor = new THREE.Color(WHITE_KEY_RH_DEEP);
  private readonly whiteRhActive = new THREE.Color(WHITE_KEY_RH_ACTIVE);
  private readonly whiteLhColor = new THREE.Color(WHITE_KEY_LH_DEEP);
  private readonly whiteLhActive = new THREE.Color(WHITE_KEY_LH_ACTIVE);
  private readonly whiteUserColor = new THREE.Color(WHITE_KEY_USER_DEEP);
  private readonly whiteUserActive = new THREE.Color(WHITE_KEY_USER_ACTIVE);

  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy = 16) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.group.name = 'PianoKeyboard3D';
    // Pre-rotate ripple plane once so each instance only scales & translates
    this.rippleGeometry.rotateX(-Math.PI / 2);
    this.rippleTexture = this.createRippleTexture();
    this.disposables.push(this.rippleTexture, this.rippleGeometry);

    this.buildPianoBody();
    this.buildKeys();
    this.buildRipplePool();
    this.setLabelMode('note');
    this.freezeStatic(this.group, false);
  }

  private freezeStatic(obj: THREE.Object3D, freezeWorld = true): void {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
    if (freezeWorld) {
      obj.updateMatrixWorld(true);
      obj.matrixWorldAutoUpdate = false;
    }
  }

  /** Creates a shared lightweight MeshPhongMaterial with per-instance emissive glow. */
  private createInstancedKeyMaterial(
    specularHex: number,
    shininess: number,
  ): THREE.MeshPhongMaterial {
    const mat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      emissive: 0x000000,
      specular: specularHex,
      shininess,
    });
    mat.customProgramCacheKey = () => 'pianovis-key-instanced-phong';
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 aInstanceEmissive;\nvarying vec3 vInstanceEmissive;',
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nvInstanceEmissive = aInstanceEmissive;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vInstanceEmissive;',
        )
        .replace(
          'vec3 totalEmissiveRadiance = emissive;',
          'vec3 totalEmissiveRadiance = emissive + vInstanceEmissive;',
        );
    };
    return mat;
  }

  private createRippleTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size / 2;
      const cy = size / 2;
      ctx.clearRect(0, 0, size, size);

      // Soft, tightly bounded feathered halo ripple (avoids wasted transparent margin over keys)
      const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.48);
      grad.addColorStop(0.0, 'rgba(255,255,255,0.18)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.09)');
      grad.addColorStop(0.70, 'rgba(255,255,255,0.44)');
      grad.addColorStop(0.86, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createNameplateTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const grad = ctx.createLinearGradient(120, 0, 392, 0);
      grad.addColorStop(0, '#9e7c32');
      grad.addColorStop(0.5, '#ebd08a');
      grad.addColorStop(1, '#9e7c32');
      ctx.fillStyle = grad;
      ctx.font = '600 44px "HarmonyOS Sans SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '10px';
      ctx.fillText('PIANOVIS', canvas.width / 2, canvas.height / 2 + 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, this.maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  }

  private createLabelAtlasTexture(
    labels: string[],
    midis: number[],
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = LABEL_ATLAS_COLS * LABEL_CELL_SIZE;
    canvas.height = LABEL_ATLAS_ROWS * LABEL_CELL_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < labels.length; i++) {
        const text = labels[i];
        const isMiddleC = midis[i] === 60;
        const col = i % LABEL_ATLAS_COLS;
        const row = Math.floor(i / LABEL_ATLAS_COLS);
        const ox = col * LABEL_CELL_SIZE;
        const oy = row * LABEL_CELL_SIZE;

        ctx.globalAlpha = isMiddleC ? 1.0 : 0.94;

        // Subtle golden dot on Middle C
        if (isMiddleC) {
          ctx.beginPath();
          ctx.arc(ox + 64, oy + 30, 10, 0, Math.PI * 2);
          ctx.fillStyle = '#c89732';
          ctx.fill();
        }

        ctx.font = text.length > 2
          ? '800 42px Inter, -apple-system, sans-serif'
          : '800 50px Inter, -apple-system, sans-serif';
        ctx.fillStyle = isMiddleC ? '#6e4506' : '#141822';
        ctx.fillText(text, ox + 64, oy + (isMiddleC ? 82 : 70));
      }
      ctx.globalAlpha = 1.0;
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(4, this.maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  }

  private createWhiteKeyGeometry(): THREE.BufferGeometry {
    const w = WHITE_KEY_WIDTH;
    const d = WHITE_KEY_DEPTH;
    const h = WHITE_KEY_HEIGHT;
    const bevel = 0.008;

    const shape = new THREE.Shape();
    const r = 0.018; // subtle rounded front lip
    shape.moveTo(0, -h + bevel);
    shape.lineTo(0, -bevel);
    shape.lineTo(d - r, -bevel);
    shape.quadraticCurveTo(d, -bevel, d, -bevel - r);
    shape.lineTo(d, -h + bevel);
    shape.lineTo(0, -h + bevel);

    const extrudeDepth = Math.max(0.05, w - bevel * 2);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 2,
    });

    geom.translate(0, 0, -extrudeDepth / 2);
    geom.rotateY(-Math.PI / 2);
    geom.computeVertexNormals();
    // Strip completely occluded bottom face (inside keybed) & rear face (inside fallboard) and index vertices
    const optimized = optimizeStaticGeometry(geom, {
      stripBottomY: -h + 0.002,
      stripBackZ: 0.002,
    });
    geom.dispose();
    return optimized;
  }

  private createBlackKeyGeometry(): THREE.BufferGeometry {
    const w = BLACK_KEY_WIDTH;
    const d = BLACK_KEY_DEPTH;
    const h = BLACK_KEY_HEIGHT + 0.04; // extend slightly below resting white key top so no gap on press
    const bevel = 0.009;
    const frontSlope = 0.13;

    const shape = new THREE.Shape();
    shape.moveTo(0, -h + bevel);
    shape.lineTo(0, -bevel);
    shape.lineTo(d - frontSlope, -bevel);
    shape.quadraticCurveTo(d - frontSlope * 0.55, -bevel, d - 0.01, -h * 0.72);
    shape.lineTo(d, -h + bevel);
    shape.lineTo(0, -h + bevel);

    const extrudeDepth = Math.max(0.04, w - bevel * 2);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: extrudeDepth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 1,
      curveSegments: 2,
    });

    geom.translate(0, 0, -extrudeDepth / 2);
    geom.rotateY(-Math.PI / 2);

    // Subtle upward taper so top face is slightly narrower than base (Steinway look)
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = Math.max(0, Math.min(1, (py + h) / h));
      const scaleX = 1.0 - t * 0.11;
      pos.setX(i, pos.getX(i) * scaleX);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    const optimized = optimizeStaticGeometry(geom, {
      stripBottomY: -h + 0.002,
      stripBackZ: 0.002,
    });
    geom.dispose();
    return optimized;
  }

  private buildPianoBody(): void {
    // Satin lacquered charcoal-ebony chassis so cheeks, keyslip & fallboard stay sculptural in both themes
    const ebonyMat = new THREE.MeshPhongMaterial({
      color: EBONY_BODY_HEX,
      specular: 0x8899b8,
      shininess: 46,
      emissive: 0x111726,
      emissiveIntensity: 0.42,
    });
    this.ebonyMat = ebonyMat;

    const matteInnerMat = new THREE.MeshLambertMaterial({
      color: MATTE_INNER_HEX,
    });
    this.matteInnerMat = matteInnerMat;

    const feltMat = new THREE.MeshLambertMaterial({
      color: CRIMSON_FELT_HEX,
      emissive: 0x3b080e,
      emissiveIntensity: 0.50,
    });

    const goldMat = new THREE.MeshPhongMaterial({
      color: GOLD_TRIM_HEX,
      specular: 0xfff5cc,
      shininess: 112,
      emissive: 0x5c4212,
      emissiveIntensity: 0.46,
    });

    this.disposables.push(ebonyMat, matteInnerMat, feltMat, goldMat);

    const totalW = KEYBOARD_TOTAL_WIDTH;
    const cheekW = 0.56;
    const fullBodyW = totalW + cheekW * 2 + 0.08;

    // 1. Keybed base underneath keys
    const bedGeo = new THREE.BoxGeometry(fullBodyW, 0.26, WHITE_KEY_DEPTH + 0.62);
    const bed = new THREE.Mesh(bedGeo, matteInnerMat);
    bed.position.set(0, -0.14, 0.04);
    this.freezeStatic(bed);
    this.group.add(bed);
    this.disposables.push(bedGeo);

    // 2-5. Merge lacquered ebony chassis parts (apron, keyslip, both cheeks, fallboard) into 1 draw call
    const apronGeo = new THREE.BoxGeometry(fullBodyW + 0.08, 0.34, WHITE_KEY_DEPTH + 0.72);
    const slipGeo = new THREE.BoxGeometry(totalW + 0.08, 0.22, 0.14);
    const cheekShape = new THREE.Shape();
    const czBack = KEY_BACK_Z - 0.32;
    const czFront = KEY_FRONT_Z + 0.16;
    cheekShape.moveTo(czBack, -0.26);
    cheekShape.lineTo(czFront, -0.26);
    cheekShape.lineTo(czFront, 0.28);
    cheekShape.quadraticCurveTo(czFront - 0.08, 0.4, czFront - 0.38, 0.42);
    cheekShape.lineTo(czBack + 0.65, 0.56);
    cheekShape.quadraticCurveTo(czBack + 0.3, 0.64, czBack, 0.64);
    cheekShape.closePath();

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: cheekW,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 1,
      curveSegments: 4,
    });
    cheekGeo.translate(0, 0, -cheekW / 2);
    cheekGeo.rotateY(-Math.PI / 2);
    cheekGeo.computeVertexNormals();

    const fallboardGeo = new THREE.BoxGeometry(totalW + 0.1, 0.22, 0.16);
    const cheekOffsetX = totalW / 2 + cheekW / 2 + 0.04;
    const mergedEbonyGeo = mergeStaticGeometries([
      { geo: apronGeo, x: 0, y: -0.42, z: 0.06 },
      { geo: slipGeo, x: 0, y: 0.005, z: KEY_FRONT_Z + 0.08 },
      { geo: cheekGeo, x: -cheekOffsetX, y: 0, z: 0 },
      { geo: cheekGeo, x: cheekOffsetX, y: 0, z: 0 },
      { geo: fallboardGeo, x: 0, y: 0.31, z: KEY_BACK_Z - 0.1 },
    ]);
    apronGeo.dispose();
    slipGeo.dispose();
    cheekGeo.dispose();
    fallboardGeo.dispose();

    const ebonyBody = new THREE.Mesh(mergedEbonyGeo, ebonyMat);
    ebonyBody.name = 'PianoEbonyChassisMerged';
    this.freezeStatic(ebonyBody);
    this.group.add(ebonyBody);
    this.disposables.push(mergedEbonyGeo);

    // Merge front keyslip gold inlay + rear fallboard gold pinstripe into 1 draw call
    const frontGoldGeo = new THREE.BoxGeometry(totalW + 0.08, 0.016, 0.018);
    const backGoldGeo = new THREE.BoxGeometry(totalW + 0.08, 0.012, 0.016);
    const mergedGoldGeo = mergeStaticGeometries([
      { geo: frontGoldGeo, x: 0, y: 0.115, z: KEY_FRONT_Z + 0.145 },
      { geo: backGoldGeo, x: 0, y: 0.414, z: KEY_BACK_Z - 0.016 },
    ]);
    frontGoldGeo.dispose();
    backGoldGeo.dispose();

    const goldTrim = new THREE.Mesh(mergedGoldGeo, goldMat);
    goldTrim.name = 'PianoGoldTrimMerged';
    this.freezeStatic(goldTrim);
    this.group.add(goldTrim);
    this.disposables.push(mergedGoldGeo);

    // Embossed gold PIANOVIS nameplate centered cleanly on the fallboard face
    const plateTex = this.createNameplateTexture();
    const plateMat = new THREE.MeshBasicMaterial({
      map: plateTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false,
    });
    const plateGeo = new THREE.PlaneGeometry(0.8, 0.15);
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.345, KEY_BACK_Z - 0.015);
    this.freezeStatic(plate);
    this.group.add(plate);
    this.disposables.push(plateTex, plateMat, plateGeo);

    // 6. Deep crimson felt strip nestled right along KEY_BACK_Z
    const feltGeo = new THREE.BoxGeometry(totalW + 0.04, 0.056, 0.068);
    const felt = new THREE.Mesh(feltGeo, feltMat);
    felt.position.set(0, WHITE_KEY_TOP_Y + 0.026, KEY_BACK_Z - 0.012);
    this.freezeStatic(felt);
    this.group.add(felt);
    this.disposables.push(feltGeo);

    // 6b. Sculpted polished brass sustain damper lift bar behind the crimson felt
    this.damperBarGroup = new THREE.Group();
    this.damperBarGroup.name = 'SustainDamperBar';
    this.damperBrassMat = new THREE.MeshPhongMaterial({
      color: 0xe6be63,
      specular: 0xfff3c4,
      shininess: 130,
      emissive: 0xb47b18,
      emissiveIntensity: 0.22,
    });
    this.damperGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Merge damper rail + 9 brass lift brackets into 1 static Mesh (1 draw call instead of 2)
    const damperRailGeo = new THREE.BoxGeometry(totalW + 0.04, 0.028, 0.024);
    const bracketGeo = new THREE.BoxGeometry(0.048, 0.05, 0.028);
    const bracketCount = 9;
    const damperParts: Array<{ geo: THREE.BufferGeometry; x?: number; y?: number; z?: number }> = [
      { geo: damperRailGeo, x: 0, y: WHITE_KEY_TOP_Y + 0.046, z: KEY_BACK_Z - 0.01 },
    ];
    for (let i = 0; i < bracketCount; i++) {
      const t = i / (bracketCount - 1) - 0.5;
      damperParts.push({
        geo: bracketGeo,
        x: t * totalW * 0.94,
        y: WHITE_KEY_TOP_Y + 0.044,
        z: KEY_BACK_Z - 0.012,
      });
    }
    const mergedDamperBrassGeo = mergeStaticGeometries(damperParts);
    damperRailGeo.dispose();
    bracketGeo.dispose();

    const damperBrass = new THREE.Mesh(mergedDamperBrassGeo, this.damperBrassMat);
    this.freezeStatic(damperBrass, false);
    this.damperBarGroup.add(damperBrass);

    // Slim specular lip along the front top edge of the damper rail (hidden when pedal is up)
    const damperLipGeo = new THREE.BoxGeometry(totalW + 0.04, 0.01, 0.012);
    const damperLip = new THREE.Mesh(damperLipGeo, this.damperGlowMat);
    damperLip.position.set(0, WHITE_KEY_TOP_Y + 0.058, KEY_BACK_Z + 0.002);
    damperLip.visible = false;
    this.freezeStatic(damperLip, false);
    this.damperLipMesh = damperLip;
    this.damperBarGroup.add(damperLip);

    this.freezeStatic(this.damperBarGroup, false);
    this.group.add(this.damperBarGroup);
    this.disposables.push(
      this.damperBrassMat,
      this.damperGlowMat,
      mergedDamperBrassGeo,
      damperLipGeo,
    );

    // 7. Concert hall floor plane (vertex-shaded specular + fog on a compact 16x10 grid: 1-instruction fragment shader)
    const floorGeo = new THREE.PlaneGeometry(60, 40, 16, 10);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uBaseColor: { value: new THREE.Color(0x070a12).multiplyScalar(1.35) },
        uSpecColor: { value: new THREE.Color(0x243045) },
        uShininess: { value: 44.0 },
        uFogColor: { value: new THREE.Color(0x090c14) },
        uFogDensitySq: { value: 0.017 * 0.017 },
        uExposure: { value: 1.16 },
      },
      vertexShader: FLOOR_VERTEX_SHADER,
      fragmentShader: FLOOR_FRAGMENT_SHADER,
      depthWrite: true,
      depthTest: true,
      toneMapped: false,
    });
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.name = 'ConcertHallFloor';
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.59, -3.5);
    floor.renderOrder = 1;
    this.freezeStatic(floor);
    this.group.add(floor);
    this.disposables.push(floorGeo, this.floorMat);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    const u = this.floorMat.uniforms;
    if (theme === 'light') {
      this.ebonyMat.color.setHex(0x2a3345);
      this.ebonyMat.specular.setHex(0xa8b8d0);
      this.ebonyMat.shininess = 40;
      this.ebonyMat.emissive.setHex(0x121826);
      this.ebonyMat.emissiveIntensity = 0.30;
      this.matteInnerMat.color.setHex(0x1c2434);
      (u.uBaseColor.value as THREE.Color).setHex(0xdce2ec).multiplyScalar(1.12);
      (u.uSpecColor.value as THREE.Color).setHex(0xf8fafc);
      u.uShininess.value = 26.0;
      (u.uFogColor.value as THREE.Color).setHex(0xe6eaf2);
      u.uFogDensitySq.value = 0.013 * 0.013;
      u.uExposure.value = 1.08;
    } else {
      this.ebonyMat.color.setHex(EBONY_BODY_HEX);
      this.ebonyMat.specular.setHex(0x8899b8);
      this.ebonyMat.shininess = 46;
      this.ebonyMat.emissive.setHex(0x111726);
      this.ebonyMat.emissiveIntensity = 0.42;
      this.matteInnerMat.color.setHex(MATTE_INNER_HEX);
      (u.uBaseColor.value as THREE.Color).setHex(0x070a12).multiplyScalar(1.35);
      (u.uSpecColor.value as THREE.Color).setHex(0x243045);
      u.uShininess.value = 44.0;
      (u.uFogColor.value as THREE.Color).setHex(0x090c14);
      u.uFogDensitySq.value = 0.017 * 0.017;
      u.uExposure.value = 1.16;
    }
  }

  private buildKeys(): void {
    const whiteGeo = this.createWhiteKeyGeometry();
    const blackGeo = this.createBlackKeyGeometry();
    const stripGeo = new THREE.BoxGeometry(1, 1, 1);

    const whiteSpecs: Array<{ midi: number; spec: KeyGeometrySpec }> = [];
    const blackSpecs: Array<{ midi: number; spec: KeyGeometrySpec }> = [];

    for (let midi: number = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      const spec = getCachedKeySpec(midi);
      if (spec.isBlack) blackSpecs.push({ midi, spec });
      else whiteSpecs.push({ midi, spec });
    }

    // Per-instance emissive attributes so all 88 keys share 1 single Phong shader program
    this.whiteEmissiveAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(whiteSpecs.length * 3),
      3,
    );
    this.whiteEmissiveAttr.setUsage(THREE.DynamicDrawUsage);
    whiteGeo.setAttribute('aInstanceEmissive', this.whiteEmissiveAttr);

    this.blackEmissiveAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(blackSpecs.length * 3),
      3,
    );
    this.blackEmissiveAttr.setUsage(THREE.DynamicDrawUsage);
    blackGeo.setAttribute('aInstanceEmissive', this.blackEmissiveAttr);

    const whiteMat = this.createInstancedKeyMaterial(0x55524a, 92);
    const blackMat = this.createInstancedKeyMaterial(0x64748b, 58);

    this.whiteKeyInstanced = new THREE.InstancedMesh(whiteGeo, whiteMat, whiteSpecs.length);
    this.whiteKeyInstanced.name = 'WhiteKeysInstanced';
    this.whiteKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.whiteKeyInstanced.frustumCulled = false;
    this.whiteKeyInstanced.renderOrder = -1;

    this.blackKeyInstanced = new THREE.InstancedMesh(blackGeo, blackMat, blackSpecs.length);
    this.blackKeyInstanced.name = 'BlackKeysInstanced';
    this.blackKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.blackKeyInstanced.frustumCulled = false;
    this.blackKeyInstanced.renderOrder = -1;

    const whiteMidis = new Int16Array(whiteSpecs.length);
    const blackMidis = new Int16Array(blackSpecs.length);
    this.whiteKeyInstanced.userData = { instanceMidis: whiteMidis };
    this.blackKeyInstanced.userData = { instanceMidis: blackMidis };

    // Shared instanced front-edge highlight strips (single interleaved buffer, 0 draw calls when idle)
    this.stripInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(TOTAL_KEYS * 7),
      7,
    );
    this.stripInterleaved.setUsage(THREE.DynamicDrawUsage);
    stripGeo.setAttribute('aStripGeom', new THREE.InterleavedBufferAttribute(this.stripInterleaved, 4, 0));
    stripGeo.setAttribute('aStripColor', new THREE.InterleavedBufferAttribute(this.stripInterleaved, 3, 4));

    const stripMat = new THREE.ShaderMaterial({
      vertexShader: STRIP_VERTEX_SHADER,
      fragmentShader: STRIP_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.stripInstanced = new THREE.InstancedMesh(stripGeo, stripMat, TOTAL_KEYS);
    this.stripInstanced.name = 'KeyFrontStripsInstanced';
    this.stripInstanced.renderOrder = 2;
    this.stripInstanced.frustumCulled = false;
    this.stripInstanced.count = 0;
    this.stripInstanced.visible = false;

    // Build key entries & populate initial resting transforms/colors
    const noteLabels: string[] = [];
    const solfegeLabels: string[] = [];
    const labelMidis: number[] = [];

    let whiteIdx = 0;
    let blackIdx = 0;

    for (let midi: number = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      const spec = getCachedKeySpec(midi);
      const isBlack = spec.isBlack;
      const pivotY = isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y;
      const leverArm = isBlack
        ? BLACK_KEY_CENTER_Z + 0.24 - KEY_BACK_Z
        : KEY_FRONT_Z - 0.34 - KEY_BACK_Z;
      const baseColor = new THREE.Color(isBlack ? BLACK_KEY_BASE_HEX : WHITE_KEY_BASE_HEX);

      const instanceIndex = isBlack ? blackIdx : whiteIdx;
      let labelIndex = -1;

      if (isBlack) {
        blackMidis[blackIdx] = midi;
        this.tmpMatrix.makeTranslation(spec.x, pivotY, KEY_BACK_Z);
        this.blackKeyInstanced.setMatrixAt(blackIdx, this.tmpMatrix);
        this.blackKeyInstanced.setColorAt(blackIdx, baseColor);
        blackIdx++;
      } else {
        labelIndex = whiteIdx;
        whiteMidis[whiteIdx] = midi;
        noteLabels.push(midiToNoteName(midi));
        solfegeLabels.push(midiToSolfege(midi));
        labelMidis.push(midi);
        this.tmpMatrix.makeTranslation(spec.x, pivotY, KEY_BACK_Z);
        this.whiteKeyInstanced.setMatrixAt(whiteIdx, this.tmpMatrix);
        this.whiteKeyInstanced.setColorAt(whiteIdx, baseColor);
        whiteIdx++;
      }

      const entry: KeyEntry = {
        midi,
        spec,
        instanceIndex,
        labelIndex,
        pivotY,
        leverArm,
        baseColor,
        currentPress: 0,
        targetPress: 0,
        targetVelocity: 0.72,
        currentGlow: 0,
        targetGlow: 0,
        lastAngle: 0,
        lastColorR: baseColor.r,
        lastColorG: baseColor.g,
        lastColorB: baseColor.b,
        lastEmR: 0,
        lastEmG: 0,
        lastEmB: 0,
        activeColor: new THREE.Color(COLOR_RH),
        targetColor: new THREE.Color(COLOR_RH),
        maxDipAngle: isBlack ? BLACK_KEY_DIP_ANGLE : WHITE_KEY_DIP_ANGLE,
        lastActiveHand: null,
        lastScoreHand: null,
        wasPressed: false,
        needsReset: false,
      };
      this.keyList.push(entry);
      this.keyByMidi[midi] = entry;
    }

    this.whiteKeyInstanced.instanceMatrix.needsUpdate = true;
    this.blackKeyInstanced.instanceMatrix.needsUpdate = true;
    if (this.whiteKeyInstanced.instanceColor) {
      this.whiteKeyInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.whiteKeyInstanced.instanceColor.needsUpdate = true;
    }
    if (this.blackKeyInstanced.instanceColor) {
      this.blackKeyInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.blackKeyInstanced.instanceColor.needsUpdate = true;
    }
    // Required so Three.js raycaster tests the full keyboard volume accurately
    this.whiteKeyInstanced.computeBoundingBox();
    this.whiteKeyInstanced.computeBoundingSphere();
    this.blackKeyInstanced.computeBoundingBox();
    this.blackKeyInstanced.computeBoundingSphere();

    this.freezeStatic(this.whiteKeyInstanced);
    this.freezeStatic(this.blackKeyInstanced);
    this.freezeStatic(this.stripInstanced);
    this.group.add(this.whiteKeyInstanced, this.blackKeyInstanced, this.stripInstanced);

    this.interactiveMeshes.push(this.whiteKeyInstanced, this.blackKeyInstanced);

    // Build 2 texture atlases + 1 single merged BufferGeometry for all 52 white key labels
    this.labelNoteAtlas = this.createLabelAtlasTexture(noteLabels, labelMidis);
    this.labelSolfegeAtlas = this.createLabelAtlasTexture(solfegeLabels, labelMidis);

    const atlasW = LABEL_ATLAS_COLS * LABEL_CELL_SIZE;
    const atlasH = LABEL_ATLAS_ROWS * LABEL_CELL_SIZE;
    const padU = 0.5 / atlasW;
    const padV = 0.5 / atlasH;

    const whiteCount = whiteSpecs.length;
    const labelPositions = new Float32Array(whiteCount * 4 * 3);
    const labelUvs = new Float32Array(whiteCount * 4 * 2);
    const labelIndices = new Uint16Array(whiteCount * 6);

    for (let i = 0; i < whiteCount; i++) {
      const { spec } = whiteSpecs[i];
      const col = i % LABEL_ATLAS_COLS;
      const row = Math.floor(i / LABEL_ATLAS_COLS);
      const u0 = (col * LABEL_CELL_SIZE) / atlasW + padU;
      const u1 = ((col + 1) * LABEL_CELL_SIZE) / atlasW - padU;
      // CanvasTexture has flipY=true: row 0 is at V=1
      const v1 = 1 - (row * LABEL_CELL_SIZE) / atlasH - padV;
      const v0 = 1 - ((row + 1) * LABEL_CELL_SIZE) / atlasH + padV;

      const vi = i * 4;
      const ui = vi * 2;
      // Top-left (back-left), top-right (back-right), bottom-left (front-left), bottom-right (front-right)
      labelUvs[ui] = u0;
      labelUvs[ui + 1] = v1;
      labelUvs[ui + 2] = u1;
      labelUvs[ui + 3] = v1;
      labelUvs[ui + 4] = u0;
      labelUvs[ui + 5] = v0;
      labelUvs[ui + 6] = u1;
      labelUvs[ui + 7] = v0;

      // Resting quad positions
      this.writeLabelQuadPositions(labelPositions, i, spec.x, WHITE_KEY_TOP_Y, 0);

      const ii = i * 6;
      // Front-facing (+Y normal) CCW winding
      labelIndices[ii] = vi;
      labelIndices[ii + 1] = vi + 2;
      labelIndices[ii + 2] = vi + 1;
      labelIndices[ii + 3] = vi + 1;
      labelIndices[ii + 4] = vi + 2;
      labelIndices[ii + 5] = vi + 3;
    }

    const labelGeo = new THREE.BufferGeometry();
    this.labelPosAttr = new THREE.BufferAttribute(labelPositions, 3);
    this.labelPosAttr.setUsage(THREE.DynamicDrawUsage);
    labelGeo.setAttribute('position', this.labelPosAttr);
    labelGeo.setAttribute('uv', new THREE.BufferAttribute(labelUvs, 2));
    labelGeo.setIndex(new THREE.BufferAttribute(labelIndices, 1));

    this.labelMat = new THREE.MeshBasicMaterial({
      map: this.labelNoteAtlas,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.labelMesh = new THREE.Mesh(labelGeo, this.labelMat);
    this.labelMesh.name = 'WhiteKeyLabelsMerged';
    this.labelMesh.renderOrder = 2;
    this.labelMesh.frustumCulled = false;
    this.freezeStatic(this.labelMesh);
    this.group.add(this.labelMesh);

    this.disposables.push(
      whiteGeo,
      blackGeo,
      stripGeo,
      whiteMat,
      blackMat,
      stripMat,
      this.whiteKeyInstanced,
      this.blackKeyInstanced,
      this.stripInstanced,
      labelGeo,
      this.labelMat,
      this.labelNoteAtlas,
      this.labelSolfegeAtlas,
    );
  }

  private writeLabelQuadPositions(
    arr: Float32Array,
    labelIndex: number,
    centerX: number,
    pivotY: number,
    angle: number,
  ): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const yBack = pivotY + LABEL_LOCAL_Y * c - LABEL_LOCAL_Z_BACK * s;
    const zBack = KEY_BACK_Z + LABEL_LOCAL_Y * s + LABEL_LOCAL_Z_BACK * c;
    const yFront = pivotY + LABEL_LOCAL_Y * c - LABEL_LOCAL_Z_FRONT * s;
    const zFront = KEY_BACK_Z + LABEL_LOCAL_Y * s + LABEL_LOCAL_Z_FRONT * c;
    const xL = centerX - LABEL_HALF_W;
    const xR = centerX + LABEL_HALF_W;

    const p = labelIndex * 12;
    arr[p] = xL;
    arr[p + 1] = yBack;
    arr[p + 2] = zBack;

    arr[p + 3] = xR;
    arr[p + 4] = yBack;
    arr[p + 5] = zBack;

    arr[p + 6] = xL;
    arr[p + 7] = yFront;
    arr[p + 8] = zFront;

    arr[p + 9] = xR;
    arr[p + 10] = yFront;
    arr[p + 11] = zFront;
  }

  private buildRipplePool(): void {
    this.rippleInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(RIPPLE_POOL_SIZE * 7),
      7,
    );
    this.rippleInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.rippleGeometry.setAttribute(
      'aRippleGeom',
      new THREE.InterleavedBufferAttribute(this.rippleInterleaved, 4, 0),
    );
    this.rippleGeometry.setAttribute(
      'aRippleColor',
      new THREE.InterleavedBufferAttribute(this.rippleInterleaved, 3, 4),
    );

    const rippleMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.rippleTexture },
      },
      vertexShader: RIPPLE_VERTEX_SHADER,
      fragmentShader: RIPPLE_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    this.rippleInstanced = new THREE.InstancedMesh(
      this.rippleGeometry,
      rippleMat,
      RIPPLE_POOL_SIZE,
    );
    this.rippleInstanced.name = 'KeyHitRipplesInstanced';
    this.rippleInstanced.renderOrder = 1;
    this.rippleInstanced.frustumCulled = false;
    this.rippleInstanced.count = 0;
    this.rippleInstanced.visible = false;
    this.freezeStatic(this.rippleInstanced);
    this.group.add(this.rippleInstanced);
    this.disposables.push(rippleMat, this.rippleInstanced);

    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      this.ripplePool.push({
        active: false,
        age: 0,
        duration: 0.55,
        maxScale: 0.9,
        baseOpacity: 0.7,
        midi: 60,
        x: 0,
        z: 0,
        isBlack: false,
        color: new THREE.Color(COLOR_RH_BRIGHT),
      });
    }
  }

  private spawnRipple(
    midi: number,
    colorHex: number,
    velocity: number,
    showDynamics: boolean,
  ): void {
    const entry = this.keyByMidi[midi];
    if (!entry) return;

    // Pick first idle slot or oldest running slot without closure allocation
    let slot: RippleSlot | null = null;
    let oldest = this.ripplePool[0];
    for (let i = 0; i < this.ripplePool.length; i++) {
      const candidate = this.ripplePool[i];
      if (!candidate.active) {
        slot = candidate;
        break;
      }
      if (candidate.age > oldest.age) oldest = candidate;
    }
    if (!slot) slot = oldest;

    const v = showDynamics ? normalizeVelocity(velocity) : 0.7;
    const spec = entry.spec;
    slot.active = true;
    slot.age = 0;
    slot.midi = midi;
    slot.x = spec.x;
    slot.z = spec.isBlack ? BLACK_KEY_CENTER_Z + 0.16 : KEY_FRONT_Z - 0.34;
    slot.isBlack = spec.isBlack;
    slot.duration = 0.34 + v * 0.22;
    slot.maxScale = (spec.isBlack ? 0.32 : 0.40) + v * 0.28;
    slot.baseOpacity = 0.14 + v * 0.26;
    slot.color.setHex(colorHex);
  }

  public setLabelMode(mode: KeyLabelMode): void {
    if (this.currentLabelMode === mode) return;
    this.currentLabelMode = mode;

    if (mode === 'none') {
      this.labelMesh.visible = false;
      return;
    }
    this.labelMesh.visible = true;
    if (this.labelsNeedFullSync) {
      this.labelsNeedFullSync = false;
      const labelPosArr = this.labelPosAttr.array as Float32Array;
      for (let i = 0; i < this.keyList.length; i++) {
        const entry = this.keyList[i];
        if (!entry.spec.isBlack) {
          this.writeLabelQuadPositions(
            labelPosArr,
            entry.labelIndex,
            entry.spec.x,
            entry.pivotY,
            entry.lastAngle,
          );
        }
      }
      this.labelPosAttr.clearUpdateRanges();
      this.labelPosAttr.needsUpdate = true;
    }
    const targetTex = mode === 'solfege' ? this.labelSolfegeAtlas : this.labelNoteAtlas;
    if (this.labelMat.map !== targetTex) {
      this.labelMat.map = targetTex;
      this.labelMat.needsUpdate = true;
    }
  }

  public getInteractiveMeshes(): THREE.Object3D[] {
    return this.interactiveMeshes;
  }

  public pickMidiFromIntersection(hit: THREE.Intersection): number | null {
    const midis = hit.object?.userData?.instanceMidis as Int16Array | undefined;
    if (midis && typeof hit.instanceId === 'number') {
      const m = midis[hit.instanceId];
      return typeof m === 'number' ? m : null;
    }
    const midi = hit.object?.userData?.midi;
    return typeof midi === 'number' ? midi : null;
  }

  /**
   * O(1) analytical ray-plane key picking (raised black-key top plane first,
   * then white-key top plane), avoiding 88-key mesh raycasts on pointer events.
   */
  public hitTestRay(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
  ): { midi: number; velocity: number } | null {
    if (Math.abs(dir.y) <= 1e-6) return null;

    // 1. Check raised black-key top plane first so sharps/flats win over white keys
    const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;
    const tBlack = (blackTopY - origin.y) / dir.y;
    if (tBlack > 0) {
      const bx = origin.x + dir.x * tBlack;
      const bz = origin.z + dir.z * tBlack;
      if (
        bz >= KEY_BACK_Z - 0.02 &&
        bz <= BLACK_KEY_FRONT_Z + 0.02 &&
        bx >= KEY_MIN_X - 0.04 &&
        bx <= KEY_MAX_X + 0.04
      ) {
        const halfBlack = BLACK_KEY_WIDTH * 0.5 + 0.01;
        let bestMidi = -1;
        let bestDist = Infinity;
        for (let i = 0; i < this.keyList.length; i++) {
          const spec = this.keyList[i].spec;
          if (!spec.isBlack) continue;
          const d = Math.abs(bx - spec.x);
          if (d <= halfBlack && d < bestDist) {
            bestDist = d;
            bestMidi = spec.midi;
          }
        }
        if (bestMidi >= 0) {
          const zNorm = Math.max(0, Math.min(1, (bz - KEY_BACK_Z) / (KEY_FRONT_Z - KEY_BACK_Z)));
          return { midi: bestMidi, velocity: 0.48 + zNorm * 0.44 };
        }
      }
    }

    // 2. Check white-key top plane
    const tWhite = (WHITE_KEY_TOP_Y - origin.y) / dir.y;
    if (tWhite > 0) {
      const wx = origin.x + dir.x * tWhite;
      const wz = origin.z + dir.z * tWhite;
      if (
        wz >= KEY_BACK_Z - 0.02 &&
        wz <= KEY_FRONT_Z + 0.03 &&
        wx >= KEY_MIN_X - 0.04 &&
        wx <= KEY_MAX_X + 0.04
      ) {
        const halfPitch = WHITE_KEY_PITCH * 0.5 + 0.012;
        let bestMidi = -1;
        let bestDist = Infinity;
        for (let i = 0; i < this.keyList.length; i++) {
          const spec = this.keyList[i].spec;
          if (spec.isBlack) continue;
          const d = Math.abs(wx - spec.x);
          if (d <= halfPitch && d < bestDist) {
            bestDist = d;
            bestMidi = spec.midi;
          }
        }
        if (bestMidi >= 0) {
          const zNorm = Math.max(0, Math.min(1, (wz - KEY_BACK_Z) / (KEY_FRONT_Z - KEY_BACK_Z)));
          return { midi: bestMidi, velocity: 0.48 + zNorm * 0.44 };
        }
      }
    }

    return null;
  }

  /** Returns the current downward vertical dip (world units) at the front playing edge of a key. */
  public getKeyDipOffset(midi: number): number {
    return midi >= 0 && midi < 128 ? this.keyDipCache[midi] : 0;
  }

  /** Returns the exact 3D strike position for hands/effects on a given key (accounting for live dip). */
  public getKeyStrikePoint(midi: number, target: THREE.Vector3): THREE.Vector3 {
    const entry = midi >= 0 && midi < 128 ? this.keyByMidi[midi] : null;
    const spec = entry?.spec ?? getCachedKeySpec(midi);
    const dip = midi >= 0 && midi < 128 ? this.keyDipCache[midi] : 0;
    const z = spec.isBlack ? BLACK_KEY_CENTER_Z + 0.24 : KEY_FRONT_Z - 0.34;
    const y =
      (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - dip;
    return target.set(spec.x, y, z);
  }

  /** Zero-overhead read-only probe invoked only by `window.__PIANOVIS_AUDIT__()`. */
  public getAuditLitScoreKeys(): Array<{ midi: number; hand: Hand }> {
    const out: Array<{ midi: number; hand: Hand }> = [];
    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      if (entry.lastScoreHand !== null) {
        out.push({ midi: entry.midi, hand: entry.lastScoreHand });
      }
    }
    return out;
  }

  private applyFilteredScoreNote(
    note: NoteEvent,
    settings: VisualizerSettings,
    effectiveHand: Hand,
  ): void {
    const entry = note.midi >= 0 && note.midi < 128 ? this.keyByMidi[note.midi] : null;
    if (!entry) return;
    const v = settings.showDynamics ? normalizeVelocity(note.velocity) : 0.72;
    const pressV = settings.showDynamics ? v : 0.78;
    const pressStrength = 0.68 + pressV * 0.32;
    if (pressStrength > entry.targetPress) {
      entry.targetPress = pressStrength;
      entry.targetVelocity = v;
      entry.targetGlow = 0.45 + pressV * 0.75;
      entry.lastActiveHand = effectiveHand;
      entry.lastScoreHand = effectiveHand;
      if (entry.spec.isBlack) {
        entry.targetColor
          .copy(effectiveHand === 'right' ? this.rhColor : this.lhColor)
          .lerp(effectiveHand === 'right' ? this.rhBright : this.lhBright, pressV * 0.42);
      } else {
        // Deeper saturated yellow/amber (RH) and cobalt-sky blue (LH) on bright ivory white keys
        entry.targetColor
          .copy(effectiveHand === 'right' ? this.whiteRhColor : this.whiteLhColor)
          .lerp(
            effectiveHand === 'right' ? this.whiteRhActive : this.whiteLhActive,
            pressV * 0.45,
          );
      }
      if (!entry.wasPressed) {
        this.spawnRipple(
          note.midi,
          effectiveHand === 'right' ? COLOR_RH_BRIGHT : COLOR_LH_BRIGHT,
          pressV,
          settings.showDynamics,
        );
      }
    }
  }

  public update(
    dt: number,
    activeNotes: NoteEvent[],
    manualActiveNotes: number[],
    pedalActive: boolean,
    settings: VisualizerSettings,
    preResolved?: { left: readonly NoteEvent[]; right: readonly NoteEvent[] },
  ): boolean {
    this.setLabelMode(settings.keyLabelMode);

    // Reset targets (flat array)
    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      entry.targetPress = 0;
      entry.targetGlow = 0;
      entry.lastActiveHand = null;
      entry.lastScoreHand = null;
    }

    // Apply physically resolved two-hand notes (matches TranslucentHands3D & WaterfallNotes3D 1:1)
    let leftNotes: readonly NoteEvent[];
    let rightNotes: readonly NoteEvent[];
    if (preResolved) {
      leftNotes = preResolved.left;
      rightNotes = preResolved.right;
    } else {
      resolvePhysicalTwoHandNotes(activeNotes, this.filteredLeftNotes, this.filteredRightNotes);
      leftNotes = this.filteredLeftNotes;
      rightNotes = this.filteredRightNotes;
    }
    for (let i = 0; i < leftNotes.length; i++) {
      this.applyFilteredScoreNote(leftNotes[i], settings, 'left');
    }
    for (let i = 0; i < rightNotes.length; i++) {
      this.applyFilteredScoreNote(rightNotes[i], settings, 'right');
    }

    // Apply manual user free-play notes
    for (let i = 0; i < manualActiveNotes.length; i++) {
      const midi = manualActiveNotes[i];
      const entry = midi >= 0 && midi < 128 ? this.keyByMidi[midi] : null;
      if (!entry) continue;
      entry.targetPress = 0.96;
      entry.targetVelocity = 0.85;
      entry.targetGlow = 0.95;
      entry.lastActiveHand = 'user';
      if (entry.spec.isBlack) {
        entry.targetColor.copy(this.userColor).lerp(this.userBright, 0.32);
      } else {
        entry.targetColor.copy(this.whiteUserColor).lerp(this.whiteUserActive, 0.35);
      }
      if (!entry.wasPressed) {
        this.spawnRipple(midi, COLOR_USER_BRIGHT, 0.85, true);
      }
    }

    // Precompute neutral smoothing rates once; per-key velocity scales attack/release when showDynamics is enabled
    const neutralAttackRate = 1 - Math.exp(-dt / 0.012);
    const neutralReleaseRate = 1 - Math.exp(-dt / 0.028);
    const colorRate = 1 - Math.exp(-dt / 0.04);
    const showDynamics = settings.showDynamics;
    const showPedal = settings.showPedal;
    const labelsVisible = this.labelMesh.visible;

    const whiteEmArr = this.whiteEmissiveAttr.array as Float32Array;
    const blackEmArr = this.blackEmissiveAttr.array as Float32Array;
    const labelPosArr = this.labelPosAttr.array as Float32Array;
    const stripArr = this.stripInterleaved.array as Float32Array;

    let whiteMatMin = 1000;
    let whiteMatMax = -1;
    let whiteColorMin = 1000;
    let whiteColorMax = -1;
    let whiteEmMin = 1000;
    let whiteEmMax = -1;
    let blackMatMin = 1000;
    let blackMatMax = -1;
    let blackColorMin = 1000;
    let blackColorMax = -1;
    let blackEmMin = 1000;
    let blackEmMax = -1;
    let labelMin = 1000;
    let labelMax = -1;
    let stripsDirty = false;
    let activeStripCount = 0;
    let isAnimating = false;

    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      const isTargetActive = entry.targetPress > 0;

      // Skip completely idle keys (zero math, zero buffer writes)
      if (
        !isTargetActive &&
        entry.currentPress === 0 &&
        entry.currentGlow === 0 &&
        !entry.needsReset
      ) {
        continue;
      }

      const prevPress = entry.currentPress;
      const isPressing = entry.targetPress > entry.currentPress;
      let rate: number;
      if (showDynamics) {
        const d = mapDynamicIntensity(entry.targetVelocity);
        const tau = isPressing ? 0.034 - 0.026 * d : 0.034 - 0.012 * d;
        rate = 1 - Math.exp(-dt / tau);
      } else {
        rate = isPressing ? neutralAttackRate : neutralReleaseRate;
      }
      entry.currentPress += (entry.targetPress - entry.currentPress) * rate;
      if (Math.abs(entry.targetPress - entry.currentPress) <= 0.001) {
        entry.currentPress = entry.targetPress;
      } else {
        isAnimating = true;
      }

      entry.currentGlow += (entry.targetGlow - entry.currentGlow) * rate;
      if (Math.abs(entry.targetGlow - entry.currentGlow) <= 0.001) {
        entry.currentGlow = entry.targetGlow;
      } else {
        isAnimating = true;
      }

      entry.activeColor.lerp(entry.targetColor, colorRate);
      if (
        Math.abs(entry.targetColor.r - entry.activeColor.r) <= 0.004 &&
        Math.abs(entry.targetColor.g - entry.activeColor.g) <= 0.004 &&
        Math.abs(entry.targetColor.b - entry.activeColor.b) <= 0.004
      ) {
        entry.activeColor.copy(entry.targetColor);
      } else if (isTargetActive || entry.currentPress > 0 || entry.currentGlow > 0) {
        isAnimating = true;
      }
      entry.wasPressed = isTargetActive;

      const snappedToRest =
        !isTargetActive && entry.currentPress === 0 && entry.currentGlow === 0 && entry.needsReset;
      const angle = entry.currentPress * entry.maxDipAngle;
      const angleChanged =
        Math.abs(angle - entry.lastAngle) > 1e-5 || (snappedToRest && entry.lastAngle !== 0);
      const isBlack = entry.spec.isBlack;
      const idx = entry.instanceIndex;

      if (angleChanged) {
        entry.lastAngle = angle;
        const dip = Math.sin(angle) * entry.leverArm;
        this.keyDipCache[entry.midi] = dip;

        this.tmpMatrix.makeRotationX(angle);
        this.tmpMatrix.setPosition(entry.spec.x, entry.pivotY, KEY_BACK_Z);
        if (isBlack) {
          this.blackKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
          if (idx < blackMatMin) blackMatMin = idx;
          if (idx > blackMatMax) blackMatMax = idx;
        } else {
          this.whiteKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
          if (idx < whiteMatMin) whiteMatMin = idx;
          if (idx > whiteMatMax) whiteMatMax = idx;
          if (labelsVisible) {
            this.writeLabelQuadPositions(
              labelPosArr,
              entry.labelIndex,
              entry.spec.x,
              entry.pivotY,
              angle,
            );
            if (entry.labelIndex < labelMin) labelMin = entry.labelIndex;
            if (entry.labelIndex > labelMax) labelMax = entry.labelIndex;
          } else {
            this.labelsNeedFullSync = true;
          }
        }
        stripsDirty = true;
      }

      // Key tint & emissive glow strictly reflect physical finger press (no lingering sustain glow)
      // White keys use high diffuse saturation + restrained emissive so ACES Filmic preserves rich hue
      const glow = entry.currentGlow;
      const tintAmt = isBlack
        ? Math.min(0.7, glow * 0.64)
        : Math.min(0.92, Math.max(entry.currentPress * 0.88, glow * 0.86));

      this.tmpColor.copy(entry.baseColor).lerp(entry.activeColor, tintAmt);
      const colorChanged =
        (snappedToRest &&
          (entry.lastColorR !== this.tmpColor.r ||
            entry.lastColorG !== this.tmpColor.g ||
            entry.lastColorB !== this.tmpColor.b)) ||
        Math.abs(this.tmpColor.r - entry.lastColorR) > 2e-4 ||
        Math.abs(this.tmpColor.g - entry.lastColorG) > 2e-4 ||
        Math.abs(this.tmpColor.b - entry.lastColorB) > 2e-4;

      let er = 0;
      let eg = 0;
      let eb = 0;
      if (glow > 0.005) {
        const emIntensity = isBlack ? glow * 0.72 : glow * 0.08;
        er = entry.activeColor.r * emIntensity;
        eg = entry.activeColor.g * emIntensity;
        eb = entry.activeColor.b * emIntensity;
      }
      const emChanged =
        (snappedToRest && (entry.lastEmR !== 0 || entry.lastEmG !== 0 || entry.lastEmB !== 0)) ||
        Math.abs(er - entry.lastEmR) > 2e-4 ||
        Math.abs(eg - entry.lastEmG) > 2e-4 ||
        Math.abs(eb - entry.lastEmB) > 2e-4;

      if (colorChanged) {
        entry.lastColorR = this.tmpColor.r;
        entry.lastColorG = this.tmpColor.g;
        entry.lastColorB = this.tmpColor.b;
        stripsDirty = true;
        if (isBlack) {
          this.blackKeyInstanced.setColorAt(idx, this.tmpColor);
          if (idx < blackColorMin) blackColorMin = idx;
          if (idx > blackColorMax) blackColorMax = idx;
        } else {
          this.whiteKeyInstanced.setColorAt(idx, this.tmpColor);
          if (idx < whiteColorMin) whiteColorMin = idx;
          if (idx > whiteColorMax) whiteColorMax = idx;
        }
      }

      if (emChanged) {
        entry.lastEmR = er;
        entry.lastEmG = eg;
        entry.lastEmB = eb;
        const emOffset = idx * 3;
        if (isBlack) {
          blackEmArr[emOffset] = er;
          blackEmArr[emOffset + 1] = eg;
          blackEmArr[emOffset + 2] = eb;
          if (idx < blackEmMin) blackEmMin = idx;
          if (idx > blackEmMax) blackEmMax = idx;
        } else {
          whiteEmArr[emOffset] = er;
          whiteEmArr[emOffset + 1] = eg;
          whiteEmArr[emOffset + 2] = eb;
          if (idx < whiteEmMin) whiteEmMin = idx;
          if (idx > whiteEmMax) whiteEmMax = idx;
        }
      }

      // Pack active luminous front-edge strip into single interleaved buffer (cull near-zero strips)
      if (entry.currentPress > 0.015) {
        if (Math.abs(entry.currentPress - prevPress) > 1e-4) {
          stripsDirty = true;
        }
        const stripAlpha = Math.min(
          0.95,
          entry.currentPress * (isBlack ? 0.88 : 0.94),
        );
        const sOff = activeStripCount * 7;
        stripArr[sOff] = entry.spec.x;
        stripArr[sOff + 1] = entry.pivotY;
        stripArr[sOff + 2] = angle;
        stripArr[sOff + 3] = isBlack ? 1 : 0;
        stripArr[sOff + 4] = entry.activeColor.r * stripAlpha;
        stripArr[sOff + 5] = entry.activeColor.g * stripAlpha;
        stripArr[sOff + 6] = entry.activeColor.b * stripAlpha;
        activeStripCount++;
      }

      // Mark whether we still need one final resting flush once fully settled
      entry.needsReset =
        isTargetActive || entry.currentPress > 0 || entry.currentGlow > 0;
      if (!isTargetActive && entry.needsReset) {
        isAnimating = true;
      }
    }

    flushAttributeRange(this.whiteKeyInstanced.instanceMatrix, whiteMatMin, whiteMatMax, 16);
    if (this.whiteKeyInstanced.instanceColor) {
      flushAttributeRange(this.whiteKeyInstanced.instanceColor, whiteColorMin, whiteColorMax, 3);
    }
    flushAttributeRange(this.whiteEmissiveAttr, whiteEmMin, whiteEmMax, 3);

    flushAttributeRange(this.blackKeyInstanced.instanceMatrix, blackMatMin, blackMatMax, 16);
    if (this.blackKeyInstanced.instanceColor) {
      flushAttributeRange(this.blackKeyInstanced.instanceColor, blackColorMin, blackColorMax, 3);
    }
    flushAttributeRange(this.blackEmissiveAttr, blackEmMin, blackEmMax, 3);

    flushAttributeRange(this.labelPosAttr, labelMin, labelMax, 12);

    if (activeStripCount !== this.prevStripCount || (activeStripCount > 0 && stripsDirty)) {
      this.stripInstanced.count = activeStripCount;
      this.stripInstanced.visible = activeStripCount > 0;
      if (activeStripCount > 0) {
        flushAttributeRange(this.stripInterleaved, 0, activeStripCount - 1, 7);
      }
      this.prevStripCount = activeStripCount;
    }

    // Update instanced ripple pool (single interleaved buffer, zero allocations, 0 draw calls when idle)
    let activeRippleCount = 0;
    const rippleArr = this.rippleInterleaved.array as Float32Array;
    for (let i = 0; i < this.ripplePool.length; i++) {
      const slot = this.ripplePool[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        continue;
      }
      const p = slot.age / slot.duration;
      const alpha = slot.baseOpacity * Math.pow(1 - p, 1.8);
      if (alpha < 0.015) {
        slot.active = false;
        continue;
      }
      const eased = 1 - Math.pow(1 - p, 2.4);
      const scale = 0.12 + eased * slot.maxScale;
      const dip = this.keyDipCache[slot.midi];
      const baseY =
        (slot.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) -
        dip +
        0.015;

      const rOff = activeRippleCount * 7;
      rippleArr[rOff] = slot.x;
      rippleArr[rOff + 1] = baseY;
      rippleArr[rOff + 2] = slot.z;
      rippleArr[rOff + 3] = scale;
      rippleArr[rOff + 4] = slot.color.r * alpha;
      rippleArr[rOff + 5] = slot.color.g * alpha;
      rippleArr[rOff + 6] = slot.color.b * alpha;
      activeRippleCount++;
    }

    if (activeRippleCount > 0 || this.prevRippleCount > 0) {
      this.rippleInstanced.count = activeRippleCount;
      this.rippleInstanced.visible = activeRippleCount > 0;
      if (activeRippleCount > 0) {
        flushAttributeRange(this.rippleInterleaved, 0, activeRippleCount - 1, 7);
        isAnimating = true;
      }
      this.prevRippleCount = activeRippleCount;
    }

    // Rear brass sustain damper bar lift (update only when changed)
    const pedalShown = showPedal && pedalActive;
    if (showPedal !== this.lastShowPedal) {
      this.lastShowPedal = showPedal;
      this.damperBarGroup.visible = showPedal;
    }
    const targetLift = pedalShown ? 1 : 0;
    const liftTau = targetLift > this.damperLift ? 0.042 : 0.075;
    this.damperLift += (targetLift - this.damperLift) * (1 - Math.exp(-dt / liftTau));
    if (Math.abs(targetLift - this.damperLift) <= 0.001) {
      this.damperLift = targetLift;
    } else {
      isAnimating = true;
    }
    if (Math.abs(this.damperLift - this.lastFlushedDamperLift) > 1e-4) {
      this.lastFlushedDamperLift = this.damperLift;
      this.damperBarGroup.position.y = this.damperLift * 0.045;
      this.damperBarGroup.updateMatrix();
      this.damperBrassMat.emissiveIntensity = 0.22 + this.damperLift * 0.68;
      this.damperGlowMat.opacity = this.damperLift * 0.85;
      this.damperLipMesh.visible = this.damperLift > 0.002;
    }

    return isAnimating;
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
    this.disposables = [];
    this.whiteKeyInstanced.userData = {};
    this.blackKeyInstanced.userData = {};
    this.ripplePool.length = 0;
    this.filteredLeftNotes.length = 0;
    this.filteredRightNotes.length = 0;
    this.keyList.length = 0;
    this.keyByMidi.fill(null);
    this.interactiveMeshes.length = 0;
    this.damperBarGroup.clear();
    this.group.clear();
  }
}
