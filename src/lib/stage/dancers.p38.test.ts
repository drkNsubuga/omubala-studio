import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { playbackRate, RATE_MAX, RATE_MIN } from './dancers';

// Feature: omuziki-studio, Property 38: Playback rate stays within bounds and follows tempo
describe('Property 38', () => {
  it('lies in [RATE_MIN, RATE_MAX] for bpm > 0 and equals 1 for bpm <= 0', () => {
    // **Validates: Requirements 15.9**
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (bpm) => {
        const r = playbackRate(bpm);
        if (bpm > 0) {
          expect(r).toBeGreaterThanOrEqual(RATE_MIN);
          expect(r).toBeLessThanOrEqual(RATE_MAX);
        } else {
          expect(r).toBe(1);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('is monotonic in bpm', () => {
    // **Validates: Requirements 15.9**
    fc.assert(
      fc.property(
        fc.double({ min: 0.001, max: 1000, noNaN: true }),
        fc.double({ min: 0.001, max: 1000, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(playbackRate(lo)).toBeLessThanOrEqual(playbackRate(hi));
        },
      ),
      { numRuns: 100 },
    );
  });
});
