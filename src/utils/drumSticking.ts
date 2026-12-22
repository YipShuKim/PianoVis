import type {
  DrumArticulation,
  DrumLimb,
  DrumNotePlan,
  DrumPieceId,
  DrumSongDefinition,
  DrumStickZone,
} from '../types/drums';
import type { NoteEvent, SongDefinition } from '../types/piano';

export interface DrumPieceMeta {
  midi: number;
  labelZh: string;
  labelEn: string;
  shortLabel: string;
  color: string;
  defaultLimb: DrumLimb;
  isFoot: boolean;
  isCymbal: boolean;
}

/**
 * Metadata and visual styling for all 13 canonical GM percussion drum pieces.
 */
export const DRUM_PIECE_META: Readonly<Record<DrumPieceId, DrumPieceMeta>> = {
  kick: {
    midi: 36,
    labelZh: '底鼓',
    labelEn: 'Kick',
    shortLabel: 'BD',
    color: '#e05a47',
    defaultLimb: 'RF',
    isFoot: true,
    isCymbal: false,
  },
  snare: {
    midi: 38,
    labelZh: '军鼓',
    labelEn: 'Snare',
    shortLabel: 'SD',
    color: '#f59e0b',
    defaultLimb: 'LH',
    isFoot: false,
    isCymbal: false,
  },
  rimshot: {
    midi: 37,
    labelZh: '敲鼓边',
    labelEn: 'Cross-Stick',
    shortLabel: 'RS',
    color: '#fbbf24',
    defaultLimb: 'LH',
    isFoot: false,
    isCymbal: false,
  },
  'hihat-closed': {
    midi: 42,
    labelZh: '闭镲',
    labelEn: 'Closed Hi-Hat',
    shortLabel: 'HH',
    color: '#38bdf8',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: true,
  },
  'hihat-open': {
    midi: 46,
    labelZh: '开镲',
    labelEn: 'Open Hi-Hat',
    shortLabel: 'OH',
    color: '#0ea5e9',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: true,
  },
  'hihat-pedal': {
    midi: 44,
    labelZh: '踩镲踏板',
    labelEn: 'Pedal Hi-Hat',
    shortLabel: 'HP',
    color: '#0284c7',
    defaultLimb: 'LF',
    isFoot: true,
    isCymbal: true,
  },
  'tom-high': {
    midi: 48,
    labelZh: '高音通鼓',
    labelEn: 'High Tom',
    shortLabel: 'T1',
    color: '#a78bfa',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: false,
  },
  'tom-mid': {
    midi: 45,
    labelZh: '中音通鼓',
    labelEn: 'Mid Tom',
    shortLabel: 'T2',
    color: '#8b5cf6',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: false,
  },
  'tom-floor': {
    midi: 43,
    labelZh: '落地通鼓',
    labelEn: 'Floor Tom',
    shortLabel: 'FT',
    color: '#7c3aed',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: false,
  },
  'crash-left': {
    midi: 49,
    labelZh: '左吊镲',
    labelEn: 'Crash 1',
    shortLabel: 'C1',
    color: '#34d399',
    defaultLimb: 'LH',
    isFoot: false,
    isCymbal: true,
  },
  'crash-right': {
    midi: 57,
    labelZh: '右吊镲',
    labelEn: 'Crash 2',
    shortLabel: 'C2',
    color: '#10b981',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: true,
  },
  ride: {
    midi: 51,
    labelZh: '叮叮镲',
    labelEn: 'Ride Bow',
    shortLabel: 'RD',
    color: '#eab308',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: true,
  },
  'ride-bell': {
    midi: 53,
    labelZh: '叮叮镲帽',
    labelEn: 'Ride Bell',
    shortLabel: 'RB',
    color: '#facc15',
    defaultLimb: 'RH',
    isFoot: false,
    isCymbal: true,
  },
};

/**
 * Map a General MIDI Channel 10 percussion pitch to the canonical `DrumPieceId`.
 */
export function midiToDrumPiece(midi: number): DrumPieceId {
  switch (Math.round(midi)) {
    case 35:
    case 36:
      return 'kick';
    case 37:
      return 'rimshot';
    case 38:
    case 40:
      return 'snare';
    case 41:
    case 43:
      return 'tom-floor';
    case 42:
      return 'hihat-closed';
    case 44:
      return 'hihat-pedal';
    case 45:
    case 47:
      return 'tom-mid';
    case 46:
      return 'hihat-open';
    case 48:
    case 50:
      return 'tom-high';
    case 49:
    case 52:
    case 55:
      return 'crash-left';
    case 51:
    case 59:
      return 'ride';
    case 53:
      return 'ride-bell';
    case 57:
      return 'crash-right';
    default:
      if (midi <= 36) return 'kick';
      if (midi <= 40) return 'snare';
      if (midi <= 43) return 'tom-floor';
      if (midi <= 47) return 'tom-mid';
      if (midi <= 50) return 'tom-high';
      if (midi <= 54) return 'ride';
      return 'crash-right';
  }
}

/**
 * Horizontal drummer-view ordering from left (-1) to right (+1), used to pick
 * ergonomic sticking when crossing between kit pieces.
 */
const PIECE_HORIZONTAL_ORDER: Readonly<Record<DrumPieceId, number>> = {
  'crash-left': -0.9,
  'hihat-closed': -0.78,
  'hihat-open': -0.78,
  'hihat-pedal': -0.78,
  snare: -0.32,
  rimshot: -0.32,
  'tom-high': -0.05,
  kick: 0,
  'tom-mid': 0.25,
  'tom-floor': 0.65,
  ride: 0.72,
  'ride-bell': 0.74,
  'crash-right': 0.92,
};

function isTom(piece: DrumPieceId): boolean {
  return piece === 'tom-high' || piece === 'tom-mid' || piece === 'tom-floor';
}

function isHiHatStickPiece(piece: DrumPieceId): boolean {
  return piece === 'hihat-closed' || piece === 'hihat-open';
}

function isRightZoneCymbal(piece: DrumPieceId): boolean {
  return piece === 'ride' || piece === 'ride-bell' || piece === 'crash-right';
}

function inferVelocityNormalized(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return Math.max(0.04, Math.min(1, scaled));
}

function inferStickZone(
  piece: DrumPieceId,
  articulation: DrumArticulation,
): DrumStickZone {
  if (piece === 'ride-bell' || articulation === 'bell') return 'bell';
  if (piece === 'rimshot' || articulation === 'cross-stick' || articulation === 'rimshot') {
    return 'rim';
  }
  if (piece === 'crash-left' || piece === 'crash-right' || piece === 'hihat-open') {
    return 'edge';
  }
  if (piece === 'hihat-closed') return 'edge';
  return 'center';
}

function inferArticulation(
  note: NoteEvent,
  piece: DrumPieceId,
  normVelocity: number,
  nextBeatGap: number,
): DrumArticulation {
  const rawArt = note.articulation?.toLowerCase();
  if (
    rawArt === 'accent' ||
    rawArt === 'ghost' ||
    rawArt === 'flam' ||
    rawArt === 'rimshot' ||
    rawArt === 'cross-stick' ||
    rawArt === 'bell' ||
    rawArt === 'open' ||
    rawArt === 'choke' ||
    rawArt === 'roll'
  ) {
    return rawArt;
  }

  if (piece === 'rimshot') return 'cross-stick';
  if (piece === 'ride-bell') return 'bell';
  if (piece === 'hihat-open') return 'open';
  if (piece === 'snare' && normVelocity <= 0.38) return 'ghost';
  if (nextBeatGap > 0 && nextBeatGap <= 0.16 && (piece === 'snare' || isTom(piece))) {
    return 'roll';
  }
  if (normVelocity >= 0.88 && piece !== 'hihat-pedal') return 'accent';
  return 'normal';
}

function assignHandLimbsForSlice(
  handItems: { note: NoteEvent; piece: DrumPieceId; order: number }[],
  prevHand: 'RH' | 'LH' | null,
  prevHandBeat: number,
  prevPieceByHand: { RH: DrumPieceId | null; LH: DrumPieceId | null },
  startBeat: number,
): ('RH' | 'LH')[] {
  const n = handItems.length;
  if (n === 0) return [];

  if (n === 1) {
    const item = handItems[0];
    const dt = startBeat - prevHandBeat;
    const isFast = dt > 1e-4 && dt <= 0.32;
    const piece = item.piece;

    // Cross-stick and snare backbeat naturally default to left hand unless alternating rapidly.
    if (piece === 'rimshot') {
      return ['LH'];
    }
    if (piece === 'ride' || piece === 'ride-bell') {
      if (isFast && prevPieceByHand.RH === piece && prevHand === 'RH') {
        return ['LH'];
      }
      return ['RH'];
    }
    if (piece === 'crash-left') {
      if (isFast && prevHand === 'LH') return ['RH'];
      return ['LH'];
    }
    if (piece === 'crash-right') {
      if (isFast && prevHand === 'RH') return ['LH'];
      return ['RH'];
    }
    if (isHiHatStickPiece(piece)) {
      if (isFast && prevHand === 'RH') return ['LH'];
      return ['RH'];
    }
    if (piece === 'snare') {
      if (isFast && prevHand !== null) {
        return [prevHand === 'RH' ? 'LH' : 'RH'];
      }
      // Single isolated snare defaults to LH in standard right-handed matched grip.
      return ['LH'];
    }
    if (isTom(piece)) {
      if (isFast && prevHand !== null) {
        return [prevHand === 'RH' ? 'LH' : 'RH'];
      }
      const prevPos = prevHand ? prevPieceByHand[prevHand] : null;
      if (prevPos && isTom(prevPos) && dt <= 0.6) {
        const movingRight =
          PIECE_HORIZONTAL_ORDER[piece] > PIECE_HORIZONTAL_ORDER[prevPos];
        const movingLeft =
          PIECE_HORIZONTAL_ORDER[piece] < PIECE_HORIZONTAL_ORDER[prevPos];
        if (movingRight && prevHand === 'LH') return ['RH'];
        if (movingLeft && prevHand === 'RH') return ['LH'];
        return [prevHand === 'RH' ? 'LH' : 'RH'];
      }
      return [piece === 'tom-floor' ? 'RH' : 'RH'];
    }
    return [DRUM_PIECE_META[piece].defaultLimb === 'LH' ? 'LH' : 'RH'];
  }

  // Simultaneous multi-piece slice: sort left-to-right in drummer coordinates so
  // the leftmost hit goes to LH and rightmost hit goes to RH without arm overlap.
  const sortedIndices = handItems
    .map((item, idx) => ({
      idx,
      x: PIECE_HORIZONTAL_ORDER[item.piece],
    }))
    .sort((a, b) => a.x - b.x);

  const result = new Array<'RH' | 'LH'>(n);

  if (n === 2) {
    const leftIdx = sortedIndices[0].idx;
    const rightIdx = sortedIndices[1].idx;
    const leftPiece = handItems[leftIdx].piece;
    const rightPiece = handItems[rightIdx].piece;

    // Classic right-handed hi-hat + snare cross-hand groove:
    // RH crosses over to hi-hat while LH hits snare.
    if (
      (isHiHatStickPiece(leftPiece) && (rightPiece === 'snare' || rightPiece === 'rimshot')) ||
      (isHiHatStickPiece(rightPiece) && (leftPiece === 'snare' || leftPiece === 'rimshot'))
    ) {
      result[leftIdx] = isHiHatStickPiece(leftPiece) ? 'RH' : 'LH';
      result[rightIdx] = isHiHatStickPiece(rightPiece) ? 'RH' : 'LH';
      return result;
    }

    // Left crash + snare: LH hits crash if snare is closer to center, else ergonomic split.
    if (leftPiece === 'crash-left' && rightPiece === 'snare') {
      result[leftIdx] = 'LH';
      result[rightIdx] = 'RH';
      return result;
    }

    // Same piece flam/double: split strictly across LH and RH.
    result[leftIdx] = 'LH';
    result[rightIdx] = 'RH';
    return result;
  }

  // 3+ simultaneous hand notes (rare transcription artifacts): assign alternating
  // hands from rightmost priority cymbals to leftmost snare/hats while keeping
  // both hands represented.
  for (let rank = 0; rank < sortedIndices.length; rank++) {
    const { idx } = sortedIndices[rank];
    const piece = handItems[idx].piece;
    if (isRightZoneCymbal(piece)) {
      result[idx] = 'RH';
    } else if (rank === 0) {
      result[idx] = 'LH';
    } else if (rank === sortedIndices.length - 1) {
      result[idx] = 'RH';
    } else {
      result[idx] = rank % 2 === 0 ? 'LH' : 'RH';
    }
  }
  return result;
}

const SAME_BEAT_EPS = 0.015;

/**
 * Plan limb assignments (RH / LH / RF / LF), articulations, stick contact zones,
 * and continuous hi-hat openness state for every note in a drum score.
 *
 * Guarantees:
 * - Two different simultaneous hand strokes never collide on the same hand (when n === 2).
 * - Fast 16th-note runs alternate cleanly between R and L.
 * - Tom fills travelling left-to-right alternate ergonomically.
 * - Hi-hat pedal / closed / open state is tracked continuously across the score.
 */
export function planDrumPerformance(
  song: SongDefinition | DrumSongDefinition,
): DrumNotePlan[] {
  const notes = song.notes ?? [];
  if (notes.length === 0) return [];

  const indexed = notes
    .map((note, order) => ({
      note,
      order,
      piece: midiToDrumPiece(note.midi),
    }))
    .sort((a, b) => {
      if (Math.abs(a.note.startBeat - b.note.startBeat) > 1e-6) {
        return a.note.startBeat - b.note.startBeat;
      }
      return a.order - b.order;
    });

  // Group simultaneous notes into onset slices.
  const slices: {
    startBeat: number;
    items: { note: NoteEvent; piece: DrumPieceId; order: number }[];
  }[] = [];
  for (const entry of indexed) {
    const last = slices[slices.length - 1];
    if (last && Math.abs(entry.note.startBeat - last.startBeat) <= SAME_BEAT_EPS) {
      last.items.push(entry);
    } else {
      slices.push({ startBeat: entry.note.startBeat, items: [entry] });
    }
  }

  const plans: DrumNotePlan[] = [];
  let prevHand: 'RH' | 'LH' | null = null;
  let prevHandBeat = -999;
  const prevPieceByHand: { RH: DrumPieceId | null; LH: DrumPieceId | null } = {
    RH: null,
    LH: null,
  };
  let currentHiHatOpenness = 0;

  for (let s = 0; s < slices.length; s++) {
    const slice = slices[s];
    const nextSliceBeat = s + 1 < slices.length ? slices[s + 1].startBeat : slice.startBeat + 1;
    const nextBeatGap = Math.max(0, nextSliceBeat - slice.startBeat);

    const hasPedalClose = slice.items.some((i) => i.piece === 'hihat-pedal');
    const hasHiHatClosed = slice.items.some((i) => i.piece === 'hihat-closed');
    const hasHiHatOpen = slice.items.some((i) => i.piece === 'hihat-open');

    if (hasPedalClose || hasHiHatClosed) {
      currentHiHatOpenness = 0;
    } else if (hasHiHatOpen) {
      currentHiHatOpenness = 1;
    }

    const handItems: { note: NoteEvent; piece: DrumPieceId; order: number }[] = [];
    const footItems: { note: NoteEvent; piece: DrumPieceId; order: number }[] = [];

    for (const item of slice.items) {
      if (item.piece === 'kick' || item.piece === 'hihat-pedal') {
        footItems.push(item);
      } else {
        handItems.push(item);
      }
    }

    for (const item of footItems) {
      const normV = inferVelocityNormalized(item.note.velocity);
      const limb: DrumLimb = item.piece === 'kick' ? 'RF' : 'LF';
      const articulation = inferArticulation(item.note, item.piece, normV, nextBeatGap);
      plans.push({
        noteId: item.note.id,
        midi: item.note.midi,
        startBeat: item.note.startBeat,
        durationBeats: Math.max(0.0625, item.note.durationBeats),
        velocity: item.note.velocity,
        piece: item.piece,
        limb,
        articulation,
        hihatOpenness: item.piece === 'hihat-pedal' ? 0 : currentHiHatOpenness,
        stickZone: 'center',
        isGhost: articulation === 'ghost' ? true : undefined,
        isAccent: articulation === 'accent' ? true : undefined,
      });
    }

    if (handItems.length > 0) {
      const limbs = assignHandLimbsForSlice(
        handItems,
        prevHand,
        prevHandBeat,
        prevPieceByHand,
        slice.startBeat,
      );

      for (let i = 0; i < handItems.length; i++) {
        const item = handItems[i];
        const limb = limbs[i];
        const normV = inferVelocityNormalized(item.note.velocity);
        const articulation = inferArticulation(
          item.note,
          item.piece,
          normV,
          nextBeatGap,
        );
        const hihatOpenness =
          item.piece === 'hihat-open'
            ? 1
            : item.piece === 'hihat-closed'
              ? 0
              : currentHiHatOpenness;

        plans.push({
          noteId: item.note.id,
          midi: item.note.midi,
          startBeat: item.note.startBeat,
          durationBeats: Math.max(0.0625, item.note.durationBeats),
          velocity: item.note.velocity,
          piece: item.piece,
          limb,
          articulation,
          hihatOpenness,
          stickZone: inferStickZone(item.piece, articulation),
          isGhost: articulation === 'ghost' ? true : undefined,
          isAccent: articulation === 'accent' ? true : undefined,
        });

        prevPieceByHand[limb] = item.piece;
      }

      if (handItems.length === 1) {
        prevHand = limbs[0];
      } else {
        // After a simultaneous hit, remember the limb on the more active/right piece.
        prevHand = limbs.includes('RH') ? 'RH' : 'LH';
      }
      prevHandBeat = slice.startBeat;
    }
  }

  return plans.sort((a, b) => {
    if (Math.abs(a.startBeat - b.startBeat) > 1e-6) {
      return a.startBeat - b.startBeat;
    }
    return a.midi - b.midi;
  });
}
