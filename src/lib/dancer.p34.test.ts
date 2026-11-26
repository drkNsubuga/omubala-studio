import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerAlpha, dancerFrame, REST_POSE } from './dancer';

// Feature: omuziki-studio, Property 34: Reduced motion freezes the dancer pose and tracks energy as brightness
describe('Property 34', () => {
  it('pose is REST_POSE for any phase; brightness = energy * alpha', () => {
    // **Validates: Requirements 13.9, 7.7**
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 0.999, noNaN: true }),
        fc.double({ min: 0, max: 0.999, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 10000, noNaN: true }),
        (phase1, phase2, energy, msSinceHit) => {
          const f1 = dancerFrame({ phase: phase1, energy, msSinceHit, reducedMotion: true });
          const f2 = dancerFrame({ phase: phase2, energy, msSinceHit, reducedMotion: true });
          expect(f1.pose).toEqual(REST_POSE);
          expect(f2.pose).toEqual(f1.pose);
          const expected = energy * dancerAlpha(msSinceHit);
          expect(f1.brightness).toBeCloseTo(expected, 12);
          expect(f2.brightness).toBeCloseTo(expected, 12);
        },
      ),
      { numRuns: 100 },
    );
  });
});
