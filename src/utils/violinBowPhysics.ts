import type {
  BowDirection,
  ViolinArticulation,
  ViolinStringIndex,
} from '../types/violin';

/**
 * Complete 15-note real recorded solo violin multi-sample set spanning G3..C7
 * spaced by minor/major thirds (maximum pitch shift <= +-2 semitones).
 */
export const VIOLIN_SAMPLE_NOTES = [
  'G3',
  'A3',
  'C4',
  'E4',
  'G4',
  'A4',
  'C5',
  'E5',
  'G5',
  'A5',
  'C6',
  'E6',
  'G6',
  'A6',
  'C7',
] as const;

export type ViolinSampleNoteName = (typeof VIOLIN_SAMPLE_NOTES)[number];

/**
 * 11 real recorded stereo solo violin spiccato samples (G3..C6) for crisp
 * bounced/detached strokes and subtle bow-bite transient layering on marcato.
 */
export const VIOLIN_SPICCATO_NOTES = [
  'G3',
  'A3',
  'C4',
  'E4',
  'G4',
  'A4',
  'C5',
  'E5',
  'G5',
  'A5',
  'C6',
] as const;

export type ViolinSpiccatoNoteName = (typeof VIOLIN_SPICCATO_NOTES)[number];

/**
 * 12 real recorded stereo solo violin pizzicato samples (G3..A6) for natural
 * plucked-string body resonance and room decay.
 */
export const VIOLIN_PIZZICATO_NOTES = [
  'G3',
  'A3',
  'C4',
  'E4',
  'G4',
  'A4',
  'C5',
  'E5',
  'G5',
  'A5',
  'E6',
  'A6',
] as const;

export type ViolinPizzicatoNoteName = (typeof VIOLIN_PIZZICATO_NOTES)[number];

/** Maximum usable hair fraction on a single bow stroke (frog/tip safety margins reserved). */
export const MAX_USABLE_BOW_FRACTION = 0.88;

/** Reference medium-healthy bow speed in bow-lengths per second. */
export const REFERENCE_BOW_SPEED = 0.82;

export interface ViolinBowPhysics {
  /** Fraction of total usable bow hair drawn on this stroke `[0.12..0.88]`. */
  strokeFraction: number;
  /** Physical bow speed in bow-lengths per second (`strokeFraction / durationSec`). */
  bowSpeed: number;
  /** Helmholtz string-velocity amplitude multiplier coupled to bow speed `[0.48..1.14]`. */
  speedLoudnessFactor: number;
  /** Harmonic brightness multiplier coupled to bow speed & hair friction `[0.52..1.15]`. */
  speedBrightnessFactor: number;
  /** Bridge distance offset in 3D world units (`+` sul ponticello toward bridge, `-` sul tasto). */
  contactZOffset: number;
  /** Relative bow arm weight at stroke start (`u = 0`). */
  startWeight: number;
  /** Relative bow arm weight through the middle of the stroke (`u ~ 0.45`). */
  midWeight: number;
  /** Relative bow arm weight approaching stroke end (`u = 1`). */
  endWeight: number;
  /** Ratio `endWeight / startWeight` (< 1 for down-bow frog->tip taper, > 1 for up-bow swell). */
  taperRatio: number;
  /** True when a sustained loud note stretches a single bow near its physical capacity. */
  needsRebowHint: boolean;
}

export interface ComputeViolinBowPhysicsParams {
  durationSec: number;
  velocity: number;
  articulation: ViolinArticulation;
  bowDirection: BowDirection;
  stringIndex?: ViolinStringIndex;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeVelocity01(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.74;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.05, 1);
}

/**
 * Computes coupled Helmholtz bowed-string kinematics and dynamics for a violin note,
 * shared identically between the Web Audio engine and the 3D Pernambuco bow renderer.
 */
export function computeViolinBowPhysics(
  params: ComputeViolinBowPhysicsParams,
): ViolinBowPhysics {
  const dur = clamp(
    Number.isFinite(params.durationSec) && params.durationSec > 0
      ? params.durationSec
      : 0.45,
    0.08,
    6.0,
  );
  const vel = normalizeVelocity01(params.velocity);
  const { articulation, bowDirection, stringIndex } = params;

  // 1. Usable bow hair fraction drawn on a single stroke (never exceeds MAX_USABLE_BOW_FRACTION = 0.88)
  let artSpanMult = 1.0;
  switch (articulation) {
    case 'legato':
      artSpanMult = 1.06;
      break;
    case 'detache':
      artSpanMult = 1.0;
      break;
    case 'marcato':
      artSpanMult = 1.08;
      break;
    case 'staccato':
      artSpanMult = 0.62;
      break;
    case 'spiccato':
      artSpanMult = 0.52;
      break;
    case 'tremolo':
      artSpanMult = 0.34;
      break;
    case 'pizzicato':
      artSpanMult = 0.2;
      break;
  }

  const timeDemand = 0.17 + 0.73 * (1 - Math.exp(-dur / 0.92));
  const dynamicDemand = 0.64 + 0.44 * vel;
  const rawSpan = timeDemand * dynamicDemand * artSpanMult;
  // Smooth knee saturation below 0.88 so long notes approach full bow organically
  const saturatedSpan =
    rawSpan <= 0.72
      ? rawSpan
      : 0.72 + (MAX_USABLE_BOW_FRACTION - 0.72) * (1 - Math.exp(-(rawSpan - 0.72) / 0.18));
  const strokeFraction =
    articulation === 'pizzicato'
      ? 0.12
      : clamp(saturatedSpan, 0.14, MAX_USABLE_BOW_FRACTION);

  // 2. Physical bow speed (bow-lengths / sec) & Helmholtz amplitude/brightness coupling
  const bowSpeed = strokeFraction / dur;
  const speedRatio = clamp(bowSpeed / REFERENCE_BOW_SPEED, 0.1, 2.6);

  // A slow conserved bow across a 2.5–4.5s note moves far slower than vRef,
  // exciting smaller Helmholtz string displacement and fewer high overtones.
  const rawLoudness = Math.pow(speedRatio, 0.48);
  const speedLoudnessFactor =
    rawLoudness <= 1.0
      ? clamp(rawLoudness, 0.48, 1.0)
      : clamp(1.0 + 0.14 * Math.tanh((rawLoudness - 1.0) * 2.1), 1.0, 1.14);

  const rawBrightness = Math.pow(speedRatio, 0.42);
  const speedBrightnessFactor =
    rawBrightness <= 1.0
      ? clamp(rawBrightness, 0.52, 1.0)
      : clamp(1.0 + 0.15 * Math.tanh((rawBrightness - 1.0) * 2.0), 1.0, 1.15);

  // 3. Frog-to-tip (down-bow) vs Tip-to-frog (up-bow) natural arm-weight distribution
  const longStrokeFactor = clamp((strokeFraction - 0.28) / 0.58, 0, 1);
  let startWeight: number;
  let midWeight: number;
  let endWeight: number;

  if (bowDirection === 'down') {
    // Frog -> tip: heavier arm leverage near frog/middle, natural taper toward the light bow tip
    startWeight = articulation === 'marcato' ? 1.05 : 0.96;
    midWeight = 1.0;
    endWeight = clamp(0.82 - 0.23 * longStrokeFactor, 0.58, 0.84);
  } else {
    // Tip -> frog: lighter entry near tip, expressive swell through middle, controlled cushion before frog
    startWeight = clamp(0.76 - 0.08 * longStrokeFactor, 0.68, 0.76);
    midWeight = 0.98;
    endWeight = clamp(0.83 + 0.05 * longStrokeFactor, 0.82, 0.88);
  }

  const taperRatio = endWeight / Math.max(0.01, startWeight);

  // 4. Sounding point (contactZOffset: +Z closer to bridge sul ponticello, -Z toward fingerboard sul tasto)
  const ponticelloDrive =
    0.58 * (vel - 0.54) + 0.42 * clamp((speedRatio - 0.86) * 0.65, -0.45, 0.55);
  const stringGaugeBias = ((stringIndex ?? 2) - 1.5) * 0.012;
  const contactZOffset = clamp(ponticelloDrive * 0.22 + stringGaugeBias, -0.13, 0.12);

  const needsRebowHint = dur > 3.1 && vel > 0.72;

  return {
    strokeFraction,
    bowSpeed,
    speedLoudnessFactor,
    speedBrightnessFactor,
    contactZOffset,
    startWeight,
    midWeight,
    endWeight,
    taperRatio,
    needsRebowHint,
  };
}

/**
 * Evaluates the smooth physical bow-arm weight contour at normalized stroke progress `u` (`[0..1]`).
 */
export function sampleBowWeightProfile(
  progress01: number,
  physics: ViolinBowPhysics,
): number {
  const u = clamp(progress01, 0, 1);
  const pivot = 0.44;
  if (u <= pivot) {
    const t = u / pivot;
    const smooth = t * t * (3 - 2 * t);
    return physics.startWeight + (physics.midWeight - physics.startWeight) * smooth;
  }
  const t = (u - pivot) / (1 - pivot);
  const smooth = t * t * (3 - 2 * t);
  return physics.midWeight + (physics.endWeight - physics.midWeight) * smooth;
}

/**
 * Builds a smooth physical Web Audio gain automation curve (`Float32Array`) over `[0..durationSec]`
 * incorporating Helmholtz bow-speed loudness scaling, articulation catch, frog<->tip bow-weight
 * contour, and a subtle bow-turn release breath so sustained notes never plateau like a flat organ.
 */
export function buildBowGainCurve(
  peakAmp: number,
  durationSec: number,
  physics: ViolinBowPhysics,
  articulation: ViolinArticulation,
  points = 48,
  isSampleBacked = false,
): Float32Array {
  const len = Math.max(8, Math.floor(points));
  const curve = new Float32Array(len);
  const safeDur = clamp(
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0.45,
    0.04,
    12.0,
  );
  const baseAmp = Math.max(0.0001, peakAmp * physics.speedLoudnessFactor);

  if (articulation === 'pizzicato') {
    const attackSec = Math.min(0.004, safeDur * 0.15);
    const decayTau = clamp(safeDur * 0.46, 0.08, 0.24);
    for (let i = 0; i < len; i++) {
      const t = (i / (len - 1)) * safeDur;
      const att = t < attackSec ? Math.max(0.02, t / Math.max(1e-4, attackSec)) : 1;
      const dec = Math.exp(-Math.max(0, t - attackSec) / decayTau);
      const tail = Math.min(1, (safeDur - t) / 0.04);
      curve[i] = peakAmp * 1.08 * att * dec * tail;
    }
    return curve;
  }

  if (articulation === 'spiccato' || articulation === 'staccato') {
    const isSpiccato = articulation === 'spiccato';
    const attackSec = Math.min(isSpiccato ? 0.006 : 0.009, safeDur * 0.18);
    const gateDur = isSpiccato
      ? Math.min(safeDur * 0.62, 0.14)
      : Math.min(safeDur * 0.68, 0.18);
    for (let i = 0; i < len; i++) {
      const t = (i / (len - 1)) * safeDur;
      if (t <= attackSec) {
        const a = t / Math.max(1e-4, attackSec);
        curve[i] = Math.max(0.0001, baseAmp * 1.06 * a);
      } else {
        const decayProgress = (t - attackSec) / Math.max(0.025, gateDur);
        const env = Math.exp(-decayProgress * (isSpiccato ? 2.6 : 2.1));
        // 跳弓和断奏的长弓替代音，在音源停止前平滑收至零。
        const tail = Math.min(1, (safeDur - t) / Math.min(0.04, safeDur * 0.35));
        curve[i] = baseAmp * 1.06 * env * tail * tail * (3 - 2 * tail);
      }
    }
    return curve;
  }

  const attackSec = isSampleBacked
    ? articulation === 'legato'
      ? Math.min(0.021, safeDur * 0.16)
      : articulation === 'marcato'
        ? Math.min(0.009, safeDur * 0.1)
        : Math.min(0.014, safeDur * 0.12)
    : articulation === 'legato'
      ? Math.min(0.068, safeDur * 0.24)
      : articulation === 'marcato'
        ? Math.min(0.012, safeDur * 0.14)
        : Math.min(0.026, safeDur * 0.18);
  const releaseBreathSec = Math.min(
    articulation === 'legato' ? 0.065 : 0.052,
    safeDur * 0.18,
  );

  for (let i = 0; i < len; i++) {
    const norm = i / (len - 1);
    const t = norm * safeDur;

    // 1. Bow catch attack
    let attackEnv = 1.0;
    if (t < attackSec) {
      const a = t / Math.max(1e-4, attackSec);
      attackEnv = Math.sin(a * Math.PI * 0.5);
    }

    // 2. Marcato initial rosin accent bite decaying smoothly into sustained bow draw
    let accentMult = 1.0;
    if (articulation === 'marcato' && t >= attackSec) {
      accentMult = isSampleBacked
        ? 0.89 + 0.21 * Math.exp(-(t - attackSec) / 0.075)
        : 0.84 + 0.34 * Math.exp(-(t - attackSec) / 0.075);
    } else if (articulation === 'marcato') {
      accentMult = isSampleBacked ? 1.10 : 1.18;
    }

    // 3. Continuous frog<->tip physical weight & organic mid-bow phrasing breath
    const weight = sampleBowWeightProfile(norm, physics);
    const expressiveArch = 1.0 + 0.045 * Math.sin(norm * Math.PI);

    // 4. Gentle bow-turn deceleration cushion at stroke tail (keeps release non-zero until noteOff)
    let tailTurnEnv = 1.0;
    const remainSec = safeDur - t;
    if (remainSec < releaseBreathSec && releaseBreathSec > 1e-4) {
      const r = remainSec / releaseBreathSec;
      // 连弓时保持弦振，分弓换向时让弓压多退一点。
      const breath = articulation === 'legato' ? 0.09 : articulation === 'marcato' ? 0.23 : 0.19;
      tailTurnEnv = 1 - breath * (1 - r * r * (3 - 2 * r));
    }

    curve[i] = Math.max(
      0.0001,
      baseAmp * attackEnv * accentMult * weight * expressiveArch * tailTurnEnv,
    );
  }

  return curve;
}

export interface BowStrokeLike {
  bowStrokeId: number;
  bowStrokeStartBeat: number;
  bowStrokeEndBeat: number;
  bowDirection: BowDirection;
  bowStrokeType?: 'normal' | 'slur' | 'hooked' | 'retake';
  bowRetakeBefore?: boolean;
  articulation: ViolinArticulation;
  velocity: number;
  stringIndex: ViolinStringIndex;
}

/**
 * Selects the single active bow stroke driving the bow at `currentBeat`.
 *
 * When a long sustained voice overlaps newer re-articulating strokes on another
 * string (e.g. pedal/drone double-stops or Bach fugues), pinning to `activePlans[0]`
 * stalls the bow on the old stroke. Instead, select the latest chronological stroke
 * whose `[bowStrokeStartBeat, bowStrokeEndBeat]` window covers `currentBeat`,
 * falling back to `allPlans` when a sustaining voice outlasts the newer stroke's own
 * note duration so the bow keeps traveling smoothly without jumping backward.
 */
export function selectActiveBowStroke<T extends BowStrokeLike>(
  currentBeat: number,
  activePlans: readonly T[],
  allPlans?: readonly T[],
): T | null {
  if (activePlans.length === 0) return null;

  let exactBest: T | null = null;
  let approxBest: T | null = null;
  let latestFallback: T = activePlans[0];

  for (let i = 0; i < activePlans.length; i++) {
    const p = activePlans[i];
    if (
      p.bowStrokeId > latestFallback.bowStrokeId ||
      (p.bowStrokeId === latestFallback.bowStrokeId &&
        p.bowStrokeStartBeat > latestFallback.bowStrokeStartBeat)
    ) {
      latestFallback = p;
    }
    if (
      p.bowStrokeStartBeat <= currentBeat + 1e-4 &&
      p.bowStrokeEndBeat >= currentBeat - 1e-4
    ) {
      if (!exactBest || p.bowStrokeId >= exactBest.bowStrokeId) {
        exactBest = p;
      }
    } else if (
      p.bowStrokeStartBeat <= currentBeat + 0.025 &&
      p.bowStrokeEndBeat >= currentBeat - 0.025
    ) {
      if (!approxBest || p.bowStrokeId >= approxBest.bowStrokeId) {
        approxBest = p;
      }
    }
  }

  if (exactBest) return exactBest;

  // If no currently sounding note's own stroke covers currentBeat (because an older
  // sustained pedal is still ringing after a shorter overlapping stroke ended),
  // locate the covering stroke in allPlans via binary search.
  if (allPlans && allPlans.length > 0) {
    let lo = 0;
    let hi = allPlans.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (allPlans[mid].bowStrokeStartBeat <= currentBeat + 0.025) lo = mid + 1;
      else hi = mid;
    }
    let approxFromAll: T | null = null;
    for (let i = lo - 1; i >= 0; i--) {
      const p = allPlans[i];
      if (p.bowStrokeEndBeat >= currentBeat - 1e-4 && p.bowStrokeStartBeat <= currentBeat + 1e-4) {
        return p;
      }
      if (p.bowStrokeEndBeat >= currentBeat - 0.025 && p.bowStrokeStartBeat <= currentBeat + 0.025) {
        if (!approxFromAll || p.bowStrokeId > approxFromAll.bowStrokeId) {
          approxFromAll = p;
        }
      }
      if (i < lo - 24 && p.bowStrokeEndBeat < currentBeat - 1) break;
    }
    if (approxFromAll) return approxFromAll;
  }

  return approxBest ?? latestFallback;
}

export interface BowKinematicState {
  currentU: number;
  currentLiftY: number;
  strokeId: number;
  strokeStartU: number;
  strokeEndU: number;
  lastBowDir: BowDirection;
  lastBeat: number;
  inRetake: boolean;
  retakeReleaseU: number;
  retakeLandingU: number;
  retakeSourceStrokeId: number;
}

export function createInitialBowKinematicState(): BowKinematicState {
  return {
    currentU: 0.16,
    currentLiftY: 0.09,
    strokeId: -1,
    strokeStartU: 0.14,
    strokeEndU: 0.86,
    lastBowDir: 'down',
    lastBeat: -1,
    inRetake: false,
    retakeReleaseU: 0.86,
    retakeLandingU: 0.14,
    retakeSourceStrokeId: -1,
  };
}

export interface StepBowKinematicsInput {
  dt: number;
  currentBeat: number;
  effectiveBpm: number;
  isPlaying: boolean;
  primaryStroke: BowStrokeLike | null;
  nextStroke: BowStrokeLike | null;
  prevStrokeEndBeat: number | null;
  strokeSubNoteBoundaries?: readonly number[]; // sorted startBeats inside hooked stroke
}

export interface StepBowKinematicsOutput {
  targetU: number;
  targetLiftY: number;
  u: number;
  liftY: number;
  bowDirection: BowDirection;
  physics: ViolinBowPhysics | null;
  inRetakeArc: boolean;
  strokeProgress: number;
  suppressFriction: boolean;
}

/**
 * Pure, deterministic kinematic stepper for the 3D violin bow.
 *
 * Guarantees:
 * - Stroke bounds `[strokeStartU -> strokeEndU]` are keyed strictly off `bowStrokeId`
 *   so slurred and hooked strokes travel continuously with ZERO backward jump.
 * - Normal alternating strokes start seamlessly from `currentU` without on-string snap.
 * - Consecutive same-direction retakes (`bowRetakeBefore === true`) execute an airborne
 *   parabolic circular arc (`liftY` up to `0.21`) during the gap or a brief release tail
 *   (100-160 ms) at the end of the preceding stroke.
 * - Hard invariant: while hair is on string (`liftY < 0.03`), `u` never moves opposite `bowDirection`.
 */
export function stepBowKinematics(
  state: BowKinematicState,
  input: StepBowKinematicsInput,
): StepBowKinematicsOutput {
  const safeBpm = Math.max(20, input.effectiveBpm || 100);
  const secPerBeat = 60 / safeBpm;
  const dt = clamp(input.dt, 0.001, 0.05);
  const { currentBeat, isPlaying, primaryStroke, nextStroke, prevStrokeEndBeat } = input;

  const beatJump = state.lastBeat >= 0 ? currentBeat - state.lastBeat : 0;
  const didSeek = state.lastBeat >= 0 && (beatJump < -0.15 || beatJump > 1.5);
  state.lastBeat = currentBeat;

  if (didSeek) {
    state.strokeId = -1;
    state.inRetake = false;
    state.retakeSourceStrokeId = -1;
  }

  const getRetakeLandingU = (nextDir: BowDirection, span: number): number => {
    if (nextDir === 'down') {
      return clamp(Math.min(0.16, 0.94 - span), 0.06, 0.24);
    }
    return clamp(Math.max(0.84, 0.06 + span), 0.76, 0.94);
  };

  // Case 1: Between strokes (rest gap)
  if (!primaryStroke) {
    let targetU = state.currentU;
    let targetLiftY = isPlaying ? 0.08 : 0.12;
    let inRetakeArc = false;
    let nextPhysics: ViolinBowPhysics | null = null;

    if (isPlaying && nextStroke && nextStroke.bowRetakeBefore && prevStrokeEndBeat !== null) {
      const gapStart = prevStrokeEndBeat;
      const gapEnd = nextStroke.bowStrokeStartBeat;
      const gapBeats = gapEnd - gapStart;
      if (gapBeats > 0.01 && currentBeat >= gapStart - 0.02 && currentBeat <= gapEnd + 0.02) {
        const nextDurSec =
          Math.max(0.05, nextStroke.bowStrokeEndBeat - nextStroke.bowStrokeStartBeat) * secPerBeat;
        nextPhysics = computeViolinBowPhysics({
          durationSec: nextDurSec,
          velocity: nextStroke.velocity,
          articulation: nextStroke.articulation,
          bowDirection: nextStroke.bowDirection,
          stringIndex: nextStroke.stringIndex,
        });
        if (!state.inRetake || state.retakeSourceStrokeId !== nextStroke.bowStrokeId) {
          state.inRetake = true;
          state.retakeSourceStrokeId = nextStroke.bowStrokeId;
          state.retakeReleaseU = state.currentU;
          state.retakeLandingU = getRetakeLandingU(
            nextStroke.bowDirection,
            nextPhysics.strokeFraction,
          );
        }
        const t = clamp((currentBeat - gapStart) / gapBeats, 0, 1);
        targetLiftY = 0.032 + Math.sin(t * Math.PI) * 0.185;
        // Hold u until bow clears string (>= 0.035), sweep while airborne [0.12..0.88], settle at landing
        const sweepT = clamp((t - 0.12) / 0.76, 0, 1);
        const smoothT = sweepT * sweepT * (3 - 2 * sweepT);
        targetU = state.retakeReleaseU + (state.retakeLandingU - state.retakeReleaseU) * smoothT;
        inRetakeArc = true;
      }
    }

    const liftRate = 1 - Math.exp(-dt / (inRetakeArc ? 0.016 : 0.065));
    state.currentLiftY += (targetLiftY - state.currentLiftY) * liftRate;

    if (inRetakeArc) {
      // Only move u opposite bowDirection while clearly airborne
      if (state.currentLiftY >= 0.032) {
        const uRate = 1 - Math.exp(-dt / 0.024);
        state.currentU += (targetU - state.currentU) * uRate;
      }
    } else {
      const uRate = 1 - Math.exp(-dt / 0.12);
      state.currentU += (targetU - state.currentU) * uRate;
    }

    return {
      targetU,
      targetLiftY,
      u: state.currentU,
      liftY: state.currentLiftY,
      bowDirection: nextStroke?.bowDirection ?? state.lastBowDir,
      physics: nextPhysics,
      inRetakeArc,
      strokeProgress: 0,
      suppressFriction: true,
    };
  }

  // Case 2: Inside an active bow stroke
  const bowDir = primaryStroke.bowDirection;
  const strokeBeats = Math.max(0.05, primaryStroke.bowStrokeEndBeat - primaryStroke.bowStrokeStartBeat);
  const strokeDurSec = strokeBeats * secPerBeat;
  const physics = computeViolinBowPhysics({
    durationSec: strokeDurSec,
    velocity: primaryStroke.velocity,
    articulation: primaryStroke.articulation,
    bowDirection: bowDir,
    stringIndex: primaryStroke.stringIndex,
  });

  // Check if a tight-gap retake follows this stroke and requires a release tail lift-off
  const gapToNextBeats = nextStroke
    ? nextStroke.bowStrokeStartBeat - primaryStroke.bowStrokeEndBeat
    : Number.POSITIVE_INFINITY;
  const gapToNextSec = gapToNextBeats * secPerBeat;
  const needsTailRetake = Boolean(
    isPlaying &&
      nextStroke &&
      nextStroke.bowRetakeBefore &&
      nextStroke.bowStrokeId !== primaryStroke.bowStrokeId &&
      gapToNextSec < 0.14 &&
      strokeDurSec >= 0.14,
  );
  const releaseTailSec = needsTailRetake ? clamp(strokeDurSec * 0.28, 0.1, 0.16) : 0;
  const releaseTailBeats = releaseTailSec / secPerBeat;
  const tailStartBeat = primaryStroke.bowStrokeEndBeat - releaseTailBeats;

  // Initialize stroke bounds strictly when bowStrokeId changes
  if (primaryStroke.bowStrokeId !== state.strokeId) {
    const wasSeekOrFirst = state.strokeId < 0 || didSeek;
    const strokeSpan = physics.strokeFraction;
    const sameDirAsPrev = !wasSeekOrFirst && state.lastBowDir === bowDir;
    const trappedSameDir =
      sameDirAsPrev &&
      ((bowDir === 'down' && state.currentU > 0.68) ||
        (bowDir === 'up' && state.currentU < 0.32));
    const landedFromRetake =
      Boolean(primaryStroke.bowRetakeBefore) ||
      (state.inRetake && state.retakeSourceStrokeId === primaryStroke.bowStrokeId) ||
      trappedSameDir;

    state.strokeId = primaryStroke.bowStrokeId;
    state.lastBowDir = bowDir;

    if (wasSeekOrFirst) {
      if (bowDir === 'down') {
        state.strokeStartU = clamp(Math.min(0.16, 0.94 - strokeSpan), 0.06, 0.44);
        state.strokeEndU = clamp(state.strokeStartU + strokeSpan, 0.14, 0.94);
      } else {
        state.strokeStartU = clamp(Math.max(0.84, 0.06 + strokeSpan), 0.56, 0.94);
        state.strokeEndU = clamp(state.strokeStartU - strokeSpan, 0.06, 0.86);
      }
      const p0 = clamp((currentBeat - primaryStroke.bowStrokeStartBeat) / strokeBeats, 0, 1);
      state.currentU = state.strokeStartU + (state.strokeEndU - state.strokeStartU) * p0;
      state.currentLiftY = primaryStroke.articulation === 'pizzicato' ? 0.22 : 0.006;
    } else if (landedFromRetake) {
      const landingU = getRetakeLandingU(bowDir, strokeSpan);
      // Guarantee airborne reposition if somehow still near the wrong end
      if (bowDir === 'down') {
        state.strokeStartU = state.currentU <= 0.46 ? state.currentU : landingU;
        if (state.strokeStartU < state.currentU - 0.02) {
          state.currentLiftY = Math.max(state.currentLiftY, 0.05);
          state.currentU = state.strokeStartU;
        }
        state.strokeEndU = clamp(state.strokeStartU + strokeSpan, 0.14, 0.94);
      } else {
        state.strokeStartU = state.currentU >= 0.54 ? state.currentU : landingU;
        if (state.strokeStartU > state.currentU + 0.02) {
          state.currentLiftY = Math.max(state.currentLiftY, 0.05);
          state.currentU = state.strokeStartU;
        }
        state.strokeEndU = clamp(state.strokeStartU - strokeSpan, 0.06, 0.86);
      }
    } else {
      // Normal continuous direction change: start EXACTLY at currentU with ZERO on-string jump.
      // Apply anticipatory bow distribution so asymmetric long-short-long rhythms never pin at tip/frog.
      state.strokeStartU = clamp(state.currentU, 0.06, 0.94);
      let desiredSpan = strokeSpan;
      const maxRecoverySpan = Math.min(
        MAX_USABLE_BOW_FRACTION,
        Math.max(strokeSpan, strokeDurSec * 2.8),
      );
      let downMaxEnd = 0.94;
      let upMinEnd = 0.06;

      if (
        nextStroke &&
        !nextStroke.bowRetakeBefore &&
        nextStroke.bowDirection !== bowDir
      ) {
        const nextDurSec =
          Math.max(0.05, nextStroke.bowStrokeEndBeat - nextStroke.bowStrokeStartBeat) * secPerBeat;
        const nextPhysics = computeViolinBowPhysics({
          durationSec: nextDurSec,
          velocity: nextStroke.velocity,
          articulation: nextStroke.articulation,
          bowDirection: nextStroke.bowDirection,
          stringIndex: nextStroke.stringIndex,
        });
        const nextSpan = nextPhysics.strokeFraction;

        if (bowDir === 'up' && state.strokeStartU > 0.56) {
          const targetEndForNext = clamp(0.92 - nextSpan, 0.08, 0.62);
          const neededSpan = state.strokeStartU - targetEndForNext;
          if (neededSpan > desiredSpan) {
            desiredSpan = Math.min(maxRecoverySpan, neededSpan);
          }
        } else if (bowDir === 'down' && state.strokeStartU < 0.44) {
          const targetEndForNext = clamp(0.08 + nextSpan, 0.38, 0.92);
          const neededSpan = targetEndForNext - state.strokeStartU;
          if (neededSpan > desiredSpan) {
            desiredSpan = Math.min(maxRecoverySpan, neededSpan);
          }
        }

        // Conserve a small cushion when a long stroke precedes a brief return stroke
        if (strokeDurSec >= 0.45 && nextDurSec < 0.24) {
          if (bowDir === 'down' && state.strokeStartU <= 0.56) {
            downMaxEnd = 0.82;
          } else if (bowDir === 'up' && state.strokeStartU >= 0.44) {
            upMinEnd = 0.18;
          }
        }
      } else if (bowDir === 'up' && state.strokeStartU > 0.78) {
        desiredSpan = Math.min(maxRecoverySpan, Math.max(desiredSpan, 0.36));
      } else if (bowDir === 'down' && state.strokeStartU < 0.22) {
        desiredSpan = Math.min(maxRecoverySpan, Math.max(desiredSpan, 0.36));
      }

      if (bowDir === 'down') {
        state.strokeEndU = clamp(
          Math.max(state.strokeStartU + 0.08, state.strokeStartU + desiredSpan),
          0.14,
          downMaxEnd,
        );
      } else {
        state.strokeEndU = clamp(
          Math.min(state.strokeStartU - 0.08, state.strokeStartU - desiredSpan),
          upMinEnd,
          0.86,
        );
      }
    }
    state.inRetake = false;
    state.retakeSourceStrokeId = -1;
  }

  // Handle tight-gap airborne circular retake during final release tail of current stroke
  if (needsTailRetake && nextStroke && currentBeat >= tailStartBeat) {
    const nextDurSec =
      Math.max(0.05, nextStroke.bowStrokeEndBeat - nextStroke.bowStrokeStartBeat) * secPerBeat;
    const nextPhysics = computeViolinBowPhysics({
      durationSec: nextDurSec,
      velocity: nextStroke.velocity,
      articulation: nextStroke.articulation,
      bowDirection: nextStroke.bowDirection,
      stringIndex: nextStroke.stringIndex,
    });
    if (!state.inRetake || state.retakeSourceStrokeId !== nextStroke.bowStrokeId) {
      state.inRetake = true;
      state.retakeSourceStrokeId = nextStroke.bowStrokeId;
      state.retakeReleaseU = state.currentU;
      state.retakeLandingU = getRetakeLandingU(nextStroke.bowDirection, nextPhysics.strokeFraction);
    }
    const tailSpanBeats = Math.max(0.02, nextStroke.bowStrokeStartBeat - tailStartBeat);
    const t = clamp((currentBeat - tailStartBeat) / tailSpanBeats, 0, 1);
    const targetLiftY = 0.036 + Math.sin(t * Math.PI) * 0.175;
    const sweepT = clamp((t - 0.12) / 0.76, 0, 1);
    const smoothT = sweepT * sweepT * (3 - 2 * sweepT);
    const targetU = state.retakeReleaseU + (state.retakeLandingU - state.retakeReleaseU) * smoothT;

    // Lift immediately so hair clears string before any backward sweep
    state.currentLiftY = Math.max(state.currentLiftY, Math.min(0.045, targetLiftY));
    state.currentLiftY += (targetLiftY - state.currentLiftY) * (1 - Math.exp(-dt / 0.015));
    if (state.currentLiftY >= 0.032) {
      state.currentU += (targetU - state.currentU) * (1 - Math.exp(-dt / 0.02));
      if (t > 0.85) {
        // Ensure bow arrives cleanly before next stroke lands
        state.currentU = state.currentU + (state.retakeLandingU - state.currentU) * 0.65;
      }
    }

    return {
      targetU,
      targetLiftY,
      u: state.currentU,
      liftY: state.currentLiftY,
      bowDirection: bowDir,
      physics,
      inRetakeArc: true,
      strokeProgress: clamp((currentBeat - primaryStroke.bowStrokeStartBeat) / strokeBeats, 0, 1),
      suppressFriction: true,
    };
  }

  // Normal, slurred, or hooked forward motion
  const effectiveEndBeat = needsTailRetake ? tailStartBeat : primaryStroke.bowStrokeEndBeat;
  const effectiveSpanBeats = Math.max(0.05, effectiveEndBeat - primaryStroke.bowStrokeStartBeat);
  const progress = clamp((currentBeat - primaryStroke.bowStrokeStartBeat) / effectiveSpanBeats, 0, 1);

  let eased: number;
  if (
    primaryStroke.bowStrokeType === 'hooked' &&
    input.strokeSubNoteBoundaries &&
    input.strokeSubNoteBoundaries.length >= 2
  ) {
    // Strictly monotonic hooked progression: draw smoothly inside each sub-note, crisp pause notch between
    const bounds = input.strokeSubNoteBoundaries;
    const count = bounds.length;
    let segIdx = count - 1;
    for (let i = 0; i < count; i++) {
      if (currentBeat < (bounds[i + 1] ?? effectiveEndBeat)) {
        segIdx = i;
        break;
      }
    }
    const segStart = bounds[segIdx];
    const segEnd = iEnd(bounds, segIdx, effectiveEndBeat);
    const localP = clamp((currentBeat - segStart) / Math.max(0.01, segEnd - segStart), 0, 1);
    const drawP = clamp(localP / 0.82, 0, 1);
    const localEase = drawP * drawP * (3 - 2 * drawP);
    const baseStart = (segStart - primaryStroke.bowStrokeStartBeat) / effectiveSpanBeats;
    const baseEnd = (segEnd - primaryStroke.bowStrokeStartBeat) / effectiveSpanBeats;
    eased = clamp(baseStart + (baseEnd - baseStart) * localEase, 0, 1);
  } else {
    // C1-continuous trapezoidal velocity profile bounded by physical turn time (~45 ms)
    // so multi-second sustained strokes draw smoothly from start to finish with zero stall.
    const easeFrac = clamp(0.045 / Math.max(0.15, effectiveSpanBeats * secPerBeat), 0.008, 0.08);
    const invNorm = 1 / (1 - easeFrac);
    if (progress < easeFrac) {
      const t = progress / easeFrac;
      eased = 0.5 * t * t * easeFrac * invNorm;
    } else if (progress > 1 - easeFrac) {
      const t = (1 - progress) / easeFrac;
      eased = 1 - 0.5 * t * t * easeFrac * invNorm;
    } else {
      eased = (progress - 0.5 * easeFrac) * invNorm;
    }
  }

  let targetU = state.strokeStartU + (state.strokeEndU - state.strokeStartU) * eased;
  const targetLiftY =
    primaryStroke.articulation === 'pizzicato'
      ? 0.22
      : !isPlaying
        ? 0.008
        : primaryStroke.articulation === 'spiccato'
          ? 0.008 + (1 - Math.sin(progress * Math.PI)) * 0.09
          : 0.006;

  // Immediate stillness on pause (while still repositioning cleanly on timeline seek)
  if (!isPlaying && !didSeek) {
    targetU = state.currentU;
  } else {
    // Enforce hard on-string monotonicity & physical peak speed invariant:
    // never move opposite bowDirection or teleport on string while hair is seated.
    const uTau = clamp(strokeDurSec * 0.18, 0.016, 0.028);
    const uRate = 1 - Math.exp(-dt / uTau);
    const maxOnStringDelta = dt * 6.5;
    const rawDelta = (targetU - state.currentU) * uRate;
    let nextU = state.currentU + clamp(rawDelta, -maxOnStringDelta, maxOnStringDelta);
    if (primaryStroke.articulation !== 'tremolo' && state.currentLiftY < 0.035) {
      if (bowDir === 'down' && nextU < state.currentU) {
        nextU = state.currentU;
        targetU = Math.max(targetU, state.currentU);
      } else if (bowDir === 'up' && nextU > state.currentU) {
        nextU = state.currentU;
        targetU = Math.min(targetU, state.currentU);
      }
    }
    state.currentU = nextU;
  }

  const liftRate = 1 - Math.exp(-dt / 0.055);
  state.currentLiftY += (targetLiftY - state.currentLiftY) * liftRate;

  return {
    targetU,
    targetLiftY,
    u: state.currentU,
    liftY: state.currentLiftY,
    bowDirection: bowDir,
    physics,
    inRetakeArc: false,
    strokeProgress: progress,
    suppressFriction: primaryStroke.articulation === 'pizzicato' || !isPlaying,
  };
}

function iEnd(bounds: readonly number[], segIdx: number, fallbackEnd: number): number {
  const next = bounds[segIdx + 1];
  return next !== undefined && next > bounds[segIdx] ? next : fallbackEnd;
}
