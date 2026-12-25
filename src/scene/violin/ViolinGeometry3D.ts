import * as THREE from 'three';
import type {
  ManualViolinNote,
  ViolinNotePlan,
  ViolinStringIndex,
  ViolinStringName,
  ViolinVisualizerSettings,
} from '../../types/violin';
import {
  cloneModelSharingResources,
  getCachedViolinModelTemplate,
  isSharedViolinResource,
} from '../../utils/violinModelCache';
import {
  computeViolinBowPhysics,
  sampleBowWeightProfile,
} from '../../utils/violinBowPhysics';
import { convertStandardToBrightPhong } from '../shared/brightPhongMaterial';

/** Open violin string MIDI pitches: G3, D4, A4, E5. */
export const VIOLIN_OPEN_MIDI: readonly [number, number, number, number] = [55, 62, 69, 76];
export const VIOLIN_STRING_NAMES: readonly [
  ViolinStringName,
  ViolinStringName,
  ViolinStringName,
  ViolinStringName,
] = ['G', 'D', 'A', 'E'];

/** Distinct jewel-toned string palette for G, D, A, E. */
export const VIOLIN_STRING_COLORS: readonly [number, number, number, number] = [
  0xf59e0b, // G: warm amber gold
  0x10b981, // D: emerald teal
  0x38bdf8, // A: sapphire sky
  0xc084fc, // E: luminous violet
];

export const VIOLIN_STRING_HEX: readonly [string, string, string, string] = [
  '#f59e0b',
  '#10b981',
  '#38bdf8',
  '#c084fc',
];

/**
 * Exact measured coordinate constants for `/models/violin/violin.glb`
 * normalized to 6.0 world units total length (1 unit ≈ 10 cm), centered at origin.
 * Scroll points toward -Z; chinrest/tailpiece toward +Z;
 * strings G -> D -> A -> E run left (-X) to right (+X); top plate faces +Y.
 */
export const VIOLIN_TARGET_LENGTH = 6.0;
export const NUT_Z = -1.9604;
export const BRIDGE_Z = 1.3440;
export const SCALE_LENGTH = BRIDGE_Z - NUT_Z; // 3.3044 units
export const FINGERBOARD_END_Z = 0.74;
export const BOW_CONTACT_Z = 1.05; // sweet spot between fingerboard end & bridge

export const STRING_NUT_X: readonly [number, number, number, number] = [
  -0.0834, -0.0265, 0.0374, 0.0853,
];
export const STRING_NUT_Y: readonly [number, number, number, number] = [
  0.0509, 0.0599, 0.0601, 0.0507,
];

export const STRING_BRIDGE_X: readonly [number, number, number, number] = [
  -0.1850, -0.0653, 0.0658, 0.1861,
];
export const STRING_BRIDGE_Y: readonly [number, number, number, number] = [
  0.4581, 0.4952, 0.4954, 0.4574,
];

/** String plane tilt angles (radians around Z) matching the arched bridge tangents for G, D, A, E. */
const STRING_BOW_TILT_ANGLES: readonly [number, number, number, number] = [
  0.34, // G: frog (+X) high, tip (-X) low
  0.11, // D: slight upward tilt toward frog
  -0.11, // A: slight downward tilt toward frog
  -0.34, // E: frog (+X) low, tip (-X) high
];

/** Approximate first-finger semitone offset for left-hand positions 1..7. */
const POSITION_BASE_SEMITONES: readonly number[] = [2, 4, 5, 7, 9, 10, 12];

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Exact logarithmic pitch spacing from nut to bridge: L * (1 - 2^(-n/12)). */
export function getSemitoneZ(semitoneOffset: number): number {
  const n = Math.max(0, semitoneOffset);
  return NUT_Z + SCALE_LENGTH * (1 - Math.pow(2, -n / 12));
}

/** Inverse logarithmic mapping from world Z along fingerboard to semitone offset. */
export function getZToSemitone(z: number): number {
  const t = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 0.86);
  return -12 * Math.log2(1 - t);
}

/** Interpolate exact 3D point on a vibrating string for normalized t in [0..1] (0=nut, 1=bridge). */
export function getStringPointAtT(
  stringIndex: ViolinStringIndex,
  t: number,
  out: THREE.Vector3 = new THREE.Vector3(),
): THREE.Vector3 {
  const u = clamp(t, 0, 1);
  const x =
    STRING_NUT_X[stringIndex] + (STRING_BRIDGE_X[stringIndex] - STRING_NUT_X[stringIndex]) * u;
  const y =
    STRING_NUT_Y[stringIndex] + (STRING_BRIDGE_Y[stringIndex] - STRING_NUT_Y[stringIndex]) * u;
  const z = NUT_Z + SCALE_LENGTH * u;
  return out.set(x, y, z);
}

/** Exact 3D point on a string at a given world Z between nut and bridge. */
export function getStringPointAtZ(
  stringIndex: ViolinStringIndex,
  z: number,
  out: THREE.Vector3 = new THREE.Vector3(),
): THREE.Vector3 {
  return getStringPointAtT(stringIndex, (z - NUT_Z) / SCALE_LENGTH, out);
}

/** Exact 3D point on a string at a given semitone offset above the open string. */
export function getStringPointAtSemitone(
  stringIndex: ViolinStringIndex,
  semitoneOffset: number,
  out: THREE.Vector3 = new THREE.Vector3(),
): THREE.Vector3 {
  const t = 1 - Math.pow(2, -Math.max(0, semitoneOffset) / 12);
  return getStringPointAtT(stringIndex, t, out);
}

/** Bow plane tilt angle (radians around Z) supporting fractional indices for double stops. */
export function getStringBowTiltAngle(stringIndexFloat: number): number {
  const clamped = clamp(stringIndexFloat, 0, 3);
  const lo = Math.floor(clamped);
  const hi = Math.min(3, lo + 1);
  const frac = clamped - lo;
  return (
    STRING_BOW_TILT_ANGLES[lo] +
    (STRING_BOW_TILT_ANGLES[hi] - STRING_BOW_TILT_ANGLES[lo]) * frac
  );
}

/** Semitone range [start, end] spanned by left-hand position (1..7). */
export function getPositionSemitoneRange(position: number): [number, number] {
  const idx = clamp(Math.round(position) - 1, 0, POSITION_BASE_SEMITONES.length - 1);
  const base = POSITION_BASE_SEMITONES[idx];
  return [Math.max(0.5, base - 0.55), base + 5.3];
}

/** Fingerboard top surface Y at normalized fingerboard coordinate u in [0..1] (0=nut, 1=fb end). */
export function getFingerboardSurfaceY(z: number): number {
  const u = clamp((z - NUT_Z) / (FINGERBOARD_END_Z - NUT_Z), 0, 1);
  return 0.044 + u * 0.340;
}

/** Fingerboard slope pitch angle (radians around X). */
export const FINGERBOARD_SLOPE_ANGLE = -Math.atan2(0.340, FINGERBOARD_END_Z - NUT_Z);

/** Create crisp circular badge CanvasTexture for finger numbers 0..4 and string labels G/D/A/E. */
function createBadgeTexture(
  label: string,
  accentHex: string,
  bgHex: string,
  textHex = '#ffffff',
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
  ctx.fillStyle = bgHex;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.font = '700 64px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, size / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Create understated position numeral tag ("Pos I" .. "Pos VII"). */
function createPositionBadgeTexture(position: number): THREE.CanvasTexture {
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const text = `Pos ${romans[clamp(position - 1, 0, 6)]}`;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 88);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.68)';
  ctx.lineWidth = 4;
  const r = 22;
  ctx.beginPath();
  ctx.moveTo(16 + r, 12);
  ctx.lineTo(240 - r, 12);
  ctx.quadraticCurveTo(240, 12, 240, 12 + r);
  ctx.lineTo(240, 76 - r);
  ctx.quadraticCurveTo(240, 76, 240 - r, 76);
  ctx.lineTo(16 + r, 76);
  ctx.quadraticCurveTo(16, 76, 16, 76 - r);
  ctx.lineTo(16, 12 + r);
  ctx.quadraticCurveTo(16, 12, 16 + r, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = '700 38px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FingerMarkerSlot {
  group: THREE.Group;
  padMesh: THREE.Mesh;
  padMat: THREE.MeshLambertMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  lastBadgeKey: string;
}

const VIOLIN_LABEL_BILLBOARD_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec2 aSize;
  attribute vec4 aUvRect;

  varying vec2 vUv;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aCenter, 1.0);
    mvCenter.xy += position.xy * aSize;
    vUv = aUvRect.xy + uv * aUvRect.zw;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const VIOLIN_LABEL_BILLBOARD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const VIOLIN_STRING_VERTEX_SHADER = /* glsl */ `
  attribute float aStringU;
  attribute vec2 aStringRadial;
  uniform vec3 uNutPos;
  uniform vec3 uBridgePos;
  uniform vec2 uTangent;
  uniform float uStopT;
  uniform float uAmp;
  uniform float uPhase;

  void main() {
    float t = mix(uStopT, 1.0, aStringU);
    vec3 center = mix(uNutPos, uBridgePos, t);
    float env1 = sin(3.14159265359 * aStringU);
    float env2 = sin(6.28318530718 * aStringU);
    float disp = uAmp * (env1 * sin(uPhase) + env2 * sin(uPhase * 2.07) * 0.24);
    vec3 displaced = center + vec3(
      aStringRadial.x + disp * uTangent.x,
      aStringRadial.y + disp * uTangent.y,
      0.0
    );
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const VIOLIN_STRING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    gl_FragColor = vec4(uColor, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface StringVisual {
  stringIndex: ViolinStringIndex;
  vibratingMesh: THREE.Mesh;
  vibratingGeom: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  energy: number;
  stopT: number;
  vibPhase: number;
}

const STRING_SEGMENTS = 48;
const STRING_RADIAL_SEGS = 6;
const FINGER_POOL_SIZE = 8;

export class ViolinGeometry3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly glbRoot = new THREE.Group();
  private readonly glbMaterials: THREE.MeshPhongMaterial[] = [];
  private disposed = false;

  private readonly strings: StringVisual[] = [];
  private readonly interactiveMeshes: THREE.Object3D[] = [];
  private readonly stringLabelGroup = new THREE.Group();
  private readonly fingerMarkersGroup = new THREE.Group();
  private readonly fingerSlots: FingerMarkerSlot[] = [];
  private readonly openNutRings: THREE.Mesh[] = [];
  private readonly badgeTextures = new Map<string, THREE.CanvasTexture>();

  // Subtle left-hand position 1..7 edge bracket along G-string side of fingerboard
  private readonly positionGuideGroup = new THREE.Group();
  private readonly positionBracketMesh: THREE.Mesh;
  private readonly positionBracketMat: THREE.MeshBasicMaterial;
  private readonly positionLabelSprite: THREE.Sprite;
  private readonly positionLabelMat: THREE.SpriteMaterial;
  private readonly positionTextures: THREE.CanvasTexture[] = [];
  private currentGuideZ = -1.35;
  private currentGuideLen = 0.72;
  private currentGuideOpacity = 0;
  private lastPositionDisplayed = 1;

  constructor(maxAnisotropy = 4, onLoaded?: () => void) {
    this.group.name = 'ViolinGeometry3D';
    this.glbRoot.name = 'ViolinGLBRoot';
    this.group.add(this.glbRoot);

    // 1. Load real PBR 3D violin GLB model
    this.loadViolinGLB(maxAnisotropy, onLoaded);

    // 2. Interactive raycast plane tightly aligned to GLB fingerboard
    this.buildInteractiveFingerboardPlane();

    // 3. Four subtle vibrating sounding-length string overlays aligned to GLB strings
    this.buildStringOverlays();

    // 4. Subtle string labels (G, D, A, E) near fingerboard end
    this.buildStringLabels();

    // 5. Subtle left-hand position 1..7 edge bracket along G-string side
    for (let p = 1; p <= 7; p++) {
      this.positionTextures.push(this.trackTex(createPositionBadgeTexture(p)));
    }
    const bracketGeo = this.trackGeo(new THREE.BoxGeometry(0.016, 0.014, 1.0));
    this.positionBracketMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.65,
      }),
    );
    this.positionBracketMesh = new THREE.Mesh(bracketGeo, this.positionBracketMat);
    this.positionGuideGroup.add(this.positionBracketMesh);

    this.positionLabelMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.positionTextures[0],
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      }),
    );
    this.positionLabelSprite = new THREE.Sprite(this.positionLabelMat);
    this.positionLabelSprite.scale.set(0.36, 0.125, 1);
    this.positionLabelSprite.renderOrder = 10;
    this.positionGuideGroup.add(this.positionLabelSprite);
    this.group.add(this.positionGuideGroup);

    // 6. Luminous active fingertip domes + vibrato shimmer + open-string nut rings
    this.buildFingerMarkerPool();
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

  private loadViolinGLB(maxAnisotropy: number, onLoaded?: () => void): void {
    void getCachedViolinModelTemplate()
      .then((template) => {
        if (this.disposed) return;
        const model = cloneModelSharingResources(template);
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize uniformly to 6.0 world units along Z, centered at origin
        const scale = size.z > 1e-5 ? VIOLIN_TARGET_LENGTH / size.z : 1;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

        model.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          node.castShadow = false;
          node.receiveShadow = false;
          const isArray = Array.isArray(node.material);
          const mats: THREE.Material[] = isArray ? (node.material as THREE.Material[]) : [node.material as THREE.Material];
          const replaced = mats.map((mat: THREE.Material) => {
            if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
            if (mat.map && mat.map.anisotropy < maxAnisotropy) {
              mat.map.anisotropy = maxAnisotropy;
              mat.map.needsUpdate = true;
            }
            if (mat.normalMap && mat.normalMap.anisotropy < maxAnisotropy) {
              mat.normalMap.anisotropy = maxAnisotropy;
            }
            const phong = convertStandardToBrightPhong(mat);
            if (!isSharedViolinResource(mat)) {
              mat.dispose();
            }
            this.materials.push(phong);
            this.glbMaterials.push(phong);
            return phong;
          });
          node.material = isArray ? replaced : replaced[0];
        });

        this.glbRoot.add(model);
        onLoaded?.();
      })
      .catch(() => {
        if (this.disposed) return;
        this.buildFallbackSilhouette();
        onLoaded?.();
      });
  }

  private buildFallbackSilhouette(): void {
    const woodMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xa44a1c,
        specular: 0x6b4530,
        shininess: 92,
        emissive: 0x2b1206,
        emissiveIntensity: 0.25,
      }),
    );
    const ebonyMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x16181d,
        specular: 0x555c6b,
        shininess: 78,
        emissive: 0x181c26,
        emissiveIntensity: 0.35,
      }),
    );
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.7, 0.36, 3.4)), woodMat);
    body.position.set(0, -0.05, 1.1);
    const fb = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 0.05, FINGERBOARD_END_Z - NUT_Z)),
      ebonyMat,
    );
    fb.position.set(0, 0.21, (NUT_Z + FINGERBOARD_END_Z) * 0.5);
    fb.rotation.x = FINGERBOARD_SLOPE_ANGLE;
    this.glbRoot.add(body, fb);
  }

  private buildInteractiveFingerboardPlane(): void {
    const fbLen = FINGERBOARD_END_Z - NUT_Z;
    const hitGeo = this.trackGeo(new THREE.PlaneGeometry(0.50, fbLen + 0.24));
    hitGeo.rotateX(-Math.PI / 2);
    const hitMat = this.trackMat(
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    );
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.name = 'ViolinFingerboardHitPlane';
    hitMesh.position.set(0, getFingerboardSurfaceY((NUT_Z + FINGERBOARD_END_Z) * 0.5) + 0.02, (NUT_Z + FINGERBOARD_END_Z) * 0.5);
    hitMesh.rotation.x = FINGERBOARD_SLOPE_ANGLE;
    this.group.add(hitMesh);
    this.interactiveMeshes.push(hitMesh);
  }

  private buildStringOverlays(): void {
    const radii: readonly [number, number, number, number] = [0.0056, 0.0048, 0.0041, 0.0035];

    for (let i = 0; i < 4; i++) {
      const si = i as ViolinStringIndex;
      const radius = radii[i];
      const p0 = getStringPointAtT(si, 0);
      const p1 = getStringPointAtT(si, 1);
      const tilt = getStringBowTiltAngle(si);
      const tangentX = Math.cos(tilt);
      const tangentY = Math.sin(tilt);

      const cylGeo = this.trackGeo(
        new THREE.CylinderGeometry(radius, radius, 1, STRING_RADIAL_SEGS, STRING_SEGMENTS, false),
      );
      const pos = cylGeo.attributes.position;
      const vertexU = new Float32Array(pos.count);
      const vertexRadial = new Float32Array(pos.count * 2);
      for (let v = 0; v < pos.count; v++) {
        const u = clamp(pos.getY(v) + 0.5, 0, 1);
        const rx = pos.getX(v);
        const ry = pos.getZ(v);
        vertexU[v] = u;
        vertexRadial[v * 2] = rx;
        vertexRadial[v * 2 + 1] = ry;
        const cx = p0.x + (p1.x - p0.x) * u;
        const cy = p0.y + (p1.y - p0.y) * u;
        const cz = p0.z + (p1.z - p0.z) * u;
        pos.setXYZ(v, cx + rx, cy + ry, cz);
      }
      cylGeo.setAttribute('aStringU', new THREE.BufferAttribute(vertexU, 1));
      cylGeo.setAttribute('aStringRadial', new THREE.BufferAttribute(vertexRadial, 2));
      cylGeo.computeVertexNormals();
      cylGeo.computeBoundingSphere();

      // Concentric glowing overlay pinned strictly to [stopT..1.0] along the exact GLB string (GPU displaced)
      const mat = this.trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNutPos: { value: p0.clone() },
            uBridgePos: { value: p1.clone() },
            uTangent: { value: new THREE.Vector2(tangentX, tangentY) },
            uStopT: { value: 0.0 },
            uAmp: { value: 0.0 },
            uPhase: { value: i * 1.7 },
            uColor: { value: new THREE.Color(VIOLIN_STRING_COLORS[i]) },
            uOpacity: { value: 0.0 },
          },
          vertexShader: VIOLIN_STRING_VERTEX_SHADER,
          fragmentShader: VIOLIN_STRING_FRAGMENT_SHADER,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );

      const vibratingMesh = new THREE.Mesh(cylGeo, mat);
      vibratingMesh.renderOrder = 6;
      vibratingMesh.visible = false;
      this.group.add(vibratingMesh);

      this.strings.push({
        stringIndex: si,
        vibratingMesh,
        vibratingGeom: cylGeo,
        material: mat,
        energy: 0,
        stopT: 0,
        vibPhase: i * 1.7,
      });
    }
  }

  private buildStringLabels(): void {
    this.stringLabelGroup.name = 'ViolinStringLabels';

    // Pack all 4 static G/D/A/E circular badges into a single 2x2 CanvasTexture atlas (4 draws -> 1 draw)
    const tile = 128;
    const atlasSize = tile * 2;
    const canvas = document.createElement('canvas');
    canvas.width = atlasSize;
    canvas.height = atlasSize;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, atlasSize, atlasSize);

    for (let i = 0; i < 4; i++) {
      const col = i & 1;
      const row = i >> 1;
      const cx = col * tile + tile / 2;
      const cy = row * tile + tile / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.43, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(12, 18, 32, 0.88)';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = VIOLIN_STRING_HEX[i];
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 64px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(VIOLIN_STRING_NAMES[i], cx, cy + 3);
    }

    const atlasTex = this.trackTex(new THREE.CanvasTexture(canvas));
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    atlasTex.needsUpdate = true;

    const basePlane = new THREE.PlaneGeometry(1, 1);
    const instGeo = new THREE.InstancedBufferGeometry();
    for (const [k, v] of Object.entries(basePlane.attributes)) {
      instGeo.setAttribute(k, v);
    }
    if (basePlane.index) instGeo.setIndex(basePlane.index);
    basePlane.dispose();

    const centers = new Float32Array(4 * 3);
    const sizes = new Float32Array(4 * 2);
    const uvRects = new Float32Array(4 * 4);
    for (let i = 0; i < 4; i++) {
      const si = i as ViolinStringIndex;
      const p = getStringPointAtZ(si, FINGERBOARD_END_Z - 0.14);
      centers[i * 3] = p.x * 1.15;
      centers[i * 3 + 1] = p.y + 0.052;
      centers[i * 3 + 2] = p.z;
      sizes[i * 2] = 0.098;
      sizes[i * 2 + 1] = 0.098;

      const col = i & 1;
      const row = i >> 1;
      uvRects[i * 4] = col * 0.5;
      uvRects[i * 4 + 1] = 1.0 - (row + 1) * 0.5;
      uvRects[i * 4 + 2] = 0.5;
      uvRects[i * 4 + 3] = 0.5;
    }
    instGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    instGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 2));
    instGeo.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
    instGeo.instanceCount = 4;
    this.trackGeo(instGeo);

    const mat = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uAtlas: { value: atlasTex },
          uOpacity: { value: 0.90 },
        },
        vertexShader: VIOLIN_LABEL_BILLBOARD_VERTEX_SHADER,
        fragmentShader: VIOLIN_LABEL_BILLBOARD_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );

    const mesh = new THREE.Mesh(instGeo, mat);
    mesh.name = 'ViolinStringLabelsBatch';
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    this.stringLabelGroup.add(mesh);
    this.group.add(this.stringLabelGroup);
  }

  private buildFingerMarkerPool(): void {
    this.fingerMarkersGroup.name = 'ViolinFingerMarkers';

    const padGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 14, 10));
    padGeo.scale(1.0, 0.52, 1.18);
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.038, 0.056, 20));
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < FINGER_POOL_SIZE; i++) {
      const slotGroup = new THREE.Group();
      slotGroup.visible = false;

      const padMat = this.trackMat(
        new THREE.MeshLambertMaterial({
          color: 0xffffff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.95,
        }),
      );
      const padMesh = new THREE.Mesh(padGeo, padMat);
      slotGroup.add(padMesh);

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = -0.008;
      ringMesh.rotation.x = FINGERBOARD_SLOPE_ANGLE;
      slotGroup.add(ringMesh);

      const badgeMat = this.trackMat(
        new THREE.SpriteMaterial({
          transparent: true,
          opacity: 0.96,
          depthTest: false,
        }),
      );
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.position.set(0, 0.075, 0);
      badgeSprite.scale.set(0.115, 0.115, 1);
      badgeSprite.renderOrder = 15;
      slotGroup.add(badgeSprite);

      this.fingerMarkersGroup.add(slotGroup);
      this.fingerSlots.push({
        group: slotGroup,
        padMesh,
        padMat,
        ringMesh,
        ringMat,
        badgeSprite,
        badgeMat,
        lastBadgeKey: '',
      });
    }

    // Open-string glowing nut rings (one per string, shown when finger === 0)
    const openRingGeo = this.trackGeo(new THREE.TorusGeometry(0.030, 0.0075, 10, 24));
    openRingGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const si = i as ViolinStringIndex;
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: VIOLIN_STRING_COLORS[i],
          transparent: true,
          opacity: 0.95,
        }),
      );
      const ring = new THREE.Mesh(openRingGeo, mat);
      const p = getStringPointAtT(si, 0);
      ring.position.set(p.x, p.y + 0.006, p.z + 0.015);
      ring.visible = false;
      this.fingerMarkersGroup.add(ring);
      this.openNutRings.push(ring);
    }

    this.group.add(this.fingerMarkersGroup);
  }

  private getFingerBadgeTexture(finger: number, stringIndex: ViolinStringIndex): THREE.CanvasTexture {
    const key = `${finger}:${stringIndex}`;
    let tex = this.badgeTextures.get(key);
    if (!tex) {
      tex = this.trackTex(
        createBadgeTexture(
          String(finger),
          VIOLIN_STRING_HEX[stringIndex],
          'rgba(10, 15, 28, 0.92)',
          '#ffffff',
        ),
      );
      this.badgeTextures.set(key, tex);
    }
    return tex;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    const emissiveI = theme === 'light' ? 0.06 : 0.1;
    for (const mat of this.glbMaterials) {
      if (!mat.emissiveMap) mat.emissiveIntensity = emissiveI;
    }
    this.positionBracketMat.opacity = theme === 'light' ? 0.78 : 0.65;
  }

  public getInteractiveMeshes(): THREE.Object3D[] {
    return this.interactiveMeshes;
  }

  public pickNoteFromIntersection(hit: THREE.Intersection): {
    midi: number;
    stringIndex: ViolinStringIndex;
    semitoneOffset: number;
    velocity: number;
  } | null {
    const localPt = this.group.worldToLocal(hit.point.clone());
    if (localPt.z < NUT_Z - 0.14 || localPt.z > FINGERBOARD_END_Z + 0.12) {
      return null;
    }

    const t = clamp((localPt.z - NUT_Z) / SCALE_LENGTH, 0, 0.86);
    let bestString: ViolinStringIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 4; i++) {
      const si = i as ViolinStringIndex;
      const sx = STRING_NUT_X[si] + (STRING_BRIDGE_X[si] - STRING_NUT_X[si]) * t;
      const d = Math.abs(localPt.x - sx);
      if (d < bestDist) {
        bestDist = d;
        bestString = si;
      }
    }
    if (bestDist > 0.16) return null;

    const rawSemi = localPt.z <= NUT_Z + 0.045 ? 0 : Math.round(getZToSemitone(localPt.z));
    const semitoneOffset = clamp(rawSemi, 0, 22);
    const midi = VIOLIN_OPEN_MIDI[bestString] + semitoneOffset;
    const velocity = clamp(0.66 + (1 - bestDist / 0.16) * 0.24, 0.55, 0.92);
    return { midi, stringIndex: bestString, semitoneOffset, velocity };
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
  ): boolean {
    let animating = false;
    const isSounding = isPlaying || manualNotes.length > 0;

    this.stringLabelGroup.visible = settings.showStringLabels;
    this.fingerMarkersGroup.visible = settings.showFingerMarkers;

    const stringActive = [false, false, false, false];
    const stringStopT = [0, 0, 0, 0];
    const stringTargetEnergy = [0, 0, 0, 0];
    const msPerBeat = 60000 / Math.max(30, effectiveBpm || 100);

    if (isPlaying) {
      for (const plan of activePlans) {
        const si = plan.stringIndex;
        const elapsedMs = Math.max(0, (currentBeat - plan.startBeat) * msPerBeat);
        const rollMs = plan.chordRollOffsetMs ?? 0;
        const t = 1 - Math.pow(2, -Math.max(0, plan.semitoneOffset) / 12);
        stringStopT[si] = Math.max(stringStopT[si], t);
        // On rolled 3/4-note chords, ignite each string as the bow hair catches it low -> high
        if (rollMs <= 5 || elapsedMs >= rollMs - 8) {
          stringActive[si] = true;
          const durationSec = (plan.durationBeats / Math.max(20, effectiveBpm || 100)) * 60;
          const physics = computeViolinBowPhysics({
            durationSec,
            velocity: plan.velocity,
            articulation: plan.articulation,
            bowDirection: plan.bowDirection,
            stringIndex: si,
          });
          const progress = clamp(
            (currentBeat - plan.startBeat) / Math.max(0.05, plan.durationBeats),
            0,
            1,
          );
          const weight = sampleBowWeightProfile(progress, physics);
          const coupledEnergy = clamp(
            clamp(plan.velocity, 0.32, 1.0) * physics.speedLoudnessFactor * weight,
            0.22,
            1.05,
          );
          stringTargetEnergy[si] = Math.max(stringTargetEnergy[si], coupledEnergy);
        }
      }
    }

    for (const mn of manualNotes) {
      const si = mn.stringIndex;
      stringActive[si] = true;
      const semi = Math.max(0, mn.midi - VIOLIN_OPEN_MIDI[si]);
      const t = 1 - Math.pow(2, -semi / 12);
      stringStopT[si] = Math.max(stringStopT[si], t);
      stringTargetEnergy[si] = Math.max(stringTargetEnergy[si], 0.85);
    }

    // 1. Animate vibrating sounding-length string overlays pinned strictly to [stopT..1.0]
    const attackRate = 1 - Math.exp(-dt / 0.04);
    const decayRate = 1 - Math.exp(-dt / (isSounding ? 0.18 : 0.06));

    for (let i = 0; i < 4; i++) {
      const sv = this.strings[i];
      const targetE = isSounding ? stringTargetEnergy[i] : 0;
      sv.energy += (targetE - sv.energy) * (targetE > sv.energy ? attackRate : decayRate);
      if (sv.energy < 0.005 && targetE === 0) sv.energy = 0;
      if (stringActive[i]) sv.stopT = stringStopT[i];

      sv.material.uniforms.uOpacity.value = sv.energy * 0.84;
      sv.vibratingMesh.visible = sv.energy > 0.005;

      if (sv.energy > 0.005) {
        animating = true;
        const freq = 34 + i * 11;
        if (isSounding) sv.vibPhase += dt * freq;
        // Tight realistic physical amplitude (G=0.0052 -> E=0.0028), purely along bow-hair tangent
        const amp = isSounding ? (0.0052 - i * 0.0008) * sv.energy : 0;
        sv.material.uniforms.uStopT.value = clamp(sv.stopT, 0, 0.92);
        sv.material.uniforms.uAmp.value = amp;
        sv.material.uniforms.uPhase.value = sv.vibPhase;
      } else {
        sv.material.uniforms.uAmp.value = 0;
      }
    }

    // 2. Update active fingertip domes & open-string nut rings (static when paused so player can inspect)
    for (let i = 0; i < 4; i++) {
      this.openNutRings[i].visible = false;
    }

    let slotIdx = 0;
    const placeMarker = (
      stringIndex: ViolinStringIndex,
      semitoneOffset: number,
      finger: number,
      vibratoDepth: number,
    ) => {
      if (!settings.showFingerMarkers) return;
      if (finger === 0 || semitoneOffset <= 0) {
        const ring = this.openNutRings[stringIndex];
        ring.visible = true;
        const pulse = isSounding ? 1 + Math.sin(elapsedTime * 7.5) * 0.1 : 1;
        ring.scale.set(pulse, pulse, pulse);
        if (isSounding) animating = true;
        return;
      }
      if (slotIdx >= FINGER_POOL_SIZE) return;
      const slot = this.fingerSlots[slotIdx++];
      slot.group.visible = true;

      const vibOsc =
        isSounding && vibratoDepth > 0.02
          ? Math.sin(elapsedTime * 36 + stringIndex * 1.3) * 0.022 * vibratoDepth
          : 0;
      const pt = getStringPointAtSemitone(stringIndex, semitoneOffset);
      slot.group.position.set(pt.x, pt.y + 0.010, pt.z + vibOsc);

      const colorHex = VIOLIN_STRING_COLORS[stringIndex];
      slot.padMat.emissive.setHex(colorHex);
      slot.padMat.emissiveIntensity = isSounding ? 0.8 + Math.sin(elapsedTime * 9) * 0.14 : 0.78;
      slot.ringMat.color.setHex(colorHex);
      const ringScale = isSounding ? 1 + Math.sin(elapsedTime * 8) * 0.12 : 1;
      slot.ringMesh.scale.set(ringScale, ringScale, 1);

      const badgeKey = `${finger}:${stringIndex}`;
      if (slot.lastBadgeKey !== badgeKey) {
        slot.badgeMat.map = this.getFingerBadgeTexture(finger, stringIndex);
        slot.badgeMat.needsUpdate = true;
        slot.lastBadgeKey = badgeKey;
      }
      if (isSounding && vibratoDepth > 0.02) animating = true;
    };

    for (const plan of activePlans) {
      placeMarker(plan.stringIndex, plan.semitoneOffset, plan.finger, plan.vibratoDepth);
    }
    for (const mn of manualNotes) {
      const semi = Math.max(0, mn.midi - VIOLIN_OPEN_MIDI[mn.stringIndex]);
      const inferredFinger = semi === 0 ? 0 : clamp(Math.ceil(semi / 2), 1, 4);
      placeMarker(mn.stringIndex, semi, inferredFinger, 0.25);
    }
    for (let i = slotIdx; i < FINGER_POOL_SIZE; i++) {
      this.fingerSlots[i].group.visible = false;
    }

    // 3. Subtle left-hand position 1..7 edge bracket along G-string side
    if (settings.showPositionGuide) {
      const primaryPlan = activePlans.find((p) => p.finger > 0) ?? activePlans[0];
      const targetPos = primaryPlan
        ? clamp(Math.round(primaryPlan.position || 1), 1, 7)
        : this.lastPositionDisplayed;
      if (targetPos !== this.lastPositionDisplayed) {
        this.lastPositionDisplayed = targetPos;
        this.positionLabelMat.map = this.positionTextures[targetPos - 1];
        this.positionLabelMat.needsUpdate = true;
      }

      const [semiStart, semiEnd] = getPositionSemitoneRange(targetPos);
      const zStart = getSemitoneZ(semiStart);
      const zEnd = Math.min(FINGERBOARD_END_Z - 0.02, getSemitoneZ(semiEnd));
      const targetZ = (zStart + zEnd) * 0.5;
      const targetLen = Math.max(0.28, zEnd - zStart);
      const targetOpacity = activePlans.length > 0 ? 0.78 : 0.42;

      const rate = 1 - Math.exp(-dt / 0.16);
      if (
        Math.abs(targetZ - this.currentGuideZ) > 0.002 ||
        Math.abs(targetLen - this.currentGuideLen) > 0.002 ||
        Math.abs(targetOpacity - this.currentGuideOpacity) > 0.002
      ) {
        animating = true;
      }
      this.currentGuideZ += (targetZ - this.currentGuideZ) * rate;
      this.currentGuideLen += (targetLen - this.currentGuideLen) * rate;
      this.currentGuideOpacity += (targetOpacity - this.currentGuideOpacity) * rate;

      const u = clamp((this.currentGuideZ - NUT_Z) / (FINGERBOARD_END_Z - NUT_Z), 0, 1);
      const fbEdgeX = -(0.155 + u * 0.075);
      const fbY = getFingerboardSurfaceY(this.currentGuideZ);
      this.positionGuideGroup.visible = true;
      this.positionBracketMesh.position.set(fbEdgeX, fbY + 0.006, this.currentGuideZ);
      this.positionBracketMesh.scale.set(1, 1, this.currentGuideLen);
      this.positionBracketMesh.rotation.x = FINGERBOARD_SLOPE_ANGLE;
      this.positionBracketMat.opacity = this.currentGuideOpacity;

      this.positionLabelSprite.position.set(fbEdgeX - 0.24, fbY + 0.04, this.currentGuideZ);
      this.positionLabelMat.opacity = activePlans.length > 0 ? 0.92 : 0.62;
    } else {
      this.positionGuideGroup.visible = false;
    }

    return animating;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      // Never dispose shared cached GLB BufferGeometry or Texture resources
      if (node.geometry && !isSharedViolinResource(node.geometry)) {
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat || isSharedViolinResource(mat)) continue;
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture && !isSharedViolinResource(val)) {
            val.dispose();
          }
        }
        mat.dispose();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.disposeObjectTree(this.glbRoot);
    this.glbRoot.clear();
    this.glbMaterials.length = 0;

    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
    this.badgeTextures.clear();
  }
}
