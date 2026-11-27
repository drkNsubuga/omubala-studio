import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

// Endingidi: a bowed single string over a skin-covered gourd. Synthesised (no samples). The numbers are
// synthesis choices, not measurements of a real instrument. TODO(cultural-review): TBC.
export const GLIDE_MIN_S = 0.025;
export const GLIDE_MAX_S = 0.06;
/** A note played within this many seconds of the last one is a brisk, articulated bow stroke. */
export const BRISK_GAP_S = 0.35;
/** A note after a pause longer than this starts a new phrase and gets the upward scoop. */
export const PHRASE_GAP_S = 1.5;
export const SCOOP_MIN_CENTS = 30;
export const SCOOP_MAX_CENTS = 60;
export const REVERSAL_HORIZON_S = 14;
/** Gourd and skin body: two resonant bands, hollow and slightly nasal. */
export const BODY_BANDS = [
  { hz: 380, q: 4 },
  { hz: 1000, q: 4.5 },
] as const;
/** Rosin friction noise band. */
export const FRICTION_LO_HZ = 1200;
export const FRICTION_HI_HZ = 3500;

const finite = (x: unknown, f: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : f);
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Seconds for a slide between two pitches: 25 to 60 ms, longer for bigger leaps. 0 when either pitch is not valid. */
export function glideTimeSec(fromHz: number, toHz: number): number {
  if (!(fromHz > 0) || !(toHz > 0) || !Number.isFinite(fromHz) || !Number.isFinite(toHz)) return 0;
  const semis = Math.abs(12 * Math.log2(toHz / fromHz));
  return clamp(GLIDE_MIN_S + semis * 0.006, GLIDE_MIN_S, GLIDE_MAX_S);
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

export interface BowPlan {
  /** Slide from the last pitch, 0 when there is none to slide from. */
  glideSec: number;
  /** The note starts this many cents low and rises (0 when the note slides in from another or is brisk). */
  scoopCents: number;
  /** Bow stroke type. */
  brisk: boolean;
  attackSec: number;
  /** Level of the attack scratch 0..1 (bite on a bow change). */
  biteLevel: number;
  /** Seconds after the start when the bow changes direction while the note is held, with the bite level of each. */
  reversals: { t: number; level: number }[];
  /** Slow swell: depth 0..1 and period in seconds. */
  swellDepth: number;
  swellPeriodS: number;
}

/**
 * How one note is bowed. Pure and repeatable for a seed.
 * `gapSec` is the time since the previous endingidi note (Infinity for the first), `glideFromHz` its pitch.
 */
export function bowPlan(freqHz: number, gapSec: number, glideFromHz: number | undefined, seed: number): BowPlan {
  const r = rng(Number.isFinite(seed) ? Math.floor(seed) : 1);
  const gap = finite(gapSec, Infinity);
  const f = finite(freqHz, 220);
  const brisk = gap < BRISK_GAP_S;
  const sliding = glideFromHz !== undefined && gap < PHRASE_GAP_S && glideFromHz !== f;
  const glideSec = sliding ? glideTimeSec(glideFromHz as number, f) : 0;
  const scoopCents = !brisk && !sliding ? SCOOP_MIN_CENTS + (SCOOP_MAX_CENTS - SCOOP_MIN_CENTS) * r() : 0;
  const reversals: { t: number; level: number }[] = [];
  if (!brisk) {
    let t = 1.2 + r() * 1.0;
    while (t < REVERSAL_HORIZON_S) {
      reversals.push({ t, level: 0.35 + 0.4 * r() });
      t += 1.3 + r() * 1.4; // a long note changes bow direction about every one to three seconds
    }
  }
  return {
    glideSec,
    scoopCents,
    brisk,
    attackSec: brisk ? 0.018 : 0.07 + 0.03 * r(),
    biteLevel: brisk ? 0.9 : 0.55 + 0.2 * r(),
    reversals,
    swellDepth: brisk ? 0 : 0.14 + 0.1 * r(),
    swellPeriodS: 2.2 + 1.6 * r(),
  };
}

/**
 * Bowed single-string voice. Two slightly detuned raw sawtooth strings (the rasp of a rosined bow) go through two
 * resonant gourd bands (about 380 Hz and 1 kHz) and a thin nasal edge. Pitch glides in exponentially, scoops up on a new
 * phrase, and carries vibrato that grows after the note starts. Rosin noise (1.2 to 3.5 kHz) bites on the attack and on
 * every bow reversal. Held until stop().
 */
export function createBowedVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  when?: number,
  glideFromHz?: number,
  gapSec: number = Infinity,
): Voice {
  const t = when ?? ctx.currentTime;
  const plan = bowPlan(freqHz, gapSec, glideFromHz, (Math.floor(t * 1000) ^ Math.round(freqHz * 7)) >>> 0);
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, t);
  gate.gain.linearRampToValueAtTime(plan.brisk ? 0.6 : 0.52, t + plan.attackSec);
  gate.connect(dest);

  // Bow pressure: a slow swell plus a faster uneven wobble.
  const pressure = ctx.createGain();
  pressure.gain.value = 1;
  pressure.connect(gate);
  const sources: AudioScheduledSourceNode[] = [];
  const lfoTo = (rate: number, depth: number, target: AudioParam) => {
    if (!(depth > 0)) return;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.value = depth;
    lfo.connect(g).connect(target);
    lfo.start(t);
    sources.push(lfo);
  };
  lfoTo(1 / plan.swellPeriodS, plan.swellDepth, pressure.gain);
  lfoTo(2.3, 0.05, pressure.gain);

  // Gourd body: two resonant bands plus a thin nasal edge, with some direct signal for the fundamental.
  const body = ctx.createGain();
  body.gain.value = 0.9;
  body.connect(pressure);
  const bus = ctx.createGain();
  for (const [hz, q, level] of [
    [BODY_BANDS[0].hz, BODY_BANDS[0].q, 1],
    [BODY_BANDS[1].hz, BODY_BANDS[1].q, 1.05],
    [2300, 3, 0.35],
  ] as const) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz;
    band.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = level;
    bus.connect(band).connect(g).connect(body);
  }
  const direct = ctx.createGain();
  direct.gain.value = 0.22;
  bus.connect(direct).connect(body);

  // Vibrato: grows in after the note has started; slightly different on every note.
  const vibDepth = ctx.createGain();
  vibDepth.gain.setValueAtTime(0, t);
  vibDepth.gain.setValueAtTime(0, t + 0.22);
  vibDepth.gain.linearRampToValueAtTime(freqHz * 0.0095, t + 0.7);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.0 + ((freqHz * 13) % 10) * 0.07;
  vib.connect(vibDepth);
  vib.start(t);
  sources.push(vib);

  // Strings: exponential slide from the last pitch, or a scoop up from below on a new phrase.
  const startHz =
    plan.glideSec > 0 && glideFromHz ? glideFromHz : plan.scoopCents > 0 ? freqHz * Math.pow(2, -plan.scoopCents / 1200) : freqHz;
  const rise = plan.glideSec > 0 ? plan.glideSec : plan.scoopCents > 0 ? 0.11 : 0;
  for (const cents of [-4, 5]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.value = cents;
    if (rise > 0 && startHz !== freqHz) {
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(freqHz, t + rise);
    } else {
      osc.frequency.value = freqHz;
    }
    vibDepth.connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.5;
    osc.connect(g).connect(bus);
    osc.start(t);
    sources.push(osc);
  }

  // Rosin friction: a steady faint hiss, plus bursts (1.2 to 3.5 kHz) on the attack and on every bow reversal.
  const noise = noiseBuffer(ctx, 1);
  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  const hissBand = ctx.createBiquadFilter();
  hissBand.type = 'bandpass';
  hissBand.frequency.value = clamp(freqHz * 7, 2000, FRICTION_HI_HZ);
  hissBand.Q.value = 0.7;
  const hissGain = ctx.createGain();
  hissGain.gain.value = 0.11;
  hiss.connect(hissBand).connect(hissGain).connect(pressure);
  hiss.start(t);
  sources.push(hiss);

  const bite = ctx.createBufferSource();
  bite.buffer = noise;
  bite.loop = true;
  const biteBand = ctx.createBiquadFilter();
  biteBand.type = 'bandpass';
  biteBand.frequency.value = Math.sqrt(FRICTION_LO_HZ * FRICTION_HI_HZ); // centre of the 1.2 to 3.5 kHz band
  biteBand.Q.value = 0.9;
  const biteGain = ctx.createGain();
  biteGain.gain.setValueAtTime(0.0001, t);
  const burst = (at: number, level: number, len: number) => {
    biteGain.gain.setValueAtTime(level, at);
    biteGain.gain.exponentialRampToValueAtTime(0.001, at + len);
  };
  burst(t, plan.biteLevel, plan.brisk ? 0.05 : 0.075);
  for (const rv of plan.reversals) burst(t + rv.t, rv.level * 0.6, 0.06);
  bite.connect(biteBand).connect(biteGain).connect(gate);
  bite.start(t);
  sources.push(bite);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 90, at?: number) {
      const now = at ?? ctx.currentTime;
      const end = now + releaseMs / 1000;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setValueAtTime(now > ctx.currentTime ? 0.52 : gate.gain.value, now);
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
