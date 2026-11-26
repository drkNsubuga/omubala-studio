import type { Voice } from '../voice-pool';

// Partial ratios and relative gains for a wooden bar (synthesis choice, not a tuning claim).
const PARTIALS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [3, 0.35],
  [6, 0.15],
];

/** Xylophone voice factory: decaying sine partials at freqHz. */
export function createXylophoneVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.8, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  out.connect(dest);

  const oscs = PARTIALS.map(([ratio, gain]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = freqHz * ratio;
    g.gain.value = gain;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.65);
    return osc;
  });

  return {
    id,
    startedAt: t,
    stop(releaseMs = 15, at?: number) {
      const now = at ?? ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      for (const o of oscs) {
        try {
          o.stop(now + releaseMs / 1000);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
