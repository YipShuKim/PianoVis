import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

export function configureAlphaPreservingAdditive(mat: THREE.Material): void {
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.SrcAlphaFactor;
  mat.blendDst = THREE.OneFactor;
  mat.blendEquationAlpha = THREE.AddEquation;
  mat.blendSrcAlpha = THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.OneFactor;
}

function cullHiddenFacesAndIndex(
  source: THREE.BufferGeometry,
  cullBottom: boolean,
  cullBack: boolean,
): THREE.BufferGeometry {
  const nonIdx = source.index ? source.toNonIndexed() : source.clone();
  const posAttr = nonIdx.attributes.position as THREE.BufferAttribute;
  const normAttr = nonIdx.attributes.normal as THREE.BufferAttribute | undefined;
  const vertCount = posAttr.count;
  const keptPos: number[] = [];
  const keptNorm: number[] = [];

  for (let i = 0; i < vertCount; i += 3) {
    const ax = posAttr.getX(i);
    const ay = posAttr.getY(i);
    const az = posAttr.getZ(i);
    const bx = posAttr.getX(i + 1);
    const by = posAttr.getY(i + 1);
    const bz = posAttr.getZ(i + 1);
    const cx = posAttr.getX(i + 2);
    const cy = posAttr.getY(i + 2);
    const cz = posAttr.getZ(i + 2);

    // Geometric face normal
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-10) continue;
    const iny = ny / len;
    const inz = nz / len;

    if (cullBottom && iny < -0.88) continue;
    if (cullBack && inz < -0.88) continue;

    keptPos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    if (normAttr) {
      keptNorm.push(
        normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i),
        normAttr.getX(i + 1), normAttr.getY(i + 1), normAttr.getZ(i + 1),
        normAttr.getX(i + 2), normAttr.getY(i + 2), normAttr.getZ(i + 2),
      );
    }
  }

  nonIdx.dispose();
  const filtered = new THREE.BufferGeometry();
  filtered.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
  if (normAttr) {
    filtered.setAttribute('normal', new THREE.Float32BufferAttribute(keptNorm, 3));
  } else {
    filtered.computeVertexNormals();
  }
  const indexed = mergeVertices(filtered, 1e-4);
  filtered.dispose();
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
  return merged;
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
const EBONY_BODY_HEX = 0x252e40;
const MATTE_INNER_HEX = 0x161d2b;
const CRIMSON_FELT_HEX = 0x8f1824;
const GOLD_TRIM_HEX = 0xe5c168;

// Concert grand proportions (1 unit ≈ 9.74 cm, keytop y = +0.22, belly bottom y = -0.64)
const FLOOR_Y = -6.80;
const LYRE_Z = -0.78;
const PEDAL_PIVOT_Y = -6.02;
const PEDAL_PIVOT_Z = -0.48;
const PEDAL_X: readonly [number, number, number] = [-0.76, 0, 0.76];
const SUSTAIN_PEDAL_REST_ANGLE = -0.04;
const SUSTAIN_PEDAL_PRESS_ANGLE = 0.20;
const SUSTAIN_ROD_BASE_Y = -3.26;
const SUSTAIN_ROD_LIFT = 0.16;
const PEDAL_TIP_LENGTH = 1.08;
const SUSTAIN_PEDAL_BASE_EMISSIVE = 0.18;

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
  uniform float uExposure;

  varying vec3 vColor;

  vec3 rrtAndOdtFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }

  vec3 acesFilmic(vec3 color) {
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
    color = rrtAndOdtFit(color);
    color = ACESOutputMat * color;
    return clamp(color, 0.0, 1.0);
  }

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec4 mvPos = viewMatrix * worldPos;

    vec3 viewDir = normalize(cameraPosition - worldPos.xyz);
    // Analytical flat-plane (N = (0, 1, 0)) concert-hall key + rim specular sheen
    const vec3 keyDir = vec3(0.0, 0.8131, 0.5821);
    vec3 halfKey = normalize(keyDir + viewDir);
    float spec = pow(max(halfKey.y, 0.0001), uShininess) * 0.45;
    vec3 col = uBaseColor + uSpecColor * spec;
    col = acesFilmic(col);
    vColor = mix(col * 12.92, pow(col, vec3(0.41666)) * 1.055 - 0.055, step(vec3(0.0031308), col));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FLOOR_FRAGMENT_SHADER = /* glsl */ `
  /* colorspace-passthrough: srgb */
  varying vec3 vColor;

  void main() {
    gl_FragColor = vec4(vColor, 1.0);
  }
`;

const KEY_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aInstanceEmissive;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  flat varying vec3 vDiffuseColor;
  flat varying vec3 vEmissive;

  void main() {
    vec3 instColor = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      instColor = instanceColor;
    #endif
    vDiffuseColor = instColor;
    vEmissive = aInstanceEmissive;

    vec4 localPos = vec4(position, 1.0);
    vec3 localNormal = normal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNormal = mat3(instanceMatrix) * localNormal;
    #endif
    vec4 worldPos = modelMatrix * localPos;
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const KEY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uHemiSkyColor;
  uniform vec3 uHemiGroundColor;
  uniform float uHemiIntensity;
  uniform vec3 uKeyColor;
  uniform float uKeyIntensity;
  uniform vec3 uRimColor;
  uniform float uRimIntensity;
  uniform vec3 uSpecularColor;
  uniform float uShininess;
  uniform float uIsBlack;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  flat varying vec3 vDiffuseColor;
  flat varying vec3 vEmissive;

  void main() {
    const float RECIPROCAL_PI = 0.318309886;
    const vec3 KEY_DIR = vec3(0.0, 0.8131, 0.5821);
    const vec3 RIM_DIR = vec3(0.0, 0.3193, -0.9476);

    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Analytical hemisphere + key + rim concert-hall irradiance (matches PianoSceneManager rig)
    float hemiW = 0.5 * n.y + 0.5;
    vec3 totalDiffuse = vDiffuseColor * mix(uHemiGroundColor, uHemiSkyColor, hemiW) * (uHemiIntensity * RECIPROCAL_PI);

    float keyDotNL = max(dot(n, KEY_DIR), 0.0);
    float rimDotNL = max(dot(n, RIM_DIR), 0.0);
    totalDiffuse += vDiffuseColor * (uKeyColor * (uKeyIntensity * keyDotNL * RECIPROCAL_PI) + uRimColor * (uRimIntensity * rimDotNL * RECIPROCAL_PI));

    // Normalized Blinn-Phong specular with fast squaring chain (white ~96, black ~64)
    float specNorm = 0.25 * RECIPROCAL_PI * (uShininess * 0.5 + 1.0);
    vec3 halfKey = normalize(KEY_DIR + viewDir);
    float nhK = max(dot(n, halfKey), 0.0);
    float nhK2 = nhK * nhK;
    float nhK4 = nhK2 * nhK2;
    float nhK8 = nhK4 * nhK4;
    float nhK16 = nhK8 * nhK8;
    float nhK32 = nhK16 * nhK16;
    float nhK64 = nhK32 * nhK32;
    float specPowKey = mix(nhK64 * nhK32, nhK64, uIsBlack);
    float dotVHK = clamp(dot(viewDir, halfKey), 0.0, 1.0);
    float omK = 1.0 - dotVHK;
    float omK2 = omK * omK;
    vec3 fKey = uSpecularColor + (1.0 - uSpecularColor) * (omK2 * omK2 * omK);

    vec3 halfRim = normalize(RIM_DIR + viewDir);
    float nhR = max(dot(n, halfRim), 0.0);
    float nhR2 = nhR * nhR;
    float nhR4 = nhR2 * nhR2;
    float nhR8 = nhR4 * nhR4;
    float nhR16 = nhR8 * nhR8;
    float nhR32 = nhR16 * nhR16;
    float nhR64 = nhR32 * nhR32;
    float specPowRim = mix(nhR64 * nhR32, nhR64, uIsBlack);
    float dotVHR = clamp(dot(viewDir, halfRim), 0.0, 1.0);
    float omR = 1.0 - dotVHR;
    float omR2 = omR * omR;
    vec3 fRim = uSpecularColor + (1.0 - uSpecularColor) * (omR2 * omR2 * omR);

    vec3 totalSpec =
      fKey * (uKeyColor * (uKeyIntensity * keyDotNL * specNorm * specPowKey)) +
      fRim * (uRimColor * (uRimIntensity * rimDotNL * specNorm * specPowRim));

    vec3 col = totalDiffuse + totalSpec + vEmissive;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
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
  private whiteKeyMat!: THREE.ShaderMaterial;
  private blackKeyMat!: THREE.ShaderMaterial;
  private whiteEmissiveAttr!: THREE.InstancedBufferAttribute;
  private blackEmissiveAttr!: THREE.InstancedBufferAttribute;

  // Partial-region settled-frame dynamic meshes (draw only active keys + depth-only black mask)
  private readonly staticBodyObjects: THREE.Object3D[] = [];
  private dynWhiteKeyInstanced!: THREE.InstancedMesh;
  private dynBlackKeyInstanced!: THREE.InstancedMesh;
  private dynWhiteEmissiveAttr!: THREE.InstancedBufferAttribute;
  private dynBlackEmissiveAttr!: THREE.InstancedBufferAttribute;
  private depthBlackKeyInstanced!: THREE.InstancedMesh;
  private depthBlackMat!: THREE.MeshBasicMaterial;
  private dynLabelMesh!: THREE.Mesh;
  private dynLabelPosAttr!: THREE.BufferAttribute;
  private dynLabelUvAttr!: THREE.BufferAttribute;
  private partialDynamicMode = false;
  private staticCaptureActive = false;
  private labelUvsData!: Float32Array;
  private readonly labelQuadIndices = new Uint16Array(52 * 6);
  private damperBarBaseVisible = true;
  private stashedDamperY = 0;
  private stashedDamperLipVisible = false;
  private stashedStripVisible = false;
  private stashedRippleVisible = false;
  private stashedLabelVisible = true;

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
  private sustainPedalPivot!: THREE.Group;
  private sustainRodMesh!: THREE.Mesh;
  private sustainPedalMat!: THREE.MeshPhongMaterial;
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

  /** Creates a lightweight analytical concert-hall instanced key shader with per-instance emissive glow. */
  private createInstancedKeyMaterial(
    specularHex: number,
    shininess: number,
    isBlack: boolean,
  ): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uHemiSkyColor: { value: new THREE.Color(0xeef5ff) },
        uHemiGroundColor: { value: new THREE.Color(0x7a7f90) },
        uHemiIntensity: { value: 1.62 },
        uKeyColor: { value: new THREE.Color(0xfff4e0) },
        uKeyIntensity: { value: 2.45 },
        uRimColor: { value: new THREE.Color(0xc8dcff) },
        uRimIntensity: { value: 0.45 },
        uSpecularColor: { value: new THREE.Color(specularHex) },
        uShininess: { value: shininess },
        uIsBlack: { value: isBlack ? 1.0 : 0.0 },
      },
      vertexShader: KEY_VERTEX_SHADER,
      fragmentShader: KEY_FRAGMENT_SHADER,
      depthWrite: true,
      depthTest: true,
    });
  }

  private createRippleTexture(): THREE.CanvasTexture {
    const size = 128;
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
      ctx.save();
      ctx.scale(0.5, 0.5);
      const grad = ctx.createLinearGradient(240, 0, 784, 0);
      grad.addColorStop(0, '#9e7c32');
      grad.addColorStop(0.5, '#ebd08a');
      grad.addColorStop(1, '#9e7c32');
      ctx.fillStyle = grad;
      ctx.font = '600 88px "HarmonyOS Sans SC", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '20px';
      ctx.fillText('PIANOVIS', 512, 100);
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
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
      ctx.save();
      const cellScale = LABEL_CELL_SIZE / 256;
      ctx.scale(cellScale, cellScale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < labels.length; i++) {
        const text = labels[i];
        const isMiddleC = midis[i] === 60;
        const col = i % LABEL_ATLAS_COLS;
        const row = Math.floor(i / LABEL_ATLAS_COLS);
        const ox = col * 256;
        const oy = row * 256;

        ctx.globalAlpha = isMiddleC ? 1.0 : 0.94;

        // Subtle golden dot on Middle C
        if (isMiddleC) {
          ctx.beginPath();
          ctx.arc(ox + 128, oy + 60, 20, 0, Math.PI * 2);
          ctx.fillStyle = '#c89732';
          ctx.fill();
        }

        ctx.font = text.length > 2
          ? '800 84px Inter, -apple-system, sans-serif'
          : '800 100px Inter, -apple-system, sans-serif';
        ctx.fillStyle = isMiddleC ? '#6e4506' : '#141822';
        ctx.fillText(text, ox + 128, oy + (isMiddleC ? 164 : 140));
      }
      ctx.globalAlpha = 1.0;
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapNearestFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(2, this.maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  }

  private createWhiteKeyGeometry(): THREE.BufferGeometry {
    // Clean low-poly chamfered white key (12 tris vs 48 from ExtrudeGeometry):
    // eliminates sub-pixel side/bottom/back bevel slivers that break Intel Xe MSAA MCS
    // while keeping exact outer bounds, crisp front lip catchlight, and full 360° silhouette.
    const hw = WHITE_KEY_WIDTH * 0.5;
    const d = WHITE_KEY_DEPTH;
    const h = WHITE_KEY_HEIGHT;
    const ch = 0.014; // subtle 45° front-top chamfer catching overhead concert key light

    const pos: number[] = [];
    const norm: number[] = [];
    const pushQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number,
      nx: number, ny: number, nz: number,
    ) => {
      pos.push(
        ax, ay, az, bx, by, bz, cx, cy, cz,
        ax, ay, az, cx, cy, cz, dx, dy, dz,
      );
      norm.push(
        nx, ny, nz, nx, ny, nz, nx, ny, nz,
        nx, ny, nz, nx, ny, nz, nx, ny, nz,
      );
    };

    // Top face (+Y)
    pushQuad(-hw, 0, 0, -hw, 0, d - ch, hw, 0, d - ch, hw, 0, 0, 0, 1, 0);
    // Front-top chamfer (+Y/+Z)
    pushQuad(-hw, 0, d - ch, -hw, -ch, d, hw, -ch, d, hw, 0, d - ch, 0, 0.7071068, 0.7071068);
    // Front face (+Z)
    pushQuad(-hw, -ch, d, -hw, -h, d, hw, -h, d, hw, -ch, d, 0, 0, 1);
    // Left vertical face (-X)
    pushQuad(-hw, 0, 0, -hw, -h, 0, -hw, -h, d, -hw, -ch, d, -1, 0, 0);
    // Upper-left chamfer corner fill (-X)
    pos.push(-hw, 0, 0, -hw, -ch, d, -hw, 0, d - ch);
    norm.push(-1, 0, 0, -1, 0, 0, -1, 0, 0);
    // Right vertical face (+X)
    pushQuad(hw, -ch, d, hw, -h, d, hw, -h, 0, hw, 0, 0, 1, 0, 0);
    // Upper-right chamfer corner fill (+X)
    pos.push(hw, 0, d - ch, hw, -ch, d, hw, 0, 0);
    norm.push(1, 0, 0, 1, 0, 0, 1, 0, 0);
    // Back face (-Z) & bottom face (-Y) so white keys stay watertight from rear & low angles
    pushQuad(hw, 0, 0, hw, -h, 0, -hw, -h, 0, -hw, 0, 0, 0, 0, -1);
    pushQuad(-hw, -h, d, -hw, -h, 0, hw, -h, 0, hw, -h, d, 0, -1, 0);

    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    raw.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    const indexed = mergeVertices(raw, 1e-4);
    raw.dispose();
    return indexed;
  }

  private createBlackKeyGeometry(): THREE.BufferGeometry {
    // Clean Steinway tapered low-poly black key (12 tris vs 40 from ExtrudeGeometry):
    // preserves exact upward taper (11%), front slope (0.13), and upper catchlight bevel
    // without buried bottom/back/side slivers.
    const hw = BLACK_KEY_WIDTH * 0.5;
    const tw = hw * 0.89; // Steinway top-face taper
    const d = BLACK_KEY_DEPTH;
    const h = BLACK_KEY_HEIGHT + 0.04; // extend slightly below resting white key top so no gap on press
    const frontSlope = 0.13;
    // Matches original Steinway quadratic bevel shoulder (q0->q1: dy=-0.04095, dz=+0.05925, ~34.6° normal)
    // so the upper-front black-key bevel catches the exact bright overhead silver specular highlight.
    const midY = -0.04095;
    const midZ = d - frontSlope * 0.5442;
    const midW = hw * (1.0 - ((midY + h) / h) * 0.11);

    const pos: number[] = [];
    const norm: number[] = [];
    const pushQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number,
    ) => {
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      pos.push(
        ax, ay, az, bx, by, bz, cx, cy, cz,
        ax, ay, az, cx, cy, cz, dx, dy, dz,
      );
      norm.push(
        nx, ny, nz, nx, ny, nz, nx, ny, nz,
        nx, ny, nz, nx, ny, nz, nx, ny, nz,
      );
    };

    // Top face (+Y)
    pushQuad(-tw, 0, 0, -tw, 0, d - frontSlope, tw, 0, d - frontSlope, tw, 0, 0);
    // Upper-front catchlight chamfer
    pushQuad(-tw, 0, d - frontSlope, -midW, midY, midZ, midW, midY, midZ, tw, 0, d - frontSlope);
    // Sloped front face
    pushQuad(-midW, midY, midZ, -hw, -h, d, hw, -h, d, midW, midY, midZ);
    // Left tapered side (-X)
    pushQuad(-tw, 0, 0, -hw, -h, 0, -hw, -h, d, -midW, midY, midZ);
    // Upper-left triangle fill (-X)
    {
      const ux = -midW - -tw, uy = midY - 0, uz = midZ - 0;
      const vx = -tw - -tw, vy = 0 - 0, vz = (d - frontSlope) - 0;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      pos.push(-tw, 0, 0, -midW, midY, midZ, -tw, 0, d - frontSlope);
      norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    // Right tapered side (+X)
    pushQuad(midW, midY, midZ, hw, -h, d, hw, -h, 0, tw, 0, 0);
    // Upper-right triangle fill (+X)
    {
      const ux = midW - tw, uy = midY - 0, uz = midZ - (d - frontSlope);
      const vx = tw - tw, vy = 0 - 0, vz = 0 - (d - frontSlope);
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      pos.push(tw, 0, d - frontSlope, midW, midY, midZ, tw, 0, 0);
      norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    // Back face (-Z) & bottom face (-Y) so black keys stay watertight from rear & low angles
    pushQuad(tw, 0, 0, hw, -h, 0, -hw, -h, 0, -tw, 0, 0);
    pushQuad(-hw, -h, d, -hw, -h, 0, hw, -h, 0, hw, -h, d);

    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    raw.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    const indexed = mergeVertices(raw, 1e-4);
    raw.dispose();
    return indexed;
  }

  private createBrassPedalGeometry(): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(-0.075, 0);
    shape.lineTo(0.075, 0);
    shape.lineTo(0.078, 0.68);
    shape.quadraticCurveTo(0.13, 0.78, 0.13, 0.94);
    shape.quadraticCurveTo(0.13, PEDAL_TIP_LENGTH, 0, PEDAL_TIP_LENGTH);
    shape.quadraticCurveTo(-0.13, PEDAL_TIP_LENGTH, -0.13, 0.94);
    shape.quadraticCurveTo(-0.13, 0.78, -0.078, 0.68);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 10,
    });
    // Map shape (X, Y) onto (X, +Z) with thickness centered on Y = 0
    geo.translate(0, 0, -0.022);
    geo.rotateX(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  private buildPianoBody(): void {
    // Satin lacquered charcoal-ebony chassis so cheeks, keyslip & fallboard stay sculptural in both themes
    const ebonyMat = new THREE.MeshPhongMaterial({
      color: EBONY_BODY_HEX,
      depthFunc: THREE.LessDepth,
      specular: 0x1e2636,
      shininess: 32,
      emissive: 0x0b101d,
      emissiveIntensity: 0.14,
    });
    this.ebonyMat = ebonyMat;

    const matteInnerMat = new THREE.MeshLambertMaterial({
      color: MATTE_INNER_HEX,
      depthFunc: THREE.LessDepth,
    });
    this.matteInnerMat = matteInnerMat;

    const feltMat = new THREE.MeshLambertMaterial({
      color: CRIMSON_FELT_HEX,
      depthFunc: THREE.LessDepth,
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
    const cheekW = 0.64;
    const fullBodyW = totalW + cheekW * 2 + 0.08;

    // 1. Inner keybed base underneath keys (keep all faces intact for 360° orbit)
    const rawBedGeo = new THREE.BoxGeometry(fullBodyW - 0.08, 0.27, 3.04);
    const bedGeo = cullHiddenFacesAndIndex(rawBedGeo, false, false);
    rawBedGeo.dispose();
    const bed = new THREE.Mesh(bedGeo, matteInnerMat);
    bed.position.set(0, -0.145, -0.66);
    // The keys cover most of the bed, which in turn covers the broad top of the apron.
    // Defer these two opaque surfaces so depth testing rejects their hidden pixels.
    // Strict LessDepth keeps the original foreground winner at equal depth.
    bed.renderOrder = 3;
    this.freezeStatic(bed);
    this.group.add(bed);
    this.staticBodyObjects.push(bed);
    this.disposables.push(bedGeo);

    // 2-5. Merge sculptural watertight 360° concert piano chassis parts into 1 draw call
    const ebonyParts: Array<{ geo: THREE.BufferGeometry; x?: number; y?: number; z?: number }> = [];
    const tempDisposables: THREE.BufferGeometry[] = [];
    const addEbony = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
      ebonyParts.push({ geo, x, y, z });
      tempDisposables.push(geo);
    };

    // Front keyslip (preserves top at y = +0.115)
    addEbony(new THREE.BoxGeometry(totalW + 0.12, 0.25, 0.16), 0, -0.01, KEY_FRONT_Z + 0.09);
    // Full-height sealed fallboard wall (closes former hollow gap behind pressed keys)
    addEbony(new THREE.BoxGeometry(totalW + 0.12, 0.56, 0.18), 0, 0.14, -0.85);
    // Deep rear soundboard / concert case (top at y = +0.40, safely under tilted runway y >= 0.422)
    addEbony(new THREE.BoxGeometry(fullBodyW - 0.16, 0.78, 1.32), 0, 0.01, -1.6);

    // Tiered keybed surround + shadow reveal band + lower concert belly rail
    addEbony(new THREE.BoxGeometry(fullBodyW + 0.1, 0.25, 3.2), 0, -0.235, -0.66);
    addEbony(new THREE.BoxGeometry(fullBodyW - 0.04, 0.06, 3.08), 0, -0.39, -0.66);
    addEbony(new THREE.BoxGeometry(fullBodyW + 0.02, 0.22, 3.12), 0, -0.53, -0.66);

    // Architectural rear cabinet framing (4-bay concert piano rear facade)
    addEbony(new THREE.BoxGeometry(fullBodyW + 0.04, 0.06, 0.12), 0, 0.38, -2.24);
    addEbony(new THREE.BoxGeometry(fullBodyW - 0.08, 0.09, 0.05), 0, 0.33, -2.275);
    addEbony(new THREE.BoxGeometry(fullBodyW - 0.08, 0.12, 0.05), 0, -0.56, -2.275);
    for (const px of [-6.0, -3.0, 0, 3.0, 6.0]) {
      addEbony(new THREE.BoxGeometry(0.24, 0.94, 0.05), px, -0.11, -2.275);
    }

    // Sculpted full-depth end cheeks spanning rear rim (-2.26) to front scroll (+0.96)
    const cheekShape = new THREE.Shape();
    const czBack = -2.26;
    const czFront = KEY_FRONT_Z + 0.22;
    cheekShape.moveTo(czBack, -0.36);
    cheekShape.lineTo(czFront, -0.36);
    cheekShape.lineTo(czFront, 0.32);
    cheekShape.quadraticCurveTo(czFront - 0.1, 0.44, czFront - 0.42, 0.44);
    cheekShape.lineTo(KEY_BACK_Z - 0.08, 0.56);
    cheekShape.quadraticCurveTo(KEY_BACK_Z - 0.42, 0.58, KEY_BACK_Z - 0.72, 0.46);
    cheekShape.lineTo(czBack + 0.18, 0.4);
    cheekShape.quadraticCurveTo(czBack, 0.4, czBack, 0.26);
    cheekShape.closePath();

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: cheekW,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 1,
      curveSegments: 6,
    });
    cheekGeo.translate(0, 0, -cheekW / 2);
    cheekGeo.rotateY(-Math.PI / 2);
    cheekGeo.computeVertexNormals();
    tempDisposables.push(cheekGeo);

    const cheekOffsetX = totalW / 2 + cheekW / 2 + 0.04;
    ebonyParts.push({ geo: cheekGeo, x: -cheekOffsetX, y: 0, z: 0 });
    ebonyParts.push({ geo: cheekGeo, x: cheekOffsetX, y: 0, z: 0 });

    // Gold trim parts (merged into PianoGoldTrimMerged)
    const goldParts: Array<{ geo: THREE.BufferGeometry; x?: number; y?: number; z?: number }> = [];
    const goldTempDisposables: THREE.BufferGeometry[] = [];
    const addGold = (geo: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
      goldParts.push({ geo, x, y, z });
      goldTempDisposables.push(geo);
    };

    // 4 sculpted tapered concert legs (capital, stepped collar, shaft, ferrule, caster)
    const legPositions: Array<[number, number]> = [
      [-5.85, 0.28],
      [5.85, 0.28],
      [-5.25, -1.84],
      [5.25, -1.84],
    ];
    for (const [lx, lz] of legPositions) {
      addEbony(new THREE.BoxGeometry(0.76, 0.44, 0.76), lx, -0.86, lz);
      addEbony(new THREE.BoxGeometry(0.84, 0.12, 0.84), lx, -1.14, lz);
      const shaftGeo = new THREE.CylinderGeometry(0.36, 0.21, 4.92, 4);
      shaftGeo.rotateY(Math.PI / 4);
      shaftGeo.computeVertexNormals();
      addEbony(shaftGeo, lx, -3.66, lz);
      addGold(new THREE.CylinderGeometry(0.215, 0.19, 0.26, 12), lx, -6.25, lz);
      addGold(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), lx, -6.46, lz);
      addGold(new THREE.BoxGeometry(0.22, 0.18, 0.18), lx, -6.54, lz);
      const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.16, 16);
      wheelGeo.rotateZ(Math.PI / 2);
      wheelGeo.computeVertexNormals();
      addGold(wheelGeo, lx, FLOOR_Y + 0.14, lz);
    }

    // Center pedal lyre (upper block, twin columns, lower box, angled rear stays)
    addEbony(new THREE.BoxGeometry(2.64, 0.26, 0.72), 0, -0.77, LYRE_Z);
    for (const s of [-1, 1]) {
      addEbony(new THREE.BoxGeometry(0.22, 4.72, 0.24), s * 1.08, -3.26, LYRE_Z);
      addEbony(new THREE.BoxGeometry(0.30, 0.12, 0.30), s * 1.08, -0.96, LYRE_Z);
      addEbony(new THREE.BoxGeometry(0.30, 0.12, 0.30), s * 1.08, -5.56, LYRE_Z);

      const start = new THREE.Vector3(s * 0.94, -5.85, LYRE_Z - 0.36);
      const end = new THREE.Vector3(s * 1.10, -0.66, -2.02);
      const dir = new THREE.Vector3().subVectors(end, start);
      const stayLen = dir.length();
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const stayQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.normalize(),
      );
      const stayGeo = new THREE.CylinderGeometry(0.068, 0.068, stayLen, 10);
      stayGeo.applyQuaternion(stayQuat);
      stayGeo.computeVertexNormals();
      addEbony(stayGeo, mid.x, mid.y, mid.z);

      for (const anchor of [start, end]) {
        const collarGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.14, 10);
        collarGeo.applyQuaternion(stayQuat);
        collarGeo.computeVertexNormals();
        addGold(collarGeo, anchor.x, anchor.y, anchor.z);
      }
    }
    addEbony(new THREE.BoxGeometry(2.68, 0.74, 0.76), 0, -5.99, LYRE_Z);
    addGold(new THREE.BoxGeometry(2.48, 0.025, 0.02), 0, -5.74, LYRE_Z + 0.39);
    for (const px of PEDAL_X) {
      addGold(new THREE.BoxGeometry(0.28, 0.03, 0.04), px, -5.84, LYRE_Z + 0.39);
      addGold(new THREE.BoxGeometry(0.28, 0.03, 0.04), px, -6.22, LYRE_Z + 0.39);
    }

    // Vertical brass push-rods & sculpted pedals (left/center static, right sustain animated)
    for (const px of [PEDAL_X[0], PEDAL_X[1]]) {
      addGold(new THREE.CylinderGeometry(0.032, 0.032, 4.76, 10), px, SUSTAIN_ROD_BASE_Y, LYRE_Z);
      const pedalGeo = this.createBrassPedalGeometry();
      pedalGeo.rotateX(SUSTAIN_PEDAL_REST_ANGLE);
      pedalGeo.computeVertexNormals();
      addGold(pedalGeo, px, PEDAL_PIVOT_Y, PEDAL_PIVOT_Z);
    }

    const rawMergedEbony = mergeStaticGeometries(ebonyParts);
    for (const g of tempDisposables) g.dispose();
    const mergedEbonyGeo = cullHiddenFacesAndIndex(rawMergedEbony, false, false);
    rawMergedEbony.dispose();

    // LessDepth also makes the first coplanar triangle win within the chassis.
    // Reverse triangle order once, keeping the winding and normals of each face.
    const indices = mergedEbonyGeo.index!.array;
    for (let a = 0, b = indices.length - 3; a < b; a += 3, b -= 3) {
      for (let j = 0; j < 3; j++) {
        const tmp = indices[a + j];
        indices[a + j] = indices[b + j];
        indices[b + j] = tmp;
      }
    }

    const ebonyBody = new THREE.Mesh(mergedEbonyGeo, ebonyMat);
    ebonyBody.name = 'PianoEbonyChassisMerged';
    ebonyBody.renderOrder = 4;
    this.freezeStatic(ebonyBody);
    this.group.add(ebonyBody);
    this.staticBodyObjects.push(ebonyBody);
    this.disposables.push(mergedEbonyGeo);

    // Front keyslip inlay, fallboard pinstripe, rear upper pinstripe, side waist hairline inlays
    addGold(new THREE.BoxGeometry(totalW + 0.08, 0.016, 0.018), 0, 0.115, KEY_FRONT_Z + 0.165);
    addGold(new THREE.BoxGeometry(totalW + 0.08, 0.012, 0.016), 0, 0.414, KEY_BACK_Z - 0.016);
    addGold(new THREE.BoxGeometry(fullBodyW - 0.12, 0.016, 0.018), 0, 0.34, -2.305);
    addGold(new THREE.BoxGeometry(0.018, 0.016, 3.1), -(fullBodyW / 2 + 0.055), -0.35, -0.66);
    addGold(new THREE.BoxGeometry(0.018, 0.016, 3.1), fullBodyW / 2 + 0.055, -0.35, -0.66);

    const mergedGoldGeo = mergeStaticGeometries(goldParts);
    for (const g of goldTempDisposables) g.dispose();

    const goldTrim = new THREE.Mesh(mergedGoldGeo, goldMat);
    goldTrim.name = 'PianoGoldTrimMerged';
    this.freezeStatic(goldTrim);
    this.group.add(goldTrim);
    this.staticBodyObjects.push(goldTrim);
    this.disposables.push(mergedGoldGeo);

    // Animated right sustain pedal & push-rod synchronized with sustain damper lift
    this.sustainPedalMat = new THREE.MeshPhongMaterial({
      color: 0xe6be63,
      specular: 0xfff5cc,
      shininess: 124,
      emissive: 0x8f6214,
      emissiveIntensity: SUSTAIN_PEDAL_BASE_EMISSIVE,
    });
    const sustainPedalGeo = this.createBrassPedalGeometry();
    const sustainPedalMesh = new THREE.Mesh(sustainPedalGeo, this.sustainPedalMat);
    sustainPedalMesh.name = 'SustainPedalBrass';
    this.freezeStatic(sustainPedalMesh, false);

    this.sustainPedalPivot = new THREE.Group();
    this.sustainPedalPivot.name = 'SustainPedalPivot';
    this.sustainPedalPivot.position.set(PEDAL_X[2], PEDAL_PIVOT_Y, PEDAL_PIVOT_Z);
    this.sustainPedalPivot.rotation.x = SUSTAIN_PEDAL_REST_ANGLE;
    this.sustainPedalPivot.add(sustainPedalMesh);
    this.freezeStatic(this.sustainPedalPivot, false);
    this.group.add(this.sustainPedalPivot);

    const sustainRodGeo = new THREE.CylinderGeometry(0.032, 0.032, 4.76, 10);
    this.sustainRodMesh = new THREE.Mesh(sustainRodGeo, this.sustainPedalMat);
    this.sustainRodMesh.name = 'SustainPedalRod';
    this.sustainRodMesh.position.set(PEDAL_X[2], SUSTAIN_ROD_BASE_Y, LYRE_Z);
    this.freezeStatic(this.sustainRodMesh, false);
    this.group.add(this.sustainRodMesh);
    this.disposables.push(this.sustainPedalMat, sustainPedalGeo, sustainRodGeo);

    // Embossed gold PIANOVIS nameplate centered cleanly on the fallboard face
    const plateTex = this.createNameplateTexture();
    const plateMat = new THREE.MeshBasicMaterial({
      map: plateTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const plateGeo = new THREE.PlaneGeometry(0.8, 0.15);
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.345, KEY_BACK_Z - 0.015);
    this.freezeStatic(plate);
    this.group.add(plate);
    this.staticBodyObjects.push(plate);
    this.disposables.push(plateTex, plateMat, plateGeo);

    // 6. Deep crimson felt strip nestled right along KEY_BACK_Z
    const feltGeo = new THREE.BoxGeometry(totalW + 0.04, 0.056, 0.068);
    const felt = new THREE.Mesh(feltGeo, feltMat);
    felt.renderOrder = 2;
    felt.position.set(0, WHITE_KEY_TOP_Y + 0.026, KEY_BACK_Z - 0.012);
    this.freezeStatic(felt);
    this.group.add(felt);
    this.staticBodyObjects.push(felt);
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
      depthWrite: false,
    });
    configureAlphaPreservingAdditive(this.damperGlowMat);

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

    // 7. Concert hall floor plane, last among opaque surfaces.
    // Vertex-lit on a modest 24x16 grid so fragment shader is 1 instruction across 4K pixels.
    const floorGeo = new THREE.PlaneGeometry(110, 90, 24, 16);
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uBaseColor: { value: new THREE.Color(0x0c111d) },
        uSpecColor: { value: new THREE.Color(0x2d3a54) },
        uShininess: { value: 44.0 },
        uExposure: { value: 1.22 },
      },
      vertexShader: FLOOR_VERTEX_SHADER,
      fragmentShader: FLOOR_FRAGMENT_SHADER,
      toneMapped: false,
      depthWrite: true,
      depthTest: true,
    });
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.name = 'ConcertHallFloor';
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR_Y, -3.5);
    floor.renderOrder = 6;
    this.freezeStatic(floor);
    this.group.add(floor);
    this.staticBodyObjects.push(floor);
    this.disposables.push(floorGeo, this.floorMat);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    const u = this.floorMat.uniforms;
    if (theme === 'light') {
      this.ebonyMat.color.setHex(0x2a3345);
      this.ebonyMat.specular.setHex(0x354258);
      this.ebonyMat.shininess = 28;
      this.ebonyMat.emissive.setHex(0x121826);
      this.ebonyMat.emissiveIntensity = 0.28;
      this.matteInnerMat.color.setHex(0x1c2434);
      (u.uBaseColor.value as THREE.Color).setHex(0xe2e8f0);
      (u.uSpecColor.value as THREE.Color).setHex(0xf8fafc);
      u.uShininess.value = 26.0;
      u.uExposure.value = 1.12;
      for (const km of [this.whiteKeyMat, this.blackKeyMat]) {
        const ku = km.uniforms;
        (ku.uHemiSkyColor.value as THREE.Color).setHex(0xffffff);
        (ku.uHemiGroundColor.value as THREE.Color).setHex(0xdbe2ec);
        ku.uHemiIntensity.value = 1.56;
        (ku.uKeyColor.value as THREE.Color).setHex(0xfff9ee);
        ku.uKeyIntensity.value = 2.25;
        (ku.uRimColor.value as THREE.Color).setHex(0xe0edff);
        ku.uRimIntensity.value = 0.38;
      }
    } else {
      this.ebonyMat.color.setHex(EBONY_BODY_HEX);
      this.ebonyMat.specular.setHex(0x1e2636);
      this.ebonyMat.shininess = 32;
      this.ebonyMat.emissive.setHex(0x0b101d);
      this.ebonyMat.emissiveIntensity = 0.14;
      this.matteInnerMat.color.setHex(MATTE_INNER_HEX);
      (u.uBaseColor.value as THREE.Color).setHex(0x0c111d);
      (u.uSpecColor.value as THREE.Color).setHex(0x2d3a54);
      u.uShininess.value = 44.0;
      u.uExposure.value = 1.22;
      for (const km of [this.whiteKeyMat, this.blackKeyMat]) {
        const ku = km.uniforms;
        (ku.uHemiSkyColor.value as THREE.Color).setHex(0xeef5ff);
        (ku.uHemiGroundColor.value as THREE.Color).setHex(0x7a7f90);
        ku.uHemiIntensity.value = 1.62;
        (ku.uKeyColor.value as THREE.Color).setHex(0xfff4e0);
        ku.uKeyIntensity.value = 2.45;
        (ku.uRimColor.value as THREE.Color).setHex(0xc8dcff);
        ku.uRimIntensity.value = 0.45;
      }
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

    const whiteMat = this.createInstancedKeyMaterial(0x55524a, 92, false);
    const blackMat = this.createInstancedKeyMaterial(0x5b6e8a, 68, true);
    this.whiteKeyMat = whiteMat;
    this.blackKeyMat = blackMat;

    // Black keys cover the backs of the white keys, which overlap the felt.
    // Keep that priority at equal depth as well, including individual MSAA samples.
    whiteMat.depthFunc = THREE.LessDepth;
    this.whiteKeyInstanced = new THREE.InstancedMesh(whiteGeo, whiteMat, whiteSpecs.length);
    this.whiteKeyInstanced.renderOrder = 1;
    this.whiteKeyInstanced.name = 'WhiteKeysInstanced';
    this.whiteKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.whiteKeyInstanced.frustumCulled = false;

    this.blackKeyInstanced = new THREE.InstancedMesh(blackGeo, blackMat, blackSpecs.length);
    this.blackKeyInstanced.name = 'BlackKeysInstanced';
    this.blackKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.blackKeyInstanced.frustumCulled = false;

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
      depthWrite: false,
    });
    configureAlphaPreservingAdditive(stripMat);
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
    });
    this.labelMesh = new THREE.Mesh(labelGeo, this.labelMat);
    this.labelMesh.name = 'WhiteKeyLabelsMerged';
    this.labelMesh.renderOrder = 2;
    this.labelMesh.frustumCulled = false;
    this.freezeStatic(this.labelMesh);
    this.group.add(this.labelMesh);

    this.labelUvsData = labelUvs;

    const dynWhiteGeo = whiteGeo.clone();
    this.dynWhiteEmissiveAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(whiteSpecs.length * 3),
      3,
    );
    this.dynWhiteEmissiveAttr.setUsage(THREE.DynamicDrawUsage);
    dynWhiteGeo.setAttribute('aInstanceEmissive', this.dynWhiteEmissiveAttr);
    this.dynWhiteKeyInstanced = new THREE.InstancedMesh(dynWhiteGeo, whiteMat, whiteSpecs.length);
    this.dynWhiteKeyInstanced.name = 'DynamicWhiteKeysInstanced';
    this.dynWhiteKeyInstanced.renderOrder = 1;
    this.dynWhiteKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dynWhiteKeyInstanced.frustumCulled = false;
    this.dynWhiteKeyInstanced.visible = false;
    this.dynWhiteKeyInstanced.count = 0;
    if (this.dynWhiteKeyInstanced.instanceColor) {
      this.dynWhiteKeyInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.freezeStatic(this.dynWhiteKeyInstanced);

    const dynBlackGeo = blackGeo.clone();
    this.dynBlackEmissiveAttr = new THREE.InstancedBufferAttribute(
      new Float32Array(blackSpecs.length * 3),
      3,
    );
    this.dynBlackEmissiveAttr.setUsage(THREE.DynamicDrawUsage);
    dynBlackGeo.setAttribute('aInstanceEmissive', this.dynBlackEmissiveAttr);
    this.dynBlackKeyInstanced = new THREE.InstancedMesh(dynBlackGeo, blackMat, blackSpecs.length);
    this.dynBlackKeyInstanced.name = 'DynamicBlackKeysInstanced';
    this.dynBlackKeyInstanced.renderOrder = 0;
    this.dynBlackKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dynBlackKeyInstanced.frustumCulled = false;
    this.dynBlackKeyInstanced.visible = false;
    this.dynBlackKeyInstanced.count = 0;
    if (this.dynBlackKeyInstanced.instanceColor) {
      this.dynBlackKeyInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.freezeStatic(this.dynBlackKeyInstanced);

    const depthBlackGeo = blackGeo.clone();
    this.depthBlackMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      depthFunc: THREE.LessEqualDepth,
    });
    this.depthBlackKeyInstanced = new THREE.InstancedMesh(
      depthBlackGeo,
      this.depthBlackMat,
      blackSpecs.length,
    );
    this.depthBlackKeyInstanced.name = 'DepthOnlyRestingBlackKeys';
    this.depthBlackKeyInstanced.renderOrder = -1;
    this.depthBlackKeyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.depthBlackKeyInstanced.frustumCulled = false;
    this.depthBlackKeyInstanced.visible = false;
    this.depthBlackKeyInstanced.count = 0;
    this.freezeStatic(this.depthBlackKeyInstanced);

    const dynLabelPositions = new Float32Array(whiteCount * 4 * 3);
    const dynLabelUvs = new Float32Array(whiteCount * 4 * 2);
    for (let i = 0; i < whiteCount; i++) {
      const vi = i * 4;
      const ii = i * 6;
      this.labelQuadIndices[ii] = vi;
      this.labelQuadIndices[ii + 1] = vi + 2;
      this.labelQuadIndices[ii + 2] = vi + 1;
      this.labelQuadIndices[ii + 3] = vi + 1;
      this.labelQuadIndices[ii + 4] = vi + 2;
      this.labelQuadIndices[ii + 5] = vi + 3;
    }
    const dynLabelGeo = new THREE.BufferGeometry();
    this.dynLabelPosAttr = new THREE.BufferAttribute(dynLabelPositions, 3);
    this.dynLabelPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.dynLabelUvAttr = new THREE.BufferAttribute(dynLabelUvs, 2);
    this.dynLabelUvAttr.setUsage(THREE.DynamicDrawUsage);
    dynLabelGeo.setAttribute('position', this.dynLabelPosAttr);
    dynLabelGeo.setAttribute('uv', this.dynLabelUvAttr);
    dynLabelGeo.setIndex(new THREE.BufferAttribute(this.labelQuadIndices, 1));
    dynLabelGeo.setDrawRange(0, 0);
    this.dynLabelMesh = new THREE.Mesh(dynLabelGeo, this.labelMat);
    this.dynLabelMesh.name = 'DynamicWhiteKeyLabels';
    this.dynLabelMesh.renderOrder = 2;
    this.dynLabelMesh.frustumCulled = false;
    this.dynLabelMesh.visible = false;
    this.freezeStatic(this.dynLabelMesh);

    this.group.add(
      this.depthBlackKeyInstanced,
      this.dynWhiteKeyInstanced,
      this.dynBlackKeyInstanced,
      this.dynLabelMesh,
    );

    this.disposables.push(
      whiteGeo,
      blackGeo,
      dynWhiteGeo,
      dynBlackGeo,
      depthBlackGeo,
      this.depthBlackMat,
      this.dynWhiteKeyInstanced,
      this.dynBlackKeyInstanced,
      this.depthBlackKeyInstanced,
      dynLabelGeo,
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
      depthWrite: false,
      side: THREE.FrontSide,
    });
    configureAlphaPreservingAdditive(rippleMat);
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
      this.dynLabelMesh.visible = false;
      return;
    }
    this.labelMesh.visible = !this.partialDynamicMode;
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

      const angle = entry.currentPress * entry.maxDipAngle;
      const angleChanged = Math.abs(angle - entry.lastAngle) > 1e-5;
      const isFinalRestFlush =
        !isTargetActive &&
        entry.currentPress === 0 &&
        entry.currentGlow === 0 &&
        entry.needsReset;
      const isBlack = entry.spec.isBlack;
      const idx = entry.instanceIndex;

      if (angleChanged || isFinalRestFlush) {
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
        isFinalRestFlush ||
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
        isFinalRestFlush ||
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
      this.damperBarBaseVisible = showPedal;
      this.damperBarGroup.visible = !this.partialDynamicMode && showPedal;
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
      this.sustainPedalPivot.rotation.x =
        SUSTAIN_PEDAL_REST_ANGLE + this.damperLift * (SUSTAIN_PEDAL_PRESS_ANGLE - SUSTAIN_PEDAL_REST_ANGLE);
      this.sustainPedalPivot.updateMatrix();
      this.sustainRodMesh.position.y = SUSTAIN_ROD_BASE_Y + this.damperLift * SUSTAIN_ROD_LIFT;
      this.sustainRodMesh.updateMatrix();
      this.sustainPedalMat.emissiveIntensity = SUSTAIN_PEDAL_BASE_EMISSIVE + this.damperLift * 0.50;
    }

    return isAnimating;
  }

  public getDamperLift(): number {
    return this.damperLift;
  }

  public getSustainPedalState(): {
    angle: number;
    rodOffsetY: number;
    pivotY: number;
    floorY: number;
    tipWorldY: number;
  } {
    const angle = this.sustainPedalPivot.rotation.x;
    return {
      angle,
      rodOffsetY: this.sustainRodMesh.position.y - SUSTAIN_ROD_BASE_Y,
      pivotY: PEDAL_PIVOT_Y,
      floorY: FLOOR_Y,
      tipWorldY: PEDAL_PIVOT_Y - Math.sin(angle) * PEDAL_TIP_LENGTH,
    };
  }

  public getHasActiveRipples(): boolean {
    return this.prevRippleCount > 0;
  }

  public prepareStaticCapture(): void {
    this.staticCaptureActive = true;
    this.stashedDamperY = this.damperBarGroup.position.y;
    this.stashedDamperLipVisible = this.damperLipMesh.visible;
    this.stashedStripVisible = this.stripInstanced.visible;
    this.stashedRippleVisible = this.rippleInstanced.visible;
    this.stashedLabelVisible = this.currentLabelMode !== 'none';

    for (let i = 0; i < this.staticBodyObjects.length; i++) {
      this.staticBodyObjects[i].visible = true;
    }
    this.whiteKeyInstanced.visible = true;
    this.blackKeyInstanced.visible = true;
    this.labelMesh.visible = this.stashedLabelVisible;
    this.damperBarGroup.visible = this.damperBarBaseVisible;
    this.damperBarGroup.position.y = 0;
    this.damperBarGroup.updateMatrix();
    this.damperLipMesh.visible = false;
    this.sustainPedalPivot.visible = true;
    this.sustainPedalPivot.rotation.x = SUSTAIN_PEDAL_REST_ANGLE;
    this.sustainPedalPivot.updateMatrix();
    this.sustainRodMesh.visible = true;
    this.sustainRodMesh.position.y = SUSTAIN_ROD_BASE_Y;
    this.sustainRodMesh.updateMatrix();
    this.stripInstanced.visible = false;
    this.rippleInstanced.visible = false;
    this.dynWhiteKeyInstanced.visible = false;
    this.dynBlackKeyInstanced.visible = false;
    this.depthBlackKeyInstanced.visible = false;
    this.dynLabelMesh.visible = false;

    const whiteEmArr = this.whiteEmissiveAttr.array as Float32Array;
    const blackEmArr = this.blackEmissiveAttr.array as Float32Array;
    const labelPosArr = this.labelPosAttr.array as Float32Array;
    let wMin = 1000, wMax = -1, bMin = 1000, bMax = -1, lMin = 1000, lMax = -1;
    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      if (!entry.needsReset && entry.lastAngle === 0 && entry.lastEmR === 0 && entry.lastEmG === 0 && entry.lastEmB === 0 &&
          entry.lastColorR === entry.baseColor.r && entry.lastColorG === entry.baseColor.g && entry.lastColorB === entry.baseColor.b) {
        continue;
      }
      this.tmpMatrix.makeTranslation(entry.spec.x, entry.pivotY, KEY_BACK_Z);
      const idx = entry.instanceIndex;
      const emOff = idx * 3;
      if (entry.spec.isBlack) {
        this.blackKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
        this.blackKeyInstanced.setColorAt(idx, entry.baseColor);
        blackEmArr[emOff] = 0; blackEmArr[emOff + 1] = 0; blackEmArr[emOff + 2] = 0;
        if (idx < bMin) bMin = idx; if (idx > bMax) bMax = idx;
      } else {
        this.whiteKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
        this.whiteKeyInstanced.setColorAt(idx, entry.baseColor);
        whiteEmArr[emOff] = 0; whiteEmArr[emOff + 1] = 0; whiteEmArr[emOff + 2] = 0;
        if (idx < wMin) wMin = idx; if (idx > wMax) wMax = idx;
        if (this.stashedLabelVisible) {
          this.writeLabelQuadPositions(labelPosArr, entry.labelIndex, entry.spec.x, entry.pivotY, 0);
          if (entry.labelIndex < lMin) lMin = entry.labelIndex; if (entry.labelIndex > lMax) lMax = entry.labelIndex;
        }
      }
    }
    flushAttributeRange(this.whiteKeyInstanced.instanceMatrix, wMin, wMax, 16);
    if (this.whiteKeyInstanced.instanceColor) flushAttributeRange(this.whiteKeyInstanced.instanceColor, wMin, wMax, 3);
    flushAttributeRange(this.whiteEmissiveAttr, wMin, wMax, 3);
    flushAttributeRange(this.blackKeyInstanced.instanceMatrix, bMin, bMax, 16);
    if (this.blackKeyInstanced.instanceColor) flushAttributeRange(this.blackKeyInstanced.instanceColor, bMin, bMax, 3);
    flushAttributeRange(this.blackEmissiveAttr, bMin, bMax, 3);
    flushAttributeRange(this.labelPosAttr, lMin, lMax, 12);
  }

  public restoreAfterStaticCapture(): void {
    if (!this.staticCaptureActive) return;
    this.staticCaptureActive = false;
    this.damperBarGroup.position.y = this.stashedDamperY;
    this.damperBarGroup.updateMatrix();
    this.damperLipMesh.visible = this.stashedDamperLipVisible;
    this.sustainPedalPivot.rotation.x =
      SUSTAIN_PEDAL_REST_ANGLE + this.damperLift * (SUSTAIN_PEDAL_PRESS_ANGLE - SUSTAIN_PEDAL_REST_ANGLE);
    this.sustainPedalPivot.updateMatrix();
    this.sustainRodMesh.position.y = SUSTAIN_ROD_BASE_Y + this.damperLift * SUSTAIN_ROD_LIFT;
    this.sustainRodMesh.updateMatrix();
    this.stripInstanced.visible = this.stashedStripVisible;
    this.rippleInstanced.visible = this.stashedRippleVisible;

    const whiteEmArr = this.whiteEmissiveAttr.array as Float32Array;
    const blackEmArr = this.blackEmissiveAttr.array as Float32Array;
    const labelPosArr = this.labelPosAttr.array as Float32Array;
    let wMin = 1000, wMax = -1, bMin = 1000, bMax = -1, lMin = 1000, lMax = -1;
    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      if (!entry.needsReset && entry.lastAngle === 0 && entry.lastEmR === 0 && entry.lastEmG === 0 && entry.lastEmB === 0 &&
          entry.lastColorR === entry.baseColor.r && entry.lastColorG === entry.baseColor.g && entry.lastColorB === entry.baseColor.b) {
        continue;
      }
      this.tmpMatrix.makeRotationX(entry.lastAngle);
      this.tmpMatrix.setPosition(entry.spec.x, entry.pivotY, KEY_BACK_Z);
      this.tmpColor.setRGB(entry.lastColorR, entry.lastColorG, entry.lastColorB);
      const idx = entry.instanceIndex;
      const emOff = idx * 3;
      if (entry.spec.isBlack) {
        this.blackKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
        this.blackKeyInstanced.setColorAt(idx, this.tmpColor);
        blackEmArr[emOff] = entry.lastEmR; blackEmArr[emOff + 1] = entry.lastEmG; blackEmArr[emOff + 2] = entry.lastEmB;
        if (idx < bMin) bMin = idx; if (idx > bMax) bMax = idx;
      } else {
        this.whiteKeyInstanced.setMatrixAt(idx, this.tmpMatrix);
        this.whiteKeyInstanced.setColorAt(idx, this.tmpColor);
        whiteEmArr[emOff] = entry.lastEmR; whiteEmArr[emOff + 1] = entry.lastEmG; whiteEmArr[emOff + 2] = entry.lastEmB;
        if (idx < wMin) wMin = idx; if (idx > wMax) wMax = idx;
        if (this.stashedLabelVisible) {
          this.writeLabelQuadPositions(labelPosArr, entry.labelIndex, entry.spec.x, entry.pivotY, entry.lastAngle);
          if (entry.labelIndex < lMin) lMin = entry.labelIndex; if (entry.labelIndex > lMax) lMax = entry.labelIndex;
        }
      }
    }
    flushAttributeRange(this.whiteKeyInstanced.instanceMatrix, wMin, wMax, 16);
    if (this.whiteKeyInstanced.instanceColor) flushAttributeRange(this.whiteKeyInstanced.instanceColor, wMin, wMax, 3);
    flushAttributeRange(this.whiteEmissiveAttr, wMin, wMax, 3);
    flushAttributeRange(this.blackKeyInstanced.instanceMatrix, bMin, bMax, 16);
    if (this.blackKeyInstanced.instanceColor) flushAttributeRange(this.blackKeyInstanced.instanceColor, bMin, bMax, 3);
    flushAttributeRange(this.blackEmissiveAttr, bMin, bMax, 3);
    flushAttributeRange(this.labelPosAttr, lMin, lMax, 12);

    this.applyVisibilityForPartialMode();
  }

  public setPartialDynamicMode(enabled: boolean): void {
    if (this.partialDynamicMode === enabled) return;
    this.partialDynamicMode = enabled;
    this.applyVisibilityForPartialMode();
  }

  private applyVisibilityForPartialMode(): void {
    const partial = this.partialDynamicMode;
    for (let i = 0; i < this.staticBodyObjects.length; i++) {
      this.staticBodyObjects[i].visible = !partial;
    }
    this.whiteKeyInstanced.visible = !partial;
    this.blackKeyInstanced.visible = !partial;
    this.labelMesh.visible = !partial && this.currentLabelMode !== 'none';
    this.damperBarGroup.visible = !partial && this.damperBarBaseVisible;
    this.sustainPedalPivot.visible = !partial;
    this.sustainRodMesh.visible = !partial;
    if (!partial) {
      this.dynWhiteKeyInstanced.visible = false;
      this.dynBlackKeyInstanced.visible = false;
      this.depthBlackKeyInstanced.visible = false;
      this.dynLabelMesh.visible = false;
    }
  }

  /** Packs only active/animating keys for partial-region rendering and returns their world X bounds. */
  public syncPartialDynamicBuffers(
    rangeMinX = -Infinity,
    rangeMaxX = Infinity,
  ): { minX: number; maxX: number; hasActiveKeys: boolean; damperActive: boolean } {
    if (!this.partialDynamicMode) {
      return { minX: KEY_MIN_X, maxX: KEY_MAX_X, hasActiveKeys: true, damperActive: false };
    }

    const dynWhiteEm = this.dynWhiteEmissiveAttr.array as Float32Array;
    const dynBlackEm = this.dynBlackEmissiveAttr.array as Float32Array;
    const dynLabelPos = this.dynLabelPosAttr.array as Float32Array;
    const dynLabelUv = this.dynLabelUvAttr.array as Float32Array;
    const labelsOn = this.currentLabelMode !== 'none';

    let dwCount = 0;
    let dbCount = 0;
    let dmCount = 0;
    let dlCount = 0;
    let minX = Infinity;
    let maxX = -Infinity;

    for (let i = 0; i < this.keyList.length; i++) {
      const entry = this.keyList[i];
      const isDyn =
        entry.currentPress > 0 ||
        entry.currentGlow > 0 ||
        entry.lastAngle > 1e-5 ||
        entry.lastEmR > 2e-4 ||
        entry.lastEmG > 2e-4 ||
        entry.lastEmB > 2e-4;

      if (isDyn) {
        const hw = entry.spec.width * 0.52;
        if (entry.spec.x - hw < minX) minX = entry.spec.x - hw;
        if (entry.spec.x + hw > maxX) maxX = entry.spec.x + hw;

        this.tmpMatrix.makeRotationX(entry.lastAngle);
        this.tmpMatrix.setPosition(entry.spec.x, entry.pivotY, KEY_BACK_Z);
        this.tmpColor.setRGB(entry.lastColorR, entry.lastColorG, entry.lastColorB);

        if (entry.spec.isBlack) {
          this.dynBlackKeyInstanced.setMatrixAt(dbCount, this.tmpMatrix);
          this.dynBlackKeyInstanced.setColorAt(dbCount, this.tmpColor);
          const off = dbCount * 3;
          dynBlackEm[off] = entry.lastEmR;
          dynBlackEm[off + 1] = entry.lastEmG;
          dynBlackEm[off + 2] = entry.lastEmB;
          dbCount++;
        } else {
          this.dynWhiteKeyInstanced.setMatrixAt(dwCount, this.tmpMatrix);
          this.dynWhiteKeyInstanced.setColorAt(dwCount, this.tmpColor);
          const off = dwCount * 3;
          dynWhiteEm[off] = entry.lastEmR;
          dynWhiteEm[off + 1] = entry.lastEmG;
          dynWhiteEm[off + 2] = entry.lastEmB;
          dwCount++;

          if (labelsOn) {
            this.writeLabelQuadPositions(
              dynLabelPos,
              dlCount,
              entry.spec.x,
              entry.pivotY,
              entry.lastAngle,
            );
            const srcUi = entry.labelIndex * 8;
            const dstUi = dlCount * 8;
            for (let k = 0; k < 8; k++) {
              dynLabelUv[dstUi + k] = this.labelUvsData[srcUi + k];
            }
            dlCount++;
          }
        }
      } else if (
        entry.spec.isBlack &&
        entry.spec.x >= rangeMinX - 0.5 &&
        entry.spec.x <= rangeMaxX + 0.5
      ) {
        this.tmpMatrix.makeTranslation(entry.spec.x, entry.pivotY, KEY_BACK_Z);
        this.depthBlackKeyInstanced.setMatrixAt(dmCount, this.tmpMatrix);
        dmCount++;
      }
    }

    this.dynWhiteKeyInstanced.count = dwCount;
    this.dynWhiteKeyInstanced.visible = dwCount > 0;
    if (dwCount > 0) {
      flushAttributeRange(this.dynWhiteKeyInstanced.instanceMatrix, 0, dwCount - 1, 16);
      if (this.dynWhiteKeyInstanced.instanceColor) {
        flushAttributeRange(this.dynWhiteKeyInstanced.instanceColor, 0, dwCount - 1, 3);
      }
      flushAttributeRange(this.dynWhiteEmissiveAttr, 0, dwCount - 1, 3);
    }

    this.dynBlackKeyInstanced.count = dbCount;
    this.dynBlackKeyInstanced.visible = dbCount > 0;
    if (dbCount > 0) {
      flushAttributeRange(this.dynBlackKeyInstanced.instanceMatrix, 0, dbCount - 1, 16);
      if (this.dynBlackKeyInstanced.instanceColor) {
        flushAttributeRange(this.dynBlackKeyInstanced.instanceColor, 0, dbCount - 1, 3);
      }
      flushAttributeRange(this.dynBlackEmissiveAttr, 0, dbCount - 1, 3);
    }

    this.depthBlackKeyInstanced.count = dmCount;
    this.depthBlackKeyInstanced.visible = dmCount > 0;
    if (dmCount > 0) {
      flushAttributeRange(this.depthBlackKeyInstanced.instanceMatrix, 0, dmCount - 1, 16);
    }

    this.dynLabelMesh.geometry.setDrawRange(0, dlCount * 6);
    this.dynLabelMesh.visible = labelsOn && dlCount > 0;
    if (labelsOn && dlCount > 0) {
      flushAttributeRange(this.dynLabelPosAttr, 0, dlCount - 1, 12);
      flushAttributeRange(this.dynLabelUvAttr, 0, dlCount - 1, 8);
    }

    // Active ripples also fall inside the dynamic bounds
    for (let i = 0; i < this.ripplePool.length; i++) {
      const slot = this.ripplePool[i];
      if (!slot.active) continue;
      if (slot.x - slot.maxScale < minX) minX = slot.x - slot.maxScale;
      if (slot.x + slot.maxScale > maxX) maxX = slot.x + slot.maxScale;
    }

    return {
      minX,
      maxX,
      hasActiveKeys: dwCount > 0 || dbCount > 0 || this.prevRippleCount > 0,
      damperActive: this.lastShowPedal && this.damperLift > 0.002,
    };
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
    this.dynWhiteKeyInstanced.userData = {};
    this.dynBlackKeyInstanced.userData = {};
    this.depthBlackKeyInstanced.userData = {};
    this.staticBodyObjects.length = 0;
    this.ripplePool.length = 0;
    this.filteredLeftNotes.length = 0;
    this.filteredRightNotes.length = 0;
    this.keyList.length = 0;
    this.keyByMidi.fill(null);
    this.interactiveMeshes.length = 0;
    this.sustainPedalPivot.clear();
    this.damperBarGroup.clear();
    this.group.clear();
  }
}
