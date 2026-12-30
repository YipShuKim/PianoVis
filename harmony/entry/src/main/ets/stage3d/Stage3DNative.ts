import {
  NativeStage3DCameraPreset,
  NativeStage3DEvent,
  NativeStage3DSettings,
  NativeStage3DSnapshot,
  stage3dInitResources as nativeInitResources,
  stage3dResetCamera as nativeResetCamera,
  stage3dSetAtlasPixels as nativeSetAtlasPixels,
  stage3dSetCallback as nativeSetCallback,
  stage3dSetCameraPreset as nativeSetCameraPreset,
  stage3dSetRenderActive as nativeSetRenderActive,
  stage3dSetSettings as nativeSetSettings,
  stage3dSetTheme as nativeSetTheme,
  stage3dSetViewportSize as nativeSetViewportSize,
  stage3dUpdateSnapshot as nativeUpdateSnapshot
} from 'libpianovis_native.so';

export function stage3dInitResources(resMgr: Object): boolean {
  return typeof nativeInitResources === 'function' ? nativeInitResources(resMgr) : false;
}

export function stage3dUpdateSnapshot(snapshot: NativeStage3DSnapshot): void {
  if (typeof nativeUpdateSnapshot === 'function') {
    nativeUpdateSnapshot(snapshot);
  }
}

export function stage3dSetCameraPreset(preset: NativeStage3DCameraPreset): void {
  if (typeof nativeSetCameraPreset === 'function') {
    nativeSetCameraPreset(preset);
  }
}

export function stage3dResetCamera(): void {
  if (typeof nativeResetCamera === 'function') {
    nativeResetCamera();
  }
}

export function stage3dSetTheme(isDark: boolean): void {
  if (typeof nativeSetTheme === 'function') {
    nativeSetTheme(isDark);
  }
}

export function stage3dSetRenderActive(active: boolean): void {
  if (typeof nativeSetRenderActive === 'function') {
    nativeSetRenderActive(active);
  }
}

export function stage3dSetSettings(settings: NativeStage3DSettings): void {
  if (typeof nativeSetSettings === 'function') {
    nativeSetSettings(settings);
  }
}

export function stage3dSetCallback(cb: ((event: NativeStage3DEvent) => void) | undefined): void {
  if (typeof nativeSetCallback === 'function') {
    nativeSetCallback(cb);
  }
}

export function stage3dSetAtlasPixels(kind: string, width: number, height: number, pixels: ArrayBuffer): boolean {
  return typeof nativeSetAtlasPixels === 'function' ? nativeSetAtlasPixels(kind, width, height, pixels) : false;
}

export function stage3dSetViewportSize(width: number, height: number): void {
  if (typeof nativeSetViewportSize === 'function') {
    nativeSetViewportSize(width, height);
  }
}
