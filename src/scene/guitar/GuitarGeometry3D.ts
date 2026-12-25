import * as THREE from 'three';
import type { GuitarStringIndex, GuitarStringName } from '../../types/guitar';
import {
  cloneModelSharingResources,
  getCachedGuitarModelTemplate,
  isSharedGuitarResource,
} from '../../utils/guitarModelCache';
import { convertStandardToBrightPhong } from '../shared/brightPhongMaterial';

/** Open guitar string MIDI pitches: E2(40), A2(45), D3(50), G3(55), B3(59), E4(64). */
export const GUITAR_OPEN_MIDI: readonly [number, number, number, number, number, number] = [
  40, 45, 50, 55, 59, 64,
];

export const GUITAR_STRING_NAMES: readonly [
  GuitarStringName,
  GuitarStringName,
  GuitarStringName,
  GuitarStringName,
  GuitarStringName,
  GuitarStringName,
] = ['E6', 'A5', 'D4', 'G3', 'B2', 'e1'];

/** Harmonious 6-string concert palette for E6, A5, D4, G3, B2, e1. */
export const GUITAR_STRING_COLORS: readonly [number, number, number, number, number, number] = [
  0xf59e0b, // E6: warm amber gold
  0xfb7185, // A5: rose coral
  0x10b981, // D4: emerald teal
  0x38bdf8, // G3: sapphire sky
  0xa78bfa, // B2: luminous violet
  0xfde047, // e1: crisp sunlit gold
];

export const GUITAR_STRING_HEX: readonly [string, string, string, string, string, string] = [
  '#f59e0b',
  '#fb7185',
  '#10b981',
  '#38bdf8',
  '#a78bfa',
  '#fde047',
];

/**
 * Exact binary-GLB measured coordinates for `/models/guitar/guitar.glb`
 * normalized uniformly to 6.0 world units total length along Z, centered at origin.
 * Soundboard faces +Y, headstock/nut points toward -Z, bridge/body toward +Z,
 * and 6 strings are ordered 0=E6 (-X) .. 5=e1 (+X) (authentic right-handed layout).
 */
export const GUITAR_TARGET_LENGTH = 6.0;
export const NUT_Z = -1.9617;
export const BRIDGE_Z = 1.8901;
export const SCALE_LENGTH = BRIDGE_Z - NUT_Z; // 3.8518 world units

export const SOUNDHOLE_Z = 1.0025;
export const SOUNDHOLE_RADIUS = 0.3608;
export const SOUNDBOARD_Y = 0.2542;
export const FRETBOARD_TOP_Y = 0.2831;
export const FRET_TOP_Y = 0.2892;
export const FRETBOARD_END_Z = 0.7168;
export const FRETBOARD_NUT_HALF_WIDTH = 0.1345;
export const FRETBOARD_END_HALF_WIDTH = 0.1774;

/** Normalized guitar body bounding box (excluding neck & headstock). */
export const BODY_BOUNDS = {
  min: [-1.1490, -0.3321, 0.1433] as const,
  max: [1.1490, 0.2542, 3.0000] as const,
} as const;

/** Exact measured centerlines of all 6 GLB string cylinders at the nut (0=E6 .. 5=e1). */
export const STRING_NUT_X: readonly [number, number, number, number, number, number] = [
  -0.1149, -0.0712, -0.0277, 0.0217, 0.0670, 0.1124,
];
export const STRING_NUT_Y: readonly [number, number, number, number, number, number] = [
  0.2951, 0.2942, 0.2936, 0.2937, 0.2940, 0.2928,
];
export const STRING_NUT_Z: readonly [number, number, number, number, number, number] = [
  -1.9609, -1.9620, -1.9619, -1.9619, -1.9607, -1.9629,
];

/** Exact measured centerlines of all 6 GLB string cylinders at the bridge saddle (0=E6 .. 5=e1). */
export const STRING_BRIDGE_X: readonly [number, number, number, number, number, number] = [
  -0.1784, -0.1074, -0.0376, 0.0323, 0.1023, 0.1761,
];
export const STRING_BRIDGE_Y: readonly [number, number, number, number, number, number] = [
  0.3290, 0.3288, 0.3281, 0.3281, 0.3289, 0.3280,
];
export const STRING_BRIDGE_Z: readonly [number, number, number, number, number, number] = [
  1.8950, 1.8930, 1.8915, 1.8915, 1.8868, 1.8830,
];

/** Exact measured GLB string radii (0=E6 thickest .. 5=e1 thinnest). */
export const STRING_RADII: readonly [number, number, number, number, number, number] = [
  0.0035, 0.0029, 0.0023, 0.0023, 0.0023, 0.0017,
];

/**
 * Exact measured metal fret-wire Z coordinates (index 0 = nut, 1..20 = physical fret wires).
 * Least-squares 12-TET cross-check: nut_z_fit = -1.9612, L_fit = 3.7989, rms = 0.0011 units.
 */
export const FRET_Z: readonly number[] = [
  -1.9617, -1.7486, -1.5453, -1.3556, -1.1781,
  -1.0078, -0.8479, -0.6970, -0.5557, -0.4223,
  -0.2960, -0.1755, -0.0637, 0.0437, 0.1464,
  0.2421, 0.3313, 0.4151, 0.4937, 0.5707,
  0.6422,
];

const FIT_NUT_Z = -1.9612;
const FIT_SCALE_LENGTH = 3.7989;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Returns color hex integer for string index 0=E6 .. 5=e1. */
export function getGuitarStringColor(stringIndex: GuitarStringIndex): number {
  return GUITAR_STRING_COLORS[clamp(Math.round(stringIndex), 0, 5)];
}

/** Returns CSS color hex string for string index 0=E6 .. 5=e1. */
export function getGuitarStringHex(stringIndex: GuitarStringIndex): string {
  return GUITAR_STRING_HEX[clamp(Math.round(stringIndex), 0, 5)];
}

/** Exact world Z coordinate of fret wire `fret` (0 = nut, 1..20 = measured wire, 21..24 = 12-TET). */
export function getFretZ(fret: number): number {
  const f = clamp(Math.round(fret), 0, 24);
  if (f < FRET_Z.length) return FRET_Z[f];
  return FIT_NUT_Z + FIT_SCALE_LENGTH * (1 - Math.pow(2, -f / 12));
}

/** World Z coordinate slightly behind fret wire `fret` where fingertips naturally press. */
export function getFretCenterZ(fret: number): number {
  const f = clamp(Math.round(fret), 0, 24);
  if (f <= 0) return NUT_Z;
  const zPrev = getFretZ(f - 1);
  const zCurr = getFretZ(f);
  return zPrev + (zCurr - zPrev) * 0.54;
}

/** Normalized sounding coordinate `t` in `[0..1]` for a finger stop behind fret `fret`. */
export function getFretCenterT(fret: number): number {
  return clamp((getFretCenterZ(fret) - NUT_Z) / SCALE_LENGTH, 0, 0.92);
}

/** Normalized coordinate `t` in `[0..1]` at the physical fret wire `fret` for string `stringIndex`. */
export function getFretStopT(stringIndex: GuitarStringIndex, fret: number): number {
  const f = clamp(Math.round(fret), 0, 24);
  if (f <= 0) return 0;
  const sIdx = clamp(Math.round(stringIndex), 0, 5);
  const nz = STRING_NUT_Z[sIdx];
  const bz = STRING_BRIDGE_Z[sIdx];
  return clamp((getFretZ(f) - nz) / (bz - nz), 0, 0.92);
}

/** Interpolates the exact 3D point along GLB string `stringIndex` for `t` in `[0..1]` (0=nut, 1=bridge). */
export function getStringPoint(
  stringIndex: GuitarStringIndex,
  t: number,
  out: THREE.Vector3 = new THREE.Vector3(),
): THREE.Vector3 {
  const sIdx = clamp(Math.round(stringIndex), 0, 5);
  const u = clamp(t, 0, 1);
  const x = STRING_NUT_X[sIdx] + (STRING_BRIDGE_X[sIdx] - STRING_NUT_X[sIdx]) * u;
  const y = STRING_NUT_Y[sIdx] + (STRING_BRIDGE_Y[sIdx] - STRING_NUT_Y[sIdx]) * u;
  const z = STRING_NUT_Z[sIdx] + (STRING_BRIDGE_Z[sIdx] - STRING_NUT_Z[sIdx]) * u;
  return out.set(x, y, z);
}

/** Inverse lookup from world Z along the fretboard to discrete fret index `0..20`. */
export function getZToFret(z: number): number {
  if (z <= NUT_Z + 0.045) return 0;
  for (let f = 1; f < FRET_Z.length; f++) {
    if (z <= FRET_Z[f] + 0.012) return f;
  }
  const u = clamp((z - FIT_NUT_Z) / FIT_SCALE_LENGTH, 0, 0.85);
  return clamp(Math.round(-12 * Math.log2(1 - u)), 0, 20);
}

/** Tapered half-width of the ebony fretboard at world Z. */
export function getFretboardHalfWidth(z: number): number {
  const u = clamp((z - NUT_Z) / (FRETBOARD_END_Z - NUT_Z), 0, 1);
  return FRETBOARD_NUT_HALF_WIDTH + (FRETBOARD_END_HALF_WIDTH - FRETBOARD_NUT_HALF_WIDTH) * u;
}

/**
 * Mounts and normalizes the self-hosted CC-BY 4.0 `/models/guitar/guitar.glb` mesh
 * while sharing cached GPU `BufferGeometry` and `Texture` maps safely across stage mounts.
 */
export class GuitarGeometry3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly glbRoot = new THREE.Group();
  private readonly glbMaterials: THREE.MeshPhongMaterial[] = [];
  private disposed = false;

  constructor(maxAnisotropy = 4, onLoaded?: () => void) {
    this.group.name = 'GuitarGeometry3D';
    this.glbRoot.name = 'GuitarGLBRoot';
    this.group.add(this.glbRoot);

    this.loadGuitarGLB(maxAnisotropy, onLoaded);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private loadGuitarGLB(maxAnisotropy: number, onLoaded?: () => void): void {
    void getCachedGuitarModelTemplate()
      .then((template) => {
        if (this.disposed) return;
        const model = cloneModelSharingResources(template);
        model.updateMatrixWorld(true);
        // Compute exact world vertex bounds instead of Box3.setFromObject(model),
        // because rotated thin string/fret meshes massively inflate local AABB corners.
        const box = new THREE.Box3();
        const tmpVert = new THREE.Vector3();
        model.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          const posAttr = node.geometry?.attributes?.position;
          if (!posAttr) return;
          const mw = node.matrixWorld;
          for (let i = 0; i < posAttr.count; i++) {
            tmpVert.fromBufferAttribute(posAttr, i).applyMatrix4(mw);
            box.expandByPoint(tmpVert);
          }
        });
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize uniformly to 6.0 world units along Z, centered at origin
        const scale = size.z > 1e-5 ? GUITAR_TARGET_LENGTH / size.z : 1;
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
            const matName = (mat.name || '').toLowerCase();
            // Enable hardware backface culling on all solid/closed guitar parts (90.5% of triangles);
            // keep DoubleSide only on body2 (ribs) & body3 (back plate) visible inside the soundhole cavity.
            const needsDoubleSide = matName === 'body2' || matName === 'body3';
            if (mat.map && mat.map.anisotropy < maxAnisotropy) {
              mat.map.anisotropy = maxAnisotropy;
              mat.map.needsUpdate = true;
            }
            if (mat.normalMap && mat.normalMap.anisotropy < maxAnisotropy) {
              mat.normalMap.anisotropy = maxAnisotropy;
            }
            const metalBoost = /tuning|fret|string/.test(matName);
            const phong = convertStandardToBrightPhong(mat, { metalBoost });
            phong.side = needsDoubleSide ? THREE.DoubleSide : THREE.FrontSide;
            if (!isSharedGuitarResource(mat)) {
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
    const spruceMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0xd0a268,
        specular: 0x6b5a44,
        shininess: 72,
        emissive: 0x2b1e10,
        emissiveIntensity: 0.2,
      }),
    );
    const ebonyMat = this.trackMat(
      new THREE.MeshPhongMaterial({
        color: 0x1a1715,
        specular: 0x555c6b,
        shininess: 76,
        emissive: 0x181c26,
        emissiveIntensity: 0.35,
      }),
    );
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.1, 0.56, 2.8)),
      spruceMat,
    );
    body.position.set(0, -0.04, 1.55);
    const fb = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 0.03, FRETBOARD_END_Z - NUT_Z)),
      ebonyMat,
    );
    fb.position.set(0, FRETBOARD_TOP_Y - 0.015, (NUT_Z + FRETBOARD_END_Z) * 0.5);
    this.glbRoot.add(body, fb);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    const baseEmissive = theme === 'light' ? 0.06 : 0.1;
    for (const mat of this.glbMaterials) {
      if (mat.emissiveMap) continue;
      const name = (mat.name || '').toLowerCase();
      if (name.includes('tuning') || name.includes('fret') || name.includes('string')) {
        mat.emissiveIntensity = theme === 'light' ? 0.18 : 0.24;
      } else {
        mat.emissiveIntensity = baseEmissive;
      }
    }
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.geometry && !isSharedGuitarResource(node.geometry)) {
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat || isSharedGuitarResource(mat)) continue;
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture && !isSharedGuitarResource(val)) {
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
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
