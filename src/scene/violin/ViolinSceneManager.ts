import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PlaybackSnapshot } from '../../types/piano';
import type {
  ManualViolinNote,
  ViolinCameraPreset,
  ViolinNotePlan,
  ViolinSceneCallbacks,
  ViolinSongDefinition,
  ViolinStringIndex,
  ViolinVisualizerSettings,
} from '../../types/violin';
import { DEFAULT_VIOLIN_SETTINGS } from '../../types/violin';
import { ViolinBow3D } from './ViolinBow3D';
import { ViolinGeometry3D, clamp } from './ViolinGeometry3D';
import { ViolinHands3D } from './ViolinHands3D';
import { createDefaultBowFrogFrame, type ViolinBowFrogFrame } from './violinHandSolver';
import { ViolinHighway3D } from './ViolinHighway3D';

const USER_ZOOM_MIN = 0.42;
const USER_ZOOM_MAX = 2.0;
const USER_PAN_X_LIMIT = 4.2;
const USER_PAN_Z_LIMIT = 4.8;
const CAMERA_PITCH_MIN = 0.06;
const CAMERA_PITCH_MAX = 1.52;
const CAMERA_DIST_MIN = 1.4;
const CAMERA_DIST_MAX = 18.0;

interface ActivePointerNote {
  midi: number;
  stringIndex: ViolinStringIndex;
}

export class ViolinSceneManager {
  private static readonly MAX_DPR = 3;
  private static readonly MAX_BACKING_PIXELS = 8_500_000;

  private readonly container: HTMLElement;
  private readonly callbacks: ViolinSceneCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  /** Holds violin, bow, and on-fingerboard anticipation cues in ergonomic playing posture. */
  private readonly instrumentRoot = new THREE.Group();
  private readonly violin: ViolinGeometry3D;
  private readonly bow: ViolinBow3D;
  private readonly highway: ViolinHighway3D;
  private readonly hands: ViolinHands3D;
  private readonly tmpBowMatrix = new THREE.Matrix4();
  private readonly tmpBowPos = new THREE.Vector3();
  private readonly tmpBowQuat = new THREE.Quaternion();
  private readonly tmpBowScale = new THREE.Vector3();
  private readonly tmpBowFrogFrame: ViolinBowFrogFrame = createDefaultBowFrogFrame();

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

  private readonly activePointers = new Map<number, ActivePointerNote>();
  private readonly activePlansBuffer: ViolinNotePlan[] = [];

  private latestSnapshot: PlaybackSnapshot | null = null;
  private snapshotRef: { current: PlaybackSnapshot } | null = null;
  private latestSong: ViolinSongDefinition | null = null;
  private latestPlans: ViolinNotePlan[] = [];
  private lastPlansRef: ViolinNotePlan[] | null = null;
  private latestSettings: ViolinVisualizerSettings = DEFAULT_VIOLIN_SETTINGS;
  private latestManualNotes: ManualViolinNote[] = [];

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
  private shadowMapDirty = true;

  // Camera framing & smooth preset transition state
  private lastCameraPreset: ViolinCameraPreset | '' = '';
  private lastMode = '';
  private lastShowNoteHighway: boolean | null = null;
  private cameraTargetDirty = true;
  private cameraSettled = false;
  private cameraInitialized = false;
  private baseCamPos = new THREE.Vector3(3.72, 3.88, 4.92);
  private baseLookAt = new THREE.Vector3(0.0, 0.14, 0.14);
  private currentCamPos = new THREE.Vector3(3.72, 3.88, 4.92);
  private currentLookAt = new THREE.Vector3(0.0, 0.14, 0.14);
  private targetCamPos = new THREE.Vector3(3.72, 3.88, 4.92);
  private targetLookAt = new THREE.Vector3(0.0, 0.14, 0.14);
  private currentCamUp = new THREE.Vector3(0, 1, 0);
  private targetCamUp = new THREE.Vector3(0, 1, 0);

  // User orbit/pan/zoom offsets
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

  constructor(container: HTMLElement, callbacks: ViolinSceneCallbacks = {}) {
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

    // Scene & refined concert hall backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0d16);
    this.scene.fog = new THREE.FogExp2(0x0a0d16, 0.026);

    // PBR Studio Environment map via PMREMGenerator + RoomEnvironment for rich varnish reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;

    this.camera = new THREE.PerspectiveCamera(36, initW / initH, 0.08, 60);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Studio lighting rig with tight event-driven shadow casting
    this.hemiLight = new THREE.HemisphereLight(0xe2ecff, 0x38281c, 0.85);
    this.hemiLight.matrixAutoUpdate = false;
    this.hemiLight.updateMatrix();
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff2da, this.keyLightBaseIntensity);
    this.keyLight.position.set(3.6, 7.6, 4.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(512, 512);
    this.keyLight.shadow.camera.near = 2.0;
    this.keyLight.shadow.camera.far = 16;
    this.keyLight.shadow.camera.left = -3.8;
    this.keyLight.shadow.camera.right = 3.8;
    this.keyLight.shadow.camera.top = 3.8;
    this.keyLight.shadow.camera.bottom = -3.8;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.matrixAutoUpdate = false;
    this.keyLight.updateMatrix();
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 1.32);
    this.rimLight.position.set(-4.8, 4.6, -5.0);
    this.rimLight.matrixAutoUpdate = false;
    this.rimLight.updateMatrix();
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xfde68a, 0.55);
    this.fillLight.position.set(-3.4, 2.8, 4.0);
    this.fillLight.matrixAutoUpdate = false;
    this.fillLight.updateMatrix();
    this.scene.add(this.fillLight);

    // Compact transparent shadow-only catcher centered under the projected violin shadow
    this.stageGeo = new THREE.PlaneGeometry(12, 12);
    this.stageGeo.rotateX(-Math.PI / 2);
    this.stageMat = new THREE.ShadowMaterial({
      color: 0x000000,
      opacity: 0.16,
      depthWrite: false,
    });
    this.stageMesh = new THREE.Mesh(this.stageGeo, this.stageMat);
    this.stageMesh.position.set(-1.8, -3.4, -2.4);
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
      this.shadowMapDirty = true;
      this.requestRender();
    };

    // Ergonomic violin playing posture: gently elevated and tilted like a held concert instrument
    this.instrumentRoot.name = 'ViolinInstrumentRoot';
    this.instrumentRoot.position.set(0, 0.48, 0);
    this.instrumentRoot.rotation.set(0.06, 0, -0.10);
    this.instrumentRoot.matrixAutoUpdate = false;
    this.instrumentRoot.updateMatrix();

    this.violin = new ViolinGeometry3D(maxAnisotropy, onModelLoaded);
    this.bow = new ViolinBow3D(maxAnisotropy, onModelLoaded);
    this.highway = new ViolinHighway3D(maxAnisotropy);
    this.hands = new ViolinHands3D(onModelLoaded);
    this.instrumentRoot.add(this.violin.group, this.bow.group, this.highway.group, this.hands.group);
    this.scene.add(this.instrumentRoot);
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__VIOLIN_HANDS_AUDIT__ = () =>
        this.hands.getAuditSnapshot();
    }

    // Initialize default camera preset ('third-person') immediately
    this.updateCameraTargets(DEFAULT_VIOLIN_SETTINGS);
    this.currentCamPos.copy(this.targetCamPos);
    this.currentLookAt.copy(this.targetLookAt);
    this.currentCamUp.copy(this.targetCamUp);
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
      this.shadowMapDirty = true;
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

  private computeTargetDpr(width: number, height: number): number {
    const nativeDpr = Math.min(window.devicePixelRatio || 1, ViolinSceneManager.MAX_DPR);
    const area = Math.max(1, width * height);
    const pixelBudgetDpr = Math.sqrt(ViolinSceneManager.MAX_BACKING_PIXELS / area);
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

  private emitRenderActivity(active: boolean): void {
    if (active === this.lastRenderActive) return;
    this.lastRenderActive = active;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active } }));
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
      fog.density = 0.018;
      this.stageMat.opacity = 0.08;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xcbd5e1);
      this.hemiLight.intensity = 1.15;
      this.keyLightBaseIntensity = 2.05;
      this.keyLight.color.setHex(0xfff9ee);
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0xdbeafe);
      this.rimLight.intensity = 1.05;
      this.fillLight.intensity = 0.42;
      this.renderer.toneMappingExposure = 1.02;
    } else {
      bg.setHex(0x0a0d16);
      fog.color.setHex(0x0a0d16);
      fog.density = 0.026;
      this.stageMat.opacity = 0.16;
      this.hemiLight.color.setHex(0xe2ecff);
      this.hemiLight.groundColor.setHex(0x38281c);
      this.hemiLight.intensity = 0.85;
      this.keyLightBaseIntensity = 2.25;
      this.keyLight.color.setHex(0xfff2da);
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 1.32;
      this.fillLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.08;
    }

    this.violin.setTheme(theme);
    this.bow.setTheme(theme);
    this.highway.setTheme(theme);
    this.hands.setTheme(theme);
    this.requestRender();
  }

  public updateState(
    snapshot: PlaybackSnapshot,
    song: ViolinSongDefinition | null,
    plans: ViolinNotePlan[],
    settings: ViolinVisualizerSettings,
    manualActiveNotes: ManualViolinNote[],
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

  private hitTestFingerboard(e: MouseEvent | PointerEvent): {
    midi: number;
    stringIndex: ViolinStringIndex;
    velocity: number;
  } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.violin.getInteractiveMeshes(), false);
    if (hits.length === 0) return null;

    const picked = this.violin.pickNoteFromIntersection(hits[0]);
    if (!picked) return null;
    return {
      midi: picked.midi,
      stringIndex: picked.stringIndex,
      velocity: picked.velocity,
    };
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

  private updateCameraTargets(settings: ViolinVisualizerSettings): void {
    const aspect = Math.max(0.55, this.camera.aspect);
    const narrowScale = aspect < 1.25 ? 1 + (1.25 - aspect) * 0.56 : 1.0;
    const ribbonVisible = settings.mode === 'stage' && settings.showNoteHighway;

    if (settings.cameraPreset === 'first-person') {
      // Authentic right-handed violinist first-person POV:
      // Eyes sit just above/right of the left-chin chinrest while chest/gaze faces slightly right
      // (+X) of the violin axis so the fingerboard & scroll recede diagonally forward-left (~10:30),
      // the bow frog enters from the lower-right bow arm (~4:30), and a subtle clockwise roll
      // (+sin on camera.up.x) places the G-string higher on upper-left and E-string lower-right.
      const headRollRad = 0.22;
      this.targetCamUp.set(Math.sin(headRollRad), Math.cos(headRollRad), 0).normalize();
      this.baseCamPos.set(-0.08 * narrowScale, 2.44 * narrowScale, 3.02 * narrowScale);
      this.baseLookAt.set(0.54, ribbonVisible ? 0.22 : 0.36, -0.62);
    } else if (settings.cameraPreset === 'fingerboard') {
      // Close-up ergonomic view of positions 1–7 and string crossings
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(1.65 * narrowScale, 2.28 * narrowScale, 1.35 * narrowScale);
      this.baseLookAt.set(0.0, ribbonVisible ? 0.38 : 0.56, -0.78);
    } else if (settings.cameraPreset === 'bowing') {
      // Close-up side-front view of bridge, sounding point, bow plane tilt & frog-to-tip stroke
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(2.15 * narrowScale, 1.98 * narrowScale, 2.95 * narrowScale);
      this.baseLookAt.set(0.0, ribbonVisible ? 0.58 : 0.78, 1.05);
    } else {
      // 'third-person' (default): cinematic 3/4 concert audience view clearing bottom ribbon
      this.targetCamUp.set(0, 1, 0);
      this.baseCamPos.set(
        (ribbonVisible ? 3.72 : 3.45) * narrowScale,
        (ribbonVisible ? 3.88 : 3.55) * narrowScale,
        (ribbonVisible ? 4.92 : 4.55) * narrowScale,
      );
      this.baseLookAt.set(0.0, ribbonVisible ? 0.14 : 0.46, ribbonVisible ? 0.14 : 0.05);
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
      this.callbacks.onUserNoteOff?.(entry.midi);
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
    if (this.hitTestFingerboard(e)) return;
    this.resetUserCamera();
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size >= 2) {
        this.activePointers.forEach((entry) => {
          this.callbacks.onUserNoteOff?.(entry.midi);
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

    const hit = this.hitTestFingerboard(e);
    if (hit) {
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.activePointers.set(e.pointerId, {
        midi: hit.midi,
        stringIndex: hit.stringIndex,
      });
      this.callbacks.onUserNoteOn?.(hit.midi, hit.stringIndex, hit.velocity);
      this.requestRender();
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
      return;
    }

    const prev = this.activePointers.get(e.pointerId);
    if (!prev) return;
    const hit = this.hitTestFingerboard(e);
    if (!hit) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prev.midi);
      this.requestRender();
      return;
    }
    if (hit.midi !== prev.midi || hit.stringIndex !== prev.stringIndex) {
      this.callbacks.onUserNoteOff?.(prev.midi);
      this.activePointers.set(e.pointerId, {
        midi: hit.midi,
        stringIndex: hit.stringIndex,
      });
      this.callbacks.onUserNoteOn?.(hit.midi, hit.stringIndex, hit.velocity);
      this.requestRender();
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

    const prev = this.activePointers.get(e.pointerId);
    if (prev) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prev.midi);
      this.requestRender();
    }
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  }

  private extractBowFrogFrame(
    isPlaying: boolean,
    activePlans: ViolinNotePlan[],
    manualNotes: ManualViolinNote[],
    currentBeat: number,
  ): ViolinBowFrogFrame | null {
    const { bowPivot, bowAssembly } = this.bow.getBowTransformGroups();
    bowPivot.updateMatrix();
    bowAssembly.updateMatrix();
    this.tmpBowMatrix.multiplyMatrices(bowPivot.matrix, bowAssembly.matrix);
    this.tmpBowMatrix.decompose(this.tmpBowPos, this.tmpBowQuat, this.tmpBowScale);

    const frame = this.tmpBowFrogFrame;
    frame.assemblyPos.x = this.tmpBowPos.x;
    frame.assemblyPos.y = this.tmpBowPos.y;
    frame.assemblyPos.z = this.tmpBowPos.z;
    frame.assemblyQuat.x = this.tmpBowQuat.x;
    frame.assemblyQuat.y = this.tmpBowQuat.y;
    frame.assemblyQuat.z = this.tmpBowQuat.z;
    frame.assemblyQuat.w = this.tmpBowQuat.w;
    const primary = activePlans[0];
    let bridgedStaccato = false;
    let bridgedVelocity = 0.65;
    if (!primary && isPlaying && this.latestPlans.length > 0) {
      let lo = 0;
      let hi = this.latestPlans.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (this.latestPlans[mid].startBeat <= currentBeat) lo = mid + 1;
        else hi = mid;
      }
      const next = lo < this.latestPlans.length ? this.latestPlans[lo] : null;
      let prev: ViolinNotePlan | null = null;
      let prevEnd = -Infinity;
      for (let i = lo - 1; i >= 0; i--) {
        const p = this.latestPlans[i];
        const e = p.startBeat + p.durationBeats;
        if (e > prevEnd) {
          prevEnd = e;
          prev = p;
        }
        if (p.startBeat < currentBeat - 4) break;
      }
      if (
        prev &&
        next &&
        prev.articulation !== 'pizzicato' &&
        next.articulation !== 'pizzicato' &&
        next.startBeat - prevEnd <= 0.75
      ) {
        bridgedStaccato = true;
        bridgedVelocity = (prev.velocity + next.velocity) * 0.5;
      }
    }
    frame.isPizzicato = Boolean(primary && primary.articulation === 'pizzicato');
    frame.isBowing =
      ((isPlaying && (activePlans.length > 0 || bridgedStaccato)) || manualNotes.length > 0) &&
      !frame.isPizzicato;
    frame.velocity = primary
      ? primary.velocity
      : bridgedStaccato
        ? bridgedVelocity
        : manualNotes.length > 0
          ? 0.78
          : 0.4;
    return frame;
  }

  private collectActivePlans(currentBeat: number): ViolinNotePlan[] {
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

    if (isPlaying || this.latestManualNotes.length > 0 || this.activePointers.size > 0) {
      this.elapsedTime += dt;
    }

    const activePlans = this.collectActivePlans(currentBeat);

    const violinAnimating = this.violin.update(
      dt,
      this.elapsedTime,
      currentBeat,
      effectiveBpm,
      isPlaying,
      activePlans,
      this.latestManualNotes,
      settings,
    );

    const bowAnimating = this.bow.update(
      dt,
      this.elapsedTime,
      currentBeat,
      effectiveBpm,
      isPlaying,
      activePlans,
      this.latestManualNotes,
      settings,
      this.latestPlans,
    );

    const bowFrogFrame = this.extractBowFrogFrame(
      isPlaying,
      activePlans,
      this.latestManualNotes,
      currentBeat,
    );
    const handsAnimating = this.hands.update(
      dt,
      isPlaying,
      activePlans,
      this.latestManualNotes,
      settings,
      bowFrogFrame,
      currentBeat,
      effectiveBpm,
      this.latestPlans,
    );

    const highwayAnimating = this.highway.update(
      dt,
      currentBeat,
      effectiveBpm,
      this.latestPlans,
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
      this.camera.up.copy(this.currentCamUp);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
      if (
        !userMoving &&
        this.currentCamPos.distanceToSquared(this.targetCamPos) < 1e-7 &&
        this.currentLookAt.distanceToSquared(this.targetLookAt) < 1e-7 &&
        this.currentCamUp.distanceToSquared(this.targetCamUp) < 1e-7
      ) {
        this.currentCamPos.copy(this.targetCamPos);
        this.currentLookAt.copy(this.targetLookAt);
        this.currentCamUp.copy(this.targetCamUp);
        this.camera.up.copy(this.currentCamUp);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        this.cameraSettled = true;
      }
    }

    const activeVoices = isPlaying
      ? activePlans.length + this.latestManualNotes.length
      : this.latestManualNotes.length;
    const targetLight = this.keyLightBaseIntensity - 0.1 + Math.min(0.36, activeVoices * 0.12);
    const lightDiff = targetLight - this.keyLight.intensity;
    let lightAnimating = false;
    if (Math.abs(lightDiff) > 0.002) {
      this.keyLight.intensity += lightDiff * (1 - Math.exp(-dt / 0.15));
      lightAnimating = true;
    } else {
      this.keyLight.intensity = targetLight;
    }

    if (this.shadowMapDirty) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowMapDirty = false;
    }

    this.renderer.render(this.scene, this.camera);

    const keepAlive =
      isPlaying ||
      violinAnimating ||
      bowAnimating ||
      handsAnimating ||
      (isPlaying && highwayAnimating) ||
      lightAnimating ||
      userMoving ||
      this.cameraTargetDirty ||
      !this.cameraSettled ||
      this.cameraDragMode !== 'none' ||
      this.twoFingerGestureActive ||
      this.activePointers.size > 0 ||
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

    this.violin.dispose();
    this.bow.dispose();
    this.highway.dispose();
    this.hands.dispose();
    if (typeof window !== 'undefined') {
      delete (window as unknown as Record<string, unknown>).__VIOLIN_HANDS_AUDIT__;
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
