import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { DrumPieceId } from '../../types/drums';

export type DrumStickZone = 'center' | 'edge' | 'bell' | 'rim';

/** Top surface Y of the woven drum rug (floor is y = 0). */
export const RUG_TOP_Y = 0.008;
export const RUG_WIDTH_X = 2.28;
export const RUG_DEPTH_Z = 1.92;
export const RUG_CENTER_Z = -0.06;

export interface Vec3Tuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface DrumPieceLayout {
  readonly id: DrumPieceId;
  readonly midi: number;
  readonly label: string;
  readonly colorHex: number;
  /** Center position of the drum batter head or cymbal mount in world meters. */
  readonly position: Vec3Tuple;
  /** Euler XYZ orientation (positive rotationX tilts top surface toward drummer at +Z). */
  readonly rotation: Vec3Tuple;
  /** Outer radius in meters. */
  readonly radius: number;
  /** Shell depth (for drums) or 0 (for cymbals). */
  readonly depth: number;
  /** Raised bell radius (for ride cymbal). */
  readonly bellRadius?: number;
  readonly isCymbal: boolean;
  readonly isFoot: boolean;
  /** Default strike offset in the piece's local XZ plane (meters). */
  readonly strikeLocalOffset: Vec3Tuple;
}

/**
 * Exact 9-piece right-handed acoustic drum kit layout (1 unit = 1 meter).
 * Drummer sits at +Z facing -Z:
 *  - Left side (-X): Hi-Hat, Snare, Crash Left
 *  - Center: 22" Kick, 10" High Tom, 12" Mid Tom
 *  - Right side (+X): Floor Tom, 20" Ride, Crash Right
 */
export const KICK_CENTER_X = 0.10;
export const KICK_RADIUS = 0.2794; // 22" diameter
export const KICK_DEPTH = 0.457; // 18" depth
export const KICK_CENTER_Y = RUG_TOP_Y + KICK_RADIUS + 0.028; // 0.3154 m (hoop clears rug cleanly)
export const KICK_CENTER_Z = -0.34;
export const KICK_BATTER_Z = KICK_CENTER_Z + KICK_DEPTH * 0.5; // -0.1115 m
export const KICK_RESO_Z = KICK_CENTER_Z - KICK_DEPTH * 0.5; // -0.5685 m

// Kick pedal mechanical pivot coordinates (world meters, slightly right of center for V-stance)
export const KICK_PEDAL_X = KICK_CENTER_X;
export const KICK_PEDAL_HINGE_POS = new THREE.Vector3(KICK_PEDAL_X, RUG_TOP_Y + 0.014, 0.195);
export const KICK_PEDAL_LENGTH = 0.25;
export const KICK_PEDAL_REST_ANGLE = 0.31; // tilted up ~17.8 deg toward drummer
export const KICK_PEDAL_DOWN_ANGLE = 0.085; // depressed ~4.9 deg
export const KICK_AXLE_POS = new THREE.Vector3(KICK_PEDAL_X, RUG_TOP_Y + 0.145, -0.042);
export const KICK_BEATER_FELT_RADIUS = 0.024;
// Beater impact angle places the felt head flush on the batter skin at KICK_BATTER_Z
const KICK_BEATER_DX = KICK_BATTER_Z + KICK_BEATER_FELT_RADIUS - KICK_AXLE_POS.z; // -0.0455
const KICK_BEATER_DY = KICK_CENTER_Y - KICK_AXLE_POS.y; // +0.1624
export const KICK_BEATER_LENGTH = Math.hypot(KICK_BEATER_DX, KICK_BEATER_DY);
// Right-hand rule around +X: (0, L, 0) -> (0, L*cos(a), L*sin(a)).
// Negative angle swings forward (-Z) to strike the batter head; positive tilts back (+Z).
export const KICK_BEATER_IMPACT_ANGLE = Math.atan2(KICK_BEATER_DX, KICK_BEATER_DY);
export const KICK_BEATER_REST_ANGLE = KICK_BEATER_IMPACT_ANGLE + 0.62;

// Hi-hat stand & left pedal mechanical coordinates (lower chest height, 17 cm above snare)
export const HIHAT_POS_X = -0.43;
export const HIHAT_POS_Y = 0.84;
export const HIHAT_POS_Z = 0.05;
export const HIHAT_OPEN_MAX_GAP = 0.044;
export const HIHAT_PEDAL_YAW = 0.36; // rotates -Z pedal toward hi-hat column from drummer's left leg
export const HIHAT_PEDAL_HINGE_POS = new THREE.Vector3(
  HIHAT_POS_X + Math.sin(HIHAT_PEDAL_YAW) * 0.255,
  RUG_TOP_Y + 0.014,
  HIHAT_POS_Z + Math.cos(HIHAT_PEDAL_YAW) * 0.255,
);
export const HIHAT_PEDAL_LENGTH = 0.24;
export const HIHAT_PEDAL_OPEN_ANGLE = 0.30; // pedal up when hi-hat is open
export const HIHAT_PEDAL_CLOSED_ANGLE = 0.085; // pedal down when hi-hat is closed

// Drum throne seat (ergonomic hip slightly above knees, comfortable reach into compact semicircular kit)
export const THRONE_POS_X = 0.0;
export const THRONE_POS_Z = 0.56;
export const THRONE_TOP_Y = 0.50;
export const THRONE_RADIUS = 0.175;

// Shared cymbal thickness & ride bell lift
const CYMBAL_RIM_DROP = 0.008;
const RIDE_BELL_LIFT = 0.036;

export const DRUM_LABEL_BASE_ANCHORS: Readonly<Partial<Record<DrumPieceId, Vec3Tuple>>> = {
  kick: { x: 0.40, y: 0.32, z: -0.48 },
  snare: { x: -0.34, y: 0.66, z: 0.38 },
  'hihat-closed': { x: -0.68, y: 0.94, z: 0.14 },
  'tom-high': { x: -0.22, y: 1.09, z: -0.22 },
  'tom-mid': { x: 0.10, y: 1.09, z: -0.24 },
  'tom-floor': { x: 0.72, y: 0.60, z: 0.34 },
  'crash-left': { x: -0.56, y: 1.29, z: -0.24 },
  ride: { x: 0.84, y: 0.94, z: 0.04 },
  'crash-right': { x: 0.50, y: 1.32, z: -0.28 },
};

export const DRUM_PIECES_LAYOUT: Readonly<Record<DrumPieceId, DrumPieceLayout>> = {
  kick: {
    id: 'kick',
    midi: 36,
    label: 'Kick 22"',
    colorHex: 0xf97316,
    position: { x: KICK_CENTER_X, y: KICK_CENTER_Y, z: KICK_CENTER_Z },
    rotation: { x: Math.PI / 2, y: 0, z: 0 },
    radius: KICK_RADIUS,
    depth: KICK_DEPTH,
    isCymbal: false,
    isFoot: true,
    strikeLocalOffset: { x: 0, y: KICK_DEPTH * 0.5, z: 0 },
  },
  snare: {
    id: 'snare',
    midi: 38,
    label: 'Snare 14"',
    colorHex: 0x38bdf8,
    position: { x: -0.08, y: 0.67, z: 0.15 },
    rotation: { x: 0.06, y: 0, z: -0.01 },
    radius: 0.1778,
    depth: 0.14,
    isCymbal: false,
    isFoot: false,
    strikeLocalOffset: { x: 0.01, y: 0.0, z: 0.015 },
  },
  rimshot: {
    id: 'rimshot',
    midi: 37,
    label: 'Rimshot',
    colorHex: 0x7dd3fc,
    position: { x: -0.08, y: 0.67, z: 0.15 },
    rotation: { x: 0.06, y: 0, z: -0.01 },
    radius: 0.1778,
    depth: 0.14,
    isCymbal: false,
    isFoot: false,
    strikeLocalOffset: { x: -0.025, y: 0.014, z: 0.174 },
  },
  'hihat-closed': {
    id: 'hihat-closed',
    midi: 42,
    label: 'Hi-Hat 14"',
    colorHex: 0xfacc15,
    position: { x: HIHAT_POS_X, y: HIHAT_POS_Y, z: HIHAT_POS_Z },
    rotation: { x: 0.03, y: 0, z: 0.02 },
    radius: 0.1778,
    depth: 0,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: 0.085, y: 0.010, z: 0.085 },
  },
  'hihat-open': {
    id: 'hihat-open',
    midi: 46,
    label: 'Hi-Hat Open',
    colorHex: 0xfde047,
    position: { x: HIHAT_POS_X, y: HIHAT_POS_Y + HIHAT_OPEN_MAX_GAP * 0.85, z: HIHAT_POS_Z },
    rotation: { x: 0.03, y: 0, z: 0.02 },
    radius: 0.1778,
    depth: 0,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: 0.095, y: 0.008, z: 0.10 },
  },
  'hihat-pedal': {
    id: 'hihat-pedal',
    midi: 44,
    label: 'HH Pedal',
    colorHex: 0xeab308,
    position: { x: HIHAT_POS_X, y: HIHAT_POS_Y, z: HIHAT_POS_Z },
    rotation: { x: 0, y: 0, z: 0 },
    radius: 0.1778,
    depth: 0,
    isCymbal: true,
    isFoot: true,
    strikeLocalOffset: { x: 0, y: 0, z: 0 },
  },
  'tom-high': {
    id: 'tom-high',
    midi: 48,
    label: 'Tom 10"',
    colorHex: 0x34d399,
    position: { x: -0.14, y: 0.875, z: -0.18 },
    rotation: { x: 0.34, y: 0, z: -0.04 },
    radius: 0.127,
    depth: 0.178,
    isCymbal: false,
    isFoot: false,
    strikeLocalOffset: { x: 0.01, y: 0, z: 0.02 },
  },
  'tom-mid': {
    id: 'tom-mid',
    midi: 45,
    label: 'Tom 12"',
    colorHex: 0x10b981,
    position: { x: 0.18, y: 0.865, z: -0.18 },
    rotation: { x: 0.34, y: 0, z: 0.04 },
    radius: 0.1524,
    depth: 0.203,
    isCymbal: false,
    isFoot: false,
    strikeLocalOffset: { x: -0.01, y: 0, z: 0.02 },
  },
  'tom-floor': {
    id: 'tom-floor',
    midi: 43,
    label: 'Floor 16"',
    colorHex: 0x14b8a6,
    position: { x: 0.43, y: 0.65, z: 0.14 },
    rotation: { x: 0.06, y: 0, z: 0.03 },
    radius: 0.2032,
    depth: 0.38,
    isCymbal: false,
    isFoot: false,
    strikeLocalOffset: { x: -0.03, y: 0, z: 0.02 },
  },
  'crash-left': {
    id: 'crash-left',
    midi: 49,
    label: 'Crash 16"',
    colorHex: 0xfbbf24,
    position: { x: -0.44, y: 1.05, z: -0.22 },
    rotation: { x: 0.24, y: 0, z: -0.08 },
    radius: 0.2032,
    depth: 0,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: 0.075, y: -CYMBAL_RIM_DROP * 0.4, z: 0.14 },
  },
  'crash-right': {
    id: 'crash-right',
    midi: 57,
    label: 'Crash 18"',
    colorHex: 0xf59e0b,
    position: { x: 0.41, y: 1.07, z: -0.26 },
    rotation: { x: 0.24, y: 0, z: 0.08 },
    radius: 0.2286,
    depth: 0,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: -0.08, y: -CYMBAL_RIM_DROP * 0.4, z: 0.155 },
  },
  ride: {
    id: 'ride',
    midi: 51,
    label: 'Ride 20"',
    colorHex: 0xfcd34d,
    position: { x: 0.50, y: 0.91, z: -0.05 },
    rotation: { x: 0.22, y: 0, z: 0.08 },
    radius: 0.254,
    depth: 0,
    bellRadius: 0.068,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: -0.09, y: 0.004, z: 0.115 },
  },
  'ride-bell': {
    id: 'ride-bell',
    midi: 53,
    label: 'Ride Bell',
    colorHex: 0xfef08a,
    position: { x: 0.50, y: 0.91, z: -0.05 },
    rotation: { x: 0.22, y: 0, z: 0.08 },
    radius: 0.254,
    depth: 0,
    bellRadius: 0.068,
    isCymbal: true,
    isFoot: false,
    strikeLocalOffset: { x: -0.024, y: RIDE_BELL_LIFT, z: 0.032 },
  },
};

export const ALL_DRUM_PIECE_IDS: readonly DrumPieceId[] = [
  'kick',
  'snare',
  'rimshot',
  'hihat-closed',
  'hihat-open',
  'hihat-pedal',
  'tom-high',
  'tom-mid',
  'tom-floor',
  'crash-left',
  'crash-right',
  'ride',
  'ride-bell',
];

export interface StrikeTargetResult {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();

/**
 * Computes exact world-space strike point and surface normal for any of the 13 drum pieces
 * and stick zones. Pure function (safe in Node kinematics audit).
 */
export function getStrikeTarget(
  piece: DrumPieceId,
  stickZone: DrumStickZone = 'center',
  out?: StrikeTargetResult,
): StrikeTargetResult {
  const layout = DRUM_PIECES_LAYOUT[piece] ?? DRUM_PIECES_LAYOUT.snare;
  const target = out ?? {
    position: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
  };

  if (piece === 'kick') {
    target.position.set(KICK_CENTER_X, KICK_CENTER_Y, KICK_BATTER_Z);
    target.normal.set(0, 0, 1);
    return target;
  }

  if (piece === 'hihat-pedal') {
    target.position.set(HIHAT_POS_X, HIHAT_POS_Y + 0.008, HIHAT_POS_Z);
    target.normal.set(0, 1, 0);
    return target;
  }

  _tmpEuler.set(layout.rotation.x, layout.rotation.y, layout.rotation.z, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);

  let lx = layout.strikeLocalOffset.x;
  let ly = layout.strikeLocalOffset.y;
  let lz = layout.strikeLocalOffset.z;

  if (stickZone === 'bell' && piece === 'ride') {
    lx = -0.024;
    ly = RIDE_BELL_LIFT;
    lz = 0.032;
  } else if (stickZone === 'rim' && piece === 'snare') {
    lx = -0.025;
    ly = 0.014;
    lz = layout.radius * 0.98;
  } else if (stickZone === 'edge' && !layout.isCymbal) {
    const dirLen = Math.hypot(lx, lz) || 1;
    const edgeR = layout.radius * 0.72;
    lx = (lx / dirLen) * edgeR;
    lz = (lz / dirLen) * edgeR;
  } else if (stickZone === 'edge' && layout.isCymbal) {
    const dirLen = Math.hypot(lx, lz) || 1;
    const edgeR = layout.radius * 0.86;
    lx = (lx / dirLen) * edgeR;
    lz = (lz / dirLen) * edgeR;
    ly = -CYMBAL_RIM_DROP * 0.5;
  } else if (stickZone === 'center' && (piece === 'snare' || piece.startsWith('tom-'))) {
    lx = layout.strikeLocalOffset.x;
    lz = layout.strikeLocalOffset.z;
    ly = 0;
  }

  target.position
    .set(lx, ly, lz)
    .applyQuaternion(_tmpQuat)
    .add(new THREE.Vector3(layout.position.x, layout.position.y, layout.position.z));

  target.normal.set(0, 1, 0).applyQuaternion(_tmpQuat).normalize();
  return target;
}

/**
 * Computes world position and orientation of the kick pedal footboard surface point.
 */
export function getKickPedalWorldPose(depress01: number): {
  hingePos: THREE.Vector3;
  angle: number;
  ballPos: THREE.Vector3;
  beaterAngle: number;
} {
  const t = Math.max(0, Math.min(1, depress01));
  const angle = KICK_PEDAL_REST_ANGLE + (KICK_PEDAL_DOWN_ANGLE - KICK_PEDAL_REST_ANGLE) * t;
  const beaterAngle =
    KICK_BEATER_REST_ANGLE + (KICK_BEATER_IMPACT_ANGLE - KICK_BEATER_REST_ANGLE) * t;
  // Foot ball contacts pedal at 52% forward from heel hinge (keeps toe behind chain/batter head)
  const d = KICK_PEDAL_LENGTH * 0.52;
  const ballPos = new THREE.Vector3(
    KICK_PEDAL_HINGE_POS.x,
    KICK_PEDAL_HINGE_POS.y + Math.sin(angle) * d + 0.013,
    KICK_PEDAL_HINGE_POS.z - Math.cos(angle) * d,
  );
  return { hingePos: KICK_PEDAL_HINGE_POS.clone(), angle, ballPos, beaterAngle };
}

/**
 * Computes world position and orientation of the hi-hat pedal footboard surface point.
 */
export function getHiHatPedalWorldPose(openness01: number): {
  hingePos: THREE.Vector3;
  angle: number;
  yaw: number;
  ballPos: THREE.Vector3;
  topCymbalLift: number;
} {
  const open = Math.max(0, Math.min(1, openness01));
  const closed01 = 1 - open;
  const angle = HIHAT_PEDAL_OPEN_ANGLE + (HIHAT_PEDAL_CLOSED_ANGLE - HIHAT_PEDAL_OPEN_ANGLE) * closed01;
  // Foot ball contacts pedal at 54% forward from heel hinge (keeps shoe clean of column & chain)
  const d = HIHAT_PEDAL_LENGTH * 0.54;
  const localZ = -Math.cos(angle) * d;
  const localY = Math.sin(angle) * d + 0.013;
  const ballPos = new THREE.Vector3(
    HIHAT_PEDAL_HINGE_POS.x + Math.sin(HIHAT_PEDAL_YAW) * localZ,
    HIHAT_PEDAL_HINGE_POS.y + localY,
    HIHAT_PEDAL_HINGE_POS.z + Math.cos(HIHAT_PEDAL_YAW) * localZ,
  );
  return {
    hingePos: HIHAT_PEDAL_HINGE_POS.clone(),
    angle,
    yaw: HIHAT_PEDAL_YAW,
    ballPos,
    topCymbalLift: open * HIHAT_OPEN_MAX_GAP,
  };
}

export interface DrumRippleHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  baseColor: THREE.Color;
  /** Synchronized scalar intensity (0 when idle/paused) for audit compatibility */
  opacity: number;
}

const SHOCKWAVE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uIntensity;
  uniform float uIsLight;
  uniform float uIsRim;
  varying vec2 vUv;

  void main() {
    if (uIntensity <= 0.001) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float edgeFade = smoothstep(1.0, 0.72, r);
    float prog = clamp(uProgress, 0.0, 1.0);

    float energy = 0.0;
    float whiteMix = 0.0;

    if (uIsRim > 0.5) {
      float rimRad = 0.74 + prog * 0.16;
      float rimWave = exp(-pow((r - rimRad) / 0.065, 2.0)) * (1.0 - prog * 0.75);
      energy = rimWave * 0.85;
      whiteMix = rimWave * 0.35;
    } else {
      // Soft instant center impact glow
      float core = exp(-r * r * 14.0) * pow(1.0 - prog, 2.3);
      // Primary feathered acoustic shockwave
      float rad1 = 0.08 + prog * 0.68;
      float wave1 = exp(-pow((r - rad1) / 0.115, 2.0)) * (1.0 - prog * 0.62);
      // Delicate trailing secondary wave
      float rad2 = max(0.0, prog - 0.18) * 0.66;
      float wave2 = exp(-pow((r - rad2) / 0.075, 2.0)) * smoothstep(0.0, 0.24, prog) * (1.0 - prog) * 0.45;
      energy = core * 0.78 + wave1 * 0.72 + wave2;
      whiteMix = clamp(core * 0.68 + wave1 * 0.24, 0.0, 0.75);
    }

    float alpha = clamp(energy * edgeFade * uIntensity, 0.0, 0.90);
    if (alpha <= 0.002) discard;

    vec3 darkCol = mix(uColor, vec3(1.0, 0.98, 0.93), whiteMix);
    vec3 lightCol = mix(uColor * 0.78, uColor, whiteMix * 0.6);
    vec3 finalCol = mix(darkCol, lightCol, uIsLight);
    gl_FragColor = vec4(finalCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createSoftShockwaveRipple(
  outerRadius: number,
  colorHex: number,
  options?: { vertical?: boolean; isRim?: boolean; renderOrder?: number },
): DrumRippleHandle {
  const geo = new THREE.PlaneGeometry(outerRadius * 2.2, outerRadius * 2.2, 1, 1);
  if (!options?.vertical) {
    geo.rotateX(-Math.PI / 2);
  }
  const baseColor = new THREE.Color(colorHex);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: baseColor.clone() },
      uProgress: { value: 0.0 },
      uIntensity: { value: 0.0 },
      uIsLight: { value: 0.0 },
      uIsRim: { value: options?.isRim ? 1.0 : 0.0 },
    },
    vertexShader: SHOCKWAVE_VERTEX_SHADER,
    fragmentShader: SHOCKWAVE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = options?.renderOrder ?? 8;
  mesh.visible = false;
  return { mesh, material, baseColor, opacity: 0 };
}

export interface DrumKitHandles {
  root: THREE.Group;
  hitMeshes: THREE.Object3D[];
  rippleByPiece: Partial<Record<DrumPieceId, DrumRippleHandle>>;
  cymbalPivots: Partial<Record<'hihat' | 'crash-left' | 'crash-right' | 'ride', THREE.Group>>;
  hihatTopGroup: THREE.Group;
  hihatPullRod: THREE.Mesh;
  kickBeaterPivot: THREE.Group;
  kickPedalPivot: THREE.Group;
  kickChainMesh: THREE.Mesh;
  hihatPedalPivot: THREE.Group;
  hihatChainMesh: THREE.Mesh;
  kickHeadMesh: THREE.Mesh;
  labelSprites: THREE.Sprite[];
  setTheme: (theme: 'dark' | 'light') => void;
  setLabelsVisible: (visible: boolean) => void;
  dispose: () => void;
}

// ---------- Procedural Canvas PBR Textures ----------

function createCymbalLathingTextures(
  variant: 'warm' | 'bright',
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Radial anisotropic bronze base
  const grad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.5);
  if (variant === 'warm') {
    grad.addColorStop(0.0, '#c89b49');
    grad.addColorStop(0.18, '#dbb062');
    grad.addColorStop(0.45, '#cfa04c');
    grad.addColorStop(0.82, '#c59540');
    grad.addColorStop(1.0, '#a67b30');
  } else {
    grad.addColorStop(0.0, '#d8b468');
    grad.addColorStop(0.22, '#e6c882');
    grad.addColorStop(0.55, '#d9b56a');
    grad.addColorStop(0.85, '#c8a052');
    grad.addColorStop(1.0, '#ab843d');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#3c3c3c';
  rctx.fillRect(0, 0, size, size);

  // Subtle concentric lathe grooves + shimmer bands
  for (let r = 8; r < size * 0.495; r += 1.6) {
    const wave = Math.sin(r * 1.9) * 0.5 + 0.5;
    const fine = Math.sin(r * 5.7) * 0.5 + 0.5;
    const alpha = 0.04 + wave * 0.07;
    ctx.strokeStyle =
      fine > 0.5 ? `rgba(255, 240, 195, ${alpha.toFixed(3)})` : `rgba(88, 56, 12, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const roughVal = Math.round(42 + wave * 34 + fine * 18);
    rctx.strokeStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rctx.lineWidth = 1.2;
    rctx.beginPath();
    rctx.arc(cx, cy, r, 0, Math.PI * 2);
    rctx.stroke();
  }

  // Hand-hammering micro dimples across the bow
  let seed = variant === 'warm' ? 1337 : 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 180; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = size * (0.14 + rand() * 0.33);
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    const dr = 3 + rand() * 4.5;
    const dGrad = ctx.createRadialGradient(x - 1, y - 1, 0.5, x, y, dr);
    dGrad.addColorStop(0, 'rgba(255, 242, 200, 0.14)');
    dGrad.addColorStop(0.6, 'rgba(95, 62, 16, 0.08)');
    dGrad.addColorStop(1, 'rgba(95, 62, 16, 0)');
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.arc(x, y, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radial specular brush wedges (classic spinning sheen)
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const sheen = ctx.createLinearGradient(-size * 0.05, 0, size * 0.05, 0);
    sheen.addColorStop(0, 'rgba(255,248,220,0)');
    sheen.addColorStop(0.5, 'rgba(255,248,220,0.12)');
    sheen.addColorStop(1, 'rgba(255,248,220,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-size * 0.05, -size * 0.5, size * 0.1, size);
  }
  ctx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

function createWoodShellTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a2216');
  grad.addColorStop(0.25, '#7c2f1d');
  grad.addColorStop(0.5, '#963b23');
  grad.addColorStop(0.75, '#6e2818');
  grad.addColorStop(1, '#4c1b12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Maple sunburst wood grain fibers
  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.18) * 14 + Math.cos(y * 0.07) * 8;
    const alpha = 0.06 + (Math.sin(y * 0.43) * 0.5 + 0.5) * 0.1;
    ctx.strokeStyle =
      y % 4 === 0 ? `rgba(255, 196, 136, ${alpha.toFixed(3)})` : `rgba(38, 11, 5, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + wave * 0.5, w * 0.66, y - wave * 0.5, w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCoatedHeadTexture(isSnare: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, cx);
  grad.addColorStop(0, '#f4f1ea');
  grad.addColorStop(0.76, '#eae4d8');
  grad.addColorStop(0.95, '#d8d0c0');
  grad.addColorStop(1, '#c5bba8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle stick wear patina near center
  const wear = ctx.createRadialGradient(cx, cy, 2, cx, cy, isSnare ? 54 : 38);
  wear.addColorStop(0, isSnare ? 'rgba(130, 120, 105, 0.14)' : 'rgba(130, 120, 105, 0.09)');
  wear.addColorStop(1, 'rgba(130, 120, 105, 0)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, size, size);

  // Delicate coated-head stipple
  let seed = isSnare ? 771 : 332;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(140,132,120,0.08)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle snare wire ghost hint on underside
  if (isSnare) {
    ctx.strokeStyle = 'rgba(120, 118, 112, 0.08)';
    ctx.lineWidth = 1;
    for (let dx = -22; dx <= 22; dx += 4) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, 18);
      ctx.lineTo(cx + dx, size - 18);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createKickFrontHeadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy, cx);
  grad.addColorStop(0, '#232732');
  grad.addColorStop(0.7, '#151820');
  grad.addColorStop(1, '#0c0e14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric accent pin-stripe
  ctx.strokeStyle = 'rgba(245, 192, 108, 0.32)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, cx * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Brand emblem (pure self-hosted typography)
  ctx.fillStyle = 'rgba(245, 224, 185, 0.86)';
  ctx.font = '600 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PIANOVIS', cx, cy - 54);
  ctx.fillStyle = 'rgba(245, 192, 108, 0.65)';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('STUDIO ACOUSTIC SERIES', cx, cy - 22);

  // Port hole (with chrome reinforcement ring)
  const px = cx + 82;
  const py = cy + 78;
  ctx.fillStyle = '#07080c';
  ctx.beginPath();
  ctx.arc(px, py, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(px, py, 46, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, size, size);

  // Woven anti-slip grid texture
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, size, 3);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, 0, 3, size);
  }

  // Subtle woven trim border
  ctx.strokeStyle = 'rgba(217, 154, 67, 0.34)';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, size - 60, size - 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLabelSprite(
  text: string,
  accentHex: number,
  _maxAnisotropy = 4,
): THREE.Sprite {
  const scale = 2;
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  const accent = `#${accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, h - 20, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    opacity: 0.9,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.19, 0.0475, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function createTubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 12,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, dir.length());
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function createTripodStand(
  baseX: number,
  baseZ: number,
  topY: number,
  spreadRadius: number,
  chromeMat: THREE.Material,
  rubberMat: THREE.Material,
  poleRadius = 0.011,
  collarHeight = 0.24,
  yawOffset = Math.PI / 6,
): THREE.Group {
  const g = new THREE.Group();
  const baseY = RUG_TOP_Y;

  // Center vertical column
  const pole = createTubeBetween(
    new THREE.Vector3(baseX, baseY + 0.055, baseZ),
    new THREE.Vector3(baseX, topY, baseZ),
    poleRadius,
    chromeMat,
  );
  g.add(pole);

  // Lower tier sleeve & wingnut collars
  const collarTop = baseY + collarHeight;
  const collarMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(poleRadius * 1.9, poleRadius * 1.9, 0.036, 16),
    rubberMat,
  );
  collarMesh.position.set(baseX, collarTop, baseZ);
  g.add(collarMesh);

  const strutRing = new THREE.Mesh(
    new THREE.CylinderGeometry(poleRadius * 1.6, poleRadius * 1.6, 0.022, 16),
    chromeMat,
  );
  strutRing.position.set(baseX, baseY + 0.075, baseZ);
  g.add(strutRing);

  // Three legs landing precisely on RUG_TOP_Y
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + yawOffset;
    const footPos = new THREE.Vector3(
      baseX + Math.cos(ang) * spreadRadius,
      baseY + 0.012,
      baseZ + Math.sin(ang) * spreadRadius,
    );
    const hipPos = new THREE.Vector3(baseX, collarTop, baseZ);
    const braceAnchor = new THREE.Vector3(baseX, baseY + 0.075, baseZ);
    const legMid = hipPos.clone().lerp(footPos, 0.52);

    g.add(createTubeBetween(hipPos, footPos, 0.008, chromeMat, 10));
    g.add(createTubeBetween(braceAnchor, legMid, 0.0055, chromeMat, 8));

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.024, 12), rubberMat);
    foot.position.set(footPos.x, baseY + 0.012, footPos.z);
    g.add(foot);
  }

  return g;
}

function createCymbalGeometry(
  outerRadius: number,
  bellRadius: number,
  bellHeight: number,
  bowDrop: number,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 22;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const r = Math.max(0.006, u * outerRadius);
    let y: number;
    if (r < bellRadius) {
      const b = r / bellRadius;
      y = bellHeight * Math.cos(b * Math.PI * 0.5) ** 0.72;
    } else {
      const w = (r - bellRadius) / Math.max(0.001, outerRadius - bellRadius);
      y = -bowDrop * Math.pow(w, 1.35);
    }
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 48);
  // Map top-down planar UVs so concentric lathe texture centers perfectly on the bell!
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x / (outerRadius * 2) + 0.5, z / (outerRadius * 2) + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createDrumShellUnit(
  layout: DrumPieceLayout,
  woodMat: THREE.Material,
  chromeMat: THREE.Material,
  rubberMat: THREE.Material,
  headMat: THREE.Material,
  hitPieceId: DrumPieceId,
  hitMeshes: THREE.Object3D[],
  rippleByPiece: Partial<Record<DrumPieceId, DrumRippleHandle>>,
  lugCount: number,
  isFloorTom = false,
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Drum_${layout.id}`;
  g.position.set(layout.position.x, layout.position.y, layout.position.z);
  g.rotation.set(layout.rotation.x, layout.rotation.y, layout.rotation.z, 'XYZ');

  const r = layout.radius;
  const d = layout.depth;

  // Cylindrical lacquered wood shell (top edge at y = 0, bottom at y = -d)
  const shellGeo = new THREE.CylinderGeometry(r, r, d, 48, 1, true);
  const shell = new THREE.Mesh(shellGeo, woodMat);
  shell.position.y = -d * 0.5;
  g.add(shell);

  // Batter drumhead
  const headGeo = new THREE.CircleGeometry(r - 0.002, 48);
  headGeo.rotateX(-Math.PI / 2);
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 0.001;
  head.userData = { drumPiece: hitPieceId };
  g.add(head);
  hitMeshes.push(head);

  // Bottom resonant head
  const botHead = new THREE.Mesh(headGeo, headMat);
  botHead.rotation.x = Math.PI;
  botHead.position.y = -d + 0.001;
  g.add(botHead);

  // Top & bottom triple-flanged chrome hoops
  const hoopGeo = new THREE.TorusGeometry(r + 0.005, 0.009, 10, 48);
  hoopGeo.rotateX(Math.PI / 2);
  const topHoop = new THREE.Mesh(hoopGeo, chromeMat);
  topHoop.position.y = 0.004;
  if (layout.id === 'snare') {
    topHoop.userData = { drumPiece: 'rimshot' as DrumPieceId };
    hitMeshes.push(topHoop);
  }
  g.add(topHoop);

  const botHoop = new THREE.Mesh(hoopGeo, chromeMat);
  botHoop.position.y = -d - 0.002;
  g.add(botHoop);

  // Chrome tension lugs + rods
  const lugGeo = new THREE.BoxGeometry(0.016, 0.028, 0.016);
  const rodGeo = new THREE.CylinderGeometry(0.0028, 0.0028, d * 0.42, 6);
  for (let i = 0; i < lugCount; i++) {
    const ang = (i * Math.PI * 2) / lugCount;
    const lx = Math.cos(ang) * (r + 0.009);
    const lz = Math.sin(ang) * (r + 0.009);

    const lugTop = new THREE.Mesh(lugGeo, chromeMat);
    lugTop.position.set(lx, -d * 0.25, lz);
    lugTop.rotation.y = -ang;
    g.add(lugTop);

    const rodTop = new THREE.Mesh(rodGeo, chromeMat);
    rodTop.position.set(Math.cos(ang) * (r + 0.011), -d * 0.14, Math.sin(ang) * (r + 0.011));
    g.add(rodTop);

    if (isFloorTom || d > 0.16) {
      const lugBot = new THREE.Mesh(lugGeo, chromeMat);
      lugBot.position.set(lx, -d * 0.78, lz);
      lugBot.rotation.y = -ang;
      g.add(lugBot);

      const rodBot = new THREE.Mesh(rodGeo, chromeMat);
      rodBot.position.set(Math.cos(ang) * (r + 0.011), -d * 0.86, Math.sin(ang) * (r + 0.011));
      g.add(rodBot);
    }
  }

  // Soft acoustic shockwave ripple on drum head
  const rippleHandle = createSoftShockwaveRipple(r * 0.96, layout.colorHex, { renderOrder: 8 });
  rippleHandle.mesh.position.y = 0.006;
  g.add(rippleHandle.mesh);
  rippleByPiece[hitPieceId] = rippleHandle;

  // Separate soft rimshot wave around snare hoop
  if (layout.id === 'snare') {
    const rimHandle = createSoftShockwaveRipple(r * 1.12, DRUM_PIECES_LAYOUT.rimshot.colorHex, {
      isRim: true,
      renderOrder: 9,
    });
    rimHandle.mesh.position.y = 0.016;
    g.add(rimHandle.mesh);
    rippleByPiece.rimshot = rimHandle;
  }

  // Silence unused param warnings cleanly
  void rubberMat;
  return g;
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
      seenGeo.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const m of mats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      for (const val of Object.values(m)) {
        if (val && typeof val === 'object' && (val as THREE.Texture).isTexture) {
          const tex = val as THREE.Texture;
          if (!seenTex.has(tex)) {
            seenTex.add(tex);
            tex.dispose();
          }
        }
      }
      m.dispose();
    }
    const spr = obj as THREE.Sprite;
    if (spr.isSprite && spr.material) {
      if (spr.material.map && !seenTex.has(spr.material.map)) {
        seenTex.add(spr.material.map);
        spr.material.map.dispose();
      }
      if (!seenMat.has(spr.material)) {
        seenMat.add(spr.material);
        spr.material.dispose();
      }
    }
  });
}

function batchStaticKitMeshes(
  root: THREE.Group,
  excludedRoots: Set<THREE.Object3D>,
): void {
  root.updateMatrixWorld(true);

  const buckets = new Map<
    number,
    { mat: THREE.Material; meshes: THREE.Mesh[] }
  >();
  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;

  const visit = (node: THREE.Object3D): void => {
    if (excludedRoots.has(node)) return;
    const mesh = node as THREE.Mesh;
    if (
      mesh.isMesh &&
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      !(mesh as THREE.InstancedMesh).isInstancedMesh &&
      mesh.geometry &&
      mesh.material &&
      !Array.isArray(mesh.material) &&
      mesh.visible
    ) {
      const mat = mesh.material;
      let mid = matIds.get(mat);
      if (mid === undefined) {
        mid = nextMatId++;
        matIds.set(mat, mid);
      }
      let bucket = buckets.get(mid);
      if (!bucket) {
        bucket = {
          mat,
          meshes: [],
        };
        buckets.set(mid, bucket);
      }
      bucket.meshes.push(mesh);
    }
    for (let i = 0; i < node.children.length; i++) {
      visit(node.children[i]);
    }
  };
  visit(root);

  const removedGeos = new Set<THREE.BufferGeometry>();
  const keptGeos = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    // Intersect attribute keys across all meshes in this bucket so mergeGeometries never fails
    let commonAttrs: Set<string> | null = null;
    for (const m of bucket.meshes) {
      const keys = Object.keys(m.geometry.attributes);
      if (commonAttrs === null) {
        commonAttrs = new Set(keys);
      } else {
        for (const k of Array.from(commonAttrs)) {
          if (!m.geometry.attributes[k]) commonAttrs.delete(k);
        }
      }
    }
    if (!commonAttrs || !commonAttrs.has('position')) continue;

    const prepared: THREE.BufferGeometry[] = [];
    let ok = true;
    for (const m of bucket.meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const attrName of Object.keys(g.attributes)) {
        if (!commonAttrs.has(attrName)) {
          g.deleteAttribute(attrName);
        }
      }
      g.applyMatrix4(m.matrixWorld);
      prepared.push(g);
    }

    const merged = ok ? mergeGeometries(prepared, false) : null;
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    const batchedMesh = new THREE.Mesh(merged, bucket.mat);
    batchedMesh.name = 'DrumKitStaticBatch';
    root.add(batchedMesh);

    for (const m of bucket.meshes) {
      removedGeos.add(m.geometry);
      m.parent?.remove(m);
    }
  }

  // Dispose geometries that are no longer referenced by any surviving mesh in the kit
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) keptGeos.add(m.geometry);
  });
  for (const g of removedGeos) {
    if (!keptGeos.has(g)) g.dispose();
  }
}

/**
 * Builds the complete 9-piece acoustic drum kit, hardware stands, dual pedal assemblies,
 * throne, woven drum rug, procedural bronze cymbal textures, ripple rings, and floating labels.
 */
export function buildDrumKitMesh(
  theme: 'dark' | 'light' = 'dark',
  maxAnisotropy = 4,
): DrumKitHandles {
  const root = new THREE.Group();
  root.name = 'AcousticDrumKit9pc';
  const hitMeshes: THREE.Object3D[] = [];
  const rippleByPiece: Partial<Record<DrumPieceId, DrumRippleHandle>> = {};
  const cymbalPivots: Partial<Record<'hihat' | 'crash-left' | 'crash-right' | 'ride', THREE.Group>> = {};
  const labelSprites: THREE.Sprite[] = [];

  // Shared procedural PBR textures & materials
  const woodTex = createWoodShellTexture(maxAnisotropy);
  const snareHeadTex = createCoatedHeadTexture(true, maxAnisotropy);
  const tomHeadTex = createCoatedHeadTexture(false, maxAnisotropy);
  const kickFrontTex = createKickFrontHeadTexture(maxAnisotropy);
  const rugTex = createRugTexture(maxAnisotropy);
  const cymbalWarmTex = createCymbalLathingTextures('warm', maxAnisotropy);
  const cymbalBrightTex = createCymbalLathingTextures('bright', maxAnisotropy);
  // Roughness maps are unused under bright shadowless Phong shading; release them immediately.
  cymbalWarmTex.roughnessMap.dispose();
  cymbalBrightTex.roughnessMap.dispose();

  const woodMat = new THREE.MeshPhongMaterial({
    map: woodTex,
    specular: 0x6b5a4a,
    shininess: 88,
    emissive: 0x1a1410,
    emissiveIntensity: 0.14,
  });
  const chromeMat = new THREE.MeshPhongMaterial({
    color: 0xeaf0f6,
    specular: 0xffffff,
    shininess: 124,
    emissive: 0x5c6674,
    emissiveIntensity: 0.34,
  });
  const darkMetalMat = new THREE.MeshPhongMaterial({
    color: 0x5a687c,
    specular: 0xcbd5e1,
    shininess: 76,
    emissive: 0x202736,
    emissiveIntensity: 0.28,
  });
  const rubberMat = new THREE.MeshLambertMaterial({
    color: 0x1f2530,
  });
  const snareHeadMat = new THREE.MeshLambertMaterial({
    map: snareHeadTex,
  });
  const tomHeadMat = new THREE.MeshLambertMaterial({
    map: tomHeadTex,
  });
  const kickFrontMat = new THREE.MeshPhongMaterial({
    map: kickFrontTex,
    specular: 0x4b5563,
    shininess: 52,
    emissive: 0x1a1f2b,
    emissiveIntensity: 0.14,
  });
  const cymbalWarmMat = new THREE.MeshPhongMaterial({
    map: cymbalWarmTex.map,
    color: 0xe6c88a,
    specular: 0xffe4a0,
    shininess: 86,
    emissive: 0x453210,
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
  });
  const cymbalBrightMat = new THREE.MeshPhongMaterial({
    map: cymbalBrightTex.map,
    color: 0xf2dca4,
    specular: 0xfff0c0,
    shininess: 96,
    emissive: 0x4a3814,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const feltMat = new THREE.MeshLambertMaterial({
    color: 0xe8e4dc,
  });
  const leatherMat = new THREE.MeshPhongMaterial({
    color: 0x242934,
    specular: 0x555c6b,
    shininess: 48,
    emissive: 0x141820,
    emissiveIntensity: 0.22,
  });
  const rugMat = new THREE.MeshLambertMaterial({
    map: rugTex,
  });

  // --- 1. Woven Drum Rug (matte Lambert, renderOrder = 1 for Early-Z behind drum kit & drummer) ---
  const rugMesh = new THREE.Mesh(new THREE.BoxGeometry(RUG_WIDTH_X, RUG_TOP_Y, RUG_DEPTH_Z), rugMat);
  rugMesh.name = 'DrumRug';
  rugMesh.position.set(0, RUG_TOP_Y * 0.5, RUG_CENTER_Z);
  rugMesh.renderOrder = 1;
  root.add(rugMesh);

  // --- 2. Drum Throne ---
  const throneGroup = new THREE.Group();
  throneGroup.name = 'DrumThrone';
  throneGroup.add(
    createTripodStand(THRONE_POS_X, THRONE_POS_Z, THRONE_TOP_Y - 0.065, 0.24, chromeMat, rubberMat, 0.015, 0.16),
  );
  const seatMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(THRONE_RADIUS, THRONE_RADIUS * 0.96, 0.072, 36),
    leatherMat,
  );
  seatMesh.position.set(THRONE_POS_X, THRONE_TOP_Y - 0.036, THRONE_POS_Z);
  throneGroup.add(seatMesh);
  const seatPiping = new THREE.Mesh(
    new THREE.TorusGeometry(THRONE_RADIUS - 0.004, 0.005, 8, 36),
    new THREE.MeshPhongMaterial({
      color: 0xd97706,
      specular: 0xfde68a,
      shininess: 68,
      emissive: 0x4a2804,
      emissiveIntensity: 0.26,
    }),
  );
  seatPiping.rotation.x = Math.PI / 2;
  seatPiping.position.set(THRONE_POS_X, THRONE_TOP_Y - 0.004, THRONE_POS_Z);
  throneGroup.add(seatPiping);
  root.add(throneGroup);

  // --- 3. 22" Kick Drum ---
  const kickGroup = new THREE.Group();
  kickGroup.name = 'Drum_kick';
  kickGroup.position.set(KICK_CENTER_X, KICK_CENTER_Y, KICK_CENTER_Z);

  const kickShell = new THREE.Mesh(
    new THREE.CylinderGeometry(KICK_RADIUS, KICK_RADIUS, KICK_DEPTH, 56, 1, true),
    woodMat,
  );
  kickShell.rotation.x = Math.PI / 2;
  kickGroup.add(kickShell);

  // Wood hoops with chrome inlay
  for (const hz of [-KICK_DEPTH * 0.5 - 0.012, KICK_DEPTH * 0.5 + 0.012]) {
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(KICK_RADIUS + 0.006, 0.018, 12, 56),
      woodMat,
    );
    hoop.position.z = hz;
    hoop.scale.set(1, 1, 1.35);
    kickGroup.add(hoop);
  }

  // Front resonant head (facing -Z audience)
  const frontHead = new THREE.Mesh(new THREE.CircleGeometry(KICK_RADIUS - 0.002, 56), kickFrontMat);
  frontHead.rotation.y = Math.PI;
  frontHead.position.z = -KICK_DEPTH * 0.5 - 0.001;
  frontHead.userData = { drumPiece: 'kick' as DrumPieceId };
  kickGroup.add(frontHead);

  // Batter head (facing +Z drummer)
  const kickHeadMesh = new THREE.Mesh(
    new THREE.CircleGeometry(KICK_RADIUS - 0.002, 56),
    tomHeadMat,
  );
  kickHeadMesh.position.z = KICK_DEPTH * 0.5 + 0.001;
  kickHeadMesh.userData = { drumPiece: 'kick' as DrumPieceId };
  kickGroup.add(kickHeadMesh);
  hitMeshes.push(kickHeadMesh, frontHead);

  // Center impact patch (Falam slam dot)
  const patch = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 24),
    new THREE.MeshLambertMaterial({ color: 0xe2dcd0 }),
  );
  patch.position.z = KICK_DEPTH * 0.5 + 0.0025;
  kickGroup.add(patch);

  // Tension claws & lugs around perimeter
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI * 2) / 10 + Math.PI / 10;
    const lx = Math.cos(ang) * (KICK_RADIUS + 0.014);
    const ly = Math.sin(ang) * (KICK_RADIUS + 0.014);
    for (const lz of [-KICK_DEPTH * 0.34, KICK_DEPTH * 0.34]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.036), chromeMat);
      lug.position.set(lx, ly, lz);
      lug.rotation.z = ang;
      kickGroup.add(lug);
    }
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, KICK_DEPTH + 0.04, 6),
      chromeMat,
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(Math.cos(ang) * (KICK_RADIUS + 0.018), Math.sin(ang) * (KICK_RADIUS + 0.018), 0);
    kickGroup.add(rod);
  }

  // Kick soft shockwave on batter head
  const kickRippleHandle = createSoftShockwaveRipple(0.24, DRUM_PIECES_LAYOUT.kick.colorHex, {
    vertical: true,
    renderOrder: 8,
  });
  kickRippleHandle.mesh.position.z = KICK_DEPTH * 0.5 + 0.006;
  kickGroup.add(kickRippleHandle.mesh);
  rippleByPiece.kick = kickRippleHandle;

  root.add(kickGroup);

  // Kick telescopic spurs firmly planted on rug (aligned to KICK_CENTER_X)
  for (const side of [-1, 1]) {
    const mount = new THREE.Vector3(
      KICK_CENTER_X + side * (KICK_RADIUS + 0.01),
      KICK_CENTER_Y - 0.06,
      KICK_CENTER_Z - 0.14,
    );
    const foot = new THREE.Vector3(
      KICK_CENTER_X + side * (KICK_RADIUS + 0.14),
      RUG_TOP_Y + 0.012,
      KICK_CENTER_Z - 0.24,
    );
    root.add(createTubeBetween(mount, foot, 0.009, chromeMat, 10));
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.024, 10), rubberMat);
    tip.position.set(foot.x, RUG_TOP_Y + 0.012, foot.z);
    root.add(tip);
  }

  // --- 4. Dual-Post Kick Pedal Assembly (aligned to KICK_PEDAL_X) ---
  const kickPedalGroup = new THREE.Group();
  kickPedalGroup.name = 'KickPedalAssembly';
  const kpBase = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.012, 0.305), darkMetalMat);
  kpBase.position.set(KICK_PEDAL_X, RUG_TOP_Y + 0.006, 0.06);
  kickPedalGroup.add(kpBase);

  // Twin vertical chrome posts
  for (const px of [-0.056, 0.056]) {
    kickPedalGroup.add(
      createTubeBetween(
        new THREE.Vector3(KICK_PEDAL_X + px, RUG_TOP_Y + 0.012, -0.042),
        new THREE.Vector3(KICK_PEDAL_X + px, KICK_AXLE_POS.y, -0.042),
        0.009,
        chromeMat,
        10,
      ),
    );
  }
  // Horizontal drive shaft & cam wheel
  const axle = createTubeBetween(
    new THREE.Vector3(KICK_PEDAL_X - 0.062, KICK_AXLE_POS.y, KICK_AXLE_POS.z),
    new THREE.Vector3(KICK_PEDAL_X + 0.062, KICK_AXLE_POS.y, KICK_AXLE_POS.z),
    0.006,
    chromeMat,
    10,
  );
  kickPedalGroup.add(axle);

  // Return spring on right post
  const springMesh = createTubeBetween(
    new THREE.Vector3(KICK_PEDAL_X + 0.064, RUG_TOP_Y + 0.035, -0.042),
    new THREE.Vector3(KICK_PEDAL_X + 0.064, KICK_AXLE_POS.y - 0.012, -0.042),
    0.0065,
    chromeMat,
    10,
  );
  kickPedalGroup.add(springMesh);

  // Rotating footboard pivot (at heel hinge)
  const kickPedalPivot = new THREE.Group();
  kickPedalPivot.position.copy(KICK_PEDAL_HINGE_POS);
  const footboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.01, KICK_PEDAL_LENGTH),
    new THREE.MeshPhongMaterial({
      color: 0xb0bdd0,
      specular: 0xffffff,
      shininess: 100,
      emissive: 0x3b4656,
      emissiveIntensity: 0.28,
    }),
  );
  footboard.position.set(0, 0.005, -KICK_PEDAL_LENGTH * 0.5);
  kickPedalPivot.add(footboard);
  const gripStrip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, KICK_PEDAL_LENGTH * 0.55), rubberMat);
  gripStrip.position.set(0, 0.006, -KICK_PEDAL_LENGTH * 0.45);
  kickPedalPivot.add(gripStrip);
  kickPedalPivot.rotation.x = KICK_PEDAL_REST_ANGLE;
  kickPedalGroup.add(kickPedalPivot);

  // Drive chain linking footboard toe to axle cam (aligned to KICK_PEDAL_X)
  const kickChainMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.005), darkMetalMat);
  kickChainMesh.position.set(
    KICK_PEDAL_X,
    (KICK_AXLE_POS.y + KICK_PEDAL_HINGE_POS.y + 0.06) * 0.5,
    -0.042,
  );
  kickPedalGroup.add(kickChainMesh);

  // Rotating beater hub & white felt beater head
  const kickBeaterPivot = new THREE.Group();
  kickBeaterPivot.position.copy(KICK_AXLE_POS);
  const beaterCam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 16), darkMetalMat);
  beaterCam.rotation.z = Math.PI / 2;
  kickBeaterPivot.add(beaterCam);
  const beaterRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0038, 0.0038, KICK_BEATER_LENGTH, 8),
    chromeMat,
  );
  beaterRod.position.set(0, KICK_BEATER_LENGTH * 0.5, 0);
  kickBeaterPivot.add(beaterRod);
  const beaterFelt = new THREE.Mesh(
    new THREE.CylinderGeometry(KICK_BEATER_FELT_RADIUS, KICK_BEATER_FELT_RADIUS, 0.042, 18),
    feltMat,
  );
  beaterFelt.rotation.x = Math.PI / 2;
  beaterFelt.position.set(0, KICK_BEATER_LENGTH, 0);
  kickBeaterPivot.add(beaterFelt);
  kickBeaterPivot.rotation.x = KICK_BEATER_REST_ANGLE;
  kickPedalGroup.add(kickBeaterPivot);

  root.add(kickPedalGroup);

  // --- 5. 14" Snare Drum & Tripod Stand ---
  const snareLayout = DRUM_PIECES_LAYOUT.snare;
  const snareMesh = createDrumShellUnit(
    snareLayout,
    chromeMat, // crisp brushed steel/chrome snare shell!
    chromeMat,
    rubberMat,
    snareHeadMat,
    'snare',
    hitMeshes,
    rippleByPiece,
    8,
  );
  root.add(snareMesh);
  root.add(
    createTripodStand(
      snareLayout.position.x,
      snareLayout.position.z,
      snareLayout.position.y - snareLayout.depth - 0.015,
      0.165,
      chromeMat,
      rubberMat,
      0.012,
      0.18,
      0.960, // 55° oriented to clear both kick and hi-hat pedals & shoes (>= 4 cm)
    ),
  );
  // Basket arms cradling snare bottom hoop
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + 0.4;
    const hub = new THREE.Vector3(
      snareLayout.position.x,
      snareLayout.position.y - snareLayout.depth - 0.025,
      snareLayout.position.z,
    );
    const tip = new THREE.Vector3(
      snareLayout.position.x + Math.cos(ang) * (snareLayout.radius + 0.008),
      snareLayout.position.y - snareLayout.depth + 0.01,
      snareLayout.position.z + Math.sin(ang) * (snareLayout.radius + 0.008),
    );
    root.add(createTubeBetween(hub, tip, 0.006, chromeMat, 8));
  }

  // --- 6. 10" High Tom & 12" Mid Tom + Bass Drum Mount ---
  const tomHighLayout = DRUM_PIECES_LAYOUT['tom-high'];
  const tomMidLayout = DRUM_PIECES_LAYOUT['tom-mid'];
  root.add(
    createDrumShellUnit(tomHighLayout, woodMat, chromeMat, rubberMat, tomHeadMat, 'tom-high', hitMeshes, rippleByPiece, 6),
  );
  root.add(
    createDrumShellUnit(tomMidLayout, woodMat, chromeMat, rubberMat, tomHeadMat, 'tom-mid', hitMeshes, rippleByPiece, 6),
  );
  // Chrome twin-tom mount anchored cleanly to top of bass drum (aligned to KICK_CENTER_X)
  const tomPostBase = new THREE.Vector3(KICK_CENTER_X, KICK_CENTER_Y + KICK_RADIUS - 0.01, KICK_CENTER_Z + 0.04);
  const tomPostTop = new THREE.Vector3(KICK_CENTER_X, 0.80, KICK_CENTER_Z + 0.04);
  root.add(createTubeBetween(tomPostBase, tomPostTop, 0.013, chromeMat, 12));
  const postBasePlate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.07), chromeMat);
  postBasePlate.position.copy(tomPostBase).add(new THREE.Vector3(0, 0.01, 0));
  root.add(postBasePlate);
  // L-arms connecting post to both toms
  root.add(
    createTubeBetween(
      tomPostTop,
      new THREE.Vector3(tomHighLayout.position.x + 0.04, tomHighLayout.position.y - 0.09, tomHighLayout.position.z),
      0.0085,
      chromeMat,
      10,
    ),
  );
  root.add(
    createTubeBetween(
      tomPostTop,
      new THREE.Vector3(tomMidLayout.position.x - 0.04, tomMidLayout.position.y - 0.09, tomMidLayout.position.z),
      0.0085,
      chromeMat,
      10,
    ),
  );

  // --- 7. 16" Floor Tom + 3 Chrome Legs ---
  const floorLayout = DRUM_PIECES_LAYOUT['tom-floor'];
  root.add(
    createDrumShellUnit(floorLayout, woodMat, chromeMat, rubberMat, tomHeadMat, 'tom-floor', hitMeshes, rippleByPiece, 8, true),
  );
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + 0.35;
    const mount = new THREE.Vector3(
      floorLayout.position.x + Math.cos(ang) * (floorLayout.radius + 0.012),
      floorLayout.position.y - floorLayout.depth * 0.62,
      floorLayout.position.z + Math.sin(ang) * (floorLayout.radius + 0.012),
    );
    const foot = new THREE.Vector3(
      floorLayout.position.x + Math.cos(ang) * (floorLayout.radius + 0.038),
      RUG_TOP_Y + 0.012,
      floorLayout.position.z + Math.sin(ang) * (floorLayout.radius + 0.038),
    );
    root.add(createTubeBetween(mount, foot, 0.007, chromeMat, 10));
    const rubberFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.024, 10), rubberMat);
    rubberFoot.position.set(foot.x, RUG_TOP_Y + 0.012, foot.z);
    root.add(rubberFoot);
  }

  // --- 8. 14" Hi-Hat (Linked Upper/Lower Cymbals + Left Pedal, swivel legs clear footboard) ---
  root.add(
    createTripodStand(
      HIHAT_POS_X,
      HIHAT_POS_Z,
      HIHAT_POS_Y - 0.008,
      0.21,
      chromeMat,
      rubberMat,
      0.012,
      0.28,
      4.35, // symmetric 120° swivel gap facing hi-hat pedal & left shoe
    ),
  );
  const hihatPullRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0038, 0.0038, 0.24, 10),
    chromeMat,
  );
  hihatPullRod.position.set(HIHAT_POS_X, HIHAT_POS_Y + 0.08, HIHAT_POS_Z);
  root.add(hihatPullRod);

  const hihatPivot = new THREE.Group();
  hihatPivot.name = 'CymbalPivot_hihat';
  hihatPivot.position.set(HIHAT_POS_X, HIHAT_POS_Y, HIHAT_POS_Z);
  cymbalPivots.hihat = hihatPivot;

  const hhGeo = createCymbalGeometry(0.1778, 0.042, 0.016, 0.008);
  const hhBot = new THREE.Mesh(hhGeo, cymbalWarmMat);
  hhBot.rotation.x = Math.PI;
  hhBot.position.y = -0.002;
  hihatPivot.add(hhBot);

  const hihatTopGroup = new THREE.Group();
  const hhTop = new THREE.Mesh(hhGeo, cymbalBrightMat);
  hhTop.userData = { drumPiece: 'hihat-closed' as DrumPieceId };
  hihatTopGroup.add(hhTop);
  hitMeshes.push(hhTop);

  // Chrome clutch nut
  const hhClutch = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.032, 14), chromeMat);
  hhClutch.position.y = 0.022;
  hihatTopGroup.add(hhClutch);

  // Soft shockwave for closed, open & pedal hi-hat
  const hhRippleHandle = createSoftShockwaveRipple(0.20, DRUM_PIECES_LAYOUT['hihat-closed'].colorHex, {
    renderOrder: 9,
  });
  hhRippleHandle.mesh.position.y = 0.016;
  hihatTopGroup.add(hhRippleHandle.mesh);
  rippleByPiece['hihat-closed'] = hhRippleHandle;
  rippleByPiece['hihat-open'] = hhRippleHandle;
  rippleByPiece['hihat-pedal'] = hhRippleHandle;

  hihatTopGroup.position.y = 0.012;
  hihatPivot.add(hihatTopGroup);
  root.add(hihatPivot);

  // Left-foot hi-hat pedal assembly oriented toward column
  const hhPedalGroup = new THREE.Group();
  hhPedalGroup.name = 'HiHatPedalAssembly';
  hhPedalGroup.position.copy(HIHAT_PEDAL_HINGE_POS);
  hhPedalGroup.rotation.y = HIHAT_PEDAL_YAW;

  const hhPedalBase = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.012, HIHAT_PEDAL_LENGTH + 0.04), darkMetalMat);
  hhPedalBase.position.set(0, -0.008, -HIHAT_PEDAL_LENGTH * 0.5);
  hhPedalGroup.add(hhPedalBase);

  const hihatPedalPivot = new THREE.Group();
  const hhFootboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.01, HIHAT_PEDAL_LENGTH),
    new THREE.MeshPhongMaterial({
      color: 0xb0bdd0,
      specular: 0xffffff,
      shininess: 100,
      emissive: 0x3b4656,
      emissiveIntensity: 0.28,
    }),
  );
  hhFootboard.position.set(0, 0.005, -HIHAT_PEDAL_LENGTH * 0.5);
  hihatPedalPivot.add(hhFootboard);
  const hhGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, HIHAT_PEDAL_LENGTH * 0.55), rubberMat);
  hhGrip.position.set(0, 0.006, -HIHAT_PEDAL_LENGTH * 0.45);
  hihatPedalPivot.add(hhGrip);
  hihatPedalPivot.rotation.x = HIHAT_PEDAL_CLOSED_ANGLE;
  hhPedalGroup.add(hihatPedalPivot);

  const hihatChainMesh = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.095, 0.005), darkMetalMat);
  hihatChainMesh.position.set(0, 0.068, -HIHAT_PEDAL_LENGTH);
  hhPedalGroup.add(hihatChainMesh);

  root.add(hhPedalGroup);

  // --- 9. Boom Cymbals: Crash Left 16", Ride 20", Crash Right 18" ---
  const addBoomCymbal = (
    key: 'crash-left' | 'crash-right' | 'ride',
    pieceId: DrumPieceId,
    standX: number,
    standZ: number,
    bellRadius: number,
    bellHeight: number,
    bowDrop: number,
    mat: THREE.Material,
  ) => {
    const layout = DRUM_PIECES_LAYOUT[pieceId];
    const standTopY = layout.position.y - 0.08;
    root.add(createTripodStand(standX, standZ, standTopY, 0.24, chromeMat, rubberMat, 0.011, 0.22));
    // Compact boom arm with tilter clamp and short counterweight tail
    const standTop = new THREE.Vector3(standX, standTopY, standZ);
    const pivotPos = new THREE.Vector3(layout.position.x, layout.position.y, layout.position.z);
    const boomDir = new THREE.Vector3().subVectors(pivotPos, standTop).normalize();
    const boomTail = standTop.clone().addScaledVector(boomDir, -0.09);

    const clampMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.034, 14),
      darkMetalMat,
    );
    clampMesh.position.copy(standTop);
    root.add(clampMesh);
    root.add(createTubeBetween(boomTail, pivotPos, 0.0075, chromeMat, 10));
    const counterWeight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12),
      rubberMat,
    );
    counterWeight.position.copy(boomTail);
    counterWeight.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), boomDir);
    root.add(counterWeight);

    const pivot = new THREE.Group();
    pivot.name = `CymbalPivot_${key}`;
    pivot.position.copy(pivotPos);
    pivot.rotation.set(layout.rotation.x, layout.rotation.y, layout.rotation.z, 'XYZ');

    const cymGeo = createCymbalGeometry(layout.radius, bellRadius, bellHeight, bowDrop);
    const cymMesh = new THREE.Mesh(cymGeo, mat);
    cymMesh.userData = { drumPiece: pieceId };
    pivot.add(cymMesh);
    hitMeshes.push(cymMesh);

    // Top felt + chrome wingnut
    const topFelt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 14), feltMat);
    topFelt.position.y = bellHeight + 0.007;
    pivot.add(topFelt);
    const wingnut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.022, 12), chromeMat);
    wingnut.position.y = bellHeight + 0.02;
    pivot.add(wingnut);

    // Soft acoustic shockwave across cymbal bow
    const rippleHandle = createSoftShockwaveRipple(layout.radius * 0.96, layout.colorHex, {
      renderOrder: 9,
    });
    rippleHandle.mesh.position.y = 0.014;
    pivot.add(rippleHandle.mesh);
    rippleByPiece[pieceId] = rippleHandle;

    if (key === 'ride') {
      // Dedicated Ride Bell target hitbox + focused bell glow shockwave
      const bellHit = new THREE.Mesh(
        new THREE.SphereGeometry(bellRadius * 0.96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      bellHit.position.y = 0.004;
      bellHit.userData = { drumPiece: 'ride-bell' as DrumPieceId };
      pivot.add(bellHit);
      hitMeshes.push(bellHit);

      const bellHandle = createSoftShockwaveRipple(
        bellRadius * 1.45,
        DRUM_PIECES_LAYOUT['ride-bell'].colorHex,
        { renderOrder: 10 },
      );
      bellHandle.mesh.position.y = bellHeight + 0.008;
      pivot.add(bellHandle.mesh);
      rippleByPiece['ride-bell'] = bellHandle;
    }

    cymbalPivots[key] = pivot;
    root.add(pivot);
  };

  addBoomCymbal('crash-left', 'crash-left', -0.54, -0.32, 0.052, 0.026, CYMBAL_RIM_DROP, cymbalBrightMat);
  addBoomCymbal('ride', 'ride', 0.66, -0.14, 0.068, RIDE_BELL_LIFT, CYMBAL_RIM_DROP * 1.1, cymbalWarmMat);
  addBoomCymbal('crash-right', 'crash-right', 0.53, -0.39, 0.056, 0.028, CYMBAL_RIM_DROP, cymbalBrightMat);

  // --- 10. Floating Piece Labels (outer-perimeter anchors prevent covering cymbal bows & drums) ---
  const labelPieces: readonly DrumPieceId[] = [
    'kick',
    'snare',
    'hihat-closed',
    'tom-high',
    'tom-mid',
    'tom-floor',
    'crash-left',
    'ride',
    'crash-right',
  ];
  for (const id of labelPieces) {
    const layout = DRUM_PIECES_LAYOUT[id];
    const sprite = createLabelSprite(layout.label, layout.colorHex, maxAnisotropy);
    const anchor = DRUM_LABEL_BASE_ANCHORS[id] ?? {
      x: layout.position.x,
      y: layout.position.y + 0.16,
      z: layout.position.z,
    };
    sprite.position.set(anchor.x, anchor.y, anchor.z);
    sprite.userData = {
      labelPieceId: id,
      baseAnchor: new THREE.Vector3(anchor.x, anchor.y, anchor.z),
    };
    labelSprites.push(sprite);
    root.add(sprite);
  }

  const setTheme = (nextTheme: 'dark' | 'light') => {
    const isLight = nextTheme === 'light';
    rugMat.color.setHex(isLight ? 0x6b7280 : 0xffffff);
    chromeMat.emissiveIntensity = isLight ? 0.22 : 0.32;
    cymbalWarmMat.emissiveIntensity = isLight ? 0.14 : 0.22;
    cymbalBrightMat.emissiveIntensity = isLight ? 0.16 : 0.24;
    const nextBlending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const [pieceId, handle] of Object.entries(rippleByPiece)) {
      if (!handle) continue;
      handle.material.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
      if (handle.material.blending !== nextBlending) {
        handle.material.blending = nextBlending;
        handle.material.needsUpdate = true;
      }
      if (isLight) {
        const darkTone =
          pieceId.startsWith('hihat') || pieceId.startsWith('crash') || pieceId.startsWith('ride')
            ? 0xc2410c
            : pieceId === 'snare' || pieceId === 'rimshot'
              ? 0x0369a1
              : pieceId === 'kick'
                ? 0xb45309
                : 0x0f766e;
        handle.material.uniforms.uColor.value.setHex(darkTone);
      } else {
        handle.material.uniforms.uColor.value.copy(handle.baseColor);
      }
    }
  };
  setTheme(theme);

  const setLabelsVisible = (visible: boolean) => {
    for (const spr of labelSprites) {
      spr.visible = visible;
    }
  };

  // Batch static non-interactive drum hardware/shells by material to cut draw calls (~311 -> ~70)
  const excludedFromBatch = new Set<THREE.Object3D>([
    ...hitMeshes,
    ...labelSprites,
    hihatTopGroup,
    hihatPullRod,
    kickBeaterPivot,
    kickPedalPivot,
    kickChainMesh,
    hihatPedalPivot,
    hihatChainMesh,
    kickHeadMesh,
  ]);
  for (const pivot of Object.values(cymbalPivots)) {
    if (pivot) excludedFromBatch.add(pivot);
  }
  for (const handle of Object.values(rippleByPiece)) {
    if (handle) excludedFromBatch.add(handle.mesh);
  }
  batchStaticKitMeshes(root, excludedFromBatch);

  return {
    root,
    hitMeshes,
    rippleByPiece,
    cymbalPivots,
    hihatTopGroup,
    hihatPullRod,
    kickBeaterPivot,
    kickPedalPivot,
    kickChainMesh,
    hihatPedalPivot,
    hihatChainMesh,
    kickHeadMesh,
    labelSprites,
    setTheme,
    setLabelsVisible,
    dispose: () => disposeObjectSubtree(root),
  };
}
