// Pure geometry and motion rules for the adungu neck and strings. No three.js import.
// TODO(cultural-review): neck arch, peg and string count/spacing, and string colour are TBC placeholders.

export const STRING_RADIUS = 0.005; // final scene units, inside 0.004..0.006
export const STRING_COLOR = 0xe8dcc0; // light gut/nylon, plain colour
export const STRING_ROUGHNESS = 0.35; // slight sheen
export const STRING_VIB_MS = 400;
export const STRING_VIB_HZ = 14; // visual rate, not the pitch
export const STRING_AMP = 0.012; // scene units, at mid-string

/** Soundboard geometry in the builder's inner space (before fit). */
export const BODY_Y = 0.12;
export const BOWL_H = 0.3;
export const BOWL_R = 0.35;
export const BOWL_SX = 1.7;
export const TOP = BODY_Y + BOWL_H;
/** Height of the soundboard surface; every string holder sits here. */
export const SOUNDBOARD_Y = TOP + 0.02;
/** Half-width of the soundboard along x. */
export const SOUNDBOARD_HALF_X = BOWL_R * BOWL_SX;

export interface Pt {
  x: number;
  y: number;
}

export const NECK_P0: Pt = { x: 0.5, y: TOP };
export const NECK_P1: Pt = { x: 0.9, y: TOP + 1.0 };
export const NECK_P2: Pt = { x: -0.15, y: TOP + 0.9 };

/** Quadratic Bezier of the neck, t clamped to [0, 1]. */
export function neckAt(t: number): Pt {
  const c = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  const u = 1 - c;
  return {
    x: u * u * NECK_P0.x + 2 * u * c * NECK_P1.x + c * c * NECK_P2.x,
    y: u * u * NECK_P0.y + 2 * u * c * NECK_P1.y + c * c * NECK_P2.y,
  };
}

export interface StringSpec {
  pegT: number;
  peg: Pt;
  holder: Pt;
  length: number;
  radius: number;
}

/** Placement of string `i` of `n`; `radius` is in inner units so that radius * innerScale is the final size. */
export function stringSpec(i: number, n: number, innerScale: number): StringSpec {
  const f = n > 1 ? i / (n - 1) : 0.5;
  const pegT = 0.95 - 0.55 * f;
  const peg = neckAt(pegT);
  const holder: Pt = { x: -0.45 + 0.8 * f, y: SOUNDBOARD_Y };
  const length = Math.hypot(holder.x - peg.x, holder.y - peg.y);
  const s = Number.isFinite(innerScale) && innerScale > 0 ? innerScale : 1;
  const final = Math.min(0.006, Math.max(0.004, STRING_RADIUS));
  return { pegT, peg, holder, length, radius: final / s };
}

/** Sideways offset (scene units) at position u along the string, ageMs after the hit. */
export function stringOffset(u: number, ageMs: number, reducedMotion: boolean): number {
  if (reducedMotion || !(ageMs >= 0) || ageMs >= STRING_VIB_MS) return 0;
  const c = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
  const decay = 1 - ageMs / STRING_VIB_MS;
  const v =
    STRING_AMP *
    Math.sin(Math.PI * c) *
    decay *
    decay *
    Math.cos((2 * Math.PI * STRING_VIB_HZ * ageMs) / 1000);
  // sin(pi) is ~1e-16 not 0; pin the ends exactly.
  return c <= 0 || c >= 1 ? 0 : v;
}
