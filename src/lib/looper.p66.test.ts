import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { quantize, quantizeInLoop, barMs, loopLengthMs } from './looper';
import { bpmArb, barsArb } from './looper.arb';
describe('Feature: omuziki-studio, Property 66: quantize is idempotent and stays within half a step', () => {
  /** **Validates: Requirements 25.9, 25.8** */
  it('holds', () => {
    fc.assert(
      fc.property(bpmArb, barsArb, fc.double({ min: 0, max: 20000, noNaN: true }), (bpm, bars, t) => {
        const step = barMs(bpm) / 16;
        const q = quantize(t, bpm, 16);
        expect(Math.abs(q - t)).toBeLessThanOrEqual(step / 2 + 1e-6);
        expect(quantize(q, bpm, 16)).toBeCloseTo(q, 6);
        expect(quantize(t, bpm, 'off')).toBe(t);
        const q2 = quantizeInLoop(t, bpm, bars, 16);
        expect(q2).toBeGreaterThanOrEqual(0);
        expect(q2).toBeLessThan(loopLengthMs(bpm, bars));
      }),
      { numRuns: 100 },
    );
  });
});
