import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

// Struck hardwood log bar (synthesis choices, not tuning claims).
// Partial ratios follow a free bar (1, ~2.76, ~5.4) with fast-dying upper modes, so there is
// no sustained ring. Decay shortens as pitch rises.
const PARTIALS: ReadonlyArray<readonly [number, number, number]> = [
  // ratio, level, decay as a fraction of the base decay
  [1, 1, 1],
  [2.76, 0.32, 0.32],
  [5.4, 0.12, 0.14],
];
const REF_HZ = 262;

/** Base decay of the main mode in seconds: about 0.3 s near middle C, shorter above, longer below. */
export function xyloDecaySec(freqHz: number): number {
  const f = Number.isFinite(freqHz) && freqHz > 0 ? freqHz : REF_HZ;
  return Math.min(0.42, Math.max(0.1, 0.3 * Math.sqrt(REF_HZ / f)));
}

/**
 * Xylophone voice: a rubber/wood mallet strike on a dry hardwood bar. A noise "clack" and a low
 * "thud" sit on top of short decaying modes. No metallic or sustained tone.
 */
export function createXylophoneVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  freqHz: number,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const dec = xyloDecaySec(freqHz);
  const out = ctx.createGain();
  out.gain.setValueAtTime(1, t);
  out.connect(dest);

  // Bar modes.
  const sources: AudioScheduledSourceNode[] = [];
  for (const [ratio, level, frac] of PARTIALS) {
    const f = freqHz * ratio;
    if (f > 12000) continue;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = ctx.createGain();
    const d = dec * frac;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.8 * level, t + 0.002); // 2 ms strike, no soft attack
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + d + 0.03);
    sources.push(osc);
  }

  // Mallet "clack": a very short band-passed noise burst.
  const click = ctx.createBufferSource();
  click.buffer = noiseBuffer(ctx, 0.03);
  const clickBand = ctx.createBiquadFilter();
  clickBand.type = 'bandpass';
  clickBand.frequency.value = Math.min(3800, Math.max(1800, freqHz * 4));
  clickBand.Q.value = 0.9;
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(1.5, t);
  clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
  click.connect(clickBand).connect(clickGain).connect(out);
  click.start(t);
  click.stop(t + 0.03);
  sources.push(click);

  // Hollow body thud: a low sine with a quick drop, and a muffled noise knock.
  const thud = ctx.createOscillator();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(Math.min(230, Math.max(110, freqHz * 0.5)) * 1.3, t);
  thud.frequency.exponentialRampToValueAtTime(Math.min(230, Math.max(110, freqHz * 0.5)), t + 0.02);
  const thudGain = ctx.createGain();
  thudGain.gain.setValueAtTime(0.7, t);
  thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  thud.connect(thudGain).connect(out);
  thud.start(t);
  thud.stop(t + 0.09);
  sources.push(thud);

  const knock = ctx.createBufferSource();
  knock.buffer = noiseBuffer(ctx, 0.05);
  const knockLp = ctx.createBiquadFilter();
  knockLp.type = 'lowpass';
  knockLp.frequency.value = 600;
  const knockGain = ctx.createGain();
  knockGain.gain.setValueAtTime(0.6, t);
  knockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  knock.connect(knockLp).connect(knockGain).connect(out);
  knock.start(t);
  knock.stop(t + 0.05);
  sources.push(knock);

  return {
    id,
    startedAt: t,
    stop(releaseMs = 15, at?: number) {
      const now = at ?? ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      for (const s of sources) {
        try {
          s.stop(now + releaseMs / 1000);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
