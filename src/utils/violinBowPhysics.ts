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
    const attackSec = Math.min(0.005, safeDur * 0.15);
    const decayTau = clamp(safeDur * 0.42, 0.08, 0.24);
    for (let i = 0; i < len; i++) {
      const t = (i / (len - 1)) * safeDur;
      const att = t < attackSec ? Math.max(0.02, t / Math.max(1e-4, attackSec)) : 1;
      const dec = Math.exp(-Math.max(0, t - attackSec) / decayTau);
      curve[i] = Math.max(0.0001, peakAmp * 1.12 * att * dec);
    }
    return curve;
  }

  if (articulation === 'spiccato' || articulation === 'staccato') {
    const isSpiccato = articulation === 'spiccato';
    const attackSec = Math.min(isSpiccato ? 0.007 : 0.009, safeDur * 0.18);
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
        curve[i] = Math.max(0.0001, baseAmp * 1.06 * env);
      }
    }
    return curve;
  }

  const attackSec =
    articulation === 'legato'
      ? Math.min(0.068, safeDur * 0.24)
      : articulation === 'marcato'
        ? Math.min(0.012, safeDur * 0.14)
        : Math.min(0.026, safeDur * 0.18);
  const releaseBreathSec = Math.min(
    articulation === 'legato' ? 0.055 : 0.045,
    safeDur * 0.14,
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
      accentMult = 0.84 + 0.34 * Math.exp(-(t - attackSec) / 0.075);
    } else if (articulation === 'marcato') {
      accentMult = 1.18;
    }

    // 3. Continuous frog<->tip physical weight & organic mid-bow phrasing breath
    const weight = sampleBowWeightProfile(norm, physics);
    const expressiveArch = 1.0 + 0.045 * Math.sin(norm * Math.PI);

    // 4. Gentle bow-turn deceleration cushion at stroke tail (keeps release non-zero until noteOff)
    let tailTurnEnv = 1.0;
    const remainSec = safeDur - t;
    if (remainSec < releaseBreathSec && releaseBreathSec > 1e-4) {
      const r = remainSec / releaseBreathSec;
      tailTurnEnv = 0.72 + 0.28 * (r * r * (3 - 2 * r));
    }

    curve[i] = Math.max(
      0.0001,
      baseAmp * attackEnv * accentMult * weight * expressiveArch * tailTurnEnv,
    );
  }

  return curve;
}
