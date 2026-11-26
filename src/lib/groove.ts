// Groove_Analyzer and Background_Singers scheduling (Requirements 13.1, 13.3, 13.5).
// Pure functions, no audio dependency.

export const GROOVE_WINDOW_MS = 4000;
export const IDLE_MS = 3000;
export const MIN_DRUM_HITS = 4;
export const BPM_MIN = 40;
export const BPM_MAX = 200;
/** Hits in the window that give energy 1. */
export const FULL_ENERGY_HITS = 24;
/** Gaps shorter than this are one gesture (a chord), not a beat. */
export const CHORD_MS = 30;

/** Sound-design pitches for the singers; not tuning claims. */
export const SINGER_PITCHES_HZ = [196, 220, 261.63, 293.66] as const;

export interface Hit {
  /** Time in ms on any monotonic clock shared with `now`. */
  t: number;
  instrumentId: string;
}

export interface Groove {
  bpm: number;
  energy: number;
  isDrumGroove: boolean;
  idle: boolean;
}

export type Vowel = 'ooh' | 'aah';

export interface SingerPlan {
  startT: number;
  durMs: number;
  vowel: Vowel;
  pitchHz: number;
}

function foldBpm(bpm: number): number {
  let b = bpm;
  while (b < BPM_MIN) b *= 2;
  while (b > BPM_MAX) b /= 2;
  return b;
}

export function analyzeGroove(hits: readonly Hit[], now: number): Groove {
  const win = hits.filter((h) => h.t > now - GROOVE_WINDOW_MS && h.t <= now);
  const times = win.map((h) => h.t).sort((a, b) => a - b);
  const latest = times.length ? times[times.length - 1] : -Infinity;
  const idle = times.length === 0 || now - latest >= IDLE_MS;
  const energy = Math.min(1, win.length / FULL_ENERGY_HITS);

  const gaps: number[] = [];
  for (let i = 1; i < times.length; i++) {
    const g = times[i] - times[i - 1];
    if (g >= CHORD_MS) gaps.push(g);
  }
  let bpm = 0;
  if (gaps.length > 0) {
    gaps.sort((a, b) => a - b);
    const mid = gaps.length >> 1;
    const median = gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
    bpm = foldBpm(60000 / median);
  }

  const drumHits = win.filter((h) => h.instrumentId.startsWith('drum-')).length;
  const isDrumGroove = !idle && bpm > 0 && drumHits >= MIN_DRUM_HITS;
  return { bpm, energy, isDrumGroove, idle };
}

/** Plan one wordless response phrase in the gap after the drum phrase, or null. */
export function scheduleResponse(groove: Groove, lastHitT: number): SingerPlan | null {
  if (!groove.isDrumGroove || groove.idle || !(groove.bpm > 0)) return null;
  const beat = 60000 / groove.bpm;
  return {
    startT: lastHitT + 0.5 * beat,
    durMs: 0.4 * beat,
    vowel: groove.energy >= 0.5 ? 'aah' : 'ooh',
    pitchHz: SINGER_PITCHES_HZ[Math.round(groove.bpm) % SINGER_PITCHES_HZ.length],
  };
}
