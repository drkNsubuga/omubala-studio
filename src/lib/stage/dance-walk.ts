// Wandering and pauses for the spirit dancers. Pure maths, no three.js.
// Each dancer keeps a "home" spot and drifts around it in short walks while dancing, and stops
// for a moment now and then. The pattern is a plain stage-movement idea, not a claim about how
// any community dances. TODO(cultural-review): timings, radius and turning are TBC.
import { WALK_RADIUS } from './stage-dims';
export { WALK_RADIUS };
export const WALK_SPEED = 0.32; // metres per second at most
export const FACE_LIMIT = 50 * (Math.PI / 180); // while facing front, never turns further than this from the audience
export const TURN_TAU_MS = 380;
/** Now and then a dancer turns right round, dances facing away for a while, then turns back. */
export const TURN_CHANCE = 0.3;
export const AWAY_MS = [3500, 7000] as const;
export const MAX_DT_MS = 100;
export const PAUSE_INTENSITY = 0.12; // share of the intensity kept during a pause
export const DURATIONS_MS = {
  dance: [3500, 8000],
  walk: [2500, 5500],
  pause: [900, 2200],
} as const;

export type WalkMode = 'dance' | 'walk' | 'pause';
export interface WalkState {
  mode: WalkMode;
  /** Time left in this mode. */
  leftMs: number;
  /** Offset from home (metres) and the walk target. */
  x: number;
  z: number;
  tx: number;
  tz: number;
  /** Yaw of the whole body in radians (0 = facing the audience, +-PI = back to the audience). */
  heading: number;
  /** Where the dancer wants to face: 0, PI or -PI (the sign picks which way round the turn goes). */
  face: number;
  /** Time left facing away; 0 when facing the audience. */
  awayMs: number;
  /** Seed of the generator; advances as it is used. */
  seed: number;
}

/** mulberry32 step: returns [value in [0,1), next seed]. */
export function nextRand(seed: number): [number, number] {
  let a = (seed + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const finite = (x: unknown, f: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : f);

function duration(mode: WalkMode, r: number): number {
  const [lo, hi] = DURATIONS_MS[mode];
  return lo + (hi - lo) * r;
}

export function walkStart(seed: number): WalkState {
  const [r, s] = nextRand(Math.floor(finite(seed, 1)) >>> 0);
  return { mode: 'dance', leftMs: duration('dance', r), x: 0, z: 0, tx: 0, tz: 0, heading: 0, face: 0, awayMs: 0, seed: s };
}

/** Intensity multiplier for the current mode (smoothed later by the dance state). */
export function intensityScale(mode: WalkMode): number {
  return mode === 'pause' ? PAUSE_INTENSITY : 1;
}

/** Advances the walk. Pure; never throws; the offset always stays inside WALK_RADIUS. */
export function walkStep(s: WalkState, dtMs: number): WalkState {
  const dt = clamp(finite(dtMs, 0), 0, MAX_DT_MS);
  let { mode, leftMs, x, z, tx, tz, heading, face, awayMs, seed } = s;
  leftMs -= dt;
  let returned = false;
  if (face !== 0) {
    awayMs -= dt;
    if (awayMs <= 0) {
      face = 0; // turn back to the audience
      awayMs = 0;
      returned = true;
    }
  }
  if (leftMs <= 0) {
    // Choose what comes next: mostly alternate dance and walk, with a pause now and then.
    let r: number;
    [r, seed] = nextRand(seed);
    if (mode === 'pause') mode = 'dance';
    else if (mode === 'walk') mode = r < 0.4 ? 'pause' : 'dance';
    else mode = r < 0.2 ? 'pause' : 'walk';
    let r2: number;
    [r2, seed] = nextRand(seed);
    leftMs = duration(mode, r2);
    if (face === 0 && !returned && mode === 'dance') {
      let r3: number;
      [r3, seed] = nextRand(seed);
      if (r3 < TURN_CHANCE) {
        let r4: number;
        let r5: number;
        [r4, seed] = nextRand(seed);
        [r5, seed] = nextRand(seed);
        face = r4 < 0.5 ? Math.PI : -Math.PI;
        awayMs = AWAY_MS[0] + (AWAY_MS[1] - AWAY_MS[0]) * r5;
      }
    }
    if (mode === 'walk') {
      let a: number;
      let b: number;
      [a, seed] = nextRand(seed);
      [b, seed] = nextRand(seed);
      const ang = a * Math.PI * 2;
      const rad = WALK_RADIUS * Math.sqrt(b);
      tx = Math.cos(ang) * rad;
      tz = Math.sin(ang) * rad * 0.6; // rows are tighter front to back
    }
  }
  let moving = false;
  let dirX = 0;
  if (mode === 'walk') {
    const dx = tx - x;
    const dz = tz - z;
    const d = Math.hypot(dx, dz);
    const step = (WALK_SPEED * dt) / 1000;
    if (d <= step || d < 1e-6) {
      x = tx;
      z = tz;
    } else {
      x += (dx / d) * step;
      z += (dz / d) * step;
      moving = true;
      dirX = dx / d;
    }
  }
  const r = Math.hypot(x, z);
  if (r > WALK_RADIUS) {
    x = (x / r) * WALK_RADIUS;
    z = (z / r) * WALK_RADIUS;
  }
  // Turn toward the walking direction (left or right of the audience), otherwise back to the front.
  const wanted = face !== 0 ? face : moving ? clamp(dirX, -1, 1) * FACE_LIMIT : 0;
  heading += (wanted - heading) * (1 - Math.exp(-dt / TURN_TAU_MS));
  heading = clamp(heading, -Math.PI, Math.PI);
  return { mode, leftMs, x, z, tx, tz, heading, face, awayMs, seed };
}

/** Pushes two positions apart until they are at least `minDist` from each other. Returns the new first position. */
export function separateFrom(
  p: { x: number; z: number },
  others: readonly { x: number; z: number }[],
  minDist: number,
): { x: number; z: number } {
  let { x, z } = p;
  for (const o of others) {
    const dx = x - o.x;
    const dz = z - o.z;
    const d = Math.hypot(dx, dz);
    if (d < minDist) {
      if (d < 1e-6) x = o.x + minDist;
      else {
        x = o.x + (dx / d) * minDist;
        z = o.z + (dz / d) * minDist;
      }
    }
  }
  return { x, z };
}
