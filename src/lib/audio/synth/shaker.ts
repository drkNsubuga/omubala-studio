import type { Voice } from '../voice-pool';
import { noiseBuffer } from './noise';

// Gourd rattle (ensaasi): a shake is a forward push (heavier, denser) then a return brush (lighter),
// made of many tiny seed strikes on a hollow shell, with a sandy rustle between them.
// Everything is synthesised noise; the numbers are synthesis choices, not measurements. TBC.
export const PUSH_SEC = 0.09;
export const RETURN_SEC = 0.08;
export const GAP_SEC = 0.012;
export const PUSH_GRAINS = 38;
export const RETURN_GRAINS = 22;
export const RETURN_LEVEL = 0.45;

export interface Grain {
  /** Seconds from the start of the shake. */
  t: number;
  /** 0..1 strength. */
  amp: number;
  /** Stroke the seed belongs to. */
  stroke: 'push' | 'return';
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

/** Seed strikes for one shake, sorted by time. Pure and deterministic for a seed. */
export function shakePlan(seed: number): Grain[] {
  const r = rng(Number.isFinite(seed) ? Math.floor(seed) : 1);
  const out: Grain[] = [];
  // Push: seeds hit hard at once and thin out as they fall to the far end of the gourd.
  for (let i = 0; i < PUSH_GRAINS; i++) {
    const u = r();
    const t = PUSH_SEC * Math.pow(u, 1.6);
    out.push({ t, amp: (0.45 + 0.55 * r()) * (1 - 0.45 * (t / PUSH_SEC)), stroke: 'push' });
  }
  // Return: fewer, lighter, softly spread brush.
  const t0 = PUSH_SEC + GAP_SEC;
  for (let i = 0; i < RETURN_GRAINS; i++) {
    const t = t0 + RETURN_SEC * Math.pow(r(), 1.2);
    out.push({ t, amp: RETURN_LEVEL * (0.4 + 0.6 * r()) * (1 - 0.3 * ((t - t0) / RETURN_SEC)), stroke: 'return' });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Shaker voice: seed grains on the gourd shell plus a continuous sandy rustle. Not gated. */
export function createShakerVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  bandHz: number,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const plan = shakePlan((Math.floor(t * 1000) ^ (id.length * 977)) >>> 0);
  const out = ctx.createGain();
  out.gain.setValueAtTime(3.2, t);
  out.connect(dest);

  const buf = noiseBuffer(ctx, 0.4);
  const sources: AudioScheduledSourceNode[] = [];
  const total = PUSH_SEC + GAP_SEC + RETURN_SEC;

  // Seeds striking the shell: two bands, bright "tick" of seed on dry shell and a mid body.
  const tick = ctx.createBufferSource();
  tick.buffer = buf;
  const tickBand = ctx.createBiquadFilter();
  tickBand.type = 'bandpass';
  tickBand.frequency.value = Math.min(7000, Math.max(2200, bandHz * 1.6));
  tickBand.Q.value = 0.8;
  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(0.0001, t);
  const body = ctx.createBufferSource();
  body.buffer = buf;
  const bodyBand = ctx.createBiquadFilter();
  bodyBand.type = 'bandpass';
  bodyBand.frequency.value = Math.min(1500, Math.max(800, bandHz * 0.4));
  bodyBand.Q.value = 3.5; // warm hollow gourd resonance
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.0001, t);
  for (const g of plan) {
    const at = t + g.t;
    const len = 0.003 + 0.004 * (g.amp > 0.5 ? 1 : 0.6);
    tickGain.gain.setValueAtTime(g.amp * 0.55, at);
    tickGain.gain.exponentialRampToValueAtTime(0.0005, at + len);
    bodyGain.gain.setValueAtTime(g.amp * 0.8, at);
    bodyGain.gain.exponentialRampToValueAtTime(0.0005, at + len * 1.8);
  }
  tick.connect(tickBand).connect(tickGain).connect(out);
  body.connect(bodyBand).connect(bodyGain).connect(out);
  tick.start(t);
  body.start(t, 0.05);
  tick.stop(t + total + 0.03);
  body.stop(t + total + 0.03);
  sources.push(tick, body);

  // Sandy rustle: softly continuous between the strikes, swelling on the push and fading after the return.
  const rustle = ctx.createBufferSource();
  rustle.buffer = buf;
  const rustleBand = ctx.createBiquadFilter();
  rustleBand.type = 'bandpass';
  rustleBand.frequency.value = Math.min(6000, Math.max(3000, bandHz * 1.4));
  rustleBand.Q.value = 0.6;
  const rustleGain = ctx.createGain();
  rustleGain.gain.setValueAtTime(0.0001, t);
  rustleGain.gain.linearRampToValueAtTime(0.16, t + 0.015);
  rustleGain.gain.linearRampToValueAtTime(0.1, t + PUSH_SEC);
  rustleGain.gain.linearRampToValueAtTime(0.06, t + PUSH_SEC + GAP_SEC + 0.02);
  rustleGain.gain.linearRampToValueAtTime(0.075, t + PUSH_SEC + GAP_SEC + 0.04);
  rustleGain.gain.exponentialRampToValueAtTime(0.0005, t + total + 0.12);
  rustle.connect(rustleBand).connect(rustleGain).connect(out);
  rustle.start(t, 0.1);
  rustle.stop(t + total + 0.14);
  sources.push(rustle);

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
