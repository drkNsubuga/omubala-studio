import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { clickTimes, beatMs, barMs } from './looper';
import { bpmArb } from './looper.arb';
describe('Feature: omuziki-studio, Property 70: Click times fall on the beat grid exactly once per window partition', () => {
  /** **Validates: Requirements 25.4, 25.5, 25.13** */
  it('holds', () => {
    fc.assert(
      fc.property(bpmArb, fc.array(fc.integer({ min: 1, max: 800 }), { minLength: 1, maxLength: 10 }), (bpm, steps) => {
        let from = -barMs(bpm);
        const all = [];
        for (const s of steps) {
          all.push(...clickTimes(bpm, from, from + s, 0));
          from += s;
        }
        const whole = clickTimes(bpm, -barMs(bpm), from, 0);
        expect(all.map((c) => c.atMs)).toEqual(whole.map((c) => c.atMs));
        for (const c of whole) {
          const n = c.atMs / beatMs(bpm);
          expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6);
          expect(c.accent).toBe(Math.abs(c.atMs / barMs(bpm) - Math.round(c.atMs / barMs(bpm))) < 1e-6);
        }
      }),
      { numRuns: 100 },
    );
    expect(clickTimes(100, 0, 0, 0)).toEqual([]);
  });
});
