import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

/** Shaker voice: three short band-passed noise bursts (a shake and its rebound). Not gated. */
export function createShakerVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  bandHz: number,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(4, t); // bandpassed noise is quiet; this brings it level with the other voices
  out.connect(dest);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.3);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = bandHz;
  band.Q.value = 1.2;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  // Burst peaks at 0, 55 and 105 ms, each fading quickly.
  const peaks: ReadonlyArray<readonly [number, number]> = [[0, 0.7], [0.055, 0.5], [0.105, 0.3]];
  for (const [dt, level] of peaks) {
    env.gain.setValueAtTime(level, t + dt);
    env.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.045);
  }
  src.connect(band).connect(env).connect(out);
  src.start(t);
  src.stop(t + 0.25);
  return {
    id,
    startedAt: t,
    stop(releaseMs = 15, at?: number) {
      const now = at ?? ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      try {
        src.stop(now + releaseMs / 1000);
      } catch {
        /* already stopped */
      }
    },
  };
}
