import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

export type DrumZone = 'centre' | 'edge';

/** Centre: fundamental-heavy thump. Edge: brighter, noisier crack (Req 3.3). */
export function drumParams(zone: DrumZone): { noiseMix: number; filterHz: number } {
  return zone === 'edge'
    ? { noiseMix: 0.7, filterHz: 3500 }
    : { noiseMix: 0.2, filterHz: 900 };
}

/** Drum voice factory: pitch-envelope oscillator plus filtered noise burst. */
export function createDrumVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  zone: DrumZone = 'centre',
): Voice {
  const { noiseMix, filterHz } = drumParams(zone);
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(1, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  out.connect(dest);

  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  oscGain.gain.value = 1 - noiseMix;
  osc.frequency.setValueAtTime(freqHz * 2, t);
  osc.frequency.exponentialRampToValueAtTime(freqHz, t + 0.08);
  osc.connect(oscGain).connect(out);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 0.15);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterHz;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = noiseMix;
  noise.connect(filter).connect(noiseGain).connect(out);

  osc.start(t);
  noise.start(t);
  osc.stop(t + 0.5);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 15) {
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      try {
        osc.stop(now + releaseMs / 1000);
      } catch {
        /* already stopped */
      }
    },
  };
}
