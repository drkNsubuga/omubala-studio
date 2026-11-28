// Beat-reactive dance motion for the spirit dancers. Pure maths, no three.js, no DOM.
// Two inputs drive everything: tempoBpm (pace) and intensity (0..1 beat energy).
// The shapes (hip circle and figure-eight, counter-rotating torso, low flat-footed steps) are a
// practice rig built from the written guideline for Baksimba- and Nankasa-style movement.
// TODO(cultural-review): amplitudes, timing and the blend between the two styles are TBC and
// have not been checked by a Ugandan dancer or cultural institution.
export const DEG = Math.PI / 180;

/** Pace range of the style blend: at or below LOW the motion is Baksimba-like, at or above HIGH it is Nankasa-like. */
export const STYLE_LOW_BPM = 90;
export const STYLE_HIGH_BPM = 150;
export const DEFAULT_BPM = 100;
export const BPM_MIN = 40;
export const BPM_MAX = 200;
/** Smoothing time constants in ms: pace moves slowly, intensity follows quickly but never jumps. */
export const TAU_BPM_MS = 700;
export const TAU_INTENSITY_MS = 260;
export const MAX_DT_MS = 100;

/** Joint limits in degrees (the guideline ranges). */
export const LIMITS = {
  hipsYaw: 25,
  hipsTilt: 15,
  kneeFlexMin: 15,
  kneeFlexMax: 25,
  elbowMin: 75,
  elbowMax: 90,
  footLiftMax: 0.05, // metres
  armSwing: 14,
  shoulderTwist: 8,
} as const;

export interface DanceState {
  /** Smoothed pace and intensity. */
  bpm: number;
  intensity: number;
  /** Beats elapsed (continuous; never jumps when the pace changes). */
  beat: number;
  /** Hip cycles elapsed (continuous). */
  cycle: number;
}
export const DANCE_START: Readonly<DanceState> = Object.freeze({ bpm: DEFAULT_BPM, intensity: 0, beat: 0, cycle: 0 });

const finite = (x: unknown, fallback: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smoothstep = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

/** 0 = measured Baksimba-like groove, 1 = rapid Nankasa-like footwork. */
export function styleMix(bpm: number): number {
  return smoothstep((finite(bpm, DEFAULT_BPM) - STYLE_LOW_BPM) / (STYLE_HIGH_BPM - STYLE_LOW_BPM));
}
/** Hip cycles per beat: one circle per two beats when measured, one per beat when fast. */
export function cyclesPerBeat(bpm: number): number {
  return lerp(0.5, 1, styleMix(bpm));
}

/** Moves the smoothed state toward the target and advances the phases. Never throws; ignores a bad dt. */
export function stepState(s: DanceState, targetBpm: number, targetIntensity: number, dtMs: number): DanceState {
  const dt = clamp(finite(dtMs, 0), 0, MAX_DT_MS);
  const tb = clamp(finite(targetBpm, DEFAULT_BPM) || DEFAULT_BPM, BPM_MIN, BPM_MAX); // 0 (idle) uses the default pace
  const ti = clamp(finite(targetIntensity, 0), 0, 1);
  const bpm = s.bpm + (tb - s.bpm) * (1 - Math.exp(-dt / TAU_BPM_MS));
  const intensity = s.intensity + (ti - s.intensity) * (1 - Math.exp(-dt / TAU_INTENSITY_MS));
  const beats = (bpm / 60000) * dt;
  return { bpm, intensity, beat: s.beat + beats, cycle: s.cycle + beats * cyclesPerBeat(bpm) };
}

/** Fresh-hit window in ms inside which the beat phase is pulled onto the player's last hit. */
export const LOCK_WINDOW_MS = 140;
export const LOCK_GAIN = 0.35;
/**
 * Phase-locks the dance beat to the player's last hit: a hit lands on a whole beat, so the beat fraction is
 * nudged toward msSinceHit / period (mod 1). Bounded per call; no-op when there is no recent hit or no pace.
 */
export function lockToHit(s: DanceState, grooveBpm: number, msSinceHit: number): DanceState {
  if (!(grooveBpm > 0) || !Number.isFinite(msSinceHit) || msSinceHit < 0 || msSinceHit > LOCK_WINDOW_MS) return s;
  const period = 60000 / clamp(grooveBpm, BPM_MIN, BPM_MAX);
  const want = (msSinceHit / period) % 1;
  const have = ((s.beat % 1) + 1) % 1;
  let err = want - have;
  err -= Math.round(err);
  const d = err * LOCK_GAIN;
  return { ...s, beat: s.beat + d, cycle: s.cycle + d * cyclesPerBeat(s.bpm) };
}
export interface DancePose {
  /** Radians, character space: yaw about up, tilt about forward. */
  hipsYaw: number;
  hipsTilt: number;
  spineYaw: number;
  spineTilt: number;
  chestYaw: number;
  chestTilt: number;
  headYaw: number;
  headTilt: number;
  /** Thigh flexion (forward) in radians, per side [left, right]; the calf folds back by twice this value. */
  thigh: [number, number];
  /** Hips drop as a fraction of leg length that keeps the feet planted: 1 - cos(mean thigh flexion). */
  drop: number;
  /** Foot lift in metres per side. */
  footLift: [number, number];
  /** Upper arm swing forward (+) in radians, per side, and elbow bend in radians. */
  armSwing: [number, number];
  elbow: number;
  /** Beat accent 0..1 (1 on the beat, decays fast). */
  accent: number;
}

/** Pose for a state. Pure; every value stays inside LIMITS. */
export function dancePose(s: DanceState): DancePose {
  const i = clamp(finite(s.intensity, 0), 0, 1);
  const mix = styleMix(s.bpm);
  const c = (finite(s.cycle, 0) % 1) * Math.PI * 2;
  const bf = ((finite(s.beat, 0) % 1) + 1) % 1;
  // Percussive accent: instant rise on the beat, fast ease-out. Stronger when intensity is high.
  const accent = Math.pow(1 - bf, 3) * (0.25 + 0.75 * i);

  // Hips: circle when measured, figure-eight when fast (tilt at double frequency).
  const yawAmp = lerp(8, 22, i) * DEG;
  const tiltAmp = lerp(4, 12, i) * DEG;
  const tiltWave = lerp(Math.cos(c), Math.sin(2 * c), mix);
  const snap = (accent * Math.sign(Math.sin(c) || 1) * 3 * DEG * i);
  const hipsYaw = clamp(yawAmp * Math.sin(c) + snap, -LIMITS.hipsYaw * DEG, LIMITS.hipsYaw * DEG);
  const hipsTilt = clamp(tiltAmp * tiltWave + accent * 2 * DEG * i, -LIMITS.hipsTilt * DEG, LIMITS.hipsTilt * DEG);

  // Torso counter-rotates so the upper body and head stay steady; Nankasa-like adds a small shoulder twist.
  // Shoulders sway a little even when measured (Baakisimba-like) and more when lively (Muwogola-like).
  const twist = clamp((1.5 + 4.5 * mix) * i, 0, LIMITS.shoulderTwist) * DEG * Math.sin(2 * c);
  const spineYaw = -0.4 * hipsYaw;
  const chestYaw = -0.5 * hipsYaw + twist;
  const spineTilt = -0.45 * hipsTilt;
  const chestTilt = -0.45 * hipsTilt;
  const headYaw = -(hipsYaw + spineYaw + chestYaw) * 0.9; // cancels what is left, head faces front
  const headTilt = -(hipsTilt + spineTilt + chestTilt) * 0.9;

  // Grounded stance: knees softly bent, a small bob on the beat.
  const bob = (0.5 - 0.5 * Math.cos(Math.PI * 2 * bf)) * 2 * i * DEG;
  const kneeBase = clamp(lerp(LIMITS.kneeFlexMin, 21, i) * DEG + bob, LIMITS.kneeFlexMin * DEG, LIMITS.kneeFlexMax * DEG);
  // Low flat-footed step slides: each foot rises a few cm once per hip cycle.
  const liftMax = lerp(0.03, LIMITS.footLiftMax, mix * i);
  const lift: [number, number] = [Math.max(0, Math.sin(c)) * liftMax, Math.max(0, -Math.sin(c)) * liftMax];
  const thigh: [number, number] = [kneeBase, kneeBase];
  const drop = 1 - Math.cos(kneeBase);

  // Arms: elbows 75..90 degrees, forward a little, gentle counter-sway against the hips.
  const swing = lerp(3, LIMITS.armSwing, i) * DEG * Math.sin(c);
  const armBase = 12 * DEG;
  return {
    hipsYaw, hipsTilt, spineYaw, spineTilt, chestYaw, chestTilt, headYaw, headTilt,
    thigh, drop, footLift: lift,
    armSwing: [armBase - swing, armBase + swing],
    elbow: lerp(LIMITS.elbowMax, LIMITS.elbowMin, i) * DEG,
    accent,
  };
}

/** Extra thigh flexion in radians that raises the foot by `lift` metres on a leg of length `legLen`, from a bend of `base`. */
export function liftFlex(base: number, lift: number, legLen: number): number {
  if (!(legLen > 0) || !(lift > 0)) return 0;
  const target = clamp(Math.cos(base) - lift / legLen, -1, 1);
  return Math.max(0, Math.acos(target) - base);
}

// ---- Secondary cloth (skirt, wrap, sash tails): lags the hips and swings back ----
export const CLOTH_LIMIT = 7 * DEG;
export const CLOTH_TAU_MS = 160;
export interface ClothState {
  tilt: number;
  pitch: number;
  /** Hem flare, 1 = none. */
  flare: number;
}
export const CLOTH_REST: Readonly<ClothState> = Object.freeze({ tilt: 0, pitch: 0, flare: 1 });
/**
 * Spring-like follow-through: the cloth leans against the hip tilt and yaw, kicks forward a little on the
 * beat accent, and flares as the feet slide. `swing` is how freely it hangs (0 rigid, 1 free, 1.3 loose tail).
 * Bounded, finite, and the flare never goes below 1 so the cloth never pulls into the legs.
 */
export function clothStep(c: ClothState, pose: DancePose, swing: number, dtMs: number): ClothState {
  const dt = clamp(finite(dtMs, 0), 0, MAX_DT_MS);
  const sw = clamp(finite(swing, 0), 0, 1.5);
  const limit = CLOTH_LIMIT * Math.max(1, sw);
  const tiltT = clamp(-(0.6 * pose.hipsTilt + 0.25 * pose.hipsYaw) * sw, -limit, limit);
  const pitchT = clamp(pose.accent * 0.06 * sw, -limit, limit);
  const lift = (pose.footLift[0] + pose.footLift[1]) * 0.5;
  const flareT = 1 + clamp(0.03 * pose.accent + lift * 0.8, 0, 0.08) * Math.min(1, sw);
  const k = 1 - Math.exp(-dt / (CLOTH_TAU_MS / Math.max(0.5, sw)));
  return {
    tilt: c.tilt + (tiltT - c.tilt) * k,
    pitch: c.pitch + (pitchT - c.pitch) * k,
    flare: c.flare + (flareT - c.flare) * k,
  };
}

// ---- Soft hip shake (the female dancers' hips and the cloth on them jiggle after every accent) ----
export const JIGGLE_MAX = 1.2;
/**
 * What drives the shake: the beat accent and the hip swing, stronger with intensity. Returns 0..JIGGLE_MAX.
 * A spring in the caller turns this into a quick, damped wobble that carries into the waist attire.
 * TODO(cultural-review): amounts are TBC.
 */
export function jiggleDrive(pose: DancePose, intensity: number): number {
  const i = clamp(finite(intensity, 0), 0, 1);
  const swing = Math.abs(pose.hipsYaw) / (LIMITS.hipsYaw * DEG);
  return clamp(pose.accent * (0.5 + 0.7 * i) + 0.25 * i * swing, 0, JIGGLE_MAX);
}
