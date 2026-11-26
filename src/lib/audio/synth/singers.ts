// Background_Singers: synthesised wordless vowel voice (Requirements 13.6, 13.8, 13.10, 13.11).
// Formant synthesis only: no samples, no lyrics. Sound design, not traditional song.
import { VoicePool, SINGER_BUDGET, type Voice } from '../voice-pool';
import type { SingerPlan, Vowel } from '../../groove';

export { SINGER_BUDGET };

/** Approximate adult-voice formants (Hz) for each vowel: F1, F2, F3. */
export const FORMANTS: Record<Vowel, readonly [number, number, number]> = {
  ooh: [300, 870, 2240],
  aah: [730, 1090, 2440],
};
/** Relative gain per formant band (higher formants are weaker). */
const FORMANT_GAIN = [1, 0.5, 0.15] as const;

const ATTACK_S = 0.12;
const RELEASE_S = 0.25;
const PEAK_GAIN = 0.16;
const VIBRATO_HZ = 5.2;
const VIBRATO_CENTS = 18;
const VIBRATO_DELAY_S = 0.15;

/** One soft sung voice: two slightly detuned sources, formant bands, gentle vibrato. */
export function createSingerVoice(
  ctx: AudioContext,
  dest: AudioNode,
  plan: SingerPlan,
  startAt: number = ctx.currentTime,
): Voice {
  const t0 = startAt;
  const dur = Math.max(0.05, plan.durMs / 1000);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(PEAK_GAIN, t0 + Math.min(ATTACK_S, dur / 2));
  out.connect(dest);

  // Soften the harmonic-rich source before the formants.
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  tone.Q.value = 0.5;

  const bands = FORMANTS[plan.vowel];
  bands.forEach((f, i) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = 5;
    const g = ctx.createGain();
    g.gain.value = FORMANT_GAIN[i];
    tone.connect(bp).connect(g).connect(out);
  });

  // Vibrato (cents) fades in after the attack so the note starts steady.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = VIBRATO_HZ;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.setValueAtTime(0, t0);
  lfoDepth.gain.linearRampToValueAtTime(VIBRATO_CENTS, t0 + VIBRATO_DELAY_S + 0.3);
  lfo.connect(lfoDepth);

  const oscs: OscillatorNode[] = [lfo];
  for (const detune of [-6, 6]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = plan.pitchHz;
    osc.detune.value = detune;
    lfoDepth.connect(osc.detune);
    const sg = ctx.createGain();
    sg.gain.value = 0.5;
    osc.connect(sg).connect(tone);
    osc.start(t0);
    oscs.push(osc);
  }
  lfo.start(t0);

  let stopped = false;
  const release = (now: number, releaseS: number) => {
    if (stopped) return;
    stopped = true;
    const end = now + releaseS;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(0, end);
    for (const o of oscs) {
      try {
        o.stop(end + 0.02);
      } catch {
        /* already stopped */
      }
    }
  };

  // Natural end: hold for the phrase, then fade out.
  const endHold = t0 + Math.max(dur - RELEASE_S, dur / 2);
  out.gain.setValueAtTime(PEAK_GAIN, endHold);
  out.gain.linearRampToValueAtTime(0, endHold + RELEASE_S);
  for (const o of oscs) o.stop(endHold + RELEASE_S + 0.05);

  return {
    id: `singer-${plan.vowel}-${Math.round(plan.pitchHz)}`,
    startedAt: t0,
    stop(releaseMs = RELEASE_S * 1000) {
      release(ctx.currentTime, releaseMs / 1000);
    },
  };
}

/** Singers have their own pool; it does not count against the 16 main voices. */
export function createSingerPool(): VoicePool {
  return new VoicePool(SINGER_BUDGET);
}
