import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PlaybackSnapshot } from '../../types/piano';
import type {
  GuitarCameraPreset,
  GuitarNotePlan,
  GuitarSceneCallbacks,
  GuitarSongDefinition,
  GuitarStringIndex,
  GuitarVisualizerSettings,
  ManualGuitarNote,
} from '../../types/guitar';
import { DEFAULT_GUITAR_SETTINGS } from '../../types/guitar';
import { GuitarFretboard3D } from './GuitarFretboard3D';
import { GuitarGeometry3D, clamp } from './GuitarGeometry3D';
import { GuitarHands3D } from './GuitarHands3D';

const USER_ZOOM_MIN = 0.38;
const USER_ZOOM_MAX = 2.2;
const USER_PAN_X_LIMIT = 4.4;
const USER_PAN_Z_LIMIT = 5.0;
const CAMERA_PITCH_MIN = 0.06;
const CAMERA_PITCH_MAX = 1.54;
const CAMERA_DIST_MIN = 1.3;
const CAMERA_DIST_MAX = 18.0;
const CLICK_DRAG_THRESHOLD_PX = 6;

interface PendingPointerClick {
  pointerId: number;
  startX: number;
  startY: number;
  midi: number;
  stringIndex: GuitarStringIndex;
  fret: number;
  velocity: number;
  triggered: boolean;
}

export class GuitarSceneManager {
  private static readonly MAX_DPR = 3;
  private static readonly MAX_BACKING_PIXELS = 8_500_000;

  private readonly container: HTMLElement;
  private readonly callbacks: GuitarSceneCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly instrumentRoot = new THREE.Group();
  private readonly guitar: GuitarGeometry3D;
  private readonly fretboard: GuitarFretboard3D;
  private readonly hands: GuitarHands3D;

  private readonly stageMesh: THREE.Mesh;
  private readonly stageGeo: THREE.PlaneGeometry;
  private readonly stageMat: THREE.ShadowMaterial;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;

  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly activePointers = new Map<number, PendingPointerClick>();
  private readonly pendingClickTimers = new Set<number>();
  private readonly activePlansBuffer: GuitarNotePlan[] = [];

  private latestSnapshot: PlaybackSnapshot | null = null;
  private snapshotRef: { current: PlaybackSnapshot } | null = null;
  private latestSong: GuitarSongDefinition | null = null;
  private latestPlans: GuitarNotePlan[] = [];
  private lastPlansRef: GuitarNotePlan[] | null = null;
  private latestSettings: GuitarVisualizerSettings = DEFAULT_GUITAR_SETTINGS;
  private latestManualNotes: ManualGuitarNote[] = [];

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private disposed = false;
  private contextLost = false;
  private needsRender = true;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 0;
  private currentTheme: 'dark' | 'light' = 'dark';
  private keyLightBaseIntensity = 2.25;
  private lastRenderActive: boolean | null = null;
  private maxPlanDurationBeats = 4;

  // Camera framing & smooth preset transition state
  private lastCameraPreset: GuitarCameraPreset | '' = '';
  private lastMode = '';
  private lastShowNoteHighway: boolean | null = null;
  private cameraTargetDirty = true;
  private cameraSettled = false;
  private cameraInitialized = false;
  private baseFov = 36;
  private targetFov = 36;
  private baseCamPos = new THREE.Vector3(-2.35, 5.10, 6.00);
  private baseLookAt = new THREE.Vector3(0.0, -0.05, 0.14);
  private currentCamPos = new THREE.Vector3(-2.35, 5.10, 6.00);
  private currentLookAt = new THREE.Vector3(0.0, -0.05, 0.14);
  private targetCamPos = new THREE.Vector3(-2.35, 5.10, 6.00);
  private targetLookAt = new THREE.Vector3(0.0, -0.05, 0.14);
  private currentCamUp = new THREE.Vector3(0, 1, 0);
  private targetCamUp = new THREE.Vector3(0, 1, 0);

  // User orbit/pan/zoom offsets (360-degree yaw unrestricted)
  private targetUserZoom = 1.0;
  private currentUserZoom = 1.0;
  private targetUserPanX = 0;
  private currentUserPanX = 0;
  private targetUserPanZ = 0;
  private currentUserPanZ = 0;
  private targetUserPitchDelta = 0;
  private currentUserPitchDelta = 0;
  private targetUserYawDelta = 0;
  private currentUserYawDelta = 0;
  private lastReportedAdjusted = false;

  // Pointer drag & two-finger touch state
  private cameraDragMode: 'none' | 'pan' | 'orbit' = 'none';
  private cameraDragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private readonly touchPoints = new Map<number, { x: number; y: number }>();
  private twoFingerGestureActive = false;
  private lastPinchDist = 0;
  private lastPinchMidX = 0;
  private lastPinchMidY = 0;

  private readonly boundTick: (t: number) => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerMove: (e: PointerEvent) => void;
  private readonly boundPointerUp: (e: PointerEvent) => void;
  private readonly boundPointerLeave: (e: PointerEvent) => void;
  private readonly boundWheel: (e: WheelEvent) => void;
  private readonly boundDoubleClick: (e: MouseEvent) => void;
  private readonly boundContextMenu: (e: MouseEvent) => void;
  private readonly boundWindowBlur: () => void;
  private readonly boundVisibilityChange: () => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: GuitarSceneCallbacks = {}) {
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'pointer';
    this.renderer.setSize(initW, initH, false);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0d16);
    this.scene.fog = new THREE.FogExp2(0x0a0d16, 0.024);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(this.baseFov, initW / initH, 0.08, 180);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Studio concert lighting rig with static one-shot shadow map (guitar body never moves)
    this.hemiLight = new THREE.HemisphereLight(0xe6efff, 0x3b2a1c, 0.88);
    this.hemiLight.matrixAutoUpdate = false;
    this.hemiLight.updateMatrix();
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3dc, this.keyLightBaseIntensity);
    this.keyLight.position.set(-2.8, 7.8, 4.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(512, 512);
    this.keyLight.shadow.camera.near = 2.0;
    this.keyLight.shadow.camera.far = 16;
    this.keyLight.shadow.camera.left = -3.6;
    this.keyLight.shadow.camera.right = 3.6;
    this.keyLight.shadow.camera.top = 3.6;
    this.keyLight.shadow.camera.bottom = -3.6;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.matrixAutoUpdate = false;
    this.keyLight.updateMatrix();
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 1.28);
    this.rimLight.position.set(4.8, 4.4, -4.8);
    this.rimLight.matrixAutoUpdate = false;
    this.rimLight.updateMatrix();
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xfde68a, 0.58);
    this.fillLight.position.set(3.4, 2.8, 4.0);
    this.fillLight.matrixAutoUpdate = false;
    this.fillLight.updateMatrix();
    this.scene.add(this.fillLight);

    // Compact transparent shadow-only catcher centered under the projected guitar shadow
    this.stageGeo = new THREE.PlaneGeometry(12, 12);
    this.stageGeo.rotateX(-Math.PI / 2);
    this.stageMat = new THREE.ShadowMaterial({
      color: 0x000000,
      opacity: 0.14,
      depthWrite: false,
    });
    this.stageMesh = new THREE.Mesh(this.stageGeo, this.stageMat);
    this.stageMesh.position.set(1.0, -2.4, -1.6);
    this.stageMesh.receiveShadow = true;
    this.stageMesh.renderOrder = -1;
    this.stageMesh.matrixAutoUpdate = false;
    this.stageMesh.updateMatrix();
    this.scene.add(this.stageMesh);

    const maxAnisotropy = Math.min(
      16,
      Math.max(1, this.renderer.capabilities.getMaxAnisotropy() || 4),
    );
    const onModelLoaded = () => {
      this.renderer.shadowMap.needsUpdate = true;
      this.requestRender();
    };

    this.instrumentRoot.name = 'GuitarInstrumentRoot';
    this.instrumentRoot.position.set(0, 0.42, 0);
    this.instrumentRoot.matrixAutoUpdate = false;
    this.instrumentRoot.updateMatrix();

    this.guitar = new GuitarGeometry3D(maxAnisotropy, onModelLoaded);
    this.fretboard = new GuitarFretboard3D();
    this.hands = new GuitarHands3D(onModelLoaded);
    this.instrumentRoot.add(this.guitar.group, this.fretboard.group, this.hands.group);
    this.scene.add(this.instrumentRoot);
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__GUITAR_HANDS_AUDIT__ = () =>
        this.hands.getAuditSnapshot();
    }

    this.updateCameraTargets(DEFAULT_GUITAR_SETTINGS);
    this.currentCamPos.copy(this.targetCamPos);
    this.currentLookAt.copy(this.targetLookAt);
    this.currentCamUp.copy(this.targetCamUp);
    this.camera.fov = this.targetFov;
    this.camera.updateProjectionMatrix();
    this.camera.up.copy(this.currentCamUp);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);
    this.cameraTargetDirty = false;
    this.cameraSettled = true;
    this.cameraInitialized = true;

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
    this.boundPointerLeave = (e) => this.handlePointerLeave(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundDoubleClick = (e) => this.handleDoubleClick(e);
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
      this.cameraSettled = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.lastFrameTime = performance.now();
      this.callbacks.onContextRestored?.();
      this.requestRender();
    };

    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('pointercancel', this.boundPointerUp);
    dom.addEventListener('pointerleave', this.boundPointerLeave);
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
    const nativeDpr = Math.min(window.devicePixelRatio || 1, GuitarSceneManager.MAX_DPR);
    const area = Math.max(1, width * height);
    const pixelBudgetDpr = Math.sqrt(GuitarSceneManager.MAX_BACKING_PIXELS / area);
    return Math.max(1, Math.min(nativeDpr, pixelBudgetDpr));
  }

  private handleResize(width: number, height: number): void {
    if (this.disposed) return;
    const dpr = this.computeTargetDpr(width, height);
    if (width === this.lastWidth && height === this.lastHeight && dpr === this.lastDpr) {
      return;
    }
    this.lastWidth = width;
    this.lastHeight = height;
    this.lastDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.cameraTargetDirty = true;
    this.cameraSettled = false;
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
    this.needsRender = true;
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
      bg.setHex(0xe9edf5);
      fog.color.setHex(0xe9edf5);
      fog.density = 0.020;
      this.stageMat.opacity = 0.08;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xcbd5e1);
      this.hemiLight.intensity = 1.15;
      this.keyLightBaseIntensity = 2.02;
      this.keyLight.color.setHex(0xfff9ee);
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0xdbeafe);
      this.rimLight.intensity = 1.02;
      this.fillLight.intensity = 0.44;
      this.renderer.toneMappingExposure = 1.02;
    } else {
      bg.setHex(0x0a0d16);
      fog.color.setHex(0x0a0d16);
      fog.density = 0.026;
      this.stageMat.opacity = 0.14;
      this.hemiLight.color.setHex(0xe6efff);
      this.hemiLight.groundColor.setHex(0x3b2a1c);
      this.hemiLight.intensity = 0.88;
      this.keyLightBaseIntensity = 2.25;
      this.keyLight.color.setHex(0xfff3dc);
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 1.28;
      this.fillLight.intensity = 0.58;
      this.renderer.toneMappingExposure = 1.08;
    }

    this.guitar.setTheme(theme);
    this.fretboard.setTheme(theme);
    this.hands.setTheme(theme);
    this.requestRender();
  }

  public updateState(
    snapshot: PlaybackSnapshot,
    song: GuitarSongDefinition | null,
    plans: GuitarNotePlan[],
    settings: GuitarVisualizerSettings,
    manualActiveNotes: ManualGuitarNote[],
    snapshotRef?: { current: PlaybackSnapshot },
  ): void {
    this.latestSnapshot = snapshot;
    this.snapshotRef = snapshotRef ?? null;
    this.latestSong = song;
    this.latestSettings = settings;
    this.latestManualNotes = manualActiveNotes;

    if (plans !== this.lastPlansRef) {
      this.lastPlansRef = plans;
      let sorted = true;
      let maxDur = 1;
      for (let i = 0; i < plans.length; i++) {
        if (i > 0 && plans[i].startBeat < plans[i - 1].startBeat) {
          sorted = false;
        }
        if (plans[i].durationBeats > maxDur) {
          maxDur = plans[i].durationBeats;
        }
      }
      this.maxPlanDurationBeats = maxDur;
      this.latestPlans = sorted
        ? plans
        : [...plans].sort((a, b) => a.startBeat - b.startBeat);
    }

    if (
      settings.cameraPreset !== this.lastCameraPreset ||
      settings.mode !== this.lastMode ||
      settings.showNoteHighway !== this.lastShowNoteHighway
    ) {
      const presetChanged =
        this.lastCameraPreset !== '' && settings.cameraPreset !== this.lastCameraPreset;
      this.lastCameraPreset = settings.cameraPreset;
      this.lastMode = settings.mode;
      this.lastShowNoteHighway = settings.showNoteHighway;
      if (presetChanged) {
        this.resetUserCamera();
      } else {
        this.cameraTargetDirty = true;
        this.cameraSettled = false;
      }

      if (!this.cameraInitialized) {
        this.updateCameraTargets(settings);
        this.currentCamPos.copy(this.targetCamPos);
        this.currentLookAt.copy(this.targetLookAt);
        this.currentCamUp.copy(this.targetCamUp);
        this.camera.fov = this.targetFov;
        this.camera.updateProjectionMatrix();
        this.camera.up.copy(this.currentCamUp);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        this.cameraTargetDirty = false;
        this.cameraSettled = true;
        this.cameraInitialized = true;
      }
    }

    this.requestRender();
  }

  private hitTestFretboard(e: MouseEvent | PointerEvent): {
    midi: number;
    stringIndex: GuitarStringIndex;
    fret: number;
    velocity: number;
  } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.fretboard.getInteractiveMeshes(), false);
    if (hits.length === 0) return null;

    return this.fretboard.pickNoteFromIntersection(hits[0]);
  }

  private isCameraAdjusted(): boolean {
    return (
      Math.abs(this.targetUserZoom - 1) > 0.008 ||
      Math.abs(this.targetUserPanX) > 0.02 ||
      Math.abs(this.targetUserPanZ) > 0.02 ||
      Math.abs(this.targetUserPitchDelta) > 0.006 ||
      Math.abs(this.targetUserYawDelta) > 0.006
    );
  }

  private notifyCameraAdjusted(): void {
    const adjusted = this.isCameraAdjusted();
    if (adjusted !== this.lastReportedAdjusted) {
      this.lastReportedAdjusted = adjusted;
      this.callbacks.onCameraAdjusted?.(adjusted);
    }
  }

  private markCameraAdjustedDirty(): void {
    this.cameraTargetDirty = true;
    this.cameraSettled = false;
    this.notifyCameraAdjusted();
    this.requestRender();
  }

  public resetUserCamera(): void {
    this.targetUserZoom = 1.0;
    this.targetUserPanX = 0;
    this.targetUserPanZ = 0;
    this.targetUserPitchDelta = 0;
    this.currentUserYawDelta = Math.atan2(
      Math.sin(this.currentUserYawDelta),
      Math.cos(this.currentUserYawDelta),
    );
    this.targetUserYawDelta = 0;
    this.cameraTargetDirty = true;
    this.cameraSettled = false;
    this.notifyCameraAdjusted();
    this.requestRender();
  }

  private getCurrentBaseYaw(): number {
    return Math.atan2(
      this.baseCamPos.x - this.baseLookAt.x,
      this.baseCamPos.z - this.baseLookAt.z,
    );
  }

  private getCurrentBasePitch(): number {
    const ox = this.baseCamPos.x - this.baseLookAt.x;
    const oy = this.baseCamPos.y - this.baseLookAt.y;
    const oz = this.baseCamPos.z - this.baseLookAt.z;
    const baseR = Math.max(0.001, Math.hypot(ox, oy, oz));
    return Math.asin(clamp(oy / baseR, -0.999, 0.999));
  }

  private clampPitchDelta(nextDelta: number): number {
    const basePitch = this.getCurrentBasePitch();
    return clamp(nextDelta, CAMERA_PITCH_MIN - basePitch, CAMERA_PITCH_MAX - basePitch);
  }

  private applyPanDelta(dx: number, dy: number): void {
    const panScale = 0.0075 * this.targetUserZoom;
    const yaw = this.getCurrentBaseYaw() + this.targetUserYawDelta;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const deltaX = (-dx * cosY - dy * sinY) * panScale;
    const deltaZ = (dx * sinY - dy * cosY) * panScale;
    this.targetUserPanX = clamp(this.targetUserPanX + deltaX, -USER_PAN_X_LIMIT, USER_PAN_X_LIMIT);
    this.targetUserPanZ = clamp(this.targetUserPanZ + deltaZ, -USER_PAN_Z_LIMIT, USER_PAN_Z_LIMIT);
  }

  private applyUserCameraOffsets(): void {
    const ox = this.baseCamPos.x - this.baseLookAt.x;
    const oy = this.baseCamPos.y - this.baseLookAt.y;
    const oz = this.baseCamPos.z - this.baseLookAt.z;
    const baseR = Math.max(0.001, Math.hypot(ox, oy, oz));
    const baseYaw = Math.atan2(ox, oz);
    const basePitch = Math.asin(clamp(oy / baseR, -0.999, 0.999));

    const newR = clamp(baseR * this.currentUserZoom, CAMERA_DIST_MIN, CAMERA_DIST_MAX);
    const newPitch = clamp(
      basePitch + this.currentUserPitchDelta,
      CAMERA_PITCH_MIN,
      CAMERA_PITCH_MAX,
    );
    const newYaw = baseYaw + this.currentUserYawDelta;

    const lx = this.baseLookAt.x + this.currentUserPanX;
    const ly = this.baseLookAt.y;
    const lz = this.baseLookAt.z + this.currentUserPanZ;
    const cosP = Math.cos(newPitch);

    this.targetLookAt.set(lx, ly, lz);
    this.targetCamPos.set(
      lx + Math.sin(newYaw) * cosP * newR,
      ly + Math.sin(newPitch) * newR,
      lz + Math.cos(newYaw) * cosP * newR,
    );
  }

  private updateCameraTargets(settings: GuitarVisualizerSettings): void {
    const aspect = Math.max(0.55, this.camera.aspect);
    const narrowScale = aspect < 1.25 ? 1 + (1.25 - aspect) * 0.56 : 1.0;
    const ribbonVisible = settings.mode === 'stage' && settings.showNoteHighway;

    if (settings.cameraPreset === 'first-person') {
      // Intimate seated right-handed guitarist POV from above the bass upper bout / neck heel:
      // headstock and frets 1–12 extend naturally left/center, low E6 (-X) sits closest to the
      // chest/bottom edge, high e1 (+X) sits along the upper edge, the left hand grips the neck
      // from underneath, and the soundhole & right plucking hand enter from the lower-right.
      this.targetFov = 46;
      this.targetCamUp.set(0.20, 0.97, -0.10).normalize();
      this.baseCamPos.set(
        -2.12 * narrowScale,
        2.12 * narrowScale,
        1.02 * narrowScale,
      );
      this.baseLookAt.set(0.02, ribbonVisible ? 0.16 : 0.32, 0.00);
    } else if (settings.cameraPreset === 'fretboard') {
      // Close-up along frets 0..12 showcasing fret wires, stop rings, barre pill & position guide
      this.targetFov = 36;
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(-1.85 * narrowScale, 2.38 * narrowScale, 0.72 * narrowScale);
      this.baseLookAt.set(0.0, ribbonVisible ? 0.42 : 0.56, -0.88);
    } else if (settings.cameraPreset === 'picking') {
      // Close-up on rosette soundhole, bridge saddle, 6 concentric strings & right-hand pluck pulse
      this.targetFov = 36;
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(-1.05 * narrowScale, 2.75 * narrowScale, 3.45 * narrowScale);
      this.baseLookAt.set(0.0, ribbonVisible ? 0.42 : 0.58, 1.25);
    } else {
      // 'third-person' (default): concert 3/4 elevated view framing entire guitar above bottom ribbon
      this.targetFov = 38;
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(
        (ribbonVisible ? -2.95 : -2.80) * narrowScale,
        (ribbonVisible ? 4.35 : 4.10) * narrowScale,
        (ribbonVisible ? 4.95 : 4.60) * narrowScale,
      );
      this.baseLookAt.set(0.0, ribbonVisible ? 0.02 : 0.32, ribbonVisible ? 0.12 : 0.08);
    }

    this.applyUserCameraOffsets();
  }

  private cancelActiveInteractions(): void {
    this.touchPoints.clear();
    this.twoFingerGestureActive = false;
    this.lastPinchDist = 0;
    this.cameraDragMode = 'none';
    this.cameraDragPointerId = null;
    this.renderer.domElement.style.cursor = 'pointer';
    this.activePointers.forEach((entry) => {
      if (entry.triggered) {
        this.callbacks.onUserNoteOff?.(entry.midi, entry.stringIndex);
      }
    });
    this.activePointers.clear();
    this.requestRender();
  }

  private initPinchFromTouchPoints(): void {
    const iter = this.touchPoints.values();
    const a = iter.next().value;
    const b = iter.next().value;
    if (!a || !b) return;
    this.lastPinchDist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    this.lastPinchMidX = (a.x + b.x) * 0.5;
    this.lastPinchMidY = (a.y + b.y) * 0.5;
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const clampedDelta = clamp(e.deltaY, -200, 200);
    const factor = Math.exp(clampedDelta * 0.0012);
    this.targetUserZoom = clamp(this.targetUserZoom * factor, USER_ZOOM_MIN, USER_ZOOM_MAX);
    this.markCameraAdjustedDirty();
  }

  private handleDoubleClick(e: MouseEvent): void {
    if (this.hitTestFretboard(e)) return;
    this.resetUserCamera();
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size >= 2) {
        this.activePointers.forEach((entry) => {
          if (entry.triggered) {
            this.callbacks.onUserNoteOff?.(entry.midi, entry.stringIndex);
          }
        });
        this.activePointers.clear();
        this.cameraDragMode = 'none';
        this.cameraDragPointerId = null;
        this.renderer.domElement.style.cursor = 'pointer';
        this.twoFingerGestureActive = true;
        if (this.touchPoints.size === 2) {
          this.initPinchFromTouchPoints();
        }
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
      if (this.twoFingerGestureActive) return;
    }

    if (
      e.pointerType !== 'touch' &&
      (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey))
    ) {
      e.preventDefault();
      this.cameraDragMode = 'pan';
      this.cameraDragPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.renderer.domElement.style.cursor = 'grabbing';
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (e.button !== 0 && e.pointerType !== 'touch') return;

    const hit = this.hitTestFretboard(e);
    if (hit) {
      // Defer noteOn until pointerUp (or release below drag threshold) so dragging across
      // strings smoothly orbits the camera without spurious plucks.
      this.activePointers.set(e.pointerId, {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        midi: hit.midi,
        stringIndex: hit.stringIndex,
        fret: hit.fret,
        velocity: hit.velocity,
        triggered: false,
      });
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    this.cameraDragMode = 'orbit';
    this.cameraDragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    this.requestRender();
  }

  private handlePointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch' && this.touchPoints.has(e.pointerId)) {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size >= 2) {
        const iter = this.touchPoints.values();
        const a = iter.next().value;
        const b = iter.next().value;
        if (a && b) {
          const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;
          if (this.lastPinchDist > 0) {
            const ratio = this.lastPinchDist / dist;
            this.targetUserZoom = clamp(
              this.targetUserZoom * ratio,
              USER_ZOOM_MIN,
              USER_ZOOM_MAX,
            );
            this.applyPanDelta(midX - this.lastPinchMidX, midY - this.lastPinchMidY);
            this.markCameraAdjustedDirty();
          }
          this.lastPinchDist = dist;
          this.lastPinchMidX = midX;
          this.lastPinchMidY = midY;
        }
        return;
      }
      if (this.twoFingerGestureActive) return;
    }

    const pending = this.activePointers.get(e.pointerId);
    if (pending && !pending.triggered) {
      const moved = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
      if (moved >= CLICK_DRAG_THRESHOLD_PX) {
        // Convert pending click into smooth orbit drag without plucking
        this.activePointers.delete(e.pointerId);
        this.cameraDragMode = 'orbit';
        this.cameraDragPointerId = e.pointerId;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.renderer.domElement.style.cursor = 'grabbing';
      }
      return;
    }

    if (this.cameraDragMode !== 'none' && e.pointerId === this.cameraDragPointerId) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      if (dx !== 0 || dy !== 0) {
        if (this.cameraDragMode === 'pan') {
          this.applyPanDelta(dx, dy);
        } else {
          this.targetUserYawDelta -= dx * 0.0048;
          this.targetUserPitchDelta = this.clampPitchDelta(
            this.targetUserPitchDelta + dy * 0.0036,
          );
        }
        this.markCameraAdjustedDirty();
      }
    }
  }

  private handlePointerLeave(e: PointerEvent): void {
    if (this.cameraDragPointerId === e.pointerId) return;
    if (e.pointerType === 'touch' && this.touchPoints.has(e.pointerId)) return;
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) return;
    } catch {
      // ignore
    }
    this.handlePointerUp(e);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.touchPoints.delete(e.pointerId);
      if (this.touchPoints.size < 2) {
        this.lastPinchDist = 0;
      }
      if (this.touchPoints.size === 0) {
        this.twoFingerGestureActive = false;
      } else if (this.touchPoints.size === 2) {
        this.initPinchFromTouchPoints();
      }
    }

    if (e.pointerId === this.cameraDragPointerId) {
      this.cameraDragMode = 'none';
      this.cameraDragPointerId = null;
      this.renderer.domElement.style.cursor = 'pointer';
    }

    const entry = this.activePointers.get(e.pointerId);
    if (entry) {
      this.activePointers.delete(e.pointerId);
      if (!entry.triggered) {
        const moved = Math.hypot(e.clientX - entry.startX, e.clientY - entry.startY);
        if (moved < CLICK_DRAG_THRESHOLD_PX) {
          this.callbacks.onUserNoteOn?.(
            entry.midi,
            entry.stringIndex,
            entry.velocity,
            entry.fret,
          );
          const offMidi = entry.midi;
          const offString = entry.stringIndex;
          const tid = window.setTimeout(() => {
            this.pendingClickTimers.delete(tid);
            if (!this.disposed) {
              this.callbacks.onUserNoteOff?.(offMidi, offString);
              this.requestRender();
            }
          }, 420);
          this.pendingClickTimers.add(tid);
          this.requestRender();
        }
      } else {
        this.callbacks.onUserNoteOff?.(entry.midi, entry.stringIndex);
        this.requestRender();
      }
    }
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  }

  private collectActivePlans(currentBeat: number): GuitarNotePlan[] {
    this.activePlansBuffer.length = 0;
    const plans = this.latestPlans;
    const len = plans.length;
    if (len === 0) return this.activePlansBuffer;
    const minStart = currentBeat - this.maxPlanDurationBeats - 0.04;
    let lo = 0;
    let hi = len;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (plans[mid].startBeat < minStart) lo = mid + 1;
      else hi = mid;
    }
    const maxStart = currentBeat + 0.02;
    const minEnd = currentBeat - 0.02;
    for (let i = lo; i < len; i++) {
      const p = plans[i];
      if (p.startBeat > maxStart) break;
      if (p.startBeat + p.durationBeats >= minEnd) {
        this.activePlansBuffer.push(p);
      }
    }
    return this.activePlansBuffer;
  }

  private tick(now: number): void {
    this.rafId = null;
    if (this.disposed) return;
    if (this.contextLost || (typeof document !== 'undefined' && document.hidden)) return;

    const rawFrameMs = now - this.lastFrameTime;
    const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
    this.lastFrameTime = now;
    this.needsRender = false;

    const playback = this.snapshotRef?.current ?? this.latestSnapshot;
    const isPlaying = Boolean(playback?.isPlaying);
    const currentBeat = playback?.currentBeat ?? 0;
    const effectiveBpm = playback?.effectiveBpm ?? this.latestSong?.bpm ?? 100;
    const settings = this.latestSettings;

    if (isPlaying || this.latestManualNotes.length > 0) {
      this.elapsedTime += dt;
    }

    const activePlans = this.collectActivePlans(currentBeat);

    const fretboardAnimating = this.fretboard.update(
      dt,
      this.elapsedTime,
      currentBeat,
      effectiveBpm,
      isPlaying,
      activePlans,
      this.latestManualNotes,
      settings,
    );

    const handsAnimating = this.hands.update(
      dt,
      currentBeat,
      effectiveBpm,
      isPlaying,
      activePlans,
      this.latestManualNotes,
      settings,
    );

    const userRate = 1 - Math.exp(-dt / 0.09);
    let userMoving = false;
    if (Math.abs(this.targetUserZoom - this.currentUserZoom) > 1e-4) {
      this.currentUserZoom += (this.targetUserZoom - this.currentUserZoom) * userRate;
      userMoving = true;
    } else if (this.currentUserZoom !== this.targetUserZoom) {
      this.currentUserZoom = this.targetUserZoom;
      userMoving = true;
    }
    if (Math.abs(this.targetUserPanX - this.currentUserPanX) > 1e-4) {
      this.currentUserPanX += (this.targetUserPanX - this.currentUserPanX) * userRate;
      userMoving = true;
    } else if (this.currentUserPanX !== this.targetUserPanX) {
      this.currentUserPanX = this.targetUserPanX;
      userMoving = true;
    }
    if (Math.abs(this.targetUserPanZ - this.currentUserPanZ) > 1e-4) {
      this.currentUserPanZ += (this.targetUserPanZ - this.currentUserPanZ) * userRate;
      userMoving = true;
    } else if (this.currentUserPanZ !== this.targetUserPanZ) {
      this.currentUserPanZ = this.targetUserPanZ;
      userMoving = true;
    }
    if (Math.abs(this.targetUserPitchDelta - this.currentUserPitchDelta) > 1e-4) {
      this.currentUserPitchDelta +=
        (this.targetUserPitchDelta - this.currentUserPitchDelta) * userRate;
      userMoving = true;
    } else if (this.currentUserPitchDelta !== this.targetUserPitchDelta) {
      this.currentUserPitchDelta = this.targetUserPitchDelta;
      userMoving = true;
    }
    if (Math.abs(this.targetUserYawDelta - this.currentUserYawDelta) > 1e-4) {
      this.currentUserYawDelta += (this.targetUserYawDelta - this.currentUserYawDelta) * userRate;
      userMoving = true;
    } else if (this.currentUserYawDelta !== this.targetUserYawDelta) {
      this.currentUserYawDelta = this.targetUserYawDelta;
      userMoving = true;
    }

    if (this.cameraTargetDirty) {
      this.updateCameraTargets(settings);
      this.cameraTargetDirty = false;
      this.cameraSettled = false;
    } else if (userMoving) {
      this.applyUserCameraOffsets();
      this.cameraSettled = false;
    }

    if (!this.cameraSettled) {
      const tau =
        userMoving || this.cameraDragMode !== 'none' || this.twoFingerGestureActive ? 0.08 : 0.30;
      const camRate = 1 - Math.exp(-dt / tau);
      this.currentCamPos.lerp(this.targetCamPos, camRate);
      this.currentLookAt.lerp(this.targetLookAt, camRate);
      this.currentCamUp.lerp(this.targetCamUp, camRate).normalize();
      if (Math.abs(this.camera.fov - this.targetFov) > 0.02) {
        this.camera.fov += (this.targetFov - this.camera.fov) * camRate;
        this.camera.updateProjectionMatrix();
      } else if (this.camera.fov !== this.targetFov) {
        this.camera.fov = this.targetFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.up.copy(this.currentCamUp);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
      if (
        !userMoving &&
        Math.abs(this.camera.fov - this.targetFov) <= 0.02 &&
        this.currentCamPos.distanceToSquared(this.targetCamPos) < 1e-7 &&
        this.currentLookAt.distanceToSquared(this.targetLookAt) < 1e-7 &&
        this.currentCamUp.distanceToSquared(this.targetCamUp) < 1e-7
      ) {
        this.currentCamPos.copy(this.targetCamPos);
        this.currentLookAt.copy(this.targetLookAt);
        this.currentCamUp.copy(this.targetCamUp);
        this.camera.fov = this.targetFov;
        this.camera.updateProjectionMatrix();
        this.camera.up.copy(this.currentCamUp);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        this.cameraSettled = true;
      }
    }

    const activeVoices = isPlaying
      ? activePlans.length + this.latestManualNotes.length
      : this.latestManualNotes.length;
    const targetLight = this.keyLightBaseIntensity - 0.08 + Math.min(0.32, activeVoices * 0.08);
    const lightDiff = targetLight - this.keyLight.intensity;
    let lightAnimating = false;
    if (Math.abs(lightDiff) > 0.002) {
      this.keyLight.intensity += lightDiff * (1 - Math.exp(-dt / 0.15));
      lightAnimating = true;
    } else {
      this.keyLight.intensity = targetLight;
    }

    this.renderer.render(this.scene, this.camera);

    const keepAlive =
      isPlaying ||
      fretboardAnimating ||
      handsAnimating ||
      lightAnimating ||
      userMoving ||
      this.cameraTargetDirty ||
      !this.cameraSettled ||
      this.cameraDragMode !== 'none' ||
      this.twoFingerGestureActive ||
      this.latestManualNotes.length > 0 ||
      this.needsRender;

    this.emitRenderActivity(keepAlive);
    if (keepAlive) {
      this.rafId = requestAnimationFrame(this.boundTick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.contextLost = false;
    this.cancelScheduledFrame();
    this.emitRenderActivity(false);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('pointercancel', this.boundPointerUp);
    dom.removeEventListener('pointerleave', this.boundPointerLeave);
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

    this.cancelActiveInteractions();
    this.pendingClickTimers.forEach((tid) => window.clearTimeout(tid));
    this.pendingClickTimers.clear();

    this.guitar.dispose();
    this.fretboard.dispose();
    this.hands.dispose();
    if (typeof window !== 'undefined') {
      delete (window as unknown as Record<string, unknown>).__GUITAR_HANDS_AUDIT__;
    }
    this.stageGeo.dispose();
    this.stageMat.dispose();
    this.scene.environment = null;
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.scene.clear();

    this.latestSnapshot = null;
    this.snapshotRef = null;
    this.latestSong = null;
    this.latestPlans = [];
    this.lastPlansRef = null;
    this.latestManualNotes = [];
    this.activePlansBuffer.length = 0;

    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      // ignore
    }
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
