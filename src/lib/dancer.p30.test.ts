import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { advancePhase, dancerPose, type Pose } from './dancer';

// Feature: omuziki-studio, Property 30: Dance speed and amplitude follow tempo and energy
describe('Property 30', () => {
  it('phase advance is monotone in bpm', () => {
    // **Validates: Requirements 13.2**
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 0.999, noNaN: true }),
        fc.integer({ min: 1, max: 500 }),
        fc.integer({ min: 40, max: 200 }),
        fc.integer({ min: 40, max: 200 }),
        (phase, dt, a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          // dt <= 500 ms keeps the advance under one cycle at 200 bpm, so wrap-around cannot reorder.
          const adv = (bpm: number) =>
            (advancePhase(phase, bpm, dt) - phase + 1) % 1;
          expect(adv(hi)).toBeGreaterThanOrEqual(adv(lo) - 1e-12);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('joint magnitude is monotone in energy', () => {
    // **Validates: Requirements 13.2**
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (phase, e1, e2) => {
          const [lo, hi] = e1 <= e2 ? [e1, e2] : [e2, e1];
          const pl = dancerPose(phase, lo);
          const ph = dancerPose(phase, hi);
          for (const k of Object.keys(pl) as (keyof Pose)[]) {
            expect(Math.abs(ph[k])).toBeGreaterThanOrEqual(
              Math.abs(pl[k]) - 1e-12,
            );
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
