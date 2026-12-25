import * as THREE from 'three';

export interface BrightPhongOptions {
  /** Override specular shininess (otherwise mapped smoothly from roughness). */
  shininess?: number;
  /** Treat this material as metallic even if src.metalness is low (e.g. tuning pegs, frets, strings). */
  metalBoost?: boolean;
  /** Override subtle self-emission intensity used to keep shadowless silhouettes bright and legible. */
  emissiveIntensity?: number;
}

const DEFAULT_FALLBACK_COLOR = 0xffffff;
const WHITE_COLOR = new THREE.Color(0xffffff);

/**
 * Converts a PBR MeshStandardMaterial into a lightweight shadowless MeshPhongMaterial tuned to
 * match PianoVis iOS's bright, clear, low-power visual style without requiring RoomEnvironment.
 *
 * Textures are referenced directly (never cloned or disposed) so shared GLB resource caches stay safe.
 */
export function convertStandardToBrightPhong(
  src: THREE.MeshStandardMaterial,
  opts: BrightPhongOptions = {},
): THREE.MeshPhongMaterial {
  const roughness = typeof src.roughness === 'number' ? THREE.MathUtils.clamp(src.roughness, 0.08, 1.0) : 0.5;
  const metalness = typeof src.metalness === 'number' ? THREE.MathUtils.clamp(src.metalness, 0.0, 1.0) : 0.0;
  // glTF 2.0 defaults metallicFactor to 1.0 when a metallicRoughnessTexture is present,
  // so only trust scalar metalness when no metalnessMap gates it per-texel (or caller passes metalBoost).
  const isMetal = Boolean(opts.metalBoost) || (!src.metalnessMap && metalness >= 0.45);

  const baseColor = src.color ? src.color.clone() : new THREE.Color(DEFAULT_FALLBACK_COLOR);
  // Prevent untextured dark metals from collapsing to black when scene.environment is removed.
  if (isMetal && !src.map) {
    const lum = baseColor.r * 0.2126 + baseColor.g * 0.7152 + baseColor.b * 0.0722;
    if (lum < 0.35) {
      baseColor.lerp(WHITE_COLOR, 0.28);
    }
  }

  const effectiveRoughness = src.roughnessMap && roughness >= 0.99 ? 0.42 : roughness;
  const shininess =
    opts.shininess ??
    (isMetal
      ? Math.round(THREE.MathUtils.lerp(130, 48, effectiveRoughness))
      : effectiveRoughness >= 0.65
        ? 12
        : Math.round(THREE.MathUtils.lerp(72, 18, effectiveRoughness)));

  let specular: THREE.Color;
  if (isMetal) {
    specular = baseColor.clone().lerp(WHITE_COLOR, 0.45);
  } else if (effectiveRoughness >= 0.65) {
    // Matte fabrics/skin: keep specular very subtle so clothes do not look plastic.
    specular = new THREE.Color(0.03, 0.03, 0.03);
  } else {
    const s = Math.max(0.06, (1.0 - effectiveRoughness) * 0.32);
    specular = new THREE.Color(s, s, s);
  }

  const hasExistingEmissive =
    Boolean(src.emissiveMap) ||
    (src.emissive && src.emissiveIntensity > 0 && (src.emissive.r > 0 || src.emissive.g > 0 || src.emissive.b > 0));

  let emissive: THREE.Color;
  let emissiveIntensity: number;
  if (hasExistingEmissive) {
    emissive = src.emissive.clone();
    emissiveIntensity = opts.emissiveIntensity ?? src.emissiveIntensity;
  } else if (isMetal) {
    emissive = baseColor.clone();
    emissiveIntensity = opts.emissiveIntensity ?? 0.22;
  } else {
    emissive = src.map ? new THREE.Color(0x1f1c18) : baseColor.clone();
    emissiveIntensity = opts.emissiveIntensity ?? (src.map ? 0.14 : 0.12);
  }

  const mat = new THREE.MeshPhongMaterial({
    name: src.name,
    color: baseColor,
    specular,
    shininess,
    emissive,
    emissiveIntensity,
    map: src.map ?? null,
    normalMap: src.normalMap ?? null,
    normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
    bumpMap: src.bumpMap ?? null,
    bumpScale: src.bumpScale ?? 1,
    alphaMap: src.alphaMap ?? null,
    aoMap: src.aoMap ?? null,
    aoMapIntensity: src.aoMapIntensity ?? 1,
    emissiveMap: src.emissiveMap ?? null,
    transparent: src.transparent,
    opacity: src.opacity,
    alphaTest: src.alphaTest,
    depthWrite: src.depthWrite,
    depthTest: src.depthTest,
    side: src.side,
    vertexColors: src.vertexColors,
    flatShading: src.flatShading,
    polygonOffset: src.polygonOffset,
    polygonOffsetFactor: src.polygonOffsetFactor,
    polygonOffsetUnits: src.polygonOffsetUnits,
  });
  mat.userData = { ...(src.userData ?? {}), pianovisClonedMaterial: true };
  return mat;
}
