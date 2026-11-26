import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { hitAreaPx } from './frame';

// Feature: omuziki-studio, Property 46: Touch hit area never shrinks below the minimum and never exceeds the neighbour pitch
describe('Property 46', () => {
  it('returns a value in [44, pitchPx]', () => {
    // **Validates: Requirements 17.5**
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 2000, noNaN: true }),
        fc.double({ min: 44, max: 2000, noNaN: true }),
        (projected, pitch) => {
          const w = hitAreaPx(projected, pitch);
          expect(w).toBeGreaterThanOrEqual(44);
          expect(w).toBeLessThanOrEqual(pitch);
        },
      ),
      { numRuns: 100 },
    );
  });
});
