import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { VoicePool, type Voice } from '../voice-pool';
import { createHeldPipeVoice, ENKWANZI_PRESET, FLUTE_PRESET } from './held-pipe';

/** Fake clock + fake Voice that is "active" until stop() is called. */
function fakeHeld(clock: { now: number }, id: string): Voice & { stoppedAt: number | null } {
  const v = {
    id,
    startedAt: clock.now,
    stoppedAt: null as number | null,
    stop() {
      v.stoppedAt = clock.now;
    },
  };
  return v;
}

/** Minimal fake AudioContext recording source stop() calls and gate ramps. */
function fakeCtx() {
  const stops: number[] = [];
  const clock = { now: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  const node = (extra: object = {}): any => {
    const n: any = {
      gain: param(),
      frequency: param(),
      Q: param(),
      connect: (d: any) => d,
      start() {},
      stop(t: number) {
        stops.push(t);
      },
      ...extra,
    };
    return n;
  };
  const ctx: any = {
    get currentTime() {
      return clock.now;
    },
    sampleRate: 100,
    createGain: () => node(),
    createOscillator: () => node(),
    createBufferSource: () => node(),
    createBiquadFilter: () => node(),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  };
  return { ctx: ctx as AudioContext, clock, stops };
}

describe('Feature: omuziki-studio, Property 7: Held notes stay open while held', () => {
  const kinds = fc.constantFrom('flute', 'enkwanzi');

  /** **Validates: Requirements 2.4, 2.11** */
  it('voice stays active until released, then stops at or after release', () => {
    fc.assert(
      fc.property(
        kinds,
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { maxLength: 10 }),
        (kind, d, fractions) => {
          const clock = { now: 5 };
          const pool = new VoicePool();
          const v = fakeHeld(clock, `${kind}-0`);
          pool.trigger(v.id, () => v);
          const t0 = clock.now;
          for (const f of fractions) {
            clock.now = t0 + f * d * 0.999999;
            if (clock.now < t0 + d) {
              expect(v.stoppedAt).toBeNull();
              expect(pool.activeVoices).toContain(v);
            }
          }
          clock.now = t0 + d;
          pool.release(v);
          expect(v.stoppedAt).not.toBeNull();
          expect(v.stoppedAt!).toBeGreaterThanOrEqual(t0 + d);
          expect(pool.activeVoices).not.toContain(v);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('createHeldPipeVoice schedules no source stop until stop() is called', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(FLUTE_PRESET, ENKWANZI_PRESET),
        fc.double({ min: 50, max: 2000, noNaN: true }),
        fc.double({ min: 0, max: 600, noNaN: true }),
        (preset, freq, d) => {
          const { ctx, clock, stops } = fakeCtx();
          const voice = createHeldPipeVoice(ctx, {} as AudioNode, 'p', freq, preset);
          clock.now = d;
          expect(stops).toHaveLength(0);
          voice.stop(60);
          expect(stops.length).toBeGreaterThan(0);
          for (const s of stops) expect(s).toBeGreaterThanOrEqual(d);
        },
      ),
      { numRuns: 100 },
    );
  });
});
