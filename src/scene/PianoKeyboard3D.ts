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
  WHITE_KEY_TOP_Y,
  WHITE_KEY_WIDTH,
  getKeyGeometrySpec,
  midiToNoteName,
  midiToSolfege,
  type KeyGeometrySpec,
} from '../utils/musicTheory';

export const COLOR_RH = 0xf59e0b;
export const COLOR_RH_BRIGHT = 0xfcd34d;
export const COLOR_LH = 0x38bdf8;
export const COLOR_LH_BRIGHT = 0x7dd3fc;
export const COLOR_USER = 0x34d399;
export const COLOR_USER_BRIGHT = 0x6ee7b7;

export function normalizeVelocity(v: number): number {
  if (!Number.isFinite(v)) return 0.65;
  return v > 1
    ? Math.max(0.05, Math.min(1, v / 127))
    : Math.max(0.05, Math.min(1, v));
}

interface KeyEntry {
  spec: KeyGeometrySpec;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  labelMesh: THREE.Mesh | null;
  labelNoteTex: THREE.CanvasTexture | null;
  labelSolfegeTex: THREE.CanvasTexture | null;
  frontStripMat: THREE.MeshBasicMaterial;
  currentPress: number; // 0 = up, 1 = full press
  targetPress: number;
  targetGlow: number;
  currentGlow: number;
  pedalSustain: number; // 0..1 sympathetic resonance while sustain pedal is held
  pedalColor: THREE.Color;
  activeColor: THREE.Color;
  targetColor: THREE.Color;
  maxDipAngle: number;
  lastActiveHand: Hand | 'user' | null;
  wasPressed: boolean;
}

interface RippleSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
  baseOpacity: number;
  midi: number;
}

const WHITE_KEY_BASE_HEX = 0xf7f4ec;
const BLACK_KEY_BASE_HEX = 0x151821;
const EBONY_BODY_HEX = 0x0d0f14;
const CRIMSON_FELT_HEX = 0x6f1018;
const GOLD_TRIM_HEX = 0xc8a24a;

const WHITE_KEY_DIP_ANGLE = 0.082; // ~4.7 deg
const BLACK_KEY_DIP_ANGLE = 0.076; // ~4.35 deg
const RIPPLE_POOL_SIZE = 36;

export class PianoKeyboard3D {
  public readonly group = new THREE.Group();
  private readonly keys = new Map<number, KeyEntry>();
  private readonly interactiveMeshes: THREE.Object3D[] = [];
  private readonly keyDipCache = new Map<number, number>();

  private readonly ripplePool: RippleSlot[] = [];
  private readonly rippleGeometry = new THREE.PlaneGeometry(1, 1);
  private readonly rippleTexture: THREE.CanvasTexture;

  private readonly pedalGlowMat: THREE.MeshBasicMaterial;
  private pedalGlowIntensity = 0;

  private damperBarGroup!: THREE.Group;
  private damperBrassMat!: THREE.MeshStandardMaterial;
  private damperGlowMat!: THREE.MeshBasicMaterial;
  private damperLift = 0; // 0 = resting on felt, 1 = lifted

  private currentLabelMode: KeyLabelMode = 'note';
  private disposables: Array<{ dispose: () => void }> = [];

  private readonly tmpColor = new THREE.Color();
  private readonly tmpResonanceColor = new THREE.Color();
  private readonly sustainGoldColor = new THREE.Color(0xfbbf24);
  private readonly rhColor = new THREE.Color(COLOR_RH);
  private readonly rhBright = new THREE.Color(COLOR_RH_BRIGHT);
  private readonly lhColor = new THREE.Color(COLOR_LH);
  private readonly lhBright = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly userColor = new THREE.Color(COLOR_USER);
  private readonly userBright = new THREE.Color(COLOR_USER_BRIGHT);

  constructor() {
    this.group.name = 'PianoKeyboard3D';
    this.rippleTexture = this.createRippleTexture();
    this.disposables.push(this.rippleTexture, this.rippleGeometry);

    this.pedalGlowMat = new THREE.MeshBasicMaterial({
      color: COLOR_RH_BRIGHT,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(this.pedalGlowMat);

    this.buildPianoBody();
    this.buildKeys();
    this.buildRipplePool();
    this.setLabelMode('note');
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

      // Soft inner halo + crisp luminous ring
      const grad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, size * 0.5);
      grad.addColorStop(0.0, 'rgba(255,255,255,0.22)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.68, 'rgba(255,255,255,0.88)');
      grad.addColorStop(0.8, 'rgba(255,255,255,0.35)');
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
      ctx.font = '600 44px "Playfair Display", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '10px';
      ctx.fillText('PIANOVIS', canvas.width / 2, canvas.height / 2 + 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  private createKeyLabelTexture(
    text: string,
    isMiddleC: boolean,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);

      // Subtle golden dot on Middle C
      if (isMiddleC) {
        ctx.beginPath();
        ctx.arc(64, 30, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#c89732';
        ctx.fill();
      }

      ctx.font = text.length > 2
        ? '800 42px Inter, -apple-system, sans-serif'
        : '800 50px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isMiddleC ? '#6e4506' : '#141822';
      ctx.fillText(text, 64, isMiddleC ? 82 : 70);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  private createWhiteKeyGeometry(): THREE.BufferGeometry {
    // Beveled profile extruded vertically? Simpler & sharper: extrude cross-section along X,
    // centered cleanly in X, top flush at y = 0, back at z = 0, front at z = WHITE_KEY_DEPTH.
    const w = WHITE_KEY_WIDTH;
    const d = WHITE_KEY_DEPTH;
    const h = WHITE_KEY_HEIGHT;
    const bevel = 0.008;

    const shape = new THREE.Shape();
    // Shape in (Z, Y) then rotate so shape X -> +Z, shape Y -> +Y, extrude along X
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
      bevelSegments: 2,
      curveSegments: 6,
    });

    // Extrusion runs along +Z initially; map:
    // shape X (0..d) -> +Z, shape Y (-h..0) -> +Y, extrude Z (0..extrudeDepth) -> X (centered)
    geom.translate(0, 0, -extrudeDepth / 2);
    geom.rotateY(-Math.PI / 2);
    geom.computeVertexNormals();
    return geom;
  }

  private createBlackKeyGeometry(): THREE.BufferGeometry {
    // Classic grand piano trapezoidal satin ebony key with sloped front ramp.
    // Local space: top flat surface at y = 0, back at z = 0, front at z = BLACK_KEY_DEPTH.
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
      bevelSegments: 2,
      curveSegments: 5,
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
    return geom;
  }

  private buildPianoBody(): void {
    const ebonyMat = new THREE.MeshPhysicalMaterial({
      color: EBONY_BODY_HEX,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85,
    });

    const matteInnerMat = new THREE.MeshStandardMaterial({
      color: 0x07080c,
      roughness: 0.92,
      metalness: 0.05,
    });

    const feltMat = new THREE.MeshStandardMaterial({
      color: CRIMSON_FELT_HEX,
      roughness: 0.96,
      metalness: 0.02,
      emissive: 0x260408,
      emissiveIntensity: 0.45,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: GOLD_TRIM_HEX,
      roughness: 0.28,
      metalness: 0.88,
      emissive: 0x3a2b0d,
      emissiveIntensity: 0.25,
    });

    this.disposables.push(ebonyMat, matteInnerMat, feltMat, goldMat);

    const totalW = KEYBOARD_TOTAL_WIDTH;
    const cheekW = 0.56;
    const fullBodyW = totalW + cheekW * 2 + 0.08;

    // 1. Keybed base underneath keys (prevents background void showing between keys)
    const bedGeo = new THREE.BoxGeometry(fullBodyW, 0.26, WHITE_KEY_DEPTH + 0.62);
    const bed = new THREE.Mesh(bedGeo, matteInnerMat);
    bed.position.set(0, -0.14, 0.04);
    bed.receiveShadow = true;
    this.group.add(bed);
    this.disposables.push(bedGeo);

    // 2. Lacquered lower chassis apron
    const apronGeo = new THREE.BoxGeometry(fullBodyW + 0.08, 0.34, WHITE_KEY_DEPTH + 0.72);
    const apron = new THREE.Mesh(apronGeo, ebonyMat);
    apron.position.set(0, -0.42, 0.06);
    apron.receiveShadow = true;
    this.group.add(apron);
    this.disposables.push(apronGeo);

    // 3. Front keyslip rail (sits just forward and slightly below white key top)
    const slipGeo = new THREE.BoxGeometry(totalW + 0.08, 0.22, 0.14);
    const slip = new THREE.Mesh(slipGeo, ebonyMat);
    slip.position.set(0, 0.005, KEY_FRONT_Z + 0.08);
    slip.receiveShadow = true;
    slip.castShadow = true;
    this.group.add(slip);
    this.disposables.push(slipGeo);

    // Hairline gold accent inlay along front keyslip rail
    const frontGoldGeo = new THREE.BoxGeometry(totalW + 0.08, 0.016, 0.018);
    const frontGold = new THREE.Mesh(frontGoldGeo, goldMat);
    frontGold.position.set(0, 0.115, KEY_FRONT_Z + 0.145);
    this.group.add(frontGold);
    this.disposables.push(frontGoldGeo);

    // Subtle sustain pedal ambient glow bar under front edge
    const pedalBarGeo = new THREE.PlaneGeometry(totalW * 0.92, 0.34);
    const pedalBar = new THREE.Mesh(pedalBarGeo, this.pedalGlowMat);
    pedalBar.rotation.x = -Math.PI / 2;
    pedalBar.position.set(0, -0.57, KEY_FRONT_Z + 0.56);
    this.group.add(pedalBar);
    this.disposables.push(pedalBarGeo);

    // 4. Side cheekblocks (left & right carved lacquered ebony)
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
      bevelSegments: 3,
      curveSegments: 10,
    });
    cheekGeo.translate(0, 0, -cheekW / 2);
    cheekGeo.rotateY(-Math.PI / 2);
    cheekGeo.computeVertexNormals();
    this.disposables.push(cheekGeo);

    const cheekOffsetX = totalW / 2 + cheekW / 2 + 0.04;
    const leftCheek = new THREE.Mesh(cheekGeo, ebonyMat);
    leftCheek.position.set(-cheekOffsetX, 0, 0);
    leftCheek.castShadow = true;
    leftCheek.receiveShadow = true;
    this.group.add(leftCheek);

    const rightCheek = new THREE.Mesh(cheekGeo, ebonyMat);
    rightCheek.position.set(cheekOffsetX, 0, 0);
    rightCheek.castShadow = true;
    rightCheek.receiveShadow = true;
    this.group.add(rightCheek);

    // 5. Low-profile rear fallboard / nameboard directly behind KEY_BACK_Z (top at y = 0.42)
    // so the waterfall runway anchored at y = 0.43 stays 100% unobstructed down to the strike line.
    const fallboardGeo = new THREE.BoxGeometry(totalW + 0.1, 0.22, 0.16);
    const fallboard = new THREE.Mesh(fallboardGeo, ebonyMat);
    fallboard.position.set(0, 0.31, KEY_BACK_Z - 0.1);
    fallboard.castShadow = false;
    fallboard.receiveShadow = true;
    this.group.add(fallboard);
    this.disposables.push(fallboardGeo);

    // Gold pinstripe along the upper lip of the low-profile fallboard
    const backGoldGeo = new THREE.BoxGeometry(totalW + 0.08, 0.012, 0.016);
    const backGold = new THREE.Mesh(backGoldGeo, goldMat);
    backGold.position.set(0, 0.414, KEY_BACK_Z - 0.016);
    this.group.add(backGold);
    this.disposables.push(backGoldGeo);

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
    this.group.add(plate);
    this.disposables.push(plateTex, plateMat, plateGeo);

    // 6. Deep crimson felt strip nestled right along KEY_BACK_Z
    const feltGeo = new THREE.BoxGeometry(totalW + 0.04, 0.056, 0.068);
    const felt = new THREE.Mesh(feltGeo, feltMat);
    felt.position.set(0, WHITE_KEY_TOP_Y + 0.026, KEY_BACK_Z - 0.012);
    felt.receiveShadow = true;
    this.group.add(felt);
    this.disposables.push(feltGeo);

    // 6b. Sculpted polished brass sustain damper lift bar behind the crimson felt
    this.damperBarGroup = new THREE.Group();
    this.damperBarGroup.name = 'SustainDamperBar';
    this.damperBrassMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      roughness: 0.2,
      metalness: 0.92,
      emissive: 0xb47b18,
      emissiveIntensity: 0.16,
    });
    this.damperGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const damperRailGeo = new THREE.BoxGeometry(totalW + 0.04, 0.028, 0.024);
    const damperRail = new THREE.Mesh(damperRailGeo, this.damperBrassMat);
    damperRail.position.set(0, WHITE_KEY_TOP_Y + 0.046, KEY_BACK_Z - 0.01);
    this.damperBarGroup.add(damperRail);

    // Slim specular lip along the front top edge of the damper rail
    const damperLipGeo = new THREE.BoxGeometry(totalW + 0.04, 0.01, 0.012);
    const damperLip = new THREE.Mesh(damperLipGeo, this.damperGlowMat);
    damperLip.position.set(0, WHITE_KEY_TOP_Y + 0.058, KEY_BACK_Z + 0.002);
    this.damperBarGroup.add(damperLip);

    // Small brass lift brackets spaced across the keyboard for grand-piano mechanical detail
    const bracketGeo = new THREE.BoxGeometry(0.048, 0.05, 0.028);
    const bracketCount = 9;
    for (let i = 0; i < bracketCount; i++) {
      const t = i / (bracketCount - 1) - 0.5;
      const bracket = new THREE.Mesh(bracketGeo, this.damperBrassMat);
      bracket.position.set(t * totalW * 0.94, WHITE_KEY_TOP_Y + 0.044, KEY_BACK_Z - 0.012);
      this.damperBarGroup.add(bracket);
    }

    this.group.add(this.damperBarGroup);
    this.disposables.push(
      this.damperBrassMat,
      this.damperGlowMat,
      damperRailGeo,
      damperLipGeo,
      bracketGeo,
    );

    // 7. Concert hall glossy dark floor plane reflecting soft stage light
    const floorGeo = new THREE.PlaneGeometry(60, 40);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x06080d,
      roughness: 0.26,
      metalness: 0.45,
      clearcoat: 0.65,
      clearcoatRoughness: 0.24,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.59, -3.5);
    floor.receiveShadow = true;
    this.group.add(floor);
    this.disposables.push(floorGeo, floorMat);
  }

  private buildKeys(): void {
    const whiteGeo = this.createWhiteKeyGeometry();
    const blackGeo = this.createBlackKeyGeometry();
    const labelGeo = new THREE.PlaneGeometry(WHITE_KEY_WIDTH * 0.86, WHITE_KEY_WIDTH * 0.86);
    const whiteStripGeo = new THREE.BoxGeometry(WHITE_KEY_WIDTH - 0.026, 0.026, 0.018);
    const blackStripGeo = new THREE.BoxGeometry(BLACK_KEY_WIDTH - 0.032, 0.018, 0.018);
    this.disposables.push(whiteGeo, blackGeo, labelGeo, whiteStripGeo, blackStripGeo);

    for (let midi: number = KEY_RANGE.MIN_MIDI; midi <= KEY_RANGE.MAX_MIDI; midi++) {
      const spec = getKeyGeometrySpec(midi);
      const isMiddleC = midi === 60;

      const pivot = new THREE.Group();
      pivot.position.set(
        spec.x,
        spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y,
        KEY_BACK_Z,
      );

      const baseColor = new THREE.Color(
        spec.isBlack ? BLACK_KEY_BASE_HEX : WHITE_KEY_BASE_HEX,
      );
      const baseEmissive = new THREE.Color(0x000000);

      const material = new THREE.MeshPhysicalMaterial({
        color: baseColor.clone(),
        emissive: baseEmissive.clone(),
        emissiveIntensity: 0,
        roughness: spec.isBlack ? 0.34 : 0.22,
        metalness: spec.isBlack ? 0.14 : 0.03,
        clearcoat: spec.isBlack ? 0.45 : 0.62,
        clearcoatRoughness: spec.isBlack ? 0.28 : 0.14,
      });

      const mesh = new THREE.Mesh(spec.isBlack ? blackGeo : whiteGeo, material);
      mesh.castShadow = spec.isBlack;
      mesh.receiveShadow = true;
      mesh.userData = { midi };
      pivot.add(mesh);

      // Crisp luminous front-edge strip on depressed keys so active keys read clearly through hands
      const frontStripMat = new THREE.MeshBasicMaterial({
        color: COLOR_RH_BRIGHT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const frontStrip = new THREE.Mesh(
        spec.isBlack ? blackStripGeo : whiteStripGeo,
        frontStripMat,
      );
      frontStrip.position.set(
        0,
        spec.isBlack ? -0.012 : -0.014,
        spec.isBlack ? BLACK_KEY_DEPTH - 0.08 : WHITE_KEY_DEPTH + 0.002,
      );
      frontStrip.renderOrder = 2;
      pivot.add(frontStrip);
      this.disposables.push(frontStripMat);

      let labelMesh: THREE.Mesh | null = null;
      let labelNoteTex: THREE.CanvasTexture | null = null;
      let labelSolfegeTex: THREE.CanvasTexture | null = null;

      if (!spec.isBlack) {
        const noteName = midiToNoteName(midi);
        const solfege = midiToSolfege(midi);
        labelNoteTex = this.createKeyLabelTexture(noteName, isMiddleC);
        labelSolfegeTex = this.createKeyLabelTexture(solfege, isMiddleC);
        const labelMat = new THREE.MeshBasicMaterial({
          map: labelNoteTex,
          transparent: true,
          opacity: isMiddleC ? 1.0 : 0.94,
          depthWrite: false,
        });
        labelMesh = new THREE.Mesh(labelGeo, labelMat);
        labelMesh.rotation.x = -Math.PI / 2;
        labelMesh.position.set(0, 0.005, WHITE_KEY_DEPTH - 0.175);
        labelMesh.renderOrder = 2;
        pivot.add(labelMesh);
        this.disposables.push(labelNoteTex, labelSolfegeTex, labelMat);
      }

      this.group.add(pivot);
      this.interactiveMeshes.push(mesh);
      this.disposables.push(material);
      this.keyDipCache.set(midi, 0);

      this.keys.set(midi, {
        spec,
        pivot,
        mesh,
        material,
        baseColor,
        baseEmissive,
        labelMesh,
        labelNoteTex,
        labelSolfegeTex,
        frontStripMat,
        currentPress: 0,
        targetPress: 0,
        targetGlow: 0,
        currentGlow: 0,
        pedalSustain: 0,
        pedalColor: new THREE.Color(COLOR_RH),
        activeColor: new THREE.Color(COLOR_RH),
        targetColor: new THREE.Color(COLOR_RH),
        maxDipAngle: spec.isBlack ? BLACK_KEY_DIP_ANGLE : WHITE_KEY_DIP_ANGLE,
        lastActiveHand: null,
        wasPressed: false,
      });
    }
  }

  private buildRipplePool(): void {
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.rippleTexture,
        color: COLOR_RH_BRIGHT,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.rippleGeometry, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.group.add(mesh);
      this.disposables.push(mat);

      this.ripplePool.push({
        mesh,
        material: mat,
        active: false,
        age: 0,
        duration: 0.55,
        maxScale: 0.9,
        baseOpacity: 0.7,
        midi: 60,
      });
    }
  }

  private spawnRipple(
    midi: number,
    colorHex: number,
    velocity: number,
    showDynamics: boolean,
  ): void {
    const entry = this.keys.get(midi);
    if (!entry) return;

    // Pick first idle slot or oldest running slot
    let slot = this.ripplePool.find((r) => !r.active);
    if (!slot) {
      slot = this.ripplePool[0];
      for (let i = 1; i < this.ripplePool.length; i++) {
        if (this.ripplePool[i].age > slot.age) slot = this.ripplePool[i];
      }
    }

    const v = showDynamics ? normalizeVelocity(velocity) : 0.7;
    const spec = entry.spec;
    const strikeZ = spec.isBlack
      ? BLACK_KEY_CENTER_Z + 0.16
      : KEY_FRONT_Z - 0.34;
    const baseY = spec.isBlack
      ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.012
      : WHITE_KEY_TOP_Y + 0.012;

    slot.active = true;
    slot.age = 0;
    slot.midi = midi;
    slot.duration = 0.42 + v * 0.28;
    slot.maxScale = (spec.isBlack ? 0.52 : 0.72) + v * 0.68;
    slot.baseOpacity = 0.32 + v * 0.58;
    slot.material.color.setHex(colorHex);
    slot.material.opacity = slot.baseOpacity;
    slot.mesh.position.set(spec.x, baseY, strikeZ);
    slot.mesh.scale.setScalar(0.14);
    slot.mesh.visible = true;
  }

  public setLabelMode(mode: KeyLabelMode): void {
    if (this.currentLabelMode === mode) return;
    this.currentLabelMode = mode;

    this.keys.forEach((entry) => {
      if (!entry.labelMesh) return;
      if (mode === 'none') {
        entry.labelMesh.visible = false;
        return;
      }
      entry.labelMesh.visible = true;
      const mat = entry.labelMesh.material as THREE.MeshBasicMaterial;
      const tex =
        mode === 'solfege' ? entry.labelSolfegeTex : entry.labelNoteTex;
      if (tex && mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
    });
  }

  public getInteractiveMeshes(): THREE.Object3D[] {
    return this.interactiveMeshes;
  }

  public pickMidiFromIntersection(hit: THREE.Intersection): number | null {
    const midi = hit.object?.userData?.midi;
    return typeof midi === 'number' ? midi : null;
  }

  /** Returns the current downward vertical dip (world units) at the front playing edge of a key. */
  public getKeyDipOffset(midi: number): number {
    return this.keyDipCache.get(midi) ?? 0;
  }

  /** Returns the exact 3D strike position for hands/effects on a given key (accounting for live dip). */
  public getKeyStrikePoint(midi: number, target: THREE.Vector3): THREE.Vector3 {
    const entry = this.keys.get(midi);
    const spec = entry?.spec ?? getKeyGeometrySpec(midi);
    const dip = this.keyDipCache.get(midi) ?? 0;
    const z = spec.isBlack ? BLACK_KEY_CENTER_Z + 0.24 : KEY_FRONT_Z - 0.34;
    const y =
      (spec.isBlack
        ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT
        : WHITE_KEY_TOP_Y) - dip;
    return target.set(spec.x, y, z);
  }

  public update(
    dt: number,
    activeNotes: NoteEvent[],
    manualActiveNotes: number[],
    pedalActive: boolean,
    settings: VisualizerSettings,
  ): void {
    this.setLabelMode(settings.keyLabelMode);

    // Reset targets
    this.keys.forEach((entry) => {
      entry.targetPress = 0;
      entry.targetGlow = 0;
      entry.lastActiveHand = null;
    });

    // Apply playback active notes
    for (let i = 0; i < activeNotes.length; i++) {
      const note = activeNotes[i];
      const entry = this.keys.get(note.midi);
      if (!entry) continue;
      const v = settings.showDynamics ? normalizeVelocity(note.velocity) : 0.78;
      const pressStrength = 0.68 + v * 0.32;
      if (pressStrength > entry.targetPress) {
        entry.targetPress = pressStrength;
        entry.targetGlow = 0.45 + v * 0.75;
        entry.lastActiveHand = note.hand;
        entry.targetColor.copy(
          note.hand === 'right' ? this.rhColor : this.lhColor,
        ).lerp(
          note.hand === 'right' ? this.rhBright : this.lhBright,
          v * 0.42,
        );
        if (!entry.wasPressed) {
          this.spawnRipple(
            note.midi,
            note.hand === 'right' ? COLOR_RH_BRIGHT : COLOR_LH_BRIGHT,
            v,
            settings.showDynamics,
          );
        }
      }
    }

    // Apply manual user free-play notes
    for (let i = 0; i < manualActiveNotes.length; i++) {
      const midi = manualActiveNotes[i];
      const entry = this.keys.get(midi);
      if (!entry) continue;
      entry.targetPress = 0.96;
      entry.targetGlow = 0.95;
      entry.lastActiveHand = 'user';
      entry.targetColor.copy(this.userColor).lerp(this.userBright, 0.32);
      if (!entry.wasPressed) {
        this.spawnRipple(midi, COLOR_USER_BRIGHT, 0.85, true);
      }
    }

    // Smooth spring-damped attack (~0.04s) & release (~0.09s)
    const attackRate = 1 - Math.exp(-dt / 0.022);
    const releaseRate = 1 - Math.exp(-dt / 0.055);
    const colorRate = 1 - Math.exp(-dt / 0.04);

    this.keys.forEach((entry, midi) => {
      const isPressing = entry.targetPress > entry.currentPress;
      const rate = isPressing ? attackRate : releaseRate;
      entry.currentPress += (entry.targetPress - entry.currentPress) * rate;
      if (entry.currentPress < 0.001 && entry.targetPress === 0) {
        entry.currentPress = 0;
      }

      entry.currentGlow += (entry.targetGlow - entry.currentGlow) * rate;
      if (entry.currentGlow < 0.001 && entry.targetGlow === 0) {
        entry.currentGlow = 0;
      }

      entry.activeColor.lerp(entry.targetColor, colorRate);
      entry.wasPressed = entry.targetPress > 0;

      // Track pedal-sustained sympathetic resonance glow
      if (entry.targetPress > 0) {
        if (settings.showPedal && pedalActive) {
          entry.pedalSustain = 1.0;
          entry.pedalColor.copy(entry.targetColor);
        } else {
          entry.pedalSustain *= Math.exp(-dt / 0.08);
        }
      } else if (settings.showPedal && pedalActive) {
        // Released while sustain pedal is held: slow warm sympathetic decay
        entry.pedalSustain *= Math.exp(-dt / 2.6);
      } else {
        // Damper drops cleanly (~0.2s)
        entry.pedalSustain *= Math.exp(-dt / 0.07);
      }
      if (entry.pedalSustain < 0.004) entry.pedalSustain = 0;

      const angle = entry.currentPress * entry.maxDipAngle;
      entry.pivot.rotation.x = angle;

      // Exact dip at the finger strike distance along the key
      const leverArm = entry.spec.isBlack
        ? BLACK_KEY_CENTER_Z + 0.24 - KEY_BACK_Z
        : KEY_FRONT_Z - 0.34 - KEY_BACK_Z;
      this.keyDipCache.set(midi, Math.sin(angle) * leverArm);

      // Tint key face and emissive glow cleanly — keep white-key labels sharp & legible
      const glow = entry.currentGlow;
      const sustainGlow = entry.pedalSustain * (1 - Math.min(1, entry.currentPress * 1.4));
      const tintAmt = entry.spec.isBlack
        ? Math.min(0.7, glow * 0.64 + sustainGlow * 0.22)
        : Math.min(0.64, glow * 0.56 + sustainGlow * 0.16);

      this.tmpColor.copy(entry.baseColor).lerp(entry.activeColor, tintAmt);
      if (sustainGlow > 0.01) {
        this.tmpResonanceColor.copy(entry.pedalColor).lerp(this.sustainGoldColor, 0.45);
        this.tmpColor.lerp(this.tmpResonanceColor, sustainGlow * 0.22);
      }
      entry.material.color.copy(this.tmpColor);

      if (glow > 0.005) {
        entry.material.emissive.copy(entry.activeColor);
        entry.material.emissiveIntensity = entry.spec.isBlack
          ? glow * 0.72
          : glow * 0.26;
      } else if (sustainGlow > 0.01) {
        this.tmpResonanceColor.copy(entry.pedalColor).lerp(this.sustainGoldColor, 0.5);
        entry.material.emissive.copy(this.tmpResonanceColor);
        entry.material.emissiveIntensity = entry.spec.isBlack
          ? sustainGlow * 0.3
          : sustainGlow * 0.16;
      } else {
        entry.material.emissiveIntensity = 0;
      }

      // Crisp front-edge luminous highlight on actively depressed keys
      entry.frontStripMat.color.copy(entry.activeColor);
      entry.frontStripMat.opacity = Math.min(0.95, entry.currentPress * 0.88);
    });

    // Update ripple pool (zero allocations)
    for (let i = 0; i < this.ripplePool.length; i++) {
      const slot = this.ripplePool[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.mesh.visible = false;
        slot.material.opacity = 0;
        continue;
      }
      const p = slot.age / slot.duration;
      const eased = 1 - Math.pow(1 - p, 2.4);
      const scale = 0.14 + eased * slot.maxScale;
      slot.mesh.scale.set(scale, scale, 1);
      slot.material.opacity = slot.baseOpacity * (1 - p) * (1 - p * 0.35);

      const entry = this.keys.get(slot.midi);
      if (entry) {
        const dip = this.keyDipCache.get(slot.midi) ?? 0;
        const baseY =
          (entry.spec.isBlack
            ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT
            : WHITE_KEY_TOP_Y) -
          dip +
          0.015;
        slot.mesh.position.y = baseY;
      }
    }

    // Subtle sustain pedal floor glow + realistic 3D brass damper bar lift
    const pedalShown = settings.showPedal && pedalActive;
    const targetPedalGlow = pedalShown ? 0.26 : 0;
    this.pedalGlowIntensity +=
      (targetPedalGlow - this.pedalGlowIntensity) * (1 - Math.exp(-dt / 0.1));
    this.pedalGlowMat.opacity = this.pedalGlowIntensity;
    if (this.pedalGlowIntensity > 0.005) {
      this.pedalGlowMat.color.copy(this.rhBright);
    }

    const targetLift = pedalShown ? 1 : 0;
    const liftTau = targetLift > this.damperLift ? 0.042 : 0.075;
    this.damperLift += (targetLift - this.damperLift) * (1 - Math.exp(-dt / liftTau));
    this.damperBarGroup.visible = settings.showPedal;
    this.damperBarGroup.position.y = this.damperLift * 0.045;
    this.damperBrassMat.emissiveIntensity = 0.16 + this.damperLift * 0.68;
    this.damperGlowMat.opacity = this.damperLift * 0.85;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.keys.clear();
    this.interactiveMeshes.length = 0;
  }
}
