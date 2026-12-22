#!/usr/bin/env node
/**
 * Generates all 53 PianoVis drum scores, PVSP v1 preview headers,
 * catalog TypeScript chunks, and lazy-loaded English metadata.
 *
 * Usage:
 *   node scripts/generate_drum_scores.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toPreviewField, validatePreviewField } from './pack_song_previews.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PIANO_SCORES_DIR = path.join(ROOT, 'public', 'scores');
const DRUM_SCORES_DIR = path.join(ROOT, 'public', 'drum-scores');
const DRUM_CATALOG_DIR = path.join(ROOT, 'src', 'data', 'drums', 'catalog');
const DRUM_META_EN_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumMetaEn.ts');

const DRUM_KEY_SIGNATURE = {
  tonic: 'C',
  mode: 'major',
  sharps: 0,
  labelZh: '无调号（打击乐）',
  labelEn: 'No Key (Percussion)',
};

const PIECE_TO_MIDI = {
  kick: 36,
  rimshot: 37,
  snare: 38,
  'hihat-closed': 42,
  'tom-floor': 43,
  'hihat-pedal': 44,
  'tom-mid': 45,
  'hihat-open': 46,
  'tom-high': 48,
  'crash-left': 49,
  ride: 51,
  'ride-bell': 53,
  'crash-right': 57,
};

const MIDI_TO_PIECE = Object.fromEntries(
  Object.entries(PIECE_TO_MIDI).map(([piece, midi]) => [midi, piece]),
);

const FOOT_PIECES = new Set(['kick', 'hihat-pedal']);
const CYMBAL_PIECES = new Set([
  'hihat-closed',
  'hihat-open',
  'hihat-pedal',
  'crash-left',
  'crash-right',
  'ride',
  'ride-bell',
]);

const PIECE_DURATION = {
  kick: 0.25,
  snare: 0.22,
  rimshot: 0.16,
  'hihat-closed': 0.18,
  'hihat-pedal': 0.16,
  'hihat-open': 0.65,
  'tom-high': 0.35,
  'tom-mid': 0.4,
  'tom-floor': 0.5,
  'crash-left': 1.8,
  'crash-right': 1.9,
  ride: 0.7,
  'ride-bell': 0.55,
};

const DEFAULT_LIMB = {
  kick: 'RF',
  'hihat-pedal': 'LF',
  snare: 'LH',
  rimshot: 'LH',
  'hihat-closed': 'RH',
  'hihat-open': 'RH',
  ride: 'RH',
  'ride-bell': 'RH',
  'crash-left': 'LH',
  'crash-right': 'RH',
  'tom-high': 'RH',
  'tom-mid': 'RH',
  'tom-floor': 'RH',
};

const LIMB_ORDER = { RH: 0, LH: 1, RF: 2, LF: 3 };

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundBeat(v) {
  return Math.round(v * 10000) / 10000;
}

function snapToGrid(beat, usesTriplets) {
  const sixteenth = Math.round(beat * 4) / 4;
  if (!usesTriplets) return roundBeat(sixteenth);
  const twelfth = Math.round(beat * 3) / 3;
  const twentyFourth = Math.round(beat * 6) / 6;
  const d16 = Math.abs(beat - sixteenth);
  const d12 = Math.abs(beat - twelfth);
  const d24 = Math.abs(beat - twentyFourth);
  if (d16 <= d12 && d16 <= d24) return roundBeat(sixteenth);
  if (d12 <= d24) return roundBeat(twelfth);
  return roundBeat(twentyFourth);
}

/** Deterministic subtle velocity micro-variation per hit index. */
function humanVel(base, seed, spread = 4) {
  const h = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = h - Math.floor(h);
  return Math.round(clamp(base + (frac * 2 - 1) * spread, 22, 120));
}

function makeHit(hits, piece, startBeat, velocity, opts = {}) {
  if (!(piece in PIECE_TO_MIDI)) throw new Error(`Unknown piece: ${piece}`);
  const midi = PIECE_TO_MIDI[piece];
  const limb = opts.limb || DEFAULT_LIMB[piece];
  const articulation =
    opts.articulation ||
    (piece === 'hihat-open'
      ? 'open'
      : piece === 'ride-bell'
        ? 'bell'
        : piece === 'rimshot'
          ? 'cross-stick'
          : velocity <= 46
            ? 'ghost'
            : velocity >= 104
              ? 'accent'
              : 'normal');
  hits.push({
    piece,
    midi,
    startBeat,
    durationBeats: opts.durationBeats ?? PIECE_DURATION[piece],
    velocity: Math.round(clamp(velocity, 22, 120)),
    limb,
    hand: FOOT_PIECES.has(piece) ? 'left' : 'right',
    articulation,
  });
}

function beatsPerMeasureOf(ts) {
  return (ts.numerator * 4) / ts.denominator;
}

/**
 * Estimates harmonic downbeat phase inside a bar from low-register piano attacks
 * so backing drum kicks stay locked to the actual music even when pickup metadata
 * contains rounded triplet values (e.g. 1.3 or 2.3).
 */
function detectBarPhase(notes, bpmBar, fallbackPickup) {
  if (!notes.length) return fallbackPickup % bpmBar;
  const bins = new Map();
  for (const n of notes) {
    if (n.hand !== 'left' && n.midi > 52) continue;
    const mod = ((n.startBeat % bpmBar) + bpmBar) % bpmBar;
    const key = (Math.round(mod * 4) / 4) % bpmBar;
    bins.set(key, (bins.get(key) || 0) + (n.midi <= 45 ? 1.4 : 1.0));
  }
  if (!bins.size) return fallbackPickup % bpmBar;
  let bestKey = 0;
  let bestScore = -1;
  for (const [k, s] of bins.entries()) {
    if (s > bestScore) {
      bestScore = s;
      bestKey = k;
    }
  }
  return bestKey;
}

/**
 * Analyzes per-measure energy, bass attacks, and section labels from a piano score JSON.
 */
function analyzePianoEnergy(pianoPayload, ts, overridePhase = null) {
  const notes = Array.isArray(pianoPayload.notes) ? pianoPayload.notes : [];
  const totalBeats = Number(pianoPayload.totalBeats) || 64;
  const bpmBar = beatsPerMeasureOf(ts);
  const pickupBeats = Number(pianoPayload.pickupBeats) || 0;
  const phase =
    overridePhase !== null
      ? overridePhase
      : detectBarPhase(notes, bpmBar, pickupBeats);

  const barStarts = [];
  if (phase > 0.05) barStarts.push({ start: 0, end: phase, isPickup: true });
  for (let b = phase; b < totalBeats - 0.01; b += bpmBar) {
    barStarts.push({ start: b, end: Math.min(totalBeats, b + bpmBar), isPickup: false });
  }

  const rawBars = barStarts.map((bar, idx) => {
    const len = Math.max(0.25, bar.end - bar.start);
    const barNotes = notes.filter(
      (n) => n.startBeat >= bar.start - 0.02 && n.startBeat < bar.end - 0.02,
    );
    const noteCount = barNotes.length;
    const density = noteCount / len;
    const avgVel = noteCount
      ? barNotes.reduce((s, n) => s + (n.velocity || 72), 0) / noteCount
      : 0;
    const bassNotes = barNotes.filter((n) => n.midi <= 52);
    const bassOnsets = [];
    for (const bn of bassNotes) {
      const rel = bn.startBeat - bar.start;
      const q = Math.round(rel * 4) / 4;
      if (q >= 0 && q < len - 0.05 && !bassOnsets.some((x) => Math.abs(x - q) < 0.1)) {
        bassOnsets.push(q);
      }
    }
    const maxChord = (() => {
      const map = new Map();
      for (const n of barNotes) {
        const k = Math.round(n.startBeat * 8);
        map.set(k, (map.get(k) || 0) + 1);
      }
      return map.size ? Math.max(...map.values()) : 0;
    })();
    const rawEnergy = noteCount === 0 ? 0 : density * 0.52 + (avgVel / 100) * 1.45 + maxChord * 0.12;
    return {
      idx,
      start: bar.start,
      end: bar.end,
      len,
      isPickup: bar.isPickup,
      noteCount,
      density,
      avgVel,
      bassOnsets: bassOnsets.sort((a, b) => a - b),
      rawEnergy,
    };
  });

  const activeEnergies = rawBars
    .filter((b) => !b.isPickup && b.noteCount > 0)
    .map((b) => b.rawEnergy)
    .sort((a, b) => a - b);
  const p10 = activeEnergies[Math.floor(activeEnergies.length * 0.1)] ?? 0.5;
  const p90 = activeEnergies[Math.floor(activeEnergies.length * 0.9)] ?? 3.5;
  const span = Math.max(0.4, p90 - p10);

  const norm = rawBars.map((b) =>
    b.noteCount === 0 ? 0 : clamp((b.rawEnergy - p10) / span, 0.06, 1),
  );

  // Smooth over a 3-bar window for section recognition
  const bars = rawBars.map((b, i) => {
    const w0 = norm[Math.max(0, i - 1)];
    const w1 = norm[i];
    const w2 = norm[Math.min(norm.length - 1, i + 1)];
    const energy = b.noteCount === 0 ? 0 : clamp(w0 * 0.22 + w1 * 0.56 + w2 * 0.22, 0.05, 1);
    return { ...b, instantEnergy: norm[i], energy };
  });

  const n = bars.length;
  let lastActiveIdx = n - 1;
  while (lastActiveIdx > 0 && bars[lastActiveIdx].noteCount === 0) lastActiveIdx--;

  for (let i = 0; i < n; i++) {
    const b = bars[i];
    if (b.isPickup || b.noteCount === 0) {
      b.section = 'silence';
      continue;
    }
    const prevE = i > 0 ? bars[i - 1].energy : b.energy;
    const nextE = i < n - 1 ? bars[i + 1].energy : b.energy;
    const frac = i / Math.max(1, lastActiveIdx);
    if (i >= lastActiveIdx - 1 && (n > 8 || b.energy < 0.72)) {
      b.section = 'outro';
    } else if (frac < 0.1 && b.energy < 0.45 && n >= 16) {
      b.section = 'intro';
    } else if (b.energy >= 0.78 || (b.instantEnergy >= 0.88 && b.energy >= 0.65)) {
      b.section = 'climax';
    } else if (b.energy >= 0.58) {
      b.section = 'chorus';
    } else if (b.energy >= 0.38 && nextE - prevE > 0.12) {
      b.section = 'prechorus';
    } else if (b.energy >= 0.26) {
      b.section = 'verse';
    } else {
      b.section = frac > 0.82 ? 'outro' : 'intro';
    }
  }

  return { bars, bpmBar, totalBeats, lastActiveIdx };
}

/** Inserts a tasteful style-matched fill inside the final beats of a measure. */
function addPhraseFill(hits, barStart, barLen, style, intensity, seed, isMajorJump) {
  const vBase = 76 + intensity * 26;
  if (barLen <= 1.6) {
    // 3/8 bar fill
    makeHit(hits, 'snare', barStart + 0.5, humanVel(vBase - 6, seed + 1));
    makeHit(hits, 'snare', barStart + 1.0, humanVel(vBase + 6, seed + 2));
    return;
  }
  if (barLen <= 2.1) {
    // 2/4 bar fill
    if (style === 'march-2-4') {
      makeHit(hits, 'snare', barStart + 1.0, humanVel(vBase - 4, seed + 1), { limb: 'RH' });
      makeHit(hits, 'snare', barStart + 1.25, humanVel(vBase - 12, seed + 2), { limb: 'LH' });
      makeHit(hits, 'snare', barStart + 1.5, humanVel(vBase + 2, seed + 3), { limb: 'RH' });
      makeHit(hits, 'snare', barStart + 1.75, humanVel(vBase + 10, seed + 4), { limb: 'LH' });
    } else {
      makeHit(hits, 'snare', barStart + 1.0, humanVel(vBase, seed + 1), { limb: 'RH' });
      makeHit(hits, 'tom-high', barStart + 1.25, humanVel(vBase + 4, seed + 2), { limb: 'LH' });
      makeHit(hits, 'tom-mid', barStart + 1.5, humanVel(vBase + 6, seed + 3), { limb: 'RH' });
      makeHit(hits, 'tom-floor', barStart + 1.75, humanVel(vBase + 10, seed + 4), { limb: 'LH' });
    }
    return;
  }
  if (barLen <= 3.1) {
    // 3/4 bar fill
    if (style === 'waltz-storm') {
      makeHit(hits, 'snare', barStart + 1.5, humanVel(vBase, seed + 1), { limb: 'RH' });
      makeHit(hits, 'tom-high', barStart + 1.75, humanVel(vBase + 4, seed + 2), { limb: 'LH' });
      makeHit(hits, 'tom-mid', barStart + 2.0, humanVel(vBase + 8, seed + 3), { limb: 'RH' });
      makeHit(hits, 'tom-mid', barStart + 2.25, humanVel(vBase + 6, seed + 4), { limb: 'LH' });
      makeHit(hits, 'tom-floor', barStart + 2.5, humanVel(vBase + 10, seed + 5), { limb: 'RH' });
      makeHit(hits, 'tom-floor', barStart + 2.75, humanVel(vBase + 12, seed + 6), { limb: 'LH' });
    } else {
      makeHit(hits, 'snare', barStart + 2.0, humanVel(vBase - 6, seed + 1), { limb: 'RH' });
      makeHit(hits, 'tom-mid', barStart + 2.5, humanVel(vBase, seed + 2), { limb: 'LH' });
      makeHit(hits, 'tom-floor', barStart + 2.75, humanVel(vBase + 6, seed + 3), { limb: 'RH' });
    }
    return;
  }
  // 4/4 (or longer) fill in the last 1.5–2 beats
  const tail = barStart + barLen;
  if (style === 'cinematic-light' || style === 'baroque-canon') {
    makeHit(hits, 'snare', tail - 1.0, humanVel(58 + intensity * 18, seed + 1), { limb: 'RH' });
    makeHit(hits, 'tom-mid', tail - 0.5, humanVel(62 + intensity * 18, seed + 2), { limb: 'LH' });
    if (isMajorJump) {
      makeHit(hits, 'tom-floor', tail - 0.25, humanVel(70 + intensity * 18, seed + 3), { limb: 'RH' });
    }
    return;
  }
  if (style === 'anime-rock' || style === 'crossover-epic') {
    const startOff = isMajorJump ? 2.0 : 1.0;
    const base = tail - startOff;
    if (isMajorJump) {
      makeHit(hits, 'snare', base, humanVel(vBase + 2, seed + 1), { limb: 'RH' });
      makeHit(hits, 'snare', base + 0.25, humanVel(vBase - 8, seed + 2), { limb: 'LH' });
      makeHit(hits, 'tom-high', base + 0.5, humanVel(vBase + 4, seed + 3), { limb: 'RH' });
      makeHit(hits, 'tom-high', base + 0.75, humanVel(vBase, seed + 4), { limb: 'LH' });
      makeHit(hits, 'tom-mid', base + 1.0, humanVel(vBase + 6, seed + 5), { limb: 'RH' });
      makeHit(hits, 'tom-mid', base + 1.25, humanVel(vBase + 2, seed + 6), { limb: 'LH' });
      makeHit(hits, 'tom-floor', base + 1.5, humanVel(vBase + 10, seed + 7), { limb: 'RH' });
      makeHit(hits, 'kick', base + 1.75, humanVel(vBase + 12, seed + 8));
      makeHit(hits, 'snare', base + 1.75, humanVel(vBase + 12, seed + 9), { limb: 'LH' });
    } else {
      makeHit(hits, 'snare', base, humanVel(vBase, seed + 1), { limb: 'RH' });
      makeHit(hits, 'tom-high', base + 0.25, humanVel(vBase + 2, seed + 2), { limb: 'LH' });
      makeHit(hits, 'tom-mid', base + 0.5, humanVel(vBase + 6, seed + 3), { limb: 'RH' });
      makeHit(hits, 'tom-floor', base + 0.75, humanVel(vBase + 10, seed + 4), { limb: 'LH' });
    }
    return;
  }
  if (style === 'mandopop-groove' || style === 'pop-electronic' || style === 'game-arcade') {
    makeHit(hits, 'snare', tail - 1.0, humanVel(vBase - 4, seed + 1), { limb: 'RH' });
    makeHit(hits, 'tom-high', tail - 0.5, humanVel(vBase + 2, seed + 2), { limb: 'LH' });
    makeHit(hits, 'tom-floor', tail - 0.25, humanVel(vBase + 6, seed + 3), { limb: 'RH' });
    if (isMajorJump) {
      makeHit(hits, 'kick', tail - 0.5, humanVel(vBase + 4, seed + 4));
      makeHit(hits, 'snare', tail - 1.5, humanVel(vBase - 8, seed + 5), { limb: 'LH' });
    }
    return;
  }
  if (style === 'wedding-march-4-4') {
    makeHit(hits, 'snare', tail - 1.5, humanVel(vBase - 6, seed + 1), { limb: 'RH' });
    makeHit(hits, 'snare', tail - 1.25, humanVel(vBase - 14, seed + 2), { limb: 'LH' });
    makeHit(hits, 'snare', tail - 1.0, humanVel(vBase - 4, seed + 3), { limb: 'RH' });
    makeHit(hits, 'snare', tail - 0.75, humanVel(vBase - 10, seed + 4), { limb: 'LH' });
    makeHit(hits, 'snare', tail - 0.5, humanVel(vBase + 2, seed + 5), { limb: 'RH' });
    makeHit(hits, 'tom-floor', tail - 0.25, humanVel(vBase + 8, seed + 6), { limb: 'LH' });
    return;
  }
  // Classic / ballad rock tom cascade
  if (isMajorJump) {
    makeHit(hits, 'snare', tail - 2.0, humanVel(vBase, seed + 1), { limb: 'RH' });
    makeHit(hits, 'snare', tail - 1.5, humanVel(vBase + 2, seed + 2), { limb: 'LH' });
    makeHit(hits, 'tom-high', tail - 1.0, humanVel(vBase + 4, seed + 3), { limb: 'RH' });
    makeHit(hits, 'tom-mid', tail - 0.75, humanVel(vBase + 6, seed + 4), { limb: 'LH' });
    makeHit(hits, 'tom-floor', tail - 0.5, humanVel(vBase + 8, seed + 5), { limb: 'RH' });
    makeHit(hits, 'tom-floor', tail - 0.25, humanVel(vBase + 10, seed + 6), { limb: 'LH' });
  } else {
    makeHit(hits, 'snare', tail - 1.0, humanVel(vBase, seed + 1), { limb: 'RH' });
    makeHit(hits, 'tom-mid', tail - 0.5, humanVel(vBase + 4, seed + 2), { limb: 'LH' });
    makeHit(hits, 'tom-floor', tail - 0.25, humanVel(vBase + 6, seed + 3), { limb: 'RH' });
  }
}

/**
 * Arranges a dynamic, multi-section drum accompaniment aligned measure-by-measure
 * to an existing PianoVis piano score.
 */
function arrangeBackingSong(spec, pianoPayload) {
  const analysis = analyzePianoEnergy(pianoPayload, spec.timeSignature, spec.barPhase ?? null);
  const { bars, bpmBar, totalBeats, lastActiveIdx } = analysis;
  const hits = [];
  const dynamics = [];
  const usesTriplets = spec.style === 'shape-of-you';
  let prevSection = null;
  let prevMarking = null;
  let crashToggle = 0;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const nextBar = bars[i + 1];
    const s = bar.start;
    const len = bar.len;
    const sec = bar.section;
    const e = bar.energy;

    // Emit dynamic markings on meaningful transitions
    const marking =
      sec === 'silence'
        ? null
        : sec === 'intro'
          ? 'p'
          : sec === 'verse'
            ? 'mp'
            : sec === 'prechorus'
              ? 'mf'
              : sec === 'chorus'
                ? 'f'
                : sec === 'climax'
                  ? 'ff'
                  : 'mp';
    if (marking && marking !== prevMarking) {
      dynamics.push({ beat: roundBeat(s), marking });
      prevMarking = marking;
    }

    if (sec === 'silence') {
      prevSection = sec;
      continue;
    }

    // Section transition crash on downbeat
    const enteredLoud =
      (sec === 'chorus' || sec === 'climax') &&
      prevSection !== sec &&
      !(prevSection === 'chorus' && sec === 'climax' && i % 4 !== 0);
    const isPhraseHead =
      i > 0 && !bar.isPickup && Math.round((s - (bars[0]?.end || 0)) / bpmBar) % 8 === 0;
    const shouldCrash =
      enteredLoud ||
      (isPhraseHead && (sec === 'chorus' || sec === 'climax')) ||
      (i === lastActiveIdx && sec !== 'outro');

    const crashPiece = crashToggle % 2 === 0 ? 'crash-left' : 'crash-right';
    if (shouldCrash) crashToggle++;

    // Detect if this bar should close with a fill into the next bar
    const nextJump =
      nextBar &&
      nextBar.section !== 'silence' &&
      ((sec !== 'chorus' && sec !== 'climax' && (nextBar.section === 'chorus' || nextBar.section === 'climax')) ||
        (nextBar.energy - e >= 0.18));
    const phraseEnd =
      nextBar &&
      nextBar.section !== 'silence' &&
      i > 1 &&
      i < lastActiveIdx - 1 &&
      (sec === 'verse' || sec === 'prechorus' || sec === 'chorus' || sec === 'climax') &&
      ((i + 1) % 4 === 0 && (nextJump || (i + 1) % 8 === 0 || spec.style === 'anime-rock'));
    const doFill = (nextJump || phraseEnd) && len >= 1.5;

    // Resolve bar for outro
    if (i === lastActiveIdx) {
      const endVel = Math.round(clamp(74 + e * 38, 72, 114));
      makeHit(hits, 'kick', s, endVel);
      makeHit(hits, spec.style === 'delicate-3-8' || spec.style === 'cinematic-light' ? 'ride' : crashPiece, s, endVel - 6);
      if (sec !== 'outro') {
        makeHit(hits, 'snare', s, endVel - 12);
      }
      prevSection = sec;
      continue;
    }

    const baseVel = 56 + e * 44; // ~56 in intro, ~100 in climax
    const style = spec.style;

    // ---- 3/8 delicate (Fur Elise) ----
    if (style === 'delicate-3-8') {
      if (sec === 'intro' && i < 2) {
        // Let solo piano motif speak cleanly
        prevSection = sec;
        continue;
      }
      if (e >= 0.62) {
        makeHit(hits, shouldCrash ? crashPiece : 'ride', s, humanVel(baseVel - 6, i * 7));
        makeHit(hits, 'kick', s, humanVel(baseVel - 4, i * 7 + 1));
        makeHit(hits, 'ride', s + 0.5, humanVel(baseVel - 18, i * 7 + 2));
        makeHit(hits, 'rimshot', s + 1.0, humanVel(baseVel - 10, i * 7 + 3));
      } else {
        makeHit(hits, 'hihat-closed', s, humanVel(44 + e * 24, i * 7));
        if (i % 2 === 0) makeHit(hits, 'kick', s, humanVel(42 + e * 20, i * 7 + 1));
        makeHit(hits, 'hihat-closed', s + 0.5, humanVel(36 + e * 18, i * 7 + 2));
        makeHit(hits, 'hihat-closed', s + 1.0, humanVel(38 + e * 18, i * 7 + 3));
      }
      if (doFill && i % 8 === 7) addPhraseFill(hits, s, len, style, e, i * 11, nextJump);
      prevSection = sec;
      continue;
    }

    // ---- 2/4 marches & ragtime ----
    if (style === 'march-2-4' || style === 'ragtime-2-4') {
      if (shouldCrash) makeHit(hits, crashPiece, s, humanVel(baseVel + 8, i * 5));
      if (style === 'march-2-4') {
        makeHit(hits, 'kick', s, humanVel(baseVel + 4, i * 5 + 1));
        makeHit(hits, 'hihat-closed', s, humanVel(baseVel - 12, i * 5 + 2));
        if (e >= 0.5) {
          makeHit(hits, 'snare', s + 0.5, humanVel(baseVel - 16, i * 5 + 3), { limb: 'LH' });
        }
        makeHit(hits, 'snare', s + 1.0, humanVel(baseVel + 6, i * 5 + 4), { limb: 'LH' });
        makeHit(hits, 'hihat-pedal', s + 1.0, humanVel(baseVel - 14, i * 5 + 5));
        if (e >= 0.65) {
          makeHit(hits, 'kick', s + 1.5, humanVel(baseVel - 10, i * 5 + 6));
          makeHit(hits, 'snare', s + 1.5, humanVel(baseVel - 8, i * 5 + 7), { limb: 'LH' });
        } else {
          makeHit(hits, 'hihat-closed', s + 1.5, humanVel(baseVel - 16, i * 5 + 8));
        }
      } else {
        // Ragtime playful 2/4 bounce
        makeHit(hits, 'kick', s, humanVel(baseVel - 2, i * 5 + 1));
        makeHit(hits, e >= 0.65 ? 'ride' : 'hihat-closed', s, humanVel(baseVel - 8, i * 5 + 2));
        makeHit(hits, 'hihat-closed', s + 0.5, humanVel(baseVel - 18, i * 5 + 3));
        makeHit(hits, e >= 0.38 ? 'snare' : 'rimshot', s + 1.0, humanVel(baseVel, i * 5 + 4));
        makeHit(hits, e >= 0.72 && i % 2 === 1 ? 'hihat-open' : 'hihat-closed', s + 1.0, humanVel(baseVel - 8, i * 5 + 5));
        if (e >= 0.5 && !doFill) {
          makeHit(hits, 'kick', s + 1.5, humanVel(baseVel - 12, i * 5 + 6));
          makeHit(hits, 'hihat-closed', s + 1.5, humanVel(baseVel - 14, i * 5 + 7));
        }
      }
      if (doFill && !bar.isPickup) addPhraseFill(hits, s, len, style, e, i * 13, nextJump);
      prevSection = sec;
      continue;
    }

    // ---- 3/4 waltz & storm ----
    if (style === 'waltz-3-4' || style === 'waltz-storm') {
      if (shouldCrash) makeHit(hits, crashPiece, s, humanVel(baseVel + 10, i * 7));
      if (style === 'waltz-3-4') {
        makeHit(hits, 'kick', s, humanVel(baseVel - 4, i * 7 + 1));
        makeHit(hits, e >= 0.6 ? 'ride' : 'hihat-closed', s, humanVel(baseVel - 12, i * 7 + 2));
        makeHit(hits, 'hihat-closed', s + 1.0, humanVel(baseVel - 18, i * 7 + 3));
        makeHit(hits, e >= 0.45 ? 'rimshot' : 'hihat-pedal', s + 1.0, humanVel(baseVel - 14, i * 7 + 4));
        makeHit(hits, e >= 0.6 ? 'ride' : 'hihat-closed', s + 2.0, humanVel(baseVel - 16, i * 7 + 5));
        if (e >= 0.55) makeHit(hits, 'snare', s + 2.0, humanVel(baseVel - 20, i * 7 + 6), { articulation: 'ghost' });
      } else {
        // Vivaldi Summer Presto storm 3/4!
        makeHit(hits, 'kick', s, humanVel(baseVel + 10, i * 7 + 1));
        if (!shouldCrash) makeHit(hits, e >= 0.68 ? 'ride-bell' : 'hihat-open', s, humanVel(baseVel, i * 7 + 2));
        if (e >= 0.5) makeHit(hits, 'tom-floor', s + 0.5, humanVel(baseVel - 6, i * 7 + 3));
        makeHit(hits, 'snare', s + 1.0, humanVel(baseVel + 4, i * 7 + 4));
        makeHit(hits, 'kick', s + 1.5, humanVel(baseVel, i * 7 + 5));
        if (!doFill) {
          makeHit(hits, 'tom-mid', s + 2.0, humanVel(baseVel + 2, i * 7 + 6));
          makeHit(hits, 'snare', s + 2.5, humanVel(baseVel - 4, i * 7 + 7));
        }
      }
      if (doFill && !bar.isPickup) addPhraseFill(hits, s, len, style, e, i * 17, nextJump);
      prevSection = sec;
      continue;
    }

    // ---- 4/4 family ----
    if (shouldCrash) {
      makeHit(hits, crashPiece, s, humanVel(baseVel + 10, i * 11));
    }

    // Intro: restrained musical space
    if (sec === 'intro') {
      if (style === 'baroque-canon' || style === 'cinematic-light') {
        if (i < 2) {
          prevSection = sec;
          continue;
        }
        makeHit(hits, 'hihat-closed', s, humanVel(42 + e * 22, i * 3));
        makeHit(hits, 'hihat-closed', s + 2.0, humanVel(40 + e * 20, i * 3 + 1));
        if (e >= 0.22) makeHit(hits, 'kick', s, humanVel(48 + e * 20, i * 3 + 2));
      } else if (style === 'shape-of-you') {
        makeHit(hits, 'kick', s, humanVel(66, i * 3));
        makeHit(hits, 'rimshot', s + 1.0, humanVel(58, i * 3 + 1));
        makeHit(hits, 'kick', s + 1.5, humanVel(54, i * 3 + 2));
        makeHit(hits, 'rimshot', s + 3.0, humanVel(60, i * 3 + 3));
      } else if (style === 'faded') {
        makeHit(hits, 'hihat-closed', s, humanVel(44, i * 3));
        makeHit(hits, 'hihat-closed', s + 1.0, humanVel(40, i * 3 + 1));
        makeHit(hits, 'hihat-closed', s + 2.0, humanVel(44, i * 3 + 2));
        makeHit(hits, 'hihat-closed', s + 3.0, humanVel(40, i * 3 + 3));
      } else if (style === 'rolling-deep') {
        makeHit(hits, 'kick', s, humanVel(70, i * 3));
        makeHit(hits, 'tom-floor', s + 0.5, humanVel(58, i * 3 + 1));
        makeHit(hits, 'tom-floor', s + 1.0, humanVel(64, i * 3 + 2));
        makeHit(hits, 'kick', s + 2.0, humanVel(72, i * 3 + 3));
        makeHit(hits, 'tom-floor', s + 2.5, humanVel(58, i * 3 + 4));
        makeHit(hits, 'tom-floor', s + 3.0, humanVel(64, i * 3 + 5));
      } else {
        for (let b = 0; b < 4; b += 1) {
          makeHit(hits, 'hihat-closed', s + b, humanVel(44 + e * 24 + (b === 0 ? 6 : 0), i * 5 + b));
        }
        makeHit(hits, 'kick', s, humanVel(58 + e * 20, i * 5 + 4));
        if (style === 'anime-rock' || style === 'crossover-epic') {
          makeHit(hits, 'rimshot', s + 2.0, humanVel(56 + e * 18, i * 5 + 5));
        }
      }
      if (nextJump) addPhraseFill(hits, s, len, style, e, i * 19, true);
      prevSection = sec;
      continue;
    }

    // Outro: gently tapering groove
    if (sec === 'outro') {
      makeHit(hits, 'kick', s, humanVel(62, i * 3));
      makeHit(hits, 'ride', s, humanVel(56, i * 3 + 1));
      makeHit(hits, 'rimshot', s + 2.0, humanVel(50, i * 3 + 2));
      makeHit(hits, 'hihat-pedal', s + 2.0, humanVel(46, i * 3 + 3));
      prevSection = sec;
      continue;
    }

    // Full groove bars (verse / prechorus / chorus / climax)
    const loud = sec === 'chorus' || sec === 'climax';
    const driving = sec === 'prechorus' || loud;
    const hatPiece =
      sec === 'climax'
        ? style === 'crossover-epic' || style === 'anime-rock'
          ? 'hihat-open'
          : 'ride'
        : sec === 'chorus'
          ? i % 16 >= 8 && style !== 'shape-of-you'
            ? 'ride'
            : 'hihat-open'
          : 'hihat-closed';
    const snarePiece =
      sec === 'verse' && (style === 'ballad-rock' || style === 'mandopop-groove' || style === 'cinematic-light' || style === 'baroque-canon')
        ? 'rimshot'
        : 'snare';

    // Shape of You: signature dancehall triplet-feel pattern
    if (style === 'shape-of-you') {
      const cymbal = sec === 'climax' ? 'ride' : 'hihat-closed';
      for (let b = 0; b < 4; b += 0.5) {
        if (doFill && b >= 3.0) break;
        if (b === 0 && shouldCrash) continue;
        const acc = Math.round(b) === b ? 6 : -10;
        makeHit(hits, cymbal, s + b, humanVel(baseVel - 12 + acc, i * 17 + b * 2));
      }
      makeHit(hits, 'kick', s, humanVel(baseVel + 8, i * 13));
      makeHit(hits, 'kick', s + 1.5, humanVel(baseVel, i * 13 + 1));
      makeHit(hits, loud ? 'snare' : 'rimshot', s + 1.0, humanVel(baseVel + 6, i * 13 + 2));
      makeHit(hits, 'kick', s + 2.6667, humanVel(baseVel + 2, i * 13 + 3));
      if (!doFill) {
        makeHit(hits, loud ? 'snare' : 'rimshot', s + 3.0, humanVel(baseVel + 8, i * 13 + 4));
      }
      if (doFill) addPhraseFill(hits, s, len, style, e, i * 23, nextJump);
      prevSection = sec;
      continue;
    }

    // Faded: atmospheric electro-pop four-on-the-floor
    if (style === 'faded') {
      for (let b = 0; b < 4; b += 1) {
        if (doFill && b >= 3) break;
        makeHit(hits, 'kick', s + b, humanVel(baseVel + (b === 0 ? 8 : 2), i * 11 + b));
        if (b !== 0 || !shouldCrash) {
          makeHit(hits, loud ? 'hihat-open' : 'hihat-closed', s + b + 0.5, humanVel(baseVel - 12, i * 11 + b + 4));
        }
      }
      makeHit(hits, 'snare', s + 1.0, humanVel(baseVel + 4, i * 11 + 8));
      if (!doFill) makeHit(hits, 'snare', s + 3.0, humanVel(baseVel + 6, i * 11 + 9));
      if (sec === 'prechorus') {
        makeHit(hits, 'snare', s + 2.5, humanVel(baseVel - 8, i * 11 + 10));
      }
      if (doFill) addPhraseFill(hits, s, len, style, e, i * 29, nextJump);
      prevSection = sec;
      continue;
    }

    // Viva La Vida: orchestral floor-tom march drive
    if (style === 'viva-la-vida') {
      for (let b = 0; b < 4; b += 1) {
        if (doFill && b >= 3) break;
        makeHit(hits, 'kick', s + b, humanVel(baseVel + 6, i * 9 + b));
        if (b !== 0 || !shouldCrash) {
          makeHit(hits, loud ? 'ride' : 'tom-floor', s + b, humanVel(baseVel - 4, i * 9 + b + 4));
        }
        if (loud) makeHit(hits, 'tom-floor', s + b + 0.5, humanVel(baseVel - 14, i * 9 + b + 8));
      }
      makeHit(hits, 'snare', s + 1.0, humanVel(baseVel + 8, i * 9 + 12));
      if (!doFill) makeHit(hits, 'snare', s + 3.0, humanVel(baseVel + 8, i * 9 + 13));
      if (doFill) addPhraseFill(hits, s, len, style, e, i * 31, nextJump);
      prevSection = sec;
      continue;
    }

    // Rolling in the Deep: stomp-drive floor tom & punchy backbeat
    if (style === 'rolling-deep') {
      for (let b = 0; b < 4; b += 0.5) {
        if (doFill && b >= 3.0) break;
        if (b === 0 && shouldCrash) continue;
        makeHit(hits, loud ? 'hihat-open' : 'tom-floor', s + b, humanVel(baseVel - (b % 1 === 0 ? 4 : 16), i * 13 + b * 2));
      }
      makeHit(hits, 'kick', s, humanVel(baseVel + 8, i * 13 + 1));
      makeHit(hits, 'kick', s + 2.0, humanVel(baseVel + 6, i * 13 + 2));
      if (loud) makeHit(hits, 'kick', s + 2.5, humanVel(baseVel, i * 13 + 3));
      makeHit(hits, 'snare', s + 1.0, humanVel(baseVel + 10, i * 13 + 4));
      if (!doFill) makeHit(hits, 'snare', s + 3.0, humanVel(baseVel + 10, i * 13 + 5));
      if (doFill) addPhraseFill(hits, s, len, style, e, i * 37, nextJump);
      prevSection = sec;
      continue;
    }

    // General expressive 4/4 styles: ballad-rock, mandopop, classic-rock, anime-rock,
    // crossover-epic, cinematic-light, game-arcade, baroque-canon, wedding-march-4-4
    const subdiv =
      style === 'anime-rock' && sec === 'climax'
        ? 0.5
        : style === 'cinematic-light' || style === 'baroque-canon'
          ? sec === 'verse'
            ? 1.0
            : 0.5
          : 0.5;
    const fillCutoff = doFill ? (nextJump && (style === 'anime-rock' || style === 'crossover-epic') ? 2.0 : 3.0) : 4.0;

    for (let b = 0; b < fillCutoff; b += subdiv) {
      if (b === 0 && shouldCrash) continue;
      const isDown = b === 0;
      const isQuarter = Math.abs(b - Math.round(b)) < 0.01;
      const accentBoost = isDown ? 8 : isQuarter ? 0 : -12;
      const cym =
        sec === 'climax' && isQuarter && (style === 'anime-rock' || style === 'crossover-epic') && b === 2
          ? 'ride-bell'
          : hatPiece === 'hihat-open' && !isQuarter && style !== 'anime-rock'
            ? 'hihat-closed'
            : hatPiece;
      makeHit(hits, cym, s + b, humanVel(baseVel - 12 + accentBoost, i * 17 + b * 4));
    }

    // Backbeat snare / cross-stick
    makeHit(hits, snarePiece, s + 1.0, humanVel(baseVel + (loud ? 10 : 2), i * 11 + 1));
    if (fillCutoff > 3.0) {
      makeHit(hits, snarePiece, s + 3.0, humanVel(baseVel + (loud ? 10 : 2), i * 11 + 2));
    }

    // Ghost notes for mandopop / ballad groove feel
    if (
      (style === 'mandopop-groove' || style === 'ballad-rock' || style === 'game-arcade') &&
      snarePiece === 'snare' &&
      !doFill
    ) {
      if (i % 2 === 0) makeHit(hits, 'snare', s + 1.75, humanVel(38 + e * 10, i * 11 + 3), { articulation: 'ghost' });
      makeHit(hits, 'snare', s + 2.75, humanVel(36 + e * 10, i * 11 + 4), { articulation: 'ghost' });
    }

    // Kick pattern anchored to style + actual piano bass onsets
    const kickPositions = new Set([0]);
    if (style === 'anime-rock' || style === 'crossover-epic') {
      kickPositions.add(0.5);
      kickPositions.add(1.5);
      kickPositions.add(2.0);
      if (loud) kickPositions.add(2.5);
    } else if (style === 'wedding-march-4-4') {
      kickPositions.add(2.0);
      if (driving) kickPositions.add(1.0);
    } else if (style === 'game-arcade') {
      kickPositions.add(1.5);
      kickPositions.add(2.0);
      if (i % 2 === 1 && loud) kickPositions.add(2.5);
    } else if (style === 'cinematic-light' || style === 'baroque-canon') {
      if (driving) kickPositions.add(2.0);
      if (loud) kickPositions.add(2.5);
    } else {
      kickPositions.add(2.0);
      if (driving) kickPositions.add(2.5);
      if (loud && i % 2 === 1) kickPositions.add(1.5);
      if (sec === 'climax' && i % 2 === 0) kickPositions.add(0.5);
    }

    // Reinforce real piano bass syncopations where musically clean
    for (const onset of bar.bassOnsets) {
      if (onset >= fillCutoff) continue;
      if (Math.abs(onset - 1.0) < 0.08 || Math.abs(onset - 3.0) < 0.08) continue;
      if (onset === 1.5 || onset === 2.5 || onset === 3.5 || onset === 0.75) {
        if (driving && kickPositions.size < 5) kickPositions.add(onset);
      }
    }

    for (const kp of [...kickPositions].sort((a, b) => a - b)) {
      if (kp >= fillCutoff) continue;
      const kBoost = kp === 0 ? 10 : kp % 1 === 0 ? 4 : -4;
      makeHit(hits, 'kick', s + kp, humanVel(baseVel + kBoost, i * 19 + kp * 4));
    }

    // Left-foot hi-hat pedal anchoring when playing ride
    if (hatPiece === 'ride' && fillCutoff > 2.5) {
      makeHit(hits, 'hihat-pedal', s + 1.0, humanVel(50 + e * 14, i * 23));
      if (fillCutoff > 3.0) makeHit(hits, 'hihat-pedal', s + 3.0, humanVel(50 + e * 14, i * 23 + 1));
    }

    if (doFill) {
      addPhraseFill(hits, s, len, style, e, i * 31, nextJump);
    }

    prevSection = sec;
  }

  return { hits, dynamics, usesTriplets, totalBeats };
}

/**
 * Generates authentic, multi-section pure drum grooves, modern repertoire,
 * rudiment etudes, and beginner fundamentals.
 */
function buildPureDrumTrack(spec) {
  const hits = [];
  const dynamics = [];
  const bars = spec.bars;
  const bpmBar = beatsPerMeasureOf(spec.timeSignature);
  const totalBeats = bars * bpmBar;
  let usesTriplets = false;

  const pushDyn = (barIdx, marking) => {
    dynamics.push({ beat: roundBeat(barIdx * bpmBar), marking });
  };

  switch (spec.generator) {
    case 'swing-ride': {
      usesTriplets = true;
      pushDyn(0, 'mf');
      pushDyn(16, 'f');
      pushDyn(28, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        const isFill = m === 7 || m === 15 || m === 23 || m === 30;
        const isChorus = m >= 16 && m < 28;
        if (m === 16 || m === 28) makeHit(hits, 'crash-left', s, 96);
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 94);
          makeHit(hits, 'ride', s, 92);
          makeHit(hits, 'snare', s, 90);
          continue;
        }
        // Classic jazz swing ride pattern (spang-a-lang)
        const cym = isChorus && m >= 20 ? 'ride-bell' : 'ride';
        makeHit(hits, isChorus && m === 16 ? 'ride' : cym, s, humanVel(isChorus ? 88 : 78, m * 5));
        makeHit(hits, 'ride', s + 1.0, humanVel(isChorus ? 92 : 82, m * 5 + 1));
        makeHit(hits, 'ride', s + 1.6667, humanVel(isChorus ? 72 : 64, m * 5 + 2));
        makeHit(hits, 'ride', s + 2.0, humanVel(isChorus ? 88 : 78, m * 5 + 3));
        if (!isFill) {
          makeHit(hits, 'ride', s + 3.0, humanVel(isChorus ? 92 : 82, m * 5 + 4));
          makeHit(hits, 'ride', s + 3.6667, humanVel(isChorus ? 72 : 64, m * 5 + 5));
        }
        // Chick hi-hat pedal on 2 & 4
        makeHit(hits, 'hihat-pedal', s + 1.0, humanVel(68, m * 7));
        makeHit(hits, 'hihat-pedal', s + 3.0, humanVel(68, m * 7 + 1));
        // Feathering kick & musical comping
        makeHit(hits, 'kick', s, humanVel(54, m * 7 + 2));
        makeHit(hits, 'kick', s + 2.0, humanVel(52, m * 7 + 3));
        if (m % 2 === 0 && !isFill) {
          makeHit(hits, 'snare', s + 1.6667, humanVel(48, m * 11), { articulation: 'ghost' });
          makeHit(hits, 'snare', s + 2.6667, humanVel(isChorus ? 82 : 66, m * 11 + 1));
        } else if (!isFill) {
          makeHit(hits, 'snare', s + 0.6667, humanVel(52, m * 11 + 2), { articulation: 'ghost' });
          makeHit(hits, 'kick', s + 3.6667, humanVel(78, m * 11 + 3));
        }
        if (isFill) {
          makeHit(hits, 'snare', s + 2.6667, 86, { limb: 'LH' });
          makeHit(hits, 'tom-high', s + 3.0, 92, { limb: 'RH' });
          makeHit(hits, 'tom-mid', s + 3.3333, 88, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 3.6667, 98, { limb: 'RH' });
        }
      }
      break;
    }

    case 'five-four-jazz': {
      usesTriplets = true;
      pushDyn(0, 'mp');
      pushDyn(8, 'mf');
      pushDyn(16, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 5;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 96);
          makeHit(hits, 'crash-right', s, 92);
          makeHit(hits, 'snare', s, 88);
          continue;
        }
        // 3 + 2 jazz waltz ride
        if (m === 8 || m === 16) makeHit(hits, 'crash-left', s, 92);
        makeHit(hits, 'ride', s, humanVel(82, m * 7));
        makeHit(hits, 'ride', s + 1.0, humanVel(76, m * 7 + 1));
        makeHit(hits, 'ride', s + 1.6667, humanVel(64, m * 7 + 2));
        makeHit(hits, 'ride', s + 2.0, humanVel(80, m * 7 + 3));
        makeHit(hits, 'ride', s + 3.0, humanVel(84, m * 7 + 4));
        makeHit(hits, 'ride', s + 4.0, humanVel(76, m * 7 + 5));
        makeHit(hits, 'ride', s + 4.6667, humanVel(64, m * 7 + 6));
        makeHit(hits, 'hihat-pedal', s + 1.0, 68);
        makeHit(hits, 'hihat-pedal', s + 3.0, 72);
        // Classic 5/4 kick-snare foundation
        makeHit(hits, 'kick', s, 78);
        makeHit(hits, 'kick', s + 1.5, 62);
        makeHit(hits, m < 8 ? 'rimshot' : 'snare', s + 3.0, m < 8 ? 66 : 80);
        if (m >= 8 && m % 2 === 1) makeHit(hits, 'snare', s + 4.6667, 50, { articulation: 'ghost' });
        if (m === 7 || m === 15 || m === 22) {
          makeHit(hits, 'snare', s + 3.6667, 84, { limb: 'LH' });
          makeHit(hits, 'tom-high', s + 4.0, 90, { limb: 'RH' });
          makeHit(hits, 'tom-mid', s + 4.3333, 88, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 4.6667, 94, { limb: 'RH' });
        }
      }
      break;
    }

    case 'funk-syncopation': {
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        const fill = m === 7 || m === 15 || m === 23 || m === bars - 2;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 108);
          makeHit(hits, 'crash-left', s, 102);
          makeHit(hits, 'snare', s, 100);
          continue;
        }
        if (m === 12) makeHit(hits, 'crash-right', s, 104);
        const endB = fill ? 3.0 : 4.0;
        for (let b = 0; b < endB; b += 0.25) {
          if (b === 0 && m === 12) continue;
          const isOpen = (b === 2.75 && m % 2 === 0) || (b === 3.75 && m % 2 === 1);
          const isQ = Math.abs(b - Math.round(b)) < 0.01;
          const isE = Math.abs(b * 2 - Math.round(b * 2)) < 0.01;
          makeHit(
            hits,
            isOpen ? 'hihat-open' : 'hihat-closed',
            s + b,
            humanVel(isOpen ? 86 : isQ ? 82 : isE ? 68 : 54, m * 17 + b * 4),
            { limb: 'RH' },
          );
        }
        // Syncopated pocket kick
        const kicks = m % 2 === 0 ? [0, 0.75, 1.5, 2.25] : [0, 0.75, 2.5, 3.25];
        for (const k of kicks) if (k < endB) makeHit(hits, 'kick', s + k, humanVel(k === 0 ? 104 : 92, m * 13 + k * 4));
        // Punchy backbeat + ghost snare
        makeHit(hits, 'snare', s + 1.0, 106, { articulation: 'accent', limb: 'LH' });
        if (!fill) makeHit(hits, 'snare', s + 3.0, 108, { articulation: 'accent', limb: 'LH' });
        makeHit(hits, 'snare', s + 1.75, 36, { articulation: 'ghost', limb: 'LH' });
        makeHit(hits, 'snare', s + 2.25, 34, { articulation: 'ghost', limb: 'LH' });
        if (m % 2 === 1 && !fill) makeHit(hits, 'snare', s + 3.5, 42, { articulation: 'ghost', limb: 'LH' });
        if (fill) {
          makeHit(hits, 'snare', s + 3.0, 96, { limb: 'RH' });
          makeHit(hits, 'snare', s + 3.25, 44, { limb: 'LH', articulation: 'ghost' });
          makeHit(hits, 'tom-high', s + 3.5, 98, { limb: 'RH' });
          makeHit(hits, 'tom-floor', s + 3.75, 104, { limb: 'LH' });
        }
      }
      break;
    }

    case 'bossa-nova': {
      pushDyn(0, 'mp');
      pushDyn(16, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 82);
          makeHit(hits, 'ride', s, 78);
          makeHit(hits, 'rimshot', s, 76);
          continue;
        }
        const cym = m >= 16 ? 'ride' : 'hihat-closed';
        for (let b = 0; b < 4; b += 0.5) {
          makeHit(hits, cym, s + b, humanVel(b % 1 === 0 ? 64 : 50, m * 11 + b * 2));
        }
        // Classic 2-bar bossa nova cross-stick clave
        const clave = m % 2 === 0 ? [0, 1.5, 3.0] : [0.5, 2.0, 3.5];
        for (const c of clave) makeHit(hits, 'rimshot', s + c, humanVel(74, m * 7 + c * 2), { limb: 'LH' });
        // Characteristic dotted-quarter-eighth bass drum pulse
        for (const k of [0, 1.5, 2.0, 3.5]) makeHit(hits, 'kick', s + k, humanVel(k === 0 || k === 2 ? 78 : 60, m * 13 + k * 2));
        if (m >= 16) {
          makeHit(hits, 'hihat-pedal', s + 1.0, 56);
          makeHit(hits, 'hihat-pedal', s + 3.0, 56);
        }
        if (m === 15 || m === 27) {
          makeHit(hits, 'tom-mid', s + 3.0, 74, { limb: 'RH' });
          makeHit(hits, 'tom-floor', s + 3.5, 80, { limb: 'LH' });
        }
      }
      break;
    }

    case 'halftime-shuffle': {
      usesTriplets = true;
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        const fill = m === 7 || m === 15 || m === bars - 2;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 106);
          makeHit(hits, 'crash-left', s, 100);
          makeHit(hits, 'snare', s, 98);
          continue;
        }
        if (m === 12) makeHit(hits, 'crash-right', s, 98);
        // Purdie / Rosanna triplet hi-hat shuffle with inner ghost snares
        for (let b = 0; b < (fill ? 3 : 4); b++) {
          if (b !== 0 || m !== 12) {
            makeHit(hits, b === 3 && m % 2 === 1 ? 'hihat-open' : 'hihat-closed', s + b, humanVel(80, m * 9 + b));
          }
          makeHit(hits, 'snare', s + b + 0.3333, 34, { articulation: 'ghost', limb: 'LH' });
          makeHit(hits, 'hihat-closed', s + b + 0.6667, humanVel(62, m * 9 + b + 4));
        }
        // Signature half-time backbeat on beat 3
        makeHit(hits, 'snare', s + 2.0, 110, { articulation: 'accent', limb: 'LH' });
        makeHit(hits, 'kick', s, 98);
        if (m % 2 === 0) makeHit(hits, 'kick', s + 1.6667, 86);
        else makeHit(hits, 'kick', s + 2.6667, 84);
        if (fill) {
          makeHit(hits, 'snare', s + 3.0, 94, { limb: 'RH' });
          makeHit(hits, 'tom-high', s + 3.3333, 92, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 3.6667, 102, { limb: 'RH' });
        }
      }
      break;
    }

    case 'blues-shuffle-12-8': {
      usesTriplets = true;
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 6;
        const fill = m === 11 || m === bars - 2;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 104);
          makeHit(hits, 'crash-left', s, 98);
          makeHit(hits, 'snare', s, 96);
          continue;
        }
        if (m === 0 || m === 12) makeHit(hits, 'crash-right', s, 94);
        const cym = m >= 12 ? 'ride' : 'hihat-closed';
        for (let b = 0; b < (fill ? 4.5 : 6); b += 0.5) {
          if (b === 0 && (m === 0 || m === 12)) continue;
          const isPulse = Math.abs(b % 1.5) < 0.01;
          const isSkip = Math.abs((b % 1.5) - 1.0) < 0.01;
          if (!isPulse && !isSkip) continue;
          makeHit(hits, cym, s + b, humanVel(isPulse ? 86 : 66, m * 13 + b * 2));
        }
        makeHit(hits, 'kick', s, 98);
        makeHit(hits, 'kick', s + 3.0, 92);
        makeHit(hits, 'snare', s + 1.5, 98, { limb: 'LH' });
        if (!fill) makeHit(hits, 'snare', s + 4.5, 100, { limb: 'LH' });
        if (m >= 12) {
          makeHit(hits, 'hihat-pedal', s + 1.5, 64);
          makeHit(hits, 'hihat-pedal', s + 4.5, 64);
        }
        if (fill) {
          makeHit(hits, 'snare', s + 4.5, 92, { limb: 'RH' });
          makeHit(hits, 'tom-high', s + 5.0, 94, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 5.5, 102, { limb: 'RH' });
        }
      }
      break;
    }

    case 'reggae-one-drop': {
      pushDyn(0, 'mf');
      pushDyn(16, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        const fill = m === 7 || m === 15 || m === bars - 2;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s + 2.0, 96);
          makeHit(hits, 'rimshot', s + 2.0, 90);
          makeHit(hits, 'crash-left', s + 2.0, 86);
          continue;
        }
        for (let b = 0; b < (fill ? 3.0 : 4.0); b += 0.5) {
          const off = b % 1 !== 0;
          makeHit(hits, off && m >= 16 && b === 3.5 ? 'hihat-open' : 'hihat-closed', s + b, humanVel(off ? 76 : 52, m * 7 + b * 2));
        }
        // Signature one-drop on beat 3 (beat index 2.0)
        makeHit(hits, 'kick', s + 2.0, 100);
        makeHit(hits, m % 4 === 3 ? 'snare' : 'rimshot', s + 2.0, m % 4 === 3 ? 96 : 86, { limb: 'LH' });
        if (m >= 8 && m % 2 === 1 && !fill) {
          makeHit(hits, 'snare', s + 3.5, 44, { articulation: 'ghost', limb: 'LH' });
        }
        if (fill) {
          makeHit(hits, 'tom-high', s + 3.0, 84, { limb: 'RH' });
          makeHit(hits, 'tom-mid', s + 3.25, 80, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 3.5, 88, { limb: 'RH' });
          makeHit(hits, 'snare', s + 3.75, 92, { limb: 'LH' });
        }
      }
      break;
    }

    case 'afro-cuban-6-8': {
      pushDyn(0, 'mf');
      pushDyn(16, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 3; // 6/8 = 3 quarter-note beats per bar
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 102);
          makeHit(hits, 'ride-bell', s, 100);
          makeHit(hits, 'tom-floor', s, 96);
          continue;
        }
        // 6/8 bell pattern across 2 bars (12 eighth notes = 6 beats)
        const bellOffsets = m % 2 === 0 ? [0, 1.0, 2.0, 2.5] : [0.5, 1.5, 2.0];
        for (const bo of bellOffsets) makeHit(hits, 'ride-bell', s + bo, humanVel(bo === 0 ? 96 : 84, m * 11 + bo * 2), { limb: 'RH' });
        // Left-foot hi-hat pedal on main dotted-quarter pulses
        makeHit(hits, 'hihat-pedal', s, 68);
        makeHit(hits, 'hihat-pedal', s + 1.5, 68);
        // Kick tumbao anchor
        makeHit(hits, 'kick', s, 92);
        makeHit(hits, 'kick', s + 1.5, 84);
        if (m % 2 === 1) makeHit(hits, 'kick', s + 2.5, 76);
        // Interlocking snare & toms
        if (m % 2 === 0) {
          makeHit(hits, 'tom-floor', s + 0.5, 72, { limb: 'LH' });
          makeHit(hits, 'snare', s + 1.5, m >= 16 ? 88 : 66, { limb: 'LH' });
        } else {
          makeHit(hits, 'tom-high', s, 82, { limb: 'LH' });
          makeHit(hits, 'tom-mid', s + 1.0, 84, { limb: 'LH' });
          makeHit(hits, 'tom-floor', s + 2.5, 92, { limb: 'LH' });
        }
      }
      break;
    }

    case 'etude-single-double': {
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 96);
          makeHit(hits, 'snare', s, 98, { articulation: 'accent' });
          makeHit(hits, 'crash-left', s, 92);
          continue;
        }
        makeHit(hits, 'hihat-pedal', s, 60);
        makeHit(hits, 'hihat-pedal', s + 2.0, 60);
        const phase = Math.floor(m / 4) % 3;
        if (phase === 0) {
          // Single-stroke 16ths RLRL
          for (let i = 0; i < 16; i++) {
            const limb = i % 2 === 0 ? 'RH' : 'LH';
            const acc = i % 4 === 0;
            makeHit(hits, 'snare', s + i * 0.25, acc ? 102 : 70, { limb, articulation: acc ? 'accent' : 'normal' });
          }
        } else if (phase === 1) {
          // Double-stroke RRLL
          for (let i = 0; i < 16; i++) {
            const limb = Math.floor(i / 2) % 2 === 0 ? 'RH' : 'LH';
            const acc = i % 4 === 0;
            makeHit(hits, 'snare', s + i * 0.25, acc ? 100 : 68, { limb, articulation: i % 2 === 1 ? 'roll' : acc ? 'accent' : 'normal' });
          }
        } else {
          // Alternating bar across snare & toms
          const pieces = ['snare', 'tom-high', 'tom-mid', 'tom-floor'];
          for (let i = 0; i < 16; i++) {
            const piece = pieces[Math.floor(i / 4)];
            const limb = i % 2 === 0 ? 'RH' : 'LH';
            makeHit(hits, piece, s + i * 0.25, i % 4 === 0 ? 102 : 72, { limb });
          }
        }
        makeHit(hits, 'kick', s, 82);
        makeHit(hits, 'kick', s + 2.0, 78);
      }
      break;
    }

    case 'etude-paradiddle': {
      pushDyn(0, 'mf');
      pushDyn(8, 'f');
      // RLRR LRLL
      const limbs = ['RH', 'LH', 'RH', 'RH', 'LH', 'RH', 'LH', 'LH'];
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 100);
          makeHit(hits, 'crash-right', s, 96);
          makeHit(hits, 'snare', s, 94);
          continue;
        }
        const mode = Math.floor(m / 4) % 3;
        for (let i = 0; i < 16; i++) {
          const limb = limbs[i % 8];
          const acc = i % 4 === 0;
          let piece = 'snare';
          if (mode === 1) piece = limb === 'RH' ? 'hihat-closed' : 'snare';
          else if (mode === 2) piece = limb === 'RH' ? (acc ? 'ride-bell' : 'ride') : (acc ? 'snare' : 'tom-mid');
          makeHit(
            hits,
            piece,
            s + i * 0.25,
            acc ? 100 : mode >= 1 && piece === 'snare' ? 42 : 66,
            { limb, articulation: acc ? 'accent' : mode >= 1 && piece === 'snare' ? 'ghost' : 'normal' },
          );
        }
        makeHit(hits, 'kick', s, 94);
        makeHit(hits, 'kick', s + 2.0, 88);
        if (mode >= 1) makeHit(hits, 'kick', s + 2.75, 80);
      }
      break;
    }

    case 'etude-linear-16th': {
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      // Strictly ONE limb per 16th-note slot!
      const patA = [
        ['kick', 'RF', 102], ['snare', 'LH', 40], ['hihat-closed', 'RH', 78], ['kick', 'RF', 90],
        ['snare', 'LH', 106], ['hihat-closed', 'RH', 74], ['kick', 'RF', 92], ['snare', 'LH', 42],
        ['hihat-closed', 'RH', 84], ['kick', 'RF', 96], ['snare', 'LH', 38], ['hihat-closed', 'RH', 76],
        ['snare', 'LH', 108], ['kick', 'RF', 92], ['hihat-open', 'RH', 88], ['snare', 'LH', 44],
      ];
      const patB = [
        ['kick', 'RF', 104], ['hihat-closed', 'RH', 78], ['snare', 'LH', 40], ['tom-high', 'RH', 86],
        ['snare', 'LH', 108], ['kick', 'RF', 94], ['hihat-closed', 'RH', 78], ['snare', 'LH', 40],
        ['tom-mid', 'RH', 88], ['kick', 'RF', 96], ['hihat-closed', 'RH', 76], ['tom-floor', 'RH', 92],
        ['snare', 'LH', 110], ['snare', 'RH', 84], ['kick', 'RF', 96], ['hihat-pedal', 'LF', 74],
      ];
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 106, { limb: 'RF' });
          break;
        }
        const pat = m >= 12 && m % 2 === 1 ? patB : patA;
        for (let i = 0; i < 16; i++) {
          const [piece, limb, vel] = pat[i];
          makeHit(hits, piece, s + i * 0.25, humanVel(vel, m * 17 + i, 3), {
            limb,
            articulation: vel <= 46 ? 'ghost' : vel >= 102 ? 'accent' : undefined,
          });
        }
      }
      break;
    }

    case 'etude-hihat-independence': {
      pushDyn(0, 'mp');
      pushDyn(8, 'mf');
      pushDyn(16, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'hihat-pedal', s, 82);
          makeHit(hits, 'kick', s, 96);
          makeHit(hits, 'ride', s, 90);
          continue;
        }
        const mode = Math.floor(m / 8);
        // Ride ostinato on all bars
        for (let b = 0; b < 4; b += 0.5) {
          makeHit(hits, 'ride', s + b, humanVel(b % 1 === 0 ? 78 : 62, m * 7 + b * 2));
        }
        // Left-foot hi-hat pedal evolves: quarters -> 2&4 -> offbeat eighths
        if (mode === 0) {
          for (let b = 0; b < 4; b++) makeHit(hits, 'hihat-pedal', s + b, 74);
        } else if (mode === 1) {
          makeHit(hits, 'hihat-pedal', s + 1.0, 78);
          makeHit(hits, 'hihat-pedal', s + 3.0, 78);
        } else {
          for (let b = 0.5; b < 4; b += 1.0) makeHit(hits, 'hihat-pedal', s + b, 80);
        }
        makeHit(hits, 'kick', s, 90);
        makeHit(hits, 'kick', s + 2.5, 84);
        makeHit(hits, 'snare', s + 1.0, 90, { limb: 'LH' });
        makeHit(hits, 'snare', s + 3.0, 92, { limb: 'LH' });
        if (m % 4 === 3) makeHit(hits, 'snare', s + 3.75, 76, { limb: 'LH' });
      }
      break;
    }

    case 'etude-ghost-notes': {
      pushDyn(0, 'mf');
      pushDyn(12, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 98);
          makeHit(hits, 'snare', s, 102, { articulation: 'accent' });
          makeHit(hits, 'crash-left', s, 92);
          continue;
        }
        for (let b = 0; b < 4; b += 0.5) {
          makeHit(hits, 'hihat-closed', s + b, humanVel(b % 1 === 0 ? 78 : 60, m * 11 + b * 2));
        }
        // Extreme dynamic contrast between 108 accents and 32 ghost taps
        makeHit(hits, 'snare', s + 1.0, 108, { articulation: 'accent', limb: 'LH' });
        makeHit(hits, 'snare', s + 3.0, 108, { articulation: 'accent', limb: 'LH' });
        const ghosts = m % 2 === 0 ? [0.75, 1.75, 2.25, 3.75] : [0.25, 1.25, 1.75, 2.75, 3.25];
        for (const g of ghosts) makeHit(hits, 'snare', s + g, humanVel(33, m * 13 + g * 4, 3), { articulation: 'ghost', limb: 'LH' });
        makeHit(hits, 'kick', s, 96);
        makeHit(hits, 'kick', s + 2.0, 88);
        if (m % 2 === 1) makeHit(hits, 'kick', s + 2.5, 86);
      }
      break;
    }

    case 'etude-tom-fills': {
      pushDyn(0, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 108);
          makeHit(hits, 'crash-right', s, 106);
          makeHit(hits, 'crash-left', s, 100, { limb: 'LH' });
          continue;
        }
        if (m % 2 === 0) {
          // Setup groove bar
          if (m > 0) makeHit(hits, m % 4 === 0 ? 'crash-left' : 'crash-right', s, 102);
          for (let b = 0; b < 4; b += 0.5) {
            if (b === 0 && m > 0) continue;
            makeHit(hits, b === 3.5 ? 'hihat-open' : 'hihat-closed', s + b, 80);
          }
          makeHit(hits, 'kick', s, 100);
          makeHit(hits, 'kick', s + 2.0, 94);
          makeHit(hits, 'kick', s + 2.5, 90);
          makeHit(hits, 'snare', s + 1.0, 102);
          makeHit(hits, 'snare', s + 3.0, 104);
        } else {
          // Dedicated syncopated tom-fill bar
          const variant = Math.floor(m / 2) % 3;
          if (variant === 0) {
            const seq = ['snare', 'tom-high', 'tom-high', 'kick', 'tom-mid', 'tom-mid', 'kick', 'tom-floor', 'tom-floor', 'kick', 'snare', 'tom-high', 'tom-mid', 'tom-floor', 'tom-floor', 'kick'];
            seq.forEach((p, idx) => {
              const limb = p === 'kick' ? 'RF' : idx % 2 === 0 ? 'RH' : 'LH';
              makeHit(hits, p, s + idx * 0.25, p === 'kick' ? 96 : 94 + (idx % 4 === 0 ? 10 : 0), { limb });
            });
          } else if (variant === 1) {
            const slots = [
              [0, 'tom-high', 98], [0.5, 'tom-high', 92], [0.75, 'kick', 94],
              [1.0, 'snare', 104], [1.5, 'tom-mid', 96], [1.75, 'tom-mid', 88],
              [2.0, 'kick', 100], [2.25, 'tom-floor', 96], [2.5, 'tom-floor', 102],
              [3.0, 'snare', 106], [3.25, 'tom-high', 98], [3.5, 'tom-mid', 100], [3.75, 'tom-floor', 108],
            ];
            for (const [o, p, v] of slots) makeHit(hits, p, s + o, v, { limb: p === 'kick' ? 'RF' : Math.round(o * 4) % 2 === 0 ? 'RH' : 'LH' });
          } else {
            const slots = [
              [0, 'snare', 102], [0.25, 'snare', 72], [0.5, 'kick', 96],
              [0.75, 'tom-high', 96], [1.0, 'tom-high', 92], [1.5, 'kick', 98],
              [1.75, 'tom-mid', 98], [2.0, 'tom-mid', 92], [2.5, 'kick', 100],
              [2.75, 'tom-floor', 100], [3.0, 'tom-floor', 102], [3.5, 'snare', 108], [3.75, 'snare', 108],
            ];
            for (const [o, p, v] of slots) makeHit(hits, p, s + o, v, { limb: p === 'kick' ? 'RF' : Math.round(o * 4) % 2 === 0 ? 'RH' : 'LH' });
          }
        }
      }
      break;
    }

    case 'beg-quarter-pulse': {
      pushDyn(0, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 94);
          makeHit(hits, 'crash-left', s, 88);
          continue;
        }
        for (let b = 0; b < 4; b++) makeHit(hits, 'hihat-closed', s + b, 72 + (b === 0 ? 8 : 0));
        makeHit(hits, 'kick', s, 90);
        makeHit(hits, 'kick', s + 2.0, 86);
        makeHit(hits, 'snare', s + 1.0, 88);
        makeHit(hits, 'snare', s + 3.0, 88);
      }
      break;
    }

    case 'beg-classic-8beat': {
      pushDyn(0, 'mf');
      pushDyn(8, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 98);
          makeHit(hits, 'crash-left', s, 94);
          continue;
        }
        if (m === 8) makeHit(hits, 'crash-right', s, 94);
        for (let b = 0; b < 4; b += 0.5) {
          if (b === 0 && m === 8) continue;
          makeHit(hits, 'hihat-closed', s + b, b % 1 === 0 ? 78 : 62);
        }
        makeHit(hits, 'kick', s, 94);
        makeHit(hits, 'kick', s + 2.0, 88);
        if (m >= 8) makeHit(hits, 'kick', s + 2.5, 82);
        makeHit(hits, 'snare', s + 1.0, 94);
        makeHit(hits, 'snare', s + 3.0, 94);
      }
      break;
    }

    case 'beg-four-on-floor': {
      pushDyn(0, 'mf');
      pushDyn(8, 'f');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 100);
          makeHit(hits, 'crash-right', s, 94);
          continue;
        }
        for (let b = 0; b < 4; b++) {
          makeHit(hits, 'kick', s + b, 94);
          makeHit(hits, m >= 8 && b % 2 === 1 ? 'hihat-open' : 'hihat-closed', s + b + 0.5, 72);
        }
        makeHit(hits, 'snare', s + 1.0, 96);
        makeHit(hits, 'snare', s + 3.0, 96);
      }
      break;
    }

    case 'beg-waltz-3-4': {
      pushDyn(0, 'mp');
      pushDyn(8, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 3;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 90);
          makeHit(hits, 'ride', s, 84);
          continue;
        }
        const cym = m >= 8 ? 'ride' : 'hihat-closed';
        makeHit(hits, cym, s, 76);
        makeHit(hits, cym, s + 1.0, 62);
        makeHit(hits, cym, s + 2.0, 62);
        makeHit(hits, 'kick', s, 88);
        makeHit(hits, m >= 8 ? 'snare' : 'rimshot', s + 1.0, 74);
        makeHit(hits, m >= 8 ? 'snare' : 'rimshot', s + 2.0, 70);
      }
      break;
    }

    case 'beg-backbeat-fills': {
      pushDyn(0, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        const fill = m === 3 || m === 7 || m === 11 || m === 14;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 98);
          makeHit(hits, 'crash-left', s, 94);
          continue;
        }
        if (m > 0 && m % 4 === 0) makeHit(hits, 'crash-left', s, 92);
        const end = fill ? 2.0 : 4.0;
        for (let b = 0; b < end; b += 0.5) {
          if (b === 0 && m > 0 && m % 4 === 0) continue;
          makeHit(hits, 'hihat-closed', s + b, b % 1 === 0 ? 78 : 62);
        }
        makeHit(hits, 'kick', s, 94);
        if (!fill) makeHit(hits, 'kick', s + 2.0, 88);
        makeHit(hits, 'snare', s + 1.0, 94);
        if (!fill) makeHit(hits, 'snare', s + 3.0, 94);
        else {
          makeHit(hits, 'snare', s + 2.0, 88, { limb: 'RH' });
          makeHit(hits, 'tom-high', s + 2.5, 90, { limb: 'LH' });
          makeHit(hits, 'tom-mid', s + 3.0, 92, { limb: 'RH' });
          makeHit(hits, 'tom-floor', s + 3.5, 96, { limb: 'LH' });
        }
      }
      break;
    }

    case 'beg-sixteenth-hat': {
      pushDyn(0, 'mf');
      for (let m = 0; m < bars; m++) {
        const s = m * 4;
        if (m === bars - 1) {
          makeHit(hits, 'kick', s, 96);
          makeHit(hits, 'crash-right', s, 92);
          continue;
        }
        for (let b = 0; b < 4; b += 0.25) {
          const isQ = Math.abs(b - Math.round(b)) < 0.01;
          const isE = Math.abs(b * 2 - Math.round(b * 2)) < 0.01;
          const limb = Math.round(b * 4) % 2 === 0 ? 'RH' : 'LH';
          if (b === 1.0 || b === 3.0) {
            makeHit(hits, 'snare', s + b, 94, { limb: 'LH' });
            continue;
          }
          makeHit(hits, 'hihat-closed', s + b, isQ ? 80 : isE ? 66 : 54, { limb });
        }
        makeHit(hits, 'kick', s, 94);
        makeHit(hits, 'kick', s + 2.0, 88);
        if (m >= 8) makeHit(hits, 'kick', s + 2.5, 84);
      }
      break;
    }

    default:
      throw new Error(`Unknown pure drum generator: ${spec.generator}`);
  }

  return { hits, dynamics, usesTriplets, totalBeats };
}

/**
 * Cleans hits: snaps to musical grid, clamps inside [0, totalBeats), removes duplicate
 * same-piece timestamps and physical limb conflicts, sorts canonically, and assigns IDs.
 */
function finalizeHits(rawHits, totalBeats, usesTriplets) {
  const maxStart = Math.max(0, totalBeats - 0.125);
  const byTimePiece = new Set();
  const byTimeLimb = new Map();
  const cleaned = [];

  // Sort high-priority accents first when deduplicating limb collisions
  const sorted = [...rawHits]
    .map((h) => ({
      ...h,
      startBeat: clamp(snapToGrid(h.startBeat, usesTriplets), 0, maxStart),
    }))
    .sort(
      (a, b) =>
        a.startBeat - b.startBeat ||
        b.velocity - a.velocity ||
        (LIMB_ORDER[a.limb] ?? 9) - (LIMB_ORDER[b.limb] ?? 9),
    );

  for (const h of sorted) {
    const tKey = Math.round(h.startBeat * 1000);
    const tpKey = `${tKey}:${h.midi}`;
    if (byTimePiece.has(tpKey)) continue;

    let limb = h.limb;
    const tlKey = `${tKey}:${limb}`;
    if (byTimeLimb.has(tlKey)) {
      // Try swapping hands for upper-kit simultaneous hits
      if (limb === 'RH' && !byTimeLimb.has(`${tKey}:LH`)) limb = 'LH';
      else if (limb === 'LH' && !byTimeLimb.has(`${tKey}:RH`)) limb = 'RH';
      else continue;
    }

    byTimePiece.add(tpKey);
    byTimeLimb.set(`${tKey}:${limb}`, true);
    cleaned.push({ ...h, limb });
  }

  cleaned.sort(
    (a, b) =>
      a.startBeat - b.startBeat ||
      (LIMB_ORDER[a.limb] ?? 9) - (LIMB_ORDER[b.limb] ?? 9) ||
      a.midi - b.midi,
  );

  const notes = cleaned.map((h, i) => ({
    id: `d-${i + 1}`,
    midi: h.midi,
    startBeat: roundBeat(h.startBeat),
    durationBeats: roundBeat(Math.min(h.durationBeats, Math.max(0.125, totalBeats - h.startBeat))),
    velocity: h.velocity,
    hand: FOOT_PIECES.has(h.piece) ? 'left' : 'right',
    finger: 1,
    articulation: h.articulation,
    drumMeta: {
      piece: h.piece,
      limb: h.limb,
      articulation: h.articulation,
    },
  }));

  const pieceOrder = [
    'kick',
    'snare',
    'rimshot',
    'hihat-closed',
    'hihat-open',
    'hihat-pedal',
    'tom-high',
    'tom-mid',
    'tom-floor',
    'crash-left',
    'crash-right',
    'ride',
    'ride-bell',
  ];
  const used = new Set(notes.map((n) => MIDI_TO_PIECE[n.midi]).filter(Boolean));
  const kitPieces = pieceOrder.filter((p) => used.has(p));

  return { notes, kitPieces };
}

/**
 * Picks the most representative high-energy 30–60 second excerpt and encodes it
 * using the repository's shared PVSP v1 `toPreviewField` / `validatePreviewField`.
 */
function buildPreview(id, notes, bpm, ts, totalBeats, pickupBeats) {
  const beatsPerMeasure = beatsPerMeasureOf(ts);
  const totalSec = (totalBeats * 60) / bpm;
  const targetSec = totalSec <= 60 ? totalSec : 42;
  const targetBeats = Math.min(totalBeats, (targetSec * bpm) / 60);

  let bestStart = 0;
  if (totalBeats > targetBeats + beatsPerMeasure) {
    let bestScore = -1;
    const step = beatsPerMeasure;
    for (let s = 0; s <= totalBeats - targetBeats + 0.01; s += step) {
      const e = s + targetBeats;
      let score = 0;
      for (const n of notes) {
        if (n.startBeat >= s && n.startBeat < e) {
          score += n.velocity / 100 + (CYMBAL_PIECES.has(MIDI_TO_PIECE[n.midi]) ? 0.15 : 0.25);
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestStart = s;
      }
    }
  }
  const startBeat = roundBeat(Math.max(0, Math.min(bestStart, Math.max(0, totalBeats - targetBeats))));
  const endBeat = roundBeat(Math.min(totalBeats, startBeat + targetBeats));
  const spanBeats = Math.max(beatsPerMeasure, endBeat - startBeat);
  const startSec = (startBeat * 60) / bpm;
  const endSec = (endBeat * 60) / bpm;

  let excerptNotes = notes.filter((n) => n.startBeat >= startBeat && n.startBeat < endBeat);
  if (!excerptNotes.length) excerptNotes = notes.slice(0, Math.min(64, notes.length));

  // Keep under PVSP limit (4095) cleanly
  if (excerptNotes.length > 900) {
    const stride = Math.ceil(excerptNotes.length / 900);
    excerptNotes = excerptNotes.filter((_, i) => i % stride === 0);
  }

  let minPitch = 57;
  let maxPitch = 36;
  const mapped = excerptNotes.map((n, idx) => {
    const midi = clamp(n.midi, 36, 57);
    if (midi < minPitch) minPitch = midi;
    if (midi > maxPitch) maxPitch = midi;
    const x = clamp((n.startBeat - startBeat) / spanBeats, 0, 1);
    const w = clamp(n.durationBeats / spanBeats, 0.002, 0.18);
    const hand = n.hand === 'left' ? 0 : 1;
    const isLead = n.midi === 38 || n.midi === 49 || n.midi === 57 || n.midi === 53;
    const velTier = n.velocity >= 100 ? 3 : n.velocity >= 75 ? 2 : n.velocity >= 50 ? 1 : 0;
    return { qx: Math.round(x * 4095), idx, x, w, midi, hand, isLead, velTier };
  });
  mapped.sort((a, b) => a.qx - b.qx || a.idx - b.idx);

  const minMidi = Math.max(36, Math.min(minPitch - 1, 55));
  const maxMidi = Math.min(57, Math.max(minMidi + 2, maxPitch + 1));
  const safePickup = pickupBeats >= 0 && pickupBeats < beatsPerMeasure ? pickupBeats : 0;

  const previewField = toPreviewField({
    id,
    startSec,
    endSec,
    totalSec: Math.max(endSec, totalSec),
    beatsPerMeasure,
    startBeat,
    endBeat,
    pickupBeats: safePickup,
    minMidi,
    maxMidi,
    notes: mapped,
    chords: [],
  });
  validatePreviewField(previewField, id);
  return previewField;
}

// =============================================================================
// Curated 53-Song Drum Catalog Specifications
// =============================================================================

const BACKING_SONGS = [
  // ---- Pop & Rock (15) ----
  {
    id: 'drm-pop-haikuo-tiankong',
    slug: 'haikuo-tiankong-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-beyond-haikuo-tiankong',
    style: 'ballad-rock',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 72,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 416,
    titleZh: '海阔天空（架子鼓配鼓）',
    titleEn: 'Boundless Oceans, Vast Skies (Drum Backing)',
    composer: 'Beyond',
    accentColor: '#f59e0b',
    grooveStyle: '粤语摇滚抒情 · Cantopop Power Ballad',
    popularityScore: 99,
    year: '1993',
    eraOrStyle: '粤语摇滚 · Cantopop Rock',
    description: '依原钢琴谱能量曲线编配，前奏克制留白，主歌敲击鼓边，副歌切换吊镲与宽阔军鼓反拍推进。',
    techniqueFocus: ['抒情摇滚动态分层', '鼓边转全击军鼓', '副歌吊镲推进'],
    detailedIntro: 'Beyond 的经典摇滚名曲《海阔天空》以钢琴织体起兴，逐步积聚成开阔激昂的乐队音墙。这套鼓谱严格对齐站内钢琴谱 72 BPM 与 416 拍总时长，依据各小节密度与力度自动识别主歌、预副歌与高潮段落：开头轻触闭镲让钢琴旋律呼吸，进入副歌后用左/右吊镲与扎实底鼓撑起宽广的摇滚张力，尾声自然收束于最后一个和弦。',
    practiceTips: [
      '前奏和第一段主歌保持轻盈触击，让钢琴琶音与人声线条清晰浮出。',
      '预副歌通鼓过门时注意拍速稳定，切忌因情绪升温提前抢拍。',
      '副歌改用叮叮镲与开镲时控制音量比例，避免盖住伴奏和声层次。',
    ],
    detailedIntroEn: 'Beyond’s Cantonese rock anthem opens with intimate piano arpeggios before swelling into a wide-screen stadium chorus. This drum chart mirrors the exact 72 BPM pulse and 416-beat span of the paired piano score, reading bar-by-bar density and velocity to shift from hushed hi-hat pulse and cross-stick verses into sweeping crash-driven choruses and a poised final cadence.',
    practiceTipsEn: [
      'Keep the opening verse light and restrained so the piano melody breathes comfortably above the pocket.',
      'Hold steady tempo through pre-chorus tom fills without rushing toward the chorus downbeat.',
      'Balance ride and open hi-hat levels during the big refrains so the harmonic bed stays clear.',
    ],
  },
  {
    id: 'drm-pop-guanghui-suiyue',
    slug: 'guanghui-suiyue-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-beyond-guanghui-suiyue',
    style: 'ballad-rock',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 66,
    tempoMarking: 'Adagio',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 340,
    titleZh: '光辉岁月（架子鼓配鼓）',
    titleEn: 'Glorious Years (Drum Backing)',
    composer: 'Beyond',
    accentColor: '#f59e0b',
    grooveStyle: '慢板抒情摇滚 · Classic Rock Ballad',
    popularityScore: 95,
    year: '1990',
    eraOrStyle: '粤语摇滚 · Cantopop Rock',
    description: '宽广稳健的 66 BPM 慢摇滚律动，搭配通鼓层层推进与厚实的副歌反拍。',
    techniqueFocus: ['慢拍子时间感', '通鼓过门连贯性', '强弱呼吸控制'],
    detailedIntro: '66 BPM 的慢速摇滚最考验鼓手对每一拍内部时值的耐心与把控。《光辉岁月》配鼓紧贴钢琴伴奏起伏，主歌采用克制的鼓边与闭镲稳住脉冲，乐句交界处填入从高音通鼓落向落地通鼓的抒情过门，高潮段落以饱满军鼓与交替吊镲烘托厚重的时代感。',
    practiceTips: [
      '在心中细分八分音符或十六分音符，避免慢速军鼓反拍出现微弱拖拍。',
      '每逢四小节或八小节过渡过门，提前准备双臂横向移动路径。',
      '尝试关闭伴奏单练底鼓与军鼓骨架，确认律动自身稳如磐石。',
    ],
    detailedIntroEn: 'Slow rock at 66 BPM tests every drummer’s patience and subdivision accuracy. Built directly around the paired piano score’s dynamic contour, this arrangement grounds the verses with warm cross-stick and closed hi-hat, bridges phrases with descending tom cascades, and opens wide into resonant backbeats and alternating crashes at every chorus peak.',
    practiceTipsEn: [
      'Subdivide eighth or sixteenth notes internally so slow backbeats never drift behind the pulse.',
      'Anticipate lateral arm travel before entering each descending four- or eight-bar tom fill.',
      'Mute the piano briefly and verify that the kick-and-snare skeleton grooves cleanly on its own.',
    ],
  },
  {
    id: 'drm-pop-guyongzhe',
    slug: 'guyongzhe-drums',
    category: 'pop',
    backingPianoSongId: 'pop-eason-guyongzhe',
    style: 'ballad-rock',
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 65,
    tempoMarking: 'Adagio',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 276,
    titleZh: '孤勇者（架子鼓配鼓）',
    titleEn: 'Lonely Warrior (Drum Backing)',
    composer: '陈奕迅 Eason Chan',
    accentColor: '#f59e0b',
    grooveStyle: '现代叙事摇滚 · Dramatic Pop Rock',
    popularityScore: 96,
    year: '2021',
    eraOrStyle: '华语流行摇滚 · Mandopop Rock',
    description: '由压抑低吟到骤然爆发的强对比叙事鼓组，副歌与钢琴低音切分紧密咬合。',
    techniqueFocus: ['极弱到极强爆发', '鬼音与重音对比', '底鼓切分同步'],
    detailedIntro: '《孤勇者》的魅力在于暗涌般的低沉主歌与骤然燃爆的副歌反差。本谱紧随原钢琴谱 276 拍的能量陡升，主歌压低踩镲并点缀轻柔鬼音，预副歌用连续推进引发张力，副歌第一拍双声部强力砸落吊镲与底鼓，让每句呐喊都获得干脆利落的节奏支撑。',
    practiceTips: [
      '将主歌与副歌的落棒高度明确拉开，做出戏剧性的音量反差。',
      '留意伴奏低音切分处新增的底鼓重音，确保右脚起落干净无多余粘连。',
      '副歌前的大过门保持最后一颗军鼓与次小节底鼓的无缝衔接。',
    ],
    detailedIntroEn: 'Driven by sharp contrast between brooding low verses and explosive choruses, Lonely Warrior demands dramatic dynamic control. This chart follows the exact energy spikes of the 276-beat piano score, weaving quiet ghost notes under the restrained opening before detonating into accented backbeats, locked bass-drum syncopations, and full crash downbeats.',
    practiceTipsEn: [
      'Separate stick heights clearly between verse and chorus to deliver genuine theatrical contrast.',
      'Lock right-foot rebound cleanly on syncopated kick hits that reinforce the piano bass line.',
      'Connect the final fill stroke straight into the chorus crash and kick without pausing.',
    ],
  },
  {
    id: 'drm-pop-qifengle',
    slug: 'qifengle-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-qifengle',
    style: 'mandopop-groove',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 80,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 276,
    titleZh: '起风了（架子鼓配鼓）',
    titleEn: 'The Wind Rises (Drum Backing)',
    composer: '买辣椒也用券 Mai Lajiao',
    accentColor: '#f59e0b',
    grooveStyle: '日系流行摇滚 · Melodic J-Pop Groove',
    popularityScore: 93,
    year: '2017',
    eraOrStyle: '华语流行 · Mandopop',
    description: '灵动舒展的 80 BPM 流行律动，融入细腻鬼音与通透开镲，衬托起伏绵延的旋律。',
    techniqueFocus: ['流行鬼音律动', '轻盈踩镲层次', '情绪递进过门'],
    detailedIntro: '《起风了》以流动感十足的副歌线条深受喜爱。鼓谱针对 80 BPM 的抒情流行语汇做了细致设计：前奏轻巧留白，主歌用鼓边和低调踩镲托住节奏，副歌放开手腕引入鬼音与清亮叮叮镲，让鼓声如海风般推动整曲绵延前行。',
    practiceTips: [
      '练习左手在二、四拍重音前后穿插轻声鬼音，保持棒尖贴近鼓皮。',
      '过门不必过分密满，留出些许空气感更契合歌曲明亮怀旧的气质。',
      '从闭镲过渡到开镲时，左脚抬起幅度要小而干脆。',
    ],
    detailedIntroEn: 'Built around sweeping melodic arcs at 80 BPM, The Wind Rises benefits from an airy, mobile drum feel rather than heavy pounding. This arrangement leaves breathing room in the intro, lays down warm cross-stick verses, and blossoms into buoyant ghost-noted grooves, crisp open-hat lifts, and luminous ride cymbals across the chorus.',
    practiceTipsEn: [
      'Keep stick tips low on ghost taps nestled around beats two and four so accents pop effortlessly.',
      'Resist overfilling phrase transitions; space preserves the nostalgic lift of the melody.',
      'Use small, decisive left-foot releases when shifting from tight closed hats to open barks.',
    ],
  },
  {
    id: 'drm-pop-jay-daoxiang',
    slug: 'jay-daoxiang-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-jay-daoxiang',
    style: 'mandopop-groove',
    difficulty: 4,
    difficultyLabel: '4 级',
    bpm: 81,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 292,
    titleZh: '稻香（架子鼓配鼓）',
    titleEn: 'Rice Field (Drum Backing)',
    composer: '周杰伦 Jay Chou',
    accentColor: '#f59e0b',
    grooveStyle: '民谣说唱流行 · Acoustic Folk Pop',
    popularityScore: 94,
    year: '2008',
    eraOrStyle: '华语流行 · Mandopop',
    description: '轻松愉悦的原声民谣律动，清脆鼓边与跳跃底鼓勾勒出温暖的夏日田园气息。',
    techniqueFocus: ['轻松摇摆律动', '鼓边音色控制', '清爽短过门'],
    detailedIntro: '《稻香》温暖明快，鼓组编配追求弹性与松弛感而非厚重声浪。81 BPM 下右手保持轻快八分音符踩镲，左手灵活交替鼓边敲击与轻盈军鼓，辅以适度的鬼音切分和简洁通鼓短句，与钢琴伴奏交织出阳光明朗的律动画面。',
    practiceTips: [
      '双肩放松、手腕自然弹性运棒，避免敲出僵硬生涩的机械感。',
      '敲鼓边时将鼓棒后半段稳搭鼓皮，寻找清脆木质共振最佳甜点。',
      '关注每逢副歌切入前的简短通鼓过渡，保持轻快跃动的表情。',
    ],
    detailedIntroEn: 'Rice Field glows with relaxed acoustic warmth, calling for buoyancy and smile rather than sheer volume. At 81 BPM this chart floats on bright eighth-note hi-hats, crisp cross-stick verses, supple ghost notes, and compact tom pick-ups that dance cleanly alongside the paired piano arrangement.',
    practiceTipsEn: [
      'Keep shoulders loose and let wrists rebound naturally so the pocket feels relaxed rather than stiff.',
      'Rest the butt of the stick cleanly on the head to find the sweet wooden resonance of the cross-stick.',
      'Keep brief pre-chorus tom pick-ups light and buoyant to match the sunny folk-pop character.',
    ],
  },
  {
    id: 'drm-pop-jay-qilixiang',
    slug: 'jay-qilixiang-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-jay-qilixiang',
    style: 'mandopop-groove',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 75,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 328,
    titleZh: '七里香（架子鼓配鼓）',
    titleEn: 'Common Jasmine Orange (Drum Backing)',
    composer: '周杰伦 Jay Chou',
    accentColor: '#f59e0b',
    grooveStyle: '华语抒情流行 · Mandopop Ballad Groove',
    popularityScore: 95,
    year: '2004',
    eraOrStyle: '华语流行 · Mandopop',
    description: '温柔细腻的 75 BPM 抒情流行鼓谱，层次分明的鬼音与通鼓回旋完美承接诗意旋律。',
    techniqueFocus: ['抒情鬼音装饰', '踩镲叮叮镲切换', '平稳乐句过渡'],
    detailedIntro: '《七里香》节奏舒缓却极富流动感。本谱在 75 BPM 上安排了从极轻踩镲与鼓边到丰满叮叮镲副歌的完整情绪弧线，细腻的十六分鬼音轻抚军鼓边缘，恰到好处的底鼓呼应让伴奏与鼓组融为一体。',
    practiceTips: [
      '先单独打顺每一小节的底鼓与军鼓骨架，再叠加左手轻声鬼音。',
      '切换到叮叮镲时将击点移向镲面中段，得到柔润明亮的长音。',
      '在尾奏收束前逐渐收窄挥棒幅度，营造渐远余韵。',
    ],
    detailedIntroEn: 'Flowing gently at 75 BPM, Common Jasmine Orange thrives on subtle motion beneath its poetic melody. This arrangement arcs from hushed cross-stick and closed hi-hat into shimmering ride-cymbal choruses, lacing soft sixteenth-note ghosts and responsive bass-drum placements tightly against the piano accompaniment.',
    practiceTipsEn: [
      'Solidify the kick-and-snare backbone first before layering delicate left-hand ghost notes.',
      'Strike the mid-bow of the ride cymbal for a warm, shimmering wash that blends cleanly with piano.',
      'Taper stick heights gradually through the outro to let the final cadence glow and fade.',
    ],
  },
  {
    id: 'drm-pop-gem-guangnian',
    slug: 'gem-guangnian-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-gem-guangnian',
    style: 'ballad-rock',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 88,
    tempoMarking: 'Andantino',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 340,
    titleZh: '光年之外（架子鼓配鼓）',
    titleEn: 'Light Years Away (Drum Backing)',
    composer: '邓紫棋 G.E.M.',
    accentColor: '#f59e0b',
    grooveStyle: '电影流行摇滚 · Cinematic Pop Rock',
    popularityScore: 92,
    year: '2016',
    eraOrStyle: '华语流行 · Mandopop',
    description: '富有电影空间感的 88 BPM 流行摇滚鼓谱，副歌厚实反拍与宽阔吊镲层层推送。',
    techniqueFocus: ['宽阔摇滚反拍', '力量控制与平衡', '段落爆发衔接'],
    detailedIntro: '作为科幻电影主题曲，《光年之外》自带星际般的宏大景深。88 BPM 鼓谱紧扣原钢琴谱能量变化，前段用克制闭镲维持悬疑张力，副歌爆发时左/右吊镲交替绽放，底鼓与军鼓咬合强劲，营造开阔震撼的推进力。',
    practiceTips: [
      '主歌保持稳定轻触，为副歌预留充沛的动态升级空间。',
      '砸击左/右吊镲时顺势扫击边缘，让金属延音圆润不刺耳。',
      '留意第三小节末至第四小节的通鼓起落，保持节奏重心不下沉。',
    ],
    detailedIntroEn: 'Written as a sci-fi film anthem, Light Years Away spans intimate whispers and panoramic choruses. At 88 BPM this chart holds coiled tension through hushed opening bars before erupting with broad alternating crashes, punchy rock backbeats, and forward-driving kick patterns aligned to the paired piano track.',
    practiceTipsEn: [
      'Reserve dynamic headroom in the verses so the soaring choruses feel genuinely expansive.',
      'Glance across the crash edges smoothly rather than stabbing downward to achieve lush sustain.',
      'Stay lifted on the phrasing transitions so forward momentum never sags before a chorus drop.',
    ],
  },
  {
    id: 'drm-pop-beatles-hey-jude',
    slug: 'beatles-hey-jude-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-beatles-hey-jude',
    style: 'ballad-rock',
    difficulty: 4,
    difficultyLabel: '4 级',
    bpm: 74,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 332,
    titleZh: 'Hey Jude（架子鼓配鼓）',
    titleEn: 'Hey Jude (Drum Backing)',
    composer: 'The Beatles',
    accentColor: '#f59e0b',
    grooveStyle: '经典英伦摇滚 · Classic British Rock',
    popularityScore: 95,
    year: '1968',
    eraOrStyle: '经典摇滚 · Classic Rock',
    description: '致敬 Ringo Starr 极简却极具呼吸感的鼓乐美学，从轻柔伴奏一路渐强至合唱高潮。',
    techniqueFocus: ['极简摇滚美学', '长跨度渐强控制', '松弛反拍质感'],
    detailedIntro: '《Hey Jude》是经典摇滚从寂静走向万人合唱的范本。鼓谱延续 Ringo Starr 朴实动人的律动理念：前段让钢琴安静叙事，中段稳步加入柔和反拍与温暖过门，越到后段越饱满昂扬，每一拍都充满人情味与凝聚力。',
    practiceTips: [
      '追求军鼓稍微靠后一点的松弛感，体现经典老摇滚的醇厚温度。',
      '不要过度添加复杂切分，用饱满稳定的大骨架带动全曲情绪。',
      '感受整曲长达 332 拍的渐强坡度，避免过早耗尽音量余量。',
    ],
    detailedIntroEn: 'Hey Jude remains the gold standard for patient, communal rock escalation. Echoing Ringo Starr’s unpretentious musicality, this drum chart lets the opening piano breathe undisturbed before laying in a warm, unhurried pocket that builds steadily into the exultant sing-along finale.',
    practiceTipsEn: [
      'Let beats two and four sit ever so slightly relaxed to capture classic analog warmth.',
      'Favor bold simplicity over busy fills so the groove pulls every phrase together.',
      'Pace the gradual swell across all 332 beats without peaking too early.',
    ],
  },
  {
    id: 'drm-pop-lennon-imagine',
    slug: 'lennon-imagine-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-lennon-imagine',
    style: 'ballad-rock',
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 76,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 228,
    titleZh: 'Imagine（架子鼓配鼓）',
    titleEn: 'Imagine (Drum Backing)',
    composer: 'John Lennon',
    accentColor: '#f59e0b',
    grooveStyle: '温柔慢板摇滚 · Gentle Ballad Rock',
    popularityScore: 91,
    year: '1971',
    eraOrStyle: '经典流行 · Classic Pop',
    description: '极其克制纯净的 76 BPM 慢板鼓谱，以轻触踩镲与鼓边衬托晶莹的钢琴分解和弦。',
    techniqueFocus: ['极简弱奏控制', '稳定鼓边敲击', '呼吸感与留白'],
    detailedIntro: '《Imagine》并不需要喧嚣的鼓声，而是需要如心跳般平稳温柔的支撑。本谱遵循“少即是多”的原则，全曲保持克制温暖的力度区间，在副歌处轻微拉开声场并点缀柔润吊镲，是初学到进阶鼓手练习动态收放的极佳曲目。',
    practiceTips: [
      '将整体力度控制在 pp 至 mf 之间，细听自己鼓声是否与钢琴和弦融合。',
      '利用鼓棒自然重力轻落踩镲，避免压紧手腕导致音色发硬。',
      '把这首曲子当作“聆听伴奏”的专项训练，培养乐队合作意识。',
    ],
    detailedIntroEn: 'Imagine thrives on purity and restraint rather than loud percussion. Guided by a less-is-more aesthetic at 76 BPM, this chart acts as a gentle heartbeat beneath the crystalline piano chords, opening subtly at the refrains with feather-light cymbals and calm, reassuring cross-stick articulation.',
    practiceTipsEn: [
      'Stay comfortably between pp and mf and listen intently to how drums sit inside the piano harmony.',
      'Let gravity do the work on closed hi-hats instead of squeezing the stick tightly.',
      'Treat the piece as an ensemble listening study to sharpen accompaniment sensitivity.',
    ],
  },
  {
    id: 'drm-pop-ed-shape-of-you',
    slug: 'ed-shape-of-you-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-ed-shape-of-you',
    style: 'shape-of-you',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 120,
    tempoMarking: 'Allegretto',
    timeSignature: { numerator: 12, denominator: 8 },
    pickupBeats: 0,
    totalBeats: 402,
    titleZh: 'Shape of You（架子鼓配鼓）',
    titleEn: 'Shape of You (Drum Backing)',
    composer: 'Ed Sheeran',
    accentColor: '#f59e0b',
    grooveStyle: '现代流行舞厅 · Dancehall Pop Groove',
    popularityScore: 94,
    year: '2017',
    eraOrStyle: '现代流行 · Contemporary Pop',
    description: '招牌式切分底鼓与木质鼓边交织的轻快舞曲律动，与原钢琴谱三连音摇曳感丝丝入扣。',
    techniqueFocus: ['切分舞厅底鼓', '三连音弹性感觉', '干脆鼓边反拍'],
    detailedIntro: '《Shape of You》的标志性节奏源自加勒比舞厅律动：重拍与切分点紧密咬合，让人听见第一小节便忍不住跟着点头。本谱精准对齐站内钢琴谱 120 BPM 与 12/8 拍号结构，用清脆鼓边开场，副歌转为弹性十足的军鼓与踩镲，呈现极强的现代律动感。',
    practiceTips: [
      '重点练熟底鼓在第一拍正拍、第二拍后半拍及第三拍切分位置的三点循环。',
      '保持踩镲干脆短促，不要过度拖泥带水，突出舞蹈弹性。',
      '副歌前注意与钢琴低音节奏同步落点，展现紧实利落的低频合力。',
    ],
    detailedIntroEn: 'Instantaneously recognizable from bar one, Shape of You blends tropical dancehall syncopation with crisp pop minimalism. Matched directly to the paired piano score’s 120 BPM pulse and 12/8 catalog meter, this arrangement locks tight cross-stick backbeats against buoyant kick syncopations before blooming into full energetic choruses.',
    practiceTipsEn: [
      'Loop the three-hit dancehall bass-drum motif until it feels completely effortless and hypnotic.',
      'Keep hi-hat articulation dry and punchy to accentuate the buoyant dance bounce.',
      'Sync kick accents cleanly with the piano bass register as each chorus kicks in.',
    ],
  },
  {
    id: 'drm-pop-alan-faded',
    slug: 'alan-faded-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-alan-faded',
    style: 'faded',
    difficulty: 4,
    difficultyLabel: '4 级',
    bpm: 90,
    tempoMarking: 'Andantino',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 312,
    titleZh: 'Faded（架子鼓配鼓）',
    titleEn: 'Faded (Drum Backing)',
    composer: 'Alan Walker',
    accentColor: '#f59e0b',
    grooveStyle: '电音流行 · Melodic EDM Four-on-the-Floor',
    popularityScore: 93,
    year: '2015',
    eraOrStyle: '电子流行 · Electronic Pop',
    description: '从空灵闭镲铺垫切入强劲四四拍底鼓与反拍开镲，用原声架子鼓演绎电音 Drop 冲击力。',
    techniqueFocus: ['四四拍稳定底鼓', '反拍开镲咬合', '电音 Drop 过门'],
    detailedIntro: '《Faded》将忧郁钢琴主线与宽广电音节拍结合得天衣无缝。本谱在 90 BPM 下先用安静均匀的踩镲营造漂浮感，随后逐层推高军鼓密度，在 Drop 高潮精准炸开“动次打次”四拍底鼓与清脆反拍开镲，极具舞台现场感染力。',
    practiceTips: [
      '四拍底鼓力度务必均匀饱满，每一脚像电子鼓机一样稳准。',
      '反拍开镲需与左脚精准同步闭收，打造干脆呼吸感。',
      '预副歌渐强时由弱到强拉开层次，让 Drop 落拍更具释放感。',
    ],
    detailedIntroEn: 'Faded fuses melancholic piano lyricism with panoramic electronic drop energy. At 90 BPM this acoustic adaptation floats over serene closed hi-hats, ramps tension through building snare subdivisions, and bursts into steady four-on-the-floor kick hits paired with snappy offbeat open hi-hats.',
    practiceTipsEn: [
      'Aim for rock-steady, even velocity across all four bass-drum beats to mirror electronic punch.',
      'Snap offbeat open hi-hats shut cleanly with the left foot for an unmistakable house bounce.',
      'Shape pre-chorus snare builds smoothly so each drop lands with maximum release.',
    ],
  },
  {
    id: 'drm-pop-queen-bohemian',
    slug: 'queen-bohemian-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-queen-bohemian',
    style: 'ballad-rock',
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 73,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 424,
    titleZh: 'Bohemian Rhapsody（架子鼓配鼓）',
    titleEn: 'Bohemian Rhapsody (Drum Backing)',
    composer: 'Queen',
    accentColor: '#f59e0b',
    grooveStyle: '歌剧摇滚史诗 · Operatic Rock Epic',
    popularityScore: 95,
    year: '1975',
    eraOrStyle: '经典摇滚 · Classic Rock',
    description: '跨越抒情、歌剧急转、狂飙摇滚与温柔尾声的 424 拍戏剧化鼓组长卷。',
    techniqueFocus: ['跨段落大幅动态切换', '戏剧化吊镲爆发', '高速通鼓长过门'],
    detailedIntro: '皇后乐队的《波西米亚狂想曲》堪称摇滚史上最具戏剧张力的巨作。本谱紧跟站内钢琴谱 424 拍剧烈的能量起伏，完整呈现出从柔美抒情慢板到歌剧式骤停重音、再轰然切入狂暴摇滚段落、最后归于温柔宁静尾声的壮阔旅程。',
    practiceTips: [
      '提前熟记全曲数次骤然静默与重新切入的节拍位置，做到收放如一。',
      '高潮摇滚段避免紧绷僵硬，依靠手臂大肌肉自然甩动保持耐力。',
      '在尾声处放慢心理节奏，用极柔和的叮叮镲和底鼓优雅收尾。',
    ],
    detailedIntroEn: 'Queen’s landmark epic sweeps across intimate piano balladry, theatrical operatic breaks, hard-rock thunder, and a serene closing cadence. Tracking all 424 beats of the paired piano score’s wild energy swings, this chart delivers dramatic stops, explosive crash entries, bold tom cascades, and a tender, hushed resolution.',
    practiceTipsEn: [
      'Internalize the abrupt dynamic cliffs so silence and sudden re-entries hit with razor precision.',
      'Stay loose through the heavy climax using fluid arm weight to maintain stamina.',
      'Relax mentally into the final epilogue, closing gently with warm ride shimmer.',
    ],
  },
  {
    id: 'drm-pop-coldplay-viva',
    slug: 'coldplay-viva-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-coldplay-viva',
    style: 'viva-la-vida',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 138,
    tempoMarking: 'Allegretto',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 552,
    titleZh: 'Viva La Vida（架子鼓配鼓）',
    titleEn: 'Viva La Vida (Drum Backing)',
    composer: 'Coldplay',
    accentColor: '#f59e0b',
    grooveStyle: '管弦竞技场摇滚 · Orchestral Stadium Rock',
    popularityScore: 93,
    year: '2008',
    eraOrStyle: '另类摇滚 · Alternative Rock',
    description: '标志性落地通鼓行进脉动与宽广四拍底鼓叠加，再现磅礴的管弦摇滚气势。',
    techniqueFocus: ['落地通鼓行进脉冲', '138 BPM 四拍耐力', '宏大副歌音色'],
    detailedIntro: '《Viva La Vida》以昂扬紧凑的弦乐切分和战鼓般沉稳的打击脉冲风靡全球。138 BPM 下本谱在主歌巧妙采用落地通鼓配合四拍底鼓，副歌叠加明亮叮叮镲与厚实军鼓，完整呈现长达 552 拍的史诗推进。',
    practiceTips: [
      '击打落地通鼓时尽量落于鼓皮中央偏外一点，获得饱满浑厚的定音鼓质感。',
      '全曲速度较快且篇幅长，注意右脚踩锤放松利用回弹，节省体力。',
      '每次进入副歌前的过渡短过门要利落有力，呼应弦乐切分重音。',
    ],
    detailedIntroEn: 'Propelling its iconic string ostinato forward with regal marching energy, Viva La Vida relies on deep floor-tom resonance and insistent four-on-the-floor drive. Across 552 beats at 138 BPM, this chart layers resonant floor toms over steady kicks before opening into sweeping ride cymbals and soaring stadium backbeats.',
    practiceTipsEn: [
      'Aim slightly off-center on the floor tom to pull out warm, timpani-like depth.',
      'Use natural pedal rebound at 138 BPM to conserve lower-leg stamina over the full length.',
      'Deliver punchy lead-in fills aligned with the crisp rhythmic edge of the accompaniment.',
    ],
  },
  {
    id: 'drm-pop-adele-rolling-deep',
    slug: 'adele-rolling-deep-drums',
    category: 'pop',
    backingPianoSongId: 'pop-famous-adele-rolling-deep',
    style: 'rolling-deep',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 100,
    tempoMarking: 'Moderato',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 208,
    titleZh: 'Rolling in the Deep（架子鼓配鼓）',
    titleEn: 'Rolling in the Deep (Drum Backing)',
    composer: 'Adele',
    accentColor: '#f59e0b',
    grooveStyle: '灵魂流行跺脚律动 · Soul Stomp Groove',
    popularityScore: 91,
    year: '2010',
    eraOrStyle: '灵魂流行 · Soul Pop',
    description: '极具侵略性的落地通鼓滚奏与厚重拍手式反拍，完美还原原曲炽热张力。',
    techniqueFocus: ['落地通鼓强劲驱动', '灵魂反拍重音', '能量阶梯式爆发'],
    detailedIntro: '《Rolling in the Deep》最令人印象深刻的便是开篇那股沉稳而充满压迫感的低音鼓阵。本谱在 100 BPM 中用密集饱满的落地通鼓配合厚重底鼓打造“踏步感”，副歌炸开锋利开镲与饱满军鼓，力量感直击人心。',
    practiceTips: [
      '前段落地通鼓敲出稳定厚实的八分音符，音量微微前倾突出推进感。',
      '二、四拍军鼓敢于给予结实重音，体现灵魂乐粗粝炽热的能量。',
      '留意进入副歌时的底鼓反拍加点，让整个律动瞬间更具弹力。',
    ],
    detailedIntroEn: 'Built on an unmistakable stomping bass pulse, Rolling in the Deep radiates gritty soul power. At 100 BPM this chart drives verses with deep, insistent floor-tom pulses and forceful kicks before exploding into fiery open hi-hats, thunderous backbeats, and lively chorus kick pickups.',
    practiceTipsEn: [
      'Keep opening floor-tom eighths weighted and grounded to conjure that relentless marching stomp.',
      'Strike beats two and four with confident authority for an authentic soul-rock punch.',
      'Lean into the syncopated chorus kick additions to unlock extra bounce and drive.',
    ],
  },
  {
    id: 'drm-pop-oasis-dont-look-back',
    slug: 'oasis-dont-look-back-drums',
    category: 'pop',
    backingPianoSongId: 'oasis-dont-look-back-in-anger',
    style: 'ballad-rock',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 82,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 380,
    titleZh: "Don't Look Back in Anger（架子鼓配鼓）",
    titleEn: "Don't Look Back in Anger (Drum Backing)",
    composer: 'Oasis',
    accentColor: '#f59e0b',
    grooveStyle: '英伦摇滚大合唱 · Britpop Anthem',
    popularityScore: 90,
    year: '1996',
    eraOrStyle: '英伦摇滚 · Britpop',
    description: '宽广松弛的 82 BPM 英伦摇滚节拍，饱满的军鼓反拍与通鼓过门极具万人大合唱氛围。',
    techniqueFocus: ['英伦摇滚宽阔律动', '稳定反拍与吊镲', '大乐句通鼓衔接'],
    detailedIntro: '作为英伦摇滚的永恒代表作，《Don’t Look Back in Anger》拥有极度畅快开阔的律动空间。鼓谱遵循 82 BPM 稳健节拍，主歌保持沉稳律动衬托吉他/钢琴式和声铺陈，副歌火力全开，配合宽阔的交替吊镲与厚实过门燃爆全场。',
    practiceTips: [
      '用大开大合的稳定手势击打军鼓反拍，凸显英伦摇滚的豪迈气度。',
      '每逢副歌切入前的通鼓过门尽量声音饱满圆润，切忌轻飘飘带过。',
      '多留意伴奏钢琴的强弱波浪，让你的踩镲开合与之呼吸同步。',
    ],
    detailedIntroEn: 'One of Britpop’s defining sing-along anthems, Don’t Look Back in Anger rides a proud, unhurried 82 BPM groove. This chart holds calm authority through the chordal verses before unleashing big open cymbals, resonant snare backbeats, and full-bodied tom fills that ignite every chorus.',
    practiceTipsEn: [
      'Deliver wide, confident backbeats on two and four to capture classic Britpop swagger.',
      'Give full tonal weight to each pre-chorus tom fill so transitions land with conviction.',
      'Match cymbal openness directly to the piano’s swelling dynamics for natural band feel.',
    ],
  },

  // ---- Film / Anime / Game OST (10) ----
  {
    id: 'drm-ost-croatian-rhapsody',
    slug: 'croatian-rhapsody-drums',
    category: 'ost',
    backingPianoSongId: 'ost-croatian-rhapsody',
    style: 'crossover-epic',
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 96,
    tempoMarking: 'Andantino',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 332,
    titleZh: '克罗地亚狂想曲（架子鼓配鼓）',
    titleEn: 'Croatian Rhapsody (Drum Backing)',
    composer: '马克西姆 Maksim Mrvica',
    accentColor: '#fb923c',
    grooveStyle: '古典跨界电子 · Crossover Epic',
    popularityScore: 93,
    year: '2003',
    eraOrStyle: '跨界现代 · Crossover',
    description: '极具爆发力的跨界战鼓律动，叮叮镲帽重音与高速通鼓过门贴合钢琴凌厉音阶。',
    techniqueFocus: ['跨界高速过门', '镲帽切分重音', '强劲双拍底鼓'],
    detailedIntro: '马克西姆的《克罗地亚狂想曲》将古典悲壮旋律融入高燃电子跨界节奏。本谱紧随 96 BPM 钢琴织体密度飙升，在激昂段落果断切入开镲与叮叮镲帽强重音，并编排极具戏剧性的十六分通鼓连串过门，让古典旋律爆发出震撼现代张力。',
    practiceTips: [
      '高速十六分通鼓过门提前慢速拆解 R/L 交替顺序，确保颗颗清晰。',
      '高潮段敲击叮叮镲帽时用鼓棒肩部轻稳触击，音色明亮穿透而不刺耳。',
      '底鼓双连击保持脚踝放松，依靠弹跳完成利落重击。',
    ],
    detailedIntroEn: 'Maksim’s Croatian Rhapsody fuses dramatic Classical pathos with electrifying crossover drive. Tracking every surge in the 96 BPM piano score, this chart punches through climaxes with sharp ride-bell accents, fiery open hi-hats, and rapid sixteenth-note tom runs tailored to the virtuosic keyboard texture.',
    practiceTipsEn: [
      'Slow down the sixteenth-note tom cascades first to lock clean R/L alternation across rims.',
      'Strike the ride bell with the shoulder of the stick for clear projection without harsh clang.',
      'Keep your right ankle supple on double kick accents so rhythms stay crisp and driving.',
    ],
  },
  {
    id: 'drm-ost-senbonzakura',
    slug: 'senbonzakura-drums',
    category: 'ost',
    backingPianoSongId: 'ost-senbonzakura',
    style: 'anime-rock',
    difficulty: 8,
    difficultyLabel: '8 级',
    bpm: 154,
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 616,
    titleZh: '千本樱（架子鼓配鼓）',
    titleEn: 'Senbonzakura (Drum Backing)',
    composer: '黑兔P Kurousa-P',
    accentColor: '#fb923c',
    grooveStyle: '高速日系摇滚 · High-Speed J-Rock',
    popularityScore: 95,
    year: '2011',
    eraOrStyle: '动漫与 Vocaloid · J-Rock / Anime',
    description: '154 BPM 高燃日系摇滚疾驰鼓谱，绵密踩镲、爆裂吊镲与全鼓组过门一气呵成。',
    techniqueFocus: ['154 BPM 高速耐力', '快速手脚联动', '密集过门切换'],
    detailedIntro: '《千本樱》以疾风骤雨般的速度与明朗悲壮的旋律风靡ACG圈。本谱全长 616 拍、154 BPM，保持纯粹日系摇滚的疾速推进感，主歌干脆精准，副歌切换高能量开镲、镲帽与连环通鼓过门，是一首极具挑战性与爽快感的进阶燃曲。',
    practiceTips: [
      '先以 75% 速度（约 115 BPM）流畅跑通全曲手脚配合，再逐步提速至原速。',
      '高速踩镲切勿紧握鼓棒，善用指法弹性（Moeller 原理）大幅减轻前臂疲劳。',
      '遇到八小节大过门时保持呼吸匀畅，确保落回正拍吊镲干净整齐。',
    ],
    detailedIntroEn: 'Hurrying forward at a breathless 154 BPM, Senbonzakura epitomizes high-voltage J-Rock propulsion. Spanning all 616 beats of the paired piano score, this fiery arrangement pairs razor-sharp driving hi-hats with punchy syncopated kicks, blazing ride-bell accents, and exhilarating full-kit fills.',
    practiceTipsEn: [
      'Rehearse the full form at roughly 75% tempo (115 BPM) before stepping up toward full speed.',
      'Use relaxed finger rebound and whipping wrist motion to avoid forearm fatigue on fast hats.',
      'Breathe steadily through extended fills so the crash return lands squarely on beat one.',
    ],
  },
  {
    id: 'drm-ost-gurenge',
    slug: 'gurenge-drums',
    category: 'ost',
    backingPianoSongId: 'ost-gurenge',
    style: 'anime-rock',
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 135,
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 520,
    titleZh: '红莲华（架子鼓配鼓）',
    titleEn: 'Gurenge (Demon Slayer) (Drum Backing)',
    composer: '草野华余子 / LiSA',
    accentColor: '#fb923c',
    grooveStyle: '热血动漫摇滚 · Anime Rock Anthem',
    popularityScore: 94,
    year: '2019',
    eraOrStyle: '动漫主题曲 · Anime OST',
    description: '疾驰炽热的 135 BPM 热血燃曲鼓谱，切分吊镲与爆发力过门层层点燃战斗张力。',
    techniqueFocus: ['热血摇滚切分', '高速开镲控制', '紧凑段落爆发'],
    detailedIntro: '作为《鬼灭之刃》标志性主题曲，《红莲华》充满锐气与爆发力。本谱以 135 BPM 紧凑追踪原钢琴谱能量变化，前奏利落蓄势，进入主歌后迅速拉起推进速度，副歌用凌厉开镲、双声部强重音和急促通鼓过门再现炽热燃感。',
    practiceTips: [
      '练习主歌与副歌的音色切换，用紧实闭镲对比宽阔张扬的开镲音墙。',
      '确保高速底鼓反拍与右手八分音符严丝合缝，避免出现轻微抢拖。',
      '留意过门结尾底鼓+军鼓齐奏的强力切入，赋予副歌锋利起势。',
    ],
    detailedIntroEn: 'Fueling Demon Slayer with fierce resolve, Gurenge drives relentlessly at 135 BPM. Following the paired piano score’s dynamic peaks across 520 beats, this chart contrasts tightly coiled verses against explosive open-hat choruses, sharp bell accents, and incisive snare-and-tom fills.',
    practiceTipsEn: [
      'Sharpen the timbral shift between tightly choked verses and wide-open chorus hi-hats.',
      'Align syncopated kicks closely with the steady eighth-note right hand to stay razor-tight.',
      'Nail the concluding kick-and-snare unison pickups that catapult directly into the chorus.',
    ],
  },
  {
    id: 'drm-ost-unravel',
    slug: 'unravel-drums',
    category: 'ost',
    backingPianoSongId: 'ost-unravel',
    style: 'anime-rock',
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 120,
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 3.5,
    totalBeats: 481.5,
    titleZh: 'Unravel（架子鼓配鼓）',
    titleEn: 'Unravel (Tokyo Ghoul) (Drum Backing)',
    composer: 'TK from 凛として時雨',
    accentColor: '#fb923c',
    grooveStyle: '另类情绪摇滚 · Post-Hardcore Anime Rock',
    popularityScore: 92,
    year: '2014',
    eraOrStyle: '动漫主题曲 · Anime OST',
    description: '对齐原谱 3.5 拍弱起结构，极致的脆弱寂静与狂烈撕裂摇滚无缝衔接。',
    techniqueFocus: ['弱起进入感知', '强弱悬崖切换', '高燃十六分过门'],
    detailedIntro: '《Unravel》以极富震撼力的弱起清唱与骤然爆裂的摇滚音墙著称。鼓谱严格对齐原钢琴谱 3.5 拍弱起与 481.5 拍总长，在脆弱安静段落极度克制，高潮爆发时瞬时拉开全套鼓组张力，呈现细腻与狂烈并存的艺术张力。',
    practiceTips: [
      '认真听清钢琴开头 3.5 拍弱起旋律，准确锚定第一小节正拍进鼓点。',
      '强弱悬崖处做到干脆利落收音，避免杂余镲音拖泥带水。',
      '副歌前连串通鼓过门保持手腕放松，以保证速度稳定不发虚。',
    ],
    detailedIntroEn: 'Famous for its fragile whispered pickup colliding into shattering rock intensity, Unravel thrives on extreme emotional polarity. Aligned faithfully to the piano score’s 3.5-beat anacrusis and 481.5-beat length, this chart respects hushed breaks before unleashing roaring full-kit bursts and urgent tom fills.',
    practiceTipsEn: [
      'Count through the piano’s 3.5-beat opening phrase carefully so your first downbeat locks dead-on.',
      'Choke lingering shimmer swiftly at sudden quiet cliffs for crisp dramatic separation.',
      'Stay relaxed across pre-chorus tom bursts so tempo holds firm through the impact.',
    ],
  },
  {
    id: 'drm-ost-blue-bird',
    slug: 'blue-bird-drums',
    category: 'ost',
    backingPianoSongId: 'ost-blue-bird',
    style: 'anime-rock',
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 150,
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 220,
    titleZh: '青鸟（架子鼓配鼓）',
    titleEn: 'Blue Bird (Naruto Shippuden) (Drum Backing)',
    composer: '水野良树 Yoshiki Mizuno',
    accentColor: '#fb923c',
    grooveStyle: '疾风流行摇滚 · Uplifting Anime Rock',
    popularityScore: 93,
    year: '2008',
    eraOrStyle: '动漫主题曲 · Anime OST',
    description: '150 BPM 振翅高飞般的轻快疾速鼓谱，清脆叮叮镲与流畅过门充满青春热血。',
    techniqueFocus: ['高速清爽踩镲', '连贯摇滚过门', '向上扬升律动'],
    detailedIntro: '《青鸟》旋律清澈高亢，鼓组编配着重塑造“振翅冲向蓝天”的轻盈疾速感。150 BPM 全曲仅 220 拍紧凑干练，踩镲干净通透、副歌开朗激昂，非常适合练习中高速流行摇滚的干净音色与耐力控制。',
    practiceTips: [
      '右手打快拍踩镲时尽量保持声音清亮均匀，不要砸出沉闷钝音。',
      '副歌切换叮叮镲时利用反弹轻松维持节奏密度。',
      '通鼓过门讲究轻快弧线感，切忌过于笨重压低歌曲飞行感。',
    ],
    detailedIntroEn: 'Soaring and luminous at 150 BPM, Blue Bird captures youthful momentum in a compact 220-beat sprint. This chart balances airy high-speed hi-hats with uplifting open choruses and agile tom fills designed to keep the piece airborne rather than heavy.',
    practiceTipsEn: [
      'Keep fast hi-hats crisp and articulated rather than digging in heavily with a dull thud.',
      'Ride natural stick rebound on cymbal patterns to cruise comfortably at 150 BPM.',
      'Shape tom fills with light, ascending momentum so the song keeps feeling weightless.',
    ],
  },
  {
    id: 'drm-ost-summer',
    slug: 'summer-hisaishi-drums',
    category: 'ost',
    backingPianoSongId: 'ost-summer',
    style: 'cinematic-light',
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 90,
    tempoMarking: 'Allegretto',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 218,
    titleZh: 'Summer（架子鼓配鼓）',
    titleEn: 'Summer (Kikujiro) (Drum Backing)',
    composer: '久石让 Joe Hisaishi',
    accentColor: '#fb923c',
    grooveStyle: '清新映画轻律动 · Light Cinematic Groove',
    popularityScore: 91,
    year: '1999',
    eraOrStyle: '电影配乐 · Film Score',
    description: '轻盈如微风的 90 BPM 映画鼓组，克制鼓边与清透踩镲点亮久石让的夏日钢琴。',
    techniqueFocus: ['电影配乐轻伴奏', '清爽鼓边质感', '动态微弧线控制'],
    detailedIntro: '久石让的《Summer》本身便充满跳跃欢快的节奏性。为避免破坏钢琴清透质感，本谱在 90 BPM 下克制留白，主段以轻盈闭镲与清脆鼓边轻推旋律，情绪明朗处渐入温和军鼓与柔润叮叮镲，宛如夏日微风拂过海面。',
    practiceTips: [
      '前段保持足够安静的音量，让钢琴清亮的左手跳跃织体居于前景。',
      '用轻巧的鼓边音色呼应原曲轻快纯真的童趣画面。',
      '适当微笑放松手部肌肉，你听到的鼓声也会更加明亮通透。',
    ],
    detailedIntroEn: 'Joe Hisaishi’s Summer already sparkles with rhythmic charm. To complement rather than crowd the crystalline piano, this 90 BPM chart uses feathered closed hi-hats, bright cross-stick verses, and gentle ride washes that glow softly across the brighter central refrain.',
    practiceTipsEn: [
      'Play quietly enough in the opening bars for the buoyant piano left hand to remain center stage.',
      'Aim for a clean, woody cross-stick click that echoes the lighthearted summer mood.',
      'Keep hands buoyant and relaxed so the overall cymbal timbre feels sunny and transparent.',
    ],
  },
  {
    id: 'drm-ost-game-super-mario',
    slug: 'super-mario-drums',
    category: 'ost',
    backingPianoSongId: 'ost-game-super-mario',
    style: 'game-arcade',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 100,
    tempoMarking: 'Andantino',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 140,
    titleZh: '超级马里奥主题曲（架子鼓配鼓）',
    titleEn: 'Super Mario Bros. Main Theme (Drum Backing)',
    composer: '近藤浩治 Koji Kondo',
    accentColor: '#fb923c',
    grooveStyle: '街机拉丁跃动 · Bouncy Arcade Groove',
    popularityScore: 95,
    year: '1985',
    eraOrStyle: '游戏配乐 · Game OST',
    description: '充满弹性与惊喜感的 100 BPM 跃动鼓谱，鬼音切分与短促过门活灵活现。',
    techniqueFocus: ['游戏配乐弹性切分', '干脆短过门', '鬼音趣味装饰'],
    detailedIntro: '近藤浩治笔下的《超级马里奥》主题曲是游戏音乐史上最富律动活力的旋律之一。本谱围绕 100 BPM 的明快弹性，穿插活泼底鼓切分、轻声鬼音与短促俏皮的通鼓过门，仿佛跟随跳跃关卡一路收集金币闯关。',
    practiceTips: [
      '强调底鼓在正拍与反拍之间的跳跃弹性，不要打得太沉重僵硬。',
      '利用左手轻巧鬼音增添游戏原声的欢快颗粒感。',
      '全曲仅 140 拍紧凑有趣，适合反复循环挑战零失误演奏。',
    ],
    detailedIntroEn: 'Koji Kondo’s iconic overworld melody practically dances on its own. Built around a nimble 100 BPM groove, this chart sprinkles playful kick syncopations, crisp ghost taps, and cheeky short tom fills across all 140 beats to echo the unmistakable bounce of jumping through classic levels.',
    practiceTipsEn: [
      'Accent the playful spring between downbeats and offbeat kicks instead of digging in heavily.',
      'Use light left-hand ghost notes to capture the crisp rhythmic sparkle of classic arcade audio.',
      'Its compact 140-beat loop makes it ideal for polishing zero-error precision and energy.',
    ],
  },
  {
    id: 'drm-ost-game-tetris',
    slug: 'tetris-theme-drums',
    category: 'ost',
    backingPianoSongId: 'ost-game-tetris',
    style: 'anime-rock',
    difficulty: 8,
    difficultyLabel: '8 级',
    bpm: 180,
    tempoMarking: 'Presto',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 192,
    titleZh: '俄罗斯方块（架子鼓配鼓）',
    titleEn: 'Tetris Theme (Korobeiniki) (Drum Backing)',
    composer: '俄罗斯民谣 Traditional Russian',
    accentColor: '#fb923c',
    grooveStyle: '疾速波尔卡摇滚 · Fast Polka Rock',
    popularityScore: 92,
    year: '1861',
    eraOrStyle: '游戏配乐 · Game OST',
    description: '180 BPM 极速疾驰挑战，紧凑反拍与密集过门精准复刻方块加速落下的紧张刺激。',
    techniqueFocus: ['180 BPM 极速手脚', '高速波尔卡驱动', '耐力与清晰度'],
    detailedIntro: '改编自俄罗斯民谣《货郎》的《俄罗斯方块》主题在 180 BPM 下充满令人肾上腺素飙升的紧迫感。本谱全长 192 拍，以疾风般干脆利落的摇滚反拍与高密度通鼓切分推动全局，是考验高速协调能力的硬核佳作。',
    practiceTips: [
      '务必使用节拍器从 120 BPM 起步逐步提速，优先保证手脚精准对齐。',
      '180 BPM 下大幅缩小挥棒行程，贴近鼓面发力以节省动作时间。',
      '过门时注意保持肩膀下沉、手腕松活，避免慌乱导致节奏跑飞。',
    ],
    detailedIntroEn: 'Hurrying along at a blazing 180 BPM, the Korobeiniki Tetris theme delivers exhilarating arcade adrenaline. This brisk 192-beat chart propels every phrase with crisp polka-rock backbeats, driving eighth-note cymbals, and rapid fire fills that test high-velocity coordination.',
    practiceTipsEn: [
      'Build up gradually from 120 BPM with a metronome so hands and feet stay locked tightly.',
      'Shrink stick heights close to the playing surfaces at 180 BPM to shave wasted travel time.',
      'Keep shoulders low and wrists flexible during fast fills to avoid frantic tempo rushing.',
    ],
  },
  {
    id: 'drm-ost-game-zelda-theme',
    slug: 'zelda-theme-drums',
    category: 'ost',
    backingPianoSongId: 'ost-game-zelda-theme',
    style: 'crossover-epic',
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 147,
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 160,
    titleZh: '塞尔达传说主题曲（架子鼓配鼓）',
    titleEn: 'The Legend of Zelda Main Theme (Drum Backing)',
    composer: '近藤浩治 Koji Kondo',
    accentColor: '#fb923c',
    grooveStyle: '英雄史诗进行摇滚 · Heroic March Rock',
    popularityScore: 93,
    year: '1986',
    eraOrStyle: '游戏配乐 · Game OST',
    description: '147 BPM 英雄号角般的昂扬鼓谱，落地通鼓、军鼓齐鸣与吊镲交织出冒险画卷。',
    techniqueFocus: ['英雄行进感', '高速过门切入', '史诗重音层次'],
    detailedIntro: '《塞尔达传说》主旋律诞生以来便象征着冒险与勇气。本谱以 147 BPM 饱满有力的行进摇滚语汇呼应原钢琴谱的英雄气概，前奏利落蓄力，副歌用叮叮镲帽和连贯通鼓滚奏烘托出辽阔壮丽的冒险启程。',
    practiceTips: [
      '突出每小节第一拍底鼓与吊镲的宏大齐奏，展现史诗开篇气势。',
      '保持军鼓反拍干脆饱满，让 147 BPM 的步伐充满坚定推进力。',
      '尾拍注意收束干净利落，留出余音缭绕的冒险终章感。',
    ],
    detailedIntroEn: 'Equating adventure and heroism for generations of players, Koji Kondo’s Zelda fanfare strides boldly at 147 BPM. Across 160 crisp beats this drum backing pairs triumphant marching backbeats, heroic ride-bell accents, and rolling tom cascades that paint a sweeping fantasy horizon.',
    practiceTipsEn: [
      'Give full resonant weight to beat-one crash-and-kick unisons to project heroic grandeur.',
      'Keep snare backbeats sharp and centered so the 147 BPM stride stays resolute.',
      'Cut off cleanly on the closing cadence to preserve the majestic orchestral ring.',
    ],
  },
  {
    id: 'drm-ost-river-flows',
    slug: 'river-flows-in-you-drums',
    category: 'ost',
    backingPianoSongId: 'ost-river-flows',
    style: 'cinematic-light',
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 65,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 3.5,
    totalBeats: 231.5,
    titleZh: 'River Flows in You（架子鼓配鼓）',
    titleEn: 'River Flows in You (Drum Backing)',
    composer: '李闰珉 Yiruma',
    accentColor: '#fb923c',
    grooveStyle: '温柔新世纪轻鼓 · Soft New Age Pulse',
    popularityScore: 91,
    year: '2001',
    eraOrStyle: '现代新世纪 · New Age',
    description: '精准对齐 3.5 拍弱起，用极轻踩镲与温和鼓边轻抚李闰珉的流水般琴音。',
    techniqueFocus: ['极轻柔控棒技巧', '弱起进入准确度', '细腻长线条呼吸'],
    detailedIntro: '《River Flows in You》以如溪水般柔美清澈的分解和弦著称。本谱在 65 BPM 与 3.5 拍弱起结构下极尽温柔克制，开头数小节保持静默留白，中段缓缓融入微弱闭镲、轻柔鼓边和暖色叮叮镲，绝不喧宾夺主。',
    practiceTips: [
      '控制好轻击发声，学会用最小挥棒幅度敲出细腻温暖的音头。',
      '熟悉 3.5 拍弱起后的正拍衔接，避免进鼓过早或犹豫拖拍。',
      '配合伴奏呼吸适当拉开或收拢乐句动态，感受水流起伏。',
    ],
    detailedIntroEn: 'Beloved for its glistening, flowing piano texture, River Flows in You calls for utmost delicacy. Respecting the 3.5-beat pickup and 65 BPM tempo, this arrangement stays silent in the intimate opening before gliding softly into feathered hi-hats, tender cross-sticks, and warm ride shimmers.',
    practiceTipsEn: [
      'Practice playing softly with minimal stick lift while keeping every attack clear and centered.',
      'Listen closely through the 3.5-beat pickup so your entrance lands gently and accurately.',
      'Follow the ebb and flow of the piano melody, shaping smooth dynamic waves rather than rigid blocks.',
    ],
  },

  // ---- Classical Crossover (8) ----
  {
    id: 'drm-cls-canon-in-d',
    slug: 'canon-in-d-drums',
    category: 'classical',
    backingPianoSongId: 'canon-in-d',
    style: 'baroque-canon',
    difficulty: 4,
    difficultyLabel: '4 级',
    bpm: 84,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 408,
    titleZh: 'D 大调卡农（架子鼓配鼓）',
    titleEn: 'Canon in D (Drum Backing)',
    composer: '帕赫贝尔 Johann Pachelbel',
    accentColor: '#eab308',
    grooveStyle: '巴洛克跨界流行 · Baroque Pop Crossover',
    popularityScore: 95,
    year: '1680',
    eraOrStyle: '巴洛克跨界 · Baroque Crossover',
    description: '伴随卡农声部逐层叠加而盛开的鼓组编配：静默开篇 -> 鼓边 -> 踩镲 -> 明亮叮叮镲高潮。',
    techniqueFocus: ['渐进式层次构建', '古典流行融合', '长篇平稳控速'],
    detailedIntro: '帕赫贝尔《D 大调卡农》那著名的八和弦进行天然适合逐步叠加现代鼓组层次。本谱紧跟站内钢琴谱 408 拍密度递增曲线：最开始的独奏主题保持留白，随变奏展开轻柔引入踩镲与鼓边，最终在辉煌密集的高潮段落绽放明亮叮叮镲与扎实反拍。',
    practiceTips: [
      '牢记全曲 84 BPM 恒定优雅的脉搏，感受鼓组一点点“长出来”的过程。',
      '前段鼓边保持柔和圆润，不破坏巴洛克和声的清澈线条。',
      '进入高潮时用开放却克制的力度推动气氛，避免变成粗糙的重金属砸击。',
    ],
    detailedIntroEn: 'Pachelbel’s timeless eight-chord ground invites a gradual, blooming drum arrangement. Following the density build across all 408 beats of the piano score at 84 BPM, the chart begins in respectful silence, introduces gentle closed hats and cross-stick, and blossoms into buoyant ride-driven pop grandeur.',
    practiceTipsEn: [
      'Lock onto the poised 84 BPM pulse and enjoy letting the drum texture grow organically layer by layer.',
      'Keep early cross-stick strokes warm and understated so the Baroque voice-leading remains transparent.',
      'Open the climaxes generously without crossing into harsh, heavy-handed hitting.',
    ],
  },
  {
    id: 'drm-cls-turkish-march',
    slug: 'turkish-march-drums',
    category: 'classical',
    backingPianoSongId: 'turkish-march',
    barPhase: 0,
    style: 'march-2-4',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 102,
    tempoMarking: 'Allegretto',
    timeSignature: { numerator: 2, denominator: 4 },
    pickupBeats: 1,
    totalBeats: 256,
    titleZh: '土耳其进行曲（架子鼓配鼓）',
    titleEn: 'Turkish March (Drum Backing)',
    composer: '莫扎特 Wolfgang Amadeus Mozart',
    accentColor: '#eab308',
    grooveStyle: '古典军乐跨界 · Classical Military March',
    popularityScore: 93,
    year: '1783',
    eraOrStyle: '古典主义 · Classical',
    description: '灵感源自奥斯曼禁卫军乐传统，2/4 拍清脆军鼓进行曲与灵动吊镲重音点亮莫扎特名曲。',
    techniqueFocus: ['2/4 进行曲军鼓', '短小清脆过门', '跨界弹性重音'],
    detailedIntro: '莫扎特在《土耳其进行曲》中原本便模仿了奥斯曼军乐的底鼓、军鼓与镲片音效。这套 2/4 拍 102 BPM 配鼓将这一历史构思彻底实体化：正拍低音底鼓坚定迈步，反拍军鼓干净利落，在土耳其大调回旋段落响起欢快耀眼的吊镲与十六分小军鼓滚奏。',
    practiceTips: [
      '把握 2/4 拍“强-弱”轻快步伐，避免敲出沉闷拖沓的四拍感。',
      '军鼓反拍干净脆亮，保持与莫扎特右手跳跃装饰音同步。',
      '高潮过渡处的小军鼓十六分短滚奏注意左右手音量均匀。',
    ],
    detailedIntroEn: 'Mozart originally wrote Turkish March to evoke Janissary percussion bands—bass drum, snare, and clashing cymbals. This 2/4 chart at 102 BPM brings that inspiration vividly to life with crisp marching snares, bright backbeats, festive crashes, and agile sixteenth-note snare pickups.',
    practiceTipsEn: [
      'Emphasize the brisk two-beat march lilt so phrases dance rather than plod.',
      'Keep snare accents tight and bright to match Mozart’s sparkling keyboard ornamentation.',
      'Balance right and left strokes evenly inside the crisp sixteenth-note transition rolls.',
    ],
  },
  {
    id: 'drm-cls-fur-elise',
    slug: 'fur-elise-drums',
    category: 'classical',
    backingPianoSongId: 'fur-elise',
    barPhase: 0.5,
    style: 'delicate-3-8',
    difficulty: 4,
    difficultyLabel: '4 级',
    bpm: 60,
    tempoMarking: 'Poco moto',
    timeSignature: { numerator: 3, denominator: 8 },
    pickupBeats: 0.5,
    totalBeats: 158,
    titleZh: '致爱丽丝（架子鼓配鼓）',
    titleEn: 'Für Elise (Drum Backing)',
    composer: '贝多芬 Ludwig van Beethoven',
    accentColor: '#eab308',
    grooveStyle: '3/8 古典轻盈律动 · Delicate 3/8 Waltz',
    popularityScore: 92,
    year: '1810',
    eraOrStyle: '古典主义 · Classical',
    description: '罕见的 3/8 拍古典轻伴奏，开头静候著名动机响起，随戏剧性插部渐开叮叮镲与轻巧通鼓。',
    techniqueFocus: ['3/8 复合微拍感', '极其克制的弱奏', '贝多芬戏剧对比'],
    detailedIntro: '为《致爱丽丝》配鼓极考验品味——必须让开篇著名的半音动机安静悬浮。本谱精准契合 3/8 拍与 60 BPM，前两小节安静留白，主段轻点细腻闭镲和偶发底鼓，当进入激昂的大调与紧张小调插部时再温柔切换叮叮镲与鼓边。',
    practiceTips: [
      '用“一拍三连”般的轻盈摇摆感数好每个 3/8 小节，保持圆润流畅。',
      '全曲大部分时间控制力度极轻，避免粗暴盖过贝多芬的精致旋律。',
      '在紧张的小调转折处稍微加深踏板与鼓边分量，呼应和声冲突。',
    ],
    detailedIntroEn: 'Accompanying Für Elise calls for exquisite taste—the famous opening motif must speak alone. Set in delicate 3/8 at 60 BPM, this chart sits quietly through the initial phrase, introduces whisper-soft hi-hats and light pulse, and warms gently into ride and cross-stick color during Beethoven’s dramatic episodes.',
    practiceTipsEn: [
      'Feel every 3/8 bar in one graceful flowing sway rather than counting rigidly.',
      'Hold dynamics extraordinarily gentle throughout so the piano melody stays crystal clear.',
      'Add just a touch more weight on the turbulent minor episodes to echo the harmonic tension.',
    ],
  },
  {
    id: 'drm-cls-strauss-radetzky',
    slug: 'radetzky-march-drums',
    category: 'classical',
    backingPianoSongId: 'cls-strauss-radetzky',
    barPhase: 0,
    style: 'march-2-4',
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 201,
    tempoMarking: 'Tempo di marcia',
    timeSignature: { numerator: 2, denominator: 4 },
    pickupBeats: 1.3,
    totalBeats: 587,
    titleZh: '拉德斯基进行曲（架子鼓配鼓）',
    titleEn: 'Radetzky March (Drum Backing)',
    composer: '老约翰·施特劳斯 Johann Strauss I',
    accentColor: '#eab308',
    grooveStyle: '维也纳庆典进行曲 · Viennese Concert March',
    popularityScore: 91,
    year: '1848',
    eraOrStyle: '浪漫主义进行曲 · Romantic March',
    description: '201 BPM 维也纳新年音乐会级狂欢进行曲，利落军鼓、底鼓与喜庆吊镲点燃全场节奏。',
    techniqueFocus: ['201 BPM 轻快进行曲', '强弱拍欢庆对比', '耐力与清晰军鼓'],
    detailedIntro: '每年维也纳新年音乐会压轴曲《拉德斯基进行曲》天生为全场拍手互动而生。虽然标注 201 BPM 的快速 2/4 拍，但听感如约 100 BPM 般昂扬欢快。本谱全长 587 拍，紧贴钢琴低音与强拍重音，挥洒出喜气洋洋的军乐现场感。',
    practiceTips: [
      '把每两拍视作一个整体“咚-啪”律动，心态更轻松也不易紧张跑拍。',
      '强段与弱段鲜明对比，模仿音乐厅里指挥示意观众轻拍与齐拍的乐趣。',
      '长时间保持 201 BPM 轻巧弹棒，避免手腕过度紧绷。',
    ],
    detailedIntroEn: 'Built to bring concert halls to their feet clapping in unison, Radetzky March radiates festive Viennese charm. Though marked at a lively 201 BPM in 2/4, it moves with an easy, joyful feel across 587 beats—pairing crisp marching snares, exuberant crashes, and bouncing bass-drum accents.',
    practiceTipsEn: [
      'Feel pairs of bars as a single buoyant stride to keep your phrasing relaxed and joyful.',
      'Contrast soft whispered sections with triumphant fortes just like the New Year’s Concert audience.',
      'Keep grip feather-light to maintain effortless control across all 587 beats.',
    ],
  },
  {
    id: 'drm-cls-the-entertainer',
    slug: 'the-entertainer-drums',
    category: 'classical',
    backingPianoSongId: 'the-entertainer',
    barPhase: 0,
    style: 'ragtime-2-4',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 66,
    tempoMarking: 'Not fast (Ragtime)',
    timeSignature: { numerator: 2, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 184,
    titleZh: '演艺人（架子鼓配鼓）',
    titleEn: 'The Entertainer (Drum Backing)',
    composer: '斯科特·乔普林 Scott Joplin',
    accentColor: '#eab308',
    grooveStyle: '复古拉格泰姆 · Classic Ragtime 2/4',
    popularityScore: 90,
    year: '1902',
    eraOrStyle: '拉格泰姆 · Ragtime',
    description: '充满幽默感的 2/4 拉格泰姆律动，俏皮反拍开镲与鼓边点缀宛如默片剧场伴奏。',
    techniqueFocus: ['拉格泰姆 2/4 弹性', '俏皮开镲点缀', '清晰切分同步'],
    detailedIntro: '斯科特·乔普林的《演艺人》洋溢着二十世纪初剧院拉格泰姆的优雅诙谐。本谱在 66 BPM 的 2/4 拍中保持松弛清脆的摇摆弹性，轻巧踩镲与鼓边、军鼓交替呼应钢琴切分重音，时不时绽放一抹俏皮的开镲音色。',
    practiceTips: [
      '遵循乔普林“不要过快”的叮嘱，把优雅俏皮的节奏弹性打出来。',
      '反拍偶发的开镲要短促明亮，像默片喜剧里恰到好处的笑点。',
      '细听钢琴左手低音交替进行，让底鼓与它形成愉快对话。',
    ],
    detailedIntroEn: 'Scott Joplin’s immortal rag radiates turn-of-the-century theater charm. Marked “Not fast” at 66 BPM in 2/4, this chart pairs bouncy hi-hats, crisp cross-sticks, playful open-hat pops, and smiling short fills that converse effortlessly with the piano’s syncopated stride.',
    practiceTipsEn: [
      'Honor Joplin’s unhurried tempo so every syncopated bounce sparkles with elegance.',
      'Choke the cheeky offbeat open hi-hats quickly for crisp vaudeville wit.',
      'Listen closely to the piano’s alternating bass to lock your kick in playful harmony.',
    ],
  },
  {
    id: 'drm-cls-vivaldi-summer',
    slug: 'vivaldi-summer-drums',
    category: 'classical',
    backingPianoSongId: 'cls-vivaldi-summer',
    barPhase: 0,
    style: 'waltz-storm',
    difficulty: 8,
    difficultyLabel: '8 级',
    bpm: 150,
    tempoMarking: 'Presto',
    timeSignature: { numerator: 3, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 390,
    titleZh: '维瓦尔第《夏》（架子鼓配鼓）',
    titleEn: 'Vivaldi Summer Presto (Drum Backing)',
    composer: '维瓦尔第 Antonio Vivaldi',
    accentColor: '#eab308',
    grooveStyle: '巴洛克风暴金属 · Baroque Storm Rock 3/4',
    popularityScore: 93,
    year: '1725',
    eraOrStyle: '巴洛克跨界 · Baroque Crossover',
    description: '150 BPM 三拍子风暴疾驰！狂烈通鼓雷鸣与锋利镲帽复刻夏日暴雨雷霆万钧。',
    techniqueFocus: ['高速 3/4 风暴律动', '雷霆通鼓连击', '极端能量推进'],
    detailedIntro: '维瓦尔第《夏》第三乐章急板被誉为“最早的金属乐章”，本身便充满雷霆暴雨般的毁灭张力。本谱以 150 BPM 三拍子编排厚重雷鸣般的落地通鼓、急促军鼓滚奏与锋利叮叮镲帽，将巴洛克急板化作畅快淋漓的跨界风暴。',
    practiceTips: [
      '将高速三拍子视作滚滚向前的海浪重音（强-弱-弱），切忌碎成零散单点。',
      '风暴过渡段的高中低通鼓滚奏注重层次连贯，营造雷电劈落之感。',
      '高潮段保持充足耐力，先慢速跑顺 390 拍结构后再冲刺原速。',
    ],
    detailedIntroEn: 'Often hailed as the original heavy-metal manifesto, Vivaldi’s Summer Presto erupts in torrential three-beat fury. Racing at 150 BPM in 3/4 across 390 beats, this chart unleashes thunderous floor-tom storms, cutting ride-bell accents, and explosive snare-and-tom cascades echoing lightning across the orchestra.',
    practiceTipsEn: [
      'Feel each 3/4 measure as one rolling wave of storm energy so notes never sound disjointed.',
      'Connect high, mid, and floor toms smoothly to simulate thunder rolling across the kit.',
      'Map out the full 390-beat intensity curve slowly before sprinting at concert Presto.',
    ],
  },
  {
    id: 'drm-cls-wedding-march',
    slug: 'wedding-march-drums',
    category: 'classical',
    backingPianoSongId: 'cls-mendel-wedding-march',
    barPhase: 1.5,
    style: 'wedding-march-4-4',
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 96,
    tempoMarking: 'Tempo di marcia',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 2.3,
    totalBeats: 210,
    titleZh: '婚礼进行曲（架子鼓配鼓）',
    titleEn: 'Wedding March (Drum Backing)',
    composer: '门德尔松 Felix Mendelssohn',
    accentColor: '#eab308',
    grooveStyle: '庆典仪式进行曲 · Ceremonial Processional',
    popularityScore: 90,
    year: '1842',
    eraOrStyle: '浪漫主义进行曲 · Romantic March',
    description: '庄严璀璨的 96 BPM 仪式鼓组，礼炮般军鼓滚奏与宏大吊镲迎合华丽铜管开篇。',
    techniqueFocus: ['庄严仪式军鼓滚奏', '宽广吊镲齐奏', '盛大庆典节拍'],
    detailedIntro: '门德尔松《仲夏夜之梦》婚礼进行曲以辉煌庄严的小号三连音号角闻名于世。这套 96 BPM 配鼓以典礼感十足的军鼓小滚奏和稳重大气的四拍底鼓奠定宏伟基调，高潮处宽阔的交替吊镲更令整个礼堂般的声音画面熠熠生辉。',
    practiceTips: [
      '开篇号角式弱起后第一拍务必稳健庄严，带出宏阔仪式感。',
      '过门处的军鼓十六分滚奏保持饱满均匀，如同迎宾鼓阵般大气。',
      '吊镲齐奏留意不要打得过于刺耳尖锐，追求温暖辉煌的金属延音。',
    ],
    detailedIntroEn: 'Mendelssohn’s celebrated wedding recessional bursts open with triumphant brass fanfare. At a stately 96 BPM this drum chart frames the grand march with ceremonial snare rolls, resonant downbeat bass drums, and luminous alternating crashes that lend majestic celebration to every phrase.',
    practiceTipsEn: [
      'Anchor the opening downbeat with calm majesty right after the fanfare pickup.',
      'Play sixteenth-note snare rolls evenly and proudly like a royal honor guard cadence.',
      'Strike crashes with full warmth rather than harsh edge sting so cymbals ring golden.',
    ],
  },
  {
    id: 'drm-cls-blue-danube',
    slug: 'blue-danube-drums',
    category: 'classical',
    backingPianoSongId: 'cls-strauss-blue-danube',
    barPhase: 0,
    style: 'waltz-3-4',
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 120,
    tempoMarking: 'Tempo di valse',
    timeSignature: { numerator: 3, denominator: 4 },
    pickupBeats: 2,
    totalBeats: 96,
    titleZh: '蓝色多瑙河（架子鼓配鼓）',
    titleEn: 'The Blue Danube Waltz (Drum Backing)',
    composer: '小约翰·施特劳斯 Johann Strauss II',
    accentColor: '#eab308',
    grooveStyle: '维也纳圆舞曲 · Viennese Waltz 3/4',
    popularityScore: 91,
    year: '1866',
    eraOrStyle: '浪漫主义圆舞曲 · Romantic Waltz',
    description: '优雅流畅的 120 BPM 三拍子圆舞曲鼓谱，轻盈“咚-嚓-嚓”舞步伴随柔和叮叮镲旋舞。',
    techniqueFocus: ['标准 3/4 圆舞曲感', '轻巧优雅舞步', '柔和叮叮镲控制'],
    detailedIntro: '《蓝色多瑙河》是维也纳圆舞曲最浪漫的化身。全曲 96 拍紧凑典雅，本谱以经典的“咚-嚓-嚓”三拍律动为主轴：第一拍轻沉底鼓托起舞步，二、三拍用轻柔鼓边和清透叮叮镲或踩镲轻轻托举，让整个鼓组仿佛在金色大厅中翩翩起舞。',
    practiceTips: [
      '把第二拍稍微弹起一点点，体验地道维也纳圆舞曲的微醺摇曳感。',
      '保持整体音量轻盈通透，让钢琴三和弦分解流畅绽放。',
      '非常适合入门至中级鼓手建立稳健优雅的三拍子肌肉记忆。',
    ],
    detailedIntroEn: 'The Blue Danube embodies the golden grace of Vienna. In a poised 96-beat edition at 120 BPM, this chart glides along a classic oom-pah-pah pulse—soft grounded bass drums on beat one lifted by airy cross-stick, hi-hat pedal, and warm ride shimmer across beats two and three.',
    practiceTipsEn: [
      'Give beat two the tiniest forward lilt to capture genuine Viennese ballroom grace.',
      'Play delicately and transparently so the dancing piano accompaniment sparkles clearly.',
      'A wonderful compact piece for ingraining graceful 3/4 muscle memory.',
    ],
  },
];

const PURE_DRUM_SONGS = [
  // ---- 8 Modern Classic Grooves ----
  {
    id: 'drm-mod-swing-ride',
    slug: 'swing-ride-drums',
    category: 'modern',
    generator: 'swing-ride',
    bars: 32,
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 144,
    tempoMarking: 'Swing Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Swing Ride 爵士摇摆骑钹',
    titleEn: 'Swing Ride Jazz Groove',
    composer: '经典爵士标准 · Jazz Standard',
    accentColor: '#d97706',
    grooveStyle: '波普爵士摇摆 · Bebop Swing',
    popularityScore: 89,
    eraOrStyle: '现代爵士 · Modern Jazz',
    description: '经典“咚-咚哒-咚-咚哒”三连音骑钹律动，左脚二四拍踩镲闭音配合自由对话的军鼓底鼓Comping。',
    techniqueFocus: ['骑钹三连音摇摆', '左脚二四拍踩镲', '爵士即兴 Comping'],
    detailedIntro: 'Swing Ride 是每一位爵士鼓手的母语。全曲 32 小节标准 AABA 爵士曲式，右手在叮叮镲上奏出弹性饱满的三连音摇摆线条，左脚精准踩响二、四拍“Chic”声，左手与右脚轻盈穿插即兴应答并在乐句交界点缀三连音通鼓过门，高潮段更升华至明亮的镲帽律动。',
    practiceTips: [
      '让骑钹上的每一个三连音跳音自然融入节拍，避免机械地打成附点八分加十六分。',
      '左脚二、四拍声音必须清脆果断，像隐形指挥稳住全场摇摆核心。',
      '底鼓保持极轻的“羽毛般轻踩”（Feathering），切勿压重盖过摇摆弹性。',
    ],
    detailedIntroEn: 'Swing Ride is the mother tongue of jazz drumming. Structured across a classic 32-bar form at 144 BPM, the right hand floats the timeless spang-a-lang triplet pattern over a crisp left-foot chick on beats two and four, while supple snare and feathered bass-drum comping converse naturally into bright ride-bell peaks.',
    practiceTipsEn: [
      'Keep the triplet skip note round and buoyant instead of clipping it into a stiff dotted figure.',
      'Snap the left-foot hi-hat pedal crisply on two and four to anchor the whole ensemble.',
      'Feather the bass drum lightly on one and three so the groove swings effortlessly forward.',
    ],
  },
  {
    id: 'drm-mod-5-4-jazz',
    slug: 'five-four-jazz-drums',
    category: 'modern',
    generator: 'five-four-jazz',
    bars: 24,
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 168,
    tempoMarking: 'Moderato Swing',
    timeSignature: { numerator: 5, denominator: 4 },
    pickupBeats: 0,
    titleZh: '5/4 拍爵士律动',
    titleEn: '5/4 Jazz Groove',
    composer: '现代爵士经典 · Modern Jazz Etude',
    accentColor: '#d97706',
    grooveStyle: '奇数拍冷爵士 · Odd-Meter Cool Jazz',
    popularityScore: 86,
    eraOrStyle: '现代爵士 · Odd-Meter Jazz',
    description: '致敬冷爵士经典的 3+2 五拍摇摆律动，在奇数循环中保持丝滑自如的拍感与过门。',
    techniqueFocus: ['5/4 奇数拍分组', '3+2 骑钹摇摆', '跨小节过门定位'],
    detailedIntro: '五拍子并非生硬的算术题，而是把三拍与两拍自然揉合的摇摆呼吸。全曲 24 小节以 168 BPM 展开经典 3+2 分组（1-2-3 / 4-5）：主段以温润鼓边切入，中段过渡到清朗军鼓应答与鬼音装饰，最后在饱满的五拍三连音过门中收束。',
    practiceTips: [
      '练习时先反复默念“1-2-3, 1-2”找到舒适的重心循环，而非死数五个数字。',
      '记住左脚踩镲稳稳落在第 2 与第 4 拍，成为防止迷路的灯塔。',
      '进入五拍过门时提早瞄准下一小节第 1 拍重音，确保无缝回归循环。',
    ],
    detailedIntroEn: 'Paying tribute to iconic West Coast cool jazz, this 24-bar 5/4 study makes odd meter feel completely natural. Grouped cleanly as 3+2 at 168 BPM, it shifts smoothly from warm cross-stick dialogue into snare comping and crisp triplet fills while anchored by steady hi-hat chicks on beats two and four.',
    practiceTipsEn: [
      'Internalize the lyrical 1-2-3 / 1-2 breath pattern instead of counting five rigid clicks.',
      'Anchor your ear on the left-foot hi-hat pedal falling steadfastly on beats two and four.',
      'Keep your focus locked on the upcoming beat-one downbeat throughout every five-beat fill.',
    ],
  },
  {
    id: 'drm-mod-funk-syncopation',
    slug: 'funk-syncopation-drums',
    category: 'modern',
    generator: 'funk-syncopation',
    bars: 28,
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 98,
    tempoMarking: 'In the Pocket',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Funk 放克切分十六分律动',
    titleEn: 'Funk Syncopation Groove',
    composer: '经典放克律动 · Classic Funk',
    accentColor: '#d97706',
    grooveStyle: '十六分放克口袋 · Tight Funk Pocket',
    popularityScore: 88,
    eraOrStyle: '放克律动 · Funk',
    description: '紧密如齿轮咬合的十六分踩镲、跳跃底鼓切分、极轻鬼音与清脆开镲叫声交织的放克精髓。',
    techniqueFocus: ['十六分口袋稳度', '鬼音重音反差', '放克开镲呼吸'],
    detailedIntro: '放克音乐的灵魂在于“Pocket（律动口袋）”——所有声部在十六分音符网格上精准留白与咬合。这首 28 小节 98 BPM 放克曲融合了双小节交替切分底鼓、贴皮轻滑的军鼓鬼音、极具张力的开镲短咬音，以及四拍干脆利落的放克收尾。',
    practiceTips: [
      '将军鼓二、四拍重音与十六分鬼音做出至少 3 倍以上的音量反差。',
      '右手踩镲保持微微“强-弱-中-弱”的十六分波形，赋予律动生命力。',
      '反拍开镲只需轻开一瞬间随即紧合，发出经典的“呲-嗒”短脆声。',
    ],
    detailedIntroEn: 'Funk lives inside the pocket—where sharp accents, razor-tight subdivisions, and whispered spaces lock like clockwork. Across 28 bars at 98 BPM, this groove weaves alternating syncopated kick figures, low-stick ghost notes, crisp barking open hi-hats, and snappy sixteenth fills.',
    practiceTipsEn: [
      'Create dramatic contrast between full backbeats and ultra-soft ghost notes hovering near the head.',
      'Wave your right hand gently across each beat of sixteenth hats for organic dynamic flow.',
      'Lift the hi-hat only briefly on offbeat barks and snap shut tightly right afterward.',
    ],
  },
  {
    id: 'drm-mod-bossa-nova',
    slug: 'bossa-nova-drums',
    category: 'modern',
    generator: 'bossa-nova',
    bars: 32,
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 130,
    tempoMarking: 'Swaying',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Bossa Nova 波萨诺瓦律动',
    titleEn: 'Bossa Nova Groove',
    composer: '巴西爵士经典 · Brazilian Jazz',
    accentColor: '#d97706',
    grooveStyle: '巴西轻爵士 · Afro-Brazilian Bossa',
    popularityScore: 87,
    eraOrStyle: '拉丁爵士 · Latin Jazz',
    description: '标志性两小节鼓边克拉维键型与摇曳底鼓心跳交融，营造海风微醺的里约午后。',
    techniqueFocus: ['两小节鼓边键型', '拉丁底鼓律动', '四肢独立柔和'],
    detailedIntro: '波萨诺瓦将巴西桑巴的热带韵律浓缩为精致细腻的室内爵士。全曲 32 小节 130 BPM 展示了最地道的四肢分工：右手轻拂稳定八分踩镲/叮叮镲，左手演绎两小节循环的经典鼓边克拉维，右脚稳健踩出“长-短-长-短”底鼓脉搏，后半段融入左脚二四拍踩镲呼应。',
    practiceTips: [
      '先单练“底鼓+左手鼓边”这对核心对话，练到完全无需思考再加入右手。',
      '鼓边音色力求清润木质感，像柔和的竹木叩击而非刺耳金属声。',
      '保持微醺放松的心境，让 130 BPM 流动出绵软迷人的海岸气息。',
    ],
    detailedIntroEn: 'Distilling Brazilian samba into intimate salon elegance, Bossa Nova is a triumph of relaxed four-limb independence. Across 32 bars at 130 BPM, the right hand whispers steady eighths, the left traces the signature two-bar cross-stick clave, and the bass drum sways underneath on a hypnotic dotted-quarter-eighth pulse.',
    practiceTipsEn: [
      'Loop the bass drum and left-hand cross-stick clave alone until effortless before layering cymbals.',
      'Seek a warm, woody cross-stick tone rather than a sharp, brittle rim click.',
      'Keep your posture light and breezy so 130 BPM glides effortlessly like coastal air.',
    ],
  },
  {
    id: 'drm-mod-halftime-shuffle',
    slug: 'halftime-shuffle-drums',
    category: 'modern',
    generator: 'halftime-shuffle',
    bars: 24,
    difficulty: 8,
    difficultyLabel: '8 级',
    bpm: 132,
    tempoMarking: 'Half-Time Shuffle',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Half-Time Shuffle 半时值曳步',
    titleEn: 'Half-Time Shuffle Groove',
    composer: '经典棚录大师律动 · Studio Shuffle',
    accentColor: '#d97706',
    grooveStyle: '三连音曳步鬼音 · Purdie / Rosanna Shuffle',
    popularityScore: 86,
    eraOrStyle: '现代融合 · Fusion / Pop',
    description: '致敬经典录音室大师的华丽三连音曳步，踩镲轻晃、军鼓鬼音与第三拍肥厚反拍浑然一体。',
    techniqueFocus: ['三连音踩镲曳步', '中间粒轻声鬼音', '第三拍半时值重拍'],
    detailedIntro: 'Half-Time Shuffle 是流行与融合鼓手公认的试金石之一。132 BPM 下每拍内部都被精细拆成三连音：右手奏出首尾两音构成弹性曳步，左手在中间那粒缝隙悄然填上如丝绒般的轻声鬼音，直到第 3 拍才轰然砸落肥厚的半时值军鼓重拍，爽快感无与伦比。',
    practiceTips: [
      '从慢速 72 BPM 开始拆解“右-左轻-右”三连音循环，确保间距均匀滚动。',
      '鬼音几乎贴着军鼓皮面轻触发出，将所有音量留给第三拍重拍。',
      '切记底鼓保持弹性反弹，与曳步节奏形成如弹簧般轻盈的推力。',
    ],
    detailedIntroEn: 'Immortalized by studio legends, the half-time shuffle stands as a rite of passage for groove drummers. Running at 132 BPM across 24 bars, the right hand skips across outer triplet partials while the left fills every inner gap with velvety ghost notes, exploding on one massive beat-three backbeat.',
    practiceTipsEn: [
      'Drill the rolling R-l-R triplet hand cycle slowly around 72 BPM until the spacing purrs.',
      'Keep ghost taps whisper-close to the head so beat three lands with breathtaking punch.',
      'Bounce the bass drum cleanly with the skip note to sustain springy, dancing momentum.',
    ],
  },
  {
    id: 'drm-mod-blues-shuffle',
    slug: 'blues-shuffle-12-8-drums',
    category: 'modern',
    generator: 'blues-shuffle-12-8',
    bars: 24,
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 88,
    tempoMarking: 'Slow Blues Shuffle',
    timeSignature: { numerator: 12, denominator: 8 },
    pickupBeats: 0,
    titleZh: '12/8 蓝调曳步律动',
    titleEn: '12/8 Blues Shuffle Groove',
    composer: '经典蓝调标准 · 12-Bar Blues',
    accentColor: '#d97706',
    grooveStyle: '芝加哥蓝调 · Classic 12/8 Blues',
    popularityScore: 84,
    eraOrStyle: '蓝调律动 · Blues',
    description: '标准双段十二小节蓝调曲式，厚重深沉的 12/8 摇摆步伐与经典转身过门。',
    techniqueFocus: ['12/8 三连音摇摆', '十二小节曲式感', '蓝调转身过门'],
    detailedIntro: '十二小节蓝调是所有现代流行与摇滚的根源。这首 24 小节（两遍完整十二小节循环）88 BPM 蓝调律动采用深沉厚重的 12/8 摇摆结构，第一遍稳居闭镲铺垫韵味，第二遍转入明亮叮叮镲并叠加二四拍左脚踩镲，每遍第 12 小节用经典三连音过门漂亮转身。',
    practiceTips: [
      '内心始终流动着稳健均匀的三连音长河，让重拍带着蓝调特有的微沉叹息感。',
      '熟悉每 12 小节一遍的段落周期，无需盯着小节数也能自然迎向转身过门。',
      '军鼓落拍饱满深厚，展现出老派酒吧乐队的醇厚温度。',
    ],
    detailedIntroEn: 'The twelve-bar blues anchors the DNA of modern rock and soul. Spanning two complete 12-bar choruses in 12/8 at 88 BPM, this study progresses from earthy closed hi-hats into luminous ride cymbals paired with left-foot pedal pulses, wrapping each chorus with a hearty triplet turnaround fill.',
    practiceTipsEn: [
      'Hear a continuous river of triplets underneath every bar to give each accent authentic blues heft.',
      'Internalize the 12-bar harmonic cycle so turnaround fills arrive instinctively.',
      'Land snare backbeats deeply in the center for warm, vintage blues body.',
    ],
  },
  {
    id: 'drm-mod-reggae-one-drop',
    slug: 'reggae-one-drop-drums',
    category: 'modern',
    generator: 'reggae-one-drop',
    bars: 24,
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 76,
    tempoMarking: 'Laid Back',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Reggae One-Drop 雷鬼第三拍',
    titleEn: 'Reggae One-Drop Groove',
    composer: '牙买加雷鬼经典 · Jamaican Reggae',
    accentColor: '#d97706',
    grooveStyle: '牙买加雷鬼 · Roots One-Drop',
    popularityScore: 83,
    eraOrStyle: '雷鬼律动 · Reggae',
    description: '第一拍刻意留白、底鼓与鼓边齐鸣落于第三拍的魔性放松感，反拍踩镲轻快摇曳。',
    techniqueFocus: ['第一拍留白定力', '第三拍齐奏重音', '慵懒松弛拍感'],
    detailedIntro: '雷鬼音乐最迷人的魔力在于反直觉的“One-Drop”：第一拍干脆空出，让整首曲子悬浮起来，直到第三拍才让底鼓与敲鼓边/军鼓同时稳稳坠落。这首 24 小节 76 BPM 曲目以轻快反拍踩镲与慵懒留白，带你彻底体验海岛摇曳风情。',
    practiceTips: [
      '克服习惯性在第一拍踩底鼓的本能，稳住呼吸享受第一拍空灵悬浮感。',
      '确保第三拍底鼓与鼓边严格同步落点，发出厚实清爽的合一重音。',
      '每四小节交替使用清脆军鼓代替鼓边，增添地道雷鬼音色变化。',
    ],
    detailedIntroEn: 'Roots reggae flips standard rock instinct on its head: beat one floats empty, letting tension hang in the warm island air before kick and cross-stick drop together on beat three. Across 24 relaxed bars at 76 BPM, this study teaches poise, space, and infectious offbeat sway.',
    practiceTipsEn: [
      'Resist the reflex to stomp beat one; let the empty downbeat create hypnotic buoyancy.',
      'Strike kick and cross-stick tightly in unison on beat three for a focused, punchy drop.',
      'Alternate cross-stick and crisp snare shots across four-bar phrases for authentic roots flavor.',
    ],
  },
  {
    id: 'drm-mod-afro-cuban-6-8',
    slug: 'afro-cuban-6-8-drums',
    category: 'modern',
    generator: 'afro-cuban-6-8',
    bars: 32,
    difficulty: 8,
    difficultyLabel: '8 级',
    bpm: 120,
    tempoMarking: 'Vibrant',
    timeSignature: { numerator: 6, denominator: 8 },
    pickupBeats: 0,
    titleZh: 'Afro-Cuban 6/8 非古打击乐律动',
    titleEn: 'Afro-Cuban 6/8 Groove',
    composer: '非古传统节奏 · Afro-Cuban Bembe',
    accentColor: '#d97706',
    grooveStyle: '非古 6/8 钟键律动 · Bembe Bell',
    popularityScore: 84,
    eraOrStyle: '世界与拉丁 · Afro-Cuban',
    description: '叮叮镲帽演绎经典 Bembe 钟键，左脚二脉稳定踩镲，通鼓与军鼓复节奏交织出炽热部落张力。',
    techniqueFocus: ['6/8 Bembe 钟键', '三对二复节奏独立', '通鼓旋律对话'],
    detailedIntro: '非古 6/8（Bembe）是现代爵士与拉丁打击乐取之不尽的宝库。全曲 32 小节 120 BPM 中，右手在叮叮镲帽上敲出明亮穿透的两小节钟键循环，左脚稳踩附点四分脉冲，底鼓与高/中/落地通鼓编织出层层叠叠的跨节拍对话，极富身体律动感。',
    practiceTips: [
      '先单练右手镲帽钟键与左脚踩镲踏板的对位关系，建立稳固框架。',
      '尝试跟着哼唱钟键旋律，用歌唱感带动复杂的四肢复节奏协调。',
      '通鼓旋律对话注意音高层次分明，像一套小型手鼓合奏。',
    ],
    detailedIntroEn: 'One of the richest rhythmic traditions on earth, Afro-Cuban 6/8 (Bembe) interlocks glowing bell cycles with earthy drum conversations. Over 32 hypnotic bars at 120 BPM, the right hand chimes the two-bar bell pattern on the ride bell while left-foot pulses, tumbao kicks, and melodic toms weave vibrant polyrhythms.',
    practiceTipsEn: [
      'Lock the right-hand ride bell against the steady left-foot pedal pulse before adding toms.',
      'Sing the two-bar bell melody aloud to internalize how limbs interlock naturally.',
      'Voice the high, mid, and floor toms distinctly so the kit sings like a percussion ensemble.',
    ],
  },

  // ---- 6 Rudiments & Technique Etudes ----
  {
    id: 'drm-etu-single-double-roll',
    slug: 'single-double-roll-drums',
    category: 'etude',
    generator: 'etude-single-double',
    bars: 24,
    difficulty: 5,
    difficultyLabel: '5 级',
    bpm: 108,
    tempoMarking: 'Steady',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '单击与双击滚奏基本功',
    titleEn: 'Single & Double Stroke Roll Study',
    composer: '军鼓基础练习 · Rudiment Study',
    accentColor: '#ea580c',
    grooveStyle: '基本功滚奏 · Basic Rudiments',
    popularityScore: 84,
    eraOrStyle: '基本功练习 · Technique Etude',
    description: '系统训练十六分单击（RLRL）、双击（RRLL）及跨鼓组横向编配，配合稳定双脚脉冲。',
    techniqueFocus: ['单击手腕均匀度', '双击回弹控制', '通鼓横向迁移'],
    detailedIntro: '单击与双击是一切架子鼓技巧的基石。本练习曲共 24 小节 108 BPM，按每四小节一轮依次循环“纯军鼓单击 → 纯军鼓双击 → 跨通鼓编配”，同时双脚保持二四拍踩镲与正拍底鼓，帮助你把孤立的打板练习直接转化为实用的鼓组控制力。',
    practiceTips: [
      '专注监听左右手声音是否一致，尽量消除弱手偏轻或偏慢的差距。',
      '双击第二粒音善用鼓面回弹与手指轻捏，避免用大臂硬敲两下。',
      '横向跨到通鼓时保持棒尖击打高度一致，过渡如流水顺滑。',
    ],
    detailedIntroEn: 'Single and double strokes underpin every great drummer’s vocabulary. Organized in repeating four-bar cycles at 108 BPM, this 24-bar workout moves smoothly from snare singles (RLRL) to rebounding doubles (RRLL) and full-kit tom orchestrations over steady kick-and-hi-hat foot pulses.',
    practiceTipsEn: [
      'Listen critically for identical volume and spacing between your dominant and weaker hand.',
      'Rebound the second stroke of each double cleanly using relaxed fingers rather than stiff arms.',
      'Maintain even stick height when gliding laterally across snare and tom heads.',
    ],
  },
  {
    id: 'drm-etu-paradiddle-kit',
    slug: 'paradiddle-kit-drums',
    category: 'etude',
    generator: 'etude-paradiddle',
    bars: 24,
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 112,
    tempoMarking: 'Grooving',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Paradiddle 复合跳鼓组编配',
    titleEn: 'Paradiddle Drumkit Orchestration',
    composer: '军鼓进阶练习 · Rudiment Study',
    accentColor: '#ea580c',
    grooveStyle: '复合跳律动 · Paradiddle Groove',
    popularityScore: 85,
    eraOrStyle: '基本功练习 · Technique Etude',
    description: '将经典 RLRR LRLL 复合跳逐步拆解至踩镲/军鼓与叮叮镲帽/通鼓，瞬间解锁高级律动语汇。',
    techniqueFocus: ['RLRR LRLL 棒法', '强弱重音清晰', '分鼓编配转化'],
    detailedIntro: '复合跳（Paradiddle）一旦离开军鼓分到不同鼓件上，便会立刻幻化出极具现代感的律动。24 小节 112 BPM 依次经历三阶段进化：第 1 阶段纯军鼓强弱重音，第 2 阶段右手移至踩镲形成流行律动，第 3 阶段拓展至叮叮镲帽与中音通鼓，让你的基本功直接登上舞台。',
    practiceTips: [
      '牢记每一组四个音里的第一粒重音，其余三粒保持放松轻盈。',
      '右手移到踩镲时，左手自然在军鼓上形成鬼音与重音层次。',
      '熟练后可尝试将速度提升至 124 BPM，体验流动自如的手感。',
    ],
    detailedIntroEn: 'Moving the humble paradiddle (RLRR LRLL) across multiple kit surfaces unlocks instantly sophisticated grooves. Across 24 bars at 112 BPM, this progression starts on snare accents, splits right hand to hi-hat against ghosted left-hand snare, and opens onto ride bell and mid tom.',
    practiceTipsEn: [
      'Accent only the first note of each four-note group while keeping the remaining three relaxed.',
      'Let the left hand glide softly on snare whenever the right hand migrates onto hi-hat or ride.',
      'Once spotless at 112 BPM, edge upward toward 124 BPM for effortless musical flow.',
    ],
  },
  {
    id: 'drm-etu-linear-16th',
    slug: 'linear-16th-groove-drums',
    category: 'etude',
    generator: 'etude-linear-16th',
    bars: 24,
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 94,
    tempoMarking: 'Crisp',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: 'Linear 16th 线性十六分律动',
    titleEn: 'Linear 16th Groove Etude',
    composer: '现代线性鼓法 · Linear Drumming',
    accentColor: '#ea580c',
    grooveStyle: '严格线性无重叠 · Pure Linear Pocket',
    popularityScore: 83,
    eraOrStyle: '现代技巧 · Linear Technique',
    description: '全曲任意时刻严格只有一个肢体发声！极度干净利落的现代融合/放克线性乐句。',
    techniqueFocus: ['严格无重叠击打', '四肢清晰接力', '现代融合语汇'],
    detailedIntro: '线性打法的核心铁律是“任意同一时刻绝不同时敲响两个鼓件”。24 小节 94 BPM 的全曲编排严格满足这一约束：底鼓、军鼓重音、鬼音、踩镲及通鼓像接力棒一样在十六分网格上无缝传递，听起来无比通透干净、极富立体感。',
    practiceTips: [
      '逐粒慢速核对每拍四个十六分音符对应的唯一肢体，切忌习惯性叠加击打。',
      '特别留意军鼓鬼音与底鼓之间的紧实衔接，这是线性律动成立的关键。',
      '打开节拍器核对匀称度，追求颗颗如珠落玉盘般的清晰度。',
    ],
    detailedIntroEn: 'Linear drumming follows one strict rule: no two limbs strike on the exact same subdivision. Every single sixteenth-note slot across all 24 bars at 94 BPM belongs exclusively to one voice—passing a sparkling baton between kick, crisp hats, ghosted snare, accents, and agile toms.',
    practiceTipsEn: [
      'Walk through each beat slowly and verify strictly one limb lands per sixteenth slot.',
      'Listen closely to tight handoffs between ghosted snare taps and syncopated bass drums.',
      'Test against a steady click so every single link in the chain spaces evenly like pearls.',
    ],
  },
  {
    id: 'drm-etu-hihat-independence',
    slug: 'hihat-independence-drums',
    category: 'etude',
    generator: 'etude-hihat-independence',
    bars: 24,
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 100,
    tempoMarking: 'Steady',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '踩镲左脚独立控制练习',
    titleEn: 'Hi-Hat Left-Foot Independence',
    composer: '四肢独立训练 · Coordination Study',
    accentColor: '#ea580c',
    grooveStyle: '左脚独立 · Pedal Ostinato',
    popularityScore: 81,
    eraOrStyle: '基本功练习 · Technique Etude',
    description: '右手稳居叮叮镲，左脚从四分脉冲逐步挑战二四拍乃至反拍八分，彻底唤醒左脚掌控力。',
    techniqueFocus: ['左脚节奏独立', '踏板音色控制', '四肢稳定解耦'],
    detailedIntro: '许多鼓手左手右手愈发娴熟，却容易忽视左脚的独立表达。本练习 24 小节 100 BPM 将右手固定在柔和叮叮镲八分音符上，带领左脚踩镲踏板完成三级跳：第 1–8 小节四分正拍、第 9–16 小节二四拍、第 17–24 小节反拍八分，全面提升整体时间稳定度。',
    practiceTips: [
      '尝试用脚掌前部利落压合踩镲踏板，获得清晰饱满的“Chic”声而非闷响。',
      '在后八小节反拍八分段落，保持腰背稳固端坐，避免重心左右摇晃。',
      '配合下方“双脚踏板”特写机位，直观对照左右脚交替抬落的精准节奏。',
    ],
    detailedIntroEn: 'Great balance around the kit demands an expressive, independent left foot. Keeping the right hand calm on eighth-note ride cymbals at 100 BPM, this 24-bar progression challenges the hi-hat pedal in three stages: quarter-note pulse, classic beats two and four, and buoyant offbeat eighths.',
    practiceTipsEn: [
      'Press with the ball of the foot for a crisp, ringing chick instead of a dull mash.',
      'Stay centered on the throne during the offbeat-eighth section without leaning sideways.',
      'Switch to the pedal camera preset to verify clean alternating left- and right-foot timing.',
    ],
  },
  {
    id: 'drm-etu-ghost-notes',
    slug: 'ghost-notes-groove-drums',
    category: 'etude',
    generator: 'etude-ghost-notes',
    bars: 24,
    difficulty: 6,
    difficultyLabel: '6 级',
    bpm: 92,
    tempoMarking: 'Expressive',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '鬼音律动与动态层次',
    titleEn: 'Ghost Note Dynamics Groove',
    composer: '现代鼓面控制 · Dynamic Control',
    accentColor: '#ea580c',
    grooveStyle: '细腻动态层次 · Expressive Ghosting',
    popularityScore: 84,
    eraOrStyle: '基本功练习 · Technique Etude',
    description: '将 33 级微弱鬼音与 108 级饱满重音并置在同一把军鼓上，雕琢大师级动态呼吸。',
    techniqueFocus: ['极弱贴皮鬼音', '重音与轻音分离', '律动流动弹性'],
    detailedIntro: '让一段简单四拍子瞬间拥有“专业唱片质感”的秘密武器便是军鼓鬼音。24 小节 92 BPM 中，左手需要在饱满炸裂的二、四拍重音前后瞬间切换至极轻贴皮轻触，用细腻的颗粒感编织出如丝绸般顺滑流动的内在律动。',
    practiceTips: [
      '把鬼音的抬棒高度控制在距离鼓皮约 2–3 厘米以内，几乎靠棒头自重落下。',
      '刚打完强重音立刻顺势“抓停”降低棒位，为下一颗鬼音做好准备。',
      '想象鬼音不是被敲出来的，而是悄然“呼吸”在伴奏缝隙中的微光。',
    ],
    detailedIntroEn: 'Ghost notes turn a plain backbeat into living, studio-grade pocket. Across 24 expressive bars at 92 BPM, the left hand dances between thunderous velocity-108 accents and velvety velocity-33 taps—weaving silky inner motion between kick, hats, and snare.',
    practiceTipsEn: [
      'Keep ghost-note stick heights within an inch of the head, letting sheer tip weight do the work.',
      'Control the rebound immediately after each loud accent so the stick drops calmly into ghost range.',
      'Think of ghost notes as quiet breathing nestled inside the spaces rather than busy taps.',
    ],
  },
  {
    id: 'drm-etu-tom-fills',
    slug: 'syncopated-tom-fills-drums',
    category: 'etude',
    generator: 'etude-tom-fills',
    bars: 24,
    difficulty: 7,
    difficultyLabel: '7 级',
    bpm: 116,
    tempoMarking: 'Energetic',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '通鼓切分过门组合',
    titleEn: 'Syncopated Tom Fill Combinations',
    composer: '鼓组过门训练 · Fill Workshop',
    accentColor: '#ea580c',
    grooveStyle: '一槽一花实战 · Groove & Fill Trading',
    popularityScore: 85,
    eraOrStyle: '基本功练习 · Technique Etude',
    description: '“一小节律动 + 一小节炫技过门”交替训练，掌握三种手脚穿插的高级现代切分过门。',
    techniqueFocus: ['手脚穿插过门', '三通鼓高低编排', '无缝回归重拍吊镲'],
    detailedIntro: '真实乐队演出里最能展现鼓手张力的便是“一槽一花”的流畅衔接。这首 24 小节 116 BPM 专项练习每逢奇数小节打稳扎实律动，偶数小节轮番演绎三套经典“底鼓+军鼓+高中低通鼓”切分过门组合，最后一拍稳稳砸回交替吊镲。',
    practiceTips: [
      '遇到“手-手-脚”三连组合时保持呼吸流畅，避免在底鼓那一下悄悄放慢。',
      '眼睛先于双手提前半拍看向下一个要击打的通鼓，移动更果断精准。',
      '确保过门后的第一拍吊镲与底鼓齐刷刷落回原位，节奏丝毫不乱。',
    ],
    detailedIntroEn: 'Trading one bar of solid pocket with one bar of expressive fill builds bulletproof stage confidence. At 116 BPM across 24 energetic bars, this workshop rotates through three linear-inspired kick-and-tom fill vocabularies before snapping cleanly back into crash downbeats.',
    practiceTipsEn: [
      'Keep breathing steady across hand-hand-foot groups so bass-drum links never slow down.',
      'Let your eyes lead each hand shift a fraction of a beat ahead for clean drumhead targeting.',
      'Judge every fill by how cleanly beat one lands back inside the pocket afterward.',
    ],
  },

  // ---- 6 Beginner Fundamentals ----
  {
    id: 'drm-beg-quarter-pulse',
    slug: 'basic-quarter-beat-drums',
    category: 'beginner',
    generator: 'beg-quarter-pulse',
    bars: 16,
    difficulty: 1,
    difficultyLabel: '1 级',
    bpm: 84,
    tempoMarking: 'Moderato',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '入门四分音符基础节奏',
    titleEn: 'Basic Quarter-Note Beat',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '入门四拍启蒙 · First Beat',
    popularityScore: 86,
    eraOrStyle: '零基础入门 · Beginner',
    description: '零基础第一课：右手均匀敲击四分闭镲，底鼓一三拍、军鼓二四拍轻松建立稳定协调。',
    techniqueFocus: ['四拍平衡协调', '正确对称握棒', '放松自然触击'],
    detailedIntro: '欢迎打响你的第一段架子鼓律动！全曲 16 小节 84 BPM 专为零基础新手设计：右手匀速打出每小节四下闭镲，右脚落在 1、3 拍底鼓，左手落在 2、4 拍军鼓，无需任何复杂切分即可立刻弹出好听稳健的乐队伴奏骨架。',
    practiceTips: [
      '保持坐姿舒展挺拔，双肩自然下沉，感受双手轻盈落棒后的自然回弹。',
      '大声数出“1-2-3-4”，让耳朵先记住底鼓与军鼓一问一答的交替规律。',
      '注意右手敲击踩镲与同时落下的底鼓或军鼓尽量在同一瞬间发声。',
    ],
    detailedIntroEn: 'Welcome to your very first drum groove! Designed specifically for absolute beginners across 16 friendly bars at 84 BPM, the right hand marks four steady closed hi-hats while the kick lands on one and three and the snare answers cleanly on two and four.',
    practiceTipsEn: [
      'Sit tall with relaxed shoulders and let each stick rebound naturally after striking.',
      'Count “1-2-3-4” aloud so your ear locks onto the friendly kick-and-snare conversation.',
      'Listen closely to make simultaneous hi-hat and kick/snare strokes strike cleanly together.',
    ],
  },
  {
    id: 'drm-beg-classic-8beat',
    slug: 'classic-8beat-rock-drums',
    category: 'beginner',
    generator: 'beg-classic-8beat',
    bars: 16,
    difficulty: 2,
    difficultyLabel: '2 级',
    bpm: 92,
    tempoMarking: 'Steady Rock',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '经典八分音符摇滚节奏',
    titleEn: 'Classic 8-Beat Rock Groove',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '经典八拍摇滚 · Money Beat',
    popularityScore: 88,
    eraOrStyle: '零基础入门 · Beginner',
    description: '全球流行摇滚使用率最高的“黄金八拍”，后半段加入反拍底鼓瞬间提升推进感。',
    techniqueFocus: ['八分踩镲匀称', '反拍底鼓初探', '吊镲重拍切入'],
    detailedIntro: '这套被无数乐手称为“Money Beat”的八分音符节奏支撑起了成千上万首经典金曲。16 小节 92 BPM 由浅入深：前 8 小节稳固基础动次打次，第 9 小节敲响明亮右吊镲并引入 2.5 拍反拍底鼓，让你立刻拥有乐队副歌推进感。',
    practiceTips: [
      '右手打八分音符时试试“重-轻-重-轻”自然起伏，听感马上更加立体。',
      '后半段新增的反拍底鼓要与右手踩镲同步落下，不要提前抢拍。',
      '学会用余光留意第 9 小节吊镲切入，打出果断帅气的换段信号。',
    ],
    detailedIntroEn: 'Often nicknamed the “Money Beat,” the classic 8-beat rock groove powers thousands of beloved pop and rock songs. At 92 BPM across 16 accessible bars, the opening half anchors steady kick-and-snare fundamentals before adding a bright crash and an exciting offbeat kick in bar nine.',
    practiceTipsEn: [
      'Shape right-hand eighths gently as “strong-light-strong-light” for instant musical lift.',
      'Align the added offbeat kick directly underneath the corresponding eighth-note hi-hat.',
      'Anticipate bar nine smoothly so the right-hand crash welcomes the second half with energy.',
    ],
  },
  {
    id: 'drm-beg-four-on-floor',
    slug: 'four-on-floor-beat-drums',
    category: 'beginner',
    generator: 'beg-four-on-floor',
    bars: 16,
    difficulty: 2,
    difficultyLabel: '2 级',
    bpm: 116,
    tempoMarking: 'Dance Tempo',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '四四拍底鼓舞曲律动',
    titleEn: 'Four-on-the-Floor Dance Beat',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '迪斯科舞曲 · Disco / Pop Beat',
    popularityScore: 84,
    eraOrStyle: '零基础入门 · Beginner',
    description: '每拍都有稳健底鼓心跳的欢快舞曲节奏，后半段融入清脆反拍开镲尽显活力。',
    techniqueFocus: ['连续四拍底鼓', '反拍踩镲位置', '开闭镲初体验'],
    detailedIntro: '从迪斯科到现代流行舞曲，每拍稳落底鼓的“Four-on-the-Floor”总能瞬间点燃氛围。16 小节 116 BPM 前半段轻松练习反拍踩镲与连续底鼓配合，后半段解锁清脆开镲，带来满满的舞蹈律动与成就感。',
    practiceTips: [
      '四拍底鼓连续踩击时保持右脚跟轻抬或平稳落跟，找到最省力的发力点。',
      '反拍踩镲就像上下呼吸的跳板，与正拍底鼓形成欢快的“咚-呲”交替。',
      '后半段开镲记得在下一拍正拍准时闭拢，声音就会干净利落。',
    ],
    detailedIntroEn: 'From classic disco to modern dance pop, the joyful four-on-the-floor pulse gets every room moving. Spanning 16 lively bars at 116 BPM, the first half builds easy offbeat hi-hats over steady quarter kicks before adding crisp open-hat lifts for infectious energy.',
    practiceTipsEn: [
      'Find a comfortable heel position that lets four steady bass-drum beats roll without ankle strain.',
      'Feel the cheerful seesaw bounce between grounded downbeat kicks and breezy offbeat hats.',
      'Close the open hi-hat neatly on the next downbeat so the sparkle stays tidy.',
    ],
  },
  {
    id: 'drm-beg-waltz-3-4',
    slug: 'beginner-waltz-3-4-drums',
    category: 'beginner',
    generator: 'beg-waltz-3-4',
    bars: 16,
    difficulty: 2,
    difficultyLabel: '2 级',
    bpm: 108,
    tempoMarking: 'Graceful',
    timeSignature: { numerator: 3, denominator: 4 },
    pickupBeats: 0,
    titleZh: '三拍子圆舞曲基础律动',
    titleEn: 'Beginner 3/4 Waltz Groove',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '三拍启蒙 · Basic Waltz',
    popularityScore: 80,
    eraOrStyle: '零基础入门 · Beginner',
    description: '轻松掌握“强-弱-弱”三拍子摇曳律动，后半段切换叮叮镲与柔和军鼓体验优雅层次。',
    techniqueFocus: ['3/4 拍律动感', '鼓边与军鼓切换', '踩镲转叮叮镲'],
    detailedIntro: '并非所有音乐都是四拍子！这首 16 小节 108 BPM 的三拍圆舞曲启蒙练习带你轻松迈出奇数感第一步。前半段用柔和踩镲搭配鼓边稳住舞步，第 9 小节移至叮叮镲与轻盈军鼓，体会三拍旋律独有的优雅旋舞感。',
    practiceTips: [
      '跟随音乐轻轻晃动身体，把“咚-哒-哒”三拍子当成轻松的小圆圈。',
      '二、三拍敲得稍微轻柔一点，才能凸显第一拍底鼓的优雅重心。',
      '切换到叮叮镲时放缓手腕，让清澈余韵自然连接每一小节。',
    ],
    detailedIntroEn: 'Stepping beyond four-beat music opens a whole new rhythmic world. This gentle 16-bar waltz at 108 BPM guides beginners into graceful “strong-weak-weak” movement—starting softly on closed hats and cross-stick before gliding onto warm ride and gentle snare in bar nine.',
    practiceTipsEn: [
      'Let your shoulders sway gently in circles to feel the natural lift of three beats per measure.',
      'Play beats two and three lightly so beat one anchors the dance effortlessly.',
      'Keep the right wrist calm on the ride cymbal so shimmer bridges every bar smoothly.',
    ],
  },
  {
    id: 'drm-beg-backbeat-fills',
    slug: 'intro-backbeat-fills-drums',
    category: 'beginner',
    generator: 'beg-backbeat-fills',
    bars: 16,
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 96,
    tempoMarking: 'Upbeat',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '基础反拍与两拍过门',
    titleEn: 'Basic Backbeat & Two-Beat Fills',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '基础加花入门 · First Drum Fills',
    popularityScore: 85,
    eraOrStyle: '零基础入门 · Beginner',
    description: '每四小节末尾学会打出一记漂亮的“军鼓 → 高通 → 中通 → 落地通”两拍过门并砸回吊镲。',
    techniqueFocus: ['两拍通鼓过门', '过门后回归吊镲', '四小节乐句感'],
    detailedIntro: '学会基础节奏后，最令人兴奋的一步便是学会“加花过门”。16 小节 96 BPM 精心安排每四小节末尾留出两拍，让你顺手完成经典的“军鼓 → 高音通鼓 → 中音通鼓 → 落地通鼓”下行阶梯过门，并在下一小节第一拍帅气敲响左吊镲。',
    practiceTips: [
      '过门时左右手自然交替（R-L-R-L），每一下音量均匀饱满。',
      '心里默默唱“1-2-加花去-砸镲”，帮助建立清晰牢固的四小节乐句感。',
      '敲完左吊镲后别忘了右手立即平滑回到踩镲继续稳打节奏。',
    ],
    detailedIntroEn: 'Landing your first real drum fill feels unforgettable. Across 16 upbeat bars at 96 BPM, every fourth measure opens up two final beats for a smooth descending cascade—snare, high tom, mid tom, floor tom—culminating in a bold left-crash return on beat one.',
    practiceTipsEn: [
      'Alternate right and left hands smoothly (R-L-R-L) for balanced tone down the toms.',
      'Feel clear four-bar sentences so each fill arrives naturally like punctuation.',
      'Glide your hand effortlessly from the crash back onto the hi-hat to keep the groove unbroken.',
    ],
  },
  {
    id: 'drm-beg-sixteenth-hat',
    slug: 'sixteenth-hihat-first-drums',
    category: 'beginner',
    generator: 'beg-sixteenth-hat',
    bars: 16,
    difficulty: 3,
    difficultyLabel: '3 级',
    bpm: 86,
    tempoMarking: 'Smooth',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    titleZh: '初识十六分音符踩镲',
    titleEn: 'First Sixteenth-Note Hi-Hat Groove',
    composer: '架子鼓启蒙 · Beginner Basics',
    accentColor: '#f59e0b',
    grooveStyle: '双手交替十六分 · Two-Handed 16th Hat',
    popularityScore: 82,
    eraOrStyle: '零基础入门 · Beginner',
    description: '双手交替在踩镲上织出绵密顺滑的十六分音符，二四拍右手顺势下探军鼓，流行感立现。',
    techniqueFocus: ['双手十六分交替', '顺畅移手击军鼓', '流畅耐力控制'],
    detailedIntro: '许多动人的 R&B 与抒情流行金曲都由双手交替十六分踩镲编织而成。这首 16 小节 86 BPM 练习让你平稳掌握“右-左-右-左”均匀织体，在二、四拍轻松将手落向军鼓完成干净反拍，听起来立刻从入门跨向细腻流行鼓手。',
    practiceTips: [
      '始终保持均匀的十六分呼吸感，不因移手打军鼓而卡顿慢半拍。',
      '右手继续守稳踩镲正拍与反拍，左手下探军鼓后干脆利落回位。',
      '放轻握棒力道，让绵密的十六分踩镲发出柔和清亮的沙沙质感。',
    ],
    detailedIntroEn: 'Two-handed sixteenth-note hi-hats lend instant silk and polish to countless pop and R&B classics. Set at a cozy 86 BPM across 16 bars, this study teaches steady R-L-R-L subdivision flow while smoothly dropping the snare hand onto beats two and four.',
    practiceTipsEn: [
      'Keep the sixteenth stream smooth and unhurried when shifting down to strike the snare.',
      'Return the left hand crisply to the hi-hat right after each beat-two and beat-four accent.',
      'Hold sticks gently so fast closed hi-hats whisper with warm, shimmering polish.',
    ],
  },
];

// =============================================================================
// Emit JSON Scores, Catalog Chunks, and English Metadata
// =============================================================================

function formatCatalogFile(exportName, entries, headerComment) {
  return `import type { DrumSongCatalogEntry } from '../../../types/drums';

/**
 * ${headerComment}
 */
export const ${exportName}: DrumSongCatalogEntry[] = ${JSON.stringify(entries, null, 2)};
`;
}

function main() {
  mkdirSync(DRUM_SCORES_DIR, { recursive: true });
  mkdirSync(DRUM_CATALOG_DIR, { recursive: true });

  const entriesByCategory = {
    pop: [],
    ost: [],
    classical: [],
    modern: [],
    etude: [],
    beginner: [],
  };
  const metaEn = {};
  let totalNotes = 0;

  // 1. Backing songs (33)
  for (const spec of BACKING_SONGS) {
    const pianoFile = `${spec.backingPianoSongId}.json`;
    // Note: some piano files carry `mxl-` prefix; resolve exact file name cleanly
    const fileMap = {
      'canon-in-d': 'mxl-canon-in-d.json',
      'turkish-march': 'mxl-turkish-march.json',
      'fur-elise': 'mxl-fur-elise.json',
      'the-entertainer': 'mxl-the-entertainer.json',
    };
    const actualFile = fileMap[spec.backingPianoSongId] || pianoFile;
    const pianoPath = path.join(PIANO_SCORES_DIR, actualFile);
    const pianoPayload = JSON.parse(readFileSync(pianoPath, 'utf8'));

    const arranged = arrangeBackingSong(spec, pianoPayload);
    const { notes, kitPieces } = finalizeHits(
      arranged.hits,
      arranged.totalBeats,
      arranged.usesTriplets,
    );
    totalNotes += notes.length;

    const preview = buildPreview(
      spec.id,
      notes,
      spec.bpm,
      spec.timeSignature,
      arranged.totalBeats,
      spec.pickupBeats,
    );

    const backingScoreUrl = `/scores/${actualFile}`;
    const scoreUrl = `/drum-scores/${spec.id}.json`;
    const body = {
      id: spec.id,
      slug: spec.slug,
      bpm: spec.bpm,
      timeSignature: spec.timeSignature,
      pickupBeats: spec.pickupBeats,
      totalBeats: arranged.totalBeats,
      backingPianoSongId: spec.backingPianoSongId,
      backingPianoScoreUrl: backingScoreUrl,
      hasBackingTrack: true,
      grooveStyle: spec.grooveStyle,
      kitPieces,
      sourceRepo: 'ypwhs/PianoVis',
      sourceFile: backingScoreUrl,
      dynamics: arranged.dynamics.length ? arranged.dynamics : [{ beat: 0, marking: 'mf' }],
      pedalEvents: [],
      notes,
    };

    const jsonText = `{"preview":${JSON.stringify(preview)},\n${JSON.stringify(body).slice(1)}\n`;
    writeFileSync(path.join(DRUM_SCORES_DIR, `${spec.id}.json`), jsonText);

    entriesByCategory[spec.category].push({
      id: spec.id,
      slug: spec.slug,
      instrument: 'drums',
      titleZh: spec.titleZh,
      titleEn: spec.titleEn,
      composer: spec.composer,
      category: spec.category,
      difficulty: spec.difficulty,
      difficultyLabel: spec.difficultyLabel,
      bpm: spec.bpm,
      tempoMarking: spec.tempoMarking,
      timeSignature: spec.timeSignature,
      ...(spec.pickupBeats > 0 ? { pickupBeats: spec.pickupBeats } : {}),
      keySignature: DRUM_KEY_SIGNATURE,
      totalBeats: arranged.totalBeats,
      noteCount: notes.length,
      description: spec.description,
      techniqueFocus: spec.techniqueFocus,
      accentColor: spec.accentColor,
      previewNotes: [],
      scoreUrl,
      backingPianoSongId: spec.backingPianoSongId,
      backingPianoScoreUrl: backingScoreUrl,
      hasBackingTrack: true,
      grooveStyle: spec.grooveStyle,
      kitPieces,
      sourceRepo: 'ypwhs/PianoVis',
      sourceFile: backingScoreUrl,
      popularityScore: spec.popularityScore,
      year: spec.year,
      eraOrStyle: spec.eraOrStyle,
      detailedIntro: spec.detailedIntro,
      practiceTips: spec.practiceTips,
    });

    metaEn[spec.id] = {
      detailedIntroEn: spec.detailedIntroEn,
      practiceTipsEn: spec.practiceTipsEn,
    };
  }

  // 2. Pure drum songs & studies (20)
  for (const spec of PURE_DRUM_SONGS) {
    const built = buildPureDrumTrack(spec);
    const { notes, kitPieces } = finalizeHits(
      built.hits,
      built.totalBeats,
      built.usesTriplets,
    );
    totalNotes += notes.length;

    const preview = buildPreview(
      spec.id,
      notes,
      spec.bpm,
      spec.timeSignature,
      built.totalBeats,
      spec.pickupBeats,
    );

    const scoreUrl = `/drum-scores/${spec.id}.json`;
    const body = {
      id: spec.id,
      slug: spec.slug,
      bpm: spec.bpm,
      timeSignature: spec.timeSignature,
      pickupBeats: spec.pickupBeats,
      totalBeats: built.totalBeats,
      hasBackingTrack: false,
      grooveStyle: spec.grooveStyle,
      kitPieces,
      sourceRepo: 'ypwhs/PianoVis',
      sourceFile: `scripts/generate_drum_scores.mjs#${spec.generator}`,
      dynamics: built.dynamics.length ? built.dynamics : [{ beat: 0, marking: 'mf' }],
      pedalEvents: [],
      notes,
    };

    const jsonText = `{"preview":${JSON.stringify(preview)},\n${JSON.stringify(body).slice(1)}\n`;
    writeFileSync(path.join(DRUM_SCORES_DIR, `${spec.id}.json`), jsonText);

    entriesByCategory[spec.category].push({
      id: spec.id,
      slug: spec.slug,
      instrument: 'drums',
      titleZh: spec.titleZh,
      titleEn: spec.titleEn,
      composer: spec.composer,
      category: spec.category,
      difficulty: spec.difficulty,
      difficultyLabel: spec.difficultyLabel,
      bpm: spec.bpm,
      tempoMarking: spec.tempoMarking,
      timeSignature: spec.timeSignature,
      ...(spec.pickupBeats > 0 ? { pickupBeats: spec.pickupBeats } : {}),
      keySignature: DRUM_KEY_SIGNATURE,
      totalBeats: built.totalBeats,
      noteCount: notes.length,
      description: spec.description,
      techniqueFocus: spec.techniqueFocus,
      accentColor: spec.accentColor,
      previewNotes: [],
      scoreUrl,
      hasBackingTrack: false,
      grooveStyle: spec.grooveStyle,
      kitPieces,
      sourceRepo: 'ypwhs/PianoVis',
      sourceFile: `scripts/generate_drum_scores.mjs#${spec.generator}`,
      popularityScore: spec.popularityScore,
      eraOrStyle: spec.eraOrStyle,
      detailedIntro: spec.detailedIntro,
      practiceTips: spec.practiceTips,
    });

    metaEn[spec.id] = {
      detailedIntroEn: spec.detailedIntroEn,
      practiceTipsEn: spec.practiceTipsEn,
    };
  }

  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'popRockCatalog.ts'),
    formatCatalogFile(
      'DRUM_POP_ROCK_CATALOG',
      entriesByCategory.pop,
      'Drum accompaniment charts for 15 classic Pop & Rock songs paired with synced piano backing.',
    ),
  );
  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'ostCatalog.ts'),
    formatCatalogFile(
      'DRUM_OST_CATALOG',
      entriesByCategory.ost,
      'Drum accompaniment charts for 10 iconic Film, Anime & Game OST tracks paired with synced piano backing.',
    ),
  );
  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'classicalCatalog.ts'),
    formatCatalogFile(
      'DRUM_CLASSICAL_CATALOG',
      entriesByCategory.classical,
      'Drum accompaniment charts for 8 Classical crossover works paired with synced piano backing.',
    ),
  );
  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'modernGrooveCatalog.ts'),
    formatCatalogFile(
      'DRUM_MODERN_CATALOG',
      entriesByCategory.modern,
      '8 authentic standalone modern drum grooves spanning Jazz, Funk, Bossa Nova, Blues, Reggae & Afro-Cuban styles.',
    ),
  );
  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'etudeCatalog.ts'),
    formatCatalogFile(
      'DRUM_ETUDE_CATALOG',
      entriesByCategory.etude,
      '6 focused standalone rudiment, linear coordination, ghost-note, and fill technique studies.',
    ),
  );
  writeFileSync(
    path.join(DRUM_CATALOG_DIR, 'beginnerCatalog.ts'),
    formatCatalogFile(
      'DRUM_BEGINNER_CATALOG',
      entriesByCategory.beginner,
      '6 approachable standalone beginner drum grooves covering fundamental beats, waltzes, fills & 16th hi-hats.',
    ),
  );

  const metaEnText = `export interface DrumSongMetaEn {
  detailedIntroEn: string;
  practiceTipsEn: string[];
}

export const DRUM_META_EN: Record<string, DrumSongMetaEn> = ${JSON.stringify(metaEn, null, 2)};
`;
  writeFileSync(DRUM_META_EN_FILE, metaEnText);

  const totalSongs = Object.values(entriesByCategory).reduce((s, a) => s + a.length, 0);
  console.log(`Generated ${totalSongs} drum scores (${totalNotes} total hits):`);
  for (const [cat, list] of Object.entries(entriesByCategory)) {
    console.log(`  - ${cat}: ${list.length} songs`);
  }
}

main();
