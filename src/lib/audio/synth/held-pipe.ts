import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

export interface PipePreset {
  /** Breath noise level relative to the tone (0..1). */
  breath: number;
}

export const FLUTE_PRESET: PipePreset = { breath: 0.25 };
export const ENKWANZI_PRESET: PipePreset = { breath: 0.4 };

/**
 * Shared held-pipe voice (flute holes, enkwanzi pipes). The gate opens at
 * creation and stays open until stop(); there is no timer (Req 2.4, 2.11).
 */
export function createHeldPipeVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  preset: PipePreset,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, t);
  gate.gain.linearRampToValueAtTime(0.7, t + 0.03);
  gate.connect(dest);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freqHz;
  const oscGain = ctx.createGain();
  oscGain.gain.value = 1 - preset.breath;
  osc.connect(oscGain).connect(gate);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 1);
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = freqHz;
  band.Q.value = 2;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = preset.breath;
  noise.connect(band).connect(noiseGain).connect(gate);

  osc.start(t);
  noise.start(t);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 60, at?: number) {
      const now = at ?? ctx.currentTime;
      const end = now + releaseMs / 1000;
      gate.gain.cancelScheduledValues(now);
      // A release scheduled in the future starts from the held level, not the level now.
      gate.gain.setValueAtTime(now > ctx.currentTime ? 0.7 : gate.gain.value, now);
      gate.gain.linearRampToValueAtTime(0, end);
      for (const s of [osc, noise]) {
        try {
          s.stop(end);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
