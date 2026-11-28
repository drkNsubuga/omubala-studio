import type { Scene } from './story-schema';

/** Padding added after the voice-over so speech never runs into the next Scene. */
export const VOICEOVER_PADDING_MS = 300;

/** Scene duration = max(voice-over + 300 ms, target duration) (4.2). */
export function resolveSceneDurationMs(voiceoverMs: number, targetMs: number): number {
  return Math.max(voiceoverMs + VOICEOVER_PADDING_MS, targetMs);
}

/** Voice-over duration must be a finite number greater than 0 (4.1, 4.5). */
export function checkVoiceoverDuration(
  sceneId: string,
  ms: number | undefined,
): { ok: true } | { ok: false; sceneId: string } {
  if (ms === undefined || typeof ms !== 'number' || Number.isNaN(ms) || !(ms > 0)) {
    return { ok: false, sceneId };
  }
  return { ok: true };
}

/**
 * Resolved duration per Scene, in Scene order. A Scene with voice-over text must have a valid
 * measured duration in `voiceoverMsById`; otherwise this throws an Error naming the Scene id (4.5).
 * A Scene with empty voice-over has no audio and uses its target duration.
 */
export function computeDurations(
  scenes: readonly Scene[],
  voiceoverMsById: ReadonlyMap<string, number>,
): number[] {
  return scenes.map((scene) => {
    if (scene.voiceover.trim() === '') return scene.targetDurationMs;
    const ms = voiceoverMsById.get(scene.id);
    const check = checkVoiceoverDuration(scene.id, ms);
    if (!check.ok) {
      throw new Error(`Invalid voice-over duration for Scene "${check.sceneId}": ${String(ms)}`);
    }
    return resolveSceneDurationMs(ms as number, scene.targetDurationMs);
  });
}

/** Succeeds when the total is at most maxMs; on failure lists the three longest Scenes (4.3). */
export function checkTotalDuration(
  durationsMs: readonly number[],
  maxMs: number,
  sceneIds?: readonly string[],
):
  | { ok: true }
  | { ok: false; totalMs: number; longest: { sceneId: string; ms: number }[] } {
  const totalMs = durationsMs.reduce((a, b) => a + b, 0);
  if (totalMs <= maxMs) return { ok: true };
  const longest = durationsMs
    .map((ms, i) => ({ sceneId: sceneIds?.[i] ?? String(i), ms, i }))
    .sort((a, b) => b.ms - a.ms || a.i - b.i)
    .slice(0, 3)
    .map(({ sceneId, ms }) => ({ sceneId, ms }));
  return { ok: false, totalMs, longest };
}

/** Cumulative start times: first is 0, each next = previous start + previous duration (4.4). */
export function computeStartTimes(durationsMs: readonly number[]): number[] {
  const starts: number[] = [];
  let acc = 0;
  for (const d of durationsMs) {
    starts.push(acc);
    acc += d;
  }
  return starts;
}

/** Duration of PCM audio in milliseconds (4.1). */
export function wavDurationMs(sampleCount: number, sampleRateHz: number): number {
  return (sampleCount / sampleRateHz) * 1000;
}
