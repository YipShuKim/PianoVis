import { hilog } from '@kit.PerformanceAnalysisKit';
import { stage3dSetAtlasPixels } from './Stage3DNative';

const LOG_DOMAIN = 0x0001;
const LOG_TAG = 'PianoVisStage3D';

const NOTE_LETTERS: string[] = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const SOLFEGE_NAMES: string[] = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

function isBlackMidi(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
}

function toCanvasVp(px: number): number {
  try {
    const v = px2vp(px);
    if (Number.isFinite(v) && v > 1) {
      return v;
    }
  } catch (_err) {
    // Fallback when running outside ArkUI density context.
  }
  return px;
}

function extractExactRgbaBuffer(data: Uint8ClampedArray): ArrayBuffer {
  if (data.byteOffset === 0 && data.byteLength === data.buffer.byteLength) {
    return data.buffer;
  }
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
}

/**
 * Bakes crisp high-DPI white-key label atlases and champagne-gold PIANOVIS nameplate
 * using ArkUI OffscreenCanvas. Safely no-ops if OffscreenCanvas is unavailable so the
 * C++ renderer keeps its built-in embedded bitmap font fallback.
 */
export function bakeAndUploadStage3DAtlases(): void {
  try {
    bakeKeyLabelAtlas(false);
    bakeKeyLabelAtlas(true);
    bakeNameplate();
  } catch (err) {
    hilog.warn(LOG_DOMAIN, LOG_TAG, 'Atlas baker failed: %{public}s', `${err}`);
  }
}

function bakeKeyLabelAtlas(solfegeMode: boolean): void {
  const grid = 8;
  const cell = 128;
  const targetPx = grid * cell; // 1024
  const canvasVp = toCanvasVp(targetPx);
  const canvas = new OffscreenCanvas(canvasVp, canvasVp);
  const ctx = canvas.getContext('2d', new RenderingContextSettings(true));
  if (!ctx) {
    hilog.warn(LOG_DOMAIN, LOG_TAG, 'OffscreenCanvas 2d context unavailable for key labels');
    return;
  }
  ctx.clearRect(0, 0, canvasVp, canvasVp);
  ctx.save();
  const s = canvasVp / targetPx;
  ctx.scale(s, s);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let whiteIndex = 0;
  for (let midi = 21; midi <= 108; midi++) {
    if (isBlackMidi(midi)) {
      continue;
    }
    const col = whiteIndex % grid;
    const row = Math.floor(whiteIndex / grid);
    const ox = col * cell;
    const oy = row * cell;
    const cx = ox + cell * 0.5;
    const isMiddleC = midi === 60;
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const text = solfegeMode ? SOLFEGE_NAMES[pc] : `${NOTE_LETTERS[pc]}${octave}`;

    if (isMiddleC) {
      ctx.fillStyle = '#C89732';
      ctx.beginPath();
      ctx.arc(cx, oy + 28, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    const fontPx = text.length > 2 ? 42 : 52;
    ctx.font = `bold ${fontPx}vp sans-serif`;
    ctx.fillStyle = isMiddleC ? '#6E4506' : '#141822';
    ctx.fillText(text, cx, isMiddleC ? oy + 78 : oy + cell * 0.5);
    whiteIndex++;
  }
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, canvasVp, canvasVp);
  if (!imageData || !imageData.data) {
    hilog.warn(LOG_DOMAIN, LOG_TAG, 'getImageData returned empty for key labels (solfege=%{public}d)', solfegeMode ? 1 : 0);
    return;
  }
  const actualW = imageData.width;
  const actualH = imageData.height;
  const visible = hasVisiblePixels(imageData.data);
  const kind = solfegeMode ? 'keyLabelsSolfege' : 'keyLabelsNote';
  let ok = false;
  if (visible && actualW > 0 && actualH > 0) {
    ok = stage3dSetAtlasPixels(kind, actualW, actualH, extractExactRgbaBuffer(imageData.data));
  }
  hilog.info(
    LOG_DOMAIN,
    LOG_TAG,
    'Baked %{public}s target=%{public}d vp=%{public}s actual=%{public}dx%{public}d bytes=%{public}d visible=%{public}d ok=%{public}d',
    kind,
    targetPx,
    canvasVp.toFixed(1),
    actualW,
    actualH,
    imageData.data.byteLength,
    visible ? 1 : 0,
    ok ? 1 : 0
  );
}

function hasVisiblePixels(data: Uint8ClampedArray): boolean {
  // Use a prime pixel stride (997) so sampling never aligns with 1024-wide cell borders.
  const stride = 997 * 4;
  for (let i = 3; i < data.length; i += stride) {
    if (data[i] > 16) {
      return true;
    }
  }
  return false;
}

function bakeNameplate(): void {
  const targetW = 1024;
  const targetH = 160;
  const vpW = toCanvasVp(targetW);
  const vpH = toCanvasVp(targetH);
  const canvas = new OffscreenCanvas(vpW, vpH);
  const ctx = canvas.getContext('2d', new RenderingContextSettings(true));
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, vpW, vpH);
  ctx.save();
  ctx.scale(vpW / targetW, vpH / targetH);
  ctx.fillStyle = '#F0D692';
  ctx.font = 'bold 84vp serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P I A N O V I S', targetW * 0.5, targetH * 0.52);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, vpW, vpH);
  if (!imageData || !imageData.data) {
    return;
  }
  const actualW = imageData.width;
  const actualH = imageData.height;
  const visible = hasVisiblePixels(imageData.data);
  let ok = false;
  if (visible && actualW > 0 && actualH > 0) {
    ok = stage3dSetAtlasPixels('nameplate', actualW, actualH, extractExactRgbaBuffer(imageData.data));
  }
  hilog.info(
    LOG_DOMAIN,
    LOG_TAG,
    'Baked nameplate actual=%{public}dx%{public}d bytes=%{public}d visible=%{public}d ok=%{public}d',
    actualW,
    actualH,
    imageData.data.byteLength,
    visible ? 1 : 0,
    ok ? 1 : 0
  );
}
