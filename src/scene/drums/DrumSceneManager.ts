import * as THREE from 'three';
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
import { DrumSticks3D, normalizeDrumVelocity } from './DrumSticks3D';
import { DrumDrummer3D } from './DrumDrummer3D';
import { broadcastRenderActivity, shouldRenderFrame } from '../../utils/framePacer';

const USER_ZOOM_MIN = 0.42;
const USER_ZOOM_MAX = 2.4;
const USER_PAN_X_LIMIT = 2.2;
const USER_PAN_Z_LIMIT = 2.2;
const CAMERA_PITCH_MIN = 0.08;
const CAMERA_PITCH_MAX = 1.52;
const CAMERA_DIST_MIN = 0.65;
const CAMERA_DIST_MAX = 6.5;
const CLICK_DRAG_THRESHOLD_PX = 6;
// Clean studio stage: no 3D airborne falling drops/sparkles; subtle surface shockwaves only.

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
  cameraFade?: {
    camToHeadDistM: number;
    headFade: number;
  };
}

interface PendingClick {
  pointerId: number;
  startX: number;
  startY: number;
  piece: DrumPieceId;
  triggered: boolean;
}

export function getCameraPresetFraming(preset: DrumCameraPreset): {
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
} {
  switch (preset) {
    case 'first-person':
      return {
        pos: new THREE.Vector3(0.0, 1.48, 0.24),
        lookAt: new THREE.Vector3(0.0, 0.58, -0.08),
        fov: 72,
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
    case 'side-profile':
      return {
        pos: new THREE.Vector3(-2.55, 1.72, 0.25),
        lookAt: new THREE.Vector3(-0.04, 0.56, 0.08),
        fov: 44,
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

const _lblNdc = new THREE.Vector3();
const _lblProj = new THREE.Vector3();

/**
 * Pure screen-space relaxation pass that keeps 3D drum piece label sprites cleanly
 * separated across all camera presets and free orbit angles without drifting off-anchor.
 */
export function resolveDrumLabelPositions(
  camera: THREE.PerspectiveCamera,
  items: Array<{
    anchor: THREE.Vector3;
    scaleX: number;
    scaleY: number;
    outWorldPos: THREE.Vector3;
  }>,
): void {
  if (items.length === 0) return;
  camera.updateMatrixWorld(true);
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const aspect = Math.max(0.25, camera.aspect || 1);

  const rects: Array<{
    x: number;
    y: number;
    z: number;
    hw: number;
    hh: number;
    depth: number;
    origX: number;
    origY: number;
  }> = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    _lblNdc.copy(it.anchor).project(camera);
    const viewZ = _lblProj.copy(it.anchor).applyMatrix4(camera.matrixWorldInverse).z;
    const depth = Math.max(0.25, -viewZ);
    const ndcHalfH = (it.scaleY * 0.5) / (depth * tanHalfFov);
    const ndcHalfW = (it.scaleX * 0.5) / (depth * tanHalfFov * aspect);
    rects.push({
      x: _lblNdc.x,
      y: _lblNdc.y,
      z: _lblNdc.z,
      hw: ndcHalfW + 0.012,
      hh: ndcHalfH + 0.012,
      depth,
      origX: _lblNdc.x,
      origY: _lblNdc.y,
    });
  }

  for (let iter = 0; iter < 12; iter++) {
    let anyOverlap = false;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        if (a.z < -1 || a.z > 1 || b.z < -1 || b.z > 1) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const ox = a.hw + b.hw - Math.abs(dx);
        const oy = a.hh + b.hh - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          anyOverlap = true;
          // Prefer vertical separation for pills unless horizontal overlap is clearly smaller
          if (oy <= ox * 1.35) {
            const sign = dy === 0 ? (a.origY <= b.origY ? 1 : -1) : Math.sign(dy);
            const push = oy * 0.52;
            a.y -= sign * push;
            b.y += sign * push;
          } else {
            const sign = dx === 0 ? (a.origX <= b.origX ? 1 : -1) : Math.sign(dx);
            const push = ox * 0.52;
            a.x -= sign * push;
            b.x += sign * push;
          }
        }
      }
    }
    if (!anyOverlap) break;
  }

  for (let i = 0; i < items.length; i++) {
    const r = rects[i];
    const clampedX = THREE.MathUtils.clamp(r.x, -0.92, 0.92);
    const clampedY = THREE.MathUtils.clamp(r.y, -0.88, 0.88);
    items[i].outWorldPos.set(clampedX, clampedY, r.z).unproject(camera);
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

  private readonly kit: DrumKitHandles;
  private readonly sticks: DrumSticks3D;
  private readonly drummer: DrumDrummer3D;

  private readonly stageMesh: THREE.Mesh;
  private readonly stageGeo: THREE.CircleGeometry;
  private readonly stageMat: THREE.MeshLambertMaterial;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;



  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly activePointers = new Map<number, PendingClick>();
  private readonly touchPoints = new Map<number, { x: number; y: number }>();

  private readonly cymbalWobbles: Record<'hihat' | 'crash-left' | 'crash-right' | 'ride', CymbalWobbleState>;
  private readonly rippleStates: Partial<Record<DrumPieceId, ActiveRippleState>> = {};
  private readonly triggeredBeatIndex = new Map<string, number>();
  private readonly labelLayoutItems: Array<{
    anchor: THREE.Vector3;
    scaleX: number;
    scaleY: number;
    outWorldPos: THREE.Vector3;
  }> = [];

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
  private forceNextFrame = true;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 0;
  private currentTheme: 'dark' | 'light' = 'dark';
  private lastRenderActive: boolean | null = null;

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
      powerPreference: 'default',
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
    this.renderer.toneMappingExposure = 1.20;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'pointer';
    this.renderer.setSize(initW, initH, false);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0d16);
    this.scene.fog = null;

    this.camera = new THREE.PerspectiveCamera(40, initW / initH, 0.04, 80);

    // Bright shadowless concert studio lighting rig matching iOS clarity
    this.hemiLight = new THREE.HemisphereLight(0xf2f6ff, 0x7c746c, 1.50);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 2.50);
    this.keyLight.position.set(2.4, 4.2, 2.6);
    this.keyLight.castShadow = false;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xbcd8ff, 1.32);
    this.rimLight.position.set(-2.8, 2.6, -2.5);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xfef3c7, 0.80);
    this.fillLight.position.set(-2.2, 1.8, 2.4);
    this.scene.add(this.fillLight);

    // Matte stage floor; renderOrder = 2 enables Early-Z behind kit/drummer
    this.stageGeo = new THREE.CircleGeometry(28.0, 64);
    this.stageGeo.rotateX(-Math.PI / 2);
    this.stageMat = new THREE.MeshLambertMaterial({
      color: 0x141b2d,
    });
    this.stageMesh = new THREE.Mesh(this.stageGeo, this.stageMat);
    this.stageMesh.renderOrder = 2;
    this.scene.add(this.stageMesh);

    const maxAnisotropy = Math.min(4, Math.max(1, this.renderer.capabilities.getMaxAnisotropy() || 4));
    this.kit = buildDrumKitMesh(this.currentTheme, maxAnisotropy);
    this.sticks = new DrumSticks3D();
    this.drummer = new DrumDrummer3D(() => {
      this.drummer.setCameraPreset(this.latestSettings.cameraPreset);
      this.forceNextFrame = true;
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
      this.forceNextFrame = true;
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
    broadcastRenderActivity(active);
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
    this.forceNextFrame = true;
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
    if (this.rafId !== null) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.emitRenderActivity(false);
      return;
    }
    this.forceNextFrame = true;
    this.emitRenderActivity(true);
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.boundTick);
  }

  public setTheme(theme: 'dark' | 'light'): void {
    if (theme === this.currentTheme) return;
    this.currentTheme = theme;
    const bg = this.scene.background as THREE.Color;

    if (theme === 'light') {
      bg.setHex(0xedf1f7);
      this.stageMat.color.setHex(0xe6ecf5);
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0xdbe2ec);
      this.hemiLight.intensity = 1.52;
      this.keyLight.intensity = 2.20;
      this.rimLight.color.setHex(0xe0edff);
      this.rimLight.intensity = 1.08;
      this.fillLight.intensity = 0.60;
      this.renderer.toneMappingExposure = 1.10;
    } else {
      bg.setHex(0x0a0d16);
      this.stageMat.color.setHex(0x141b2d);
      this.hemiLight.color.setHex(0xf2f6ff);
      this.hemiLight.groundColor.setHex(0x7c746c);
      this.hemiLight.intensity = 1.50;
      this.keyLight.intensity = 2.50;
      this.rimLight.color.setHex(0xbcd8ff);
      this.rimLight.intensity = 1.32;
      this.fillLight.intensity = 0.80;
      this.renderer.toneMappingExposure = 1.20;
    }

    this.kit.setTheme(theme);
    this.drummer.setTheme(theme);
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
    this.rippleStates[piece] = { ageSec: 0, durationSec: 0.32, intensity: vel };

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
    if (piece === 'crash-left') this.exciteCymbal('crash-left', vel * 0.28);
    else if (piece === 'crash-right') this.exciteCymbal('crash-right', vel * 0.28);
    else if (piece === 'ride' || piece === 'ride-bell') this.exciteCymbal('ride', vel * 0.13);
    else if (piece === 'hihat-open' || piece === 'hihat-closed') this.exciteCymbal('hihat', vel * 0.08);

    this.requestRender();
  }

  private exciteCymbal(key: 'hihat' | 'crash-left' | 'crash-right' | 'ride', amp: number): void {
    const w = this.cymbalWobbles[key];
    w.amp = Math.min(0.32, Math.max(w.amp, amp));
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
        handle.mesh.visible = false;
      }
      delete this.rippleStates[pieceId as DrumPieceId];
    }
    this.lastManualKey = '';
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

    this.kit.setLabelsVisible(settings.showPieceLabels && settings.cameraPreset !== 'pedals');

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
      this.emitRenderActivity(false);
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      this.rafId = null;
      this.emitRenderActivity(false);
      return;
    }

    if (!this.forceNextFrame && !shouldRenderFrame(now)) {
      this.rafId = requestAnimationFrame(this.boundTick);
      return;
    }
    this.forceNextFrame = false;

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
            const vel = Math.max(0.12, normalizeDrumVelocity(p.velocity ?? 0.8));
            this.rippleStates[p.piece] = { ageSec: 0, durationSec: 0.32, intensity: vel };
            if (p.piece === 'crash-left') this.exciteCymbal('crash-left', vel * 0.28);
            else if (p.piece === 'crash-right') this.exciteCymbal('crash-right', vel * 0.28);
            else if (p.piece === 'ride' || p.piece === 'ride-bell') this.exciteCymbal('ride', vel * 0.12);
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
        handle.mesh.visible = false;
        delete this.rippleStates[pieceId as DrumPieceId];
        continue;
      }
      if (st.ageSec >= st.durationSec) {
        handle.opacity = 0;
        handle.material.uniforms.uIntensity.value = 0;
        handle.material.uniforms.uProgress.value = 0;
        handle.mesh.scale.setScalar(1);
        handle.mesh.visible = false;
        delete this.rippleStates[pieceId as DrumPieceId];
      } else {
        const u = st.ageSec / st.durationSec;
        const fade = Math.pow(1 - u, 1.55) * st.intensity;
        const intensity = Math.min(this.currentTheme === 'light' ? 0.65 : 0.68, fade * 0.68);
        handle.opacity = intensity;
        handle.material.uniforms.uProgress.value = u;
        handle.material.uniforms.uIntensity.value = intensity;
        handle.mesh.scale.setScalar(0.84 + u * 0.30);
        handle.mesh.visible = intensity > 0.001;
        effectsAnimating = true;
      }
    }

    // Step damped cymbal wobbles
    for (const key of Object.keys(this.cymbalWobbles) as Array<keyof typeof this.cymbalWobbles>) {
      const w = this.cymbalWobbles[key];
      const pivot = this.kit.cymbalPivots[key];
      if (!pivot) continue;
      if (w.amp > 0.002) {
        w.phase += dt * (key.startsWith('crash') ? 13.5 : 16.5);
        w.amp *= Math.exp(-dt * (key.startsWith('crash') ? 2.0 : 4.2));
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
    // Smooth camera easing first so drummer head distance uses current frame's camera position
    const camAnimating = this.stepCamera(dt);

    const drummerVisible = this.latestSettings.showHands || this.latestSettings.showFeet;
    const drummerAnim = this.drummer.update(
      dt,
      currentBeat,
      bpm,
      isPlaying,
      drummerVisible,
      this.kit,
      this.sticks.state,
      this.camera.position,
    );
    if (this.drummer.isLoaded()) {
      const bound = this.drummer.boundStickState;
      this.sticks.syncRenderedToBoundHands(
        bound.left.pos,
        bound.left.quat,
        bound.right.pos,
        bound.right.quat,
      );
    }
    if (
      this.latestSettings.showPieceLabels &&
      this.latestSettings.cameraPreset !== 'pedals' &&
      this.kit.labelSprites.length > 0
    ) {
      if (this.labelLayoutItems.length !== this.kit.labelSprites.length) {
        this.labelLayoutItems.length = 0;
        for (const spr of this.kit.labelSprites) {
          this.labelLayoutItems.push({
            anchor: (spr.userData?.baseAnchor as THREE.Vector3 | undefined) ?? spr.position.clone(),
            scaleX: spr.scale.x,
            scaleY: spr.scale.y,
            outWorldPos: spr.position,
          });
        }
      }
      resolveDrumLabelPositions(this.camera, this.labelLayoutItems);
    }
    const handsAnim = drummerAnim;
    const feetAnim = false;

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
      cameraFade: this.drummer.getCameraFadeState(),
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
    this.stageGeo.dispose();
    this.stageMat.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
    this.emitRenderActivity(false);
  }
}
