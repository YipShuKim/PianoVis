import { util } from '@kit.ArkTS';
import * as nativeZlibModule from 'libpianovis_native.so';

/**
 * Local typed facade for the native raw-deflate bridge exported by libpianovis_native.so.
 */
interface NativeZlibExports {
  inflateRaw?: (data: ArrayBuffer) => ArrayBuffer;
  deflateRaw?: (data: ArrayBuffer) => ArrayBuffer;
}

function getNativeZlibModule(): NativeZlibExports | undefined {
  const loaded: NativeZlibExports = nativeZlibModule as NativeZlibExports;
  if (loaded !== undefined && loaded !== null) {
    return loaded;
  }
  return undefined;
}

export class NativeZlib {
  private static customInflate?: (data: ArrayBuffer) => ArrayBuffer;
  private static customDeflate?: (data: ArrayBuffer) => ArrayBuffer;

  /**
   * Allows host/unit tests without the native .so to plug in a raw-deflate implementation.
   */
  static setTestHooks(
    inflateFn?: (data: ArrayBuffer) => ArrayBuffer,
    deflateFn?: (data: ArrayBuffer) => ArrayBuffer
  ): void {
    NativeZlib.customInflate = inflateFn;
    NativeZlib.customDeflate = deflateFn;
  }

  static isAvailable(): boolean {
    if (NativeZlib.customInflate !== undefined && NativeZlib.customDeflate !== undefined) {
      return true;
    }
    const mod = getNativeZlibModule();
    return mod !== undefined && typeof mod.inflateRaw === 'function' && typeof mod.deflateRaw === 'function';
  }

  static inflateRaw(compressed: Uint8Array, expectedSize?: number): Uint8Array {
    if (expectedSize !== undefined && expectedSize < 0) {
      throw new Error(`Invalid raw size: ${expectedSize}`);
    }
    if (expectedSize === 0) {
      return new Uint8Array(0);
    }
    if (compressed.byteLength === 0) {
      throw new Error('Compressed payload is empty.');
    }

    const inputBuffer: ArrayBuffer = compressed.buffer.slice(
      compressed.byteOffset,
      compressed.byteOffset + compressed.byteLength
    );

    let outBuffer: ArrayBuffer;
    if (NativeZlib.customInflate !== undefined) {
      outBuffer = NativeZlib.customInflate(inputBuffer);
    } else {
      const mod = getNativeZlibModule();
      if (mod === undefined || typeof mod.inflateRaw !== 'function') {
        throw new Error('Native zlib inflateRaw binding is unavailable.');
      }
      outBuffer = mod.inflateRaw(inputBuffer);
    }

    const outBytes = new Uint8Array(outBuffer);
    if (expectedSize !== undefined && outBytes.byteLength !== expectedSize) {
      throw new Error(`Raw deflate size mismatch: expected ${expectedSize}, got ${outBytes.byteLength}.`);
    }
    return outBytes;
  }

  static deflateRaw(raw: Uint8Array): Uint8Array {
    const inputBuffer: ArrayBuffer = raw.buffer.slice(
      raw.byteOffset,
      raw.byteOffset + raw.byteLength
    );

    let outBuffer: ArrayBuffer;
    if (NativeZlib.customDeflate !== undefined) {
      outBuffer = NativeZlib.customDeflate(inputBuffer);
    } else {
      const mod = getNativeZlibModule();
      if (mod === undefined || typeof mod.deflateRaw !== 'function') {
        throw new Error('Native zlib deflateRaw binding is unavailable.');
      }
      outBuffer = mod.deflateRaw(inputBuffer);
    }

    return new Uint8Array(outBuffer);
  }

  static inflateRawToString(compressed: Uint8Array, expectedSize?: number): string {
    const bytes = NativeZlib.inflateRaw(compressed, expectedSize);
    const decoder = util.TextDecoder.create('utf-8', { fatal: false });
    return decoder.decodeToString(bytes);
  }
}
