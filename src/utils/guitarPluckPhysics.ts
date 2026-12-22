import type { GuitarNotePlan } from '../types/guitar';

export interface GuitarPluckPhysics {
  /**
   * Normalized plucking point along the string sounding region `[0..1]`:
   * lower values sit over the soundhole / fingerboard (*sul tasto*, warm/soft),
   * higher values move toward the saddle / bridge (*sul ponticello*, bright/strong).
   */
  pluckPositionNorm: number;
  /** Natural acoustic ring decay time constant in seconds (longer on wound bass and open strings). */
  decayTimeSec: number;
  /** Flat low-pass cutoff frequency in Hz coupled to velocity, string gauge, fret, and pluck point. */
  brightnessHz: number;
  /** Normalized initial excitation amplitude `[0..1]`. */
  initialAmplitude: number;
  /** Hardware-clock roll delay (ms) carried from chord/strum planning. */
  chordRollOffsetMs: number;
  /** Normalized damping rate applied upon note release `[0..1]` (higher damps faster). */
  dampingOnRelease: number;
  /** Smooth pluck transient attack duration in seconds. */
  attackSec: number;
  /** Exponential release decay time constant in seconds derived from `dampingOnRelease`. */
  releaseTauSec: number;
}

/**
 * Base acoustic decay constants (seconds) per open string from low E6 (index 0) to high e1 (index 5).
 * Wound bass strings (E6/A5/D4) hold energy noticeably longer than plain treble strings (G3/B2/e1).
 */
const BASE_STRING_DECAY_SEC: readonly number[] = [4.6, 4.1, 3.55, 2.75, 2.25, 1.85];

/** Base upper harmonic rolloff (Hz) per string before velocity and pluck-position shaping. */
const BASE_STRING_BRIGHTNESS_HZ: readonly number[] = [2150, 2600, 3200, 3900, 4600, 5350];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeVelocity01(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.05, 1);
}

/**
 * Computes coupled acoustic guitar pluck kinematics and timbre parameters shared
 * identically by the Web Audio engine and the 3D fretboard string vibration renderer.
 */
export function computeGuitarPluckPhysics(
  plan: GuitarNotePlan,
  bpm = 120,
  tempoScale = 1,
): GuitarPluckPhysics {
  const safeBpm = clamp(bpm, 24, 320);
  const safeTempoScale = clamp(tempoScale, 0.25, 2.0);
  const effectiveBpm = clamp(safeBpm * safeTempoScale, 20, 360);
  const secPerBeat = 60 / effectiveBpm;
  const durBeats = clamp(plan.durationBeats, 0.02, 64);
  const noteDurationSec = Math.max(0.035, durBeats * secPerBeat);

  const vel = normalizeVelocity01(plan.velocity);
  const sIdx = clamp(Math.round(plan.stringIndex), 0, 5);
  const fret = clamp(Math.round(plan.fret), 0, 24);
  const { technique, rightHandFinger } = plan;

  // 1. Plucking position: strong strokes move toward the bridge (sul ponticello), soft toward soundhole (sul tasto).
  let positionBias = 0;
  if (technique === 'rest-stroke') positionBias += 0.06;
  else if (technique === 'strum') positionBias += 0.04;
  else if (technique === 'tremolo') positionBias += 0.03;
  else if (technique === 'harmonic') positionBias += 0.14;
  else if (technique === 'arpeggio') positionBias -= 0.05;
  else if (technique === 'hammer-on' || technique === 'pull-off') positionBias -= 0.12;
  if (rightHandFinger === 'p') positionBias -= 0.06;

  const pluckPositionNorm = clamp(0.18 + 0.64 * vel + positionBias, 0.1, 0.92);

  // 2. Decay time: wound bass & open strings sustain longer; higher frets & plain trebles decay faster.
  const openBonus = fret === 0 ? 1.12 : 1.0;
  const fretShortening = 1 / (1 + fret * 0.055);
  let techDecayMult = 1.0;
  switch (technique) {
    case 'rest-stroke':
      techDecayMult = 1.08;
      break;
    case 'arpeggio':
    case 'strum':
      techDecayMult = 1.06;
      break;
    case 'harmonic':
      techDecayMult = 0.88;
      break;
    case 'tremolo':
      techDecayMult = 0.72;
      break;
    case 'hammer-on':
    case 'pull-off':
    case 'slide':
      techDecayMult = 0.8;
      break;
    default:
      techDecayMult = 1.0;
      break;
  }
  const velDecayLift = 0.9 + 0.22 * vel;
  const decayTimeSec = clamp(
    BASE_STRING_DECAY_SEC[sIdx] * openBonus * fretShortening * techDecayMult * velDecayLift,
    0.45,
    5.8,
  );

  // 3. Timbre brightness (flat low-pass cutoff Hz; zero synthetic body resonance peaking).
  const baseHz = BASE_STRING_BRIGHTNESS_HZ[sIdx];
  const velBrightMult = 0.56 + 0.78 * Math.pow(vel, 0.85);
  const posBrightMult = 0.8 + 0.44 * pluckPositionNorm;
  const fretWarmth = 1 - Math.min(0.24, fret * 0.011);
  let techBrightMult = 1.0;
  if (technique === 'rest-stroke') techBrightMult = 1.1;
  else if (technique === 'strum') techBrightMult = 1.06;
  else if (technique === 'harmonic') techBrightMult = 1.18;
  else if (technique === 'hammer-on' || technique === 'pull-off' || technique === 'slide') {
    techBrightMult = 0.78;
  }
  if (rightHandFinger === 'p') techBrightMult *= 0.88;
  const brightnessHz = clamp(
    baseHz * velBrightMult * posBrightMult * fretWarmth * techBrightMult,
    1050,
    9200,
  );

  // 4. Initial excitation amplitude shared by audio gain and lateral string displacement.
  let techAmpMult = 1.0;
  if (technique === 'rest-stroke') techAmpMult = 1.08;
  else if (technique === 'strum') techAmpMult = 1.02;
  else if (technique === 'hammer-on' || technique === 'pull-off') techAmpMult = 0.74;
  else if (technique === 'slide') techAmpMult = 0.78;
  else if (technique === 'harmonic') techAmpMult = 0.84;
  else if (technique === 'tremolo') techAmpMult = 0.88;

  const initialAmplitude = clamp((0.18 + 0.82 * Math.pow(vel, 0.92)) * techAmpMult, 0.1, 1.0);

  // 5. Chord roll offset preserved from fingering/strumming planner.
  const chordRollOffsetMs = clamp(plan.chordRollOffsetMs ?? 0, 0, 80);

  // 6. Release damping: short/articulated notes damp cleanly; arpeggios/strums/open bass let-ring gently.
  const shortNoteBias = noteDurationSec < 0.22 ? 0.26 : noteDurationSec < 0.45 ? 0.1 : -0.06;
  const stringLetRingBias = sIdx <= 2 ? -0.12 : sIdx >= 4 ? 0.08 : 0;
  const openLetRingBias = fret === 0 ? -0.08 : 0;
  let baseDamping = 0.56;
  if (technique === 'arpeggio' || technique === 'strum' || technique === 'harmonic') {
    baseDamping = 0.34;
  } else if (technique === 'tremolo') {
    baseDamping = 0.68;
  } else if (technique === 'rest-stroke') {
    baseDamping = 0.62;
  }
  const dampingOnRelease = clamp(
    baseDamping + shortNoteBias + stringLetRingBias + openLetRingBias,
    0.14,
    0.96,
  );

  // Attack time keeps crisp fingernail/flesh onset while eliminating click artifacts.
  const attackSec =
    technique === 'hammer-on' || technique === 'pull-off' || technique === 'slide'
      ? 0.0085
      : technique === 'harmonic'
        ? 0.0065
        : rightHandFinger === 'p'
          ? 0.0048
          : 0.0032;

  // Map dampingOnRelease [0.14..0.96] -> smooth exponential release tau [0.36s..0.032s].
  const releaseTauSec = clamp(0.032 + Math.pow(1 - dampingOnRelease, 1.45) * 0.38, 0.03, 0.42);

  return {
    pluckPositionNorm,
    decayTimeSec,
    brightnessHz,
    initialAmplitude,
    chordRollOffsetMs,
    dampingOnRelease,
    attackSec,
    releaseTauSec,
  };
}

/**
 * Evaluates the normalized plucked-string amplitude envelope `[0..1]` at `elapsedSec`
 * after note onset. Shared by both Web Audio voice shaping and 3D lateral string vibration.
 */
export function samplePluckEnvelope(
  elapsedSec: number,
  durationSec: number,
  physics: GuitarPluckPhysics,
  released = false,
  elapsedSinceReleaseSec = 0,
): number {
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0) return 0;

  const attackSec = Math.max(0.001, physics.attackSec || 0.0035);
  let attackEnv = 1.0;
  if (elapsedSec < attackSec) {
    attackEnv = Math.sin((elapsedSec / attackSec) * Math.PI * 0.5);
  }

  const tailTau = Math.max(0.2, physics.decayTimeSec || 2.4);
  const fastTau = Math.max(0.055, tailTau * 0.22);
  const tAfterAttack = Math.max(0, elapsedSec - attackSec);
  const fastWeight = 0.24;
  let decayEnv =
    (1 - fastWeight) * Math.exp(-tAfterAttack / tailTau) +
    fastWeight * Math.exp(-tAfterAttack / fastTau);

  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : tailTau;
  // Gentle post-notation natural attenuation if un-released well past written duration.
  if (!released && elapsedSec > safeDur + 0.02) {
    const extraSec = elapsedSec - (safeDur + 0.02);
    const letRingRate = 0.35 + physics.dampingOnRelease * 0.65;
    decayEnv *= Math.exp((-extraSec * letRingRate) / Math.max(0.55, tailTau * 0.85));
  }

  if (released) {
    const relSec = Math.max(
      0,
      Number.isFinite(elapsedSinceReleaseSec) && elapsedSinceReleaseSec > 0
        ? elapsedSinceReleaseSec
        : Math.max(0, elapsedSec - safeDur),
    );
    const relTau = Math.max(0.025, physics.releaseTauSec || 0.14);
    decayEnv *= Math.exp(-relSec / relTau);
  }

  const value = attackEnv * decayEnv;
  if (value <= 1e-4) return 0;
  return value >= 1 ? 1 : value;
}
