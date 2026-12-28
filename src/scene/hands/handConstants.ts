import type { FingerNumber, Hand, NoteEvent } from '../../types/piano';
import {
  BLACK_KEY_DEPTH,
  BLACK_KEY_WIDTH,
  KEY_BACK_Z,
  KEY_RANGE,
  WHITE_KEY_PITCH,
  WHITE_KEY_WIDTH,
  getKeyGeometrySpec,
  type KeyGeometrySpec,
} from '../../utils/musicTheory';
import type { FingerBoneSpec } from './handTypes';

const DEG_TO_RAD = Math.PI / 180;
const degToRad = (deg: number): number => deg * DEG_TO_RAD;

const KEY_SPEC_CACHE: KeyGeometrySpec[] = [];
for (let m = KEY_RANGE.MIN_MIDI; m <= KEY_RANGE.MAX_MIDI; m++) {
  KEY_SPEC_CACHE[m - KEY_RANGE.MIN_MIDI] = getKeyGeometrySpec(m);
}

/** Zero-allocation cached keyboard geometry lookup (matches PianoKeyboard3D.getCachedKeySpec). */
export function getCachedKeySpecPure(midi: number): Readonly<KeyGeometrySpec> {
  return KEY_SPEC_CACHE[midi - KEY_RANGE.MIN_MIDI] ?? getKeyGeometrySpec(midi);
}

/** Real adult pianist scale relative to 88-key scene (WHITE_KEY_PITCH = 0.242 ≈ 2.36 cm). */
export const HAND_SCALE = 11.8;
export const INV_HAND_SCALE = 1 / HAND_SCALE;

/** Anatomical bone-name chains in the flat 25-bone WebXR generic-hand skeleton. */
export const FINGER_BONE_NAMES: Readonly<
  Record<FingerNumber, readonly [string, string, string, string]>
> = {
  1: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  2: [
    'index-finger-phalanx-proximal',
    'index-finger-phalanx-intermediate',
    'index-finger-phalanx-distal',
    'index-finger-tip',
  ],
  3: [
    'middle-finger-phalanx-proximal',
    'middle-finger-phalanx-intermediate',
    'middle-finger-phalanx-distal',
    'middle-finger-tip',
  ],
  4: [
    'ring-finger-phalanx-proximal',
    'ring-finger-phalanx-intermediate',
    'ring-finger-phalanx-distal',
    'ring-finger-tip',
  ],
  5: [
    'pinky-finger-phalanx-proximal',
    'pinky-finger-phalanx-intermediate',
    'pinky-finger-phalanx-distal',
    'pinky-finger-tip',
  ],
};

/** Knuckle-aligned asymmetric horizontal finger spacing calibrated from GLB (RH offsets; mirrored for LH). */
export const FINGER_SPREAD_X: Readonly<Record<FingerNumber, number>> = {
  1: -2.55 * WHITE_KEY_PITCH,
  2: -0.95 * WHITE_KEY_PITCH,
  3: 0.15 * WHITE_KEY_PITCH,
  4: 1.15 * WHITE_KEY_PITCH,
  5: 2.05 * WHITE_KEY_PITCH,
};

/** Natural resting finger-landing Z offsets inward from KEY_FRONT_Z on white keys (front apron clear of black keys). */
export const WHITE_STRIKE_Z_OFFSET: Readonly<Record<FingerNumber, number>> = {
  1: -0.14, // z = +0.60, thumb rests near front lip on outer side-pad
  2: -0.34, // z = +0.40, cleanly in front of black-key front edge (+0.20)
  3: -0.38, // z = +0.36, longest finger gently deeper while staying clear of black keys
  4: -0.34, // z = +0.40
  5: -0.24, // z = +0.50, shorter pinky closer to front lip
};

/** Natural pianist C-arch resting tip offsets relative to each knuckle (j0) in palm-aligned meters. */
export const REST_CURVE_LOCAL: Readonly<
  Record<FingerNumber, { dx: number; dy: number; dz: number; phiDeg: number }>
> = {
  1: { dx: 0.016, dy: -0.006, dz: -0.077, phiDeg: 12 },
  2: { dx: -0.004, dy: -0.014, dz: -0.068, phiDeg: 32 },
  3: { dx: -0.007, dy: -0.017, dz: -0.073, phiDeg: 32 },
  4: { dx: -0.014, dy: -0.014, dz: -0.068, phiDeg: 32 },
  5: { dx: -0.014, dy: -0.010, dz: -0.056, phiDeg: 30 },
};

export const TUCKED_THUMB = { dx: 0.013, dy: -0.010, dz: -0.076, phiDeg: 12 } as const;
export const TUCKED_PINKY = { dx: -0.009, dy: -0.012, dz: -0.056, phiDeg: 30 } as const;

export function isWhiteChord(active: readonly NoteEvent[]): boolean {
  return active.length >= 3 && active.every((n) => !getCachedKeySpecPure(n.midi).isBlack);
}

/**
 * Keep narrow fingertips nearer the key center when the whole chord can
 * land on the apron. The wider thumb still needs its full side clearance.
 */
export function whiteKeyOffsetLimit(isThumb: boolean, active: readonly NoteEvent[]): number {
  return WHITE_KEY_PITCH * (!isThumb && isWhiteChord(active) ? 0.19 : 0.215);
}

export function idleFingerCurve(f: FingerNumber, active: readonly NoteEvent[]) {
  if ((f === 1 || f === 5) && isWhiteChord(active) && !active.some((n) => n.isCrossover)) {
    return f === 1 ? TUCKED_THUMB : TUCKED_PINKY;
  }
  return REST_CURVE_LOCAL[f];
}

/**
 * Physical skin thickness offsets measured directly from `public/models/hands/{left,right}.glb`
 * vertices at `HAND_SCALE = 11.8` (scene units).
 */
export const FINGER_TIP_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.094,
  3: 0.105,
  4: 0.100,
  5: 0.078,
};

export const FINGER_J2_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.125,
  2: 0.084,
  3: 0.088,
  4: 0.084,
  5: 0.070,
};

export const FINGER_J1_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.130,
  2: 0.116,
  3: 0.120,
  4: 0.120,
  5: 0.086,
};

/** Horizontal skin footprint half-widths (X/Z) in scene units for black-key clearance checks. */
export const FINGER_FOOTPRINT_RX: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.085,
  3: 0.090,
  4: 0.085,
  5: 0.072,
};

export const FINGER_FOOTPRINT_RZ: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.100,
  3: 0.108,
  4: 0.102,
  5: 0.088,
};

/** Active pressed-key fingertip pad elevation above the depressed key surface (clean pad contact). */
export const ACTIVE_TIP_Y_PAD: Readonly<Record<FingerNumber, number>> = {
  1: 0.090,
  2: 0.080,
  3: 0.090,
  4: 0.085,
  5: 0.068,
};

/** Smooth world-space key-surface clearance margins (scene units). */
export const IDLE_HOVER_MARGIN = 0.030;
export const IDLE_JOINT_MARGIN = 0.018;
export const IDLE_FEATHER_X = 0.06;
export const IDLE_FEATHER_Z = 0.14;
export const PALM_CLEARANCE_MARGIN = 0.015;
export const PALM_MIN_Y_OFFSET = 0.37;
export const ACTIVE_DEEP_CLIP_TOLERANCE = 0.028;

/** Lowest non-thumb metacarpal & ulnar (pinky-side) palm underside points measured from GLB (scene units). */
export const PALM_UNDERSIDE_POINTS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly z: number;
}> = [
  { x: 0.22, y: -0.356, z: -0.41 },
  { x: 0.41, y: -0.326, z: -0.87 },
  { x: 0.05, y: -0.318, z: -0.75 },
  { x: -0.24, y: -0.317, z: -0.85 },
];

export const BLACK_KEY_HALF_W = BLACK_KEY_WIDTH * 0.5;
export const BLACK_KEY_FRONT_Z = KEY_BACK_Z + BLACK_KEY_DEPTH;
export const KEY_MIN_X = getCachedKeySpecPure(KEY_RANGE.MIN_MIDI).x - WHITE_KEY_WIDTH * 0.5;
export const KEY_MAX_X = getCachedKeySpecPure(KEY_RANGE.MAX_MIDI).x + WHITE_KEY_WIDTH * 0.5;
export const BLACK_KEY_XS: Float32Array = (() => {
  const xs: number[] = [];
  for (let m = KEY_RANGE.MIN_MIDI; m <= KEY_RANGE.MAX_MIDI; m++) {
    const spec = getCachedKeySpecPure(m);
    if (spec.isBlack) xs.push(spec.x);
  }
  return new Float32Array(xs);
})();

/** Relaxed MCP abduction/splay limits when fingers are hovering/gliding (keeps hand solid, no jelly). */
export const IDLE_MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: degToRad(32),
  2: degToRad(14),
  3: degToRad(12),
  4: degToRad(14),
  5: degToRad(18),
};

/** Anatomical per-finger MCP splay limits while actively pressing a key or yielding around an active neighbor. */
export const ACTIVE_MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: degToRad(50),
  2: degToRad(27),
  3: degToRad(26),
  4: degToRad(27),
  5: degToRad(33),
};

/** Core phalanx capsule radii measured from GLB vertex cross-sections (scene units) for 3D self-clearance. */
export const PHALANX_CAPSULE_R: Readonly<Record<FingerNumber, readonly [number, number, number]>> = {
  1: [0.130, 0.095, 0.088],
  2: [0.092, 0.082, 0.076],
  3: [0.092, 0.082, 0.078],
  4: [0.085, 0.076, 0.074],
  5: [0.076, 0.070, 0.064],
};

/** Palm body bounding spheres in aligned scene units (x multiplied by sign * spreadX) for two-hand 3D clearance. */
export const PALM_COLLISION_SPHERES: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
}> = [
  { x: 0.0, y: -0.08, z: -0.05, r: 0.25 },
  { x: -0.28, y: -0.10, z: -0.45, r: 0.21 },
  { x: 0.18, y: -0.08, z: -0.62, r: 0.21 },
];

/** Horizontal slot-centering X offsets (scene units) when a white-key finger reaches between adjacent black keys. */
export const WHITE_BLACK_SLOT_OFFSET_X: Readonly<Record<number, number>> = {
  0: -0.050,  // C
  2: 0.0,     // D
  4: 0.050,   // E
  5: -0.050,  // F
  7: -0.0097, // G
  9: 0.0097,  // A
  11: 0.050,  // B
};

/** Side-clip core joint horizontal radii (scene units) for white-key black-alley refinement. */
export const SIDE_CLIP_RX: Readonly<Record<FingerNumber, number>> = {
  1: 0.084,
  2: 0.068,
  3: 0.072,
  4: 0.068,
  5: 0.058,
};

export const SIDE_CLIP_RZ: Readonly<Record<FingerNumber, number>> = {
  1: 0.070,
  2: 0.064,
  3: 0.066,
  4: 0.064,
  5: 0.056,
};

export const WHITE_APRON_MIN_Z = BLACK_KEY_FRONT_Z + 0.145;
export const MIN_ADJ_TIP_GAP_X = WHITE_KEY_PITCH * 0.62;
export const MAX_PALM_SPREAD_X = 1.24;

/** Two-hand collision avoidance constants measured directly from aligned GLB palm + thumb geometry. */
export const MIN_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.6;
export const IDLE_YIELD_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.8;
export const BOTH_IDLE_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.6;
export const CROSSING_TRIGGER_GAP_X = WHITE_KEY_PITCH * 0.5;
export const isClearCrossedRest = (reversedGap: number, leftSpread: number, rightSpread: number): boolean =>
  reversedGap >= 0.78 * (leftSpread + rightSpread);
export const MAX_PUSH_REACH_OFFSET_X = WHITE_KEY_PITCH * 0.85;
export const MAX_COLLISION_YAW_RAD = 0.18;
export const CROSSING_LIFT_Y = 0.44;
export const CROSSING_UPPER_SHIFT_Z = -0.18;
export const CROSSING_LOWER_SHIFT_Z = 0.08;

/** Anatomical non-crossing lateral reach windows from wrist in white-key widths (RH; mirrored for LH). */
export const REACH_MIN: readonly number[] = [0, -3.55, -1.55, -0.65, 0.35, 1.35];
export const REACH_MAX: readonly number[] = [0, -0.85, 0.15, 1.05, 2.15, 3.15];

/** Calibrated palm placement & black-key Z shift parameters shared with offline/runtime auditors. */
export const WIDE_SPAN_START = 4.0;
export const WIDE_SPAN_RANGE = 3.5;
export const WIDE_SPREAD_GAIN = 0.22;
export const WIDE_ARCH_DROP_Y = 0.04;
export const WIDE_SHIFT_Z = 0.10;
export const WIDE_BLACK_SPAN_KEYS = 4.2;
export const BLACK_SHIFT_THUMB_Z = -0.50;
export const BLACK_SHIFT_WIDE_Z = -0.24;
export const BLACK_SHIFT_INNER_PAIR_Z = -0.04;
export const BLACK_SHIFT_Z = -0.18;
export const THUMB_WHITE_SHIFT_Z = 0;
export const PALM_BASE_Y_OFFSET = 0.40;
export const PALM_BASE_Z_OFFSET = 1.20;
export const PALM_BASE_PITCH = 0.010;
export const PALM_PITCH_VEL_FACTOR = 0.018;
export const PALM_BASE_ROLL = 0.008;
export const WEIGHT_DROP_Y = 0.052;
export const BLACK_LIFT_Y_FACTOR = 0.72;
export const BLACK_LIFT_SHIFT_MIN = 0.04;
export const BLACK_LIFT_SHIFT_SPAN = 0.14;
export const WIDE_MID_TRIGGER_KEYS = 4.0;
export const WIDE_MID_PINKY_BIAS = 0.42;
export const WIDE_MID_W_OLD = 0.35;
export const WIDE_MID_W_MID = 0.65;
export const PALM_FINGER_OFFSET_WEIGHT = 0.9;

/** Shared overlay atlas & instanced pool constants. */
export const HAND_BADGE_ATLAS_SIZE = 2048;
export const HAND_BADGE_ROW_H = 104;
export const HAND_BADGE_MAX_W = 280;
export const HAND_BADGE_PAD = 6;
export const HAND_OVERLAY_POOL_SIZE = 10;

export const CORE_HAND_BADGE_LABELS: readonly string[] = [
  '1', '2', '3', '4', '5',
  'Do', 'Do♯', 'Re♭', 'Re', 'Re♯', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol♭', 'Sol', 'Sol♯', 'La♭', 'La', 'La♯', 'Si♭', 'Si',
];

export const HAND_AURA_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aAuraGeom;  // x, y, z, scale
  attribute vec3 aAuraColor; // premultiplied r, g, b

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec3 worldPos = vec3(
      aAuraGeom.x + position.x * aAuraGeom.w,
      aAuraGeom.y + position.y,
      aAuraGeom.z + position.z * aAuraGeom.w
    );
    vUv = uv;
    vColor = aAuraColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

export const HAND_AURA_FRAGMENT_SHADER = /* glsl */ `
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

export const HAND_BADGE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aPosAlpha; // x, y, z, opacity
  attribute vec2 aSize;     // width, height
  attribute vec4 aUvRect;   // u0, v0, uW, vH

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.xyz, 1.0);
    mvCenter.xy += position.xy * aSize;
    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAlpha = aPosAlpha.w;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

export const HAND_BADGE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const CRYSTAL_GLASS_VERTEX_COMMON = `#include <common>
uniform vec3 uWristPos;
uniform vec3 uWristFwd;
varying float vPalmDist;`;

export const CRYSTAL_GLASS_VERTEX_BEGIN = `#include <begin_vertex>
vPalmDist = dot(position - uWristPos, uWristFwd);`;

export const CRYSTAL_GLASS_FRAGMENT_COMMON = `#include <common>
uniform float uOpacity;
uniform float uRimBoost;
uniform vec3 uRimColor;
varying float vPalmDist;`;

export const CRYSTAL_GLASS_FRAGMENT_OPAQUE = `float pvNdv = clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0);
float pvOm = 1.0 - pvNdv;
float pvSqrt = sqrt(pvOm);
float pvFresnel = pvOm * pvSqrt * sqrt(pvSqrt);
float pvWristFade = smoothstep(-0.032, 0.012, vPalmDist);
float pvGlassAlpha = mix(0.42, 0.96, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (1.28 + uRimBoost * 0.68);
outgoingLight = mix(outgoingLight * 0.88, pvRimGlow, pvFresnel * 0.88);
float pvF3 = pvFresnel * pvFresnel * pvFresnel;
outgoingLight += uRimColor * pvF3 * (0.38 + uRimBoost * 0.45);
diffuseColor.a = clamp(pvGlassAlpha, 0.0, 0.97);
#include <opaque_fragment>`;

function buildFingerSpec(
  finger: FingerNumber,
  j0Aligned: { x: number; y: number; z: number },
  lengths: [number, number, number],
  restYaw: number,
): FingerBoneSpec {
  const isThumb = finger === 1;
  const gamma = isThumb ? 0.40 : finger === 5 ? 0.42 : 0.46;
  const uMax = Math.min(degToRad(isThumb ? 52 : 72), (Math.PI / (1 + gamma)) * 0.92);
  const reachLut = new Float32Array(65);
  const [l0, l1, l2] = lengths;
  for (let k = 0; k <= 64; k++) {
    const uk = (uMax * k) / 64;
    const uk2 = (1 + gamma) * uk;
    const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
    const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
    reachLut[k] = Math.hypot(ax, ay);
  }
  return {
    finger,
    isThumb,
    j0Aligned,
    lengths,
    restYaw,
    gamma,
    uMax,
    minReachable: reachLut[64],
    reachLut,
  };
}

/**
 * Exact aligned finger skeleton descriptors measured from `public/models/hands/{left,right}.glb`,
 * allowing pure-TS IK & clearance verification in TrajectoryPlanner and FingeringEngine without GLTF loading.
 */
export const DEFAULT_HAND_FINGER_SPECS: Readonly<Record<Hand, Readonly<Record<FingerNumber, FingerBoneSpec>>>> = {
  left: {
    1: buildFingerSpec(1, { x: 0.028028, y: -0.019158, z: -0.035958 }, [0.032513, 0.033793, 0.014863], 0.730056),
    2: buildFingerSpec(2, { x: 0.023551, y: -0.007316, z: -0.091996 }, [0.041911, 0.024304, 0.011583], -0.053238),
    3: buildFingerSpec(3, { x: 0.001726, y: -0.002543, z: -0.091647 }, [0.046888, 0.02755, 0.012203], -0.104886),
    4: buildFingerSpec(4, { x: -0.017465, y: -0.006529, z: -0.084694 }, [0.042868, 0.026573, 0.011939], -0.22505),
    5: buildFingerSpec(5, { x: -0.035054, y: -0.013691, z: -0.073896 }, [0.03458, 0.020311, 0.011909], -0.25779),
  },
  right: {
    1: buildFingerSpec(1, { x: -0.028029, y: -0.019158, z: -0.035958 }, [0.032513, 0.033793, 0.014863], -0.730057),
    2: buildFingerSpec(2, { x: -0.023551, y: -0.007316, z: -0.088549 }, [0.045347, 0.024304, 0.011583], 0.050972),
    3: buildFingerSpec(3, { x: -0.001726, y: -0.002543, z: -0.091647 }, [0.046888, 0.02755, 0.012203], 0.104886),
    4: buildFingerSpec(4, { x: 0.017465, y: -0.006529, z: -0.084694 }, [0.042868, 0.026573, 0.011939], 0.22505),
    5: buildFingerSpec(5, { x: 0.035054, y: -0.013691, z: -0.073896 }, [0.03458, 0.020311, 0.011909], 0.25779),
  },
};
