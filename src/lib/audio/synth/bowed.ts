import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

/** Time in seconds for a pitch slide between two notes: longer for bigger leaps, always 40 to 160 ms. */
export function glideTimeSec(fromHz: number, toHz: number): number {
  if (!(fromHz > 0) || !(toHz > 0) || !Number.isFinite(fromHz) || !Number.isFinite(toHz)) return 0;
  const semis = Math.abs(12 * Math.log2(toHz / fromHz));
  return Math.min(0.16, Math.max(0.04, 0.04 + semis * 0.012));
}

// Nasal resonances of a small skin-covered gourd (synthesis choices, not measurements). Hz, Q, gain.
const FORMANTS: ReadonlyArray<readonly [number, number, number]> = [
  [420, 3, 0.9], // warm body
  [1150, 4, 1.0], // nasal midrange
  [2300, 3, 0.55], // reedy edge
];

/**
 * Bowed single-string voice (endingidi). A slightly detuned pair of raw sawtooth strings goes
 * through gourd and skin resonances, with rosin bow noise, a scratchy onset, uneven bow pressure,
 * a slide in from the previous note and a vibrato that grows after the note starts. Held until stop().
 */
export function createBowedVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  when?: number,
  glideFromHz?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, t);
  gate.gain.linearRampToValueAtTime(0.55, t + 0.07);
  gate.connect(dest);

  // Uneven bow pressure: two slow, unrelated wobbles on the level.
  const pressure = ctx.createGain();
  pressure.gain.value = 1;
  pressure.connect(gate);
  const sources: AudioScheduledSourceNode[] = [];
  for (const [rate, depth] of [[0.9, 0.12], [2.3, 0.06]] as const) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.value = depth;
    lfo.connect(g).connect(pressure.gain);
    lfo.start(t);
    sources.push(lfo);
  }

  // Resonances in parallel.
  const body = ctx.createGain();
  body.gain.value = 0.9;
  body.connect(pressure);
  const bus = ctx.createGain();
  for (const [hz, q, level] of FORMANTS) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = level;
    bus.connect(band).connect(g).connect(body);
  }
  // A little direct signal so low notes keep their fundamental.
  const direct = ctx.createGain();
  direct.gain.value = 0.25;
  bus.connect(direct).connect(body);

  // String: two raw sawtooths a few cents apart.
  const pitchLfoDepth = ctx.createGain();
  pitchLfoDepth.gain.setValueAtTime(0, t);
  pitchLfoDepth.gain.setValueAtTime(0, t + 0.22); // finger vibrato arrives after the note starts
  pitchLfoDepth.gain.linearRampToValueAtTime(freqHz * 0.009, t + 0.6);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.2 + (freqHz % 7) * 0.05;
  vib.connect(pitchLfoDepth);
  vib.start(t);
  sources.push(vib);
  const glide = glideFromHz !== undefined && glideFromHz !== freqHz ? glideTimeSec(glideFromHz, freqHz) : 0;
  for (const cents of [-4, 5]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.value = cents;
    if (glide > 0 && glideFromHz) {
      osc.frequency.setValueAtTime(glideFromHz, t);
      osc.frequency.exponentialRampToValueAtTime(freqHz, t + glide);
    } else {
      osc.frequency.value = freqHz;
    }
    pitchLfoDepth.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.5;
    osc.connect(g).connect(bus);
    osc.start(t);
    sources.push(osc);
  }

  // Rosin friction: steady hiss band, plus a stronger scratch in the first 60 ms.
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer(ctx, 1);
  hiss.loop = true;
  const hissBand = ctx.createBiquadFilter();
  hissBand.type = 'bandpass';
  hissBand.frequency.value = Math.min(5200, Math.max(2600, freqHz * 7));
  hissBand.Q.value = 0.7;
  const hissGain = ctx.createGain();
  hissGain.gain.setValueAtTime(0.14, t);
  hiss.connect(hissBand).connect(hissGain).connect(pressure);
  hiss.start(t);
  sources.push(hiss);
  const scratch = ctx.createBufferSource();
  scratch.buffer = noiseBuffer(ctx, 0.1);
  const scratchBand = ctx.createBiquadFilter();
  scratchBand.type = 'bandpass';
  scratchBand.frequency.value = 1900;
  scratchBand.Q.value = 1.1;
  const scratchGain = ctx.createGain();
  scratchGain.gain.setValueAtTime(0.7, t);
  scratchGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  scratch.connect(scratchBand).connect(scratchGain).connect(gate);
  scratch.start(t);
  scratch.stop(t + 0.1);
  sources.push(scratch);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 90, at?: number) {
      const now = at ?? ctx.currentTime;
      const end = now + releaseMs / 1000;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setValueAtTime(now > ctx.currentTime ? 0.55 : gate.gain.value, now);
      gate.gain.linearRampToValueAtTime(0, end);
      for (const s of sources) {
        try {
          s.stop(end);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
