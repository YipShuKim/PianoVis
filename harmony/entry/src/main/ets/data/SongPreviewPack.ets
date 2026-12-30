import { PreviewChord, PreviewNote, SongPreview } from '../model/PianoModels';

export class SongPreviewPack {
  static readonly X_MAX: number = 4095.0;

  /**
   * Decodes PianoVis's 4-column planar preview note buffer (4 bytes per note).
   */
  static decodePlanarNotes(blob: Uint8Array, noteCount: number): PreviewNote[] {
    if (noteCount < 0) {
      throw new Error(`Invalid preview noteCount: ${noteCount}`);
    }
    if (noteCount === 0) {
      return [];
    }
    if (blob.byteLength < noteCount * 4) {
      throw new Error(`Preview notes_blob truncated: expected >= ${noteCount * 4}, got ${blob.byteLength}`);
    }

    const notes: PreviewNote[] = [];
    let accumX = 0;
    const col1Base = noteCount;
    const col2Base = noteCount * 2;
    const col3Base = noteCount * 3;

    for (let idx = 0; idx < noteCount; idx++) {
      const deltaLow = blob[idx];
      const flags = blob[col1Base + idx];
      accumX += deltaLow + ((flags & 0x0F) << 8);
      const widthRoot = blob[col2Base + idx] / 255.0;
      const midi = blob[col3Base + idx];
      if (midi > 127) {
        throw new Error(`Invalid MIDI pitch ${midi} at preview note ${idx}`);
      }
      notes.push({
        xNorm: accumX / SongPreviewPack.X_MAX,
        widthNorm: widthRoot * widthRoot,
        midi,
        isRightHand: (flags & 16) !== 0,
        isLead: (flags & 32) !== 0,
        velocityTier: flags >> 6
      });
    }
    return notes;
  }

  /**
   * Decodes chord overlay JSON stored as `[[xByte, "Cmaj7"], ...]`.
   */
  static decodeChordsJSON(jsonString: string): PreviewChord[] {
    const trimmed = jsonString.trim();
    if (trimmed.length === 0) {
      return [];
    }
    try {
      const parsed: Object | null = JSON.parse(trimmed) as Object | null;
      if (!Array.isArray(parsed)) {
        return [];
      }
      const chords: PreviewChord[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const pair: Object | null = parsed[i] as Object | null;
        if (!Array.isArray(pair) || pair.length < 2) {
          continue;
        }
        const xVal: Object | null = pair[0] as Object | null;
        const symVal: Object | null = pair[1] as Object | null;
        if (typeof xVal !== 'number' || typeof symVal !== 'string') {
          continue;
        }
        if (!Number.isFinite(xVal) || xVal < 0 || xVal > 255) {
          continue;
        }
        if (symVal.length === 0 || symVal.indexOf('\0') >= 0) {
          continue;
        }
        chords.push({
          xNorm: xVal / 255.0,
          symbol: symVal
        });
      }
      return chords;
    } catch {
      return [];
    }
  }

  static fromRow(
    songId: string,
    startSec: number,
    endSec: number,
    totalSec: number,
    beatsPerMeasure: number,
    startBeat: number,
    endBeat: number,
    pickupBeats: number,
    minMidi: number,
    maxMidi: number,
    noteCount: number,
    notesBlob: Uint8Array,
    chordsJson: string
  ): SongPreview {
    return {
      songId,
      startSec,
      endSec,
      totalSec,
      beatsPerMeasure,
      startBeat,
      endBeat,
      pickupBeats,
      minMidi: Math.max(0, Math.min(127, Math.trunc(minMidi))),
      maxMidi: Math.max(0, Math.min(127, Math.trunc(maxMidi))),
      notes: SongPreviewPack.decodePlanarNotes(notesBlob, noteCount),
      chords: SongPreviewPack.decodeChordsJSON(chordsJson)
    };
  }
}
