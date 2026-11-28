// Pure gain, loudness and cut-list math for the Assembler's ffmpeg filter graphs.
// No file system, network or child-process access.

/** Integrated loudness target for all video outputs (Requirements 8.5, 10.6). */
export const TARGET_LUFS = -14;
/** True-peak ceiling for all video outputs (Requirements 8.5, 10.6). */
export const TARGET_TRUE_PEAK_DB = -1;
/** The first cut must land within this many ms of the start (Requirement 8.6). */
export const MAX_FIRST_CUT_MS = 3000;
/** Maximum gap between cuts in ms (Requirement 8.6). */
export const MAX_CUT_GAP_MS = 5000;

/**
 * Gain change in dB (always <= 0) to apply to the instrument so the voice-over
 * sits at least `marginDb` above it. Returns 0 when no ducking is needed.
 */
export function instrumentDuckGainDb(
  voiceLufs: number,
  instrumentLufs: number,
  marginDb: number,
): number {
  const reduction = Math.max(0, marginDb - (voiceLufs - instrumentLufs));
  return reduction === 0 ? 0 : -reduction;
}

/** ffmpeg loudnorm filter string for the given targets. */
export function loudnormFilterArgs(targetLufs: number, targetTpDb: number): string {
  return `loudnorm=I=${targetLufs}:TP=${targetTpDb}:LRA=11`;
}

/**
 * Sorted cut timestamps (ms) strictly inside (0, total). Scene starts are used
 * as natural cuts; extra cuts are inserted so the first cut is at most
 * MAX_FIRST_CUT_MS and no gap (including the end bound) exceeds `maxGapMs`.
 */
export function buildCutList(
  startTimesMs: readonly number[],
  durationsMs: readonly number[],
  maxGapMs: number,
): number[] {
  if (!(maxGapMs > 0)) throw new Error('maxGapMs must be greater than 0');
  const n = Math.min(startTimesMs.length, durationsMs.length);
  let total = 0;
  for (let i = 0; i < n; i++) total = Math.max(total, startTimesMs[i] + durationsMs[i]);

  const natural = [...new Set(startTimesMs.slice(0, n))]
    .filter((t) => t > 0 && t < total)
    .sort((a, b) => a - b);

  const cuts: number[] = [];
  let prev = 0;
  const fillTo = (target: number): void => {
    for (;;) {
      const limit = cuts.length === 0 ? Math.min(MAX_FIRST_CUT_MS, maxGapMs) : maxGapMs;
      if (target - prev <= limit) return;
      prev += limit;
      cuts.push(prev);
    }
  };

  for (const b of natural) {
    fillTo(b);
    cuts.push(b);
    prev = b;
  }
  fillTo(total);
  return cuts;
}
