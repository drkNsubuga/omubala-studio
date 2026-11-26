// Playful Stage effects: Hit_Sparks, hit ripple, Beat_Light and the frame cap.
// Pure functions only, no three.js import. Requirements 17.8 to 17.11, 15.18.

export const MAX_SPARKS = 48; // total live particles
export const SPARK_LIFE_MS = 600; // Req 17.9
export const RIPPLE_MS = 450;
export const BEAT_BASE = 0.5;
export const BEAT_MAX = 1.8;
export const JITTER_MS = 2;

const GRAVITY = 6; // scene units per second squared, pulls sparks down
const SLOW_FRAME_MS = 24;
const RIPPLE_MAX_SCALE = 2.2;
const HUE_COUNT = 5;

export interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ageMs: number;
  /** Hue in degrees [0, 360); the Stage maps it to a vertex colour. */
  hue: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Small deterministic LCG; returns a function giving numbers in [0, 1). */
function lcg(seed: number): () => number {
  let s = (Number.isFinite(seed) ? Math.floor(seed) : 0) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Adds a burst of sparks at `origin`. Sparks shoot up and outwards in a cone and
 * carry one of a few warm and cool hues so the burst looks colourful. Adds none
 * under reduced motion. The total never exceeds MAX_SPARKS; the oldest are dropped.
 */
export function spawnSparks(
  live: readonly Spark[],
  origin: readonly [number, number, number],
  count: number,
  seed: number,
  reducedMotion: boolean,
): Spark[] {
  if (reducedMotion) return live.slice(-MAX_SPARKS);
  const n = Number.isFinite(count) ? Math.max(0, Math.min(MAX_SPARKS, Math.floor(count))) : 0;
  const rand = lcg(seed);
  const baseHue = rand() * 360;
  const added: Spark[] = [];
  for (let i = 0; i < n; i++) {
    const angle = rand() * Math.PI * 2;
    const spread = 0.4 + rand() * 1.1;
    const hue = (baseHue + (Math.floor(rand() * HUE_COUNT) * 360) / HUE_COUNT + rand() * 20) % 360;
    added.push({
      x: origin[0],
      y: origin[1],
      z: origin[2],
      vx: Math.cos(angle) * spread,
      vy: 1.6 + rand() * 1.8,
      vz: Math.sin(angle) * spread,
      ageMs: 0,
      hue,
    });
  }
  const all = live.concat(added);
  return all.length > MAX_SPARKS ? all.slice(all.length - MAX_SPARKS) : all;
}

/** Ages sparks by `dtMs`, applies gravity, and drops any with ageMs >= SPARK_LIFE_MS. */
export function stepSparks(live: readonly Spark[], dtMs: number): Spark[] {
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  const dtS = dt / 1000;
  const out: Spark[] = [];
  for (const s of live) {
    const ageMs = s.ageMs + dt;
    if (ageMs >= SPARK_LIFE_MS) continue;
    const vy = s.vy - GRAVITY * dtS;
    out.push({
      x: s.x + s.vx * dtS,
      y: s.y + vy * dtS,
      z: s.z + s.vz * dtS,
      vx: s.vx,
      vy,
      vz: s.vz,
      ageMs,
      hue: s.hue,
    });
  }
  return out.length > MAX_SPARKS ? out.slice(out.length - MAX_SPARKS) : out;
}

/** 1 at age 0, linear to 0 at SPARK_LIFE_MS, always in [0, 1]. */
export function sparkAlpha(ageMs: number): number {
  if (!Number.isFinite(ageMs)) return 0;
  return clamp01(1 - ageMs / SPARK_LIFE_MS);
}

/** Ripple ring: scale 1 to 2.2 (ease-out) and alpha 1 to 0 over RIPPLE_MS. */
export function rippleFrame(ageMs: number): { scale: number; alpha: number } {
  const t = Number.isFinite(ageMs) ? clamp01(ageMs / RIPPLE_MS) : 1;
  const eased = 1 - (1 - t) * (1 - t);
  return { scale: 1 + (RIPPLE_MAX_SCALE - 1) * eased, alpha: 1 - t };
}

/**
 * Beat pulse in [0, 1]. 0 for reduced motion, idle, or a non-finite or
 * non-positive bpm. Otherwise energy * (1 - phase)^2: a sharp thump on each
 * beat that decays until the next.
 */
export function beatPulse(
  nowMs: number,
  bpm: number,
  energy: number,
  idle: boolean,
  reducedMotion: boolean,
): number {
  if (reducedMotion || idle) return 0;
  if (!Number.isFinite(bpm) || bpm <= 0 || !Number.isFinite(nowMs)) return 0;
  const e = Number.isFinite(energy) ? clamp01(energy) : 0;
  const beat = 60000 / bpm;
  const phase = (((nowMs % beat) + beat) % beat) / beat;
  const k = 1 - phase;
  return clamp01(e * k * k);
}

/** base + (max - base) * clamp01(pulse). */
export function beatLightIntensity(pulse: number, base = BEAT_BASE, max = BEAT_MAX): number {
  const p = Number.isFinite(pulse) ? clamp01(pulse) : 0;
  return base + (max - base) * p;
}

/** 30 when battery saver, a slow device, or a quiet groove; otherwise 60. */
export function frameCapFor(saver: boolean, slow: boolean, quiet: boolean): 30 | 60 {
  return saver || slow || quiet ? 30 : 60;
}

/** True when the average frame time over the last 60 frames exceeds 24 ms. */
export function isSlow(avgFrameMs: number): boolean {
  return avgFrameMs > SLOW_FRAME_MS;
}

/** True for a null last time, or when enough time passed for the cap (with jitter allowance). */
export function shouldRenderFrame(nowMs: number, lastMs: number | null, capFps: number): boolean {
  if (lastMs === null) return true;
  return nowMs - lastMs >= 1000 / capFps - JITTER_MS;
}
