// Ghost_Dancer: pure pose/phase/alpha functions (Requirements 13.2, 13.3, 13.4, 13.9, 7.7).
// Abstract glowing figure only: no costume, mask or ritual imagery.

export interface Pose {
  torsoLean: number;
  headTilt: number;
  lShoulder: number;
  lElbow: number;
  rShoulder: number;
  rElbow: number;
  lHip: number;
  lKnee: number;
  rHip: number;
  rKnee: number;
  bounce: number; // vertical offset, fraction of figure height
}

export const REST_POSE: Readonly<Pose> = Object.freeze({
  torsoLean: 0,
  headTilt: 0,
  lShoulder: 0,
  lElbow: 0,
  rShoulder: 0,
  rElbow: 0,
  lHip: 0,
  lKnee: 0,
  rHip: 0,
  rKnee: 0,
  bounce: 0,
});

export const MAX_ANGLE = Math.PI;
export const FADE_START_MS = 3000;
export const FADE_MS = 2000;

// Per-joint max amplitude (rad, all <= 1.2) and phase offset (cycles).
// Sound-design choices, not claims about any dance tradition.
const JOINTS: Record<keyof Pose, readonly [number, number]> = {
  torsoLean: [0.25, 0],
  headTilt: [0.3, 0.25],
  lShoulder: [1.2, 0],
  lElbow: [0.8, 0.15],
  rShoulder: [1.2, 0.5],
  rElbow: [0.8, 0.65],
  lHip: [0.5, 0.5],
  lKnee: [0.6, 0.6],
  rHip: [0.5, 0],
  rKnee: [0.6, 0.1],
  bounce: [0.05, 0],
};

function finiteOr0(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, finiteOr0(n)));
}

/** Joint = A * energy * sin(2π (phase + offset)). Magnitude is monotone in energy. */
export function dancerPose(phase: number, energy: number): Pose {
  const e = clamp01(energy);
  const p = finiteOr0(phase);
  const out = { ...REST_POSE } as Pose;
  for (const k of Object.keys(JOINTS) as (keyof Pose)[]) {
    const [amp, off] = JOINTS[k];
    out[k] = amp * e * Math.sin(2 * Math.PI * (p + off));
  }
  return out;
}

/** One cycle per two beats; holds when bpm <= 0. Result in [0, 1). */
export function advancePhase(phase: number, bpm: number, dtMs: number): number {
  const p = finiteOr0(phase);
  const b = Math.max(0, finiteOr0(bpm));
  const dt = Math.max(0, finiteOr0(dtMs));
  const cycles = (b / 120) * (dt / 1000);
  const next = (((p + cycles) % 1) + 1) % 1;
  return next;
}

export function dancerAlpha(msSinceHit: number): number {
  const ms = finiteOr0(msSinceHit);
  if (ms <= FADE_START_MS) return 1;
  if (ms >= FADE_START_MS + FADE_MS) return 0;
  return 1 - (ms - FADE_START_MS) / FADE_MS;
}

export type SilhouettePart =
  | 'torso'
  | 'hip'
  | 'head'
  | 'lUpperArm'
  | 'lForearm'
  | 'rUpperArm'
  | 'rForearm'
  | 'lThigh'
  | 'lShin'
  | 'rThigh'
  | 'rShin';

export interface SilhouetteShape {
  part: SilhouettePart;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Stroke width in canvas px; always > 0. */
  width: number;
}

/** Figure height as a fraction of the canvas height (unchanged from the line figure). */
export const FIGURE_FRACTION = 0.6;

/**
 * Filled, rounded silhouette geometry (Requirement 15.15). Stroke each shape with
 * lineCap 'round'. Head is a zero-length shape whose width is the head diameter.
 * No face, clothing or symbols.
 */
export function silhouetteShapes(pose: Pose, w: number, h: number): SilhouetteShape[] {
  const W = Math.max(1, finiteOr0(w) || 1);
  const H = Math.max(1, finiteOr0(h) || 1);
  const fig = H * FIGURE_FRACTION;
  const hipX = W / 2;
  const hipY = H / 2 + finiteOr0(pose.bounce) * fig;
  const lean = finiteOr0(pose.torsoLean);
  const neckX = hipX + Math.sin(lean) * fig * 0.3;
  const neckY = hipY - Math.cos(lean) * fig * 0.3;
  const headA = lean + finiteOr0(pose.headTilt);
  const headX = neckX + Math.sin(headA) * fig * 0.1;
  const headY = neckY - Math.cos(headA) * fig * 0.1;

  const out: SilhouetteShape[] = [];
  const limb = (
    upper: SilhouettePart,
    lower: SilhouettePart,
    x: number,
    y: number,
    a: number,
    bend: number,
    len1: number,
    len2: number,
  ) => {
    const ex = x + Math.sin(a) * fig * len1;
    const ey = y + Math.cos(a) * fig * len1;
    const b = a + bend;
    out.push({ part: upper, x1: x, y1: y, x2: ex, y2: ey, width: fig * 0.075 });
    out.push({
      part: lower,
      x1: ex,
      y1: ey,
      x2: ex + Math.sin(b) * fig * len2,
      y2: ey + Math.cos(b) * fig * len2,
      width: fig * 0.05,
    });
  };

  out.push({ part: 'torso', x1: hipX, y1: hipY, x2: neckX, y2: neckY, width: fig * 0.13 });
  out.push({ part: 'hip', x1: hipX - fig * 0.04, y1: hipY, x2: hipX + fig * 0.04, y2: hipY, width: fig * 0.11 });
  limb('lUpperArm', 'lForearm', neckX, neckY, -0.3 + pose.lShoulder, pose.lElbow, 0.18, 0.16);
  limb('rUpperArm', 'rForearm', neckX, neckY, 0.3 + pose.rShoulder, pose.rElbow, 0.18, 0.16);
  limb('lThigh', 'lShin', hipX, hipY, -0.1 + pose.lHip, pose.lKnee, 0.25, 0.25);
  limb('rThigh', 'rShin', hipX, hipY, 0.1 + pose.rHip, pose.rKnee, 0.25, 0.25);
  out.push({ part: 'head', x1: headX, y1: headY, x2: headX, y2: headY, width: fig * 0.16 });
  return out;
}

export interface DancerFrame {
  pose: Pose;
  alpha: number;
  brightness: number;
}

export function dancerFrame(a: {
  phase: number;
  energy: number;
  msSinceHit: number;
  reducedMotion: boolean;
}): DancerFrame {
  const alpha = dancerAlpha(a.msSinceHit);
  const energy = clamp01(a.energy);
  if (a.reducedMotion) {
    return { pose: { ...REST_POSE }, alpha, brightness: energy * alpha };
  }
  return {
    pose: dancerPose(a.phase, energy),
    alpha,
    brightness: (0.4 + 0.6 * energy) * alpha,
  };
}
