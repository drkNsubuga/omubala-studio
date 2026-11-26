import type { Voice } from '../voice-pool';
import { modeGains, type DrumParams } from '../drum-params';
import { noiseBuffer } from './noise';

export type DrumZone = 'centre' | 'edge';

/** Seeded PRNG (mulberry32) so grain offsets are reproducible without Web Audio. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Exactly `grains` offsets in [0, spreadSec], sorted ascending (Req 10.4). */
export function rattleOffsets(grains: number, spreadSec: number, seed = 1): number[] {
  const n = Number.isFinite(grains) ? Math.max(0, Math.floor(grains)) : 0;
  const rnd = seeded(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(Math.min(spreadSec, Math.max(0, rnd() * spreadSec)));
  }
  return out.sort((x, y) => x - y);
}

/** Pitch drop applied to the first partial: about 1.15x to 1x over 30 ms. */
const DROP_RATIO = 1.15;
const DROP_SEC = 0.03;
/** Short noise attack (the stick/hand slap). Edge hits get a brighter, stronger crack. */
const ATTACK_SEC = 0.025;

/**
 * Modal drum voice: sine partials at fundamentalHz * ratio with per-partial
 * decay, a short noise attack, and optional rattle grains. One hit is one Voice.
 */
export function createDrumVoice(
  ctx: AudioContext,
  dest: AudioNode,
  id: string,
  params: DrumParams,
  zone: DrumZone = 'centre',
  velocity = 1,
  when?: number,
): Voice {
  const t = when ?? ctx.currentTime;
  const gains = modeGains(params, zone);
  const sum = gains.reduce((a, b) => a + b, 0);
  const norm = sum > 0 ? Math.min(1 / sum, 2) : 0;
  const accent = Math.min(1, Math.max(0.2, velocity));
  const level = 1.6 * norm * accent;

  const out = ctx.createGain();
  out.gain.setValueAtTime(1, t);
  out.connect(dest);

  const oscs: OscillatorNode[] = [];
  for (let i = 0; i < gains.length; i++) {
    const p = params.partials[i];
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f = params.fundamentalHz * p.ratio;
    if (i === 0) {
      osc.frequency.setValueAtTime(f * DROP_RATIO, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + DROP_SEC);
    } else {
      osc.frequency.setValueAtTime(f, t);
    }
    const g = ctx.createGain();
    const peak = Math.max(0.0011, gains[i] * level);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + p.decaySec);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + p.decaySec + 0.05);
    oscs.push(osc);
  }

  const buf = noiseBuffer(ctx, 0.15);
  const edge = zone === 'edge';

  // Short noise attack: soft low-passed slap at the centre, bright crack at the edge.
  const atk = ctx.createBufferSource();
  atk.buffer = buf;
  const atkFilter = ctx.createBiquadFilter();
  atkFilter.type = edge ? 'highpass' : 'lowpass';
  atkFilter.frequency.value = edge ? 2500 : 700;
  const atkGain = ctx.createGain();
  atkGain.gain.setValueAtTime((edge ? 0.55 : 0.18) * accent, t);
  atkGain.gain.exponentialRampToValueAtTime(0.001, t + ATTACK_SEC);
  atk.connect(atkFilter).connect(atkGain).connect(out);
  atk.start(t);
  atk.stop(t + ATTACK_SEC + 0.01);

  // Rattle grains (engoma only, when enabled).
  const grainSources: AudioBufferSourceNode[] = [];
  const r = params.rattle;
  if (r?.enabled && r.grains > 0) {
    const seed = Math.floor(t * 1000) ^ id.length;
    for (const off of rattleOffsets(r.grains, r.spreadSec, seed)) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = r.bandHz;
      bp.Q.value = 1.5;
      const gg = ctx.createGain();
      const gt = t + off;
      gg.gain.setValueAtTime(r.gain * accent, gt);
      gg.gain.exponentialRampToValueAtTime(0.001, gt + 0.008);
      src.connect(bp).connect(gg).connect(out);
      src.start(gt);
      src.stop(gt + 0.012);
      grainSources.push(src);
    }
  }

  return {
    id,
    startedAt: t,
    stop(releaseMs = 15, at?: number) {
      const now = at ?? ctx.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + releaseMs / 1000);
      const end = now + releaseMs / 1000;
      for (const o of oscs) {
        try {
          o.stop(end);
        } catch {
          /* already stopped */
        }
      }
      for (const s of grainSources) {
        try {
          s.stop(end);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
