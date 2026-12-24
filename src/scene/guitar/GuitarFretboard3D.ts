import * as THREE from 'three';
import type {
  GuitarNotePlan,
  GuitarStringIndex,
  GuitarVisualizerSettings,
  ManualGuitarNote,
  RightHandFinger,
} from '../../types/guitar';
import {
  computeGuitarPluckPhysics,
  samplePluckEnvelope,
  type GuitarPluckPhysics,
} from '../../utils/guitarPluckPhysics';
import {
  BRIDGE_Z,
  FRETBOARD_END_Z,
  FRETBOARD_TOP_Y,
  FRET_TOP_Y,
  GUITAR_OPEN_MIDI,
  GUITAR_STRING_COLORS,
  GUITAR_STRING_HEX,
  GUITAR_STRING_NAMES,
  NUT_Z,
  SCALE_LENGTH,
  SOUNDBOARD_Y,
  SOUNDHOLE_Z,
  STRING_BRIDGE_X,
  STRING_NUT_X,
  STRING_RADII,
  clamp,
  getFretCenterZ,
  getFretStopT,
  getFretZ,
  getFretboardHalfWidth,
  getStringPoint,
  getZToFret,
} from './GuitarGeometry3D';

const STRING_SEGMENTS = 56;
const STRING_RADIAL_SEGS = 6;
const FINGER_POOL_SIZE = 12;
const PLUCK_PULSE_POOL_SIZE = 8;

const ROMAN_POSITIONS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII',
  'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV',
  'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
] as const;

/** Peak lateral string excursion (world units) strictly parallel to the soundboard (zero Y lift). */
const STRING_MAX_AMP: readonly [number, number, number, number, number, number] = [
  0.0110, 0.0096, 0.0082, 0.0072, 0.0062, 0.0052,
];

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
  ctx.font = label.length > 1
    ? '700 50px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    : '700 66px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, size / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPositionBadgeTexture(position: number): THREE.CanvasTexture {
  const roman = ROMAN_POSITIONS[clamp(position - 1, 0, ROMAN_POSITIONS.length - 1)];
  const text = `Pos ${roman}`;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 88);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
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

const GUITAR_STRING_VERTEX_SHADER = /* glsl */ `
  attribute float aStringU;
  attribute vec2 aStringRadial;
  uniform vec3 uNutPos;
  uniform vec3 uBridgePos;
  uniform float uStopT;
  uniform float uAmp;
  uniform float uPhase;
  uniform float uPluckNorm;

  void main() {
    float t = mix(uStopT, 1.0, aStringU);
    vec3 center = mix(uNutPos, uBridgePos, t);
    float dispX = 0.0;
    if (uAmp > 0.0) {
      float w1 = sin(uPhase);
      float w2 = sin(uPhase * 2.03) * (0.14 + 0.22 * uPluckNorm);
      float w3 = sin(uPhase * 3.07) * (0.06 + 0.10 * uPluckNorm);
      float env1 = sin(3.14159265359 * aStringU);
      float env2 = sin(6.28318530718 * aStringU);
      float env3 = sin(9.42477796077 * aStringU);
      dispX = uAmp * (env1 * w1 + env2 * w2 + env3 * w3);
    }
    vec3 displaced = center + vec3(aStringRadial.x + dispX, aStringRadial.y, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const GUITAR_STRING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    gl_FragColor = vec4(uColor, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const GUITAR_LABEL_BILLBOARD_VERTEX_SHADER = /* glsl */ `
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

const GUITAR_LABEL_BILLBOARD_FRAGMENT_SHADER = /* glsl */ `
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

interface StringVisual {
  stringIndex: GuitarStringIndex;
  vibratingMesh: THREE.Mesh;
  vibratingGeom: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  stopT: number;
  energy: number;
  vibPhase: number;
  lastPluckPosNorm: number;
  activeNoteKey: string;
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

interface PluckPulseSlot {
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  lastBadgeKey: string;
}

export interface GuitarPickHit {
  midi: number;
  stringIndex: GuitarStringIndex;
  fret: number;
  velocity: number;
}

/**
 * Interactive 3D overlay anchored to `/models/guitar/guitar.glb`:
 * - 6 concentric vibrating active string cylinders pinned strictly to `[stopT..1.0]`,
 *   oscillating purely laterally (parallel to soundboard, zero Y lift) and instantly
 *   damped to 0 when paused.
 * - Fret stop rings with finger numbers (`0` open at nut, `1..4` fretted) and sleek barre pill.
 * - Position bracket (`Pos I..XV`), string labels (`E6..e1`), right-hand pluck pulse ring
 *   & directional strum arrow over soundhole/bridge, and raycast click-to-pluck plane.
 */
export class GuitarFretboard3D {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly badgeTextures = new Map<string, THREE.CanvasTexture>();
  private readonly positionTextures: THREE.CanvasTexture[] = [];

  private readonly strings: StringVisual[] = [];
  private readonly interactiveMeshes: THREE.Object3D[] = [];
  private readonly stringLabelGroup = new THREE.Group();
  private readonly fingerMarkersGroup = new THREE.Group();
  private readonly fingerSlots: FingerMarkerSlot[] = [];
  private readonly openNutRings: THREE.Mesh[] = [];
  private readonly openNutBadges: THREE.Sprite[] = [];

  // Sleek barre bar pill spanning barred strings behind barreFret
  private readonly barreGroup = new THREE.Group();
  private readonly barrePillMesh: THREE.Mesh;
  private readonly barrePillMat: THREE.MeshLambertMaterial;
  private readonly barreCapLeft: THREE.Mesh;
  private readonly barreCapRight: THREE.Mesh;
  private readonly barreBadgeSprite: THREE.Sprite;
  private readonly barreBadgeMat: THREE.SpriteMaterial;

  // Position guide bracket along low E6 side of fretboard
  private readonly positionGuideGroup = new THREE.Group();
  private readonly positionBracketMesh: THREE.Mesh;
  private readonly positionBracketMat: THREE.MeshBasicMaterial;
  private readonly positionLabelSprite: THREE.Sprite;
  private readonly positionLabelMat: THREE.SpriteMaterial;
  private currentGuideZ = -1.48;
  private currentGuideLen = 0.72;
  private currentGuideOpacity = 0;
  private lastPositionDisplayed = 1;

  // Right-hand pluck pulse rings & directional strum arrow
  private readonly pluckGroup = new THREE.Group();
  private readonly pluckSlots: PluckPulseSlot[] = [];
  private readonly strumArrowSprite: THREE.Sprite;
  private readonly strumArrowMat: THREE.SpriteMaterial;
  private strumDownTex: THREE.CanvasTexture;
  private strumUpTex: THREE.CanvasTexture;

  constructor() {
    this.group.name = 'GuitarFretboard3D';

    this.buildInteractivePlane();
    this.buildStringOverlays();
    this.buildStringLabels();
    this.buildFingerMarkerPool();

    // Right-hand pluck pulse ring pool
    this.pluckGroup.name = 'GuitarRightHandPluck';
    const pulseGeo = this.trackGeo(new THREE.RingGeometry(0.022, 0.036, 28));
    pulseGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < PLUCK_PULSE_POOL_SIZE; i++) {
      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfde68a,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const ringMesh = new THREE.Mesh(pulseGeo, ringMat);
      ringMesh.visible = false;
      ringMesh.renderOrder = 10;
      this.pluckGroup.add(ringMesh);

      const badgeMat = this.trackMat(
        new THREE.SpriteMaterial({
          transparent: true,
          opacity: 0,
          depthTest: false,
        }),
      );
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(0.092, 0.092, 1);
      badgeSprite.visible = false;
      badgeSprite.renderOrder = 16;
      this.pluckGroup.add(badgeSprite);

      this.pluckSlots.push({
        ringMesh,
        ringMat,
        badgeSprite,
        badgeMat,
        lastBadgeKey: '',
      });
    }

    this.strumDownTex = this.trackTex(
      createBadgeTexture('↓', '#fbbf24', 'rgba(15, 23, 42, 0.90)', '#fef08a'),
    );
    this.strumUpTex = this.trackTex(
      createBadgeTexture('↑', '#38bdf8', 'rgba(15, 23, 42, 0.90)', '#bae6fd'),
    );
    this.strumArrowMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.strumDownTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
      }),
    );
    this.strumArrowSprite = new THREE.Sprite(this.strumArrowMat);
    this.strumArrowSprite.scale.set(0.115, 0.115, 1);
    this.strumArrowSprite.visible = false;
    this.strumArrowSprite.renderOrder = 17;
    this.pluckGroup.add(this.strumArrowSprite);
    this.group.add(this.pluckGroup);

    // Sleek barre pill spanning affected strings behind barreFret (lightweight Lambert, zero PMREM)
    this.barreGroup.name = 'GuitarBarreIndicator';
    this.barrePillMat = this.trackMat(
      new THREE.MeshLambertMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const barGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.022, 0.056));
    this.barrePillMesh = new THREE.Mesh(barGeo, this.barrePillMat);
    this.barrePillMesh.renderOrder = 11;
    this.barreGroup.add(this.barrePillMesh);

    const endCapGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 16));
    this.barreCapLeft = new THREE.Mesh(endCapGeo, this.barrePillMat);
    this.barreCapRight = new THREE.Mesh(endCapGeo, this.barrePillMat);
    this.barreCapLeft.renderOrder = 11;
    this.barreCapRight.renderOrder = 11;
    this.barreGroup.add(this.barreCapLeft, this.barreCapRight);

    this.barreBadgeMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.getCachedBadge('1', '#f59e0b', 'rgba(15, 23, 42, 0.94)', '#fef3c7'),
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      }),
    );
    this.barreBadgeSprite = new THREE.Sprite(this.barreBadgeMat);
    this.barreBadgeSprite.scale.set(0.058, 0.058, 1);
    this.barreBadgeSprite.renderOrder = 16;
    this.barreGroup.add(this.barreBadgeSprite);
    this.barreGroup.visible = false;
    this.group.add(this.barreGroup);

    // Position guide bracket along low E6 edge
    this.positionGuideGroup.name = 'GuitarPositionGuide';
    for (let p = 1; p <= ROMAN_POSITIONS.length; p++) {
      this.positionTextures.push(this.trackTex(createPositionBadgeTexture(p)));
    }
    const bracketGeo = this.trackGeo(new THREE.BoxGeometry(0.018, 0.014, 1.0));
    this.positionBracketMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.positionBracketMesh = new THREE.Mesh(bracketGeo, this.positionBracketMat);
    this.positionGuideGroup.add(this.positionBracketMesh);

    this.positionLabelMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: this.positionTextures[0],
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      }),
    );
    this.positionLabelSprite = new THREE.Sprite(this.positionLabelMat);
    this.positionLabelSprite.scale.set(0.31, 0.108, 1);
    this.positionLabelSprite.renderOrder = 12;
    this.positionGuideGroup.add(this.positionLabelSprite);
    this.group.add(this.positionGuideGroup);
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

  private getCachedBadge(
    label: string,
    accentHex: string,
    bgHex = 'rgba(10, 15, 28, 0.92)',
    textHex = '#ffffff',
  ): THREE.CanvasTexture {
    const key = `${label}|${accentHex}|${bgHex}|${textHex}`;
    let tex = this.badgeTextures.get(key);
    if (!tex) {
      tex = this.trackTex(createBadgeTexture(label, accentHex, bgHex, textHex));
      this.badgeTextures.set(key, tex);
    }
    return tex;
  }

  private buildInteractivePlane(): void {
    // Covers fretboard and soundhole plucking zone for crisp click/tap-to-pluck
    const minZ = NUT_Z - 0.14;
    const maxZ = BRIDGE_Z - 0.04;
    const len = maxZ - minZ;
    const hitGeo = this.trackGeo(new THREE.PlaneGeometry(0.62, len));
    hitGeo.rotateX(-Math.PI / 2);
    const hitMat = this.trackMat(
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    );
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.name = 'GuitarInteractionPlane';
    hitMesh.position.set(0, FRET_TOP_Y + 0.025, (minZ + maxZ) * 0.5);
    this.group.add(hitMesh);
    this.interactiveMeshes.push(hitMesh);
  }

  private buildStringOverlays(): void {
    for (let i = 0; i < 6; i++) {
      const si = i as GuitarStringIndex;
      // Slightly larger than GLB string radius so additive glow wraps concentrically
      const radius = STRING_RADII[i] + 0.0024;
      const p0 = getStringPoint(si, 0);
      const p1 = getStringPoint(si, 1);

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

      const mat = this.trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uNutPos: { value: p0.clone() },
            uBridgePos: { value: p1.clone() },
            uStopT: { value: 0.0 },
            uAmp: { value: 0.0 },
            uPhase: { value: i * 1.17 },
            uPluckNorm: { value: 0.35 },
            uColor: { value: new THREE.Color(GUITAR_STRING_COLORS[i]) },
            uOpacity: { value: 0.0 },
          },
          vertexShader: GUITAR_STRING_VERTEX_SHADER,
          fragmentShader: GUITAR_STRING_FRAGMENT_SHADER,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );

      const vibratingMesh = new THREE.Mesh(cylGeo, mat);
      vibratingMesh.renderOrder = 7;
      vibratingMesh.visible = false;
      this.group.add(vibratingMesh);

      this.strings.push({
        stringIndex: si,
        vibratingMesh,
        vibratingGeom: cylGeo,
        material: mat,
        stopT: 0,
        energy: 0,
        vibPhase: i * 1.17,
        lastPluckPosNorm: 0.35,
        activeNoteKey: '',
      });
    }
  }

  private buildStringLabels(): void {
    this.stringLabelGroup.name = 'GuitarStringLabels';

    // Pack all 6 static E6..e1 string badges into one 3x2 CanvasTexture atlas (6 draws -> 1 draw)
    const tile = 128;
    const cols = 3;
    const rows = 2;
    const atlasW = tile * cols;
    const atlasH = tile * rows;
    const canvas = document.createElement('canvas');
    canvas.width = atlasW;
    canvas.height = atlasH;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, atlasW, atlasH);

    for (let i = 0; i < 6; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = col * tile + tile / 2;
      const cy = row * tile + tile / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.43, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(12, 18, 32, 0.90)';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = GUITAR_STRING_HEX[i];
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 50px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(GUITAR_STRING_NAMES[i], cx, cy + 2);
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

    const centers = new Float32Array(6 * 3);
    const sizes = new Float32Array(6 * 2);
    const uvRects = new Float32Array(6 * 4);
    const uRef = clamp((BRIDGE_Z - 0.14 - NUT_Z) / SCALE_LENGTH, 0, 1);
    for (let i = 0; i < 6; i++) {
      const si = i as GuitarStringIndex;
      const p = getStringPoint(si, uRef);
      centers[i * 3] = p.x * 1.14;
      centers[i * 3 + 1] = SOUNDBOARD_Y + 0.088;
      centers[i * 3 + 2] = BRIDGE_Z + 0.18;
      sizes[i * 2] = 0.072;
      sizes[i * 2 + 1] = 0.072;

      const col = i % cols;
      const row = Math.floor(i / cols);
      uvRects[i * 4] = col / cols;
      uvRects[i * 4 + 1] = 1.0 - (row + 1) / rows;
      uvRects[i * 4 + 2] = 1 / cols;
      uvRects[i * 4 + 3] = 1 / rows;
    }
    instGeo.setAttribute('aCenter', new THREE.InstancedBufferAttribute(centers, 3));
    instGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 2));
    instGeo.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
    instGeo.instanceCount = 6;
    this.trackGeo(instGeo);

    const mat = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uAtlas: { value: atlasTex },
          uOpacity: { value: 0.92 },
        },
        vertexShader: GUITAR_LABEL_BILLBOARD_VERTEX_SHADER,
        fragmentShader: GUITAR_LABEL_BILLBOARD_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );

    const mesh = new THREE.Mesh(instGeo, mat);
    mesh.name = 'GuitarStringLabelsBatch';
    mesh.frustumCulled = false;
    mesh.renderOrder = 14;
    this.stringLabelGroup.add(mesh);
    this.group.add(this.stringLabelGroup);
  }

  private buildFingerMarkerPool(): void {
    this.fingerMarkersGroup.name = 'GuitarFingerMarkers';

    const padGeo = this.trackGeo(new THREE.SphereGeometry(0.025, 16, 12));
    padGeo.scale(1.0, 0.50, 1.18);
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.030, 0.044, 24));
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < FINGER_POOL_SIZE; i++) {
      const slotGroup = new THREE.Group();
      slotGroup.visible = false;

      const padMat = this.trackMat(
        new THREE.MeshLambertMaterial({
          color: 0xffffff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.82,
          transparent: true,
          opacity: 0.96,
        }),
      );
      const padMesh = new THREE.Mesh(padGeo, padMat);
      slotGroup.add(padMesh);

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = -0.004;
      slotGroup.add(ringMesh);

      const badgeMat = this.trackMat(
        new THREE.SpriteMaterial({
          transparent: true,
          opacity: 0.96,
          depthTest: false,
        }),
      );
      const badgeSprite = new THREE.Sprite(badgeMat);
      // Anchor flush atop the fret stop disc so oblique cameras never detach badges from the neck
      badgeSprite.position.set(0, 0.016, 0);
      badgeSprite.scale.set(0.056, 0.056, 1);
      badgeSprite.renderOrder = 16;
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

    // Open-string nut rings + '0' badges
    const openRingGeo = this.trackGeo(new THREE.TorusGeometry(0.022, 0.0055, 10, 22));
    openRingGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const si = i as GuitarStringIndex;
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: GUITAR_STRING_COLORS[i],
          transparent: true,
          opacity: 0.94,
        }),
      );
      const ring = new THREE.Mesh(openRingGeo, mat);
      const p = getStringPoint(si, 0);
      ring.position.set(p.x, p.y + 0.005, p.z + 0.015);
      ring.visible = false;
      this.fingerMarkersGroup.add(ring);
      this.openNutRings.push(ring);

      const badgeMat = this.trackMat(
        new THREE.SpriteMaterial({
          map: this.getCachedBadge('0', GUITAR_STRING_HEX[i], 'rgba(10, 15, 28, 0.92)'),
          transparent: true,
          opacity: 0.94,
          depthTest: false,
        }),
      );
      const badge = new THREE.Sprite(badgeMat);
      badge.position.set(p.x, p.y + 0.022, p.z);
      badge.scale.set(0.052, 0.052, 1);
      badge.renderOrder = 15;
      badge.visible = false;
      this.fingerMarkersGroup.add(badge);
      this.openNutBadges.push(badge);
    }

    this.group.add(this.fingerMarkersGroup);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.positionBracketMat.opacity = theme === 'light' ? 0.85 : 0.72;
    this.barrePillMat.emissiveIntensity = theme === 'light' ? 0.56 : 0.75;
  }

  public getInteractiveMeshes(): THREE.Object3D[] {
    return this.interactiveMeshes;
  }

  public pickNoteFromIntersection(hit: THREE.Intersection): GuitarPickHit | null {
    const localPt = this.group.worldToLocal(hit.point.clone());
    if (localPt.z < NUT_Z - 0.14 || localPt.z > BRIDGE_Z + 0.05) return null;

    const u = clamp((localPt.z - NUT_Z) / SCALE_LENGTH, 0, 1);
    let bestString: GuitarStringIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 6; i++) {
      const si = i as GuitarStringIndex;
      const sx = STRING_NUT_X[si] + (STRING_BRIDGE_X[si] - STRING_NUT_X[si]) * u;
      const d = Math.abs(localPt.x - sx);
      if (d < bestDist) {
        bestDist = d;
        bestString = si;
      }
    }
    if (bestDist > 0.14) return null;

    // Clicking over soundhole/body plucks the open string cleanly
    const fret = localPt.z > FRETBOARD_END_Z + 0.05 ? 0 : getZToFret(localPt.z);
    const midi = GUITAR_OPEN_MIDI[bestString] + fret;
    const velocity = clamp(0.68 + (1 - bestDist / 0.14) * 0.24, 0.58, 0.94);
    return { midi, stringIndex: bestString, fret, velocity };
  }

  private syncStringUniforms(sv: StringVisual, stopT: number, amp: number, pluckNorm: number): void {
    const u = sv.material.uniforms;
    u.uStopT.value = clamp(stopT, 0, 0.92);
    u.uAmp.value = amp;
    u.uPhase.value = sv.vibPhase;
    u.uPluckNorm.value = pluckNorm;
  }

  public update(
    dt: number,
    elapsedTime: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    activePlans: GuitarNotePlan[],
    manualNotes: ManualGuitarNote[],
    settings: GuitarVisualizerSettings,
  ): boolean {
    let animating = false;
    const isSounding = isPlaying || manualNotes.length > 0;
    const safeBpm = Math.max(24, effectiveBpm || 100);
    const secPerBeat = 60 / safeBpm;
    const msPerBeat = secPerBeat * 1000;

    this.stringLabelGroup.visible = settings.showStringLabels;
    this.fingerMarkersGroup.visible = settings.showFingerMarkers;

    const stringActive = [false, false, false, false, false, false];
    const stringStopT = [0, 0, 0, 0, 0, 0];
    const stringTargetAmp = [0, 0, 0, 0, 0, 0];
    const stringTargetOpacity = [0, 0, 0, 0, 0, 0];
    const stringPluckPos = [0.35, 0.35, 0.35, 0.35, 0.35, 0.35];
    const stringLatestPlan: (GuitarNotePlan | null)[] = [null, null, null, null, null, null];
    const stringElapsedSec = [0, 0, 0, 0, 0, 0];
    const stringPhysics: (GuitarPluckPhysics | null)[] = [null, null, null, null, null, null];

    // Always sample activePlans deterministically at currentBeat so paused timeline scrubbing
    // mirrors exact pluck/strum indicator positions (while string vibration stays strictly 0 when paused).
    for (const plan of activePlans) {
      const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
      const stopT = getFretStopT(si, plan.fret);
      stringStopT[si] = Math.max(stringStopT[si], stopT);

      const elapsedMs = Math.max(0, (currentBeat - plan.startBeat) * msPerBeat);
      const rollMs = plan.chordRollOffsetMs ?? 0;
      if (rollMs > 5 && elapsedMs < rollMs - 4) continue;

      const physics = computeGuitarPluckPhysics(plan, safeBpm, 1.0);
      const elapsedSec = Math.max(0, (elapsedMs - Math.min(rollMs, elapsedMs)) / 1000);
      const durSec = Math.max(0.05, plan.durationBeats * secPerBeat);
      const released = elapsedSec > durSec;
      const env = samplePluckEnvelope(
        elapsedSec,
        durSec,
        physics,
        released,
        released ? elapsedSec - durSec : 0,
      );
      const ampFactor = env * physics.initialAmplitude;

      if (isPlaying) {
        stringActive[si] = true;
      }
      if (ampFactor >= stringTargetAmp[si] || !stringLatestPlan[si]) {
        if (isPlaying) {
          stringTargetAmp[si] = ampFactor;
          stringTargetOpacity[si] = clamp(0.22 + ampFactor * 0.72, 0, 0.94);
        }
        stringPluckPos[si] = physics.pluckPositionNorm;
        stringLatestPlan[si] = plan;
        stringElapsedSec[si] = elapsedSec;
        stringPhysics[si] = physics;
      }
    }

    for (const mn of manualNotes) {
      const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
      const fret = mn.fret ?? clamp(mn.midi - GUITAR_OPEN_MIDI[si], 0, 24);
      const stopT = getFretStopT(si, fret);
      stringActive[si] = true;
      stringStopT[si] = Math.max(stringStopT[si], stopT);
      stringTargetAmp[si] = Math.max(stringTargetAmp[si], 0.85);
      stringTargetOpacity[si] = Math.max(stringTargetOpacity[si], 0.88);
      stringPluckPos[si] = 0.42;
    }

    // 1. Update 6 concentric string cylinders (STRICTLY damped to 0 when !isSounding!)
    for (let i = 0; i < 6; i++) {
      const sv = this.strings[i];
      if (!isSounding) {
        if (sv.energy > 0) {
          sv.energy = 0;
          this.syncStringUniforms(sv, sv.stopT, 0, sv.lastPluckPosNorm);
        }
        // Keep paused view clean & completely static (zero bounce/jitter!)
        sv.vibratingMesh.visible = false;
        sv.material.uniforms.uOpacity.value = 0;
        sv.material.uniforms.uAmp.value = 0;
        continue;
      }

      if (stringActive[i]) {
        sv.stopT = stringStopT[i];
        sv.lastPluckPosNorm = stringPluckPos[i];
      }

      const targetE = stringTargetAmp[i];
      const rate = targetE > sv.energy ? 1 - Math.exp(-dt / 0.015) : 1 - Math.exp(-dt / 0.09);
      sv.energy += (targetE - sv.energy) * rate;
      if (sv.energy < 0.008 && targetE === 0) {
        sv.energy = 0;
      }

      if (sv.energy > 0.008) {
        animating = true;
        const freq = 38 + i * 9;
        sv.vibPhase += dt * freq;
        const amp = STRING_MAX_AMP[i] * sv.energy;
        sv.material.uniforms.uOpacity.value = stringTargetOpacity[i] > 0
          ? Math.max(stringTargetOpacity[i], sv.energy * 0.84)
          : sv.energy * 0.82;
        sv.vibratingMesh.visible = true;
        this.syncStringUniforms(sv, sv.stopT, amp, sv.lastPluckPosNorm);
      } else {
        sv.vibratingMesh.visible = false;
        sv.material.uniforms.uOpacity.value = 0;
        sv.material.uniforms.uAmp.value = 0;
      }
    }

    // 2. Fret stop rings, open-string nut rings, and barre bar pill (kept visible when paused)
    for (let i = 0; i < 6; i++) {
      this.openNutRings[i].visible = false;
      this.openNutBadges[i].visible = false;
    }

    let barreFret = 0;
    let barreMinString = 5;
    let barreMaxString = 0;

    let slotIdx = 0;
    const placeMarker = (
      stringIndex: GuitarStringIndex,
      fret: number,
      finger: number,
      vibratoDepth: number,
      suppressBadge = false,
    ) => {
      if (!settings.showFingerMarkers) return;
      if (fret <= 0 || finger === 0) {
        const ring = this.openNutRings[stringIndex];
        const badge = this.openNutBadges[stringIndex];
        ring.visible = true;
        badge.visible = !suppressBadge;
        const pulse = isSounding ? 1 + Math.sin(elapsedTime * 8.5 + stringIndex) * 0.1 : 1;
        ring.scale.set(pulse, pulse, pulse);
        if (isSounding) animating = true;
        return;
      }
      if (slotIdx >= FINGER_POOL_SIZE) return;
      const slot = this.fingerSlots[slotIdx++];
      slot.group.visible = true;

      const z = getFretCenterZ(fret);
      const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pt = getStringPoint(stringIndex, u);
      const vibOsc =
        isSounding && vibratoDepth > 0.05
          ? Math.sin(elapsedTime * 34 + stringIndex * 1.4) * 0.011 * vibratoDepth
          : 0;
      slot.group.position.set(pt.x + vibOsc, Math.max(pt.y + 0.004, FRET_TOP_Y + 0.006), pt.z);

      const hex = GUITAR_STRING_HEX[stringIndex];
      const color = GUITAR_STRING_COLORS[stringIndex];
      slot.padMat.emissive.setHex(color);
      slot.padMat.emissiveIntensity = isSounding
        ? 0.85 + Math.sin(elapsedTime * 9.5) * 0.14
        : 0.72;
      slot.ringMat.color.setHex(color);
      const ringScale = isSounding ? 1 + Math.sin(elapsedTime * 8) * 0.10 : 1;
      slot.ringMesh.scale.set(ringScale, ringScale, 1);

      slot.badgeSprite.visible = !suppressBadge;
      if (!suppressBadge) {
        const badgeKey = `${finger}:${stringIndex}`;
        if (slot.lastBadgeKey !== badgeKey) {
          slot.badgeMat.map = this.getCachedBadge(String(finger), hex);
          slot.badgeMat.needsUpdate = true;
          slot.lastBadgeKey = badgeKey;
        }
      }
      if (isSounding && vibratoDepth > 0.05) animating = true;
    };

    // Determine active barre range first so covered finger-1 notes hide redundant badges
    for (const plan of activePlans) {
      const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
      if (plan.barreFret && plan.barreFret > 0) {
        barreFret = Math.max(barreFret, Math.round(plan.barreFret));
        barreMinString = Math.min(barreMinString, si);
        barreMaxString = Math.max(barreMaxString, si);
      }
    }
    const showBarrePill = settings.showFingerMarkers && barreFret > 0 && barreMaxString > barreMinString;

    for (const plan of activePlans) {
      const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
      const coveredByBarre =
        showBarrePill && plan.barreFret === barreFret && plan.finger === 1;
      placeMarker(si, plan.fret, plan.finger, plan.vibratoDepth ?? 0, coveredByBarre);
    }
    for (const mn of manualNotes) {
      const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
      const fret = mn.fret ?? clamp(mn.midi - GUITAR_OPEN_MIDI[si], 0, 24);
      const finger = fret === 0 ? 0 : clamp(((fret - 1) % 4) + 1, 1, 4);
      placeMarker(si, fret, finger, 0);
    }
    for (let i = slotIdx; i < FINGER_POOL_SIZE; i++) {
      this.fingerSlots[i].group.visible = false;
    }

    // Sleek barre pill spanning affected strings when barreFret > 0
    if (showBarrePill) {
      const z = getFretCenterZ(barreFret);
      const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pLo = getStringPoint(barreMinString as GuitarStringIndex, u);
      const pHi = getStringPoint(barreMaxString as GuitarStringIndex, u);
      const span = Math.max(0.06, pHi.x - pLo.x);
      const midX = (pLo.x + pHi.x) * 0.5;
      const y = FRET_TOP_Y + 0.011;

      this.barreGroup.visible = true;
      this.barrePillMesh.scale.set(span, 1, 1);
      this.barrePillMesh.position.set(midX, y, z);
      this.barreCapLeft.position.set(pLo.x, y, z);
      this.barreCapRight.position.set(pHi.x, y, z);
      this.barreBadgeSprite.position.set(pLo.x - 0.036, y + 0.018, z);
    } else {
      this.barreGroup.visible = false;
    }

    // 3. Position guide bracket (`Pos I..XX`) along low E6 edge
    if (settings.showFretGuide) {
      const primary = activePlans.find((p) => p.fret > 0) ?? activePlans[0];
      const targetPos = primary
        ? clamp(Math.round(primary.position || 1), 1, ROMAN_POSITIONS.length)
        : this.lastPositionDisplayed;
      if (targetPos !== this.lastPositionDisplayed) {
        this.lastPositionDisplayed = targetPos;
        this.positionLabelMat.map = this.positionTextures[targetPos - 1];
        this.positionLabelMat.needsUpdate = true;
      }

      const zStart = targetPos <= 1 ? NUT_Z : getFretZ(targetPos - 1);
      const zEnd = getFretZ(Math.min(20, targetPos + 3));
      const targetZ = (zStart + zEnd) * 0.5;
      const targetLen = Math.max(0.28, zEnd - zStart);
      const targetOpacity = activePlans.length > 0 ? 0.80 : 0.44;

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

      const edgeX = -(getFretboardHalfWidth(this.currentGuideZ) + 0.026);
      this.positionGuideGroup.visible = true;
      this.positionBracketMesh.position.set(edgeX, FRETBOARD_TOP_Y + 0.008, this.currentGuideZ);
      this.positionBracketMesh.scale.set(1, 1, this.currentGuideLen);
      this.positionBracketMat.opacity = this.currentGuideOpacity;
      this.positionLabelSprite.position.set(edgeX - 0.16, FRETBOARD_TOP_Y + 0.022, this.currentGuideZ);
      this.positionLabelMat.opacity = activePlans.length > 0 ? 0.94 : 0.64;
    } else {
      this.positionGuideGroup.visible = false;
    }

    // 4. Right-hand pluck pulse ring & directional strum arrow over soundhole edge
    for (let i = 0; i < PLUCK_PULSE_POOL_SIZE; i++) {
      this.pluckSlots[i].ringMesh.visible = false;
      this.pluckSlots[i].badgeSprite.visible = false;
    }
    this.strumArrowSprite.visible = false;

    if (settings.showPluckIndicator) {
      let pulseIdx = 0;
      let strumDir: 'down' | 'up' | null = null;
      let strumAgeSec = 99;
      let strumMinStr = 5;
      let strumMaxStr = 0;
      const strumPluckZ = SOUNDHOLE_Z + 0.16;

      for (let i = 0; i < 6; i++) {
        const plan = stringLatestPlan[i];
        const physics = stringPhysics[i];
        if (!plan || !physics) continue;
        const age = stringElapsedSec[i];

        if (plan.strumDirection || plan.rightHandFinger === 'strum-down' || plan.rightHandFinger === 'strum-up') {
          const dir =
            plan.strumDirection ?? (plan.rightHandFinger === 'strum-up' ? 'up' : 'down');
          if (age < strumAgeSec) {
            strumAgeSec = age;
            strumDir = dir;
          }
          if (i < strumMinStr) strumMinStr = i;
          if (i > strumMaxStr) strumMaxStr = i;
          continue;
        }

        // Individual right-hand pluck pulse ring (p / i / m / a)
        if (age <= 0.36 && pulseIdx < PLUCK_PULSE_POOL_SIZE) {
          const normAge = clamp(age / 0.36, 0, 1);
          const slot = this.pluckSlots[pulseIdx++];
          const pluckZ =
            SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * physics.pluckPositionNorm;
          const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
          const pt = getStringPoint(i as GuitarStringIndex, u);
          const scale = 0.72 + normAge * 2.15;
          const alpha = (1 - normAge) * (1 - normAge) * 0.90;

          slot.ringMesh.visible = true;
          slot.ringMesh.position.set(pt.x, pt.y + 0.010, pt.z);
          slot.ringMesh.scale.set(scale, scale, 1);
          slot.ringMat.color.setHex(GUITAR_STRING_COLORS[i]);
          slot.ringMat.opacity = alpha;
          if (isPlaying) animating = true;

          if (settings.showRightHandMarks) {
            const rh: RightHandFinger = plan.rightHandFinger;
            const key = `${rh}:${i}`;
            if (slot.lastBadgeKey !== key) {
              slot.badgeMat.map = this.getCachedBadge(
                rh,
                GUITAR_STRING_HEX[i],
                'rgba(10, 15, 28, 0.92)',
              );
              slot.badgeMat.needsUpdate = true;
              slot.lastBadgeKey = key;
            }
            slot.badgeSprite.visible = true;
            slot.badgeSprite.position.set(pt.x, pt.y + 0.095 + normAge * 0.035, pt.z);
            slot.badgeMat.opacity = clamp((1 - normAge) * 1.15, 0, 0.95);
          }
        }
      }

      if (strumDir && strumAgeSec <= 0.24) {
        const p = clamp(strumAgeSec / 0.24, 0, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        const uStrum = clamp((strumPluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
        const minStr = strumMinStr <= strumMaxStr ? strumMinStr : 0;
        const maxStr = strumMinStr <= strumMaxStr ? strumMaxStr : 5;
        const startX = getStringPoint(minStr as GuitarStringIndex, uStrum).x;
        const endX = getStringPoint(maxStr as GuitarStringIndex, uStrum).x;
        const sweepX =
          strumDir === 'down'
            ? startX + (endX - startX) * eased
            : endX - (endX - startX) * eased;
        const fade = Math.max(0.45, Math.sin(p * Math.PI));

        if (settings.showRightHandMarks) {
          this.strumArrowSprite.visible = true;
          this.strumArrowMat.map = strumDir === 'down' ? this.strumDownTex : this.strumUpTex;
          this.strumArrowMat.opacity = clamp(fade * 1.15, 0, 0.96);
          this.strumArrowSprite.position.set(
            sweepX,
            SOUNDBOARD_Y + 0.115 + Math.sin(p * Math.PI) * 0.025,
            strumPluckZ,
          );
        }
        if (isPlaying) animating = true;
      }
    }

    return animating;
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
    this.badgeTextures.clear();
  }
}
