import type { DrumArticulation, DrumPieceId } from '../types/drums';

export interface DrumStrikeDynamics {
  /** Normalized strike energy in `[0..1]`. */
  energy: number;
  /** Preparation raise height above the head/cymbal (meters). */
  prepHeightM: number;
  /** Peak rebound height immediately after impact (meters). */
  reboundHeightM: number;
  /** Natural rebound time constant (seconds). */
  reboundDurationSec: number;
  /** Drum head or cymbal shell transient displacement scale `[0..1]`. */
  impactDisplacement: number;
  /** Visual glow/ripple ring initial strength `[0..1]`. */
  rippleIntensity: number;
  /** Cymbal wobble angular amplitude (radians). */
  cymbalWobbleRad: number;
  /** Cymbal wobble natural decay time constant (seconds). */
  cymbalDecaySec: number;
}

export interface StickStrokeSample {
  /** Vertical elevation above contact plane (meters, `>= 0`). */
  heightM: number;
  /** Signed pitch tilt angle around the grip fulcrum (radians). */
  pitchRad: number;
  /** Instantaneous contact factor `[0..1]` (`1` at exact strike moment). */
  contactFactor: number;
  /** Whether the stroke is currently in anticipation, downstroke, or rebound. */
  phase: 'rest' | 'prep' | 'downstroke' | 'rebound';
}

export interface CymbalWobbleSample {
  /** Pitch tilt around local X axis (radians). */
  tiltXRad: number;
  /** Roll tilt around local Z axis (radians). */
  tiltZRad: number;
  /** Current normalized vibration envelope `[0..1]`. */
  envelope: number;
}

export interface KickPedalSample {
  /** Beater rotation angle in radians (`0` = resting back, `1` = touching bass head). */
  beaterProgress: number;
  /** Footboard press depression `[0..1]` (`0` = up, `1` = fully pressed). */
  pedalPress: number;
  /** Impact impulse at head contact `[0..1]`. */
  headImpact: number;
}

export interface HiHatPedalSample {
  /** Top cymbal clutch openness `[0..1]` (`0` = closed, `1` = fully open). */
  openness: number;
  /** Left footboard depression `[0..1]` (`1` = firmly closed, `0` = lifted). */
  pedalPress: number;
  /** Vertical separation gap between bottom and top hi-hat cymbals (meters). */
  gapMeters: number;
}

const DEFAULT_REST_HEIGHT_M = 0.065;
const MAX_PREP_HEIGHT_M = 0.34;
const MAX_HIHAT_GAP_M = 0.038;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Normalize MIDI velocity (1..127 or 0..1) into a perceptual `[0.04..1]` scalar. */
export function normalizeDrumVelocity(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const raw = velocity > 1 ? velocity / 127 : velocity;
  return clamp(raw, 0.04, 1);
}

/**
 * Compute stick/beater kinematics and physical response scalars for a drum strike.
 * Higher velocities produce taller anticipation arcs, crisper rebounds, and longer
 * cymbal sway decays.
 */
export function computeDrumStrikeDynamics(
  piece: DrumPieceId,
  velocity: number,
  articulation: DrumArticulation = 'normal',
): DrumStrikeDynamics {
  const v = normalizeDrumVelocity(velocity);
  const artScale =
    articulation === 'ghost'
      ? 0.42
      : articulation === 'accent' || articulation === 'rimshot'
        ? 1.15
        : articulation === 'cross-stick'
          ? 0.58
          : articulation === 'bell'
            ? 0.95
            : articulation === 'roll'
              ? 0.72
              : 1.0;

  const energy = clamp(v * artScale, 0.06, 1.0);
  const curved = Math.pow(energy, 0.78);

  const isCrash = piece === 'crash-left' || piece === 'crash-right';
  const isRide = piece === 'ride' || piece === 'ride-bell';
  const isHiHat =
    piece === 'hihat-closed' ||
    piece === 'hihat-open' ||
    piece === 'hihat-pedal';
  const isSnareLike = piece === 'snare' || piece === 'rimshot';

  const basePrep = isCrash
    ? 0.14
    : isRide
      ? 0.09
      : isHiHat
        ? 0.075
        : isSnareLike
          ? 0.085
          : 0.105;

  const prepHeightM = clamp(
    basePrep + curved * (isCrash ? 0.2 : 0.16),
    0.045,
    MAX_PREP_HEIGHT_M,
  );
  const reboundHeightM = clamp(
    prepHeightM * (isSnareLike ? 0.68 : isCrash ? 0.78 : 0.56),
    0.03,
    0.26,
  );
  const reboundDurationSec = isCrash
    ? 0.22 + curved * 0.09
    : isRide
      ? 0.14 + curved * 0.06
      : 0.11 + curved * 0.065;

  const cymbalWobbleRad = isCrash
    ? 0.09 + curved * 0.2
    : isRide
      ? 0.035 + curved * 0.075
      : piece === 'hihat-open'
        ? 0.032 + curved * 0.055
        : piece === 'hihat-closed' || piece === 'hihat-pedal'
          ? 0.012 + curved * 0.02
          : 0;

  const cymbalDecaySec = isCrash
    ? 1.85 + curved * 1.15
    : isRide
      ? 1.25 + curved * 0.65
      : piece === 'hihat-open'
        ? 0.55 + curved * 0.35
        : 0.16;

  return {
    energy,
    prepHeightM,
    reboundHeightM,
    reboundDurationSec,
    impactDisplacement: 0.25 + curved * 0.75,
    rippleIntensity: 0.22 + curved * 0.78,
    cymbalWobbleRad,
    cymbalDecaySec,
  };
}

/**
 * Sample vertical height and fulcrum pitch angle of a drumstick relative to its
 * target strike time (`deltaSec = currentTimeSec - strikeTimeSec`).
 * Negative values precede impact (anticipation + downstroke); positive values
 * follow impact (rebound + settle back to rest).
 *
 * When `isPlaying` is false, all motion settles cleanly to rest with zero velocity.
 */
export function sampleStickStroke(
  deltaSec: number,
  dynamics: DrumStrikeDynamics,
  isPlaying: boolean,
  restHeightM = DEFAULT_REST_HEIGHT_M,
  stickLengthFromFulcrumM = 0.27,
): StickStrokeSample {
  if (!isPlaying || !Number.isFinite(deltaSec)) {
    return {
      heightM: restHeightM,
      pitchRad: Math.asin(clamp(restHeightM / stickLengthFromFulcrumM, -0.7, 0.7)),
      contactFactor: 0,
      phase: 'rest',
    };
  }

  const downstrokeSec = 0.048 + (1 - dynamics.energy) * 0.018;
  const prepLeadSec = Math.max(0.11, dynamics.reboundDurationSec * 0.95);
  const totalLeadSec = prepLeadSec + downstrokeSec;

  if (deltaSec < -totalLeadSec) {
    return {
      heightM: restHeightM,
      pitchRad: Math.asin(clamp(restHeightM / stickLengthFromFulcrumM, -0.7, 0.7)),
      contactFactor: 0,
      phase: 'rest',
    };
  }

  if (deltaSec < -downstrokeSec) {
    const t = smoothstep(-totalLeadSec, -downstrokeSec, deltaSec);
    const heightM = restHeightM + (dynamics.prepHeightM - restHeightM) * t;
    return {
      heightM,
      pitchRad: Math.asin(clamp(heightM / stickLengthFromFulcrumM, -0.7, 0.85)),
      contactFactor: 0,
      phase: 'prep',
    };
  }

  if (deltaSec <= 0) {
    const u = clamp((deltaSec + downstrokeSec) / downstrokeSec, 0, 1);
    // Accelerating gravity/wrist snap down into contact.
    const drop = 1 - u * u;
    const heightM = Math.max(0, dynamics.prepHeightM * drop);
    const contactFactor = smoothstep(0.75, 1.0, u);
    return {
      heightM,
      pitchRad: Math.asin(clamp(heightM / stickLengthFromFulcrumM, -0.7, 0.85)),
      contactFactor,
      phase: 'downstroke',
    };
  }

  const reboundEndSec = Math.max(0.08, dynamics.reboundDurationSec * 1.45);
  if (deltaSec <= reboundEndSec) {
    const t = deltaSec / reboundEndSec;
    // Fast initial elastic bounce that eases smoothly back to rest elevation.
    const bounce = Math.sin(clamp(t * 1.25, 0, 1) * Math.PI * 0.5);
    const peak = dynamics.reboundHeightM;
    const settled = Math.exp(-3.1 * t);
    const heightM =
      restHeightM + (peak - restHeightM) * Math.min(1, bounce * 1.15) * settled;
    const contactFactor = Math.exp(-deltaSec * 42);
    return {
      heightM: Math.max(0, heightM),
      pitchRad: Math.asin(clamp(heightM / stickLengthFromFulcrumM, -0.7, 0.85)),
      contactFactor,
      phase: 'rebound',
    };
  }

  return {
    heightM: restHeightM,
    pitchRad: Math.asin(clamp(restHeightM / stickLengthFromFulcrumM, -0.7, 0.7)),
    contactFactor: 0,
    phase: 'rest',
  };
}

/**
 * Pure damped-oscillator model for cymbal tilt wobble after a stick impact.
 * Strictly returns `{ tiltXRad: 0, tiltZRad: 0, envelope: 0 }` when paused.
 */
export function sampleCymbalWobble(
  elapsedSec: number,
  amplitudeRad: number,
  decaySec: number,
  isPlaying: boolean,
  freqHz = 3.1,
  choked = false,
): CymbalWobbleSample {
  if (!isPlaying || !Number.isFinite(elapsedSec) || elapsedSec < 0 || amplitudeRad <= 0) {
    return { tiltXRad: 0, tiltZRad: 0, envelope: 0 };
  }

  const effectiveDecay = choked
    ? Math.min(Math.max(decaySec, 0.02), 0.055)
    : Math.max(decaySec, 0.08);
  const envelope = Math.exp((-3.2 * elapsedSec) / effectiveDecay);
  if (envelope < 0.002) {
    return { tiltXRad: 0, tiltZRad: 0, envelope: 0 };
  }

  const omega = 2 * Math.PI * freqHz;
  const primary = Math.sin(omega * elapsedSec);
  const secondary = Math.sin(omega * 0.63 * elapsedSec + 0.85) * 0.42;
  return {
    tiltXRad: amplitudeRad * envelope * primary,
    tiltZRad: amplitudeRad * envelope * secondary,
    envelope,
  };
}

/**
 * Pure drum-head ripple/glow decay envelope.
 * Strictly returns `0` when paused.
 */
export function sampleHeadRipple(
  elapsedSec: number,
  intensity: number,
  isPlaying: boolean,
  durationSec = 0.28,
): number {
  if (!isPlaying || !Number.isFinite(elapsedSec) || elapsedSec < 0 || intensity <= 0) {
    return 0;
  }
  const d = Math.max(0.05, durationSec);
  if (elapsedSec >= d) return 0;
  const t = elapsedSec / d;
  return clamp(intensity * Math.pow(1 - t, 1.85), 0, 1);
}

/**
 * Pure kick drum pedal & beater motion curve relative to a strike event
 * (`deltaSec = currentTimeSec - strikeTimeSec`).
 * Strictly returns resting zero pose when paused.
 */
export function sampleKickPedalMotion(
  deltaSec: number,
  energy: number,
  isPlaying: boolean,
): KickPedalSample {
  if (!isPlaying || !Number.isFinite(deltaSec)) {
    return { beaterProgress: 0, pedalPress: 0, headImpact: 0 };
  }

  const strength = clamp(energy, 0.15, 1.0);
  const leadSec = 0.085;
  const tailSec = 0.19;

  if (deltaSec < -leadSec || deltaSec > tailSec) {
    return { beaterProgress: 0, pedalPress: 0, headImpact: 0 };
  }

  if (deltaSec <= 0) {
    const u = clamp((deltaSec + leadSec) / leadSec, 0, 1);
    // Heel-up push that snaps forward right at impact.
    const drive = Math.pow(u, 1.9);
    return {
      beaterProgress: drive * (0.86 + 0.14 * strength),
      pedalPress: drive * (0.82 + 0.18 * strength),
      headImpact: smoothstep(0.82, 1.0, u) * strength,
    };
  }

  const t = deltaSec / tailSec;
  const springBack = Math.exp(-5.4 * t) * Math.cos(t * Math.PI * 0.55);
  const progress = Math.max(0, springBack * (0.86 + 0.14 * strength));
  return {
    beaterProgress: progress,
    pedalPress: progress * 0.96,
    headImpact: Math.exp(-deltaSec * 48) * strength,
  };
}

/**
 * Map a target hi-hat openness (`0` closed, `1` open) to clutch gap and pedal
 * depression. Supports smooth interpolation between states via `blend`.
 */
export function sampleHiHatPedalState(
  prevOpenness: number,
  nextOpenness: number,
  blend: number,
  pedalSplashPulse = 0,
  isPlaying = true,
): HiHatPedalSample {
  const t = smoothstep(0, 1, blend);
  const opennessBase = clamp(
    prevOpenness + (nextOpenness - prevOpenness) * t,
    0,
    1,
  );
  const pulse = isPlaying ? clamp(pedalSplashPulse, 0, 1) : 0;
  const openness = clamp(opennessBase * (1 - pulse * 0.85), 0, 1);
  return {
    openness,
    pedalPress: 1 - openness,
    gapMeters: openness * MAX_HIHAT_GAP_M,
  };
}

/**
 * Exponential smoothing curve for continuous hi-hat openness transitions across
 * sequential notes in a drum pattern.
 */
export function computeHiHatOpennessTransition(
  fromOpenness: number,
  toOpenness: number,
  elapsedSec: number,
  transitionSec = 0.09,
): number {
  const a = clamp(fromOpenness, 0, 1);
  const b = clamp(toOpenness, 0, 1);
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return a;
  const tau = Math.max(0.015, transitionSec);
  const alpha = 1 - Math.exp((-3.6 * elapsedSec) / tau);
  return clamp(a + (b - a) * alpha, 0, 1);
}
