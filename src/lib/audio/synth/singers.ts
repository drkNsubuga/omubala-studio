// Background_Singers: a small wordless chorus of synthesised people (Requirements 13.6, 13.8, 13.10, 13.11).
// No samples, no lyrics. Each call sings with several different voices, women and men, who start a
// little apart, drift in pitch, scoop up into the note, breathe and sing slightly different vowel shapes.
// Sound design, not a traditional song. TODO(cultural-review): chorus size and mix are TBC.
import { VoicePool, SINGER_BUDGET, type Voice } from '../voice-pool';
import { noiseBuffer } from './noise';
import type { SingerPlan, Vowel } from '../../groove';
export { SINGER_BUDGET };

/** Approximate adult-voice formants (Hz) for each vowel: F1, F2, F3, F4. */
export const FORMANTS: Record<Vowel, readonly [number, number, number, number]> = {
  ooh: [310, 870, 2250, 3300],
  aah: [730, 1100, 2450, 3400],
};
/** Relative gain and bandwidth (Hz) per formant: the lower ones are strong and narrow, higher ones weak and wide. */
const FORMANT_GAIN = [1, 0.55, 0.2, 0.08] as const;
const FORMANT_BW = [80, 110, 160, 220] as const;
export const CHORUS_SIZE = 5;
const PEAK_GAIN = 0.19;
const MIN_PHRASE_S = 0.9;
const RELEASE_S = 0.35;

export interface ChorusVoice {
  /** Multiplier on the planned pitch: 1 for women, 0.5 for men (an octave below). */
  pitchRatio: number;
  /** Fixed tuning offset in cents. */
  cents: number;
  /** Vibrato rate (Hz), depth (cents) and the delay before it starts (s). */
  vibHz: number;
  vibCents: number;
  vibDelayS: number;
  /** Seconds after the first voice that this one starts. */
  onsetS: number;
  /** Level 0..1 of this voice in the chorus. */
  gain: number;
  /** Scales the formants: higher for women and lighter voices. */
  formantScale: number;
  /** Breath noise level 0..1. */
  breath: number;
  /** The note starts this many cents low and rises into it. */
  scoopCents: number;
  /** Slow pitch drift in cents. */
  driftCents: number;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Voices of one chorus. Pure and repeatable for a seed; always CHORUS_SIZE voices, first one on time. */
export function chorusPlan(seed: number, size: number = CHORUS_SIZE): ChorusVoice[] {
  const r = rng(Number.isFinite(seed) ? Math.floor(seed) : 1);
  const between = (lo: number, hi: number) => lo + (hi - lo) * r();
  const out: ChorusVoice[] = [];
  const n = Math.max(2, Math.min(CHORUS_SIZE, Math.floor(Number.isFinite(size) ? size : CHORUS_SIZE)));
  for (let i = 0; i < n; i++) {
    const man = i % 3 === 2; // roughly one voice in three is a man, an octave below
    out.push({
      pitchRatio: man ? 0.5 : 1,
      cents: between(-14, 14),
      vibHz: between(4.6, 5.9),
      vibCents: between(12, 28),
      vibDelayS: between(0.12, 0.35),
      onsetS: i === 0 ? 0 : between(0.01, 0.09),
      gain: between(0.7, 1),
      formantScale: man ? between(0.86, 0.94) : between(1.0, 1.1),
      breath: between(0.04, 0.1),
      scoopCents: between(40, 110),
      driftCents: between(4, 10),
    });
  }
  return out;
}

/** Glottal-pulse spectrum: harmonics fall about 12 dB per octave, with a mild even-harmonic lift (rounded, not buzzy). */
const GLOTTAL = new WeakMap<BaseAudioContext, PeriodicWave>();
function glottalWave(ctx: AudioContext): PeriodicWave {
  let w = GLOTTAL.get(ctx);
  if (!w) {
    const n = 40;
    const re = new Float32Array(n);
    const im = new Float32Array(n);
    for (let k = 1; k < n; k++) im[k] = (1 / Math.pow(k, 1.55)) * (k % 2 === 0 ? 1.12 : 1);
    w = ctx.createPeriodicWave(re, im);
    GLOTTAL.set(ctx, w);
  }
  return w;
}
/** One person's voice, built into `out`. Returns the sources to stop. */
function person(
  ctx: AudioContext,
  out: AudioNode,
  v: ChorusVoice,
  plan: SingerPlan,
  t0: number,
  dur: number,
  noise: AudioBuffer,
): AudioScheduledSourceNode[] {
  const start = t0 + v.onsetS;
  const f0 = plan.pitchHz * v.pitchRatio;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(v.gain, start + 0.16);
  const endHold = start + Math.max(dur - RELEASE_S, dur * 0.6);
  amp.gain.setValueAtTime(v.gain, endHold);
  amp.gain.linearRampToValueAtTime(0, endHold + RELEASE_S);
  amp.connect(out);
  const stopAt = endHold + RELEASE_S + 0.05;

  // Softer on consonant-free vowels: a rounded glottal-like source.
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3600;
  tone.Q.value = 0.4;

  const bands = FORMANTS[plan.vowel];
  bands.forEach((f, i) => {
    const hz = f * v.formantScale;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(hz * 0.9, start); // mouth opens into the vowel
    bp.frequency.exponentialRampToValueAtTime(hz, start + 0.2);
    bp.Q.value = hz / FORMANT_BW[i];
    const g = ctx.createGain();
    g.gain.value = FORMANT_GAIN[i];
    tone.connect(bp).connect(g).connect(amp);
  });

  const sources: AudioScheduledSourceNode[] = [];
  // Pitch: scoop up into the note, vibrato that grows in, slow drift.
  const vib = ctx.createOscillator();
  vib.frequency.value = v.vibHz;
  const vibDepth = ctx.createGain();
  vibDepth.gain.setValueAtTime(0, start);
  vibDepth.gain.setValueAtTime(0, start + v.vibDelayS);
  vibDepth.gain.linearRampToValueAtTime(v.vibCents, start + v.vibDelayS + 0.4);
  vib.connect(vibDepth);
  const drift = ctx.createOscillator();
  drift.frequency.value = 0.35 + 0.3 * ((v.cents + 14) / 28);
  const driftDepth = ctx.createGain();
  driftDepth.gain.value = v.driftCents;
  drift.connect(driftDepth);
  // Jitter (tiny fast pitch noise) and shimmer (tiny fast level noise) keep the tone from sounding mechanical.
  const jit = ctx.createBufferSource();
  jit.buffer = noise;
  jit.loop = true;
  const jitLp = ctx.createBiquadFilter();
  jitLp.type = 'lowpass';
  jitLp.frequency.value = 18;
  const jitterDepth = ctx.createGain();
  jitterDepth.gain.value = 55;
  jit.connect(jitLp).connect(jitterDepth);
  const shim = ctx.createGain();
  shim.gain.value = 0.05;
  jitLp.connect(shim).connect(amp.gain);
  jit.start(start);
  vib.start(start);
  drift.start(start);
  sources.push(vib, drift, jit);
  for (const [cents, level] of [[-5, 0.5], [5, 0.5]] as const) {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(glottalWave(ctx));
    osc.frequency.value = f0;
    osc.detune.setValueAtTime(v.cents + cents - v.scoopCents, start);
    osc.detune.linearRampToValueAtTime(v.cents + cents, start + 0.11);
    vibDepth.connect(osc.detune);
    driftDepth.connect(osc.detune);
    jitterDepth.connect(osc.detune);
    const sg = ctx.createGain();
    sg.gain.value = level;
    osc.connect(sg).connect(tone);
    osc.start(start);
    sources.push(osc);
  }

  // Breath: soft noise through the first two formants, strongest as the note begins.
  const breath = ctx.createBufferSource();
  breath.buffer = noise;
  breath.loop = true;
  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(v.breath * 1.8, start);
  bGain.gain.linearRampToValueAtTime(v.breath, start + 0.25);
  const bBand = ctx.createBiquadFilter();
  bBand.type = 'bandpass';
  bBand.frequency.value = bands[1] * v.formantScale;
  bBand.Q.value = 1.4;
  breath.connect(bBand).connect(bGain).connect(amp);
  breath.start(start);
  sources.push(breath);

  for (const s of sources) s.stop(stopAt);
  return sources;
}

/** A small mixed chorus on one wordless vowel. Replaces the old two-oscillator singer. */
export function createSingerVoice(
  ctx: AudioContext,
  dest: AudioNode,
  plan: SingerPlan,
  startAt: number = ctx.currentTime,
  size: number = CHORUS_SIZE,
): Voice {
  const t0 = startAt;
  const dur = Math.max(MIN_PHRASE_S, plan.durMs / 1000);
  const out = ctx.createGain();
  out.gain.value = PEAK_GAIN / Math.sqrt(Math.max(2, Math.min(CHORUS_SIZE, size)));
  out.connect(dest);
  const noise = noiseBuffer(ctx, 1);
  const seed = (Math.round(plan.pitchHz * 100) ^ Math.floor(t0 * 1000)) >>> 0;
  const sources: AudioScheduledSourceNode[] = [];
  for (const v of chorusPlan(seed, size)) sources.push(...person(ctx, out, v, plan, t0, dur, noise));
  let stopped = false;
  return {
    id: `singer-${plan.vowel}-${Math.round(plan.pitchHz)}`,
    startedAt: t0,
    stop(releaseMs = RELEASE_S * 1000) {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      for (const s of sources) {
        try {
          s.stop(now + releaseMs / 1000 + 0.02);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}

/** Singers have their own pool; it does not count against the 16 main voices. */
export function createSingerPool(): VoicePool {
  return new VoicePool(SINGER_BUDGET);
}
