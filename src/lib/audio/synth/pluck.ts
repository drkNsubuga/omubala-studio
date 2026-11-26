import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

export interface PluckPreset {
  /** Decay time in seconds. */
  decaySec: number;
  /** Lowpass cutoff as a multiple of freqHz. */
  brightness: number;
}

export const ADUNGU_PRESET: PluckPreset = { decaySec: 1.4, brightness: 6 };
export const AKOGO_PRESET: PluckPreset = { decaySec: 0.7, brightness: 3 };

/** Shared plucked-string voice (adungu strings, akogo tines). Decays on its own; not gated. */
export function createPluckVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  preset: PluckPreset,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.8, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + preset.decaySec);
  out.connect(dest);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freqHz * preset.brightness, 12000), t);
  filter.frequency.exponentialRampToValueAtTime(freqHz * 1.5, t + preset.decaySec);
  filter.connect(out);

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = freqHz;
  osc.connect(filter);

  // Short noise burst for the pluck attack.
  const burst = ctx.createBufferSource();
  burst.buffer = noiseBuffer(ctx, 0.02);
  const burstGain = ctx.createGain();
  burstGain.gain.value = 0.4;
  burst.connect(burstGain).connect(filter);

  osc.start(t);
  burst.start(t);
  osc.stop(t + preset.decaySec + 0.05);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 15, at?: number) {
      const now = at ?? ctx.currentTime;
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
