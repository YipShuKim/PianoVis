import { MusicTheory } from '../model/MusicTheory';
import { Hand, KeySignature, noteEndBeat, NoteEvent, PedalEvent } from '../model/PianoModels';

export enum ChordGroupHand {
  Left = 'left',
  Right = 'right',
  Both = 'both'
}

export interface ChordSymbolGroup {
  hand: ChordGroupHand;
  startBeat: number;
  anchorId: string;
  memberIds: Set<string>;
  symbol: string;
  centerX: number;
  width: number;
}

export interface ChordSymbolLookup {
  byNoteId: Map<string, ChordSymbolGroup>;
  singleHandByNoteId: Map<string, ChordSymbolGroup>;
  combined: ChordSymbolGroup[];
}

export function createEmptyChordSymbolLookup(): ChordSymbolLookup {
  return {
    byNoteId: new Map<string, ChordSymbolGroup>(),
    singleHandByNoteId: new Map<string, ChordSymbolGroup>(),
    combined: []
  };
}

interface ChordTemplate {
  suffix: string;
  intervals: ReadonlyArray<number>;
}

interface ChordCandidate {
  root: number;
  suffix: string;
}

interface RolledCluster {
  hand: Hand;
  minStart: number;
  notes: NoteEvent[];
}

interface TrackedSoundingNote {
  note: NoteEvent;
  physicalEnd: number;
  pedalEnd: number;
  pedalEligible: boolean;
}

const SHARP_PITCH_NAMES: ReadonlyArray<string> = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

const FLAT_PITCH_NAMES: ReadonlyArray<string> = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'
];

const CHORD_TEMPLATES: ReadonlyArray<ChordTemplate> = [
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  { suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { suffix: 'mMaj7', intervals: [0, 3, 7, 11] },
  { suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: 'add9', intervals: [0, 2, 4, 7] },
  { suffix: 'madd9', intervals: [0, 2, 3, 7] },
  { suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { suffix: 'maj9', intervals: [0, 2, 4, 7, 11] },
  { suffix: 'm9', intervals: [0, 2, 3, 7, 10] },
  // Seventh shells without fifth (non-dominant shells match in root position only)
  { suffix: '7', intervals: [0, 4, 10] },
  { suffix: 'maj7', intervals: [0, 4, 11] },
  { suffix: 'm7', intervals: [0, 3, 10] },
  { suffix: 'mMaj7', intervals: [0, 3, 11] }
];

const TRANSIENT_COLOR_SUFFIXES: ReadonlySet<string> = new Set<string>([
  'sus2', 'sus4', '7sus4', 'add9', 'madd9', '6', 'm6', 'aug', 'dim'
]);

function buildShellMasks(): Set<number> {
  const masks = new Set<number>();
  for (let t = 21; t < CHORD_TEMPLATES.length; t++) {
    const template = CHORD_TEMPLATES[t];
    for (let root = 0; root < 12; root++) {
      let mask = 0;
      for (let i = 0; i < template.intervals.length; i++) {
        mask |= 1 << ((root + template.intervals[i]) % 12);
      }
      masks.add(mask);
    }
  }
  return masks;
}

function buildCandidatesByMask(): Map<number, ChordCandidate[]> {
  const table = new Map<number, ChordCandidate[]>();
  for (let t = 0; t < CHORD_TEMPLATES.length; t++) {
    const template = CHORD_TEMPLATES[t];
    for (let root = 0; root < 12; root++) {
      let mask = 0;
      for (let i = 0; i < template.intervals.length; i++) {
        mask |= 1 << ((root + template.intervals[i]) % 12);
      }
      let list = table.get(mask);
      if (list === undefined) {
        list = [];
        table.set(mask, list);
      }
      list.push({ root, suffix: template.suffix });
    }
  }
  return table;
}

const ROOT_POSITION_ONLY_SHELL_MASKS: Set<number> = buildShellMasks();
const CANDIDATES_BY_MASK: Map<number, ChordCandidate[]> = buildCandidatesByMask();

/**
 * Pure ArkTS 1:1 port of iOS `ChordSymbolDetector` / web `chordSymbol.ts`.
 */
export class ChordSymbolDetector {
  private static readonly BEAT_EPS: number = 1e-6;
  private static readonly HAND_ANCHOR_WINDOW_BEATS: number = 0.06;
  private static readonly ROLLED_MAX_STEP_BEATS: number = 0.14;
  private static readonly ROLLED_MAX_SPREAD_BEATS: number = 0.30;
  private static readonly ROLLED_MAX_END_DIFF_BEATS: number = 0.25;
  private static readonly ROLLED_MIN_OVERLAP_BEATS: number = 0.20;
  private static readonly SHORT_PASSING_MAX_BEATS: number = 0.50;
  private static readonly SUSTAINED_COLOR_MIN_BEATS: number = 0.75;
  private static readonly OFFBEAT_TOLERANCE: number = 0.08;
  private static readonly SYNCOPATED_PEDAL_MAX_LAG: number = 0.65;
  private static readonly PEDAL_DIRECT_TOUCH_TOLERANCE: number = 0.025;

  static detectChordSymbol(
    midis: ReadonlyArray<number>,
    keySignature?: KeySignature,
    bassMidiOverride?: number
  ): string | undefined {
    const countWithOverride = midis.length + (bassMidiOverride !== undefined ? 1 : 0);
    if (countWithOverride < 3) {
      return undefined;
    }

    let mask = 0;
    let bass = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < midis.length; i++) {
      const m = midis[i];
      mask |= 1 << ChordSymbolDetector.toPitchClass(m);
      if (m < bass) {
        bass = m;
      }
    }
    if (bassMidiOverride !== undefined) {
      mask |= 1 << ChordSymbolDetector.toPitchClass(bassMidiOverride);
      if (bassMidiOverride < bass) {
        bass = bassMidiOverride;
      }
    }

    const matches = CANDIDATES_BY_MASK.get(mask);
    if (matches === undefined || matches.length === 0) {
      return undefined;
    }
    const bassPc = ChordSymbolDetector.toPitchClass(bass);
    const names = (keySignature?.sharps ?? 0) < 0 ? FLAT_PITCH_NAMES : SHARP_PITCH_NAMES;

    for (let i = 0; i < matches.length; i++) {
      if (matches[i].root === bassPc) {
        return names[bassPc] + matches[i].suffix;
      }
    }
    if (ROOT_POSITION_ONLY_SHELL_MASKS.has(mask)) {
      return undefined;
    }

    const best = matches[0];
    const quality = (best.suffix === 'm7' && (best.root + 10) % 12 === bassPc) ? 'm' : best.suffix;
    return `${names[best.root]}${quality}/${names[bassPc]}`;
  }

  static buildLookup(
    notes: ReadonlyArray<NoteEvent>,
    keySignature: KeySignature,
    pedalEvents: ReadonlyArray<PedalEvent> = []
  ): ChordSymbolLookup {
    if (notes.length === 0) {
      return createEmptyChordSymbolLookup();
    }

    const byNoteId = new Map<string, ChordSymbolGroup>();
    const singleHandByNoteId = new Map<string, ChordSymbolGroup>();
    const combined: ChordSymbolGroup[] = [];

    const windowBeats = ChordSymbolDetector.HAND_ANCHOR_WINDOW_BEATS + 1e-9;
    const sorted = notes.slice().sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });
    const pedals = ChordSymbolDetector.normalizePedals(pedalEvents);
    const pedalEndById = ChordSymbolDetector.computePedalEnds(sorted, pedals);

    const leftNotes: NoteEvent[] = [];
    const rightNotes: NoteEvent[] = [];
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].hand === Hand.Left) {
        leftNotes.push(sorted[i]);
      } else {
        rightNotes.push(sorted[i]);
      }
    }

    const clusters = ChordSymbolDetector.groupSameHandRolledOnsets(leftNotes, Hand.Left);
    const rightClusters = ChordSymbolDetector.groupSameHandRolledOnsets(rightNotes, Hand.Right);
    for (let i = 0; i < rightClusters.length; i++) {
      clusters.push(rightClusters[i]);
    }
    clusters.sort((a, b) => {
      if (a.minStart !== b.minStart) {
        return a.minStart - b.minStart;
      }
      return (a.hand === Hand.Left ? 0 : 1) - (b.hand === Hand.Left ? 0 : 1);
    });

    const onsets: NoteEvent[][] = [];
    for (let i = 0; i < clusters.length; i++) {
      onsets.push(clusters[i].notes);
    }

    let tracked: TrackedSoundingNote[] = [];
    let lastHarmonizedBassPc = -1;
    let lastHarmonizedBassMidi = Number.MAX_SAFE_INTEGER;

    let idx = 0;
    while (idx < onsets.length) {
      const first = onsets[idx];
      if (first.length === 0) {
        idx++;
        continue;
      }
      const anchor = first[0];
      const firstLast = first[first.length - 1];
      const beat = anchor.startBeat;
      const firstMaxStart = firstLast.startBeat;
      const next: NoteEvent[] | undefined = (idx + 1 < onsets.length) ? onsets[idx + 1] : undefined;
      const nextMaxStart = next !== undefined && next.length > 0 ? next[next.length - 1].startBeat : Infinity;
      const eitherRolled = firstMaxStart > beat + windowBeats
        || (next !== undefined && next.length > 0 && nextMaxStart > next[0].startBeat + windowBeats);

      let simultaneous = false;
      if (next !== undefined && next.length > 0) {
        simultaneous = nextMaxStart <= beat + windowBeats
          || (eitherRolled
            && next[0].hand !== anchor.hand
            && next[0].startBeat <= firstMaxStart + windowBeats
            && nextMaxStart <= beat + 0.32 + 1e-9);
      }

      const attacks: NoteEvent[][] = [];
      if (simultaneous && next !== undefined) {
        attacks.push(first);
        attacks.push(next);
        idx += 2;
      } else {
        attacks.push(first);
        idx += 1;
      }

      const keptTracked: TrackedSoundingNote[] = [];
      for (let i = 0; i < tracked.length; i++) {
        const item = tracked[i];
        if (item.physicalEnd > beat + 1e-9 || (item.pedalEligible && item.pedalEnd > beat + 1e-9)) {
          keptTracked.push(item);
        }
      }
      tracked = keptTracked;

      const freshNotes: NoteEvent[] = [];
      const freshLeftNotes: NoteEvent[] = [];
      for (let a = 0; a < attacks.length; a++) {
        const atk = attacks[a];
        for (let k = 0; k < atk.length; k++) {
          freshNotes.push(atk[k]);
          if (atk[k].hand === Hand.Left) {
            freshLeftNotes.push(atk[k]);
          }
        }
      }

      if (freshLeftNotes.length > 0) {
        const freshLeftMin = ChordSymbolDetector.minMidi(freshLeftNotes);
        let pedaledOnlyLeftMin = Number.MAX_SAFE_INTEGER;
        for (let i = 0; i < tracked.length; i++) {
          const item = tracked[i];
          if (item.note.hand === Hand.Left && item.physicalEnd <= beat + 1e-9 && item.note.midi < pedaledOnlyLeftMin) {
            pedaledOnlyLeftMin = item.note.midi;
          }
        }
        if (freshLeftMin < pedaledOnlyLeftMin) {
          const physOnly: TrackedSoundingNote[] = [];
          for (let i = 0; i < tracked.length; i++) {
            if (tracked[i].physicalEnd > beat + 1e-9) {
              physOnly.push(tracked[i]);
            }
          }
          tracked = physOnly;
        }
      }

      const soundingContextNotes: NoteEvent[] = [];
      const allSoundingNotes: NoteEvent[] = [];
      for (let i = 0; i < tracked.length; i++) {
        soundingContextNotes.push(tracked[i].note);
        allSoundingNotes.push(tracked[i].note);
      }
      for (let i = 0; i < freshNotes.length; i++) {
        allSoundingNotes.push(freshNotes[i]);
      }

      const trueBassMidi = ChordSymbolDetector.minMidi(allSoundingNotes);
      const trueBassPc = ChordSymbolDetector.toPitchClass(trueBassMidi);
      let freshHasLowerBass = false;
      for (let i = 0; i < freshLeftNotes.length; i++) {
        if (freshLeftNotes[i].midi <= trueBassMidi) {
          freshHasLowerBass = true;
          break;
        }
      }
      const bassChanged = trueBassMidi !== lastHarmonizedBassMidi
        || trueBassPc !== lastHarmonizedBassPc
        || freshHasLowerBass;

      let recognized = false;
      for (let a = 0; a < attacks.length; a++) {
        const attack = attacks[a];
        if (attack.length === 0) {
          continue;
        }
        const attackAnchor = attack[0];
        const attackHand = attackAnchor.hand === Hand.Left ? ChordGroupHand.Left : ChordGroupHand.Right;
        const singleGroup = ChordSymbolDetector.recognize(attack, attackAnchor, attackHand, keySignature, undefined);
        if (singleGroup !== undefined) {
          singleGroup.memberIds.forEach((memberId: string) => {
            singleHandByNoteId.set(memberId, singleGroup);
          });

          const attackMinMidi = ChordSymbolDetector.minMidi(attack);
          let twoHandGroup: ChordSymbolGroup | undefined = singleGroup;
          if (trueBassMidi < attackMinMidi) {
            twoHandGroup = ChordSymbolDetector.recognize(attack, attackAnchor, attackHand, keySignature, trueBassMidi);
            if (twoHandGroup === undefined) {
              const allMidis = allSoundingNotes.map((n: NoteEvent): number => n.midi);
              const fullSymbol = ChordSymbolDetector.detectChordSymbol(allMidis, keySignature, undefined);
              if (fullSymbol !== undefined) {
                twoHandGroup = ChordSymbolDetector.makeGroup(attack, attackAnchor, attackHand, fullSymbol);
              }
            }
            if (twoHandGroup !== undefined
              && ChordSymbolDetector.isTransientColorSymbol(twoHandGroup.symbol)
              && !ChordSymbolDetector.isSubstantialColorAttack(beat, freshNotes, simultaneous, twoHandGroup.symbol)) {
              twoHandGroup = undefined;
            }
          }

          if (twoHandGroup !== undefined) {
            const resolved = twoHandGroup;
            resolved.memberIds.forEach((memberId: string) => {
              byNoteId.set(memberId, resolved);
            });
            recognized = true;
            lastHarmonizedBassMidi = trueBassMidi;
            lastHarmonizedBassPc = trueBassPc;
          }
        }
      }

      const hasContext = soundingContextNotes.length > 0;
      if (!recognized && (simultaneous || hasContext)) {
        const isShortSingleRightPassing = !simultaneous
          && freshNotes.length === 1
          && freshNotes[0].hand === Hand.Right
          && freshNotes[0].durationBeats <= ChordSymbolDetector.SHORT_PASSING_MAX_BEATS + ChordSymbolDetector.BEAT_EPS;

        const suppressStaticMelodyFlicker = isShortSingleRightPassing
          && !bassChanged
          && lastHarmonizedBassPc === trueBassPc;

        if (!suppressStaticMelodyFlicker) {
          const freshMinMidi = ChordSymbolDetector.minMidi(freshNotes);
          const bassOverride = trueBassMidi < freshMinMidi ? trueBassMidi : undefined;
          let joint: ChordSymbolGroup | undefined = undefined;

          if (simultaneous && bassOverride === undefined && freshNotes.length >= 3) {
            const sym = ChordSymbolDetector.detectChordSymbol(
              freshNotes.map((n: NoteEvent): number => n.midi),
              keySignature,
              undefined
            );
            if (sym !== undefined) {
              joint = ChordSymbolDetector.makeGroup(freshNotes, anchor, ChordGroupHand.Both, sym);
            }
          }

          if (joint === undefined && hasContext) {
            let memberNotes = allSoundingNotes;
            let sym = ChordSymbolDetector.detectChordSymbol(
              allSoundingNotes.map((n: NoteEvent): number => n.midi),
              keySignature,
              undefined
            );

            if (sym === undefined || ChordSymbolDetector.isTransientColorSymbol(sym)) {
              const leftAndFresh: NoteEvent[] = [];
              for (let i = 0; i < soundingContextNotes.length; i++) {
                if (soundingContextNotes[i].hand === Hand.Left) {
                  leftAndFresh.push(soundingContextNotes[i]);
                }
              }
              for (let i = 0; i < freshNotes.length; i++) {
                leftAndFresh.push(freshNotes[i]);
              }
              if (leftAndFresh.length >= 3) {
                const cleanSym = ChordSymbolDetector.detectChordSymbol(
                  leftAndFresh.map((n: NoteEvent): number => n.midi),
                  keySignature,
                  undefined
                );
                if (cleanSym !== undefined && (sym === undefined || !ChordSymbolDetector.isTransientColorSymbol(cleanSym))) {
                  sym = cleanSym;
                  memberNotes = leftAndFresh;
                }
              }
            }

            if ((sym === undefined || ChordSymbolDetector.isTransientColorSymbol(sym)) && freshLeftNotes.length > 0) {
              const leftOnly: NoteEvent[] = [];
              for (let i = 0; i < soundingContextNotes.length; i++) {
                if (soundingContextNotes[i].hand === Hand.Left) {
                  leftOnly.push(soundingContextNotes[i]);
                }
              }
              for (let i = 0; i < freshLeftNotes.length; i++) {
                leftOnly.push(freshLeftNotes[i]);
              }
              if (leftOnly.length >= 3) {
                const leftSym = ChordSymbolDetector.detectChordSymbol(
                  leftOnly.map((n: NoteEvent): number => n.midi),
                  keySignature,
                  undefined
                );
                if (leftSym !== undefined) {
                  sym = leftSym;
                  memberNotes = leftOnly;
                }
              }
            }

            if (sym !== undefined && memberNotes.length > 0) {
              const firstHand = memberNotes[0].hand;
              let allSameHand = true;
              for (let i = 1; i < memberNotes.length; i++) {
                if (memberNotes[i].hand !== firstHand) {
                  allSameHand = false;
                  break;
                }
              }
              const groupHand = allSameHand
                ? (firstHand === Hand.Left ? ChordGroupHand.Left : ChordGroupHand.Right)
                : ChordGroupHand.Both;
              joint = ChordSymbolDetector.makeGroup(memberNotes, anchor, groupHand, sym);
            }
          }

          if (joint !== undefined
            && ChordSymbolDetector.isTransientColorSymbol(joint.symbol)
            && !ChordSymbolDetector.isSubstantialColorAttack(beat, freshNotes, simultaneous, joint.symbol)) {
            joint = undefined;
          }

          if (joint !== undefined) {
            combined.push(joint);
            lastHarmonizedBassMidi = trueBassMidi;
            lastHarmonizedBassPc = trueBassPc;
          }
        }
      }

      for (let a = 0; a < attacks.length; a++) {
        const attack = attacks[a];
        const isMultiNoteRight = attack.length >= 2 && attack[0].hand === Hand.Right;
        for (let k = 0; k < attack.length; k++) {
          const note = attack[k];
          const physicalEnd = note.startBeat + note.durationBeats;
          const pedalEnd = pedalEndById.get(note.id) ?? physicalEnd;
          const pedalEligible = note.hand === Hand.Left
            || isMultiNoteRight
            || note.durationBeats >= ChordSymbolDetector.SUSTAINED_COLOR_MIN_BEATS - ChordSymbolDetector.BEAT_EPS;
          tracked.push({ note, physicalEnd, pedalEnd, pedalEligible });
        }
      }
    }

    return { byNoteId, singleHandByNoteId, combined };
  }

  private static toPitchClass(midi: number): number {
    return ((midi % 12) + 12) % 12;
  }

  private static minMidi(notes: ReadonlyArray<NoteEvent>): number {
    let result = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < notes.length; i++) {
      if (notes[i].midi < result) {
        result = notes[i].midi;
      }
    }
    return result;
  }

  private static extractChordSuffix(symbol: string): string {
    const slashIdx = symbol.indexOf('/');
    const base = slashIdx >= 0 ? symbol.slice(0, slashIdx) : symbol;
    let cursor = 0;
    if (cursor < base.length) {
      const ch = base.charAt(cursor);
      if (ch >= 'A' && ch <= 'G') {
        cursor++;
        if (cursor < base.length && (base.charAt(cursor) === '#' || base.charAt(cursor) === 'b')) {
          cursor++;
        }
      }
    }
    return base.slice(cursor);
  }

  private static isTransientColorSymbol(symbol: string): boolean {
    return TRANSIENT_COLOR_SUFFIXES.has(ChordSymbolDetector.extractChordSuffix(symbol));
  }

  private static isOffbeat(beat: number): boolean {
    return Math.abs(beat - Math.round(beat)) > ChordSymbolDetector.OFFBEAT_TOLERANCE;
  }

  private static isSubstantialColorAttack(
    beat: number,
    fresh: ReadonlyArray<NoteEvent>,
    simultaneous: boolean,
    symbol: string
  ): boolean {
    let maxDur = 0.0;
    let minDur = Infinity;
    for (let i = 0; i < fresh.length; i++) {
      const dur = fresh[i].durationBeats;
      if (dur > maxDur) {
        maxDur = dur;
      }
      if (dur < minDur) {
        minDur = dur;
      }
    }
    const isSlash = symbol.indexOf('/') >= 0;
    if (!isSlash && fresh.length >= 3 && minDur >= 0.45 - ChordSymbolDetector.BEAT_EPS && maxDur >= 0.50 - ChordSymbolDetector.BEAT_EPS) {
      return true;
    }
    let hasRight = false;
    let rightSustained = false;
    for (let i = 0; i < fresh.length; i++) {
      if (fresh[i].hand === Hand.Right) {
        hasRight = true;
        if (fresh[i].durationBeats >= ChordSymbolDetector.SUSTAINED_COLOR_MIN_BEATS - ChordSymbolDetector.BEAT_EPS) {
          rightSustained = true;
        }
      }
    }
    const melodySustained = hasRight ? rightSustained : (maxDur >= ChordSymbolDetector.SUSTAINED_COLOR_MIN_BEATS - ChordSymbolDetector.BEAT_EPS);
    if (melodySustained && (!ChordSymbolDetector.isOffbeat(beat) || fresh.length >= 3)) {
      return true;
    }
    if (simultaneous && !ChordSymbolDetector.isOffbeat(beat) && minDur >= ChordSymbolDetector.SUSTAINED_COLOR_MIN_BEATS - ChordSymbolDetector.BEAT_EPS) {
      return true;
    }
    return false;
  }

  private static normalizePedals(pedalEvents: ReadonlyArray<PedalEvent>): PedalEvent[] {
    if (pedalEvents.length === 0) {
      return [];
    }
    const valid: PedalEvent[] = [];
    for (let i = 0; i < pedalEvents.length; i++) {
      const p = pedalEvents[i];
      if (Number.isFinite(p.startBeat) && Number.isFinite(p.endBeat) && p.endBeat > p.startBeat + ChordSymbolDetector.BEAT_EPS) {
        valid.push(p);
      }
    }
    valid.sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.endBeat - b.endBeat;
    });
    if (valid.length <= 1) {
      return valid;
    }
    const merged: PedalEvent[] = [valid[0]];
    for (let i = 1; i < valid.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = valid[i];
      if (cur.startBeat <= prev.endBeat + ChordSymbolDetector.BEAT_EPS) {
        merged[merged.length - 1] = {
          startBeat: prev.startBeat,
          endBeat: Math.max(prev.endBeat, cur.endBeat)
        };
      } else {
        merged.push(cur);
      }
    }
    return merged;
  }

  private static computePedalEnds(
    sortedNotes: ReadonlyArray<NoteEvent>,
    pedals: ReadonlyArray<PedalEvent>
  ): Map<string, number> {
    const result = new Map<string, number>();
    if (pedals.length === 0) {
      return result;
    }
    const leftNotes: NoteEvent[] = [];
    for (let i = 0; i < sortedNotes.length; i++) {
      if (sortedNotes[i].hand === Hand.Left) {
        leftNotes.push(sortedNotes[i]);
      }
    }
    let pedalCursor = 0;
    for (let i = 0; i < sortedNotes.length; i++) {
      const note = sortedNotes[i];
      const start = note.startBeat;
      const end = start + note.durationBeats;
      while (pedalCursor < pedals.length && pedals[pedalCursor].endBeat <= start + ChordSymbolDetector.BEAT_EPS) {
        pedalCursor++;
      }

      let extendedEnd = end;
      let directlyCaptured = false;
      let pIdx = pedalCursor;
      while (pIdx < pedals.length) {
        const p = pedals[pIdx];
        if (p.startBeat > end + ChordSymbolDetector.PEDAL_DIRECT_TOUCH_TOLERANCE) {
          break;
        }
        if (p.endBeat > start + ChordSymbolDetector.BEAT_EPS) {
          extendedEnd = Math.max(extendedEnd, p.endBeat);
          directlyCaptured = true;
        }
        pIdx++;
      }

      if (!directlyCaptured && note.hand === Hand.Left && pedalCursor < pedals.length) {
        const nextPedal = pedals[pedalCursor];
        const prevPedalEnd = pedalCursor > 0 ? pedals[pedalCursor - 1].endBeat : -Infinity;
        const lag = nextPedal.startBeat - start;
        if (lag > 0
          && lag <= ChordSymbolDetector.SYNCOPATED_PEDAL_MAX_LAG + ChordSymbolDetector.BEAT_EPS
          && prevPedalEnd <= start + 0.05 + ChordSymbolDetector.BEAT_EPS) {
          let supersededByLowerBass = false;
          for (let j = 0; j < leftNotes.length; j++) {
            const other = leftNotes[j];
            if (other.startBeat <= start + ChordSymbolDetector.BEAT_EPS) {
              continue;
            }
            if (other.startBeat > nextPedal.startBeat + ChordSymbolDetector.BEAT_EPS) {
              break;
            }
            if (other.midi <= note.midi) {
              supersededByLowerBass = true;
              break;
            }
          }
          if (!supersededByLowerBass) {
            extendedEnd = Math.max(extendedEnd, nextPedal.endBeat);
          }
        }
      }

      if (extendedEnd > end + ChordSymbolDetector.BEAT_EPS) {
        result.set(note.id, extendedEnd);
      }
    }
    return result;
  }

  private static makeGroup(
    notes: ReadonlyArray<NoteEvent>,
    anchor: NoteEvent,
    hand: ChordGroupHand,
    symbol: string
  ): ChordSymbolGroup {
    let loMidi = Number.MAX_SAFE_INTEGER;
    let hiMidi = Number.MIN_SAFE_INTEGER;
    const memberIds = new Set<string>();
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.midi < loMidi) {
        loMidi = n.midi;
      }
      if (n.midi > hiMidi) {
        hiMidi = n.midi;
      }
      memberIds.add(n.id);
    }
    const loSpec = MusicTheory.keyGeometrySpec(loMidi);
    const hiSpec = MusicTheory.keyGeometrySpec(hiMidi);
    const leftEdge = loSpec.x - loSpec.width * 0.5;
    const rightEdge = hiSpec.x + hiSpec.width * 0.5;
    return {
      hand,
      startBeat: anchor.startBeat,
      anchorId: anchor.id,
      memberIds,
      symbol,
      centerX: (leftEdge + rightEdge) * 0.5,
      width: Math.max(0.24, rightEdge - leftEdge)
    };
  }

  private static recognize(
    notes: ReadonlyArray<NoteEvent>,
    anchor: NoteEvent,
    hand: ChordGroupHand,
    keySignature: KeySignature,
    bassMidiOverride?: number
  ): ChordSymbolGroup | undefined {
    const countWithOverride = notes.length + (bassMidiOverride !== undefined ? 1 : 0);
    if (countWithOverride < 3) {
      return undefined;
    }
    const symbol = ChordSymbolDetector.detectChordSymbol(
      notes.map((n: NoteEvent): number => n.midi),
      keySignature,
      bassMidiOverride
    );
    if (symbol === undefined) {
      return undefined;
    }
    return ChordSymbolDetector.makeGroup(notes, anchor, hand, symbol);
  }

  private static groupSameHandRolledOnsets(sortedHandNotes: ReadonlyArray<NoteEvent>, hand: Hand): RolledCluster[] {
    if (sortedHandNotes.length === 0) {
      return [];
    }

    const buckets: NoteEvent[][] = [];
    let idx = 0;
    while (idx < sortedHandNotes.length) {
      const start = sortedHandNotes[idx].startBeat;
      const bucket: NoteEvent[] = [];
      while (idx < sortedHandNotes.length
        && sortedHandNotes[idx].startBeat - start <= ChordSymbolDetector.HAND_ANCHOR_WINDOW_BEATS + ChordSymbolDetector.BEAT_EPS) {
        bucket.push(sortedHandNotes[idx]);
        idx++;
      }
      buckets.push(bucket);
    }

    const clusters: RolledCluster[] = [];
    let bIdx = 0;
    while (bIdx < buckets.length) {
      const first = buckets[bIdx];
      const notes = first.slice();
      const minStart = first[0].startBeat;
      let maxStart = first[first.length - 1].startBeat;
      let minMidi = Number.MAX_SAFE_INTEGER;
      let maxMidi = Number.MIN_SAFE_INTEGER;
      let minEnd = Infinity;
      let maxEnd = -Infinity;
      for (let i = 0; i < first.length; i++) {
        const n = first[i];
        minMidi = Math.min(minMidi, n.midi);
        maxMidi = Math.max(maxMidi, n.midi);
        minEnd = Math.min(minEnd, noteEndBeat(n));
        maxEnd = Math.max(maxEnd, noteEndBeat(n));
      }

      let nextIdx = bIdx + 1;
      while (nextIdx < buckets.length) {
        const candidate = buckets[nextIdx];
        const bMinStart = candidate[0].startBeat;
        const bMaxStart = candidate[candidate.length - 1].startBeat;
        const step = bMinStart - maxStart;
        const spread = bMaxStart - minStart;
        if (step > ChordSymbolDetector.ROLLED_MAX_STEP_BEATS + ChordSymbolDetector.BEAT_EPS
          || spread > ChordSymbolDetector.ROLLED_MAX_SPREAD_BEATS + ChordSymbolDetector.BEAT_EPS) {
          break;
        }

        let repeatedPitch = false;
        for (let ci = 0; ci < candidate.length && !repeatedPitch; ci++) {
          for (let ni = 0; ni < notes.length; ni++) {
            if (notes[ni].midi === candidate[ci].midi) {
              repeatedPitch = true;
              break;
            }
          }
        }
        if (repeatedPitch) {
          break;
        }

        let bMinMidi = Number.MAX_SAFE_INTEGER;
        let bMaxMidi = Number.MIN_SAFE_INTEGER;
        let bMinEnd = Infinity;
        let bMaxEnd = -Infinity;
        for (let i = 0; i < candidate.length; i++) {
          const n = candidate[i];
          bMinMidi = Math.min(bMinMidi, n.midi);
          bMaxMidi = Math.max(bMaxMidi, n.midi);
          bMinEnd = Math.min(bMinEnd, noteEndBeat(n));
          bMaxEnd = Math.max(bMaxEnd, noteEndBeat(n));
        }

        const nextMinMidi = Math.min(minMidi, bMinMidi);
        const nextMaxMidi = Math.max(maxMidi, bMaxMidi);
        const nextSpan = nextMaxMidi - nextMinMidi;
        const nextMinEnd = Math.min(minEnd, bMinEnd);
        const nextMaxEnd = Math.max(maxEnd, bMaxEnd);
        const shared = nextMinEnd - bMaxStart;
        const endDiff = nextMaxEnd - nextMinEnd;

        const validRoll = (notes.length + candidate.length <= 5)
          && nextSpan <= 13
          && shared >= ChordSymbolDetector.ROLLED_MIN_OVERLAP_BEATS - ChordSymbolDetector.BEAT_EPS
          && endDiff <= ChordSymbolDetector.ROLLED_MAX_END_DIFF_BEATS + ChordSymbolDetector.BEAT_EPS;
        if (!validRoll) {
          break;
        }

        for (let i = 0; i < candidate.length; i++) {
          notes.push(candidate[i]);
        }
        maxStart = bMaxStart;
        minMidi = nextMinMidi;
        maxMidi = nextMaxMidi;
        minEnd = nextMinEnd;
        maxEnd = nextMaxEnd;
        nextIdx++;
      }

      clusters.push({ hand, minStart, notes });
      bIdx = nextIdx;
    }
    return clusters;
  }
}
