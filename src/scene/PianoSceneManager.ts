import * as THREE from 'three';
import type {
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { resolvePhysicalTwoHandNotes } from '../utils/handReach';
import {
  KEY_BACK_Z,
  KEY_FRONT_Z,
  KEYBOARD_TOTAL_WIDTH,
  WHITE_KEY_TOP_Y,
  getSongMidiBounds,
} from '../utils/musicTheory';
import { PianoKeyboard3D } from './PianoKeyboard3D';
import { TranslucentHands3D } from './TranslucentHands3D';
import { WaterfallNotes3D } from './WaterfallNotes3D';
import {
  registerDiagSnapshotProvider,
  reportClientEvent,
} from '../utils/clientErrorLogger';
import { broadcastRenderActivity, shouldRenderFrame } from '../utils/framePacer';

export interface PianoVisAuditFingertip {
  hand: 'left' | 'right';
  finger: number;
  midi: number;
  tipX: number;
  tipY: number;
  tipZ: number;
  keyX: number;
  keyZ: number;
  isBlack: boolean;
  errKeys: number;
}

export interface PianoVisAuditGpuHand {
  loaded: boolean;
  visible: boolean;
  palmMatrixWorld: number[];
  palmMatrixWorldPos: [number, number, number];
  wristBoneWorldPos: [number, number, number] | null;
  boneMatrixPalmPos: [number, number, number] | null;
  boneMatricesChecksum: string | null;
  boneTextureAllocated: boolean;
  boneCount: number;
  tipWorldFromSkeleton: Array<{
    finger: number;
    boneWorld: [number, number, number];
    boneMatrixWorld: [number, number, number] | null;
  }>;
}

export interface PianoVisAuditGpuMatrices {
  left: PianoVisAuditGpuHand;
  right: PianoVisAuditGpuHand;
}

export interface PianoVisAuditState {
  litScoreKeys: Array<{ midi: number; hand: 'left' | 'right' }>;
  activeFingertips: PianoVisAuditFingertip[];
  clearance?: {
    idleTipWhiteClip: number;
    idleTipBlackClip: number;
    idleJointClip: number;
    activeDeepClip: number;
    palmUndersideClip: number;
    minIdleTipClearance: number;
    minPalmUndersideY: number;
  };
  biomechanics?: {
    nonThumbOrderInversion: number;
    thumbFingerIllegalCross: number;
    fingerCapsuleSelfIntersect: number;
    sameKeyMultiFinger: number;
    excessiveMcpSplay: number;
    palmOverStretch: number;
    twoHandCollision: number;
    activeBlackKeySideClip: number;
    activeFloat: number;
    maxSpreadX: number;
  };
  kinematics?: {
    leftSettled: boolean;
    rightSettled: boolean;
    leftActive: boolean;
    rightActive: boolean;
    leftPalm: [number, number, number];
    rightPalm: [number, number, number];
    tips: Array<{
      hand: 'left' | 'right';
      finger: number;
      active: boolean;
      x: number;
      y: number;
      z: number;
    }>;
  };
  gpuMatrices?: PianoVisAuditGpuMatrices;
}

export interface PianoSceneCallbacks {
  onUserNoteOn?: (midi: number, velocity: number) => void;
  onUserNoteOff?: (midi: number) => void;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const USER_ZOOM_MIN = 0.52;
const USER_ZOOM_MAX = 2.1;
const USER_PAN_X_LIMIT = KEYBOARD_TOTAL_WIDTH * 0.45;
const USER_PAN_Z_LIMIT = 6.0;
const CAMERA_PITCH_MIN = -0.14;
const CAMERA_PITCH_MAX = 1.54;
const CAMERA_DIST_MIN = 2.6;
const CAMERA_DIST_MAX = 32;
const CAMERA_MIN_Y = -6.15;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export class PianoSceneManager {
  private static readonly MAX_DPR = 3;
  private static readonly MAX_BACKING_PIXELS = 8_500_000;

  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly staticCanvas: HTMLCanvasElement | null;
  private readonly staticCtx: CanvasRenderingContext2D | null;
  private staticBlitScene: THREE.Scene | null = null;
  private staticBlitCamera: THREE.OrthographicCamera | null = null;
  private staticBlitMaterial: THREE.ShaderMaterial | null = null;
  private staticBlitMesh: THREE.Mesh | null = null;
  private readonly gridOverlayEl: HTMLDivElement | null;
  private readonly gridLineEls: HTMLDivElement[] = [];
  private readonly gridLineIsMeas: boolean[] = [];
  private lastGridTheme: 'dark' | 'light' = 'dark';
  private damperLineEl: HTMLDivElement | null = null;
  private lastGridVisibleCount = 0;
  private lastDamperLineVisible = false;
  private readonly scene: THREE.Scene;
  private readonly savedBackground: THREE.Color;
  private readonly camera: THREE.PerspectiveCamera;

  // Partial-region settled-frame state (static 4K 4x MSAA snapshot + fixed full-viewport transparent dynamic WebGL layer)
  private partialActive = false;
  private staticSnapshotValid = false;
  private staticCaptureKey = '';
  private resizeSettling = false;
  private resizeSettleTimer: number | null = null;
  private allocPxW = 0;
  private allocPxH = 0;
  private deferPartialFrames = 0;
  private partialReenterCooldownUntil = 0;
  private readonly tmpProjVec = new THREE.Vector3();
  private readonly tmpProjVecB = new THREE.Vector3();
  public partialDebug: {
    active: boolean;
    fullW: number;
    fullH: number;
    subX: number;
    subY: number;
    subW: number;
    subH: number;
    pixelRatio: number;
    captures: number;
    resizes: number;
  } = {
    active: false,
    fullW: 0,
    fullH: 0,
    subX: 0,
    subY: 0,
    subW: 0,
    subH: 0,
    pixelRatio: 1,
    captures: 0,
    resizes: 0,
  };
  private readonly keyboard: PianoKeyboard3D;
  private readonly hands: TranslucentHands3D;
  private readonly warmingHands: THREE.Object3D[] = [];
  private readonly scenePrograms: THREE.WebGLProgram[];
  private readonly handPrograms: THREE.WebGLProgram[] = [];
  private warmupDeadline = 0;
  private readonly waterfall: WaterfallNotes3D;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly callbacks: PianoSceneCallbacks;
  private readonly activePointers = new Map<number, number>(); // pointerId -> midi
  private readonly resolvedTwoHand: { left: NoteEvent[]; right: NoteEvent[] } = {
    left: [],
    right: [],
  };

  private latestSnapshot: PlaybackSnapshot | null = null;
  private snapshotRef: { current: PlaybackSnapshot } | null = null;
  private latestSong: SongDefinition | null = null;
  private latestSettings: VisualizerSettings | null = null;
  private latestManualNotes: number[] = [];

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private disposed = false;
  private contextLost = false;
  private needsRender = true;
  private forceNextFrame = true;
  private lastRenderActive: boolean | null = null;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 0;
  private readonly unregisterDiag: () => void;

  // Sustained slow-frame telemetry during active playback
  private jankWindowStartMs = 0;
  private jankFrameCount = 0;
  private jankFrameSumMs = 0;
  private jankMaxFrameMs = 0;
  private lastAvgFrameMs = 0;

  // Smart camera framing state
  private lastSongId = '';
  private lastMode = '';
  private lastCameraPreset = '';
  private cameraTargetDirty = true;
  private cameraSettled = false;
  private songCenterX = -0.3;
  private songSpanWidth = 7.2;
  private baseCamPos = new THREE.Vector3(-0.3, 10.1, 4.1);
  private baseLookAt = new THREE.Vector3(-0.3, 0.3, -1.75);
  private currentCamPos = new THREE.Vector3(-0.3, 10.1, 4.1);
  private currentLookAt = new THREE.Vector3(-0.3, 0.3, -1.75);
  private targetCamPos = new THREE.Vector3(-0.3, 10.1, 4.1);
  private targetLookAt = new THREE.Vector3(-0.3, 0.3, -1.75);
  private cameraInitialized = false;
  private keyLightBaseIntensity = 2.25;
  private smoothedKeyLightIntensity = 2.45;
  private lastFlushedKeyLightIntensity = -1;
  private currentTheme: 'dark' | 'light' = 'dark';

  // User-adjustable camera offsets (damped inside rAF loop, zero React churn)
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

  // Camera drag & multi-touch pinch state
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
  private readonly boundWindowResize: () => void;
  private readonly boundVisibilityChange: () => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;
  private readonly boundAuditFn: () => PianoVisAuditState;

  constructor(container: HTMLElement, callbacks: PianoSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    // Ensure container anchors absolutely positioned layers (static 4K snapshot, 2D grid overlay, dynamic WebGL) and clips monotonic buffers.
    if (container.style) {
      if (!container.style.position || container.style.position === 'static') {
        container.style.position = 'relative';
      }
      if (!container.style.overflow || container.style.overflow === 'visible') {
        container.style.overflow = 'hidden';
      }
    }

    // 动态画面开启抗锯齿，静态钢琴仍由独立的多重采样目标绘制。
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const initH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const initDpr = this.computeTargetDpr(initW, initH);
    const initPxW = Math.max(1, Math.round(initW * initDpr));
    const initPxH = Math.max(1, Math.round(initH * initDpr));
    this.lastWidth = initW;
    this.lastHeight = initH;
    this.lastDpr = initDpr;
    this.allocPxW = initPxW;
    this.allocPxH = initPxH;
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.left = '0px';
    this.renderer.domElement.style.top = '0px';
    this.renderer.domElement.style.zIndex = '2';
    this.renderer.domElement.style.pointerEvents = 'none';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.setSize(initPxW, initPxH, false);
    container.style.touchAction = 'none';
    container.style.cursor = 'pointer';
    // Keep WebGL canvas first in DOM order while static/overlay canvases render behind it via z-index.
    container.appendChild(this.renderer.domElement);

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      this.staticCanvas = document.createElement('canvas');
      this.staticCanvas.className = 'piano-static-layer';
      this.staticCanvas.setAttribute('aria-hidden', 'true');
      this.staticCanvas.width = initPxW;
      this.staticCanvas.height = initPxH;
      this.staticCanvas.style.cssText =
        'position:absolute;left:0;top:0;z-index:0;pointer-events:none;display:none;contain:strict;';
      this.staticCtx = this.staticCanvas.getContext('2d', { alpha: false });
      container.appendChild(this.staticCanvas);

      this.gridOverlayEl = document.createElement('div');
      this.gridOverlayEl.className = 'piano-grid-overlay';
      this.gridOverlayEl.setAttribute('aria-hidden', 'true');
      this.gridOverlayEl.style.cssText =
        'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;overflow:hidden;display:none;contain:strict;';
      container.appendChild(this.gridOverlayEl);
    } else {
      this.staticCanvas = null;
      this.staticCtx = null;
      this.gridOverlayEl = null;
    }

    this.syncCanvasViewport(initW, initH, initDpr);

    // Scene & bright shadowless concert hall backdrop (aligned with iOS clarity, no dark fog)
    this.scene = new THREE.Scene();
    this.savedBackground = new THREE.Color(0x090c14);
    this.scene.background = this.savedBackground;
    this.scene.fog = null;

    // Camera
    this.camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 120);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Lean bright 3-light shadowless rig matching iOS clarity with subtle symmetric contours
    this.hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x7a7f90, 1.62);
    this.hemiLight.matrixAutoUpdate = false;
    this.hemiLight.updateMatrix();
    this.hemiLight.updateMatrixWorld(true);
    this.hemiLight.matrixWorldAutoUpdate = false;
    this.scene.add(this.hemiLight);

    // Warm centered overhead/front concert key light (also pulses subtly with active note density)
    this.keyLightBaseIntensity = 2.45;
    this.smoothedKeyLightIntensity = this.keyLightBaseIntensity;
    this.keyLight = new THREE.DirectionalLight(0xfff4e0, this.keyLightBaseIntensity);
    this.keyLight.position.set(0, 9.5, 6.8);
    this.keyLight.castShadow = false;
    this.keyLight.matrixAutoUpdate = false;
    this.keyLight.updateMatrix();
    this.keyLight.updateMatrixWorld(true);
    this.keyLight.matrixWorldAutoUpdate = false;
    this.scene.add(this.keyLight);

    // Subtle centered low rim light carving out fallboard crest & glass hand contours without side glare
    this.rimLight = new THREE.DirectionalLight(0xc8dcff, 0.45);
    this.rimLight.position.set(0, 3.2, -9.5);
    this.rimLight.matrixAutoUpdate = false;
    this.rimLight.updateMatrix();
    this.rimLight.updateMatrixWorld(true);
    this.rimLight.matrixWorldAutoUpdate = false;
    this.scene.add(this.rimLight);

    // 3D subsystems sharing exact musicTheory geometry constants
    const maxAnisotropy = Math.min(
      4,
      Math.max(1, this.renderer.capabilities.getMaxAnisotropy() || 4),
    );
    this.keyboard = new PianoKeyboard3D(maxAnisotropy);
    this.waterfall = new WaterfallNotes3D(maxAnisotropy);
    this.hands = new TranslucentHands3D(maxAnisotropy);
    this.scene.add(this.keyboard.group, this.waterfall.group, this.hands.group);

    // The first contact snapshot packs the hand badges using the solved chord lookup.
    this.waterfall.initTextures(this.renderer);
    this.hands.initTextures(this.renderer);
    this.renderer.compile(this.scene, this.camera);
    this.scenePrograms = this.renderer.info.programs?.slice() ?? [];
    this.warmupDeadline = performance.now() + 500;
    this.hands.group.traverse((node) => {
      if (node instanceof THREE.Group) node.addEventListener('childadded', this.onHandAdded);
    });

    // Bind resize observer
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if ((typeof document !== 'undefined' && document.hidden) || w < 64 || h < 64) {
          return;
        }
        this.handleResize(w, h);
      }
    });
    this.resizeObserver.observe(this.container);

    // Bind pointer interactions on full-viewport container so unpressed outer keys and empty-space orbit
    // remain fully interactive even when the dynamic WebGL canvas is cropped to the active region.
    const dom = this.renderer.domElement;
    const hitEl = this.container;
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
    this.boundWindowResize = () => {
      if (this.disposed || (typeof document !== 'undefined' && document.hidden)) return;
      const w = Math.floor(this.container.clientWidth);
      const h = Math.floor(this.container.clientHeight);
      if (w >= 64 && h >= 64) {
        this.handleResize(w, h);
      }
    };
    this.boundVisibilityChange = () => this.handleVisibilityChange();
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.invalidateStaticLayer(true);
      this.cancelScheduledFrame();
      this.setRenderActivity(false);
      this.resetJankWindow();
      this.scenePrograms.length = 0;
      this.releaseWarmingHands();
      reportClientEvent('webgl_context_lost', {
        songId: this.lastSongId,
        message: 'WebGL context lost',
        meta: { dpr: this.lastDpr, w: this.lastWidth, h: this.lastHeight },
      });
      this.callbacks.onContextLost?.();
    };
    this.boundContextRestored = () => {
      this.contextLost = false;
      this.cameraSettled = false;
      this.invalidateStaticLayer(true);
      this.syncCanvasViewport(this.lastWidth, this.lastHeight, this.lastDpr);
      this.forceNextFrame = true;
      this.lastFrameTime = performance.now();
      this.resetJankWindow();
      this.callbacks.onContextRestored?.();
      this.requestRender();
    };
    this.boundAuditFn = () => this.getAuditState();
    (window as unknown as Record<string, unknown>).__PIANOVIS_AUDIT__ = this.boundAuditFn;
    this.unregisterDiag = registerDiagSnapshotProvider('webgl', () => ({
      contextLost: this.contextLost,
      disposed: this.disposed,
      sleeping: this.rafId === null,
      hidden: typeof document !== 'undefined' ? document.hidden : false,
      avgFrameMs: Number(this.lastAvgFrameMs.toFixed(1)),
      dpr: this.lastDpr,
      w: this.lastWidth,
      h: this.lastHeight,
      partialActive: this.partialActive,
      subW: this.partialDebug.subW,
      subH: this.partialDebug.subH,
      programs: this.renderer.info.programs?.length ?? 0,
      textures: this.renderer.info.memory.textures,
      geometries: this.renderer.info.memory.geometries,
      calls: this.renderer.info.render.calls,
    }));

    hitEl.addEventListener('pointerdown', this.boundPointerDown);
    hitEl.addEventListener('pointermove', this.boundPointerMove);
    hitEl.addEventListener('pointerup', this.boundPointerUp);
    hitEl.addEventListener('pointercancel', this.boundPointerUp);
    hitEl.addEventListener('pointerleave', this.boundPointerLeave);
    hitEl.addEventListener('wheel', this.boundWheel, { passive: false });
    hitEl.addEventListener('dblclick', this.boundDoubleClick);
    hitEl.addEventListener('contextmenu', this.boundContextMenu);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);
    window.addEventListener('blur', this.boundWindowBlur);
    window.addEventListener('resize', this.boundWindowResize);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.boundVisibilityChange);
    }

    // Schedule initial demand-driven frame
    this.requestRender();
  }

  private setRenderActivity(active: boolean): void {
    if (this.lastRenderActive === active) return;
    this.lastRenderActive = active;
    broadcastRenderActivity(active);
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
      this.resetJankWindow();
      this.setRenderActivity(false);
      return;
    }
    const w = Math.floor(this.container.clientWidth);
    const h = Math.floor(this.container.clientHeight);
    if (
      w >= 64 &&
      h >= 64 &&
      (w !== this.lastWidth ||
        h !== this.lastHeight ||
        this.computeTargetDpr(w, h) !== this.lastDpr)
    ) {
      this.handleResize(w, h);
    }
    this.lastFrameTime = performance.now();
    this.resetJankWindow();
    this.requestRender();
  }

  public requestRender(): void {
    if (this.disposed || this.contextLost) return;
    this.needsRender = true;
    if (this.rafId !== null) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.resetJankWindow();
      this.setRenderActivity(false);
      return;
    }
    this.forceNextFrame = true;
    this.lastFrameTime = performance.now();
    this.resetJankWindow();
    this.setRenderActivity(true);
    this.rafId = requestAnimationFrame(this.boundTick);
  }

  private areHandsStillAnimating(settings: VisualizerSettings): boolean {
    if (this.warmingHands.length > 0) return true;
    const needsGroup = settings.showHands || settings.noteBadgeMode !== 'none';
    if (!needsGroup) return false;
    const handsInternal = this.hands as unknown as {
      leftRig?: {
        loaded?: boolean;
        lastSettled?: boolean;
        inputsChanged?: boolean;
      };
      rightRig?: {
        loaded?: boolean;
        lastSettled?: boolean;
        inputsChanged?: boolean;
      };
    };
    const leftRig = handsInternal.leftRig;
    if (leftRig && leftRig.loaded && (leftRig.inputsChanged || !leftRig.lastSettled)) {
      return true;
    }
    const rightRig = handsInternal.rightRig;
    if (rightRig && rightRig.loaded && (rightRig.inputsChanged || !rightRig.lastSettled)) {
      return true;
    }
    return false;
  }

  private readonly onHandAdded = ({ child }: { child: THREE.Object3D }): void => {
    // The GLB loader attaches the armature before installing the depth and
    // glass passes. Wait for that synchronous setup to finish before compiling.
    queueMicrotask(() => {
      if (this.disposed || !child.parent || !child.visible) return;
      const gl = this.renderer.getContext();
      if (gl.isContextLost()) return;
      const programs = this.renderer.info.programs;
      const previousCount = programs?.length ?? 0;
      this.renderer.compile(child, this.camera, this.scene);
      if (!programs || !gl.getExtension('KHR_parallel_shader_compile')) {
        this.requestRender();
        return;
      }
      this.handPrograms.push(...programs.slice(previousCount));
      if (!this.handPrograms.length) {
        this.requestRender();
        return;
      }
      if (!this.warmingHands.length && !this.scenePrograms.length) this.warmupDeadline = performance.now() + 500;
      child.visible = false;
      this.warmingHands.push(child);
      this.requestRender();
    });
  };

  // Poll in the existing render loop. Reading uniforms before parallel linking
  // finishes blocks the browser until the GPU can draw the entire scene.
  private programsReady(programs: THREE.WebGLProgram[]): boolean {
    const gl = this.renderer.getContext();
    const extension = gl.getExtension('KHR_parallel_shader_compile');
    if (!extension || gl.isContextLost() || performance.now() >= this.warmupDeadline) return true;
    for (const shader of programs) {
      if (!gl.getProgramParameter(shader.program, extension.COMPLETION_STATUS_KHR)) return false;
    }
    for (const shader of programs) shader.getUniforms();
    return true;
  }

  private releaseWarmingHands(): void {
    for (const hand of this.warmingHands) hand.visible = true;
    this.warmingHands.length = 0;
    this.handPrograms.length = 0;
  }

  private computeTargetDpr(width: number, height: number): number {
    const nativeDpr = Math.min(window.devicePixelRatio || 1, PianoSceneManager.MAX_DPR);
    const area = Math.max(1, width * height);
    const pixelBudgetDpr = Math.sqrt(PianoSceneManager.MAX_BACKING_PIXELS / area);
    return Math.max(1, Math.min(nativeDpr, pixelBudgetDpr));
  }

  private syncCanvasViewport(width: number, height: number, dpr: number): void {
    const pxW = Math.min(this.allocPxW, Math.max(1, Math.round(width * dpr)));
    const pxH = Math.min(this.allocPxH, Math.max(1, Math.round(height * dpr)));
    const cssW = pxW === this.allocPxW ? '100%' : `${((width * this.allocPxW) / pxW).toFixed(3)}px`;
    const cssH = pxH === this.allocPxH ? '100%' : `${((height * this.allocPxH) / pxH).toFixed(3)}px`;

    this.renderer.domElement.style.width = cssW;
    this.renderer.domElement.style.height = cssH;
    if (this.staticCanvas) {
      this.staticCanvas.style.width = cssW;
      this.staticCanvas.style.height = cssH;
    }

    // WebGL viewport origin is bottom-left; (0, allocPxH - pxH, pxW, pxH) maps 1:1 to top-left CSS region [0..width, 0..height].
    // Keep ScissorTest disabled permanently so ANGLE D3D11 preserves hardware fast-clear (clipping is guaranteed by viewport frustum + container overflow:hidden).
    this.renderer.setViewport(0, this.allocPxH - pxH, pxW, pxH);
    this.renderer.setScissorTest(false);
  }

  private handleResize(width: number, height: number): void {
    if (this.disposed || width < 64 || height < 64) return;
    const dpr = this.computeTargetDpr(width, height);
    if (
      !this.resizeSettling &&
      width === this.lastWidth &&
      height === this.lastHeight &&
      dpr === this.lastDpr
    ) {
      return;
    }

    // Immediately exit partial mode without touching the WebGL buffer so the old-ratio static snapshot never stretches.
    this.invalidateStaticLayer(true);

    this.lastWidth = width;
    this.lastHeight = height;
    this.lastDpr = dpr;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const canSnap =
      Boolean(this.latestSettings) &&
      this.cameraDragMode === 'none' &&
      !this.twoFingerGestureActive &&
      !(this.latestSettings!.mode !== 'sheet' && this.latestSettings!.cameraPreset === 'cinematic');
    if (canSnap && this.latestSettings) {
      this.updateCameraTargets(this.latestSettings);
      this.cameraTargetDirty = false;
      this.currentCamPos.copy(this.targetCamPos);
      this.currentLookAt.copy(this.targetLookAt);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
      this.cameraSettled = true;
    } else {
      this.cameraTargetDirty = true;
      this.cameraSettled = false;
    }

    const targetPxW = Math.max(1, Math.round(width * dpr));
    const targetPxH = Math.max(1, Math.round(height * dpr));
    if (targetPxW <= this.allocPxW && targetPxH <= this.allocPxH) {
      // Backing buffer fits: zero setSize calls, exact native pixel density and 1:1 aspect ratio on frame 1.
      this.syncCanvasViewport(width, height, dpr);
    } else {
      // Growing past the largest seen backing size: fill container while camera.aspect matches width/height
      // so geometry stays strictly 1:1 during drag, then grow the buffer once after drag settles.
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.setViewport(0, 0, this.allocPxW, this.allocPxH);
      this.renderer.setScissorTest(false);
    }

    this.resizeSettling = true;
    this.forceNextFrame = true;
    this.requestRender();

    if (this.resizeSettleTimer !== null) {
      window.clearTimeout(this.resizeSettleTimer);
    }
    this.resizeSettleTimer = window.setTimeout(() => {
      this.resizeSettleTimer = null;
      this.resizeSettling = false;
      if (this.disposed || (typeof document !== 'undefined' && document.hidden)) return;
      if (this.lastWidth < 64 || this.lastHeight < 64) return;

      const needPxW = Math.max(1, Math.round(this.lastWidth * this.lastDpr));
      const needPxH = Math.max(1, Math.round(this.lastHeight * this.lastDpr));
      if (needPxW > this.allocPxW || needPxH > this.allocPxH) {
        let nextAllocW = Math.max(this.allocPxW, needPxW);
        let nextAllocH = Math.max(this.allocPxH, needPxH);
        // Prevent extreme aspect flips from exceeding the backing pixel budget.
        if (nextAllocW * nextAllocH > PianoSceneManager.MAX_BACKING_PIXELS) {
          nextAllocW = needPxW;
          nextAllocH = needPxH;
        }
        this.allocPxW = nextAllocW;
        this.allocPxH = nextAllocH;
        this.renderer.setSize(this.allocPxW, this.allocPxH, false);
        this.partialDebug.resizes++;
        if (this.staticCanvas) {
          this.staticCanvas.width = this.allocPxW;
          this.staticCanvas.height = this.allocPxH;
        }
        this.deferPartialFrames = 1;
      }

      this.syncCanvasViewport(this.lastWidth, this.lastHeight, this.lastDpr);
      this.forceNextFrame = true;
      this.requestRender();
    }, 180);
  }

  private invalidateStaticLayer(exitPartial = false): void {
    this.staticSnapshotValid = false;
    this.staticCaptureKey = '';
    if (exitPartial && this.partialActive) {
      this.exitPartialDynamicMode();
    }
  }

  private exitPartialDynamicMode(): void {
    if (!this.partialActive) return;
    this.partialActive = false;
    this.partialDebug.active = false;
    this.partialDebug.pixelRatio = 1;

    if (this.staticCanvas) this.staticCanvas.style.display = 'none';
    this.hideGridOverlay();

    this.scene.background = this.savedBackground;
    this.renderer.setClearColor(this.savedBackground, 1);
    this.keyboard.setPartialDynamicMode(false);
    this.waterfall.setPartialDynamicMode(false, false);
  }

  private hideGridOverlay(): void {
    if (this.gridOverlayEl) this.gridOverlayEl.style.display = 'none';
    for (let i = 0; i < this.lastGridVisibleCount; i++) {
      this.gridLineEls[i].style.display = 'none';
    }
    this.lastGridVisibleCount = 0;
    if (this.damperLineEl && this.lastDamperLineVisible) {
      this.damperLineEl.style.display = 'none';
      this.lastDamperLineVisible = false;
    }
  }

  private captureStaticLayer(settings: VisualizerSettings): boolean {
    if (!this.staticCanvas || !this.staticCtx || this.lastWidth <= 0 || this.lastHeight <= 0) {
      return false;
    }
    const pxW = Math.min(this.allocPxW, Math.max(1, Math.round(this.lastWidth * this.lastDpr)));
    const pxH = Math.min(this.allocPxH, Math.max(1, Math.round(this.lastHeight * this.lastDpr)));
    if (this.staticCanvas.width !== this.allocPxW || this.staticCanvas.height !== this.allocPxH) {
      this.staticCanvas.width = this.allocPxW;
      this.staticCanvas.height = this.allocPxH;
    }

    // WebGL buffer is monotonic in physical pixels — zero setSize() or staticCanvas reallocation needed for static capture.
    const wasPartial = this.partialActive;
    if (wasPartial) {
      this.keyboard.setPartialDynamicMode(false);
      this.waterfall.setPartialDynamicMode(false, false);
    }

    const prevBg = this.scene.background;
    const prevHandsVisible = this.hands.group.visible;
    const wf = this.waterfall as unknown as {
      gridMesh?: THREE.Object3D;
      barMesh?: THREE.Object3D;
      badgeMesh?: THREE.Object3D;
      sparkMesh?: THREE.Object3D;
    };
    const prevGrid = wf.gridMesh?.visible ?? false;
    const prevBar = wf.barMesh?.visible ?? false;
    const prevBadge = wf.badgeMesh?.visible ?? false;
    const prevSpark = wf.sparkMesh?.visible ?? false;
    const prevKeyLight = this.keyLight.intensity;

    this.scene.background = this.savedBackground;
    this.renderer.setClearColor(this.savedBackground, 1);
    this.keyLight.intensity = this.keyLightBaseIntensity;
    this.hands.group.visible = false;
    if (wf.gridMesh) wf.gridMesh.visible = false;
    if (wf.barMesh) wf.barMesh.visible = false;
    if (wf.badgeMesh) wf.badgeMesh.visible = false;
    if (wf.sparkMesh) wf.sparkMesh.visible = false;
    this.keyboard.prepareStaticCapture();

    if (this.renderer.capabilities.isWebGL2) {
      const msaaSamples = Math.min(4, this.renderer.capabilities.maxSamples || 4);
      const rt = new THREE.WebGLRenderTarget(pxW, pxH, {
        samples: msaaSamples,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        stencilBuffer: false,
      });
      rt.texture.colorSpace = THREE.SRGBColorSpace;
      // Force RGBA8 on both the multisampled renderbuffer and resolved texture so glBlitFramebuffer formats match.
      rt.texture.internalFormat = 'RGBA8';
      // Match default framebuffer ACESFilmic tone mapping and sRGB output without extra shader variants.
      (rt as THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget = true;

      try {
        this.renderer.setRenderTarget(rt);
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);

        if (!this.staticBlitScene || !this.staticBlitCamera || !this.staticBlitMaterial) {
          this.staticBlitScene = new THREE.Scene();
          this.staticBlitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
          this.staticBlitMaterial = new THREE.ShaderMaterial({
            uniforms: { uMap: { value: null } },
            vertexShader: /* glsl */ `
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
              }
            `,
            fragmentShader: /* glsl */ `
              /* colorspace-passthrough: srgb */
              uniform sampler2D uMap;
              varying vec2 vUv;
              void main() {
                gl_FragColor = texture2D(uMap, vUv);
              }
            `,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.NoBlending,
          });
          this.staticBlitMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            this.staticBlitMaterial,
          );
          this.staticBlitMesh.frustumCulled = false;
          this.staticBlitScene.add(this.staticBlitMesh);
        }

        this.staticBlitMaterial.uniforms.uMap.value = rt.texture;
        this.renderer.setViewport(0, this.allocPxH - pxH, pxW, pxH);
        this.renderer.setScissorTest(false);
        this.renderer.render(this.staticBlitScene, this.staticBlitCamera);
        this.staticBlitMaterial.uniforms.uMap.value = null;
        this.staticCtx.drawImage(this.renderer.domElement, 0, 0, pxW, pxH, 0, 0, pxW, pxH);
      } finally {
        this.renderer.setRenderTarget(null);
        rt.dispose();
      }
    } else {
      this.renderer.render(this.scene, this.camera);
      this.staticCtx.drawImage(this.renderer.domElement, 0, 0, pxW, pxH, 0, 0, pxW, pxH);
    }

    this.keyboard.restoreAfterStaticCapture();
    if (wasPartial) {
      this.keyboard.setPartialDynamicMode(true);
      this.waterfall.setPartialDynamicMode(true, true);
    }
    this.hands.group.visible = prevHandsVisible;
    if (wf.gridMesh) wf.gridMesh.visible = prevGrid;
    if (wf.barMesh) wf.barMesh.visible = prevBar;
    if (wf.badgeMesh) wf.badgeMesh.visible = prevBadge;
    if (wf.sparkMesh) wf.sparkMesh.visible = prevSpark;
    this.keyLight.intensity = prevKeyLight;
    this.scene.background = prevBg;

    this.staticSnapshotValid = true;
    this.staticCaptureKey = `${this.currentTheme}|${settings.mode}|${settings.keyLabelMode}|${settings.showPedal ? 1 : 0}|${this.lastWidth}x${this.lastHeight}@${this.lastDpr.toFixed(3)}|${this.camera.position.x.toFixed(3)},${this.camera.position.y.toFixed(3)},${this.camera.position.z.toFixed(3)}`;
    this.partialDebug.captures++;
    return true;
  }

  private updatePartialDynamicFrame(settings: VisualizerSettings): void {
    if (!this.staticCanvas || !this.staticCtx) {
      if (this.partialActive) {
        this.exitPartialDynamicMode();
      }
      return;
    }
    const wfInfo = this.waterfall.getPartialDynamicInfo();
    const wfSettled =
      settings.mode === 'sheet' ? !wfInfo.visible : wfInfo.visibilityAlpha >= 0.995;

    // While resizing, handleResize already exited partial mode so wait until drag settles before recapturing.
    if (this.resizeSettling) {
      return;
    }

    const userOrbited =
      Math.abs(this.currentUserYawDelta) > 0.005 ||
      Math.abs(this.currentUserPitchDelta) > 0.005 ||
      Math.abs(this.targetUserYawDelta) > 0.005 ||
      Math.abs(this.targetUserPitchDelta) > 0.005;

    const canPartial =
      !this.disposed &&
      !this.contextLost &&
      this.cameraSettled &&
      this.cameraDragMode === 'none' &&
      !this.twoFingerGestureActive &&
      !userOrbited &&
      !(settings.mode !== 'sheet' && settings.cameraPreset === 'cinematic') &&
      this.lastWidth >= 256 &&
      this.lastHeight >= 160 &&
      wfSettled &&
      this.warmingHands.length === 0;

    if (!canPartial) {
      if (this.partialActive) {
        this.exitPartialDynamicMode();
      }
      return;
    }
    if (this.deferPartialFrames > 0) {
      this.deferPartialFrames--;
      return;
    }
    if (!this.partialActive && performance.now() < this.partialReenterCooldownUntil) {
      return;
    }

    const desiredKey = `${this.currentTheme}|${settings.mode}|${settings.keyLabelMode}|${settings.showPedal ? 1 : 0}|${this.lastWidth}x${this.lastHeight}@${this.lastDpr.toFixed(3)}|${this.camera.position.x.toFixed(3)},${this.camera.position.y.toFixed(3)},${this.camera.position.z.toFixed(3)}`;
    if (!this.staticSnapshotValid || this.staticCaptureKey !== desiredKey) {
      if (!this.captureStaticLayer(settings)) return;
    }

    const fullW = this.lastWidth;
    const fullH = this.lastHeight;
    let worldMinX = Infinity;
    let worldMaxX = -Infinity;

    // 1. Both articulated translucent hands (when shown or floating badges are active)
    const needsHands = settings.showHands || settings.noteBadgeMode !== 'none';
    if (needsHands) {
      const rigs = [this.hands.leftRig, this.hands.rightRig];
      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        if (!rig || !rig.root?.visible) continue;
        if (settings.showHands && rig.loaded && rig.palmGroup.visible) {
          const px = rig.palmGroup.position.x;
          if (px - 1.45 < worldMinX) worldMinX = px - 1.45;
          if (px + 1.45 > worldMaxX) worldMaxX = px + 1.45;
        } else {
          for (let f = 0; f < 5; f++) {
            if (rig.badgeVisible[f] && rig.badgeOpacity[f] > 0.015) {
              const bx = rig.badgeX[f];
              if (bx - 0.5 < worldMinX) worldMinX = bx - 0.5;
              if (bx + 0.5 > worldMaxX) worldMaxX = bx + 0.5;
            }
          }
        }
      }
    }

    // 2. Waterfall active notes/badges/sparks
    if (wfInfo.visible && wfInfo.maxX >= wfInfo.minX && wfInfo.maxDist > 0) {
      if (wfInfo.minX < worldMinX) worldMinX = wfInfo.minX;
      if (wfInfo.maxX > worldMaxX) worldMaxX = wfInfo.maxX;
    }

    // 3. Enter partial mode with zero WebGL buffer resize or CSS transform shifting.
    if (!this.partialActive) {
      this.partialActive = true;
      this.keyboard.setPartialDynamicMode(true);
      this.waterfall.setPartialDynamicMode(true, true);
      if (this.staticCanvas) this.staticCanvas.style.display = 'block';
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
    }
    if (this.gridOverlayEl && this.gridOverlayEl.style.display !== 'block') {
      this.gridOverlayEl.style.display = 'block';
    }
    // Keep steady key light in partial mode so dynamic pressed keys match static resting keys seamlessly.
    this.keyLight.intensity = this.keyLightBaseIntensity;

    const kbBounds = this.keyboard.syncPartialDynamicBuffers(worldMinX, worldMaxX);
    this.drawPartialOverlayDom(wfInfo, kbBounds.damperActive);

    this.partialDebug.active = true;
    this.partialDebug.fullW = fullW;
    this.partialDebug.fullH = fullH;
    this.partialDebug.subX = 0;
    this.partialDebug.subY = 0;
    this.partialDebug.subW = fullW;
    this.partialDebug.subH = fullH;
    this.partialDebug.pixelRatio = 1;
  }

  private drawPartialOverlayDom(
    wfInfo: ReturnType<WaterfallNotes3D['getPartialDynamicInfo']>,
    damperActive: boolean,
  ): void {
    const host = this.gridOverlayEl;
    if (!host) return;

    const fullW = this.lastWidth;
    const fullH = this.lastHeight;
    const halfW = (KEYBOARD_TOTAL_WIDTH + 0.3) * 0.5;
    const vA = this.tmpProjVec;
    const vB = this.tmpProjVecB;
    let used = 0;

    if (wfInfo.visible && wfInfo.gridLineCount > 0) {
      const isLight = wfInfo.theme === 'light';
      const beatCol = isLight ? 'rgba(181,196,216,0.65)' : 'rgba(104,120,148,0.22)';
      const measCol = isLight ? 'rgba(128,148,176,0.62)' : 'rgba(254,243,199,0.40)';
      const mat = wfInfo.runwayMatrixWorld;

      const themeChanged = this.lastGridTheme !== wfInfo.theme;
      this.lastGridTheme = wfInfo.theme;

      for (let i = 0; i < wfInfo.gridLineCount; i++) {
        const z = -wfInfo.gridLineDists[i];
        const isMeas = wfInfo.gridLineIsMeasure[i] !== 0;
        const yOff = isMeas ? 0.004 : 0.002;
        vA.set(-halfW, yOff, z).applyMatrix4(mat).project(this.camera);
        vB.set(halfW, yOff, z).applyMatrix4(mat).project(this.camera);
        const y0 = (-vA.y * 0.5 + 0.5) * fullH;
        if (y0 < -4 || y0 > fullH + 4) continue;
        const x0 = Math.max(0, (vA.x * 0.5 + 0.5) * fullW);
        const x1 = Math.min(fullW, (vB.x * 0.5 + 0.5) * fullW);
        const w = Math.max(0, x1 - x0);
        if (w < 1) continue;

        let el = this.gridLineEls[used];
        if (!el) {
          el = document.createElement('div');
          el.style.cssText =
            'position:absolute;top:0;left:0;width:1px;height:1px;transform-origin:0 0;will-change:transform;pointer-events:none;';
          host.appendChild(el);
          this.gridLineEls.push(el);
          this.gridLineIsMeas.push(!isMeas);
        }
        if (themeChanged || this.gridLineIsMeas[used] !== isMeas) {
          this.gridLineIsMeas[used] = isMeas;
          el.style.height = isMeas ? '1.5px' : '1px';
          el.style.background = isMeas ? measCol : beatCol;
        }
        el.style.display = 'block';
        // Pure compositor transform (scaleX + translate3d) — zero Blink Layout per frame!
        el.style.transform = `translate3d(${x0.toFixed(1)}px,${y0.toFixed(2)}px,0) scaleX(${w.toFixed(1)})`;
        used++;
      }
    }

    for (let i = used; i < this.lastGridVisibleCount; i++) {
      this.gridLineEls[i].style.display = 'none';
    }
    this.lastGridVisibleCount = used;

    if (damperActive) {
      const lift = this.keyboard.getDamperLift();
      const y = WHITE_KEY_TOP_Y + 0.058 + lift * 0.045;
      const z = KEY_BACK_Z + 0.002;
      const dHalfW = KEYBOARD_TOTAL_WIDTH * 0.5 + 0.02;
      vA.set(-dHalfW, y, z).project(this.camera);
      vB.set(dHalfW, y, z).project(this.camera);
      const x0 = Math.max(0, (vA.x * 0.5 + 0.5) * fullW);
      const x1 = Math.min(fullW, (vB.x * 0.5 + 0.5) * fullW);
      const y0 = (-vA.y * 0.5 + 0.5) * fullH;
      const w = Math.max(0, x1 - x0);
      if (!this.damperLineEl) {
        this.damperLineEl = document.createElement('div');
        this.damperLineEl.style.cssText =
          'position:absolute;top:0;left:0;width:1px;height:1.5px;transform-origin:0 0;background:#fde68a;pointer-events:none;will-change:transform,opacity;';
        host.appendChild(this.damperLineEl);
      }
      this.damperLineEl.style.display = 'block';
      this.damperLineEl.style.opacity = Math.min(0.85, lift * 0.85).toFixed(3);
      this.damperLineEl.style.transform = `translate3d(${x0.toFixed(1)}px,${y0.toFixed(2)}px,0) scaleX(${w.toFixed(1)})`;
      this.lastDamperLineVisible = true;
    } else if (this.damperLineEl && this.lastDamperLineVisible) {
      this.damperLineEl.style.display = 'none';
      this.lastDamperLineVisible = false;
    }
  }

  private hitTestPointer(e: MouseEvent | PointerEvent): { midi: number; velocity: number } | null {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    return this.keyboard.hitTestRay(this.raycaster.ray.origin, this.raycaster.ray.direction);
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
    this.invalidateStaticLayer(true);
    this.partialReenterCooldownUntil = performance.now() + 350;
    this.cameraTargetDirty = true;
    this.cameraSettled = false;
    this.notifyCameraAdjusted();
    this.requestRender();
  }

  public resetUserCamera(): void {
    this.invalidateStaticLayer(true);
    this.partialReenterCooldownUntil = performance.now() + 350;
    this.targetUserZoom = 1.0;
    this.targetUserPanX = 0;
    this.targetUserPanZ = 0;
    this.targetUserPitchDelta = 0;
    // Normalize current yaw to shortest arc so double-click reset never unwinds multiple turns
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

  public setTheme(theme: 'dark' | 'light'): void {
    if (theme === this.currentTheme) return;
    this.currentTheme = theme;

    // Exit partial mode first so scene.background is restored before updating color.
    this.invalidateStaticLayer(true);
    const bg = this.savedBackground;
    this.scene.background = bg;

    if (theme === 'light') {
      bg.setHex(0xe6eaf2);
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xdbe2ec);
      this.hemiLight.intensity = 1.56;
      this.keyLight.color.setHex(0xfff9ee);
      this.keyLightBaseIntensity = 2.25;
      this.smoothedKeyLightIntensity = this.keyLightBaseIntensity;
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.lastFlushedKeyLightIntensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0xe0edff);
      this.rimLight.intensity = 0.38;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      bg.setHex(0x090c14);
      this.hemiLight.color.setHex(0xeef5ff);
      this.hemiLight.groundColor.setHex(0x7a7f90);
      this.hemiLight.intensity = 1.62;
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLightBaseIntensity = 2.45;
      this.smoothedKeyLightIntensity = this.keyLightBaseIntensity;
      this.keyLight.intensity = this.keyLightBaseIntensity;
      this.lastFlushedKeyLightIntensity = this.keyLightBaseIntensity;
      this.rimLight.color.setHex(0xc8dcff);
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.22;
    }

    this.keyboard.setTheme(theme);
    this.waterfall.setTheme(theme);
    this.forceNextFrame = true;
    this.requestRender();
  }

  private getCurrentBaseYaw(): number {
    const ox = this.baseCamPos.x - this.baseLookAt.x;
    const oz = this.baseCamPos.z - this.baseLookAt.z;
    return Math.atan2(ox, oz);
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
    const panScale = 0.009 * this.targetUserZoom;
    const yaw = this.getCurrentBaseYaw() + this.targetUserYawDelta;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Camera-relative horizontal plane pan (XZ):
    // right = (cosY, 0, -sinY), forward = (-sinY, 0, -cosY)
    // Dragging right shifts lookAt along -right; dragging down shifts lookAt along +forward
    const deltaX = (-dx * cosY - dy * sinY) * panScale;
    const deltaZ = (dx * sinY - dy * cosY) * panScale;
    this.targetUserPanX = clamp(
      this.targetUserPanX + deltaX,
      -USER_PAN_X_LIMIT,
      USER_PAN_X_LIMIT,
    );
    this.targetUserPanZ = clamp(
      this.targetUserPanZ + deltaZ,
      -USER_PAN_Z_LIMIT,
      USER_PAN_Z_LIMIT,
    );
  }

  private cancelActiveInteractions(): void {
    this.touchPoints.clear();
    this.twoFingerGestureActive = false;
    this.lastPinchDist = 0;
    this.cameraDragMode = 'none';
    this.cameraDragPointerId = null;
    this.container.style.cursor = 'pointer';
    this.activePointers.forEach((midi) => {
      this.callbacks.onUserNoteOff?.(midi);
    });
    this.activePointers.clear();
    this.requestRender();
  }

  private initPinchFromTouchPoints(): void {
    const iter = this.touchPoints.values();
    const a = iter.next().value;
    const b = iter.next().value;
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    this.lastPinchDist = Math.max(1, Math.hypot(dx, dy));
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
    if (this.hitTestPointer(e)) return;
    this.resetUserCamera();
  }

  private handlePointerDown(e: PointerEvent): void {
    // Track touch points for 2-finger pan + pinch zoom (replaces right-drag on touchscreens)
    if (e.pointerType === 'touch') {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size >= 2) {
        // Cancel any single-finger note or single-finger orbit cleanly
        this.activePointers.forEach((midi) => {
          this.callbacks.onUserNoteOff?.(midi);
        });
        this.activePointers.clear();
        this.cameraDragMode = 'none';
        this.cameraDragPointerId = null;
        this.container.style.cursor = 'pointer';
        this.twoFingerGestureActive = true;
        if (this.touchPoints.size === 2) {
          this.initPinchFromTouchPoints();
        }
        try {
          this.container.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        return;
      }
      // After a 2-finger gesture begins, wait until all fingers lift before starting a new 1-finger gesture
      if (this.twoFingerGestureActive) {
        return;
      }
    }

    // Right-drag, middle-drag, or Shift + Left-drag anywhere on canvas pans the camera
    if (
      e.pointerType !== 'touch' &&
      (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey))
    ) {
      e.preventDefault();
      this.cameraDragMode = 'pan';
      this.cameraDragPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.container.style.cursor = 'grabbing';
      try {
        this.container.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (e.button !== 0 && e.pointerType !== 'touch') return;

    // Left-click / single touch on piano keys keeps playing notes & glissando normally
    const hit = this.hitTestPointer(e);
    if (hit) {
      try {
        this.container.setPointerCapture(e.pointerId);
      } catch {
        // ignore if capture unsupported
      }
      this.activePointers.set(e.pointerId, hit.midi);
      this.callbacks.onUserNoteOn?.(hit.midi, hit.velocity);
      this.requestRender();
      return;
    }

    // Left-drag / single-finger touch drag on empty stage area orbits 360 deg (yaw + pitch)
    this.cameraDragMode = 'orbit';
    this.cameraDragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.container.style.cursor = 'grabbing';
    try {
      this.container.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    this.requestRender();
  }

  private handlePointerMove(e: PointerEvent): void {
    // Two-finger touch pan + pinch zoom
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
      // Lifting one finger from a 2-finger gesture should not suddenly jump-orbit with the remaining finger
      if (this.twoFingerGestureActive) {
        return;
      }
    }

    // Active camera drag (empty-space orbit or right/middle/Shift+left pan)
    if (this.cameraDragMode !== 'none' && e.pointerId === this.cameraDragPointerId) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      if (dx !== 0 || dy !== 0) {
        if (this.cameraDragMode === 'pan') {
          this.applyPanDelta(dx, dy);
        } else {
          // Unbounded 360-degree horizontal orbit + clamped vertical pitch
          this.targetUserYawDelta -= dx * 0.0045;
          this.targetUserPitchDelta = this.clampPitchDelta(
            this.targetUserPitchDelta + dy * 0.0034,
          );
        }
        this.markCameraAdjustedDirty();
      }
      return;
    }

    // Active note glissando drag
    const prevMidi = this.activePointers.get(e.pointerId);
    if (prevMidi === undefined) return;
    const hit = this.hitTestPointer(e);
    if (!hit) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prevMidi);
      this.requestRender();
      return;
    }
    if (hit.midi !== prevMidi) {
      this.callbacks.onUserNoteOff?.(prevMidi);
      this.activePointers.set(e.pointerId, hit.midi);
      this.callbacks.onUserNoteOn?.(hit.midi, hit.velocity);
      this.requestRender();
    }
  }

  private handlePointerLeave(e: PointerEvent): void {
    // Do not cancel captured or active camera drags / multi-touch gestures when
    // the cursor crosses an overlay element or the canvas boundary.
    if (this.cameraDragPointerId === e.pointerId) return;
    if (e.pointerType === 'touch' && this.touchPoints.has(e.pointerId)) return;
    try {
      if (this.container.hasPointerCapture(e.pointerId)) return;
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
      this.container.style.cursor = 'pointer';
    }

    const prevMidi = this.activePointers.get(e.pointerId);
    if (prevMidi !== undefined) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prevMidi);
      this.requestRender();
    }
    try {
      if (this.container.hasPointerCapture(e.pointerId)) {
        this.container.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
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

    const lowAngleBlend = clamp((0.15 - newPitch) / 0.29, 0, 1);
    const lx = this.baseLookAt.x + this.currentUserPanX;
    const ly = this.baseLookAt.y - lowAngleBlend * 3.1;
    const lz = this.baseLookAt.z + this.currentUserPanZ;
    const cosP = Math.cos(newPitch);

    this.targetLookAt.set(lx, ly, lz);
    this.targetCamPos.set(
      lx + Math.sin(newYaw) * cosP * newR,
      Math.max(CAMERA_MIN_Y, ly + Math.sin(newPitch) * newR),
      lz + Math.cos(newYaw) * cosP * newR,
    );
  }

  private updateCameraTargets(settings: VisualizerSettings): void {
    const aspect = Math.max(0.5, this.camera.aspect);
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    // Tighter full-width framing: A0/C8 sit cleanly near viewport edges with minimal margins
    const paddedSpan = Math.min(
      KEYBOARD_TOTAL_WIDTH + 0.22,
      Math.max(4.6, this.songSpanWidth + 1.4),
    );
    const halfSpan = paddedSpan / 2;

    const fillRatio = settings.mode === 'sheet' ? 0.94 : 0.96;
    const baseDist = Math.max(
      4.4,
      Math.min(18.5, halfSpan / Math.max(0.28, Math.tan(hFovRad / 2) * fillRatio)),
    );

    const cx = this.songCenterX;
    // Widescreen vertical framing: gently pull lookAt toward the waterfall runway on wide displays
    // so hand cuffs sit compactly above the 3-pedal lyre while expanding upper waterfall height.
    const wideFactor = clamp((aspect - 1.35) / 0.45, 0, 1);

    if (settings.mode === 'sheet') {
      // Compact, crisp full-width overhead framing centered on keyboard + translucent hands
      const d = baseDist * 0.92;
      this.baseCamPos.set(cx, 1.25 + d * 0.78, KEY_FRONT_Z + 0.32 + d * 0.44);
      this.baseLookAt.set(cx, WHITE_KEY_TOP_Y + 0.06, -0.06);
    } else if (settings.cameraPreset === 'performer') {
      // Authentic seated-pianist perspective (~46–50°), full edge-to-edge width + taller waterfall
      const d = baseDist * 1.01;
      const shiftZ = 0.088 * wideFactor * baseDist;
      this.baseCamPos.set(cx, 1.45 + d * 0.72, KEY_FRONT_Z + 0.5 + d * 0.5);
      this.baseLookAt.set(cx, WHITE_KEY_TOP_Y + 0.06, -0.95 - shiftZ);
    } else if (settings.cameraPreset === 'cinematic') {
      // Concert-hall elevated side angle with gentle living drift (~36–40°) + taller waterfall
      const driftX = Math.sin(this.elapsedTime * 0.18) * 1.15;
      const driftY = Math.cos(this.elapsedTime * 0.14) * 0.16;
      const d = baseDist * 1.02;
      const shiftZ = 0.115 * wideFactor * baseDist;
      this.baseCamPos.set(
        cx - 2.1 + driftX,
        1.35 + d * 0.58 + driftY,
        KEY_FRONT_Z + 0.6 + d * 0.64,
      );
      this.baseLookAt.set(cx + 0.1, WHITE_KEY_TOP_Y + 0.16, -1.25 - shiftZ);
    } else {
      // 'classic': ergonomic high-overhead standard teaching angle (~58°), A0–C8 edge-to-edge
      const d = baseDist * 0.875;
      this.baseCamPos.set(cx, 1.55 + d * 0.92, KEY_FRONT_Z + 0.25 + d * 0.42);
      this.baseLookAt.set(cx, WHITE_KEY_TOP_Y + 0.08, -1.55);
    }

    // On portrait/narrow viewports, eliminate excessive empty margin below the hand cuffs
    // via a closed-form pure-Z shift (keeps pitch angle identical; widescreens untouched).
    if (settings.mode !== 'sheet') {
      const fx = this.baseLookAt.x - this.baseCamPos.x;
      const fy = this.baseLookAt.y - this.baseCamPos.y;
      const fz = this.baseLookAt.z - this.baseCamPos.z;
      const fLen = Math.max(1e-6, Math.hypot(fx, fy, fz));
      const Fx = fx / fLen;
      const Fy = fy / fLen;
      const Fz = fz / fLen;

      // R = normalize(F x (0, 1, 0)) = normalize((-Fz, 0, Fx))
      const rLen = Math.max(1e-6, Math.hypot(Fz, Fx));
      const Rx = -Fz / rLen;
      const Rz = Fx / rLen;

      // U = R x F (with Ry = 0)
      const Ux = -Rz * Fy;
      const Uy = Rz * Fx - Rx * Fz;
      const Uz = Rx * Fy;

      const vx = cx - this.baseCamPos.x;
      const vy = WHITE_KEY_TOP_Y + 0.32 - this.baseCamPos.y;
      const vz = KEY_FRONT_Z + 1.55 - this.baseCamPos.z;
      const depth = vx * Fx + vy * Fy + vz * Fz;
      if (depth > 1e-3) {
        const upProj = vx * Ux + vy * Uy + vz * Uz;
        const tanHalfV = Math.tan(vFovRad / 2);
        const currentNdcY = upProj / (depth * tanHalfV);
        const targetNdcY = -0.84;
        if (currentNdcY > targetNdcY) {
          const denom = Uz - targetNdcY * tanHalfV * Fz;
          if (Math.abs(denom) > 1e-4) {
            const shiftZ = clamp(
              (targetNdcY * tanHalfV * depth - upProj) / denom,
              0,
              6.5,
            );
            this.baseCamPos.z -= shiftZ;
            this.baseLookAt.z -= shiftZ;
          }
        }
      }
    }

    this.applyUserCameraOffsets();
  }

  public updateState(
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
    manualActiveNotes: number[],
    snapshotRef?: { current: PlaybackSnapshot },
  ): void {
    this.latestSnapshot = snapshot;
    this.snapshotRef = snapshotRef ?? null;
    this.latestSong = song;
    this.latestSettings = settings;
    this.latestManualNotes = manualActiveNotes;

    if (
      settings.mode !== this.lastMode ||
      settings.cameraPreset !== this.lastCameraPreset
    ) {
      const presetChanged =
        this.lastCameraPreset !== '' && settings.cameraPreset !== this.lastCameraPreset;
      this.lastMode = settings.mode;
      this.lastCameraPreset = settings.cameraPreset;
      if (presetChanged) {
        this.resetUserCamera();
      } else {
        this.cameraTargetDirty = true;
        this.cameraSettled = false;
      }
    }

    if (song.id !== this.lastSongId) {
      this.lastSongId = song.id;
      const bounds = getSongMidiBounds(song.notes);
      this.songCenterX = bounds.centerX;
      this.songSpanWidth = bounds.width;
      this.keyLight.position.x = 0;
      this.keyLight.updateMatrix();
      this.keyLight.updateMatrixWorld(true);
      this.cameraTargetDirty = true;
      this.cameraSettled = false;

      // Snap immediately on first load so there's no dizzy initial fly-in
      if (!this.cameraInitialized) {
        this.updateCameraTargets(settings);
        this.cameraTargetDirty = false;
        this.cameraSettled = true;
        this.currentCamPos.copy(this.targetCamPos);
        this.currentLookAt.copy(this.targetLookAt);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        this.cameraInitialized = true;
      }
    }

    this.requestRender();
  }

  private resetJankWindow(): void {
    this.jankWindowStartMs = 0;
    this.jankFrameCount = 0;
    this.jankFrameSumMs = 0;
    this.jankMaxFrameMs = 0;
  }

  private tick(now: number): void {
    this.rafId = null;
    if (this.disposed) {
      this.setRenderActivity(false);
      return;
    }
    if (this.contextLost || (typeof document !== 'undefined' && document.hidden)) {
      this.resetJankWindow();
      this.setRenderActivity(false);
      return;
    }

    if (this.scenePrograms.length) {
      if (!this.programsReady(this.scenePrograms)) {
        this.rafId = requestAnimationFrame(this.boundTick);
        return;
      }
      this.scenePrograms.length = 0;
    }
    if (!this.forceNextFrame && !shouldRenderFrame(now)) {
      this.rafId = requestAnimationFrame(this.boundTick);
      return;
    }
    this.forceNextFrame = false;

    if (this.warmingHands.length && this.programsReady(this.handPrograms)) this.releaseWarmingHands();

    const rawFrameMs = now - this.lastFrameTime;
    const dt = Math.min(0.05, Math.max(0.001, rawFrameMs / 1000));
    this.lastFrameTime = now;
    this.needsRender = false;

    const playback = this.snapshotRef?.current ?? this.latestSnapshot;
    const isPlaying = Boolean(playback?.isPlaying);
    if (isPlaying) {
      this.elapsedTime += dt;
      if (rawFrameMs > 0 && rawFrameMs < 2000) {
        if (this.jankWindowStartMs === 0) {
          this.jankWindowStartMs = now;
        }
        this.jankFrameCount++;
        this.jankFrameSumMs += rawFrameMs;
        if (rawFrameMs > this.jankMaxFrameMs) {
          this.jankMaxFrameMs = rawFrameMs;
        }
        const elapsedMs = now - this.jankWindowStartMs;
        if (elapsedMs >= 2000 && this.jankFrameCount >= 6) {
          const avgMs = this.jankFrameSumMs / this.jankFrameCount;
          this.lastAvgFrameMs = avgMs;
          if (avgMs > 120) {
            reportClientEvent('render_jank', {
              songId: this.lastSongId,
              message: 'sustained_slow_frames',
              meta: {
                avgMs: Math.round(avgMs),
                maxMs: Math.round(this.jankMaxFrameMs),
                frames: this.jankFrameCount,
                dpr: this.lastDpr,
              },
            });
          }
          this.resetJankWindow();
        }
      } else {
        this.resetJankWindow();
      }
    } else if (this.jankFrameCount > 0) {
      this.resetJankWindow();
    }

    let keepAlive = isPlaying || this.warmingHands.length > 0;
    if (playback && this.latestSong && this.latestSettings) {
      const song = this.latestSong;
      const settings = this.latestSettings;

      const snap = this.hands.contactSnapshot(playback, song, settings);

      // Resolve physical two-hand notes once per frame and share across keyboard, waterfall & hands
      resolvePhysicalTwoHandNotes(
        snap.activeNotes,
        this.resolvedTwoHand.left,
        this.resolvedTwoHand.right,
      );

      // 1. Update keyboard (key presses, glows, labels, ripples)
      const keyboardAnimating = this.keyboard.update(
        dt,
        snap.activeNotes,
        this.latestManualNotes,
        snap.pedalActive,
        settings,
        this.resolvedTwoHand,
      );

      // 2. Update articulated translucent hands (after keyboard so key dip syncs 1:1)
      this.hands.update(dt, snap, settings, this.keyboard, song.keySignature, this.resolvedTwoHand);

      // 3. Smart smooth camera framing lerp + damped user offsets (skip when settled)
      const userRate = 1 - Math.exp(-dt / 0.09);
      let userMoving = false;
      if (Math.abs(this.targetUserZoom - this.currentUserZoom) > 5e-4) {
        this.currentUserZoom += (this.targetUserZoom - this.currentUserZoom) * userRate;
        userMoving = true;
      } else if (this.currentUserZoom !== this.targetUserZoom) {
        this.currentUserZoom = this.targetUserZoom;
        userMoving = true;
      }
      if (Math.abs(this.targetUserPanX - this.currentUserPanX) > 5e-4) {
        this.currentUserPanX += (this.targetUserPanX - this.currentUserPanX) * userRate;
        userMoving = true;
      } else if (this.currentUserPanX !== this.targetUserPanX) {
        this.currentUserPanX = this.targetUserPanX;
        userMoving = true;
      }
      if (Math.abs(this.targetUserPanZ - this.currentUserPanZ) > 5e-4) {
        this.currentUserPanZ += (this.targetUserPanZ - this.currentUserPanZ) * userRate;
        userMoving = true;
      } else if (this.currentUserPanZ !== this.targetUserPanZ) {
        this.currentUserPanZ = this.targetUserPanZ;
        userMoving = true;
      }
      if (Math.abs(this.targetUserPitchDelta - this.currentUserPitchDelta) > 5e-4) {
        this.currentUserPitchDelta +=
          (this.targetUserPitchDelta - this.currentUserPitchDelta) * userRate;
        userMoving = true;
      } else if (this.currentUserPitchDelta !== this.targetUserPitchDelta) {
        this.currentUserPitchDelta = this.targetUserPitchDelta;
        userMoving = true;
      }
      if (Math.abs(this.targetUserYawDelta - this.currentUserYawDelta) > 5e-4) {
        this.currentUserYawDelta +=
          (this.targetUserYawDelta - this.currentUserYawDelta) * userRate;
        userMoving = true;
      } else if (this.currentUserYawDelta !== this.targetUserYawDelta) {
        this.currentUserYawDelta = this.targetUserYawDelta;
        userMoving = true;
      }

      const isCinematic = settings.mode !== 'sheet' && settings.cameraPreset === 'cinematic';
      const cinematicDriftActive = isCinematic && isPlaying;
      if (this.cameraTargetDirty || cinematicDriftActive) {
        this.updateCameraTargets(settings);
        this.cameraTargetDirty = false;
        this.cameraSettled = false;
      } else if (userMoving) {
        this.applyUserCameraOffsets();
        this.cameraSettled = false;
      }

      if (!this.cameraSettled) {
        // Use brisker camera follow while actively adjusting by user
        const tau =
          userMoving || this.cameraDragMode !== 'none' || this.twoFingerGestureActive
            ? 0.08
            : 0.34;
        const camRate = 1 - Math.exp(-dt / tau);
        this.currentCamPos.lerp(this.targetCamPos, camRate);
        this.currentLookAt.lerp(this.targetLookAt, camRate);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        if (
          !cinematicDriftActive &&
          !userMoving &&
          this.currentCamPos.distanceToSquared(this.targetCamPos) < 1e-5 &&
          this.currentLookAt.distanceToSquared(this.targetLookAt) < 1e-5
        ) {
          this.currentCamPos.copy(this.targetCamPos);
          this.currentLookAt.copy(this.targetLookAt);
          this.camera.position.copy(this.currentCamPos);
          this.camera.lookAt(this.currentLookAt);
          this.cameraSettled = true;
        }
      }

      // 4. Cull distant notes only after the camera settles. Keep the full runway
      // during orbit, preset changes and paused inspection.
      const settledView = isPlaying && this.cameraSettled ? this.camera : undefined;
      const waterfallAnimating = this.waterfall.update(
        dt, snap, snap.displaySong, settings, this.resolvedTwoHand, settledView,
      );

      // Even sub-0.0001 steps must accumulate at high refresh rates or paused frames never settle.
      const targetIntensity =
        this.keyLightBaseIntensity - 0.16 + Math.min(0.46, playback.activeNotes.length * 0.08);
      const diff = targetIntensity - this.smoothedKeyLightIntensity;
      let keyLightAnimating = false;
      if (Math.abs(diff) > 0.002) {
        this.smoothedKeyLightIntensity += diff * (1 - Math.exp(-dt / 0.14));
        keyLightAnimating = true;
      } else {
        this.smoothedKeyLightIntensity = targetIntensity;
      }
      if (
        Math.abs(this.smoothedKeyLightIntensity - this.lastFlushedKeyLightIntensity) > 0.008 ||
        (!keyLightAnimating && this.smoothedKeyLightIntensity !== this.lastFlushedKeyLightIntensity)
      ) {
        this.keyLight.intensity = this.smoothedKeyLightIntensity;
        this.lastFlushedKeyLightIntensity = this.smoothedKeyLightIntensity;
      }

      const handsAnimating = this.areHandsStillAnimating(settings);
      keepAlive =
        keepAlive ||
        keyboardAnimating ||
        waterfallAnimating ||
        keyLightAnimating ||
        handsAnimating ||
        userMoving ||
        this.cameraTargetDirty ||
        !this.cameraSettled ||
        this.cameraDragMode !== 'none' ||
        this.twoFingerGestureActive ||
        this.activePointers.size > 0 ||
        this.latestManualNotes.length > 0;
    }

    if (this.latestSettings) {
      this.updatePartialDynamicFrame(this.latestSettings);
    }
    this.renderer.render(this.scene, this.camera);

    if (keepAlive || this.needsRender) {
      this.setRenderActivity(true);
      this.rafId = requestAnimationFrame(this.boundTick);
    } else {
      this.resetJankWindow();
      this.setRenderActivity(false);
    }
  }

  /** Zero-overhead read-only alignment probe exposed on `window.__PIANOVIS_AUDIT__`. */
  public getAuditState(): PianoVisAuditState {
    return {
      litScoreKeys: this.keyboard.getAuditLitScoreKeys(),
      activeFingertips: this.hands.getAuditFingertips(),
      clearance: this.hands.getAuditClearance(),
      biomechanics: this.hands.getAuditBiomechanics(),
      kinematics: this.hands.getAuditKinematics(),
      gpuMatrices: this.hands.getAuditGpuMatrices(),
    };
  }

  public dispose(): void {
    const win = window as unknown as Record<string, unknown>;
    if (win.__PIANOVIS_AUDIT__ === this.boundAuditFn) {
      delete win.__PIANOVIS_AUDIT__;
    }
    this.unregisterDiag();
    this.disposed = true;
    this.contextLost = false;
    this.resetJankWindow();
    this.cancelScheduledFrame();
    this.setRenderActivity(false);

    if (this.resizeSettleTimer !== null) {
      window.clearTimeout(this.resizeSettleTimer);
      this.resizeSettleTimer = null;
    }
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    const hitEl = this.container;
    hitEl.removeEventListener('pointerdown', this.boundPointerDown);
    hitEl.removeEventListener('pointermove', this.boundPointerMove);
    hitEl.removeEventListener('pointerup', this.boundPointerUp);
    hitEl.removeEventListener('pointercancel', this.boundPointerUp);
    hitEl.removeEventListener('pointerleave', this.boundPointerLeave);
    hitEl.removeEventListener('wheel', this.boundWheel);
    hitEl.removeEventListener('dblclick', this.boundDoubleClick);
    hitEl.removeEventListener('contextmenu', this.boundContextMenu);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);
    window.removeEventListener('blur', this.boundWindowBlur);
    window.removeEventListener('resize', this.boundWindowResize);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    }

    this.cancelActiveInteractions();

    this.keyboard.dispose();
    this.hands.group.traverse((node) => node.removeEventListener('childadded', this.onHandAdded));
    this.releaseWarmingHands();
    this.hands.dispose();
    this.waterfall.dispose();
    if (this.staticBlitMesh) {
      this.staticBlitMesh.geometry.dispose();
      this.staticBlitMesh = null;
    }
    if (this.staticBlitMaterial) {
      this.staticBlitMaterial.dispose();
      this.staticBlitMaterial = null;
    }
    this.staticBlitScene = null;
    this.staticBlitCamera = null;
    this.scene.clear();

    this.latestSnapshot = null;
    this.snapshotRef = null;
    this.latestSong = null;
    this.latestSettings = null;
    this.latestManualNotes = [];
    this.resolvedTwoHand.left.length = 0;
    this.resolvedTwoHand.right.length = 0;

    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* ignore */
    }
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
    if (this.staticCanvas) {
      this.staticCanvas.width = 0;
      this.staticCanvas.height = 0;
      if (this.staticCanvas.parentElement === this.container) {
        this.container.removeChild(this.staticCanvas);
      }
    }
    if (this.gridOverlayEl && this.gridOverlayEl.parentElement === this.container) {
      this.container.removeChild(this.gridOverlayEl);
    }
    this.gridLineEls.length = 0;
    this.gridLineIsMeas.length = 0;
    this.damperLineEl = null;
  }
}
