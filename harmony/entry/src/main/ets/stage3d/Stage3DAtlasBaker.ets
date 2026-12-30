import { stage3dSetAtlasPixels } from './Stage3DNative';

const NOTE_LETTERS: string[] = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const SOLFEGE_NAMES: string[] = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

function isBlackMidi(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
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
  } catch (_err) {
    // Embedded C++ bitmap font atlas remains active as a safe fallback.
  }
}

function bakeKeyLabelAtlas(solfegeMode: boolean): void {
  const grid = 8;
  const cell = 64;
  const size = grid * cell;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let whiteIndex = 0;
  for (let midi = 21; midi <= 108; midi++) {
    if (isBlackMidi(midi)) {
      continue;
    }
    const col = whiteIndex % grid;
    const row = Math.floor(whiteIndex / grid);
    const cx = col * cell + cell * 0.5;
    const cy = row * cell + cell * 0.5;
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const text = solfegeMode ? SOLFEGE_NAMES[pc] : `${NOTE_LETTERS[pc]}${octave}`;

    ctx.font = solfegeMode ? 'bold 20px sans-serif' : 'bold 22px sans-serif';
    ctx.fillStyle = midi === 60 ? '#B87212' : '#2A2F3A';
    ctx.fillText(text, cx, cy);
    whiteIndex++;
  }

  const imageData = ctx.getImageData(0, 0, size, size);
  if (imageData && imageData.data && imageData.data.buffer && hasVisiblePixels(imageData.data)) {
    const kind = solfegeMode ? 'keyLabelsSolfege' : 'keyLabelsNote';
    stage3dSetAtlasPixels(kind, size, size, imageData.data.buffer);
  }
}

function hasVisiblePixels(data: Uint8ClampedArray): boolean {
  let step = Math.max(4, Math.floor(data.length / 4096) * 4);
  for (let i = 3; i < data.length; i += step) {
    if (data[i] > 16) {
      return true;
    }
  }
  return false;
}

function bakeNameplate(): void {
  const w = 512;
  const h = 96;
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(16, 20, 30, 0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(229, 193, 104, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.fillStyle = '#F2CE74';
  ctx.font = 'bold 44px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P I A N O V I S', w * 0.5, h * 0.52);

  const imageData = ctx.getImageData(0, 0, w, h);
  if (imageData && imageData.data && imageData.data.buffer && hasVisiblePixels(imageData.data)) {
    stage3dSetAtlasPixels('nameplate', w, h, imageData.data.buffer);
  }
}
