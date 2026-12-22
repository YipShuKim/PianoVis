import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PlaybackSnapshot } from '../../types/piano';
import type {
  DrumCameraPreset,
  DrumLimb,
  DrumNotePlan,
  DrumPieceId,
  DrumSceneCallbacks,
  DrumSongDefinition,
  DrumVisualizerSettings,
  ManualDrumHit,
} from '../../types/drums';
import { DEFAULT_DRUM_SETTINGS } from '../../types/drums';
import {
  DRUM_PIECES_LAYOUT,
  buildDrumKitMesh,
  getStrikeTarget,
  type DrumKitHandles,
} from './DrumGeometry3D';
import { DrumSticks3D } from './DrumSticks3D';
import { DrumDrummer3D } from './DrumDrummer3D';

const USER_ZOOM_MIN = 0.42;
const USER_ZOOM_MAX = 2.4;
const USER_PAN_X_LIMIT = 2.2;
const USER_PAN_Z_LIMIT = 2.2;
const CAMERA_PITCH_MIN = 0.08;
const CAMERA_PITCH_MAX = 1.52;
const CAMERA_DIST_MIN = 0.65;
const CAMERA_DIST_MAX = 6.5;
const CLICK_DRAG_THRESHOLD_PX = 6;
// Compact time-based lookahead (~0.85 s over 0.42 m => ~0.49 m/s crisp studio drop)
const HIGHWAY_LOOKAHEAD_BASE_SEC = 0.85;
const HIGHWAY_DROP_HEIGHT_M = 0.42;
const HIGHWAY_MAX_PER_PIECE = 2;
const HIGHWAY_MAX_TOTAL_MARKERS = 10;
const FOCUS_BLOOM_MAX_SLOTS = 12;
const SPARKLE_POOL_SIZE = 72;

const _UP_AXIS = new THREE.Vector3(0, 1, 0);

const COMET_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COMET_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uIsLight;
  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.002) discard;
    float u = vUv.x * 2.0 - 1.0;
    float v = vUv.y;

    // Slim soft vertical waist (~2.2 cm visual width inside 4.4 cm quad)
    float coreX = exp(-u * u * 18.0);
    // Bright white-hot droplet bead at head (v ~ 0.14)
    float head = exp(-pow((v - 0.12) / 0.11, 2.0)) * exp(-u * u * 9.5);
    // Smooth fading tail stretching upward (~11 cm visual tail)
    float tailMask = smoothstep(0.02, 0.14, v) * smoothstep(1.0, 0.72, v);
    float tail = exp(-max(0.0, v - 0.12) * 3.1) * tailMask * coreX;

    float energy = clamp(head * 1.05 + tail * 0.72, 0.0, 1.0);
    float alpha = energy * uOpacity;
    if (alpha <= 0.004) discard;

    vec3 darkCol = mix(uColor, vec3(1.0, 0.99, 0.96), clamp(head * 0.78, 0.0, 0.85));
    vec3 lightCol = mix(uColor * 0.82, uColor, clamp(head * 0.55, 0.0, 0.55));
    vec3 finalCol = mix(darkCol, lightCol, uIsLight);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const FOCUS_BLOOM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FOCUS_BLOOM_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFrac;
  uniform float uIsLight;
  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float softHalo = exp(-r * r * 8.5) * smoothstep(1.0, 0.65, r);
    float pinpoint = exp(-r * r * 36.0) * (1.0 - uFrac * 0.55);
    float alpha = clamp((softHalo * 0.62 + pinpoint * 0.58) * uOpacity, 0.0, 0.85);
    if (alpha <= 0.004) discard;

    vec3 darkCol = mix(uColor, vec3(1.0, 0.98, 0.93), clamp(pinpoint * 0.65, 0.0, 0.72));
    vec3 lightCol = mix(uColor * 0.78, uColor, clamp(pinpoint * 0.45, 0.0, 0.45));
    gl_FragColor = vec4(mix(darkCol, lightCol, uIsLight), alpha);
  }
`;

const SPARKLE_VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (360.0 / max(0.35, -mvPos.z)), 2.0, 26.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPARKLE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float glow = exp(-r * r * 9.0);
    float star = exp(-abs(p.x) * 8.0) * exp(-abs(p.y) * 2.2) + exp(-abs(p.y) * 8.0) * exp(-abs(p.x) * 2.2);
    float mask = clamp((glow * 0.78 + star * 0.34) * smoothstep(1.0, 0.62, r), 0.0, 1.0);
    gl_FragColor = vec4(vColor, mask * vAlpha);
  }
`;

interface CometDropSlot {
  group: THREE.Group;
  mat: THREE.ShaderMaterial;
}

interface FocusBloomSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface SparkleParticle {
  active: boolean;
  ageSec: number;
  durationSec: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  baseSize: number;
  r: number;
  g: number;
  b: number;
}

function getHighwayVisualGroup(piece: DrumPieceId): string {
  if (piece === 'hihat-closed' || piece === 'hihat-open' || piece === 'hihat-pedal') return 'hihat';
  if (piece === 'ride' || piece === 'ride-bell') return 'ride';
  if (piece === 'snare' || piece === 'rimshot') return 'snare';
  return piece;
}

interface CymbalWobbleState {
  phase: number;
  amp: number;
  dirX: number;
  dirZ: number;
  baseRotX: number;
  baseRotZ: number;
}

interface ActiveRippleState {
  ageSec: number;
  durationSec: number;
  intensity: number;
}

export interface DrumKinematicsAuditSnapshot {
  isPlaying: boolean;
  currentBeat: number;
  sticks: {
    leftTipErrorM: number;
    rightTipErrorM: number;
    leftPiece: DrumPieceId;
    rightPiece: DrumPieceId;
  };
  hands: {
    leftErrorM: number;
    rightErrorM: number;
    leftLoaded: boolean;
    rightLoaded: boolean;
  };
  feet: {
    kickDepress01: number;
    hihatOpenness01: number;
    rightFootContactErrorM: number;
    leftFootContactErrorM: number;
  };
  maxCymbalWobbleAmp: number;
  maxRippleOpacity: number;
}

interface PendingClick {
  pointerId: number;
  startX: number;
  startY: number;
  piece: DrumPieceId;
  triggered: boolean;
}

function getCameraPresetFraming(preset: DrumCameraPreset): {
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
} {
  switch (preset) {
    case 'first-person':
      return {
        pos: new THREE.Vector3(0.0, 1.54, 0.44),
        lookAt: new THREE.Vector3(0.0, 0.68, -0.14),
        fov: 58,
      };
    case 'overhead':
      return {
        pos: new THREE.Vector3(0.0, 3.16, 0.36),
        lookAt: new THREE.Vector3(0.0, 0.56, 0.08),
        fov: 48,
      };
    case 'pedals':
      return {
        pos: new THREE.Vector3(0.24, 0.36, 0.48),
        lookAt: new THREE.Vector3(-0.14, 0.12, 0.08),
        fov: 56,
      };
    case 'third-person':
    default:
      return {
        pos: new THREE.Vector3(2.26, 1.88, 1.44),
        lookAt: new THREE.Vector3(-0.02, 0.72, 0.08),
        fov: 44,
      };
  }
}

export class DrumSceneManager {
  private static readonly MAX_DPR = 3;
  private static readonly MAX_BACKING_PIXELS = 8_500_000;

  private readonly container: HTMLElement;
  private readonly callbacks: DrumSceneCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly kit: DrumKitHandles;
  private readonly sticks: DrumSticks3D;
  private readonly drummer: DrumDrummer3D;

  private readonly stageMesh: THREE.Mesh;
  private readonly stageGeo: THREE.CircleGeometry;
  private readonly stageMat: THREE.MeshStandardMaterial;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;

  // 3D studio VFX: dual-cross comet light-drops, surface focus blooms & sparkle pool
  private readonly highwayGroup = new THREE.Group();
  private readonly cometPool: CometDropSlot[] = [];
  private readonly cometPlaneGeo: THREE.PlaneGeometry;
  private readonly focusBloomPool: FocusBloomSlot[] = [];
  private readonly focusBloomGeo: THREE.PlaneGeometry;

  private readonly sparkleGeo: THREE.BufferGeometry;
  private readonly sparkleMat: THREE.ShaderMaterial;
  private readonly sparklePoints: THREE.Points;
  private readonly sparklePosArr = new Float32Array(SPARKLE_POOL_SIZE * 3);
  private readonly sparkleColArr = new Float32Array(SPARKLE_POOL_SIZE * 3);
  private readonly sparkleAlphaArr = new Float32Array(SPARKLE_POOL_SIZE);
  private readonly sparkleSizeArr = new Float32Array(SPARKLE_POOL_SIZE);
  private readonly sparkles: SparkleParticle[] = [];
  private sparkleCursor = 0;

  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly activePointers = new Map<number, PendingClick>();
  private readonly touchPoints = new Map<number, { x: number; y: number }>();

  private readonly cymbalWobbles: Record<'hihat' | 'crash-left' | 'crash-right' | 'ride', CymbalWobbleState>;
  private readonly rippleStates: Partial<Record<DrumPieceId, ActiveRippleState>> = {};
  private readonly triggeredBeatIndex = new Map<string, number>();

  private latestSnapshot: PlaybackSnapshot | null = null;
  private snapshotRef: { current: PlaybackSnapshot } | null = null;
  private latestSong: DrumSongDefinition | null = null;
  private latestPlans: DrumNotePlan[] = [];
  private lastPlansRef: DrumNotePlan[] | null = null;
  private latestSettings: DrumVisualizerSettings = DEFAULT_DRUM_SETTINGS;
  private lastManualKey = '';
  private lastBeatSeen = -1;
  private lastIsPlaying = false;

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private disposed = false;
  private contextLost = false;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 0;
  private currentTheme: 'dark' | 'light' = 'dark';
  private lastRenderActive = true;

  // Camera state
  private lastCameraPreset: DrumCameraPreset | '' = '';
  private baseCamPos = new THREE.Vector3(1.66, 1.54, 1.18);
  private baseLookAt = new THREE.Vector3(-0.02, 0.62, -0.06);
  private currentCamPos = new THREE.Vector3(1.66, 1.54, 1.18);
  private currentLookAt = new THREE.Vector3(-0.02, 0.62, -0.06);
  private targetCamPos = new THREE.Vector3(1.66, 1.54, 1.18);
  private targetLookAt = new THREE.Vector3(-0.02, 0.62, -0.06);
  private targetFov = 40;
  private currentFov = 40;

  private targetUserZoom = 1.0;
  private currentUserZoom = 1.0;
  private targetUserPanX = 0;
  private currentUserPanX = 0;
  private targetUserPanZ = 0;
  private currentUserPanZ = 0;
  private targetUserYawDelta = 0;
  private currentUserYawDelta = 0;
  private targetUserPitchDelta = 0;
  private currentUserPitchDelta = 0;
  private lastReportedAdjusted = false;

  // Pointer drag state
  private cameraDragMode: 'none' | 'pan' | 'orbit' = 'none';
  private cameraDragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private twoFingerActive = false;
  private lastPinchDist = 0;
  private lastPinchMidX = 0;
  private lastPinchMidY = 0;

  private readonly boundTick: (t: number) => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerMove: (e: PointerEvent) => void;
  private readonly boundPointerUp: (e: PointerEvent) => void;
  private readonly boundWheel: (e: WheelEvent) => void;
  private readonly boundDoubleClick: (e: MouseEvent) => void;
  private readonly boundContextMenu: (e: MouseEvent) => void;
  private readonly boundWindowBlur: () => void;
  private readonly boundVisibilityChange: () => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: DrumSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const initH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const initDpr = this.computeTargetDpr(initW, initH);
    this.lastWidth = initW;
    this.lastHeight = initH;
    this.lastDpr = initDpr;

    this.renderer.setPixelRatio(initDpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'pointer';
    this.renderer.setSize(initW, initH, false);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0d16);
    this.scene.fog = new THREE.FogExp2(0x0a0d16, 0.085);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(40, initW / initH, 0.04, 80);

    // Concert studio lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xeef2ff, 0x3b2a1c, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.keyLight.position.set(2.4, 4.2, 2.6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 12;
    this.keyLight.shadow.camera.left = -2.0;
    this.keyLight.shadow.camera.right = 2.0;
    this.keyLight.shadow.camera.top = 2.0;
    this.keyLight.shadow.camera.bottom = -2.0;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 1.35);
    this.rimLight.position.set(-2.8, 2.6, -2.5);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xfde68a, 0.62);
    this.fillLight.position.set(-2.2, 1.8, 2.4);
    this.scene.add(this.fillLight);

    // Subtle reflective dark stage floor
    this.stageGeo = new THREE.CircleGeometry(28.0, 64);
    this.stageGeo.rotateX(-Math.PI / 2);
    this.stageMat = new THREE.MeshStandardMaterial({
      color: 0x0e1320,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.65,
    });
    this.stageMesh = new THREE.Mesh(this.stageGeo, this.stageMat);
    this.stageMesh.receiveShadow = true;
    this.scene.add(this.stageMesh);

    const maxAnisotropy = Math.min(16, Math.max(1, this.renderer.capabilities.getMaxAnisotropy() || 4));
    this.kit = buildDrumKitMesh(this.currentTheme, maxAnisotropy);
    this.sticks = new DrumSticks3D();
    this.drummer = new DrumDrummer3D(() => {
      this.drummer.setCameraPreset(this.latestSettings.cameraPreset);
      this.requestRender();
    });
    this.scene.add(this.kit.root, this.sticks.group, this.drummer.group);

    this.cymbalWobbles = {
      hihat: {
        phase: 0,
        amp: 0,
        dirX: 1,
        dirZ: 0.5,
        baseRotX: 0,
        baseRotZ: 0,
      },
      'crash-left': {
        phase: 0,
        amp: 0,
        dirX: 1,
        dirZ: 0.3,
        baseRotX: DRUM_PIECES_LAYOUT['crash-left'].rotation.x,
        baseRotZ: DRUM_PIECES_LAYOUT['crash-left'].rotation.z,
      },
      'crash-right': {
        phase: 0,
        amp: 0,
        dirX: 1,
        dirZ: -0.3,
        baseRotX: DRUM_PIECES_LAYOUT['crash-right'].rotation.x,
        baseRotZ: DRUM_PIECES_LAYOUT['crash-right'].rotation.z,
      },
      ride: {
        phase: 0,
        amp: 0,
        dirX: 0.8,
        dirZ: 0.4,
        baseRotX: DRUM_PIECES_LAYOUT.ride.rotation.x,
        baseRotZ: DRUM_PIECES_LAYOUT.ride.rotation.z,
      },
    };

    // Pooled dual-cross comet light-drops + surface focus blooms (zero RingGeometry)
    this.highwayGroup.name = 'DrumNoteHighway';
    this.cometPlaneGeo = new THREE.PlaneGeometry(0.044, 0.145, 1, 1);
    this.cometPlaneGeo.translate(0, 0.145 * 0.5 - 0.014, 0);
    for (let i = 0; i < HIGHWAY_MAX_TOTAL_MARKERS; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uIsLight: { value: 0 },
        },
        vertexShader: COMET_VERTEX_SHADER,
        fragmentShader: COMET_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const group = new THREE.Group();
      const planeA = new THREE.Mesh(this.cometPlaneGeo, mat);
      const planeB = new THREE.Mesh(this.cometPlaneGeo, mat);
      planeB.rotation.y = Math.PI / 2;
      planeA.renderOrder = 14;
      planeB.renderOrder = 14;
      group.add(planeA, planeB);
      group.visible = false;
      this.highwayGroup.add(group);
      this.cometPool.push({ group, mat });
    }

    this.focusBloomGeo = new THREE.PlaneGeometry(0.125, 0.125, 1, 1);
    this.focusBloomGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < FOCUS_BLOOM_MAX_SLOTS; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uFrac: { value: 1 },
          uIsLight: { value: 0 },
        },
        vertexShader: FOCUS_BLOOM_VERTEX_SHADER,
        fragmentShader: FOCUS_BLOOM_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.focusBloomGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 12;
      this.highwayGroup.add(mesh);
      this.focusBloomPool.push({ mesh, mat });
    }
    this.scene.add(this.highwayGroup);

    // Pooled delicate shimmer sparkle particles
    this.sparkleGeo = new THREE.BufferGeometry();
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(this.sparklePosArr, 3));
    this.sparkleGeo.setAttribute('aColor', new THREE.BufferAttribute(this.sparkleColArr, 3));
    this.sparkleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sparkleAlphaArr, 1));
    this.sparkleGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sparkleSizeArr, 1));
    this.sparkleMat = new THREE.ShaderMaterial({
      vertexShader: SPARKLE_VERTEX_SHADER,
      fragmentShader: SPARKLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparklePoints = new THREE.Points(this.sparkleGeo, this.sparkleMat);
    this.sparklePoints.frustumCulled = false;
    this.sparklePoints.renderOrder = 15;
    this.sparklePoints.visible = false;
    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      this.sparkles.push({
        active: false,
        ageSec: 0,
        durationSec: 0.36,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseSize: 0.04,
        r: 1,
        g: 1,
        b: 1,
      });
    }
    this.scene.add(this.sparklePoints);

    // Apply initial third-person framing immediately
    this.applyCameraPreset('third-person', true);
    this.renderer.compile(this.scene, this.camera);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        this.handleResize(w, h);
      }
    });
    this.resizeObserver.observe(this.container);

    const dom = this.renderer.domElement;
    this.boundTick = (t) => this.tick(t);
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerUp = (e) => this.handlePointerUp(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundDoubleClick = () => this.resetUserCamera();
    this.boundContextMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    this.boundWindowBlur = () => this.cancelActiveInteractions();
    this.boundVisibilityChange = () => this.handleVisibilityChange();
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.cancelScheduledFrame();
      this.emitRenderActivity(false);
      this.callbacks.onContextLost?.();
    };
    this.boundContextRestored = () => {
      this.contextLost = false;
      this.lastFrameTime = performance.now();
      this.callbacks.onContextRestored?.();
      this.requestRender();
    };

    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('pointercancel', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: false });
    dom.addEventListener('dblclick', this.boundDoubleClick);
    dom.addEventListener('contextmenu', this.boundContextMenu);
    this.container.addEventListener('contextmenu', this.boundContextMenu);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);
    window.addEventListener('blur', this.boundWindowBlur);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.boundVisibilityChange);
    }

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__DRUM_AUDIT__ = () =>
        this.getAuditSnapshot();
    }

    this.requestRender();
  }

  private emitRenderActivity(active: boolean): void {
    if (active === this.lastRenderActive) return;
    this.lastRenderActive = active;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active } }));
    }
  }

  private computeTargetDpr(width: number, height: number): number {
    const nativeDpr = Math.min(window.devicePixelRatio || 1, DrumSceneManager.MAX_DPR);
    const area = Math.max(1, width * height);
    const budgetDpr = Math.sqrt(DrumSceneManager.MAX_BACKING_PIXELS / area);
    return Math.max(1, Math.min(nativeDpr, budgetDpr));
  }

  private handleResize(width: number, height: number): void {
    if (this.disposed) return;
    const dpr = this.computeTargetDpr(width, height);
    if (width === this.lastWidth && height === this.lastHeight && dpr === this.lastDpr) return;
    this.lastWidth = width;
    this.lastHeight = height;
    this.lastDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  private cancelScheduledFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private handleVisibilityChange(): void {
    if (this.disposed) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.cancelScheduledFrame();
      this.emitRenderActivity(false);
      return;
    }
    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  public requestRender(): void {
    if (this.disposed || this.contextLost) return;
    this.emitRenderActivity(true);
    if (this.rafId !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.boundTick);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    if (theme === this.currentTheme) return;
    this.currentTheme = theme;
    const bg = this.scene.background as THREE.Color;
    const fog = this.scene.fog as THREE.FogExp2;

    if (theme === 'light') {
      bg.setHex(0xedf1f7);
      fog.color.setHex(0xedf1f7);
      fog.density = 0.06;
      this.stageMat.color.setHex(0xe2e8f0);
      this.stageMat.roughness = 0.85;
      this.stageMat.metalness = 0.04;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xcbd5e1);
      this.hemiLight.intensity = 1.18;
      this.keyLight.intensity = 2.05;
      this.rimLight.color.setHex(0xdbeafe);
      this.rimLight.intensity = 1.05;
      this.fillLight.intensity = 0.48;
      this.renderer.toneMappingExposure = 1.02;
    } else {
      bg.setHex(0x0a0d16);
      fog.color.setHex(0x0a0d16);
      fog.density = 0.085;
      this.stageMat.color.setHex(0x0e1320);
      this.stageMat.roughness = 0.72;
      this.stageMat.metalness = 0.14;
      this.hemiLight.color.setHex(0xeef2ff);
      this.hemiLight.groundColor.setHex(0x3b2a1c);
      this.hemiLight.intensity = 0.92;
      this.keyLight.intensity = 2.35;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 1.35;
      this.fillLight.intensity = 0.62;
      this.renderer.toneMappingExposure = 1.1;
    }

    this.kit.setTheme(theme);
    this.drummer.setTheme(theme);
    const isLight = theme === 'light';
    const nextBlending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const c of this.cometPool) {
      c.mat.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
      if (c.mat.blending !== nextBlending) {
        c.mat.blending = nextBlending;
        c.mat.needsUpdate = true;
      }
    }
    for (const b of this.focusBloomPool) {
      b.mat.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
      if (b.mat.blending !== nextBlending) {
        b.mat.blending = nextBlending;
        b.mat.needsUpdate = true;
      }
    }
    if (this.sparkleMat.blending !== nextBlending) {
      this.sparkleMat.blending = nextBlending;
      this.sparkleMat.needsUpdate = true;
    }
    this.requestRender();
  }

  private applyCameraPreset(preset: DrumCameraPreset, instant = false): void {
    this.drummer.setCameraPreset(preset);
    const f = getCameraPresetFraming(preset);
    this.baseCamPos.copy(f.pos);
    this.baseLookAt.copy(f.lookAt);
    this.targetFov = f.fov;
    this.lastCameraPreset = preset;
    this.recomputeCameraTargets();
    if (instant) {
      this.currentCamPos.copy(this.targetCamPos);
      this.currentLookAt.copy(this.targetLookAt);
      this.currentFov = this.targetFov;
      this.camera.fov = this.currentFov;
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
      this.camera.updateProjectionMatrix();
    }
  }

  private recomputeCameraTargets(): void {
    const offset = this.baseCamPos.clone().sub(this.baseLookAt);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.radius = Math.max(CAMERA_DIST_MIN, Math.min(CAMERA_DIST_MAX, sph.radius * this.currentUserZoom));
    sph.theta += this.currentUserYawDelta;
    sph.phi = Math.max(CAMERA_PITCH_MIN, Math.min(CAMERA_PITCH_MAX, sph.phi + this.currentUserPitchDelta));

    const pan = new THREE.Vector3(this.currentUserPanX, 0, this.currentUserPanZ);
    this.targetLookAt.copy(this.baseLookAt).add(pan);
    this.targetCamPos.setFromSpherical(sph).add(this.targetLookAt);
  }

  public resetUserCamera(): void {
    this.targetUserZoom = 1.0;
    this.targetUserPanX = 0;
    this.targetUserPanZ = 0;
    this.targetUserYawDelta = 0;
    this.targetUserPitchDelta = 0;
    this.reportCameraAdjusted(false);
    this.requestRender();
  }

  private reportCameraAdjusted(adjusted: boolean): void {
    if (adjusted === this.lastReportedAdjusted) return;
    this.lastReportedAdjusted = adjusted;
    this.callbacks.onCameraAdjusted?.(adjusted);
  }

  private isUserCameraAdjusted(): boolean {
    return (
      Math.abs(this.targetUserZoom - 1) > 0.02 ||
      Math.abs(this.targetUserPanX) > 0.02 ||
      Math.abs(this.targetUserPanZ) > 0.02 ||
      Math.abs(this.targetUserYawDelta) > 0.02 ||
      Math.abs(this.targetUserPitchDelta) > 0.02
    );
  }

  public triggerHit(piece: DrumPieceId, velocity = 0.85, limb?: DrumLimb): void {
    const vel = Math.max(0.15, Math.min(1.0, velocity));
    this.rippleStates[piece] = { ageSec: 0, durationSec: 0.36, intensity: vel };
    if (vel >= 0.35 && piece !== 'kick' && piece !== 'hihat-pedal') {
      this.spawnImpactSparkles(piece, 'center', vel);
    }

    if (piece === 'kick' || limb === 'RF') {
      this.drummer.triggerManualKick();
    } else if (piece === 'hihat-pedal' || limb === 'LF') {
      this.drummer.triggerManualHiHatPedal();
    } else {
      const hand: 'LH' | 'RH' =
        limb === 'LH' || limb === 'RH'
          ? limb
          : piece === 'snare' || piece === 'rimshot' || piece === 'crash-left'
            ? 'LH'
            : 'RH';
      this.sticks.triggerManualHit(hand, piece, vel);
    }

    // Trigger physical cymbal wobble
    if (piece === 'crash-left') this.exciteCymbal('crash-left', vel * 0.22);
    else if (piece === 'crash-right') this.exciteCymbal('crash-right', vel * 0.22);
    else if (piece === 'ride' || piece === 'ride-bell') this.exciteCymbal('ride', vel * 0.12);
    else if (piece === 'hihat-open' || piece === 'hihat-closed') this.exciteCymbal('hihat', vel * 0.08);

    this.requestRender();
  }

  private exciteCymbal(key: 'hihat' | 'crash-left' | 'crash-right' | 'ride', amp: number): void {
    const w = this.cymbalWobbles[key];
    w.amp = Math.min(0.26, Math.max(w.amp, amp));
    w.phase = 0;
  }

  private resetAllDynamicMotion(): void {
    // Strict zero vibration/ripple/wobble when paused or stopped
    for (const key of Object.keys(this.cymbalWobbles) as Array<keyof typeof this.cymbalWobbles>) {
      const w = this.cymbalWobbles[key];
      w.amp = 0;
      w.phase = 0;
      const pivot = this.kit.cymbalPivots[key];
      if (pivot) {
        pivot.rotation.x = w.baseRotX;
        pivot.rotation.z = w.baseRotZ;
      }
    }
    for (const [pieceId, handle] of Object.entries(this.kit.rippleByPiece)) {
      if (handle) {
        handle.opacity = 0;
        handle.material.uniforms.uIntensity.value = 0;
        handle.material.uniforms.uProgress.value = 0;
        handle.mesh.scale.setScalar(1);
      }
      delete this.rippleStates[pieceId as DrumPieceId];
    }
    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      this.sparkles[i].active = false;
      this.sparkleAlphaArr[i] = 0;
    }
    (this.sparkleGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    this.sparklePoints.visible = false;
    this.lastManualKey = '';
  }

  private getThemePieceColorHex(piece: DrumPieceId): number {
    if (this.currentTheme === 'light') {
      if (piece.startsWith('hihat') || piece.startsWith('crash') || piece.startsWith('ride')) {
        return 0xc2410c;
      }
      if (piece === 'snare' || piece === 'rimshot') return 0x0369a1;
      if (piece === 'kick') return 0xb45309;
      return 0x0f766e;
    }
    return DRUM_PIECES_LAYOUT[piece]?.colorHex ?? 0xfbbf24;
  }

  private spawnImpactSparkles(
    piece: DrumPieceId,
    stickZone: 'center' | 'edge' | 'bell' | 'rim',
    velocity: number,
  ): void {
    const target = getStrikeTarget(piece, stickZone);
    const count = Math.min(10, Math.max(6, Math.round(5 + velocity * 5)));
    const col = new THREE.Color(this.getThemePieceColorHex(piece));
    if (this.currentTheme === 'dark') {
      col.lerp(new THREE.Color(0xfff7e6), 0.42);
    }

    const tangentA = new THREE.Vector3(1, 0, 0);
    if (Math.abs(target.normal.dot(tangentA)) > 0.9) tangentA.set(0, 0, 1);
    tangentA.cross(target.normal).normalize();
    const tangentB = new THREE.Vector3().crossVectors(target.normal, tangentA).normalize();

    for (let k = 0; k < count; k++) {
      const idx = this.sparkleCursor;
      this.sparkleCursor = (this.sparkleCursor + 1) % SPARKLE_POOL_SIZE;
      const sp = this.sparkles[idx];
      const ang = (k / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const speedOut = (0.11 + Math.random() * 0.12) * (0.75 + velocity * 0.45);
      const speedUp = (0.14 + Math.random() * 0.16) * (0.75 + velocity * 0.45);

      sp.active = true;
      sp.ageSec = 0;
      sp.durationSec = 0.30 + Math.random() * 0.12;
      sp.px = target.position.x + target.normal.x * 0.008;
      sp.py = target.position.y + target.normal.y * 0.008;
      sp.pz = target.position.z + target.normal.z * 0.008;
      sp.vx =
        (tangentA.x * Math.cos(ang) + tangentB.x * Math.sin(ang)) * speedOut +
        target.normal.x * speedUp;
      sp.vy =
        (tangentA.y * Math.cos(ang) + tangentB.y * Math.sin(ang)) * speedOut +
        target.normal.y * speedUp;
      sp.vz =
        (tangentA.z * Math.cos(ang) + tangentB.z * Math.sin(ang)) * speedOut +
        target.normal.z * speedUp;
      sp.baseSize = 0.030 + Math.random() * 0.022;
      sp.r = col.r;
      sp.g = col.g;
      sp.b = col.b;
    }
    this.sparklePoints.visible = true;
  }

  public updateState(
    snapshot: PlaybackSnapshot,
    song: DrumSongDefinition | null,
    plans: DrumNotePlan[],
    settings: DrumVisualizerSettings,
    manualActiveHits: ManualDrumHit[] = [],
    snapshotRef?: { current: PlaybackSnapshot },
  ): void {
    this.latestSnapshot = snapshot;
    this.snapshotRef = snapshotRef ?? null;
    this.latestSong = song;
    this.latestSettings = settings;

    if (plans !== this.lastPlansRef) {
      this.lastPlansRef = plans;
      this.latestPlans = plans;
      this.sticks.setPlans(plans);
      this.drummer.setPlans(plans);
      this.triggeredBeatIndex.clear();
    }

    this.kit.setLabelsVisible(settings.showPieceLabels);

    if (settings.cameraPreset !== this.lastCameraPreset) {
      this.targetUserZoom = 1.0;
      this.targetUserPanX = 0;
      this.targetUserPanZ = 0;
      this.targetUserYawDelta = 0;
      this.targetUserPitchDelta = 0;
      this.reportCameraAdjusted(false);
      this.applyCameraPreset(settings.cameraPreset, false);
    }

    if (manualActiveHits.length > 0) {
      const newest = manualActiveHits[manualActiveHits.length - 1];
      const key = `${newest.piece}:${newest.triggeredAtMs}`;
      if (key !== this.lastManualKey) {
        this.lastManualKey = key;
        this.triggerHit(newest.piece, newest.velocity, newest.limb);
      }
    }

    if (this.lastIsPlaying && !snapshot.isPlaying) {
      this.resetAllDynamicMotion();
    }
    this.lastIsPlaying = snapshot.isPlaying;

    this.requestRender();
  }

  private tick(now: number): void {
    if (this.disposed || this.contextLost) {
      this.rafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    const snap = this.snapshotRef?.current ?? this.latestSnapshot;
    const isPlaying = Boolean(snap?.isPlaying);
    const currentBeat = snap?.currentBeat ?? 0;
    const bpm = (this.latestSong?.bpm ?? 120) * (this.latestSettings.tempoScale || 1);

    // Detect seek backward or large jump to re-arm hit triggers
    if (currentBeat < this.lastBeatSeen - 0.1 || Math.abs(currentBeat - this.lastBeatSeen) > 2.0) {
      this.triggeredBeatIndex.clear();
    }
    this.lastBeatSeen = currentBeat;

    if (this.lastIsPlaying && !isPlaying) {
      this.resetAllDynamicMotion();
    }
    this.lastIsPlaying = isPlaying;

    // Trigger ripples & cymbal wobbles for newly crossed beats during active playback
    let effectsAnimating = false;
    if (isPlaying) {
      for (let i = 0; i < this.latestPlans.length; i++) {
        const p = this.latestPlans[i];
        const diff = currentBeat - p.startBeat;
        if (diff >= -0.005 && diff <= 0.08) {
          const prevTrig = this.triggeredBeatIndex.get(p.noteId);
          if (prevTrig === undefined || Math.abs(prevTrig - p.startBeat) > 0.01) {
            this.triggeredBeatIndex.set(p.noteId, p.startBeat);
            const vel = Math.max(0.25, Math.min(1.0, p.velocity ?? 0.8));
            this.rippleStates[p.piece] = { ageSec: 0, durationSec: 0.36, intensity: vel };
            if (vel >= 0.35 && p.piece !== 'kick' && p.piece !== 'hihat-pedal') {
              this.spawnImpactSparkles(p.piece, p.stickZone ?? 'center', vel);
            }
            if (p.piece === 'crash-left') this.exciteCymbal('crash-left', vel * 0.20);
            else if (p.piece === 'crash-right') this.exciteCymbal('crash-right', vel * 0.20);
            else if (p.piece === 'ride' || p.piece === 'ride-bell') this.exciteCymbal('ride', vel * 0.10);
            else if (p.piece === 'hihat-open' || p.piece === 'hihat-closed') this.exciteCymbal('hihat', vel * 0.07);
          }
        }
      }
    }

    // Step ripples
    for (const [pieceId, st] of Object.entries(this.rippleStates)) {
      if (!st) continue;
      st.ageSec += dt;
      const handle = this.kit.rippleByPiece[pieceId as DrumPieceId];
      if (!handle) {
        delete this.rippleStates[pieceId as DrumPieceId];
        continue;
      }
      if (!isPlaying && this.lastManualKey === '') {
        handle.opacity = 0;
        handle.material.uniforms.uIntensity.value = 0;
        handle.material.uniforms.uProgress.value = 0;
        handle.mesh.scale.setScalar(1);
        delete this.rippleStates[pieceId as DrumPieceId];
        continue;
      }
      if (st.ageSec >= st.durationSec) {
        handle.opacity = 0;
        handle.material.uniforms.uIntensity.value = 0;
        handle.material.uniforms.uProgress.value = 0;
        handle.mesh.scale.setScalar(1);
        delete this.rippleStates[pieceId as DrumPieceId];
      } else {
        const u = st.ageSec / st.durationSec;
        const fade = Math.pow(1 - u, 1.45) * st.intensity;
        const intensity = Math.min(this.currentTheme === 'light' ? 0.88 : 0.92, fade * 0.92);
        handle.opacity = intensity;
        handle.material.uniforms.uProgress.value = u;
        handle.material.uniforms.uIntensity.value = intensity;
        handle.mesh.scale.setScalar(0.82 + u * 0.34);
        effectsAnimating = true;
      }
    }

    // Step shimmer sparkle particles (strictly zeroed when paused)
    if (this.sparklePoints.visible) {
      let anySparkle = false;
      const drag = Math.exp(-dt * 4.2);
      for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
        const sp = this.sparkles[i];
        if (!sp.active) {
          this.sparkleAlphaArr[i] = 0;
          continue;
        }
        if (!isPlaying && this.lastManualKey === '') {
          sp.active = false;
          this.sparkleAlphaArr[i] = 0;
          continue;
        }
        sp.ageSec += dt;
        if (sp.ageSec >= sp.durationSec) {
          sp.active = false;
          this.sparkleAlphaArr[i] = 0;
          continue;
        }
        anySparkle = true;
        sp.px += sp.vx * dt;
        sp.py += sp.vy * dt;
        sp.pz += sp.vz * dt;
        sp.vx *= drag;
        sp.vy = sp.vy * drag - 0.16 * dt;
        sp.vz *= drag;
        const u = sp.ageSec / sp.durationSec;
        const base = i * 3;
        this.sparklePosArr[base] = sp.px;
        this.sparklePosArr[base + 1] = sp.py;
        this.sparklePosArr[base + 2] = sp.pz;
        this.sparkleColArr[base] = sp.r;
        this.sparkleColArr[base + 1] = sp.g;
        this.sparkleColArr[base + 2] = sp.b;
        this.sparkleAlphaArr[i] = Math.pow(1 - u, 1.75) * (this.currentTheme === 'light' ? 0.85 : 0.92);
        this.sparkleSizeArr[i] = sp.baseSize * (1.0 - u * 0.45);
      }
      if (anySparkle) {
        (this.sparkleGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkleGeo.getAttribute('aColor') as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkleGeo.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
        (this.sparkleGeo.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
        effectsAnimating = true;
      } else {
        this.sparklePoints.visible = false;
      }
    }

    // Step damped cymbal wobbles
    for (const key of Object.keys(this.cymbalWobbles) as Array<keyof typeof this.cymbalWobbles>) {
      const w = this.cymbalWobbles[key];
      const pivot = this.kit.cymbalPivots[key];
      if (!pivot) continue;
      if (w.amp > 0.002) {
        w.phase += dt * 16.5;
        w.amp *= Math.exp(-dt * (key.startsWith('crash') ? 2.4 : 4.2));
        const swing = Math.sin(w.phase) * w.amp;
        pivot.rotation.x = w.baseRotX + swing * w.dirX;
        pivot.rotation.z = w.baseRotZ + swing * w.dirZ;
        effectsAnimating = true;
      } else if (w.amp !== 0) {
        w.amp = 0;
        w.phase = 0;
        pivot.rotation.x = w.baseRotX;
        pivot.rotation.z = w.baseRotZ;
      }
    }

    // Step drumsticks, matched-grip hands, and pedal-linked feet
    const sticksAnim = this.sticks.update(
      dt,
      currentBeat,
      bpm,
      isPlaying,
      this.latestSettings.showSticks,
    );
    const drummerVisible = this.latestSettings.showHands || this.latestSettings.showFeet;
    const drummerAnim = this.drummer.update(
      dt,
      currentBeat,
      bpm,
      isPlaying,
      drummerVisible,
      this.kit,
      this.sticks.state,
    );
    const handsAnim = drummerAnim;
    const feetAnim = false;

    // Step 3D descending comet light-drops & focus blooms (frozen in place when paused)
    this.updateNoteHighway(currentBeat, bpm);

    // Smooth camera easing
    const camAnimating = this.stepCamera(dt);

    // Render frame
    this.renderer.render(this.scene, this.camera);

    const stillActive =
      isPlaying || sticksAnim || handsAnim || feetAnim || effectsAnimating || camAnimating;
    if (stillActive) {
      this.emitRenderActivity(true);
      this.rafId = requestAnimationFrame(this.boundTick);
    } else {
      this.rafId = null;
      this.emitRenderActivity(false);
    }
  }

  private updateNoteHighway(currentBeat: number, effectiveBpm: number): void {
    const show = Boolean(this.latestSettings.showNoteHighway);
    this.highwayGroup.visible = show;
    if (!show) return;

    const lookaheadSec =
      HIGHWAY_LOOKAHEAD_BASE_SEC / Math.max(0.4, this.latestSettings.highwaySpeed || 1);
    const safeBpm = Math.max(30, effectiveBpm || 120);
    const lookaheadBeats = lookaheadSec * (safeBpm / 60);
    const isLight = this.currentTheme === 'light';
    const tmpTarget = { position: new THREE.Vector3(), normal: new THREE.Vector3() };

    const countByVisualPiece = new Map<string, number>();
    const bloomSeen = new Set<string>();
    let usedComets = 0;
    let usedBlooms = 0;

    for (let i = 0; i < this.latestPlans.length; i++) {
      if (usedComets >= HIGHWAY_MAX_TOTAL_MARKERS && usedBlooms >= FOCUS_BLOOM_MAX_SLOTS) break;
      const p = this.latestPlans[i];
      if (p.piece === 'kick' || p.piece === 'hihat-pedal') continue;

      const delta = p.startBeat - currentBeat;
      if (delta < -0.02 || delta > lookaheadBeats) continue;

      const visualGroup = getHighwayVisualGroup(p.piece);
      const prevCount = countByVisualPiece.get(visualGroup) ?? 0;
      const wantComet =
        usedComets < HIGHWAY_MAX_TOTAL_MARKERS && prevCount < HIGHWAY_MAX_PER_PIECE;
      const wantBloom =
        usedBlooms < FOCUS_BLOOM_MAX_SLOTS && !bloomSeen.has(visualGroup);
      if (!wantComet && !wantBloom) continue;

      getStrikeTarget(p.piece, p.stickZone ?? 'center', tmpTarget);
      const frac = Math.max(0, Math.min(1, delta / lookaheadBeats));
      const displayColorHex = this.getThemePieceColorHex(p.piece);

      if (wantComet) {
        countByVisualPiece.set(visualGroup, prevCount + 1);
        const slot = this.cometPool[usedComets++];
        slot.group.position
          .copy(tmpTarget.position)
          .addScaledVector(tmpTarget.normal, frac * HIGHWAY_DROP_HEIGHT_M + 0.008);
        slot.group.quaternion.setFromUnitVectors(_UP_AXIS, tmpTarget.normal);
        const dropScale = 0.88 + frac * 0.24;
        slot.group.scale.set(dropScale, 0.85 + frac * 0.25, dropScale);
        slot.mat.uniforms.uColor.value.setHex(displayColorHex);
        slot.mat.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
        const opacity = (1.0 - frac * 0.42) * (isLight ? 0.90 : 0.92);
        slot.mat.uniforms.uOpacity.value = Math.min(0.95, opacity);
        slot.group.visible = true;
      }

      if (wantBloom) {
        bloomSeen.add(visualGroup);
        const bSlot = this.focusBloomPool[usedBlooms++];
        bSlot.mesh.position
          .copy(tmpTarget.position)
          .addScaledVector(tmpTarget.normal, 0.003);
        bSlot.mesh.quaternion.setFromUnitVectors(_UP_AXIS, tmpTarget.normal);
        bSlot.mesh.scale.setScalar(0.68 + frac * 0.56);
        bSlot.mat.uniforms.uColor.value.setHex(displayColorHex);
        bSlot.mat.uniforms.uFrac.value = frac;
        bSlot.mat.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
        bSlot.mat.uniforms.uOpacity.value = (1.0 - frac * 0.62) * (isLight ? 0.72 : 0.78);
        bSlot.mesh.visible = true;
      }
    }

    for (let i = usedComets; i < HIGHWAY_MAX_TOTAL_MARKERS; i++) {
      this.cometPool[i].group.visible = false;
    }
    for (let i = usedBlooms; i < FOCUS_BLOOM_MAX_SLOTS; i++) {
      this.focusBloomPool[i].mesh.visible = false;
    }
  }

  private stepCamera(dt: number): boolean {
    const rate = 1 - Math.exp(-dt * 9.5);
    let moving = false;

    const lerpScalar = (cur: number, tgt: number): number => {
      if (Math.abs(tgt - cur) > 0.0005) {
        moving = true;
        return cur + (tgt - cur) * rate;
      }
      return tgt;
    };

    this.currentUserZoom = lerpScalar(this.currentUserZoom, this.targetUserZoom);
    this.currentUserPanX = lerpScalar(this.currentUserPanX, this.targetUserPanX);
    this.currentUserPanZ = lerpScalar(this.currentUserPanZ, this.targetUserPanZ);
    this.currentUserYawDelta = lerpScalar(this.currentUserYawDelta, this.targetUserYawDelta);
    this.currentUserPitchDelta = lerpScalar(this.currentUserPitchDelta, this.targetUserPitchDelta);

    this.recomputeCameraTargets();

    if (this.currentCamPos.distanceToSquared(this.targetCamPos) > 1e-6) {
      this.currentCamPos.lerp(this.targetCamPos, rate);
      moving = true;
    } else {
      this.currentCamPos.copy(this.targetCamPos);
    }

    if (this.currentLookAt.distanceToSquared(this.targetLookAt) > 1e-6) {
      this.currentLookAt.lerp(this.targetLookAt, rate);
      moving = true;
    } else {
      this.currentLookAt.copy(this.targetLookAt);
    }

    if (Math.abs(this.targetFov - this.currentFov) > 0.02) {
      this.currentFov += (this.targetFov - this.currentFov) * rate;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
      moving = true;
    }

    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);
    return moving;
  }

  private pickDrumPiece(clientX: number, clientY: number): DrumPieceId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.kit.hitMeshes, false);
    for (const hit of hits) {
      const piece = hit.object.userData?.drumPiece as DrumPieceId | undefined;
      if (piece) return piece;
    }
    return null;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.renderer.domElement.setPointerCapture?.(e.pointerId);

    if (e.pointerType === 'touch') {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size === 2) {
        const pts = Array.from(this.touchPoints.values());
        this.twoFingerActive = true;
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.lastPinchMidX = (pts[0].x + pts[1].x) * 0.5;
        this.lastPinchMidY = (pts[0].y + pts[1].y) * 0.5;
        this.cameraDragMode = 'none';
        return;
      }
    }

    if (e.button === 1 || e.button === 2) {
      this.cameraDragMode = 'pan';
      this.cameraDragPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      return;
    }

    // Left click/tap: remember candidate drum piece, begin orbit if dragged > threshold
    const piece = this.pickDrumPiece(e.clientX, e.clientY);
    if (piece) {
      this.activePointers.set(e.pointerId, {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        piece,
        triggered: false,
      });
    }
    this.cameraDragMode = 'orbit';
    this.cameraDragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch' && this.touchPoints.has(e.pointerId)) {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.twoFingerActive && this.touchPoints.size >= 2) {
        const pts = Array.from(this.touchPoints.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (this.lastPinchDist > 10) {
          this.targetUserZoom = Math.max(
            USER_ZOOM_MIN,
            Math.min(USER_ZOOM_MAX, this.targetUserZoom * (this.lastPinchDist / dist)),
          );
        }
        const panScale = 0.004 * this.targetUserZoom;
        this.targetUserPanX = Math.max(
          -USER_PAN_X_LIMIT,
          Math.min(USER_PAN_X_LIMIT, this.targetUserPanX - (midX - this.lastPinchMidX) * panScale),
        );
        this.targetUserPanZ = Math.max(
          -USER_PAN_Z_LIMIT,
          Math.min(USER_PAN_Z_LIMIT, this.targetUserPanZ - (midY - this.lastPinchMidY) * panScale),
        );
        this.lastPinchDist = dist;
        this.lastPinchMidX = midX;
        this.lastPinchMidY = midY;
        this.reportCameraAdjusted(this.isUserCameraAdjusted());
        this.requestRender();
        return;
      }
    }

    const cand = this.activePointers.get(e.pointerId);
    if (cand && Math.hypot(e.clientX - cand.startX, e.clientY - cand.startY) > CLICK_DRAG_THRESHOLD_PX) {
      this.activePointers.delete(e.pointerId);
    }

    if (this.cameraDragPointerId !== e.pointerId || this.cameraDragMode === 'none') return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;

    if (cand && Math.hypot(e.clientX - cand.startX, e.clientY - cand.startY) <= CLICK_DRAG_THRESHOLD_PX) {
      return;
    }

    if (this.cameraDragMode === 'orbit') {
      this.targetUserYawDelta -= dx * 0.0068;
      this.targetUserPitchDelta -= dy * 0.0052;
      this.reportCameraAdjusted(this.isUserCameraAdjusted());
      this.requestRender();
    } else if (this.cameraDragMode === 'pan') {
      const panScale = 0.0038 * this.targetUserZoom;
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0).setY(0).normalize();
      const fwd = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 2).setY(0).normalize();
      this.targetUserPanX = Math.max(
        -USER_PAN_X_LIMIT,
        Math.min(USER_PAN_X_LIMIT, this.targetUserPanX - (right.x * dx + fwd.x * dy) * panScale),
      );
      this.targetUserPanZ = Math.max(
        -USER_PAN_Z_LIMIT,
        Math.min(USER_PAN_Z_LIMIT, this.targetUserPanZ - (right.z * dx + fwd.z * dy) * panScale),
      );
      this.reportCameraAdjusted(this.isUserCameraAdjusted());
      this.requestRender();
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.touchPoints.delete(e.pointerId);
    if (this.touchPoints.size < 2) {
      this.twoFingerActive = false;
    }

    const cand = this.activePointers.get(e.pointerId);
    if (cand) {
      this.activePointers.delete(e.pointerId);
      const dist = Math.hypot(e.clientX - cand.startX, e.clientY - cand.startY);
      if (dist <= CLICK_DRAG_THRESHOLD_PX) {
        const midi = DRUM_PIECES_LAYOUT[cand.piece]?.midi ?? 38;
        this.triggerHit(cand.piece, 0.85);
        this.callbacks.onUserDrumHit?.(midi, cand.piece, 0.85);
      }
    }

    if (this.cameraDragPointerId === e.pointerId) {
      this.cameraDragPointerId = null;
      this.cameraDragMode = 'none';
    }
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0012);
    this.targetUserZoom = Math.max(USER_ZOOM_MIN, Math.min(USER_ZOOM_MAX, this.targetUserZoom * factor));
    this.reportCameraAdjusted(this.isUserCameraAdjusted());
    this.requestRender();
  }

  private cancelActiveInteractions(): void {
    this.activePointers.clear();
    this.touchPoints.clear();
    this.twoFingerActive = false;
    this.cameraDragMode = 'none';
    this.cameraDragPointerId = null;
  }

  public getAuditSnapshot(): DrumKinematicsAuditSnapshot {
    const snap = this.snapshotRef?.current ?? this.latestSnapshot;
    const loaded = this.drummer.isLoaded();
    const binding = {
      leftErrorM: this.drummer.leftHandWorld.distanceTo(this.sticks.state.left.fulcrumPos),
      rightErrorM: this.drummer.rightHandWorld.distanceTo(this.sticks.state.right.fulcrumPos),
      leftLoaded: loaded,
      rightLoaded: loaded,
    };

    const lt = getStrikeTarget(this.sticks.state.left.piece, 'center');
    const rt = getStrikeTarget(this.sticks.state.right.piece, 'center');
    const leftTipErr = this.sticks.state.left.tipPos.distanceTo(lt.position);
    const rightTipErr = this.sticks.state.right.tipPos.distanceTo(rt.position);

    let maxWobble = 0;
    for (const w of Object.values(this.cymbalWobbles)) {
      if (w.amp > maxWobble) maxWobble = w.amp;
    }
    let maxRipple = 0;
    for (const h of Object.values(this.kit.rippleByPiece)) {
      if (h && h.opacity > maxRipple) maxRipple = h.opacity;
    }

    return {
      isPlaying: Boolean(snap?.isPlaying),
      currentBeat: snap?.currentBeat ?? 0,
      sticks: {
        leftTipErrorM: leftTipErr,
        rightTipErrorM: rightTipErr,
        leftPiece: this.sticks.state.left.piece,
        rightPiece: this.sticks.state.right.piece,
      },
      hands: binding,
      feet: {
        kickDepress01: this.drummer.state.kickDepress01,
        hihatOpenness01: this.drummer.state.hihatOpenness01,
        rightFootContactErrorM: this.drummer.state.rightFootWorld.distanceTo(
          this.drummer.state.kickPedalSurfaceWorld,
        ),
        leftFootContactErrorM: this.drummer.state.leftFootWorld.distanceTo(
          this.drummer.state.hihatPedalSurfaceWorld,
        ),
      },
      maxCymbalWobbleAmp: maxWobble,
      maxRippleOpacity: maxRipple,
    };
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('pointercancel', this.boundPointerUp);
    dom.removeEventListener('wheel', this.boundWheel);
    dom.removeEventListener('dblclick', this.boundDoubleClick);
    dom.removeEventListener('contextmenu', this.boundContextMenu);
    this.container.removeEventListener('contextmenu', this.boundContextMenu);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);
    window.removeEventListener('blur', this.boundWindowBlur);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    }

    this.kit.dispose();
    this.sticks.dispose();
    this.drummer.dispose();
    this.cometPlaneGeo.dispose();
    for (const c of this.cometPool) c.mat.dispose();
    this.focusBloomGeo.dispose();
    for (const b of this.focusBloomPool) b.mat.dispose();
    this.sparkleGeo.dispose();
    this.sparkleMat.dispose();
    this.stageGeo.dispose();
    this.stageMat.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
    this.emitRenderActivity(false);
  }
}
