import * as THREE from 'three';
import type {
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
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

export interface PianoSceneCallbacks {
  onUserNoteOn?: (midi: number, velocity: number) => void;
  onUserNoteOff?: (midi: number) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class PianoSceneManager {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly keyboard: PianoKeyboard3D;
  private readonly hands: TranslucentHands3D;
  private readonly waterfall: WaterfallNotes3D;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly callbacks: PianoSceneCallbacks;
  private readonly activePointers = new Map<number, number>(); // pointerId -> midi

  private latestSnapshot: PlaybackSnapshot | null = null;
  private snapshotRef: { current: PlaybackSnapshot } | null = null;
  private latestSong: SongDefinition | null = null;
  private latestSettings: VisualizerSettings | null = null;
  private latestManualNotes: number[] = [];

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private disposed = false;
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 0;

  // Smart camera framing state
  private lastSongId = '';
  private lastMode = '';
  private lastCameraPreset = '';
  private cameraTargetDirty = true;
  private cameraSettled = false;
  private songCenterX = -0.3;
  private songSpanWidth = 7.2;
  private currentCamPos = new THREE.Vector3(-0.3, 10.1, 4.1);
  private currentLookAt = new THREE.Vector3(-0.3, 0.3, -1.75);
  private targetCamPos = new THREE.Vector3(-0.3, 10.1, 4.1);
  private targetLookAt = new THREE.Vector3(-0.3, 0.3, -1.75);
  private cameraInitialized = false;
  private keyLightBaseIntensity = 2.25;

  private readonly boundTick: (t: number) => void;
  private readonly boundPointerDown: (e: PointerEvent) => void;
  private readonly boundPointerMove: (e: PointerEvent) => void;
  private readonly boundPointerUp: (e: PointerEvent) => void;
  private readonly boundContextLost: (e: Event) => void;
  private readonly boundContextRestored: () => void;

  constructor(container: HTMLElement, callbacks: PianoSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    // Renderer (disable unused stencil buffer & cap DPR conservatively for stable high FPS)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const initH = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const initDpr = this.computeTargetDpr(initW);
    this.lastWidth = initW;
    this.lastHeight = initH;
    this.lastDpr = initDpr;
    this.renderer.setPixelRatio(initDpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'pointer';
    this.renderer.setSize(initW, initH, false);
    container.appendChild(this.renderer.domElement);

    // Scene & dark concert hall atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080a0f);
    this.scene.fog = new THREE.FogExp2(0x080a0f, 0.02);

    // Camera
    this.camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 80);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Lean 3-light concert-hall rig (avoids expensive per-pixel PointLight + redundant fill light)
    const hemiLight = new THREE.HemisphereLight(0xc2d4f0, 0x2d2418, 0.88);
    this.scene.add(hemiLight);

    // Warm overhead/front concert key light (also pulses subtly with active note density)
    this.keyLight = new THREE.DirectionalLight(0xfff1d4, this.keyLightBaseIntensity);
    this.keyLight.position.set(2.2, 8.8, 6.2);
    this.keyLight.castShadow = false;
    this.scene.add(this.keyLight);

    // Cool sapphire rim light from back-left carving out ebony & translucent glass contours
    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.22);
    rimLight.position.set(-7.5, 4.8, -6.5);
    this.scene.add(rimLight);

    // 3D subsystems sharing exact musicTheory geometry constants
    this.keyboard = new PianoKeyboard3D();
    this.waterfall = new WaterfallNotes3D();
    this.hands = new TranslucentHands3D();
    this.scene.add(this.keyboard.group, this.waterfall.group, this.hands.group);

    // Bind resize observer
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        this.handleResize(w, h);
      }
    });
    this.resizeObserver.observe(this.container);

    // Bind pointer interactions (click + multi-touch + glissando drag)
    const dom = this.renderer.domElement;
    this.boundTick = (t) => this.tick(t);
    this.boundPointerDown = (e) => this.handlePointerDown(e);
    this.boundPointerMove = (e) => this.handlePointerMove(e);
    this.boundPointerUp = (e) => this.handlePointerUp(e);
    this.boundContextLost = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };
    this.boundContextRestored = () => {
      this.callbacks.onContextRestored?.();
    };

    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('pointercancel', this.boundPointerUp);
    dom.addEventListener('pointerleave', this.boundPointerUp);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    // Start render loop
    this.lastFrameTime = performance.now();
    this.tick(this.lastFrameTime);
  }

  private computeTargetDpr(width: number): number {
    const maxDpr = width > 1600 ? 1.25 : 1.5;
    return Math.min(window.devicePixelRatio || 1, maxDpr);
  }

  private handleResize(width: number, height: number): void {
    if (this.disposed) return;
    const dpr = this.computeTargetDpr(width);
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
  }

  private hitTestPointer(e: PointerEvent): { midi: number; velocity: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.keyboard.getInteractiveMeshes(),
      false,
    );
    if (hits.length === 0) return null;

    const hit = hits[0];
    const midi = this.keyboard.pickMidiFromIntersection(hit);
    if (midi === null) return null;

    // Velocity feel: pressing near front edge plays fuller, near back plays softer
    const zNorm = Math.max(
      0,
      Math.min(1, (hit.point.z - KEY_BACK_Z) / (KEY_FRONT_Z - KEY_BACK_Z)),
    );
    const velocity = 0.48 + zNorm * 0.44;
    return { midi, velocity };
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const hit = this.hitTestPointer(e);
    if (!hit) return;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    this.activePointers.set(e.pointerId, hit.midi);
    this.callbacks.onUserNoteOn?.(hit.midi, hit.velocity);
  }

  private handlePointerMove(e: PointerEvent): void {
    const prevMidi = this.activePointers.get(e.pointerId);
    if (prevMidi === undefined) return;
    const hit = this.hitTestPointer(e);
    if (!hit) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prevMidi);
      return;
    }
    if (hit.midi !== prevMidi) {
      this.callbacks.onUserNoteOff?.(prevMidi);
      this.activePointers.set(e.pointerId, hit.midi);
      this.callbacks.onUserNoteOn?.(hit.midi, hit.velocity);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    const prevMidi = this.activePointers.get(e.pointerId);
    if (prevMidi !== undefined) {
      this.activePointers.delete(e.pointerId);
      this.callbacks.onUserNoteOff?.(prevMidi);
    }
    try {
      if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  }

  private updateCameraTargets(settings: VisualizerSettings): void {
    const aspect = Math.max(0.5, this.camera.aspect);
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    // Pad active range so hands & flanking octaves have graceful breathing room
    const paddedSpan = Math.min(
      KEYBOARD_TOTAL_WIDTH + 1.0,
      Math.max(4.6, this.songSpanWidth + 2.35),
    );
    const halfSpan = paddedSpan / 2;

    const fillRatio = settings.mode === 'sheet' ? 0.84 : 0.82;
    const baseDist = Math.max(
      4.4,
      Math.min(18.5, halfSpan / Math.max(0.28, Math.tan(hFovRad / 2) * fillRatio)),
    );

    const cx = this.songCenterX;

    if (settings.mode === 'sheet') {
      // Compact, crisp high-angle overhead framing centered on keyboard + translucent hands
      const d = baseDist * 0.86;
      this.targetCamPos.set(cx, 1.25 + d * 0.78, KEY_FRONT_Z + 0.32 + d * 0.44);
      this.targetLookAt.set(cx, WHITE_KEY_TOP_Y + 0.06, -0.06);
      return;
    }

    if (settings.cameraPreset === 'performer') {
      // Authentic seated-pianist high-elevation first-person perspective (~46–50°)
      const d = baseDist * 0.78;
      this.targetCamPos.set(cx, 1.45 + d * 0.72, KEY_FRONT_Z + 0.5 + d * 0.5);
      this.targetLookAt.set(cx, WHITE_KEY_TOP_Y + 0.06, -0.95);
    } else if (settings.cameraPreset === 'cinematic') {
      // Concert-hall elevated side angle with gentle living drift (~36–40°)
      const driftX = Math.sin(this.elapsedTime * 0.18) * 1.15;
      const driftY = Math.cos(this.elapsedTime * 0.14) * 0.16;
      const d = baseDist * 0.9;
      this.targetCamPos.set(
        cx - 2.1 + driftX,
        1.35 + d * 0.58 + driftY,
        KEY_FRONT_Z + 0.6 + d * 0.64,
      );
      this.targetLookAt.set(cx + 0.1, WHITE_KEY_TOP_Y + 0.16, -1.25);
    } else {
      // 'classic': ergonomic high-overhead standard teaching angle (~58–62°)
      const d = baseDist * 0.92;
      this.targetCamPos.set(cx, 1.55 + d * 0.98, KEY_FRONT_Z + 0.25 + d * 0.36);
      this.targetLookAt.set(cx, WHITE_KEY_TOP_Y + 0.08, -1.75);
    }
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
      this.lastMode = settings.mode;
      this.lastCameraPreset = settings.cameraPreset;
      this.cameraTargetDirty = true;
      this.cameraSettled = false;
    }

    if (song.id !== this.lastSongId) {
      this.lastSongId = song.id;
      const bounds = getSongMidiBounds(song.notes);
      this.songCenterX = bounds.centerX;
      this.songSpanWidth = bounds.width;
      this.keyLight.position.x = this.songCenterX + 2.2;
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
  }

  private tick(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.boundTick);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    const snap = this.snapshotRef?.current ?? this.latestSnapshot;
    if (snap && this.latestSong && this.latestSettings) {
      const song = this.latestSong;
      const settings = this.latestSettings;

      // 1. Update keyboard (key presses, glows, labels, ripples)
      this.keyboard.update(
        dt,
        snap.activeNotes,
        this.latestManualNotes,
        snap.pedalActive,
        settings,
      );

      // 2. Update 3D waterfall notes runway
      this.waterfall.update(dt, snap, song, settings);

      // 3. Update articulated translucent hands (after keyboard so key dip syncs 1:1)
      this.hands.update(dt, snap, settings, this.keyboard, song.keySignature);

      // 4. Smart smooth camera framing lerp (skip when settled & static preset)
      const isCinematic = settings.mode !== 'sheet' && settings.cameraPreset === 'cinematic';
      if (this.cameraTargetDirty || isCinematic) {
        this.updateCameraTargets(settings);
        this.cameraTargetDirty = false;
        this.cameraSettled = false;
      }
      if (!this.cameraSettled) {
        const camRate = 1 - Math.exp(-dt / 0.38);
        this.currentCamPos.lerp(this.targetCamPos, camRate);
        this.currentLookAt.lerp(this.targetLookAt, camRate);
        this.camera.position.copy(this.currentCamPos);
        this.camera.lookAt(this.currentLookAt);
        if (
          !isCinematic &&
          this.currentCamPos.distanceToSquared(this.targetCamPos) < 1e-7 &&
          this.currentLookAt.distanceToSquared(this.targetLookAt) < 1e-7
        ) {
          this.currentCamPos.copy(this.targetCamPos);
          this.currentLookAt.copy(this.targetLookAt);
          this.camera.position.copy(this.currentCamPos);
          this.camera.lookAt(this.currentLookAt);
          this.cameraSettled = true;
        }
      }

      // Subtle dynamic key-light warmth pulse based on active note density (zero extra lights)
      const targetIntensity =
        this.keyLightBaseIntensity - 0.16 + Math.min(0.46, snap.activeNotes.length * 0.08);
      const diff = targetIntensity - this.keyLight.intensity;
      if (Math.abs(diff) > 0.001) {
        this.keyLight.intensity += diff * (1 - Math.exp(-dt / 0.14));
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('pointercancel', this.boundPointerUp);
    dom.removeEventListener('pointerleave', this.boundPointerUp);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    // Release any held notes on unmount
    this.activePointers.forEach((midi) => {
      this.callbacks.onUserNoteOff?.(midi);
    });
    this.activePointers.clear();

    this.keyboard.dispose();
    this.hands.dispose();
    this.waterfall.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
