import { common } from '@kit.AbilityKit';
import { bakeAndUploadStage3DAtlases } from './Stage3DAtlasBaker';
import {
  stage3dInitResources,
  stage3dResetCamera,
  stage3dSetCallback,
  stage3dSetCameraPreset,
  stage3dSetRenderActive,
  stage3dSetSettings,
  stage3dSetTheme,
  stage3dSetViewportSize,
  stage3dUpdateSnapshot
} from './Stage3DNative';
import {
  createEmptyStage3DSnapshot,
  DEFAULT_STAGE3D_SETTINGS,
  Stage3DCameraPreset,
  Stage3DEvent,
  Stage3DSettings,
  Stage3DSnapshot
} from './Stage3DTypes';

@Component
export struct PianoStage3DView {
  @Prop @Watch('onSnapshotChanged') snapshot: Stage3DSnapshot = createEmptyStage3DSnapshot();
  @Prop @Watch('onSettingsChanged') settings: Stage3DSettings = DEFAULT_STAGE3D_SETTINGS;
  @Prop @Watch('onThemeChanged') isDark: boolean = true;
  @Prop @Watch('onCameraPresetChanged') cameraPreset: Stage3DCameraPreset = 'classic';
  @Prop @Watch('onRenderActiveChanged') renderActive: boolean = true;
  @Prop @Watch('onCameraResetNonceChanged') cameraResetNonce: number = 0;
  @Prop xcomponentId: string = 'pianovis_stage3d_surface';

  onManualNoteOn?: (midi: number, velocity: number) => void;
  onManualNoteOff?: (midi: number) => void;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onFpsUpdate?: (fps: number) => void;

  private resourcesInitialized: boolean = false;
  private onLoadCount: number = 0;

  aboutToAppear(): void {
    this.ensureResourcesInitialized();
    this.registerCallbacks();
    this.syncAllState();
  }

  aboutToDisappear(): void {
    stage3dSetRenderActive(false);
    stage3dSetCallback(undefined);
  }

  private ensureResourcesInitialized(): void {
    if (this.resourcesInitialized) {
      return;
    }
    try {
      const ctx = getContext(this) as common.UIAbilityContext;
      if (ctx && ctx.resourceManager) {
        stage3dInitResources(ctx.resourceManager);
        this.resourcesInitialized = true;
      }
    } catch (_err) {
      // Renderer keeps its procedural 25-bone crystal hand fallback cleanly.
    }
  }

  private registerCallbacks(): void {
    stage3dSetCallback((event: Stage3DEvent) => {
      if (event.type === 'keyDown' && event.midi !== undefined) {
        if (this.onManualNoteOn) {
          this.onManualNoteOn(event.midi, event.velocity ?? 0.75);
        }
      } else if (event.type === 'keyUp' && event.midi !== undefined) {
        if (this.onManualNoteOff) {
          this.onManualNoteOff(event.midi);
        }
      } else if (event.type === 'cameraAdjusted' && event.adjusted !== undefined) {
        if (this.onCameraAdjusted) {
          this.onCameraAdjusted(event.adjusted);
        }
      } else if (event.type === 'fps' && event.fps !== undefined) {
        if (this.onFpsUpdate) {
          this.onFpsUpdate(event.fps);
        }
      }
    });
  }

  private syncAllState(): void {
    stage3dSetTheme(this.isDark);
    stage3dSetSettings(this.settings);
    stage3dSetCameraPreset(this.cameraPreset);
    stage3dSetRenderActive(this.renderActive);
    stage3dUpdateSnapshot(this.snapshot);
  }

  private onSnapshotChanged(): void {
    stage3dUpdateSnapshot(this.snapshot);
  }

  private onSettingsChanged(): void {
    stage3dSetSettings(this.settings);
  }

  private onThemeChanged(): void {
    stage3dSetTheme(this.isDark);
  }

  private onCameraPresetChanged(): void {
    stage3dSetCameraPreset(this.cameraPreset);
  }

  private onRenderActiveChanged(): void {
    stage3dSetRenderActive(this.renderActive);
  }

  private onCameraResetNonceChanged(): void {
    stage3dResetCamera();
  }

  build() {
    Stack() {
      XComponent({
        id: this.xcomponentId,
        type: XComponentType.SURFACE,
        libraryname: 'pianovis_native'
      })
        .width('100%')
        .height('100%')
        .onLoad(() => {
          this.ensureResourcesInitialized();
          this.registerCallbacks();
          // Always re-upload baked OffscreenCanvas atlases on surface recreate (fold/rotate/background)
          this.onLoadCount++;
          bakeAndUploadStage3DAtlases();
          this.syncAllState();
        })
        .onDestroy(() => {
          stage3dSetRenderActive(false);
        })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.isDark ? '#06080E' : '#E6EAF2')
    .onAreaChange((_oldArea: Area, newArea: Area) => {
      const w = Number(newArea.width);
      const h = Number(newArea.height);
      if (w > 10 && h > 10) {
        stage3dSetViewportSize(w, h);
      }
    })
  }
}
