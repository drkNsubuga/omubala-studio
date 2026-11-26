// Natural swing for hanging strands and hair (raffia skirt, goat pelt). Pure maths on plain arrays.
// A damped spring per piece lags the hips and overshoots a little, then each vertex moves in proportion to
// how free it is (0 at the waist, 1 at the tip), with a small ripple so strands do not move as one block.
// TODO(cultural-review): amounts are TBC practice values.
export interface Spring {
  x: number;
  v: number;
}
export const SPRING_LIMIT = 1.2;
const finite = (x: unknown, f: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : f);
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Damped spring toward `target`. Stable for any dt (sub-steps of at most 8 ms, dt capped at 100 ms). */
export function springStep(s: Spring, target: number, dtMs: number, k = 110, c = 8): Spring {
  let dt = clamp(finite(dtMs, 0), 0, 100) / 1000;
  const tgt = clamp(finite(target, 0), -SPRING_LIMIT, SPRING_LIMIT);
  let { x, v } = s;
  while (dt > 1e-9) {
    const h = Math.min(dt, 0.008);
    v += (k * (tgt - x) - c * v) * h;
    x += v * h;
    dt -= h;
  }
  x = clamp(x, -SPRING_LIMIT, SPRING_LIMIT);
  v = clamp(v, -20, 20);
  return { x, v };
}

export interface SwayData {
  /** Rest positions, xyz per vertex, in the mesh's own space. */
  base: Float32Array;
  /** Freedom per vertex, 0..1. */
  w: Float32Array;
  /** Per-vertex variation 0..1 (the same for one strand). */
  ph: Float32Array;
  /** Hanging length in the same units as the positions. */
  len: number;
  /** Character height in the same units (limits the movement). */
  H: number;
  /** Optional: angle around the waist per vertex, with the number of folds and their depth, for travelling folds. */
  ang?: Float32Array;
  foldN?: number;
  foldAmp?: number;
}
export interface SwayInput {
  /** Spring positions: sideways and forward, about -1..1. */
  x: number;
  z: number;
  /** Hem flare, 1 = none. Only ever widens. */
  flare: number;
  /** Ripple phase in radians and its strength 0..1. */
  t: number;
  ripple: number;
}

/** Writes the swung positions into `out` (same length as `d.base`). Never throws; non-finite input is ignored. */
export function applySway(out: Float32Array, d: SwayData, s: SwayInput): void {
  const sx = clamp(finite(s.x, 0), -SPRING_LIMIT, SPRING_LIMIT);
  const sz = clamp(finite(s.z, 0), -SPRING_LIMIT, SPRING_LIMIT);
  const flare = clamp(finite(s.flare, 1), 1, 1.3);
  const t = finite(s.t, 0);
  const rip = clamp(finite(s.ripple, 0), 0, 1);
  const maxX = 0.09 * d.H;
  const maxZ = 0.08 * d.H;
  const n = Math.min(d.w.length, Math.floor(d.base.length / 3), Math.floor(out.length / 3));
  for (let i = 0; i < n; i++) {
    const bx = d.base[i * 3];
    const by = d.base[i * 3 + 1];
    const bz = d.base[i * 3 + 2];
    const w = d.w[i];
    if (!(w > 0)) {
      out[i * 3] = bx;
      out[i * 3 + 1] = by;
      out[i * 3 + 2] = bz;
      continue;
    }
    const shape = w * w;
    const variation = 0.75 + 0.5 * d.ph[i];
    const wave = Math.sin(t + d.ph[i] * 6.2832 + w * 2.2) * 0.012 * d.H * w * rip;
    const dx = clamp(sx * d.len * shape * variation, -maxX, maxX) + wave;
    const dz = clamp(sz * d.len * shape * variation, -maxZ, maxZ);
    let f = 1 + (flare - 1) * 2.5 * w; // widen outward only
    if (d.ang && d.foldN && d.foldAmp) {
      // Folds that travel round the cloth with the hips, deeper toward the hem; never pulls the cloth inward past 0.9.
      f *= Math.max(0.9, 1 + d.foldAmp * w * rip * Math.sin(d.foldN * d.ang[i] + t - w * 2.5));
    }
    out[i * 3] = bx * f + dx;
    out[i * 3 + 1] = by + Math.abs(dx) * 0.25 * w; // a swinging tip rises a little
    out[i * 3 + 2] = bz * f + dz;
  }
}
